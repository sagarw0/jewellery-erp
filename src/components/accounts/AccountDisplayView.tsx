import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  Calendar,
  Columns,
  Download,
  Landmark,
  Scale,
  TrendingUp,
  X,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import {
  AccountMaster,
  CreditLedgerEntry,
  DayBookEntry,
  DayBookSummary,
  DebitLedgerEntry,
  GstTransactionEntry,
  PurchaseRecord,
  ReturnRecord,
  SalesInvoiceRecord,
  StockItem,
  SundryDebtorRow,
  Vendor,
} from '../../types/erp';
import { computeFinancialStatements } from '../../utils/accountingEngine';
import { formatCurrency } from '../../utils/calculations';

export interface GstSummaryProp {
  inputCgst: number;
  inputSgst: number;
  inputIgst: number;
  totalInputItc: number;
  outputCgst: number;
  outputSgst: number;
  outputIgst: number;
  totalOutputTax: number;
  netGstPayable: number;
}

interface AccountDisplayViewProps {
  accounts: AccountMaster[];
  debitEntries: DebitLedgerEntry[];
  creditEntries: CreditLedgerEntry[];
  gstLedger?: GstTransactionEntry[];
  gstSummary?: GstSummaryProp;
  stockItems?: StockItem[];
  daybook?: DayBookEntry[];
  daybookSummary?: DayBookSummary;
  purchases?: PurchaseRecord[];
  salesInvoices?: SalesInvoiceRecord[];
  returns?: ReturnRecord[];
  debtors?: SundryDebtorRow[];
  vendors?: Vendor[];
  branchLabel?: string;
  onClose: () => void;
}

type FinancialSubTab = 'ledger' | 'trial_balance' | 'profit_loss' | 'balance_sheet';

