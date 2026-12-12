import type { ChatTableData, ErpContext } from './aiChatbotService';
import type { ToolExecutionResult } from './toolResolvers';
import {
  BranchInfo,
  CustomerRecord,
  GoldSchemeMemberRecord,
  NewOrderBookingRecord,
  SundryDebtorRow,
} from '../types/erp';
import { formatCurrency, formatWeight, roundTo } from '../utils/calculations';
import {
  INITIAL_BRANCHES,
  resolveRecordBranchId,
} from '../utils/branchEngine';
import { debtorsToCustomers } from '../utils/accountingEngine';
import { INITIAL_GOLD_SCHEME_MEMBERS } from '../utils/goldSchemeEngine';
import { localDb } from './localDatabaseService';
import {
  extractDateScopeFromQuery,
  normalizeCopilotQuery,
  toLocalIsoDate,
} from './copilotQueryParser';

// ============================================================================
// BRANCH SCOPE & CUSTOMER RESOLUTION HELPERS (ZERO FABRICATION)
// ============================================================================

export interface ResolvedBranchScope {
  mode: 'single' | 'multi' | 'all';
  branchIds: string[];
  branches: BranchInfo[];
  label: string;
}

export function resolveBranchScope(
  context: ErpContext,
  rawQuery = ''
): ResolvedBranchScope {
  const allBranches =
    context.branches && context.branches.length > 0 ? context.branches : INITIAL_BRANCHES;
  const norm = normalizeCopilotQuery(rawQuery);

  const explicitMatches: BranchInfo[] = [];
  for (const b of allBranches) {
    const tokens = [
      b.id.toLowerCase(),
      b.code.toLowerCase(),
      b.city.toLowerCase(),
      b.shortName.toLowerCase(),
      (b.tag || '').toLowerCase(),
    ].filter(Boolean);
    if (tokens.some((tok) => new RegExp(`\\b${tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(norm))) {
      explicitMatches.push(b);
    }
  }

  if (explicitMatches.length >= 2) {
    return {
      mode: 'multi',
      branchIds: explicitMatches.map((b) => String(b.id)),
      branches: explicitMatches,
      label: explicitMatches.map((b) => b.city).join(' & '),
    };
  }
  if (explicitMatches.length === 1) {
    const b = explicitMatches[0];
    return {
      mode: 'single',
      branchIds: [String(b.id)],
      branches: [b],
      label: b.shortName,
    };
  }

  // Respect explicit navbar branch filter first, then logged-in user's assigned branch
  const preferredBranchId =
    context.selectedBranch && context.selectedBranch !== 'all'
      ? String(context.selectedBranch)
      : context.userBranchId && context.userBranchId !== 'all'
        ? String(context.userBranchId)
        : 'all';

  if (preferredBranchId !== 'all') {
    const found =
      allBranches.find(
        (b) =>
          String(b.id).toLowerCase() === preferredBranchId.toLowerCase() ||
          b.city.toLowerCase() === preferredBranchId.toLowerCase()
      ) || allBranches[0];
    return {
      mode: 'single',
      branchIds: [String(found.id)],
      branches: [found],
      label: found.shortName,
    };
  }

  return {
    mode: 'all',
    branchIds: allBranches.map((b) => String(b.id)),
    branches: allBranches,
    label: 'All Branches (Consolidated)',
  };
}

export function inferBranchIdFromCity(cityOrText?: string): string | null {
  const s = (cityOrText || '').toLowerCase();
  if (!s) return null;
  if (s.includes('pune') || s.includes('camp')) return 'pune';
  if (s.includes('thane') || s.includes('naupada')) return 'thane';
  if (s.includes('mumbai') || s.includes('zaveri') || s.includes('bandra') || s.includes('dadar') || s.includes('vile parle') || s.includes('andheri')) {
    return 'mumbai';
  }
  return null;
}

export function resolveCustomerBranchId(
  cust: { customer_code?: string; customer_name: string; phone?: string; branch_id?: string; city?: string },
  context: ErpContext
): string {
  if (cust.branch_id && cust.branch_id !== 'all') return String(cust.branch_id);

  // Match via live orders or sales invoices for this customer
  const phone10 = (cust.phone || '').replace(/\D/g, '').slice(-10);
  const nameLower = (cust.customer_name || '').trim().toLowerCase();

  const matchingInv = (context.salesInvoices || []).find(
    (inv) =>
      (cust.customer_code && inv.customer_code === cust.customer_code) ||
      inv.customer_name.trim().toLowerCase() === nameLower ||
      (phone10.length === 10 && inv.customer_phone.replace(/\D/g, '').endsWith(phone10))
  );
  if (matchingInv?.branch_id) return String(matchingInv.branch_id);

  const matchingOrd = (context.orders || []).find(
    (o) =>
      (o.header?.customer_n || '').trim().toLowerCase() === nameLower ||
      (phone10.length === 10 && (o.header?.ph_no || '').replace(/\D/g, '').endsWith(phone10))
  );
  if (matchingOrd) return resolveRecordBranchId(matchingOrd, 'mumbai');

  return inferBranchIdFromCity(cust.city) || 'mumbai';
}

interface UnifiedCustomerRow {
  code: string;
  customer_name: string;
  phone: string;
  dob?: string;
  anniversary_date?: string;
  branch_id: string;
  total_amount: number;
  amount_paid: number;
  pending_amount: number;
  pending_wt: number;
  due_date?: string;
}

export function buildUnifiedCustomerRows(context: ErpContext): UnifiedCustomerRow[] {
  const baseCustomers: CustomerRecord[] =
    context.customers && context.customers.length > 0
      ? context.customers
      : debtorsToCustomers(context.debtors || []);

  const byKey = new Map<string, UnifiedCustomerRow>();
  const keyFor = (name: string, phone?: string) =>
    `${(name || '').trim().toLowerCase()}|${(phone || '').replace(/\D/g, '').slice(-10)}`;

  baseCustomers.forEach((c) => {
    const br = resolveCustomerBranchId(c, context);
    const bal = Math.max(0, Number(c.opening_balance) || 0);
    byKey.set(keyFor(c.customer_name, c.phone), {
      code: c.customer_code,
      customer_name: c.customer_name,
      phone: c.phone || '—',
      dob: c.dob,
      anniversary_date: c.anniversary_date,
      branch_id: br,
      total_amount: bal,
      amount_paid: 0,
      pending_amount: c.balance_type === 'Dr' ? bal : 0,
      pending_wt: Number(c.pending_wt) || 0,
    });
  });

  (context.debtors || []).forEach((d: SundryDebtorRow, idx) => {
    const k = keyFor(d.customer_name, d.phone);
    let existing = byKey.get(k);
    if (!existing) {
      for (const [, val] of byKey.entries()) {
        if ((d.code && val.code === d.code) || val.customer_name.toLowerCase() === d.customer_name.toLowerCase()) {
          existing = val;
          break;
        }
      }
    }
    const br = d.branch_id || resolveCustomerBranchId(d, context);
    if (existing) {
      existing.branch_id = br;
      existing.total_amount = Number(d.tot_amt_inc_opening ?? existing.total_amount) || 0;
      existing.amount_paid = Number(d.received_amt ?? existing.amount_paid) || 0;
      existing.pending_amount = Math.max(0, Number(d.balance ?? existing.pending_amount) || 0);
      existing.pending_wt = Number(d.pending_wt ?? existing.pending_wt) || 0;
      if (d.due_date) existing.due_date = d.due_date;
      if (d.phone && (!existing.phone || existing.phone === '—')) existing.phone = d.phone;
    } else {
      byKey.set(k, {
        code: d.code || `CUST-${String(idx + 1).padStart(3, '0')}`,
        customer_name: d.customer_name,
        phone: d.phone || '—',
        branch_id: br,
        total_amount: Number(d.tot_amt_inc_opening) || Number(d.balance) || 0,
        amount_paid: Number(d.received_amt) || 0,
        pending_amount: Math.max(0, Number(d.balance) || 0),
        pending_wt: Number(d.pending_wt) || 0,
        due_date: d.due_date,
      });
    }
  });

  // Attach real order delivery_date as due_date if no explicit due_date is set on debtor
  const list = Array.from(byKey.values());
  list.forEach((row) => {
    if (row.due_date) return;
    const phone10 = row.phone.replace(/\D/g, '').slice(-10);
    const openOrders = (context.orders || [])
      .filter((o) => {
        const st = (o.status || '').toLowerCase();
        if (st === 'delivered' || st === 'cancelled' || st === 'completed') return false;
        const nameMatch = (o.header?.customer_n || '').trim().toLowerCase() === row.customer_name.toLowerCase();
        const phoneMatch = phone10.length === 10 && (o.header?.ph_no || '').replace(/\D/g, '').endsWith(phone10);
        return (nameMatch || phoneMatch) && Boolean(o.header?.delivery_date);
      })
      .sort((a, b) => a.header.delivery_date.localeCompare(b.header.delivery_date));
    if (openOrders[0]) {
      row.due_date = openOrders[0].header.delivery_date;
    }
  });

  return list;
}

function makeTable(
  title: string,
  headers: string[],
  rows: (string | number)[][],
  navigationAction?: { label: string; section: string; subView?: string; params?: Record<string, any> },
  subtitle?: string
): ChatTableData {
  return {
    title,
    subtitle,
    columns: headers.map((label, idx) => ({
      key: `c${idx}`,
      label,
      align: idx > 1 ? 'right' : 'left',
      format: 'text',
    })),
    rows: rows.map((r) => {
      const rec: Record<string, any> = {};
      headers.forEach((_, i) => {
        rec[`c${i}`] = r[i] ?? '—';
      });
      return rec;
    }),
    navigationAction,
  };
}

function getBranchLabelById(branches: BranchInfo[], branchId: string): string {
  return branches.find((b) => b.id === branchId)?.city || branchId;
}

// ============================================================================
// 1. BIRTHDAYS & ANNIVERSARIES (TODAY + UPCOMING) [REQ #2, #3, #6]
// ============================================================================

function daysUntilAnnualMmDd(dateStr: string | undefined, refDate: Date): number | null {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}/.test(dateStr)) return null;
  const [, mmStr, ddStr] = dateStr.slice(0, 10).split('-');
  const mm = Number(mmStr);
  const dd = Number(ddStr);
  if (!mm || !dd) return null;

  const refMidnight = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
  let target = new Date(refDate.getFullYear(), mm - 1, dd);
  let diff = Math.round((target.getTime() - refMidnight.getTime()) / (1000 * 60 * 60 * 24));
  if (diff < 0) {
    target = new Date(refDate.getFullYear() + 1, mm - 1, dd);
    diff = Math.round((target.getTime() - refMidnight.getTime()) / (1000 * 60 * 60 * 24));
  }
  return diff;
}

export function resolveCustomerCelebrations(
  args: Record<string, any>,
  context: ErpContext
): ToolExecutionResult {
  const rawQuery = String(args.raw_query || '');
  const norm = normalizeCopilotQuery(rawQuery);
  const scope = resolveBranchScope(context, rawQuery);
  const allBranches = context.branches && context.branches.length > 0 ? context.branches : INITIAL_BRANCHES;
  const customers = buildUnifiedCustomerRows(context).filter((c) =>
    scope.branchIds.includes(c.branch_id)
  );

  const eventFilter: 'birthday' | 'anniversary' | 'both' =
    args.event_type === 'birthday' || (norm.includes('birthday') && !norm.includes('anniversary'))
      ? 'birthday'
      : args.event_type === 'anniversary' || (norm.includes('anniversary') && !norm.includes('birthday'))
        ? 'anniversary'
        : 'both';

  const isUpcoming =
    args.timeframe === 'upcoming' ||
    /\b(upcoming|next|coming|week|month|soon)\b/.test(norm);

  const now = new Date();
  const todayIso = toLocalIsoDate(now);
  const horizonDays = 30;

  interface CelebrationMatch {
    name: string;
    phone: string;
    eventLabel: string;
    rawDate: string;
    daysAway: number;
    branch: string;
  }

  const matches: CelebrationMatch[] = [];
  customers.forEach((c) => {
    if (eventFilter === 'birthday' || eventFilter === 'both') {
      const dB = daysUntilAnnualMmDd(c.dob, now);
      if (dB !== null && (isUpcoming ? dB > 0 && dB <= horizonDays : dB === 0)) {
        matches.push({
          name: c.customer_name,
          phone: c.phone,
          eventLabel: '🎂 Birthday',
          rawDate: c.dob!.slice(0, 10),
          daysAway: dB,
          branch: getBranchLabelById(allBranches, c.branch_id),
        });
      }
    }
    if (eventFilter === 'anniversary' || eventFilter === 'both') {
      const dA = daysUntilAnnualMmDd(c.anniversary_date, now);
      if (dA !== null && (isUpcoming ? dA > 0 && dA <= horizonDays : dA === 0)) {
        matches.push({
          name: c.customer_name,
          phone: c.phone,
          eventLabel: '💍 Anniversary',
          rawDate: c.anniversary_date!.slice(0, 10),
          daysAway: dA,
          branch: getBranchLabelById(allBranches, c.branch_id),
        });
      }
    }
  });

  matches.sort((a, b) => a.daysAway - b.daysAway);

  const eventWord =
    eventFilter === 'birthday'
      ? 'birthday'
      : eventFilter === 'anniversary'
        ? 'anniversary'
        : 'birthday or anniversary';

  if (matches.length === 0) {
    const missingCount = customers.filter((c) =>
      eventFilter === 'birthday' ? !c.dob : eventFilter === 'anniversary' ? !c.anniversary_date : !c.dob && !c.anniversary_date
    ).length;
    return {
      toolName: 'query_customer_celebrations',
      success: true,
      markdownText: isUpcoming
        ? `No customers in **${scope.label}** have an upcoming ${eventWord} in the next ${horizonDays} days from **${todayIso}**.` +
          (missingCount > 0 ? ` *(${missingCount} of ${customers.length} customer records currently have no date saved in Customer Master.)*` : '')
        : `No customers in **${scope.label}** are celebrating a ${eventWord} today (**${todayIso}**).` +
          (missingCount > 0 ? ` *(${missingCount} of ${customers.length} customer records have no date saved yet.)*` : ''),
      quickChips: [
        { label: '📅 Check Upcoming (Next 30 Days)', action: 'query', payload: 'Show upcoming birthdays and anniversaries' },
        { label: '👥 Update Dates in Customer Master', action: 'navigate', payload: { section: 'masters', subView: 'customer_master' } },
      ],
    };
  }

  const rows = matches.map((m) => [
    m.name,
    m.phone,
    m.eventLabel,
    m.rawDate,
    m.daysAway === 0 ? 'Today' : `In ${m.daysAway} day${m.daysAway === 1 ? '' : 's'}`,
    m.branch,
  ]);

  const bulletPreview = matches
    .slice(0, 5)
    .map((m) => `- **${m.name}** (${m.phone}) — ${m.eventLabel} on **${m.rawDate}**`)
    .join('\n');

  const moreNote =
    matches.length > 5
      ? `\n*(Showing top 5 above; all **${matches.length}** records are in the table below.)*`
      : '';

  return {
    toolName: 'query_customer_celebrations',
    success: true,
    markdownText:
      (isUpcoming
        ? `🎉 **Upcoming ${eventFilter === 'both' ? 'Birthdays & Anniversaries' : eventFilter === 'birthday' ? 'Birthdays' : 'Anniversaries'} (Next ${horizonDays} Days • ${scope.label})** — Found **${matches.length}**:`
        : `🎉 **Today's ${eventFilter === 'both' ? 'Birthdays & Anniversaries' : eventFilter === 'birthday' ? 'Birthdays' : 'Anniversaries'} (${todayIso} • ${scope.label})** — **${matches.length}** customer${matches.length === 1 ? '' : 's'}:`) +
      `\n${bulletPreview}${moreNote}`,
    tableData: makeTable(
      isUpcoming ? `Upcoming Celebrations (${scope.label})` : `Today's Celebrations (${todayIso})`,
      ['Customer Name', 'Mobile Number', 'Event', 'Recorded Date', 'When', 'Branch'],
      rows,
      { section: 'masters', subView: 'customer_master', label: 'Open Customer Master' }
    ),
  };
}

// ============================================================================
// 2. CUSTOMER COUNT (BRANCH-AWARE IN ONE SENTENCE) [REQ #4]
// ============================================================================

export function resolveCustomerCount(
  args: Record<string, any>,
  context: ErpContext
): ToolExecutionResult {
  const rawQuery = String(args.raw_query || '');
  const scope = resolveBranchScope(context, rawQuery);
  const allCustomers = buildUnifiedCustomerRows(context);

  const countForBranch = (bId: string) =>
    allCustomers.filter((c) => c.branch_id === bId).length;

  let sentence = '';
  if (scope.mode === 'single') {
    const cnt = countForBranch(scope.branchIds[0]);
    sentence = `There ${cnt === 1 ? 'is' : 'are'} **${cnt}** registered customer${cnt === 1 ? '' : 's'} in **${scope.label}**.`;
  } else if (scope.mode === 'multi') {
    const parts = scope.branches.map((b) => `**${b.city}**: ${countForBranch(b.id)}`);
    const combined = scope.branches.reduce((s, b) => s + countForBranch(b.id), 0);
    sentence = `Combined registered customers across **${scope.label}**: **${combined}** (${parts.join(', ')}).`;
  } else {
    const allBranches = scope.branches;
    const total = allCustomers.length;
    const parts = allBranches.map((b) => `${b.city}: **${countForBranch(b.id)}**`);
    sentence = `There are **${total}** registered customers across **All Branches** (${parts.join(', ')}).`;
  }

  return {
    toolName: 'query_customer_count',
    success: true,
    markdownText: sentence,
    quickChips: [
      { label: '💳 Customer Receivables', action: 'query', payload: 'How much payment is receivable from customers?' },
      { label: '👥 Open Customer Master', action: 'navigate', payload: { section: 'masters', subView: 'customer_master' } },
    ],
  };
}

// ============================================================================
// 3. BHISHI DUE INSTALLMENTS LIST [REQ #5]
// ============================================================================

function computeNextDueDate(lastDateIso: string): string {
  const base = /^\d{4}-\d{2}-\d{2}/.test(lastDateIso) ? new Date(lastDateIso.slice(0, 10) + 'T00:00:00') : new Date();
  const next = new Date(base);
  next.setMonth(next.getMonth() + 1);
  return toLocalIsoDate(next);
}

function diffDays(fromIso: string, toIso: string): number {
  const a = new Date(fromIso.slice(0, 10) + 'T00:00:00').getTime();
  const b = new Date(toIso.slice(0, 10) + 'T00:00:00').getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export function resolveBhishiDueList(
  _args: Record<string, any>,
  context: ErpContext
): ToolExecutionResult {
  const members: GoldSchemeMemberRecord[] =
    context.goldSchemeMembers && context.goldSchemeMembers.length > 0
      ? context.goldSchemeMembers
      : localDb.getTable<GoldSchemeMemberRecord[]>('erp_gold_scheme_members', INITIAL_GOLD_SCHEME_MEMBERS);

  const todayIso = toLocalIsoDate();
  const activeIncomplete = members.filter(
    (m) =>
      m.installments_paid < m.tenure_months &&
      !/matured|closed|cancelled/i.test(m.status || '')
  );

  const evaluated = activeIncomplete.map((m) => {
    const lastTx = m.transactions && m.transactions.length > 0
      ? m.transactions[m.transactions.length - 1].date
      : m.enrolled_at;
    const nextDue = m.installments_paid === 0 ? m.enrolled_at : computeNextDueDate(lastTx);
    const overdueDays = diffDays(nextDue, todayIso);
    const remainingCount = Math.max(0, m.tenure_months - m.installments_paid);
    return {
      member: m,
      lastTx,
      nextDue,
      overdueDays,
      remainingCount,
      isDueNow: overdueDays >= 0 || m.installments_paid === 0,
    };
  });

  const dueNow = evaluated.filter((e) => e.isDueNow);
  const displayList = dueNow.length > 0 ? dueNow : evaluated;
  const totalDueAmt = roundTo(displayList.reduce((s, e) => s + (Number(e.member.monthly_amt) || 0), 0), 2);

  if (displayList.length === 0) {
    return {
      toolName: 'query_bhishi_due',
      success: true,
      markdownText: `All active Bhishi members are completely up to date — there are no pending Bhishi installments due as of **${todayIso}**.`,
      quickChips: [
        { label: '🪙 View All Bhishi Members', action: 'query', payload: 'Show Bhishi scheme members' },
      ],
    };
  }

  const rows = displayList.map((e) => [
    e.member.member_no,
    e.member.name,
    e.member.phone,
    e.member.scheme_name,
    `${e.member.installments_paid}/${e.member.tenure_months} paid`,
    e.overdueDays > 0
      ? `${e.nextDue} (${e.overdueDays}d overdue)`
      : e.overdueDays === 0
        ? `${e.nextDue} (Due Today)`
        : `${e.nextDue} (Upcoming)`,
    formatCurrency(e.member.monthly_amt),
  ]);

  const summaryMsg =
    dueNow.length > 0
      ? `Found **${dueNow.length}** Bhishi customer${dueNow.length === 1 ? '' : 's'} with installments due as of **${todayIso}**, totaling **${formatCurrency(totalDueAmt)}** for the current cycle.`
      : `No Bhishi installments are overdue today (**${todayIso}**); **${displayList.length}** active member${displayList.length === 1 ? ' has' : 's have'} upcoming installments totaling **${formatCurrency(totalDueAmt)}**.`;

  return {
    toolName: 'query_bhishi_due',
    success: true,
    markdownText: summaryMsg,
    summaryCards: [
      {
        id: 'bh-due-cnt',
        title: dueNow.length > 0 ? 'Bhishi Payments Due' : 'Upcoming Active Bhishi',
        value: `${displayList.length} Members`,
        subtext: `Cycle Total Due: ${formatCurrency(totalDueAmt)}`,
        colorScheme: dueNow.length > 0 ? 'rose' : 'amber',
        navigationAction: { label: 'Collect EMI →', section: 'gold_scheme' },
      },
    ],
    tableData: makeTable(
      'Bhishi / Gold Scheme Due Installments',
      ['Member No', 'Customer Name', 'Mobile', 'Scheme Plan', 'Progress', 'Due Date', 'EMI Due (₹)'],
      rows,
      { section: 'gold_scheme', label: 'Open Gold Scheme Ledger' }
    ),
  };
}

// ============================================================================
// 4. URD COLLECTION REPORTS (TODAY, YESTERDAY, SPECIFIC DATE, THIS MONTH) [REQ #8]
// ============================================================================

export function resolveUrdCollectionReport(
  args: Record<string, any>,
  context: ErpContext
): ToolExecutionResult {
  const rawQuery = String(args.raw_query || '');
  const scope = resolveBranchScope(context, rawQuery);
  const dateScope = extractDateScopeFromQuery(rawQuery);
  const allBranches = context.branches && context.branches.length > 0 ? context.branches : INITIAL_BRANCHES;

  const matchesDate = (dateStr?: string): boolean => {
    const d = (dateStr || '').slice(0, 10);
    if (!d) return false;
    if (dateScope.mode === 'this_month' && dateScope.monthPrefix) {
      return d.startsWith(dateScope.monthPrefix);
    }
    if (dateScope.mode === 'this_week') {
      const now = new Date();
      const diff = diffDays(d, toLocalIsoDate(now));
      return diff >= 0 && diff <= 6;
    }
    if (dateScope.targetDate) {
      return d === dateScope.targetDate;
    }
    return true;
  };

  interface UrdTxn {
    date: string;
    refNo: string;
    customer: string;
    source: string;
    branch: string;
    details: string;
    amount: number;
    weightGm?: number;
  }

  const collected: UrdTxn[] = [];
  const seenRefs = new Set<string>();

  // 1. Sales Invoices with URD exchange deduction
  (context.salesInvoices || []).forEach((inv) => {
    const br = inv.branch_id || 'mumbai';
    if (!scope.branchIds.includes(br)) return;
    if ((inv.urd_amount || 0) > 0 && matchesDate(inv.invoice_date)) {
      seenRefs.add(inv.invoice_no);
      collected.push({
        date: inv.invoice_date.slice(0, 10),
        refNo: inv.invoice_no,
        customer: inv.customer_name,
        source: 'Sales URD Exchange',
        branch: getBranchLabelById(allBranches, br),
        details: inv.items.map((i) => i.item_name).join(', '),
        amount: Number(inv.urd_amount) || 0,
      });
    }
  });

  // 2. Order Bookings with URD adjustment
  (context.orders || []).forEach((ord) => {
    const br = resolveRecordBranchId(ord, 'mumbai');
    if (!scope.branchIds.includes(br)) return;
    const urdAmt = Number(ord.payment?.manual_urd_amt) || 0;
    if ((urdAmt > 0 || Boolean(ord.payment?.urd_bill_no)) && matchesDate(ord.header?.bill_date)) {
      const key = ord.order_no;
      seenRefs.add(key);
      collected.push({
        date: (ord.header?.bill_date || '').slice(0, 10),
        refNo: ord.payment?.urd_bill_no || ord.order_no,
        customer: ord.header?.customer_n || 'Customer',
        source: 'Order URD Receipt',
        branch: getBranchLabelById(allBranches, br),
        details: ord.items?.[0]?.item_name || 'Custom Order URD',
        amount: urdAmt,
      });
    }
  });

  // 3. Day Book entries with urd_amt > 0 (not already added)
  (context.daybook || []).forEach((db) => {
    const br = resolveRecordBranchId(db, 'mumbai');
    if (!scope.branchIds.includes(br)) return;
    if ((db.urd_amt || 0) > 0 && matchesDate(db.date) && !seenRefs.has(db.invoice_no)) {
      seenRefs.add(db.invoice_no);
      collected.push({
        date: db.date.slice(0, 10),
        refNo: db.invoice_no,
        customer: db.details?.split('(')[0]?.trim() || 'Counter Customer',
        source: `Day Book (${db.invoice_type})`,
        branch: getBranchLabelById(allBranches, br),
        details: db.details || db.invoice_type,
        amount: Number(db.urd_amt) || 0,
      });
    }
  });

  // 4. URD Stock Lots inwarded matching date
  (context.stockItems || []).forEach((stk) => {
    if (!stk.is_urd) return;
    const br = resolveRecordBranchId(stk, 'mumbai');
    if (!scope.branchIds.includes(br)) return;
    if (stk.inward_date && matchesDate(stk.inward_date) && (!stk.source_invoice_no || !seenRefs.has(stk.source_invoice_no))) {
      collected.push({
        date: stk.inward_date.slice(0, 10),
        refNo: stk.tag_no || stk.source_invoice_no || stk.id,
        customer: stk.supplier_name || 'URD Scrap Counter',
        source: 'URD Vault Inward',
        branch: getBranchLabelById(allBranches, br),
        details: stk.item_name,
        amount: Number(stk.total_value) || 0,
        weightGm: Number(stk.net_wt) || 0,
      });
    }
  });

  collected.sort((a, b) => b.date.localeCompare(a.date));
  const totalUrdAmt = roundTo(collected.reduce((s, u) => s + u.amount, 0), 2);
  const totalUrdWt = roundTo(collected.reduce((s, u) => s + (u.weightGm || 0), 0), 3);

  if (collected.length === 0) {
    return {
      toolName: 'query_urd_collections',
      success: true,
      markdownText: `No URD (old gold exchange/scrap) collections were recorded for **${dateScope.label}** in **${scope.label}** (**₹0.00**).`,
      quickChips: [
        { label: '📅 Check Monthly URD', action: 'query', payload: 'Show this month gathered URD' },
        { label: '💰 Open Day Book (F10)', action: 'navigate', payload: { section: 'accounts', subView: 'day_book' } },
      ],
    };
  }

  return {
    toolName: 'query_urd_collections',
    success: true,
    markdownText: `🔥 **URD Collection Report — ${dateScope.label} (${scope.label})**: Collected **${formatCurrency(totalUrdAmt)}** across **${collected.length}** transaction${collected.length === 1 ? '' : 's'}${totalUrdWt > 0 ? ` (${formatWeight(totalUrdWt)} vault lot)` : ''}.`,
    summaryCards: [
      {
        id: 'urd-tot',
        title: `URD Collected (${dateScope.label})`,
        value: formatCurrency(totalUrdAmt),
        subtext: `${collected.length} transactions in ${scope.label}`,
        colorScheme: 'amber',
      },
    ],
    tableData: makeTable(
      `URD Collections — ${dateScope.label}`,
      ['Date', 'Voucher / Ref', 'Customer', 'Source & Details', 'Branch', 'URD Amount (₹)'],
      collected.map((u) => [
        u.date,
        u.refNo,
        u.customer,
        `${u.source} — ${u.details}`,
        u.branch,
        formatCurrency(u.amount),
      ]),
      { section: 'accounts', subView: 'day_book', label: 'Open Day Book URD Column' }
    ),
  };
}

// ============================================================================
// 5. KARAGIR PENDING ORDERS [REQ #9]
// ============================================================================

export function resolveKaragirPendingOrders(
  args: Record<string, any>,
  context: ErpContext
): ToolExecutionResult {
  const rawQuery = String(args.raw_query || '');
  const scope = resolveBranchScope(context, rawQuery);
  const allBranches = context.branches && context.branches.length > 0 ? context.branches : INITIAL_BRANCHES;
  const todayIso = toLocalIsoDate();

  const pendingOrders = (context.orders || []).filter((ord) => {
    const br = resolveRecordBranchId(ord, 'mumbai');
    if (!scope.branchIds.includes(br)) return false;
    const st = (ord.status || '').toLowerCase();
    return !['delivered', 'cancelled', 'completed'].includes(st);
  });

  if (pendingOrders.length === 0) {
    return {
      toolName: 'query_karagir_pending_orders',
      success: true,
      markdownText: `There are currently **0** pending Karagir orders in **${scope.label}**.`,
      quickChips: [
        { label: '📋 Open Orders Console (F7)', action: 'navigate', payload: { section: 'transactions', subView: 'new_order' } },
      ],
    };
  }

  interface KaragirGroup {
    karagirName: string;
    orderCount: number;
    pendingQty: number;
    orders: NewOrderBookingRecord[];
  }

  const byKaragir = new Map<string, KaragirGroup>();
  pendingOrders.forEach((ord) => {
    const kName =
      ord.karagir_assignment?.karagir_name ||
      ord.assigned_karagir ||
      'Unassigned Workshop Queue';
    const qty = ord.items.reduce((s, it) => s + (Number(it.qty) || 1), 0);
    const grp = byKaragir.get(kName) || { karagirName: kName, orderCount: 0, pendingQty: 0, orders: [] };
    grp.orderCount += 1;
    grp.pendingQty += qty;
    grp.orders.push(ord);
    byKaragir.set(kName, grp);
  });

  const groups = Array.from(byKaragir.values());
  const totalPendingQty = groups.reduce((s, g) => s + g.pendingQty, 0);

  const summaryLines = groups.map(
    (g) =>
      `- **${g.karagirName}** — **${g.orderCount}** pending order${g.orderCount === 1 ? '' : 's'} (**${g.pendingQty} pcs**)`
  );

  const tableRows: (string | number)[][] = [];
  groups.forEach((g) => {
    g.orders.forEach((o) => {
      const startDate = o.karagir_assignment?.assigned_date || o.karagir_issue_date || o.header?.bill_date || o.created_at;
      const days = startDate ? `${Math.max(0, diffDays(startDate, todayIso))} days` : '—';
      const promised = o.karagir_assignment?.promised_date || o.header?.delivery_date || '';
      const qty = o.items.reduce((s, it) => s + (Number(it.qty) || 1), 0);
      const itemSummary = o.items.map((it) => `${it.item_name} (${formatWeight(it.net_wt)})`).join(', ');
      tableRows.push([
        `${g.karagirName} (${g.orderCount} pend / ${g.pendingQty} qty)`,
        `${o.order_no} • ${o.header?.customer_n || ''}`,
        itemSummary,
        `${qty} pc`,
        `${o.status} (${getBranchLabelById(allBranches, resolveRecordBranchId(o, 'mumbai'))})`,
        promised ? `${days} (Due ${promised})` : days,
      ]);
    });
  });

  return {
    toolName: 'query_karagir_pending_orders',
    success: true,
    markdownText: `🔨 **Karagir Pending Orders (${scope.label})** — **${pendingOrders.length}** pending orders (**${totalPendingQty} pcs**) across **${groups.length}** artisan group${groups.length === 1 ? '' : 's'}:\n${summaryLines.join('\n')}`,
    summaryCards: [
      {
        id: 'kar-pend-cnt',
        title: `Pending Karagir Orders (${scope.label})`,
        value: `${pendingOrders.length} Orders / ${totalPendingQty} Pcs`,
        subtext: `Across ${groups.length} artisans/queues`,
        colorScheme: 'amber',
        navigationAction: { label: 'Open Orders →', section: 'transactions', subView: 'new_order' },
      },
    ],
    tableData: makeTable(
      `Karagir-Wise Pending Orders (${scope.label})`,
      ['Karagir (Count / Total Qty)', 'Order & Customer', 'Ornament Details', 'Qty', 'Status & Branch', 'Duration / Due'],
      tableRows,
      { section: 'transactions', subView: 'new_order', label: 'Manage Workshop Orders (F7)' }
    ),
  };
}

// ============================================================================
// 6. CUSTOMER RECEIVABLE OUTSTANDING + CLICKABLE DRILL-DOWN CARD [REQ #11]
// ============================================================================

export function resolveCustomerReceivables(
  args: Record<string, any>,
  context: ErpContext
): ToolExecutionResult {
  const rawQuery = String(args.raw_query || '');
  const scope = resolveBranchScope(context, rawQuery);
  const allBranches = context.branches && context.branches.length > 0 ? context.branches : INITIAL_BRANCHES;

  const scopedRows = buildUnifiedCustomerRows(context)
    .filter((c) => scope.branchIds.includes(c.branch_id) && c.pending_amount > 0)
    .sort((a, b) => b.pending_amount - a.pending_amount);

  const totalPending = roundTo(scopedRows.reduce((s, c) => s + c.pending_amount, 0), 2);
  const totalBilled = roundTo(scopedRows.reduce((s, c) => s + c.total_amount, 0), 2);
  const totalPaid = roundTo(scopedRows.reduce((s, c) => s + c.amount_paid, 0), 2);
  const totalPendingGold = roundTo(scopedRows.reduce((s, c) => s + c.pending_wt, 0), 3);

  const navParams = {
    bookType: 'Sundry Debtor',
    branchIds: scope.branchIds,
    branchLabel: scope.label,
  };

  if (scopedRows.length === 0) {
    return {
      toolName: 'query_customer_receivables',
      success: true,
      markdownText: `Total customer payment receivable in **${scope.label}** is **₹0.00** (no pending customer balances).`,
      summaryCards: [
        {
          id: 'recv-zero',
          title: `Total Receivable (${scope.label})`,
          value: '₹0.00',
          subtext: '0 customers with pending balance',
          colorScheme: 'emerald',
          navigationAction: { label: 'Open List →', section: 'accounts', subView: 'book_display', params: navParams },
        },
      ],
    };
  }

  let headline = '';
  if (scope.mode === 'multi') {
    const perBranch = scope.branches.map((b) => {
      const bTot = roundTo(
        scopedRows.filter((r) => r.branch_id === b.id).reduce((s, r) => s + r.pending_amount, 0),
        2
      );
      return `**${b.city}**: ${formatCurrency(bTot)}`;
    });
    headline = `Total customer payment receivable across **${scope.label}** is **${formatCurrency(totalPending)}** (${perBranch.join(', ')}) from **${scopedRows.length}** customer${scopedRows.length === 1 ? '' : 's'}. Click the card below to open the full customer-wise pending payment list.`;
  } else {
    headline = `Total customer payment receivable in **${scope.label}** is **${formatCurrency(totalPending)}** across **${scopedRows.length}** customer${scopedRows.length === 1 ? '' : 's'}${totalPendingGold > 0 ? ` (plus **${formatWeight(totalPendingGold)}** pending gold)` : ''}. Click the summary card below to open the customer-wise pending payment list.`;
  }

  return {
    toolName: 'query_customer_receivables',
    success: true,
    markdownText: headline,
    summaryCards: [
      {
        id: 'recv-total-card',
        title: `Customer Receivable (${scope.label})`,
        value: formatCurrency(totalPending),
        subtext: `${scopedRows.length} Customers • Paid ${formatCurrency(totalPaid)} of ${formatCurrency(totalBilled)}`,
        colorScheme: 'rose',
        navigationAction: {
          label: 'View Pending List →',
          section: 'accounts',
          subView: 'book_display',
          params: navParams,
        },
      },
    ],
    tableData: makeTable(
      `Customer Pending Payments (${scope.label})`,
      ['Customer Name', 'Mobile Number', 'Total Amount', 'Amount Paid', 'Pending Amount', 'Due Date'],
      scopedRows.map((c) => [
        `${c.customer_name} (${getBranchLabelById(allBranches, c.branch_id)})`,
        c.phone,
        formatCurrency(c.total_amount),
        formatCurrency(c.amount_paid),
        formatCurrency(c.pending_amount),
        c.due_date || '—',
      ]),
      { section: 'accounts', subView: 'book_display', params: navParams, label: 'Open Customer Pending Payments' }
    ),
  };
}
