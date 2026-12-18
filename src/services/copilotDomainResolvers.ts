import type { ChatTableData, ErpContext, TaskType } from './aiChatbotService';
import type { ToolExecutionResult } from './toolResolvers';
import {
  BranchInfo,
  CustomerRecord,
  GoldSchemeMemberRecord,
  GoldSchemePlan,
  ShopCatalogueConfig,
  StockItem,
  StockRefillItem,
} from '../types/erp';
import { formatCurrency, formatWeight, roundTo } from '../utils/calculations';
import {
  INITIAL_BRANCHES,
  computeAllBranchesData,
  BranchMetricsSummary,
} from '../utils/branchEngine';
import {
  summarizeGstLedger,
  computeFinancialStatements,
  debtorsToCustomers,
} from '../utils/accountingEngine';
import {
  INITIAL_SHOP_CATALOGUES,
  buildShopCatalogueUrl,
  buildNamabhDirectItemUrl,
  buildCatalogueProducts,
  getAppOrigin,
  isStockItemPublishedForShop,
} from '../utils/catalogueEngine';
import {
  INITIAL_GOLD_SCHEME_PLANS,
  INITIAL_GOLD_SCHEME_MEMBERS,
} from '../utils/goldSchemeEngine';
import { buildPartnerPortalLink, formatWhatsAppDigits } from '../utils/partnerLinks';
import { localDb } from './localDatabaseService';
import { bullionRatesService, calculateAllKaratRates } from './bullionRatesService';

// ============================================================================
// SHARED MERGE & EXTRACTION HELPERS
// ============================================================================

interface MergedCustomerView extends CustomerRecord {
  debtorBalance: number;
  pendingGoldWt: number;
  invoiceCount: number;
  totalBilled: number;
  ordersCount: number;
  ordersAdvance: number;
}

function getMergedCustomers(context: ErpContext): MergedCustomerView[] {
  const baseList: CustomerRecord[] =
    context.customers && context.customers.length > 0
      ? context.customers
      : debtorsToCustomers(context.debtors || []);

  const byKey = new Map<string, MergedCustomerView>();
  const makeKey = (name: string, phone?: string) =>
    `${(name || '').trim().toLowerCase()}|${(phone || '').replace(/\D/g, '').slice(-10)}`;

  const seedFromCustomer = (c: CustomerRecord): MergedCustomerView => {
    const signedOpening =
      c.balance_type === 'Cr' ? -(Number(c.opening_balance) || 0) : Number(c.opening_balance) || 0;
    return {
      ...c,
      debtorBalance: signedOpening,
      pendingGoldWt: Number(c.pending_wt) || 0,
      invoiceCount: 0,
      totalBilled: 0,
      ordersCount: 0,
      ordersAdvance: 0,
    };
  };

  baseList.forEach((c) => {
    byKey.set(makeKey(c.customer_name, c.phone), seedFromCustomer(c));
  });

  // Merge live Sundry Debtors subledger balances
  (context.debtors || []).forEach((d, idx) => {
    const kExact = makeKey(d.customer_name, d.phone);
    let existing = byKey.get(kExact);
    if (!existing) {
      for (const [, val] of byKey.entries()) {
        if (
          (d.code && val.customer_code === d.code) ||
          val.customer_name.toLowerCase() === d.customer_name.toLowerCase()
        ) {
          existing = val;
          break;
        }
      }
    }
    if (existing) {
      existing.debtorBalance = Number(d.balance ?? existing.debtorBalance) || 0;
      existing.pendingGoldWt = Number(d.pending_wt ?? existing.pendingGoldWt) || 0;
    } else {
      byKey.set(kExact, {
        id: `debtor-${d.code || idx + 1}`,
        customer_code: d.code || `CUST-${String(idx + 1).padStart(3, '0')}`,
        customer_name: d.customer_name,
        phone: d.phone || '',
        state: 'Maharashtra (27)',
        opening_balance: Number(d.balance) || 0,
        balance_type: 'Dr',
        pending_wt: Number(d.pending_wt) || 0,
        status: 'Active',
        debtorBalance: Number(d.balance) || 0,
        pendingGoldWt: Number(d.pending_wt) || 0,
        invoiceCount: 0,
        totalBilled: 0,
        ordersCount: 0,
        ordersAdvance: 0,
      });
    }
  });

  // Aggregate sales invoices & orders per customer
  const all = Array.from(byKey.values());
  (context.salesInvoices || []).forEach((inv) => {
    const target = all.find(
      (c) =>
        (inv.customer_code && c.customer_code === inv.customer_code) ||
        c.customer_name.toLowerCase() === (inv.customer_name || '').trim().toLowerCase()
    );
    if (target) {
      target.invoiceCount += 1;
      target.totalBilled = roundTo(target.totalBilled + (Number(inv.total_bill) || 0), 2);
    }
  });

  (context.orders || []).forEach((ord) => {
    const custName = (ord.header?.customer_n || '').trim().toLowerCase();
    const target = all.find(
      (c) =>
        c.customer_name.toLowerCase() === custName ||
        (ord.header?.ph_no && c.phone && c.phone.endsWith(ord.header.ph_no.slice(-10)))
    );
    if (target) {
      target.ordersCount += 1;
      target.ordersAdvance = roundTo(
        target.ordersAdvance +
          (Number(ord.payment?.advance_amt) || Number(ord.payment?.cash_received) || 0),
        2
      );
    }
  });

  return all;
}

function getLiveBhishiData(context: ErpContext): {
  plans: GoldSchemePlan[];
  members: GoldSchemeMemberRecord[];
} {
  const plans =
    context.goldSchemePlans && context.goldSchemePlans.length > 0
      ? context.goldSchemePlans
      : localDb.getTable<GoldSchemePlan[]>('erp_gold_scheme_plans', INITIAL_GOLD_SCHEME_PLANS);
  const members =
    context.goldSchemeMembers && context.goldSchemeMembers.length > 0
      ? context.goldSchemeMembers
      : localDb.getTable<GoldSchemeMemberRecord[]>('erp_gold_scheme_members', INITIAL_GOLD_SCHEME_MEMBERS);
  return { plans, members };
}

function makeGrid(
  title: string,
  headers: string[],
  rows: (string | number)[][],
  navigationAction?: { label: string; section: string; subView?: string },
  subtitle?: string
): ChatTableData {
  const columns = headers.map((label, idx) => ({
    key: `col_${idx}`,
    label,
    align: (idx > 0 ? 'right' : 'left') as 'left' | 'right',
    format: 'text' as const,
  }));
  const mappedRows = rows.map((row) => {
    const rec: Record<string, any> = {};
    headers.forEach((_, idx) => {
      rec[`col_${idx}`] = row[idx] ?? '';
    });
    return rec;
  });
  return {
    title,
    subtitle,
    columns,
    rows: mappedRows,
    navigationAction,
  };
}

function findMatchingBranches(branches: BranchInfo[], queryText: string): BranchInfo[] {
  const lower = (queryText || '').toLowerCase();
  const matched: BranchInfo[] = [];
  for (const b of branches) {
    const tokens = [
      b.id.toLowerCase(),
      b.code.toLowerCase(),
      b.city.toLowerCase(),
      b.shortName.toLowerCase(),
      (b.tag || '').toLowerCase(),
    ];
    if (tokens.some((tok) => tok && lower.includes(tok))) {
      matched.push(b);
    }
  }
  return matched;
}

function matchCustomersInQuery(customers: MergedCustomerView[], queryText: string): MergedCustomerView[] {
  const lower = (queryText || '').toLowerCase();
  const found: MergedCustomerView[] = [];
  const seen = new Set<string>();

  for (const c of customers) {
    const cleanName = c.customer_name
      .toLowerCase()
      .replace(/\b(mr|mrs|ms|smt|shri|dr)\.?\s*/g, '')
      .trim();
    const parts = cleanName.split(/\s+/).filter((p) => p.length >= 3);
    const codeMatch = c.customer_code && lower.includes(c.customer_code.toLowerCase());
    const panMatch = c.pan_no && lower.includes(c.pan_no.toLowerCase());
    const phoneDigits = c.phone.replace(/\D/g, '').slice(-10);
    const phoneMatch = phoneDigits.length === 10 && lower.includes(phoneDigits);
    const fullNameMatch = cleanName.length >= 3 && lower.includes(cleanName);
    const partMatch =
      parts.length >= 2
        ? parts.filter((p) => lower.includes(p)).length >= 1 &&
          (lower.includes(parts[0]) && (lower.includes(parts[1]) || parts[0].length >= 5))
        : parts[0] && parts[0].length >= 4 && lower.includes(parts[0]);

    if ((codeMatch || panMatch || phoneMatch || fullNameMatch || partMatch) && !seen.has(c.id)) {
      seen.add(c.id);
      found.push(c);
    }
  }
  return found;
}