export const AccountDisplayView: React.FC<AccountDisplayViewProps> = ({
  accounts,
  debitEntries,
  creditEntries,
  gstLedger = [],
  gstSummary,
  stockItems = [],
  daybook = [],
  daybookSummary,
  purchases = [],
  salesInvoices = [],
  returns = [],
  debtors = [],
  vendors = [],
  branchLabel = 'All Branches (Consolidated)',
  onClose,
}) => {
  const { isDark } = useTheme();
  const [activeTab, setActiveTab] = useState<FinancialSubTab>('ledger');
  const [selectedAccountCode, setSelectedAccountCode] = useState<string>('ALL');
  const [showAllDates, setShowAllDates] = useState<boolean>(true);
  const [fromDate, setFromDate] = useState<string>('2026-04-01');
  const [toDate, setToDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [oneColumnDisplay, setOneColumnDisplay] = useState<boolean>(false);

  const selectedAccountObj = useMemo(
    () => accounts.find((a) => a.account_code === selectedAccountCode) || null,
    [accounts, selectedAccountCode]
  );

  // Filter debit & credit entries by account keyword & date range
  const { filteredDebits, filteredCredits } = useMemo(() => {
    const matchDate = (dateStr: string) => {
      if (showAllDates || !dateStr) return true;
      const d = dateStr.slice(0, 10);
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    };

    const matchAccount = (particulars: string) => {
      if (!selectedAccountObj) return true;
      const needleName = selectedAccountObj.account_name.toLowerCase();
      const needleCode = selectedAccountObj.account_code.toLowerCase();
      const needleGroup = (selectedAccountObj.account_group || '').toLowerCase();
      const hay = particulars.toLowerCase();
      const firstToken = needleName.split(/\s+/).filter((t) => t.length > 2)[0] || needleName;
      return (
        hay.includes(needleName) ||
        hay.includes(needleCode) ||
        hay.includes(firstToken) ||
        (needleGroup.includes('cash') && hay.includes('cash')) ||
        (needleGroup.includes('bank') && (hay.includes('bank') || hay.includes('upi') || hay.includes('card'))) ||
        (needleGroup.includes('sales') && hay.includes('sale')) ||
        (needleGroup.includes('purchase') && hay.includes('pur')) ||
        (needleGroup.includes('gst') && (hay.includes('gst') || hay.includes('cgst') || hay.includes('sgst')))
      );
    };

    return {
      filteredDebits: debitEntries.filter((e) => matchDate(e.date) && matchAccount(e.particulars)),
      filteredCredits: creditEntries.filter((e) => matchDate(e.date) && matchAccount(e.particulars)),
    };
  }, [debitEntries, creditEntries, selectedAccountObj, showAllDates, fromDate, toDate]);

  const openingDr =
    selectedAccountObj && selectedAccountObj.balance_type === 'Dr'
      ? Number(selectedAccountObj.opening_balance) || 0
      : !selectedAccountObj
      ? accounts
          .filter((a) => a.balance_type === 'Dr')
          .reduce((s, a) => s + (Number(a.opening_balance) || 0), 0)
      : 0;

  const openingCr =
    selectedAccountObj && selectedAccountObj.balance_type === 'Cr'
      ? Number(selectedAccountObj.opening_balance) || 0
      : !selectedAccountObj
      ? accounts
          .filter((a) => a.balance_type === 'Cr')
          .reduce((s, a) => s + (Number(a.opening_balance) || 0), 0)
      : 0;

  const totalDebitEntries = filteredDebits.reduce((s, e) => s + (Number(e.rs) || 0), 0);
  const totalCreditEntries = filteredCredits.reduce((s, e) => s + (Number(e.rs) || 0), 0);
  const totalDebitWithOpen = totalDebitEntries + openingDr;
  const totalCreditWithOpen = totalCreditEntries + openingCr;
  const netBalance = totalDebitWithOpen - totalCreditWithOpen;

  // Single-column merged running balance ledger
  const singleColumnRows = useMemo(() => {
    const merged: {
      date: string;
      voucherNo: string;
      particulars: string;
      debit: number;
      credit: number;
    }[] = [];

    if (openingDr > 0 || openingCr > 0) {
      merged.push({
        date: fromDate || '2026-04-01',
        voucherNo: 'OPEN',
        particulars: selectedAccountObj
          ? `Opening Balance — ${selectedAccountObj.account_name}`
          : 'Consolidated Opening Balance',
        debit: openingDr,
        credit: openingCr,
      });
    }

    filteredDebits.forEach((d) =>
      merged.push({
        date: d.date,
        voucherNo: d.r_no,
        particulars: d.particulars,
        debit: Number(d.rs) || 0,
        credit: 0,
      })
    );
    filteredCredits.forEach((c) =>
      merged.push({
        date: c.date,
        voucherNo: c.v_no,
        particulars: c.particulars,
        debit: 0,
        credit: Number(c.rs) || 0,
      })
    );

    merged.sort((a, b) => (a.date || '').localeCompare(b.date || ''));

    let running = 0;
    return merged.map((row) => {
      running += row.debit - row.credit;
      return {
        ...row,
        runningBalance: Math.abs(running),
        runningType: running >= 0 ? ('Dr' as const) : ('Cr' as const),
      };
    });
  }, [filteredDebits, filteredCredits, openingDr, openingCr, fromDate, selectedAccountObj]);

  // Financial Statements (Trial Balance, P&L, Balance Sheet)
  const financialStatements = useMemo(() => {
    const closingCash = daybookSummary?.total_cash_closing ?? 145000;
    const closingBank = daybookSummary?.bank_closing ?? 1425000;
    return computeFinancialStatements({
      accounts,
      stockItems,
      daybook,
      gstLedger,
      purchases,
      salesInvoices,
      returns,
      debtors,
      vendors,
      daybookClosingCash: closingCash,
      daybookClosingBank: closingBank,
    });
  }, [accounts, stockItems, daybook, gstLedger, purchases, salesInvoices, returns, debtors, vendors, daybookSummary]);

  const handleExportCsv = () => {
    let headers: string[] = [];
    let rows: (string | number)[][] = [];
    let filename = 'account_display';

    if (activeTab === 'ledger') {
      filename = `ledger_${selectedAccountCode.toLowerCase()}`;
      headers = ['Date', 'Voucher/Receipt', 'Particulars', 'Debit (Rs)', 'Credit (Rs)', 'Running Balance'];
      rows = singleColumnRows.map((r) => [
        r.date,
        r.voucherNo,
        r.particulars,
        r.debit.toFixed(2),
        r.credit.toFixed(2),
        `${r.runningBalance.toFixed(2)} ${r.runningType}`,
      ]);
    } else if (activeTab === 'trial_balance') {
      filename = 'trial_balance';
      headers = ['Code', 'Account Name', 'Group', 'Debit (Rs)', 'Credit (Rs)'];
      rows = financialStatements.trialBalance.map((r) => [
        r.code,
        r.accountName,
        r.group,
        r.debit.toFixed(2),
        r.credit.toFixed(2),
      ]);
      rows.push([
        '',
        'TOTAL',
        financialStatements.trialBalanced ? 'BALANCED' : 'UNBALANCED',
        financialStatements.trialDebitTotal.toFixed(2),
        financialStatements.trialCreditTotal.toFixed(2),
      ]);
    } else if (activeTab === 'profit_loss') {
      filename = 'profit_and_loss';
      headers = ['Section', 'Particulars', 'Amount (Rs)'];
      rows = [
        ...financialStatements.profitAndLoss.revenue.map((x) => ['Income', x.label, x.amount.toFixed(2)]),
        ['Income', 'Total Revenue & Closing Stock', financialStatements.profitAndLoss.totalRevenue.toFixed(2)],
        ...financialStatements.profitAndLoss.expenses.map((x) => ['Expense', x.label, x.amount.toFixed(2)]),
        ['Expense', 'Total Direct & Indirect Expenses', financialStatements.profitAndLoss.totalExpenses.toFixed(2)],
        ['Summary', 'Net Profit / (Loss)', financialStatements.profitAndLoss.netProfit.toFixed(2)],
      ];
    } else {
      filename = 'balance_sheet';
      headers = ['Side', 'Head', 'Amount (Rs)'];
      rows = [
        ...financialStatements.balanceSheet.assets.map((x) => ['Assets', x.label, x.amount.toFixed(2)]),
        ['Assets', 'Total Assets', financialStatements.balanceSheet.totalAssets.toFixed(2)],
        ...financialStatements.balanceSheet.liabilities.map((x) => ['Liabilities', x.label, x.amount.toFixed(2)]),
        ['Liabilities', 'Total Liabilities & Capital', financialStatements.balanceSheet.totalLiabilities.toFixed(2)],
      ];
    }

    const csvContent = [
      headers.join(','),
      ...rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')),
    ].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filename}_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const cardSurface = isDark
    ? 'bg-slate-900/90 border-white/10 text-white'
    : 'bg-white border-slate-200 text-slate-900';
  const subSurface = isDark
    ? 'bg-slate-800/70 border-white/10 text-slate-200'
    : 'bg-slate-50 border-slate-200 text-slate-800';
  const inputSurface = isDark
    ? 'bg-slate-800 border-white/15 text-white'
    : 'bg-white border-slate-300 text-slate-900';

  return (
    <div
      data-testid="account-display-view"
      className={`backdrop-blur-md rounded-2xl border shadow-2xl overflow-hidden animate-in fade-in ${cardSurface}`}
    >
      {/* Header */}
      <div
        className={`p-5 border-b flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
          isDark
            ? 'border-white/10 bg-slate-950/60'
            : 'border-slate-200 bg-gradient-to-r from-slate-50 to-amber-50/40'
        }`}
      >
        <div>
          <div className="flex items-center space-x-2">
            <h2 className="text-xl font-bold flex items-center space-x-2">
              <Scale className="w-5 h-5 text-amber-500" />
              <span>Account Display & Financial Statements</span>
            </h2>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                isDark ? 'bg-amber-500/20 text-amber-300' : 'bg-amber-100 text-amber-900'
              }`}
            >
              {branchLabel}
            </span>
          </div>
          <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            T-Account Ledger, Single-Column Statement, Trial Balance, Trading & P&amp;L, and Balance Sheet
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center space-x-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-amber-600 text-white hover:bg-amber-700 transition cursor-pointer shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className={`p-2 rounded-lg transition cursor-pointer ${
              isDark ? 'text-slate-400 hover:text-white hover:bg-white/10' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div
        className={`px-5 pt-3 border-b flex flex-wrap gap-2 ${
          isDark ? 'border-white/10 bg-slate-900/60' : 'border-slate-200 bg-slate-50/70'
        }`}
      >
        {(
          [
            { id: 'ledger', label: '1. Account Ledger (T / 1-Col)', icon: BookOpen, testId: 'account-tab-ledger' },
            { id: 'trial_balance', label: '2. Trial Balance', icon: Scale, testId: 'account-tab-trial-balance' },
            { id: 'profit_loss', label: '3. Profit & Loss A/c', icon: TrendingUp, testId: 'account-tab-pl' },
            { id: 'balance_sheet', label: '4. Balance Sheet', icon: Landmark, testId: 'account-tab-balance-sheet' },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={tab.testId}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2.5 text-xs font-bold rounded-t-xl border-b-2 transition cursor-pointer flex items-center space-x-1.5 ${
                active
                  ? isDark
                    ? 'border-amber-400 bg-slate-800 text-amber-300'
                    : 'border-amber-600 bg-white text-amber-800 shadow-2xs'
                  : isDark
                  ? 'border-transparent text-slate-400 hover:text-white'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: ACCOUNT LEDGER */}
      {activeTab === 'ledger' && (
        <div className="p-5 space-y-5">
          {/* Controls Bar */}
          <div className={`p-4 rounded-xl border grid grid-cols-1 md:grid-cols-12 gap-3 items-end ${subSurface}`}>
            <div className="md:col-span-4">
              <label className="text-[11px] font-bold uppercase tracking-wider opacity-70 block mb-1">
                Account / Ledger Head
              </label>
              <select
                value={selectedAccountCode}
                onChange={(e) => setSelectedAccountCode(e.target.value)}
                className={`w-full px-3 py-2 border rounded-lg text-xs font-semibold outline-none ${inputSurface}`}
              >
                <option value="ALL">All Accounts (Consolidated General Ledger)</option>
                {accounts.map((acc) => (
                  <option key={acc.account_code} value={acc.account_code}>
                    {acc.account_code} — {acc.account_name} ({acc.account_group})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="text-[11px] font-bold uppercase tracking-wider opacity-70 block mb-1">
                From Date
              </label>
              <input
                type="date"
                value={fromDate}
                disabled={showAllDates}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setShowAllDates(false);
                }}
                className={`w-full px-2.5 py-2 border rounded-lg text-xs outline-none ${inputSurface} ${
                  showAllDates ? 'opacity-50' : ''
                }`}
              />
            </div>

            <div className="md:col-span-2">
              <label className="text-[11px] font-bold uppercase tracking-wider opacity-70 block mb-1">
                To Date
              </label>
              <input
                type="date"
                value={toDate}
                disabled={showAllDates}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setShowAllDates(false);
                }}
                className={`w-full px-2.5 py-2 border rounded-lg text-xs outline-none ${inputSurface} ${
                  showAllDates ? 'opacity-50' : ''
                }`}
              />
            </div>

            <div className="md:col-span-2 flex items-center space-x-2 pb-1.5">
              <label className="inline-flex items-center space-x-1.5 cursor-pointer text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={showAllDates}
                  onChange={(e) => setShowAllDates(e.target.checked)}
                  className="rounded accent-amber-600"
                />
                <Calendar className="w-3.5 h-3.5 text-amber-500" />
                <span>All Dates</span>
              </label>
            </div>

            <div className="md:col-span-2 flex items-center justify-end pb-1.5">
              <label className="inline-flex items-center space-x-1.5 cursor-pointer text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={oneColumnDisplay}
                  onChange={(e) => setOneColumnDisplay(e.target.checked)}
                  className="rounded accent-amber-600"
                />
                <Columns className="w-3.5 h-3.5 text-amber-500" />
                <span>1-Col Running</span>
              </label>
            </div>
          </div>

          {/* Summary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className={`p-3 rounded-xl border ${subSurface}`}>
              <div className="text-[10px] font-bold uppercase opacity-70">Opening Balance</div>
              <div className="text-sm font-bold font-mono mt-0.5">
                {openingDr >= openingCr
                  ? `${formatCurrency(openingDr - openingCr)} Dr`
                  : `${formatCurrency(openingCr - openingDr)} Cr`}
              </div>
            </div>
            <div className={`p-3 rounded-xl border ${subSurface}`}>
              <div className="text-[10px] font-bold uppercase text-emerald-600">Total Debit (Period)</div>
              <div className="text-sm font-bold font-mono text-emerald-600 mt-0.5">
                {formatCurrency(totalDebitEntries)}
              </div>
            </div>
            <div className={`p-3 rounded-xl border ${subSurface}`}>
              <div className="text-[10px] font-bold uppercase text-rose-600">Total Credit (Period)</div>
              <div className="text-sm font-bold font-mono text-rose-600 mt-0.5">
                {formatCurrency(totalCreditEntries)}
              </div>
            </div>
            <div className={`p-3 rounded-xl border ${subSurface}`}>
              <div className="text-[10px] font-bold uppercase opacity-70">Closing Net Balance</div>
              <div
                className={`text-sm font-bold font-mono mt-0.5 ${
                  netBalance >= 0 ? 'text-emerald-600' : 'text-amber-500'
                }`}
              >
                {formatCurrency(Math.abs(netBalance))} {netBalance >= 0 ? 'Dr' : 'Cr'}
              </div>
            </div>
          </div>

          {/* 1-Column Running Balance Mode OR 2-Column T-Account Mode */}
          {oneColumnDisplay ? (
            <div className={`rounded-xl border overflow-hidden ${subSurface}`}>
              <div className="px-4 py-2.5 border-b border-inherit font-bold text-xs flex justify-between">
                <span>Single-Column Running Balance Statement ({singleColumnRows.length} rows)</span>
                <span className="font-mono text-amber-500">
                  Closing: {formatCurrency(Math.abs(netBalance))} {netBalance >= 0 ? 'Dr' : 'Cr'}
                </span>
              </div>
              <div className="overflow-x-auto max-h-96">
                <table className="w-full text-xs text-left">
                  <thead className={isDark ? 'bg-slate-900 text-slate-300' : 'bg-slate-100 text-slate-600'}>
                    <tr>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Ref No</th>
                      <th className="py-2.5 px-3">Particulars</th>
                      <th className="py-2.5 px-3 text-right">Debit (₹)</th>
                      <th className="py-2.5 px-3 text-right">Credit (₹)</th>
                      <th className="py-2.5 px-3 text-right">Running Bal</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDark ? 'divide-white/10' : 'divide-slate-200'}`}>
                    {singleColumnRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center opacity-60">
                          No ledger entries match the selected account / date window.
                        </td>
                      </tr>
                    ) : (
                      singleColumnRows.map((row, idx) => (
                        <tr key={idx} className={isDark ? 'hover:bg-white/5' : 'hover:bg-slate-50'}>
                          <td className="py-2 px-3 font-mono whitespace-nowrap">{row.date}</td>
                          <td className="py-2 px-3 font-mono opacity-80">{row.voucherNo}</td>
                          <td className="py-2 px-3">{row.particulars}</td>
                          <td className="py-2 px-3 text-right font-mono text-emerald-600 font-semibold">
                            {row.debit > 0 ? formatCurrency(row.debit) : '—'}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-rose-600 font-semibold">
                            {row.credit > 0 ? formatCurrency(row.credit) : '—'}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold">
                            {formatCurrency(row.runningBalance)} {row.runningType}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* DEBIT COLUMN */}
              <div className={`rounded-xl border overflow-hidden ${subSurface}`}>
                <div
                  className={`px-4 py-2.5 border-b flex items-center justify-between font-bold text-xs ${
                    isDark ? 'bg-emerald-950/40 border-white/10 text-emerald-300' : 'bg-emerald-50 border-slate-200 text-emerald-800'
                  }`}
                >
                  <span className="flex items-center space-x-1.5">
                    <ArrowDownLeft className="w-4 h-4" />
                    <span>DEBIT (To / Receipts)</span>
                  </span>
                  <span className="font-mono">{formatCurrency(totalDebitWithOpen)}</span>
                </div>
                <div className="overflow-x-auto max-h-80">
                  <table className="w-full text-xs text-left">
                    <thead className={isDark ? 'bg-slate-900/60 text-slate-400' : 'bg-slate-100 text-slate-600'}>
                      <tr>
                        <th className="py-2 px-3">Date</th>
                        <th className="py-2 px-3">Particulars</th>
                        <th className="py-2 px-3">R.No</th>
                        <th className="py-2 px-3 text-right">Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isDark ? 'divide-white/10' : 'divide-slate-200'}`}>
                      {openingDr > 0 && (
                        <tr className="opacity-80">
                          <td className="py-2 px-3 font-mono">{fromDate}</td>
                          <td className="py-2 px-3 font-semibold">To Opening Balance b/d</td>
                          <td className="py-2 px-3 font-mono">OPEN</td>
                          <td className="py-2 px-3 text-right font-mono font-bold">{formatCurrency(openingDr)}</td>
                        </tr>
                      )}
                      {filteredDebits.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-6 text-center opacity-60">
                            No debit postings in current filter.
                          </td>
                        </tr>
                      ) : (
                        filteredDebits.map((entry, idx) => (
                          <tr key={idx} className={isDark ? 'hover:bg-white/5' : 'hover:bg-white'}>
                            <td className="py-2 px-3 font-mono whitespace-nowrap">{entry.date}</td>
                            <td className="py-2 px-3">{entry.particulars}</td>
                            <td className="py-2 px-3 font-mono opacity-80">{entry.r_no}</td>
                            <td className="py-2 px-3 text-right font-mono font-semibold text-emerald-600">
                              {formatCurrency(entry.rs)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* CREDIT COLUMN */}
              <div className={`rounded-xl border overflow-hidden ${subSurface}`}>
                <div
                  className={`px-4 py-2.5 border-b flex items-center justify-between font-bold text-xs ${
                    isDark ? 'bg-rose-950/40 border-white/10 text-rose-300' : 'bg-rose-50 border-slate-200 text-rose-800'
                  }`}
                >
                  <span className="flex items-center space-x-1.5">
                    <ArrowUpRight className="w-4 h-4" />
                    <span>CREDIT (By / Payments)</span>
                  </span>
                  <span className="font-mono">{formatCurrency(totalCreditWithOpen)}</span>
                </div>
                <div className="overflow-x-auto max-h-80">
                  <table className="w-full text-xs text-left">
                    <thead className={isDark ? 'bg-slate-900/60 text-slate-400' : 'bg-slate-100 text-slate-600'}>
                      <tr>
                        <th className="py-2 px-3">Date</th>
                        <th className="py-2 px-3">Particulars</th>
                        <th className="py-2 px-3">V.No</th>
                        <th className="py-2 px-3 text-right">Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isDark ? 'divide-white/10' : 'divide-slate-200'}`}>
                      {openingCr > 0 && (
                        <tr className="opacity-80">
                          <td className="py-2 px-3 font-mono">{fromDate}</td>
                          <td className="py-2 px-3 font-semibold">By Opening Balance b/d</td>
                          <td className="py-2 px-3 font-mono">OPEN</td>
                          <td className="py-2 px-3 text-right font-mono font-bold">{formatCurrency(openingCr)}</td>
                        </tr>
                      )}
                      {filteredCredits.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-6 text-center opacity-60">
                            No credit postings in current filter.
                          </td>
                        </tr>
                      ) : (
                        filteredCredits.map((entry, idx) => (
                          <tr key={idx} className={isDark ? 'hover:bg-white/5' : 'hover:bg-white'}>
                            <td className="py-2 px-3 font-mono whitespace-nowrap">{entry.date}</td>
                            <td className="py-2 px-3">{entry.particulars}</td>
                            <td className="py-2 px-3 font-mono opacity-80">{entry.v_no}</td>
                            <td className="py-2 px-3 text-right font-mono font-semibold text-rose-600">
                              {formatCurrency(entry.rs)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* GST Summary Strip */}
          {gstSummary && (
            <div className={`p-4 rounded-xl border grid grid-cols-1 sm:grid-cols-3 gap-3 ${subSurface}`}>
              <div>
                <div className="text-[10px] font-bold uppercase opacity-70">Input GST Credit (ITC)</div>
                <div className="text-sm font-bold font-mono text-emerald-600">
                  {formatCurrency(gstSummary.totalInputItc)}
                </div>
                <div className="text-[10px] opacity-70">
                  CGST {formatCurrency(gstSummary.inputCgst)} + SGST {formatCurrency(gstSummary.inputSgst)} + IGST{' '}
                  {formatCurrency(gstSummary.inputIgst)}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase opacity-70">Output GST Liability (3%)</div>
                <div className="text-sm font-bold font-mono text-rose-600">
                  {formatCurrency(gstSummary.totalOutputTax)}
                </div>
                <div className="text-[10px] opacity-70">
                  CGST {formatCurrency(gstSummary.outputCgst)} + SGST {formatCurrency(gstSummary.outputSgst)} + IGST{' '}
                  {formatCurrency(gstSummary.outputIgst)}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase opacity-70">Net GST Payable / (ITC Carryforward)</div>
                <div className="text-sm font-bold font-mono text-amber-500">
                  {formatCurrency(gstSummary.netGstPayable)}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: TRIAL BALANCE */}
      {activeTab === 'trial_balance' && (
        <div className="p-5 space-y-4">
          <div className={`p-4 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${subSurface}`}>
            <div>
              <div className="font-bold text-sm">Trial Balance (Double-Entry Verification)</div>
              <div className="text-xs opacity-75">
                Live synthesis from Cash, Bank, Stock, Debtors, Creditors, Sales, Purchases, Returns &amp; Tax Ledgers
              </div>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold ${
                financialStatements.trialBalanced
                  ? 'bg-emerald-500/20 text-emerald-600 border border-emerald-500/30'
                  : 'bg-rose-500/20 text-rose-600 border border-rose-500/30'
              }`}
            >
              {financialStatements.trialBalanced ? 'BALANCED (Dr === Cr)' : 'IMBALANCE DETECTED'}
            </span>
          </div>

          <div className={`rounded-xl border overflow-hidden ${subSurface}`}>
            <table className="w-full text-xs text-left">
              <thead className={isDark ? 'bg-slate-900 text-slate-300' : 'bg-slate-100 text-slate-700'}>
                <tr>
                  <th className="py-2.5 px-4">Code</th>
                  <th className="py-2.5 px-4">Account Name</th>
                  <th className="py-2.5 px-4">Group</th>
                  <th className="py-2.5 px-4 text-right">Debit (₹)</th>
                  <th className="py-2.5 px-4 text-right">Credit (₹)</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-white/10' : 'divide-slate-200'}`}>
                {financialStatements.trialBalance.map((row) => (
                  <tr key={`${row.code}-${row.accountName}`}>
                    <td className="py-2.5 px-4 font-mono font-bold">{row.code}</td>
                    <td className="py-2.5 px-4 font-medium">{row.accountName}</td>
                    <td className="py-2.5 px-4 text-[11px] opacity-75">{row.group}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-semibold text-emerald-600">
                      {row.debit > 0 ? formatCurrency(row.debit) : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-semibold text-rose-600">
                      {row.credit > 0 ? formatCurrency(row.credit) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot
                className={`border-t-2 font-bold ${
                  isDark ? 'border-white/20 bg-slate-900 text-white' : 'border-slate-300 bg-amber-50 text-slate-900'
                }`}
              >
                <tr>
                  <td colSpan={3} className="py-3 px-4 text-right uppercase text-[11px]">
                    Grand Total (Trial Balance)
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-emerald-600">
                    {formatCurrency(financialStatements.trialDebitTotal)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-rose-600">
                    {formatCurrency(financialStatements.trialCreditTotal)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: PROFIT & LOSS */}
      {activeTab === 'profit_loss' && (
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className={`rounded-xl border p-4 ${subSurface}`}>
              <h3 className="text-xs font-bold uppercase tracking-wider text-rose-500 mb-3">
                Trading &amp; Expense Debits
              </h3>
              <div className="space-y-2 text-xs">
                {financialStatements.profitAndLoss.expenses.map((item) => (
                  <div key={item.label} className="flex justify-between py-1.5 border-b border-dashed border-slate-500/20">
                    <span>{item.label}</span>
                    <span className="font-mono font-semibold">{formatCurrency(item.amount)}</span>
                  </div>
                ))}
                <div className="flex justify-between pt-2 font-bold text-sm">
                  <span>Total Expenses</span>
                  <span className="font-mono text-rose-600">
                    {formatCurrency(financialStatements.profitAndLoss.totalExpenses)}
                  </span>
                </div>
              </div>
            </div>

            <div className={`rounded-xl border p-4 ${subSurface}`}>
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-500 mb-3">
                Sales &amp; Income Credits
              </h3>
              <div className="space-y-2 text-xs">
                {financialStatements.profitAndLoss.revenue.map((item) => (
                  <div key={item.label} className="flex justify-between py-1.5 border-b border-dashed border-slate-500/20">
                    <span>{item.label}</span>
                    <span className="font-mono font-semibold">{formatCurrency(item.amount)}</span>
                  </div>
                ))}
                <div className="flex justify-between pt-2 font-bold text-sm">
                  <span>Total Revenue &amp; Closing Stock</span>
                  <span className="font-mono text-emerald-600">
                    {formatCurrency(financialStatements.profitAndLoss.totalRevenue)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className={`p-4 rounded-xl border grid grid-cols-1 sm:grid-cols-2 gap-4 ${subSurface}`}>
            <div>
              <div className="text-[11px] font-bold uppercase opacity-70">Gross Profit</div>
              <div className="text-lg font-bold font-mono text-amber-500">
                {formatCurrency(financialStatements.profitAndLoss.grossProfit)}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase opacity-70">Net Profit / (Loss)</div>
              <div
                className={`text-lg font-bold font-mono ${
                  financialStatements.profitAndLoss.netProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {formatCurrency(financialStatements.profitAndLoss.netProfit)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: BALANCE SHEET */}
      {activeTab === 'balance_sheet' && (
        <div className="p-5 space-y-4">
          <div className={`p-4 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${subSurface}`}>
            <div>
              <div className="font-bold text-sm">Balance Sheet (Statement of Financial Position)</div>
              <div className="text-xs opacity-75">
                Includes Vault Closing Stock, Cash &amp; Bank Balances, Sundry Debtors/Creditors, Tax Liabilities &amp; Retained Profit
              </div>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold ${
                financialStatements.balanceSheet.balanced
                  ? 'bg-emerald-500/20 text-emerald-600 border border-emerald-500/30'
                  : 'bg-rose-500/20 text-rose-600 border border-rose-500/30'
              }`}
            >
              {financialStatements.balanceSheet.balanced
                ? 'ASSETS = LIABILITIES (BALANCED)'
                : 'BALANCE SHEET MISMATCH'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className={`rounded-xl border p-4 ${subSurface}`}>
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-500 mb-3">
                Capital &amp; Liabilities
              </h3>
              <div className="space-y-2 text-xs">
                {financialStatements.balanceSheet.liabilities.map((item) => (
                  <div key={item.label} className="flex justify-between py-1.5 border-b border-dashed border-slate-500/20">
                    <span>{item.label}</span>
                    <span className="font-mono font-semibold">{formatCurrency(item.amount)}</span>
                  </div>
                ))}
                <div className="flex justify-between pt-2 font-bold text-sm">
                  <span>Total Liabilities &amp; Capital</span>
                  <span className="font-mono text-amber-500">
                    {formatCurrency(financialStatements.balanceSheet.totalLiabilities)}
                  </span>
                </div>
              </div>
            </div>

            <div className={`rounded-xl border p-4 ${subSurface}`}>
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-500 mb-3">
                Properties &amp; Assets
              </h3>
              <div className="space-y-2 text-xs">
                {financialStatements.balanceSheet.assets.map((item) => (
                  <div key={item.label} className="flex justify-between py-1.5 border-b border-dashed border-slate-500/20">
                    <span>{item.label}</span>
                    <span className="font-mono font-semibold">{formatCurrency(item.amount)}</span>
                  </div>
                ))}
                <div className="flex justify-between pt-2 font-bold text-sm">
                  <span>Total Assets</span>
                  <span className="font-mono text-emerald-600">
                    {formatCurrency(financialStatements.balanceSheet.totalAssets)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