function findStockMatches(stockItems: StockItem[], queryText: string): StockItem[] {
  const q = (queryText || '').toLowerCase().trim();
  if (!q) return [];
  // Exact tag or id first
  const exact = stockItems.filter(
    (s) =>
      s.id.toLowerCase() === q ||
      (s.tag_no && q.includes(s.tag_no.toLowerCase())) ||
      (s.huid && q.includes(s.huid.toLowerCase()))
  );
  if (exact.length > 0) return exact;

  const stopWords = new Set([
    'for', 'the', 'and', 'with', 'link', 'url', 'digital', 'stock', 'catalogue', 'catalog',
    'share', 'give', 'show', 'get', 'find', 'sell', 'sale', 'bill', 'invoice', 'order',
    'book', 'make', 'create', 'new', 'gold', 'item', 'ornament', 'jewellery', '22k', '24k', '18k', '916',
    'please', 'from', 'shop', 'branch', 'mumbai', 'pune', 'thane', 'to', 'of', 'a', 'an', 'in',
  ]);
  const tokens = q
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !stopWords.has(t));

  if (tokens.length === 0) {
    // Fallback on metal / karat keywords
    return stockItems.filter((s) => {
      const name = `${s.item_name} ${s.category}`.toLowerCase();
      if (q.includes('silver') && name.includes('silver')) return true;
      if (q.includes('diamond') && name.includes('diamond')) return true;
      if (q.includes('24k') && s.purity >= 99) return true;
      return false;
    });
  }

  return stockItems
    .map((item) => {
      const hay = `${item.item_name} ${item.category} ${item.tag_no || ''}`.toLowerCase();
      const score = tokens.reduce((acc, tok) => acc + (hay.includes(tok) ? 1 : 0), 0);
      return { item, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.item);
}

// ============================================================================
// 1. MULTI-BRANCH CALCULATIONS & COMPARISONS
// ============================================================================

export function resolveCalculateBranches(
  args: Record<string, any>,
  context: ErpContext
): ToolExecutionResult {
  const branches =
    context.branches && context.branches.length > 0 ? context.branches : INITIAL_BRANCHES;
  const { summaries, consolidated } = computeAllBranchesData(branches, {
    stockItems: context.stockItems || [],
    orders: context.orders || [],
    purchases: context.purchases || [],
    daybook: context.daybook || [],
    salesInvoices: context.salesInvoices || [],
    refineries: context.refineries || [],
    shopCatalogues: context.shopCatalogues || INITIAL_SHOP_CATALOGUES,
    catalogueEnquiries: context.catalogueEnquiries || [],
    gold22kRate: context.gold22kRate,
    gold24kRate: context.gold24kRate,
    silverRate: context.silverRate,
  });

  const combinedText = `${args.branch_a || ''} ${args.branch_b || ''} ${args.raw_query || ''}`.toLowerCase();
  const explicitA = args.branch_a ? findMatchingBranches(branches, String(args.branch_a))[0] : undefined;
  const explicitB = args.branch_b ? findMatchingBranches(branches, String(args.branch_b))[0] : undefined;
  const mentioned = findMatchingBranches(branches, combinedText);

  const branchA = explicitA || mentioned[0];
  const branchB =
    explicitB && explicitB.id !== branchA?.id
      ? explicitB
      : mentioned.find((b) => b.id !== branchA?.id);

  const origin = getAppOrigin();
  const sumMap = new Map<string, BranchMetricsSummary>(
    summaries.map((s) => [s.branch.id, s])
  );

  // MODE A: HEAD-TO-HEAD COMPARISON + EXACT DELTAS BETWEEN TWO BRANCHES
  if (branchA && branchB) {
    const a = sumMap.get(branchA.id)!;
    const b = sumMap.get(branchB.id)!;

    const valDiff = roundTo(a.stockValuation - b.stockValuation, 2);
    const wtDiff = roundTo(a.stockNetWt - b.stockNetWt, 3);
    const collDiff = roundTo(a.totalCollections - b.totalCollections, 2);
    const cashDiff = roundTo(a.netCashFlow - b.netCashFlow, 2);
    const ordDiff = roundTo(a.ordersValue - b.ordersValue, 2);
    const purDiff = roundTo(a.purchasesValue - b.purchasesValue, 2);

    const fmtPct = (x: number, y: number) =>
      y > 0 ? `${x >= y ? '+' : ''}${(((x - y) / y) * 100).toFixed(1)}%` : 'N/A';

    const rows = [
      [
        'Stock Tags / Total Qty',
        `${a.stockCount} tags (${a.stockTotalQty} pcs)`,
        `${b.stockCount} tags (${b.stockTotalQty} pcs)`,
        `${a.stockTotalQty - b.stockTotalQty >= 0 ? '+' : ''}${a.stockTotalQty - b.stockTotalQty} pcs`,
      ],
      [
        'Stock Net Weight',
        `${formatWeight(a.stockNetWt)} (Fine ${formatWeight(a.stockFineWt)})`,
        `${formatWeight(b.stockNetWt)} (Fine ${formatWeight(b.stockFineWt)})`,
        `${wtDiff >= 0 ? '+' : ''}${formatWeight(wtDiff)} (${fmtPct(a.stockNetWt, b.stockNetWt)})`,
      ],
      [
        'Stock Valuation',
        formatCurrency(a.stockValuation),
        formatCurrency(b.stockValuation),
        `${valDiff >= 0 ? '+' : '-'}${formatCurrency(Math.abs(valDiff))} (${fmtPct(a.stockValuation, b.stockValuation)})`,
      ],
      [
        'Collections (Cash + Bank)',
        formatCurrency(a.totalCollections),
        formatCurrency(b.totalCollections),
        `${collDiff >= 0 ? '+' : '-'}${formatCurrency(Math.abs(collDiff))} (${fmtPct(a.totalCollections, b.totalCollections)})`,
      ],
      [
        'Net Cashflow',
        formatCurrency(a.netCashFlow),
        formatCurrency(b.netCashFlow),
        `${cashDiff >= 0 ? '+' : '-'}${formatCurrency(Math.abs(cashDiff))}`,
      ],
      [
        'Custom Orders (Active / Total)',
        `${a.activeOrdersCount}/${a.ordersCount} (${formatCurrency(a.ordersValue)})`,
        `${b.activeOrdersCount}/${b.ordersCount} (${formatCurrency(b.ordersValue)})`,
        `${ordDiff >= 0 ? '+' : '-'}${formatCurrency(Math.abs(ordDiff))}`,
      ],
      [
        'Bullion Purchases',
        `${a.purchasesCount} bills (${formatCurrency(a.purchasesValue)})`,
        `${b.purchasesCount} bills (${formatCurrency(b.purchasesValue)})`,
        `${purDiff >= 0 ? '+' : '-'}${formatCurrency(Math.abs(purDiff))}`,
      ],
      [
        'Catalogue Enquiries',
        `${a.catalogueEnquiriesCount} leads`,
        `${b.catalogueEnquiriesCount} leads`,
        `${a.catalogueEnquiriesCount - b.catalogueEnquiriesCount >= 0 ? '+' : ''}${a.catalogueEnquiriesCount - b.catalogueEnquiriesCount}`,
      ],
    ];

    const leader = a.stockValuation >= b.stockValuation ? a.branch.shortName : b.branch.shortName;

    return {
      toolName: 'calculate_branches',
      success: true,
      markdownText: `⚖️ **Branch Comparison: ${a.branch.shortName} vs ${b.branch.shortName}**\n\n` +
        `- **Stock Valuation Difference:** **${formatCurrency(Math.abs(valDiff))}** (${a.branch.city}: ${formatCurrency(a.stockValuation)} vs ${b.branch.city}: ${formatCurrency(b.stockValuation)})\n` +
        `- **Net Weight Difference:** **${formatWeight(Math.abs(wtDiff))}** (${a.branch.city}: ${formatWeight(a.stockNetWt)} vs ${b.branch.city}: ${formatWeight(b.stockNetWt)})\n` +
        `- **Collections Difference:** **${formatCurrency(Math.abs(collDiff))}** (${a.branch.city}: ${formatCurrency(a.totalCollections)} vs ${b.branch.city}: ${formatCurrency(b.totalCollections)})\n` +
        `- **Net Cashflow Delta:** **${cashDiff >= 0 ? '+' : '-'}${formatCurrency(Math.abs(cashDiff))}** | **Inventory Leader:** **${leader}**`,
      summaryCards: [
        {
          id: 'cmp-a',
          title: `${a.branch.code} • ${a.branch.city}`,
          value: formatCurrency(a.stockValuation),
          subtext: `${a.stockTotalQty} pcs • ${formatWeight(a.stockNetWt)} • Coll ${formatCurrency(a.totalCollections)}`,
          colorScheme: 'blue',
        },
        {
          id: 'cmp-b',
          title: `${b.branch.code} • ${b.branch.city}`,
          value: formatCurrency(b.stockValuation),
          subtext: `${b.stockTotalQty} pcs • ${formatWeight(b.stockNetWt)} • Coll ${formatCurrency(b.totalCollections)}`,
          colorScheme: 'purple',
        },
        {
          id: 'cmp-delta',
          title: `Stock Delta (${a.branch.city} − ${b.branch.city})`,
          value: `${valDiff >= 0 ? '+' : '-'}${formatCurrency(Math.abs(valDiff))}`,
          subtext: `Weight Δ ${wtDiff >= 0 ? '+' : ''}${formatWeight(wtDiff)} • Collections Δ ${collDiff >= 0 ? '+' : '-'}${formatCurrency(Math.abs(collDiff))}`,
          colorScheme: 'amber',
        },
      ],
      tableData: makeGrid(
        `${a.branch.city} vs ${b.branch.city} Comparison`,
        ['Metric', a.branch.city, b.branch.city, `Delta (${a.branch.city} − ${b.branch.city})`],
        rows,
        { section: 'branches', label: 'Open Branches Comparison Console' }
      ),
      quickChips: [
        { label: '🏢 All Branches Summary', action: 'send_query', payload: 'Show all branches consolidated summary' },
        { label: '🔗 Branch Catalogue Links', action: 'send_query', payload: 'Give digital catalogue links for all shops' },
      ],
    };
  }

  // MODE B: SINGLE BRANCH DEEP DIVE
  if (branchA && !combinedText.includes('all branch') && !combinedText.includes('consolidat') && !combinedText.includes('compare')) {
    const s = sumMap.get(branchA.id)!;
    const catUrl = s.catalogueSlug ? buildShopCatalogueUrl(s.catalogueSlug, origin) : '';
    const rows = [
      ['Vault Stock Valuation', `${s.stockCount} tags (${s.stockTotalQty} pcs, ${formatWeight(s.stockNetWt)})`, formatCurrency(s.stockValuation)],
      ['Gold / Silver / Diamond / URD', `Gold ${formatWeight(s.metalBreakdown.goldWt)} • Silver ${formatWeight(s.metalBreakdown.silverWt)} • Dia ${formatWeight(s.metalBreakdown.diamondWt)}`, `URD ${formatWeight(s.metalBreakdown.urdWt)}`],
      ['Collections (Cash + Bank)', `Cash In ${formatCurrency(s.cashReceived)} • Bank In ${formatCurrency(s.bankReceived)}`, formatCurrency(s.totalCollections)],
      ['Net Cash / Bank Flow', `Cash Paid ${formatCurrency(s.cashPaid)} • Bank Paid ${formatCurrency(s.bankPaid)}`, `Cash ${formatCurrency(s.netCashFlow)} / Bank ${formatCurrency(s.netBankFlow)}`],
      ['Custom Orders', `${s.activeOrdersCount} active / ${s.ordersCount} total (Adv ${formatCurrency(s.ordersAdvance)})`, formatCurrency(s.ordersValue)],
      ['Bullion Purchases', `${s.purchasesCount} purchase vouchers`, formatCurrency(s.purchasesValue)],
    ];

    return {
      toolName: 'calculate_branches',
      success: true,
      markdownText: `🏬 **${s.branch.name} (${s.branch.code})** — Manager: **${s.branch.managerName}** | GSTIN: \`${s.branch.gstin}\`\n` +
        `- **Vault Stock:** **${s.stockTotalQty} pcs** (${formatWeight(s.stockNetWt)} Net / ${formatWeight(s.stockFineWt)} Fine) = **${formatCurrency(s.stockValuation)}**\n` +
        `- **Collections:** **${formatCurrency(s.totalCollections)}** | **Net Cashflow:** **${formatCurrency(s.netCashFlow)}** | **Orders:** **${s.activeOrdersCount}** active (${formatCurrency(s.ordersValue)})\n` +
        (catUrl ? `- **Shop Digital Catalogue:** [Open ${s.branch.city} Catalogue](${catUrl})` : ''),
      summaryCards: [
        {
          id: 'br-val',
          title: `${s.branch.city} Stock Valuation`,
          value: formatCurrency(s.stockValuation),
          subtext: `${s.stockTotalQty} pcs • ${formatWeight(s.stockNetWt)} Net`,
          colorScheme: 'amber',
        },
        {
          id: 'br-coll',
          title: 'Total Collections',
          value: formatCurrency(s.totalCollections),
          subtext: `Net Cashflow: ${formatCurrency(s.netCashFlow)}`,
          colorScheme: 'emerald',
        },
        {
          id: 'br-ord',
          title: 'Orders & Purchases',
          value: `${s.ordersCount} Orders / ${s.purchasesCount} Pur`,
          subtext: `Balance Due: ${formatCurrency(s.ordersBalanceDue)}`,
          colorScheme: 'blue',
        },
      ],
      tableData: makeGrid(
        `${s.branch.shortName} Financial & Vault Summary`,
        ['Branch Metric', 'Details', 'Total / Net'],
        rows,
        { section: 'branches', label: 'Open Branches Module' }
      ),
    };
  }

  // MODE C: CONSOLIDATED ALL-BRANCHES OVERVIEW
  const rows = summaries.map((s) => [
    `${s.branch.shortName} (${s.branch.code})`,
    `${s.stockTotalQty} pcs (${formatWeight(s.stockNetWt)})`,
    formatCurrency(s.stockValuation),
    formatCurrency(s.totalCollections),
    `${s.ordersCount} (${formatCurrency(s.ordersBalanceDue)} due)`,
  ]);
  rows.push([
    `CONSOLIDATED (${consolidated.totalBranchCount} Branches)`,
    `${consolidated.stockTotalQty} pcs (${formatWeight(consolidated.stockNetWt)})`,
    formatCurrency(consolidated.stockValuation),
    formatCurrency(consolidated.totalCollections),
    `${consolidated.ordersCount} (${formatCurrency(consolidated.ordersBalanceDue)} due)`,
  ]);

  const branchSummaryText = summaries
    .map(
      (s) =>
        `- **${s.branch.city} (${s.branch.code})**: Stock **${formatCurrency(s.stockValuation)}** (${s.stockTotalQty} pcs, ${formatWeight(s.stockNetWt)}) • Collections **${formatCurrency(s.totalCollections)}** • Orders **${s.ordersCount}**`
    )
    .join('\n');

  return {
    toolName: 'calculate_branches',
    success: true,
    markdownText: `🏢 **Multi-Branch Consolidated & Branch-Wise Report (${consolidated.totalBranchCount} Showrooms)**\n${branchSummaryText}\n\n**Grand Consolidated Total:** Stock **${formatCurrency(consolidated.stockValuation)}** (${consolidated.stockTotalQty} pcs, ${formatWeight(consolidated.stockFineWt)} Fine) | Collections **${formatCurrency(consolidated.totalCollections)}** | Active Orders **${consolidated.activeOrdersCount}/${consolidated.ordersCount}**`,
    summaryCards: [
      {
        id: 'cons-stock',
        title: 'Consolidated Vault Valuation',
        value: formatCurrency(consolidated.stockValuation),
        subtext: `${consolidated.stockTotalQty} pcs • ${formatWeight(consolidated.stockNetWt)} Net across ${consolidated.totalBranchCount} branches`,
        colorScheme: 'amber',
      },
      {
        id: 'cons-coll',
        title: 'Consolidated Collections',
        value: formatCurrency(consolidated.totalCollections),
        subtext: `Net Cashflow: ${formatCurrency(consolidated.netCashFlow)}`,
        colorScheme: 'emerald',
      },
      {
        id: 'cons-ord',
        title: 'Consolidated Orders',
        value: `${consolidated.activeOrdersCount} Active / ${consolidated.ordersCount}`,
        subtext: `Order Value: ${formatCurrency(consolidated.ordersValue)} • Due: ${formatCurrency(consolidated.ordersBalanceDue)}`,
        colorScheme: 'blue',
      },
    ],
    tableData: makeGrid(
      'Multi-Branch Consolidated Comparison',
      ['Branch', 'Stock Qty / Net Wt', 'Stock Valuation', 'Collections', 'Orders & Due'],
      rows,
      { section: 'branches', label: 'Open Branches Comparison Console' }
    ),
    quickChips: [
      { label: '⚖️ Mumbai vs Pune', action: 'send_query', payload: 'Compare Mumbai vs Pune stock and collections' },
      { label: '⚖️ Pune vs Thane', action: 'send_query', payload: 'Compare Pune vs Thane branches' },
      { label: '🧮 All ERP Counts & Balances', action: 'send_query', payload: 'Count all entities and show all balances' },
    ],
  };
}

// ============================================================================
// 2. CUSTOMERS, ALL COUNTS & BALANCES, FINANCIALS & JEWELLERY CALCULATOR
// ============================================================================

function resolveAdhocJewelleryCalculator(rawQuery: string, args: Record<string, any>, context: ErpContext): ToolExecutionResult {
  const q = (rawQuery || '').toLowerCase();
  const wtMatch = q.match(/(\d+(?:\.\d+)?)\s*(?:gm|gms|gram|grams|g)\b/i);
  const netWt = Number(args.weight_gm) || (wtMatch ? parseFloat(wtMatch[1]) : 10);

  let purity = Number(args.purity_pct) || 91.6;
  let ratePerGm = context.gold22kRate;
  let metalLabel = '22K Gold (91.6%)';

  if (q.includes('24k') || q.includes('999') || purity >= 99) {
    purity = 99.5;
    ratePerGm = context.gold24kRate;
    metalLabel = '24K Pure Gold (99.5%)';
  } else if (q.includes('18k') || q.includes('750') || (purity > 70 && purity < 80)) {
    purity = 75.0;
    ratePerGm = roundTo((context.gold22kRate * 75.0) / 91.6, 2);
    metalLabel = '18K Gold (75.0%)';
  } else if (q.includes('silver') || q.includes('chandi')) {
    purity = 92.5;
    ratePerGm = context.silverRate;
    metalLabel = 'Silver (92.5%)';
  }

  const rateMatch = q.match(/(?:@|rate)\s*(?:₹|rs\.?)?\s*(\d{2,6}(?:\.\d+)?)/i);
  if (rateMatch) ratePerGm = parseFloat(rateMatch[1]);

  const makingMatch = q.match(/making\s*(?:₹|rs\.?)?\s*(\d{2,5})/i);
  const makingPerGm = args.making_per_gm !== undefined ? Number(args.making_per_gm) : (makingMatch ? parseFloat(makingMatch[1]) : 450);

  const fineWt = roundTo((netWt * purity) / 100, 3);
  const metalValue = roundTo(netWt * ratePerGm, 2);
  const makingTotal = roundTo(netWt * makingPerGm, 2);
  const hallmark = 45;
  const taxableValue = roundTo(metalValue + makingTotal + hallmark, 2);
  const gstAmt = roundTo(taxableValue * 0.03, 2);
  const totalWithGst = roundTo(taxableValue + gstAmt, 2);

  return {
    toolName: 'query_customers_and_balances',
    success: true,
    markdownText: `🧮 **Live Jewellery Price & Weight Calculation (${metalLabel})**\n` +
      `- **Net Weight:** **${formatWeight(netWt)}** (Pure Fine Wt: **${formatWeight(fineWt)}**)\n` +
      `- **Metal Value** (@ ₹${ratePerGm.toLocaleString('en-IN')}/g): **${formatCurrency(metalValue)}**\n` +
      `- **Making Charges** (₹${makingPerGm}/g × ${formatWeight(netWt)}): **${formatCurrency(makingTotal)}** + Hallmark ₹45\n` +
      `- **Taxable Amount:** **${formatCurrency(taxableValue)}** + **3% GST** (${formatCurrency(gstAmt)})\n` +
      `- **Estimated Final Invoice Total:** **${formatCurrency(totalWithGst)}**`,
    summaryCards: [
      { id: 'calc-metal', title: 'Metal Value', value: formatCurrency(metalValue), subtext: `${formatWeight(netWt)} @ ₹${ratePerGm.toLocaleString('en-IN')}/g`, colorScheme: 'amber' },
      { id: 'calc-gst', title: 'Taxable + 3% GST', value: formatCurrency(gstAmt), subtext: `Taxable: ${formatCurrency(taxableValue)}`, colorScheme: 'blue' },
      { id: 'calc-tot', title: 'Final Total (Incl. GST)', value: formatCurrency(totalWithGst), subtext: `Pure Fine Weight: ${formatWeight(fineWt)}`, colorScheme: 'emerald' },
    ],
  };
}

export function resolveQueryCustomersAndBalances(
  args: Record<string, any>,
  context: ErpContext
): ToolExecutionResult {
  const rawQuery = String(args.raw_query || '').trim();
  const qLower = rawQuery.toLowerCase();
  const scope = String(args.scope || '').toLowerCase();
  const customers = getMergedCustomers(context);

  // 1. Check Customer Lookup or Cross-Customer Math
  const explicitA = args.customer_query ? matchCustomersInQuery(customers, String(args.customer_query))[0] : undefined;
  const explicitB = args.compare_customer ? matchCustomersInQuery(customers, String(args.compare_customer))[0] : undefined;
  const matchedList = matchCustomersInQuery(customers, rawQuery);
  const custA = explicitA || matchedList[0];
  const custB = explicitB && explicitB.id !== custA?.id ? explicitB : matchedList.find((c) => c.id !== custA?.id);

  // Two-Customer Balance & Gold Comparison
  if (custA && custB) {
    const diffRupee = roundTo(custA.debtorBalance - custB.debtorBalance, 2);
    const combinedRupee = roundTo(custA.debtorBalance + custB.debtorBalance, 2);
    const diffGold = roundTo(custA.pendingGoldWt - custB.pendingGoldWt, 3);
    const combinedGold = roundTo(custA.pendingGoldWt + custB.pendingGoldWt, 3);

    return {
      toolName: 'query_customers_and_balances',
      success: true,
      markdownText: `👥 **Customer Balance Comparison: ${custA.customer_name} vs ${custB.customer_name}**\n` +
        `- **${custA.customer_name} (${custA.customer_code}):** Cash Receivable **${formatCurrency(custA.debtorBalance)}** | Pending Gold **${formatWeight(custA.pendingGoldWt)}**\n` +
        `- **${custB.customer_name} (${custB.customer_code}):** Cash Receivable **${formatCurrency(custB.debtorBalance)}** | Pending Gold **${formatWeight(custB.pendingGoldWt)}**\n` +
        `- **Difference (A − B):** **${diffRupee >= 0 ? '+' : '-'}${formatCurrency(Math.abs(diffRupee))}** & **${diffGold >= 0 ? '+' : ''}${formatWeight(diffGold)}** gold\n` +
        `- **Combined Receivable (A + B):** **${formatCurrency(combinedRupee)}** | **${formatWeight(combinedGold)}** gold`,
      summaryCards: [
        { id: 'c-a', title: custA.customer_name, value: formatCurrency(custA.debtorBalance), subtext: `Pending Gold: ${formatWeight(custA.pendingGoldWt)}`, colorScheme: 'blue' },
        { id: 'c-b', title: custB.customer_name, value: formatCurrency(custB.debtorBalance), subtext: `Pending Gold: ${formatWeight(custB.pendingGoldWt)}`, colorScheme: 'purple' },
        { id: 'c-sum', title: 'Combined & Delta', value: formatCurrency(combinedRupee), subtext: `Difference: ${formatCurrency(Math.abs(diffRupee))}`, colorScheme: 'amber' },
      ],
      tableData: makeGrid(
        `${custA.customer_name} vs ${custB.customer_name} Balance Diff`,
        ['Customer', 'Mobile', 'Receivable (Dr)', 'Pending Gold', 'Invoices / Orders'],
        [
          [custA.customer_name, custA.phone, formatCurrency(custA.debtorBalance), `${formatWeight(custA.pendingGoldWt)}`, `${custA.invoiceCount} inv / ${custA.ordersCount} ord`],
          [custB.customer_name, custB.phone, formatCurrency(custB.debtorBalance), `${formatWeight(custB.pendingGoldWt)}`, `${custB.invoiceCount} inv / ${custB.ordersCount} ord`],
          ['COMBINED (A + B)', '—', formatCurrency(combinedRupee), `${formatWeight(combinedGold)}`, `${custA.invoiceCount + custB.invoiceCount} inv / ${custA.ordersCount + custB.ordersCount} ord`],
          ['DIFFERENCE (A − B)', '—', `${diffRupee >= 0 ? '+' : '-'}${formatCurrency(Math.abs(diffRupee))}`, `${diffGold >= 0 ? '+' : ''}${formatWeight(diffGold)}`, '—'],
        ],
        { section: 'accounts', subView: 'book_display', label: 'Open Debtors Ledger (F11)' }
      ),
    };
  }

  // Single Customer 360 Detail
  if (custA && (scope === 'customer_detail' || !qLower.includes('all balance') && !qLower.includes('all count'))) {
    const { members } = getLiveBhishiData(context);
    const bhishiMatch = members.find(
      (m) =>
        m.name.toLowerCase() === custA.customer_name.toLowerCase() ||
        (custA.phone && m.phone && m.phone.endsWith(custA.phone.slice(-10)))
    );
    const referralsCount = customers.filter(
      (c) =>
        c.referred_by_code === custA.customer_code ||
        (c.referred_by_name && c.referred_by_name.toLowerCase() === custA.customer_name.toLowerCase())
    ).length;

    return {
      toolName: 'query_customers_and_balances',
      success: true,
      markdownText: `👤 **Customer 360 Profile: ${custA.customer_name} (${custA.customer_code})**\n` +
        `- **Mobile:** ${custA.phone || 'N/A'}${custA.alternate_phone ? ` / Alt: ${custA.alternate_phone}` : ''} | **City:** ${custA.city || 'Showroom'}, ${custA.state}\n` +
        `- **KYC:** PAN \`${custA.pan_no || 'Not on file'}\`${custA.dob ? ` • DOB: ${custA.dob}` : ''}${custA.anniversary_date ? ` • Anniv: ${custA.anniversary_date}` : ''}\n` +
        `- **Receivable Balance:** **${formatCurrency(custA.debtorBalance)} (${custA.balance_type})** | **Pending Gold:** **${formatWeight(custA.pendingGoldWt)}**\n` +
        `- **Activity:** ${custA.invoiceCount} Invoices (${formatCurrency(custA.totalBilled)}) • ${custA.ordersCount} Orders (Advance ${formatCurrency(custA.ordersAdvance)})` +
        (custA.referred_by_name ? `\n- **Referred By:** ${custA.referred_by_name}` : '') +
        (referralsCount > 0 ? ` | **Referred Customers:** ${referralsCount}` : '') +
        (bhishiMatch ? `\n- **Bhishi Scheme:** #${bhishiMatch.member_no} (${bhishiMatch.scheme_name}) — Corpus **${formatCurrency(bhishiMatch.accumulated_amt)}**, Gold **${formatWeight(bhishiMatch.gold_wt_accrued)}**` : ''),
      summaryCards: [
        { id: 'cust-bal', title: 'Receivable Balance', value: formatCurrency(custA.debtorBalance), subtext: `${custA.balance_type} • Pending Gold ${formatWeight(custA.pendingGoldWt)}`, colorScheme: custA.debtorBalance > 0 ? 'rose' : 'emerald' },
        { id: 'cust-sales', title: 'Sales & Orders', value: `${custA.invoiceCount} Bills / ${custA.ordersCount} Ord`, subtext: `Billed: ${formatCurrency(custA.totalBilled)}`, colorScheme: 'blue' },
      ],
      quickChips: [
        { label: `🧾 Bill ${custA.customer_name}`, action: 'send_query', payload: `Sell jewellery to ${custA.customer_name}` },
        { label: `📋 Order for ${custA.customer_name}`, action: 'send_query', payload: `Book order for ${custA.customer_name}` },
      ],
    };
  }

  // 2. Weight / Karat / GST Math Calculator
  if (scope === 'math_quote' || (args.weight_gm && !qLower.includes('balance') && !qLower.includes('count'))) {
    return resolveAdhocJewelleryCalculator(rawQuery, args, context);
  }

  // 3. Low Stock Refill Deficits
  if (scope === 'low_stock') {
    const refills: StockRefillItem[] = context.refillItems || [];
    const lowOnes = refills.filter((r) => r.current_stock <= r.desired_stock);
    const totalDeficitPcs = lowOnes.reduce((s, r) => s + Math.max(0, r.desired_stock - r.current_stock), 0);
    const totalDeficitWt = roundTo(
      lowOnes.reduce((s, r) => s + Math.max(0, r.desired_stock - r.current_stock) * (r.gross_wt_per_unit || 0), 0),
      2
    );

    return {
      toolName: 'query_customers_and_balances',
      success: true,
      markdownText: `📦 **Low Stock Refill Alerts (${lowOnes.length} Items Need Replenishment)**\n- **Total Deficit:** **+${totalDeficitPcs} pcs** (~**${formatWeight(totalDeficitWt)}**)\n` +
        lowOnes.slice(0, 6).map((r) => `- **${r.item_name}**: Current **${r.current_stock}** / Min **${r.desired_stock}** (Need **+${Math.max(0, r.desired_stock - r.current_stock)} pcs**) → Vendor: **${r.vendor_name}** (${r.vendor_phone})`).join('\n'),
      tableData: makeGrid(
        'Low Stock Refill Alerts',
        ['Item', 'Current / Min', 'Required Refill', 'Mapped Vendor', 'Status'],
        lowOnes.map((r) => [
          r.item_name,
          `${r.current_stock} / ${r.desired_stock} pcs`,
          `+${Math.max(0, r.desired_stock - r.current_stock)} pcs (~${formatWeight(Math.max(0, r.desired_stock - r.current_stock) * r.gross_wt_per_unit)})`,
          `${r.vendor_name} (${r.vendor_phone})`,
          r.status.toUpperCase(),
        ]),
        { section: 'stock', subView: 'stock_refill', label: 'Open Low Stock Refill Desk' }
      ),
    };
  }

  // 4. Shared Financial Statements & GST Computations
  const gstSummary = summarizeGstLedger(context.gstLedger || []);
  const statements = computeFinancialStatements({
    accounts: context.accounts || [],
    stockItems: context.stockItems || [],
    daybook: context.daybook || [],
    gstLedger: context.gstLedger || [],
    purchases: context.purchases || [],
    salesInvoices: context.salesInvoices || [],
    returns: context.returns || [],
    debtors: context.debtors || [],
    vendors: context.vendors || [],
    daybookClosingCash: context.daybookSummary?.total_cash_closing || 0,
    daybookClosingBank: context.daybookSummary?.bank_closing || 0,
  });

  if (scope === 'gst_summary') {
    return {
      toolName: 'query_customers_and_balances',
      success: true,
      markdownText: `🏛️ **Live GST ITC & Output Liability Summary (${(context.gstLedger || []).length} Vouchers)**\n` +
        `- **Input GST Credit (ITC):** **${formatCurrency(gstSummary.totalInputItc)}** (CGST ${formatCurrency(gstSummary.inputCgst)} + SGST ${formatCurrency(gstSummary.inputSgst)} + IGST ${formatCurrency(gstSummary.inputIgst)})\n` +
        `- **Output GST Tax:** **${formatCurrency(gstSummary.totalOutputTax)}** (CGST ${formatCurrency(gstSummary.outputCgst)} + SGST ${formatCurrency(gstSummary.outputSgst)} + IGST ${formatCurrency(gstSummary.outputIgst)})\n` +
        `- **Net GST ${gstSummary.netGstPayable >= 0 ? 'Payable' : 'ITC Credit Available'}:** **${formatCurrency(Math.abs(gstSummary.netGstPayable))}**`,
      summaryCards: [
        { id: 'gst-itc', title: 'Input GST ITC', value: formatCurrency(gstSummary.totalInputItc), subtext: 'Purchase Input Tax Credit', colorScheme: 'emerald' },
        { id: 'gst-out', title: 'Output GST Collected', value: formatCurrency(gstSummary.totalOutputTax), subtext: 'Sales Tax Liability', colorScheme: 'amber' },
        { id: 'gst-net', title: gstSummary.netGstPayable >= 0 ? 'Net GST Payable' : 'Net ITC Refundable', value: formatCurrency(Math.abs(gstSummary.netGstPayable)), subtext: 'Output Tax − Input ITC', colorScheme: gstSummary.netGstPayable >= 0 ? 'rose' : 'blue' },
      ],
    };
  }

  if (scope === 'financial_statements') {
    return {
      toolName: 'query_customers_and_balances',
      success: true,
      markdownText: `📑 **Live Statutory Financial Statements**\n` +
        `- **Trial Balance:** Debit **${formatCurrency(statements.trialDebitTotal)}** vs Credit **${formatCurrency(statements.trialCreditTotal)}** (${statements.trialBalanced ? '✅ BALANCED' : '⚠️ VARIANCE'})\n` +
        `- **Profit & Loss:** Gross Profit **${formatCurrency(statements.profitAndLoss.grossProfit)}** | **Net Profit: ${formatCurrency(statements.profitAndLoss.netProfit)}**\n` +
        `- **Balance Sheet:** Total Assets **${formatCurrency(statements.balanceSheet.totalAssets)}** vs Total Liabilities & Capital **${formatCurrency(statements.balanceSheet.totalLiabilities)}** (${statements.balanceSheet.balanced ? '✅ TALLIED' : '⚠️ CHECK'})`,
      summaryCards: [
        { id: 'fs-tb', title: 'Trial Balance', value: statements.trialBalanced ? '✅ Balanced' : 'Variance', subtext: `Dr/Cr: ${formatCurrency(statements.trialDebitTotal)}`, colorScheme: 'emerald' },
        { id: 'fs-pl', title: 'Net Profit (P&L)', value: formatCurrency(statements.profitAndLoss.netProfit), subtext: `Gross Profit: ${formatCurrency(statements.profitAndLoss.grossProfit)}`, colorScheme: 'blue' },
        { id: 'fs-bs', title: 'Balance Sheet Total', value: formatCurrency(statements.balanceSheet.totalAssets), subtext: statements.balanceSheet.balanced ? 'Assets === Liabilities' : 'Diff detected', colorScheme: 'purple' },
      ],
      tableData: makeGrid(
        'Live Trial Balance Register',
        ['Ledger / Statement Head', 'Account Group', 'Debit / Assets', 'Credit / Liabilities'],
        statements.trialBalance.map((r) => [
          r.accountName,
          r.group,
          r.debit > 0 ? formatCurrency(r.debit) : '—',
          r.credit > 0 ? formatCurrency(r.credit) : '—',
        ]),
        { section: 'accounts', subView: 'account_display', label: 'Open Financial Statements' }
      ),
    };
  }

  // 5. DEFAULT COMPREHENSIVE ALL COUNTS & ALL BALANCES MASTER REPORT
  const branches = context.branches && context.branches.length > 0 ? context.branches : INITIAL_BRANCHES;
  const stockItems = context.stockItems || [];
  const orders = context.orders || [];
  const purchases = context.purchases || [];
  const vendors = context.vendors || [];
  const karagirs = context.karagirs || [];
  const salesInvoices = context.salesInvoices || [];
  const returns = context.returns || [];
  const refills = context.refillItems || [];
  const vendorOrders = context.vendorOrders || [];
  const { members: bhishiMembers, plans: bhishiPlans } = getLiveBhishiData(context);

  const cashBal = roundTo(context.daybookSummary?.total_cash_closing || 0, 2);
  const bankBal = roundTo(context.daybookSummary?.bank_closing || 0, 2);
  const liquidTotal = roundTo(cashBal + bankBal, 2);

  const totalDebtors = roundTo(customers.reduce((s, c) => s + Math.max(0, c.debtorBalance), 0), 2);
  const totalCustomerGoldWt = roundTo(customers.reduce((s, c) => s + Math.max(0, c.pendingGoldWt), 0), 3);

  const totalCreditorsCash = roundTo(
    vendors.reduce((s, v) => s + (v.balance_type === 'Cr' ? Number(v.opening_balance_cash) || 0 : 0), 0),
    2
  );
  const totalKaragirFine = roundTo(
    karagirs.reduce(
      (s, k) =>
        s +
        Math.abs(Number(k.opening_balance_gold_fine_gm) || 0) +
        Math.abs(Number(k.opening_balance_silver_fine_gm) || 0),
      0
    ),
    3
  );
  const totalKaragirCash = roundTo(
    karagirs.reduce((s, k) => s + Math.abs(Number(k.opening_balance_cash) || 0), 0),
    2
  );

  const stockPcs = stockItems.reduce((s, i) => s + (Number(i.qty) || 0), 0);
  const stockNetWt = roundTo(stockItems.reduce((s, i) => s + (Number(i.net_wt) || 0), 0), 3);
  const stockFineWt = roundTo(stockItems.reduce((s, i) => s + (Number(i.fine_wt) || 0), 0), 3);
  const stockValuation = roundTo(stockItems.reduce((s, i) => s + (Number(i.total_value) || 0), 0), 2);

  const activeOrders = orders.filter((o) => !['delivered', 'cancelled', 'completed'].includes((o.status || '').toLowerCase()));
  const ordersValue = roundTo(orders.reduce((s, o) => s + (Number(o.payment?.amount) || 0), 0), 2);
  const ordersDue = roundTo(orders.reduce((s, o) => s + Math.max(0, Number(o.payment?.balance_amount) || 0), 0), 2);

  const purchasesTotal = roundTo(purchases.reduce((s, p) => s + (Number(p.payment?.bill_amount) || 0), 0), 2);
  const bhishiCorpus = roundTo(bhishiMembers.reduce((s, m) => s + (Number(m.accumulated_amt) || 0), 0), 2);
  const bhishiGold = roundTo(bhishiMembers.reduce((s, m) => s + (Number(m.gold_wt_accrued) || 0), 0), 3);
  const lowStockCount = refills.filter((r) => r.current_stock <= r.desired_stock).length;

  const summaryRows: (string | number)[][] = [
    ['Cash-in-Hand & Bank Closing', `${(context.daybook || []).length} Day Book entries`, 'Cash + Bank', formatCurrency(liquidTotal)],
    ['Showroom Branches', `${branches.length} active branches`, 'Consolidated Vault', formatCurrency(stockValuation)],
    ['Inventory Stock Vault', `${stockItems.length} tags / ${stockPcs} pcs`, `${formatWeight(stockNetWt)} Net (${formatWeight(stockFineWt)} Fine)`, formatCurrency(stockValuation)],
    ['Customer Master & Sundry Debtors', `${customers.length} customers`, `${formatWeight(totalCustomerGoldWt)} pending gold`, `${formatCurrency(totalDebtors)} Dr`],
    ['Suppliers & Vendor Creditors', `${vendors.length} vendors (${vendorOrders.length} POs)`, 'Payables', `${formatCurrency(totalCreditorsCash)} Cr`],
    ['Karagir Artisans', `${karagirs.length} karagirs`, `${formatWeight(totalKaragirFine)} fine gold`, `${formatCurrency(totalKaragirCash)} payable`],
    ['Custom Orders Pipeline', `${orders.length} total (${activeOrders.length} active)`, 'Balance Due', `${formatCurrency(ordersDue)} / ${formatCurrency(ordersValue)}`],
    ['Sales & Purchase Activity', `${salesInvoices.length} sales • ${purchases.length} purchases • ${returns.length} returns`, 'Purchases Total', formatCurrency(purchasesTotal)],
    ['Bhishi Gold Savings Scheme', `${bhishiPlans.length} plans • ${bhishiMembers.length} members`, `${formatWeight(bhishiGold)} gold accrued`, formatCurrency(bhishiCorpus)],
    ['Low Stock Alerts & GST Ledger', `${lowStockCount} low stock • ${(context.gstLedger || []).length} GST vouchers`, gstSummary.netGstPayable >= 0 ? 'Net GST Payable' : 'Net ITC Credit', formatCurrency(Math.abs(gstSummary.netGstPayable))],
    ['Trial Balance & Net Profit', statements.trialBalanced ? 'Trial Balance Balanced' : 'Check Variance', `P&L Gross ${formatCurrency(statements.profitAndLoss.grossProfit)}`, `Net Profit ${formatCurrency(statements.profitAndLoss.netProfit)}`],
  ];

  return {
    toolName: 'query_customers_and_balances',
    success: true,
    markdownText: `📊 **Complete Swarna ERP Entity Counts & Financial Balances**\n` +
      `- **Liquidity:** Cash **${formatCurrency(cashBal)}** + Bank **${formatCurrency(bankBal)}** = **${formatCurrency(liquidTotal)}**\n` +
      `- **Receivables & Payables:** **${customers.length}** Customers (**${formatCurrency(totalDebtors)} Dr**, ${formatWeight(totalCustomerGoldWt)} gold) vs **${vendors.length}** Vendors (**${formatCurrency(totalCreditorsCash)} Cr**)\n` +
      `- **Vault Inventory:** **${stockItems.length} tags / ${stockPcs} pcs** (${formatWeight(stockNetWt)} Net, **${formatCurrency(stockValuation)}**) • **${lowStockCount}** Low Stock Alerts\n` +
      `- **Orders, Bhishi & Tax:** **${orders.length}** Orders (${activeOrders.length} active) • **${bhishiMembers.length}** Bhishi Members (**${formatCurrency(bhishiCorpus)}** corpus, **${formatWeight(bhishiGold)}**) • Net GST: **${formatCurrency(Math.abs(gstSummary.netGstPayable))}** • Trial Balance: **${statements.trialBalanced ? '✅ Balanced' : 'Variance'}**`,
    summaryCards: [
      { id: 'all-liq', title: 'Cash + Bank Liquidity', value: formatCurrency(liquidTotal), subtext: `Cash ${formatCurrency(cashBal)} • Bank ${formatCurrency(bankBal)}`, colorScheme: 'emerald' },
      { id: 'all-stk', title: 'Vault Inventory', value: formatCurrency(stockValuation), subtext: `${stockItems.length} tags • ${stockPcs} pcs • ${formatWeight(stockNetWt)}`, colorScheme: 'amber' },
      { id: 'all-dr', title: 'Debtors vs Creditors', value: formatCurrency(totalDebtors), subtext: `${customers.length} Customers (Dr) vs ${formatCurrency(totalCreditorsCash)} (Cr)`, colorScheme: 'blue' },
      { id: 'all-bh', title: 'Bhishi & Net Profit', value: formatCurrency(bhishiCorpus), subtext: `${bhishiMembers.length} Bhishi • P&L Net ${formatCurrency(statements.profitAndLoss.netProfit)}`, colorScheme: 'purple' },
    ],
    tableData: makeGrid(
      'Swarna ERP Master Counts & Balances',
      ['ERP Module / Entity', 'Live Counts', 'Metal / Note', 'Total Balance (₹)'],
      summaryRows,
      { section: 'accounts', subView: 'account_display', label: 'Open Financial Statements & Balances' }
    ),
    quickChips: [
      { label: '🏢 Compare Branches', action: 'send_query', payload: 'Compare Mumbai vs Pune branches' },
      { label: '🪙 Bhishi Balances', action: 'send_query', payload: 'Show Bhishi scheme members and matured balances' },
      { label: '⚠️ Low Stock Alerts', action: 'send_query', payload: 'Show low stock items and required refill quantities' },
    ],
  };
}

// ============================================================================
// 3. BHISHI GOLD SAVINGS SCHEME (INSPECT, ENROLL & BOOK ORDERS)
// ============================================================================

export function resolveManageBhishiScheme(
  args: Record<string, any>,
  context: ErpContext
): ToolExecutionResult {
  const { plans, members } = getLiveBhishiData(context);
  const rawQuery = String(args.raw_query || '').trim();
  const qLower = rawQuery.toLowerCase();
  const action = String(args.action || '').toLowerCase();

  const memberQuery = String(args.member_query || rawQuery).toLowerCase();
  const matchedMember = members.find((m) => {
    const clean = m.name.toLowerCase().replace(/\b(mr|mrs|ms|smt|shri)\.?\s*/g, '').trim();
    const parts = clean.split(/\s+/).filter((p) => p.length >= 3);
    return (
      memberQuery.includes(m.member_no.toLowerCase()) ||
      (m.phone && memberQuery.includes(m.phone.slice(-10))) ||
      (clean.length >= 3 && memberQuery.includes(clean)) ||
      (parts[0] && parts[0].length >= 4 && memberQuery.includes(parts[0]))
    );
  });

  // ACTION A: BOOK CUSTOM ORNAMENT ORDER USING BHISHI BALANCE
  if (action === 'book_order_from_bhishi' || ((qLower.includes('order') || qLower.includes('book')) && !qLower.includes('enroll'))) {
    const slots = extractTransactionSlots('order_booking', rawQuery, context);
    const prefilledData: Record<string, any> = {
      ...slots,
    };
    if (matchedMember) {
      prefilledData.customer_name = matchedMember.name;
      prefilledData.phone = matchedMember.phone;
      prefilledData.bhishi_member_no = matchedMember.member_no;
      prefilledData.bhishi_scheme_name = matchedMember.scheme_name;
      const totalCredit =
        Number(matchedMember.accumulated_amt || 0) +
        (matchedMember.status === 'Matured' ? Number(matchedMember.bonus_contribution || 0) : 0);
      if (totalCredit > 0 && prefilledData.advance_amount === undefined) {
        prefilledData.advance_amount = totalCredit;
      }
    }

    const filledNotes: string[] = [];
    if (prefilledData.customer_name) filledNotes.push(`Member: **${prefilledData.customer_name}**`);
    if (prefilledData.bhishi_member_no) filledNotes.push(`Passbook: **${prefilledData.bhishi_member_no}**`);
    if (prefilledData.advance_amount !== undefined) filledNotes.push(`Bhishi Advance: **${formatCurrency(Number(prefilledData.advance_amount))}**`);
    if (prefilledData.item_name) filledNotes.push(`Ornament: **${prefilledData.item_name}**`);
    if (prefilledData.approx_wt) filledNotes.push(`Target Wt: **${prefilledData.approx_wt}g**`);

    return {
      toolName: 'manage_bhishi_scheme',
      success: true,
      markdownText: `📋 **Starting Custom Order Booking from Bhishi Scheme**\n` +
        (filledNotes.length > 0
          ? `Already pre-filled from Bhishi & your prompt: ${filledNotes.join(' • ')}.\nI will now ask only the remaining required order details!`
          : 'Answer the guided questions below to book the ornament order against Bhishi savings.'),
      startTask: {
        taskType: 'order_booking',
        prefilledData,
        summaryNote: filledNotes.join(' | '),
      },
    };
  }

  // ACTION B: ENROLL NEW MEMBER IN BHISHI
  if (action === 'enroll_member' || qLower.includes('enroll') || qLower.includes('join') || qLower.includes('add member')) {
    const slots = extractTransactionSlots('bhishi_enroll', rawQuery, context);
    return {
      toolName: 'manage_bhishi_scheme',
      success: true,
      markdownText: `🪙 **Starting Bhishi / Gold Savings Enrollment Wizard**\nAnswer the step-by-step details below to issue a passbook & lock gold rate protection.`,
      startTask: {
        taskType: 'bhishi_enroll',
        prefilledData: slots,
      },
    };
  }

  // ACTION C: MATURED / SUMMARY / MEMBER LOOKUP
  const filteredMembers =
    action === 'matured_list' || qLower.includes('matured')
      ? members.filter((m) => m.status === 'Matured')
      : matchedMember
        ? [matchedMember]
        : members;

  const totalCorpus = roundTo(members.reduce((s, m) => s + (Number(m.accumulated_amt) || 0), 0), 2);
  const totalGold = roundTo(members.reduce((s, m) => s + (Number(m.gold_wt_accrued) || 0), 0), 3);
  const totalBonus = roundTo(members.reduce((s, m) => s + (Number(m.bonus_contribution) || 0), 0), 2);
  const maturedCount = members.filter((m) => m.status === 'Matured').length;

  const planLines = plans
    .map(
      (p) =>
        `- **${p.scheme_name}** (${p.duration_months}m, v${p.version}): ₹${p.installment_amount.toLocaleString('en-IN')}/mo • **${p.bonus_pct}% Bonus** • **${p.making_charge_discount_pct}% Making Discount**`
    )
    .join('\n');

  const chips = [
    { label: '➕ Enroll Bhishi Member', action: 'send_query', payload: 'Enroll new member in Bhishi gold scheme' },
    ...members.slice(0, 2).map((m) => ({
      label: `📋 Order via ${m.name.split(' ')[0]}'s Bhishi`,
      action: 'send_query',
      payload: `Book custom order from Bhishi for ${m.name}`,
    })),
  ];

  return {
    toolName: 'manage_bhishi_scheme',
    success: true,
    markdownText: `🪙 **Bhishi / Gold Savings Scheme Overview (${members.length} Members • ${maturedCount} Matured)**\n` +
      `- **Total Accumulated Corpus:** **${formatCurrency(totalCorpus)}** | **Accrued Gold Reserve:** **${formatWeight(totalGold)}** | **Maturity Bonus Pool:** **${formatCurrency(totalBonus)}**\n\n` +
      `**Active Plans:**\n${planLines}\n\n` +
      (matchedMember
        ? `**Selected Member — ${matchedMember.name} (#${matchedMember.member_no}):** Paid ${matchedMember.installments_paid}/${matchedMember.tenure_months} installments • Corpus **${formatCurrency(matchedMember.accumulated_amt)}** + Bonus **${formatCurrency(matchedMember.bonus_contribution)}** • Gold Accrued **${formatWeight(matchedMember.gold_wt_accrued)}** (${matchedMember.status})`
        : 'Click any quick action below to **enroll a new member** or **book a custom ornament order** directly from a member’s Bhishi corpus!'),
    summaryCards: [
      { id: 'bh-corp', title: 'Total Bhishi Corpus', value: formatCurrency(totalCorpus), subtext: `${members.length} Members (${maturedCount} Matured)`, colorScheme: 'amber' },
      { id: 'bh-gold', title: 'Gold Weight Accrued', value: `${formatWeight(totalGold)}`, subtext: 'Rate-protected member gold reserve', colorScheme: 'emerald' },
      { id: 'bh-bon', title: 'Maturity Bonus Benefit', value: formatCurrency(totalBonus), subtext: 'Showroom maturity contribution', colorScheme: 'purple' },
    ],
    tableData: makeGrid(
      'Bhishi / Gold Savings Members',
      ['Member No', 'Member Name & Phone', 'Scheme Plan', 'Paid / Tenure', 'Corpus (₹)', 'Gold (g)', 'Status'],
      filteredMembers.map((m) => [
        m.member_no,
        `${m.name} (${m.phone})`,
        m.scheme_name,
        `${m.installments_paid}/${m.tenure_months} mo`,
        formatCurrency(m.accumulated_amt),
        `${formatWeight(m.gold_wt_accrued)}`,
        m.status,
      ]),
      { section: 'gold_scheme', label: 'Open Gold Scheme Console' }
    ),
    quickChips: chips,
  };
}

// ============================================================================
// 4. SPECIFIC DIGITAL STOCK, CATALOGUE, NAMABH & PORTAL LINKS
// ============================================================================

export function resolveGetDigitalLinks(
  args: Record<string, any>,
  context: ErpContext
): ToolExecutionResult {
  const origin = getAppOrigin();
  const rawQuery = String(args.raw_query || '').trim();
  const qLower = rawQuery.toLowerCase();
  const linkType = String(args.link_type || '').toLowerCase();

  // Check if Partner Portal links (Vendor / Karagir) requested
  if (linkType === 'partner_portal' || qLower.includes('vendor portal') || qLower.includes('karagir portal')) {
    const vendors = context.vendors || [];
    const karagirs = context.karagirs || [];
    const vendorOrders = context.vendorOrders || [];
    const orders = context.orders || [];

    const vLines = vendors.slice(0, 3).map((v) => {
      const po = vendorOrders.find((p) => p.vendor_id === v.id || p.vendor_name === v.vendor_name);
      const url = buildPartnerPortalLink({ role: 'vendor', phone: v.phone, refNo: po?.po_no });
      return `- **${v.vendor_name}** (${v.phone}): [Open Vendor Portal](${url})`;
    });
    const kLines = karagirs.slice(0, 3).map((k) => {
      const ord = orders.find((o) => o.karagir_assignment?.karagir_id === k.id || o.assigned_karagir === k.karagir_name);
      const url = buildPartnerPortalLink({ role: 'karagir', phone: k.phone, refNo: ord?.order_no });
      return `- **${k.karagir_name}** (${k.phone}): [Open Karagir Portal](${url})`;
    });

    return {
      toolName: 'get_digital_links',
      success: true,
      markdownText: `🔑 **Vendor & Karagir Partner Portal Deep Links**\n\n**Vendor Portals:**\n${vLines.join('\n')}\n\n**Karagir Workshop Portals:**\n${kLines.join('\n')}`,
    };
  }

  const catalogues: ShopCatalogueConfig[] =
    context.shopCatalogues && context.shopCatalogues.length > 0
      ? context.shopCatalogues
      : INITIAL_SHOP_CATALOGUES;

  const shopQuery = String(args.shop_query || rawQuery).toLowerCase();
  const targetShops = catalogues.filter((c) => {
    const toks = [c.shopId.toLowerCase(), c.city.toLowerCase(), c.shopSlug.toLowerCase()];
    return toks.some((t) => shopQuery.includes(t));
  });
  const activeShops = targetShops.length > 0 ? targetShops : catalogues;

  const itemQuery = String(args.item_query || rawQuery).trim();
  const stockItems = context.stockItems || [];
  const matchedStock = findStockMatches(stockItems, itemQuery);
  const specificItemRequested =
    linkType === 'stock_item' ||
    (Boolean(args.item_query) && args.item_query !== 'all') ||
    (matchedStock.length > 0 && !qLower.includes('all shop') && !qLower.includes('all catalogue'));

  // Digital Stock Item Specific Links
  if (specificItemRequested && (matchedStock.length > 0 || stockItems.length > 0)) {
    const itemsToLink = matchedStock.length > 0 ? matchedStock.slice(0, 5) : stockItems.filter((s) => !s.is_urd).slice(0, 6);
    const liveRates = {
      gold24kRate: context.gold24kRate,
      gold22kRate: context.gold22kRate,
      silverRate: context.silverRate,
    };

    const gridRows: (string | number)[][] = [];
    const bullets: string[] = [];

    itemsToLink.forEach((item) => {
      const assignedShop =
        activeShops.find((s) => isStockItemPublishedForShop(item, s.shopId)) || activeShops[0];
      const products = buildCatalogueProducts([item], assignedShop, liveRates);
      const product = products[0];
      const isPublished = Boolean(product);
      const itemCatalogueUrl = buildShopCatalogueUrl(assignedShop.shopSlug, origin, item.id);
      const namabhUrl = buildNamabhDirectItemUrl(item.id, assignedShop.shopId, origin);
      const waDigits = formatWhatsAppDigits(assignedShop.salesmanPhone);
      const waText = `Hello ${assignedShop.salesmanName}, enquiry for ${item.item_name} (Tag: ${item.tag_no || item.id}) • Catalogue Link: ${itemCatalogueUrl}`;
      const encodedWa = encodeURIComponent(waText).replace(/[()]/g, (c) => (c === '(' ? '%28' : '%29'));
      const waUrl = `https://wa.me/${waDigits}?text=${encodedWa}`;
      const displayPrice = product ? formatCurrency(product.unitPriceInr) : formatCurrency(item.total_value);

      bullets.push(
        `- **${item.item_name}** (\`${item.tag_no || item.id}\` • ${formatWeight(item.net_wt)} • Est. ${displayPrice}${isPublished ? '' : ' • Currently Unpublished'})\n` +
        `  • [Open Digital Stock Card](${itemCatalogueUrl})  |  [Namabh Exact Item](${namabhUrl})  |  [WhatsApp Salesman](${waUrl})`
      );

      gridRows.push([
        item.item_name,
        item.tag_no || item.id,
        assignedShop.shopName,
        `${item.qty} pc / ${formatWeight(item.net_wt)} • ${displayPrice}`,
        itemCatalogueUrl,
      ]);
    });

    return {
      toolName: 'get_digital_links',
      success: true,
      markdownText: `🔗 **Specific Digital Stock Item Links (${itemsToLink.length} Matched)**\n\n${bullets.join('\n')}\n\n*Click any link above to preview the customer Digital Stock card, inspect in Namabh, or share via WhatsApp.*`,
      tableData: makeGrid(
        'Specific Digital Stock Links',
        ['Jewellery Item', 'Tag / ID', 'Showroom', 'Stock & Est. Price', 'Digital Stock URL'],
        gridRows,
        { section: 'catalogue', label: 'Open Digital Catalogue Manager' }
      ),
      quickChips: [
        { label: '🏪 All Shop Storefront Links', action: 'send_query', payload: 'Give all branch digital catalogue storefront URLs' },
      ],
    };
  }

  // Shop Storefront Catalogue Links
  const liveRates = {
    gold24kRate: context.gold24kRate,
    gold22kRate: context.gold22kRate,
    silverRate: context.silverRate,
  };
  const shopRows: (string | number)[][] = [];
  const shopBullets: string[] = [];

  activeShops.forEach((shop) => {
    const storeUrl = buildShopCatalogueUrl(shop.shopSlug, origin);
    const syncedProducts = buildCatalogueProducts(stockItems, shop, liveRates);
    const namabhSampleUrl = syncedProducts[0]
      ? buildNamabhDirectItemUrl(syncedProducts[0].id, shop.shopId, origin)
      : origin;
    shopBullets.push(
      `- **${shop.shopName}** (${shop.city}) — **${syncedProducts.length} live digital items** (${shop.enabled ? 'Enabled' : 'Paused'} • Prices ${shop.showPrices ? 'Visible' : 'Hidden'})\n` +
      `  • [Open ${shop.city} Digital Catalogue](${storeUrl})  |  [Top Item in Namabh](${namabhSampleUrl})`
    );
    shopRows.push([
      shop.shopName,
      shop.shopSlug,
      `${syncedProducts.length} products`,
      `${shop.enabled ? 'Active' : 'Paused'} (${shop.showPrices ? 'With Prices' : 'On Request'})`,
      storeUrl,
    ]);
  });

  return {
    toolName: 'get_digital_links',
    success: true,
    markdownText: `🏬 **Shop Digital Jewellery Catalogue Shareable Links**\n\n${shopBullets.join('\n')}\n\n*Tip: Ask for any specific ornament (e.g., "Give digital stock link for Floral Bangle") to get its direct item & Namabh URL.*`,
    tableData: makeGrid(
      'Shop Digital Jewellery Catalogues',
      ['Shop Name', 'Slug', 'Published Items', 'Catalogue Mode', 'Shareable URL'],
      shopRows,
      { section: 'catalogue', label: 'Manage Digital Catalogue' }
    ),
  };
}

// ============================================================================
// 5. GUIDED SALES / ORDER / BHISHI / INVENTORY SLOT-FILLING PARSER
// ============================================================================

export function extractTransactionSlots(
  taskType: TaskType,
  rawQuery: string,
  context: ErpContext,
  explicitPrefill?: Record<string, any>
): Record<string, any> {
  const prefilled: Record<string, any> = { ...(explicitPrefill || {}) };
  const q = rawQuery || '';
  const qLower = q.toLowerCase();

  // 1. Mobile number (10 digits starting with 6-9)
  const phoneMatch = q.match(/\b([6-9]\d{9})\b/);
  if (phoneMatch && !prefilled.phone) {
    prefilled.phone = phoneMatch[1];
  }

  // 2. Customer matching against real Customer Master / Debtors
  const customers = getMergedCustomers(context);
  const matchedCustomer = matchCustomersInQuery(customers, q)[0];
  if (matchedCustomer) {
    if (!prefilled.customer_name) prefilled.customer_name = matchedCustomer.customer_name;
    if (!prefilled.phone && matchedCustomer.phone) {
      const cleaned = matchedCustomer.phone.replace(/\D/g, '').slice(-10);
      if (cleaned.length === 10) prefilled.phone = cleaned;
    }
  } else if (!prefilled.customer_name) {
    // Parse explicit customer phrases like "to Rajesh Sharma" or "for Kavita Joshi" or "walk-in"
    if (/\bwalk[-\s]?in\b/i.test(q)) {
      prefilled.customer_name = 'Walk-in Customer';
    } else {
      const custPhrase = q.match(
        /\b(?:for|to|customer|client|bill for|sell to)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})/
      );
      if (custPhrase && !/Gold|Silver|Diamond|Bangle|Choker|Necklace|Ring|Payal|Bhishi|Order/i.test(custPhrase[1])) {
        prefilled.customer_name = custPhrase[1].trim();
      }
    }
  }

  // 3. Stock item & Tag match
  const matchedStock = findStockMatches(context.stockItems || [], q);
  const topStock = matchedStock.length === 1 ? matchedStock[0] : matchedStock.find((s) => s.tag_no && qLower.includes(s.tag_no.toLowerCase()));
  if (topStock) {
    if (!prefilled.item_name) prefilled.item_name = topStock.item_name;
    if (!prefilled.stock_id) prefilled.stock_id = topStock.id;
    // Populate rate & exact net weight if a specific tagged/unique item was uniquely identified
    if (!prefilled.net_wt && !prefilled.approx_wt) {
      if (taskType === 'order_booking') prefilled.approx_wt = topStock.net_wt;
      else if (matchedStock.length === 1 && (qLower.includes(topStock.tag_no?.toLowerCase() || '___') || qLower.includes(topStock.item_name.toLowerCase()))) {
        prefilled.net_wt = topStock.net_wt;
      }
    }
    if (!prefilled.rate && topStock.category !== 'Diamond') {
      prefilled.rate =
        topStock.category === 'Silver'
          ? context.silverRate
          : topStock.purity >= 99
            ? context.gold24kRate
            : context.gold22kRate;
    }
  } else if (!prefilled.item_name && matchedStock.length > 0) {
    // Generic category/item name found across multiple stock items (e.g. "bangle") -> fill name only, still ask weight!
    const itemKeywordMatch = q.match(/\b((?:22k|24k|18k|silver|diamond)?\s*(?:bangle|choker|necklace|ring|payal|chain|mangalsutra|haar|earring|jhumka|coin|bar|bracelet)s?)\b/i);
    if (itemKeywordMatch) {
      prefilled.item_name = itemKeywordMatch[1].trim();
    }
  }

  // 4. Explicit Weight in Grams (overrides generic item weight if typed by user)
  const wtMatch = q.match(/(\d+(?:\.\d+)?)\s*(?:gm|gms|gram|grams|g)\b/i);
  if (wtMatch) {
    const wt = parseFloat(wtMatch[1]);
    if (taskType === 'order_booking') prefilled.approx_wt = wt;
    else if (taskType === 'purchase_inward' || taskType === 'refinery_melting' || taskType === 'barcode_generate') prefilled.gross_wt = wt;
    else prefilled.net_wt = wt;
  }

  // 5. Karat / Explicit Rate
  const explicitRate = q.match(/(?:@|rate)\s*(?:₹|rs\.?)?\s*(\d{2,6}(?:\.\d+)?)/i);
  if (explicitRate) {
    prefilled.rate = parseFloat(explicitRate[1]);
  } else if (!prefilled.rate) {
    if (qLower.includes('24k') || qLower.includes('999')) prefilled.rate = context.gold24kRate;
    else if (qLower.includes('22k') || qLower.includes('916')) prefilled.rate = context.gold22kRate;
    else if (qLower.includes('18k') || qLower.includes('750')) prefilled.rate = roundTo((context.gold22kRate * 75) / 91.6, 2);
    else if (qLower.includes('silver')) prefilled.rate = context.silverRate;
  }

  // 6. Making, Old Gold (URD), Advance, Monthly EMI
  const makingMatch = q.match(/making\s*(?:₹|rs\.?)?\s*(\d{2,5})/i);
  if (makingMatch && prefilled.making_per_gm === undefined) prefilled.making_per_gm = parseFloat(makingMatch[1]);

  const urdMatch = q.match(/(?:old gold|urd|scrap|exchange)\s*(?:₹|rs\.?)?\s*(\d+)/i);
  if (urdMatch && prefilled.old_gold_amount === undefined) prefilled.old_gold_amount = parseFloat(urdMatch[1]);
  else if (/\bno old gold\b|\bno urd\b|\bno exchange\b/i.test(qLower) && prefilled.old_gold_amount === undefined) {
    prefilled.old_gold_amount = 0;
  }

  const advMatch = q.match(/(?:advance|token|booking)\s*(?:₹|rs\.?)?\s*(\d{3,7})/i);
  if (advMatch && prefilled.advance_amount === undefined) prefilled.advance_amount = parseFloat(advMatch[1]);

  // 7. Payment Mode
  if (!prefilled.payment_mode) {
    if (/\b(upi|gpay|phonepe|card|online|neft)\b/i.test(qLower)) prefilled.payment_mode = 'UPI/Card';
    else if (/\bcash\b/i.test(qLower)) prefilled.payment_mode = 'Cash';
    else if (/\bsplit\b/i.test(qLower)) prefilled.payment_mode = 'Split';
    else if (/\b(credit|udhar|ledger|pending)\b/i.test(qLower)) prefilled.payment_mode = 'Credit';
  }

  // 8. Delivery Date (YYYY-MM-DD)
  const isoDate = q.match(/\b(202\d-\d{2}-\d{2})\b/);
  if (isoDate && !prefilled.delivery_date) prefilled.delivery_date = isoDate[1];

  // 9. Bhishi-specific plan & installment slots
  if (taskType === 'bhishi_enroll') {
    if (!prefilled.scheme_id) {
      if (qLower.includes('kalash') || qLower.includes('18')) prefilled.scheme_id = 'plan-suvarna-kalash';
      else if (qLower.includes('nidhi') || qLower.includes('11')) prefilled.scheme_id = 'plan-swarna-nidhi';
    }
    const emiMatch = q.match(/(?:₹|rs\.?)\s*(\d{3,6})|\b(\d{4,5})\s*(?:per month|monthly|\/mo|emi)\b/i);
    if (emiMatch && !prefilled.monthly_amt) {
      prefilled.monthly_amt = parseFloat(emiMatch[1] || emiMatch[2]);
    }
  }

  return prefilled;
}

export function resolveStartTransactionWorkflow(
  args: Record<string, any>,
  context: ErpContext
): ToolExecutionResult {
  const taskType = (args.task_type || 'sales_invoice') as TaskType;
  const rawQuery = String(args.raw_query || '').trim();
  const prefilledData = extractTransactionSlots(taskType, rawQuery, context, args.prefilled_data);

  const labels: Record<TaskType, string> = {
    sales_invoice: 'Sales Tax Invoice (POS Billing)',
    order_booking: 'Custom Ornament Order Booking',
    bhishi_enroll: 'Swarna Nidhi Bhishi Scheme Enrollment',
    purchase_inward: 'Bullion / Ornament Purchase Inward',
    barcode_generate: 'Barcode Tag Generation',
    refinery_melting: 'Refinery / Scrap Melting Entry',
    account_create: 'New Ledger Account',
    daybook_expense: 'Day Book / Galla Voucher',
  };

  const prefilledKeys = Object.entries(prefilledData).filter(
    ([k, v]) => v !== undefined && v !== '' && k !== 'stock_id'
  );
  const capturedSummary =
    prefilledKeys.length > 0
      ? `Pre-filled from your request: ${prefilledKeys
          .map(([k, v]) => `**${k.replace(/_/g, ' ')}**: \`${v}\``)
          .join(', ')}.\n\n`
      : '';

  const introAction =
    prefilledKeys.length > 0
      ? 'I will ask only for the remaining required details step-by-step before saving.'
      : 'No details provided yet — I will guide you step-by-step for each required field.';

  return {
    toolName: 'start_transaction_workflow',
    success: true,
    markdownText: `🧾 **Guided Workflow Started: ${labels[taskType] || taskType}**\n\n${capturedSummary}${introAction}`,
    startTask: {
      taskType,
      prefilledData,
      summaryNote: capturedSummary,
    },
  };
}

// ============================================================================
// 6. ALL INDIA BULLION RATE RESOLVER (IBJA / MCX LIVE BENCHMARK)
// ============================================================================
export function resolveQueryBullionRates(
  _args: Record<string, any>,
  context: ErpContext
): ToolExecutionResult {
  const live = bullionRatesService.getRates();
  const base24k = live.gold24k > 0 ? live.gold24k : context.gold24kRate || 11560;
  const baseSilver = live.silver999 > 0 ? live.silver999 : context.silverRate || 135.5;
  const derived = calculateAllKaratRates(base24k, baseSilver, live.showroomMarkupGold || 0, live.showroomMarkupSilver || 0);

  const g24_10g = derived.gold24kTola;
  const g22_10g = derived.gold22kTola;
  const g18_10g = derived.gold18k * 10;
  const g14_10g = derived.gold14k * 10;

  const g24_tola = Math.round(derived.gold24k * 11.664);
  const g22_tola = Math.round(derived.gold22k * 11.664);

  return {
    toolName: 'query_bullion_rates',
    success: true,
    markdownText:
      `### 🇮🇳 All India Bullion Spot Rates (${live.source})\n` +
      `- **24K Pure Gold (999):** **${formatCurrency(derived.gold24k)}/g** • **${formatCurrency(g24_10g)}/10g** • *With 3% GST: ${formatCurrency(Math.round(g24_10g * 1.03))}/10g* (1 Tola: ${formatCurrency(g24_tola)})\n` +
      `- **22K BIS Hallmark (916):** **${formatCurrency(derived.gold22k)}/g** • **${formatCurrency(g22_10g)}/10g** • *With 3% GST: ${formatCurrency(Math.round(g22_10g * 1.03))}/10g* (1 Tola: ${formatCurrency(g22_tola)})\n` +
      `- **18K Studded Gold (750):** **${formatCurrency(derived.gold18k)}/g** • **${formatCurrency(g18_10g)}/10g**\n` +
      `- **Fine Silver (999):** **${formatCurrency(derived.silver999)}/g** • **${formatCurrency(derived.silverKg)}/Kg** • *With 3% GST: ${formatCurrency(Math.round(derived.silverKg * 1.03))}/Kg*\n` +
      `\n_Source: **${live.source}**${live.usdInrRate ? ` • USD/INR ₹${live.usdInrRate}` : ''} • Updated ${live.lastUpdated}_`,
    summaryCards: [
      {
        id: 'rate-24k',
        title: 'All India 24K Gold (999)',
        value: `${formatCurrency(g24_10g)} / 10g`,
        subtext: `${formatCurrency(derived.gold24k)}/g (${live.source})`,
        colorScheme: 'amber',
      },
      {
        id: 'rate-22k',
        title: '22K BIS Hallmark (916)',
        value: `${formatCurrency(g22_10g)} / 10g`,
        subtext: `${formatCurrency(derived.gold22k)}/g • GST 3%: ${formatCurrency(Math.round(g22_10g * 1.03))}`,
        colorScheme: 'rose',
      },
      {
        id: 'rate-sil',
        title: 'Fine Silver (999)',
        value: `${formatCurrency(derived.silverKg)} / Kg`,
        subtext: `${formatCurrency(derived.silver999)}/g • 925: ${formatCurrency(derived.silver925)}/g`,
        colorScheme: 'emerald',
      },
    ],
    tableData: {
      title: `All India Bullion Rate Card (${live.source})`,
      subtitle: `Updated: ${live.lastUpdated}${live.spotXauUsd ? ` • Intl Spot: $${live.spotXauUsd}/oz` : ''}`,
      columns: [
        { key: 'metal', label: 'Metal & Purity', align: 'left' },
        { key: 'perGram', label: 'Rate / 1g', align: 'right' },
        { key: 'perUnit', label: 'Rate / 10g (or Kg)', align: 'right' },
        { key: 'withGst', label: 'Incl. 3% GST', align: 'right' },
      ],
      rows: [
        { metal: 'Gold 24K (999 Fine)', perGram: formatCurrency(derived.gold24k), perUnit: `${formatCurrency(g24_10g)} /10g`, withGst: formatCurrency(Math.round(g24_10g * 1.03)) },
        { metal: 'Gold 22K (916 BIS)', perGram: formatCurrency(derived.gold22k), perUnit: `${formatCurrency(g22_10g)} /10g`, withGst: formatCurrency(Math.round(g22_10g * 1.03)) },
        { metal: 'Gold 18K (750 Diamond)', perGram: formatCurrency(derived.gold18k), perUnit: `${formatCurrency(g18_10g)} /10g`, withGst: formatCurrency(Math.round(g18_10g * 1.03)) },
        { metal: 'Gold 14K (585)', perGram: formatCurrency(derived.gold14k), perUnit: `${formatCurrency(g14_10g)} /10g`, withGst: formatCurrency(Math.round(g14_10g * 1.03)) },
        { metal: 'Silver 999 (Fine Bar)', perGram: formatCurrency(derived.silver999), perUnit: `${formatCurrency(derived.silverKg)} /Kg`, withGst: formatCurrency(Math.round(derived.silverKg * 1.03)) },
        { metal: 'Silver 925 (Sterling)', perGram: formatCurrency(derived.silver925), perUnit: `${formatCurrency(Math.round(derived.silver925 * 1000))} /Kg`, withGst: formatCurrency(Math.round(derived.silver925 * 1000 * 1.03)) },
      ],
    },
    quickChips: [
      { label: '💰 Start Sales POS', action: 'start_task', payload: 'sales_invoice' },
      { label: '🛒 Purchase Inward', action: 'start_task', payload: 'purchase_inward' },
    ],
  };
}
