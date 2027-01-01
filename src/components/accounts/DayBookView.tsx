import React, { useState } from 'react';
import { DayBookEntry, DayBookSummary, DayBookTab } from '../../types/erp';
import { summarizeGstLedger } from '../../utils/accountingEngine';
import {
  CalendarCheck,
  Printer,
  Download,
  XCircle,
  HelpCircle,
  Search,
  Wallet,
  Building,
  ArrowUpDown,
  Filter,
  Receipt,
  Sparkles,
  TrendingUp,
  CreditCard
} from 'lucide-react';
import { formatCurrency } from '../../utils/calculations';
import { FieldHelpModal } from '../common/FieldHelpModal';
import { useTheme } from '../../context/ThemeContext';

interface DayBookViewProps {
  entries: DayBookEntry[];
  summary: DayBookSummary;
  onClose: () => void;
  gstSummary?: ReturnType<typeof summarizeGstLedger>;
  branchLabel?: string;
}

export const DayBookView: React.FC<DayBookViewProps> = ({
  entries,
  summary,
  onClose,
  gstSummary,
  branchLabel = 'All Branches (Consolidated)',
}) => {
  const { isDark } = useTheme();
  const [activeTab, setActiveTab] = useState<DayBookTab>('cash_book');
  const [showAllDates, setShowAllDates] = useState(true);
  const [fromDate, setFromDate] = useState('2026-08-01');
  const [toDate, setToDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [searchTerm, setSearchTerm] = useState('');
  const [showHelp, setShowHelp] = useState(false);

  const filteredEntries = entries.filter((e) => {
    if (!showAllDates) {
      if (fromDate && e.date < fromDate) return false;
      if (toDate && e.date > toDate) return false;
    }
    const typeLower = (e.invoice_type || '').toLowerCase();
    if (activeTab === 'stock_book') {
      const isStockTx =
        typeLower.includes('sales') ||
        typeLower.includes('purchase') ||
        typeLower.includes('refinery') ||
        typeLower.includes('order') ||
        typeLower.includes('return') ||
        typeLower.includes('estimate');
      if (!isStockTx) return false;
    } else if (activeTab === 'sales_book') {
      const isSalesTx = typeLower.includes('sales') || typeLower === 'estimate';
      if (!isSalesTx) return false;
    }
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      e.invoice_no.toLowerCase().includes(term) ||
      e.details.toLowerCase().includes(term) ||
      e.invoice_type.toLowerCase().includes(term)
    );
  });

  const voucherSummaryRows = Array.from(
    filteredEntries.reduce((map, e) => {
      const key = e.invoice_type || 'Other';
      const cur = map.get(key) || { type: key, count: 0, totalAmt: 0, cashIn: 0, cashOut: 0, bankIn: 0, bankOut: 0 };
      cur.count += 1;
      cur.totalAmt += Number(e.net_amt) || 0;
      cur.cashIn += Number(e.cash_received) || 0;
      cur.cashOut += Number(e.cash_payment) || 0;
      cur.bankIn += Number(e.bank_received) || 0;
      cur.bankOut += Number(e.bank_payment) || 0;
      map.set(key, cur);
      return map;
    }, new Map<string, { type: string; count: number; totalAmt: number; cashIn: number; cashOut: number; bankIn: number; bankOut: number }>())
  ).map(([, v]) => v);

  const totalCashRec = filteredEntries.reduce((s, it) => s + (it.cash_received || 0), 0);
  const totalCashPay = filteredEntries.reduce((s, it) => s + (it.cash_payment || 0), 0);
  const totalBankRec = filteredEntries.reduce((s, it) => s + (it.bank_received || 0), 0);
  const totalBankPay = filteredEntries.reduce((s, it) => s + (it.bank_payment || 0), 0);
  const totalNet = filteredEntries.reduce((s, it) => s + (it.net_amt || 0), 0);

  const handleExportCSV = () => {
    const headers = [
      'InvoiceType',
      'Invoice.No',
      'Total.Amt',
      'URD.Amt',
      'Net.Amt',
      'Cash.Received',
      'Cash.Payment',
      'Bank.Received',
      'Bank.Payment',
      'Date',
      'Details',
      'Total Amt without Disc',
    ];
    const rows = filteredEntries.map((e) => [
      e.invoice_type,
      e.invoice_no,
      e.total_amt,
      e.urd_amt,
      e.net_amt,
      e.cash_received,
      e.cash_payment,
      e.bank_received,
      e.bank_payment,
      e.date,
      `"${e.details.replace(/"/g, '""')}"`,
      e.total_amt_without_disc,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `DayBook_${fromDate}_to_${toDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* Top Toolbar */}
      <div
        className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 shadow-xs ${
          isDark ? 'bg-[#121a2d] border-white/10 text-slate-100 shadow-xs' : 'bg-white border-slate-300 text-slate-800 shadow-xs'
        }`}
      >
        <div className="flex items-center space-x-3.5">
          <div className="p-2.5 rounded-2xl bg-blue-600 text-white shadow-xs">
            <CalendarCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-bold tracking-normal">Day Book & Cashflow Register</h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-blue-500/15 text-blue-700 border border-blue-400/30">
                12-Column EOD Audit
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#97144d]/15 text-[#97144d] border border-[#97144d]/30">
                {branchLabel}
              </span>
            </div>
            <p className="text-xs text-slate-500 text-slate-600">
              Daily transaction ledger with URD scrap deductions, Cash/Bank reconciliation, and counter vouchers.
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 flex-wrap">
          <button
            onClick={handleExportCSV}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
              isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
            }`}
          >
            <Download className="w-3.5 h-3.5 text-blue-500" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={() => window.print()}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
              isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
            }`}
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>

          <button
            onClick={() => setShowHelp(true)}
            className="p-2 rounded-xl bg-amber-500/10 text-amber-700 text-amber-700 text-xs font-semibold border border-amber-400/40 hover:bg-amber-500/20 cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          <button
            onClick={onClose}
            className={`p-2 cursor-pointer transition ${
              isDark ? 'text-slate-400 hover:text-white' : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <XCircle className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Tabs & Filters Bar */}
      <div
        className={`p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-3 shadow-xs ${
          isDark ? 'bg-[#121a2d] border-white/10 text-slate-100 shadow-xs' : 'bg-white border-slate-300 text-slate-800 shadow-xs'
        }`}
      >
        <div
          className={`flex items-center space-x-1 p-1 rounded-xl border text-xs ${
            isDark ? 'bg-slate-900/80 border-white/10' : 'bg-slate-100 border-slate-200'
          }`}
        >
          {[
            { id: 'cash_book', label: '1. Cash Book' },
            { id: 'stock_book', label: '2. Stock Book' },
            { id: 'sales_book', label: '3. Sales Book' },
            { id: 'summary', label: '4. Summary' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as DayBookTab)}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                activeTab === tab.id
                  ? isDark
                    ? 'bg-amber-400 text-slate-950 font-bold shadow-xs'
                    : 'bg-blue-700 text-white font-bold shadow-xs'
                  : isDark
                    ? 'text-slate-300 hover:text-white'
                    : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center space-x-2.5 flex-wrap">
          <label
            className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer ${
              showAllDates
                ? 'bg-[#97144d] text-white border-[#97144d]'
                : isDark
                  ? 'border-white/15 text-slate-300'
                  : 'border-slate-300 text-slate-700'
            }`}
          >
            <input
              type="checkbox"
              checked={showAllDates}
              onChange={(e) => setShowAllDates(e.target.checked)}
              className="sr-only"
            />
            <span>All Dates</span>
          </label>
          {!showAllDates && (
            <div className="flex items-center space-x-1.5 text-xs">
              <span className="text-slate-400 font-bold">From:</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className={`px-2 py-1 rounded-xl border font-mono text-xs ${
                  isDark ? 'bg-[#081020] border-white/20 text-white font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                }`}
              />
              <span className="text-slate-400 font-bold">To:</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className={`px-2 py-1 rounded-xl border font-mono text-xs ${
                  isDark ? 'bg-[#081020] border-white/20 text-white font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                }`}
              />
            </div>
          )}

          <div className="relative w-60">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search invoice or details..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`w-full pl-8 pr-3 py-1.5 rounded-xl text-xs border transition-all ${
                isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
              }`}
            />
          </div>
        </div>
      </div>

      {/* Main Day Book Table or 4. Summary Breakdown */}
      {activeTab === 'summary' ? (
        <div
          className={`rounded-2xl border overflow-hidden shadow-xs ${
            isDark ? 'bg-[#121a2d] border-white/10 text-slate-100' : 'bg-white border-slate-300 text-slate-800'
          }`}
        >
          <div className="p-4 border-b border-black/10 flex items-center justify-between">
            <span className="font-bold text-xs uppercase tracking-wider">
              Voucher Type-Wise Summary Breakdown ({filteredEntries.length} Vouchers)
            </span>
            <span className="font-mono text-xs font-bold text-emerald-500">
              Net Cashflow: {formatCurrency(totalCashRec + totalBankRec - totalCashPay - totalBankPay)}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse font-mono">
              <thead className={isDark ? 'bg-white/5 text-slate-300 border-b border-white/10' : 'bg-slate-100 text-slate-700 border-b border-slate-200'}>
                <tr>
                  <th className="p-3 font-sans">Voucher Type</th>
                  <th className="p-3 text-center">Vouchers</th>
                  <th className="p-3 text-right">Net Value</th>
                  <th className="p-3 text-right text-emerald-600">Cash In</th>
                  <th className="p-3 text-right text-rose-500">Cash Out</th>
                  <th className="p-3 text-right text-blue-600">Bank In</th>
                  <th className="p-3 text-right text-rose-500">Bank Out</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-white/10' : 'divide-slate-200'}`}>
                {voucherSummaryRows.map((row) => (
                  <tr key={row.type}>
                    <td className="p-3 font-sans font-bold">{row.type}</td>
                    <td className="p-3 text-center">{row.count}</td>
                    <td className="p-3 text-right font-bold">{formatCurrency(row.totalAmt)}</td>
                    <td className="p-3 text-right text-emerald-600">{formatCurrency(row.cashIn)}</td>
                    <td className="p-3 text-right text-rose-500">{formatCurrency(row.cashOut)}</td>
                    <td className="p-3 text-right text-blue-600">{formatCurrency(row.bankIn)}</td>
                    <td className="p-3 text-right text-rose-500">{formatCurrency(row.bankOut)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
      <div
        className={`rounded-2xl border overflow-hidden shadow-xs ${
          isDark ? 'bg-[#121a2d] border-white/10 text-slate-100 shadow-xs' : 'bg-white border-slate-300 text-slate-800 shadow-xs'
        }`}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr
                className={`border-b font-mono font-bold uppercase tracking-wider text-[10.5px] ${
                  isDark
                    ? 'bg-[#070b14]/90 text-slate-300 border-white/10'
                    : 'bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                <th className="px-2 py-2 pl-2.5 whitespace-nowrap">Type</th>
                <th className="px-2 py-2 font-mono whitespace-nowrap">Invoice No</th>
                <th className="px-2 py-2 text-right whitespace-nowrap">Total Amt</th>
                <th className="px-2 py-2 text-right text-amber-600 whitespace-nowrap">URD Amt</th>
                <th className="px-2 py-2 text-right font-bold whitespace-nowrap">Net Billed</th>
                <th className="px-2 py-2 text-right text-emerald-600 whitespace-nowrap">Cash Rec</th>
                <th className="px-2 py-2 text-right text-rose-600 whitespace-nowrap">Cash Pay</th>
                <th className="px-2 py-2 text-right text-blue-600 whitespace-nowrap">Bank Rec</th>
                <th className="px-2 py-2 text-right text-rose-600 whitespace-nowrap">Bank Pay</th>
                <th className="px-2 py-2 whitespace-nowrap">Date</th>
                <th className="px-2 py-2 max-w-[120px]">Details</th>
                <th className="px-2 py-2 text-right pr-2.5 whitespace-nowrap">Gross Tot</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? 'divide-white/10' : 'divide-slate-200'} font-mono text-[11px]`}>
              {filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={12} className="p-10 text-center text-slate-500 font-sans">
                    No transactions found for the selected filter.
                  </td>
                </tr>
              ) : (
                filteredEntries.map((row) => (
                  <tr
                    key={row.id}
                    className={`transition-colors ${
                      isDark ? 'hover:bg-white/5' : 'hover:bg-blue-50/70'
                    }`}
                  >
                    <td className="px-2 py-2 pl-2.5 font-sans font-semibold text-slate-900 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-100 ">
                        {row.invoice_type}
                      </span>
                    </td>
                    <td className="px-2 py-2 font-bold text-blue-700 whitespace-nowrap">
                      {row.invoice_no}
                    </td>
                    <td className="px-2 py-2 text-right text-slate-700 whitespace-nowrap">
                      {formatCurrency(row.total_amt)}
                    </td>
                    <td className="px-2 py-2 text-right text-amber-700 whitespace-nowrap">
                      {row.urd_amt > 0 ? formatCurrency(row.urd_amt) : '—'}
                    </td>
                    <td className="px-2 py-2 text-right font-bold text-slate-900 whitespace-nowrap">
                      {formatCurrency(row.net_amt)}
                    </td>
                    <td className="px-2 py-2 text-right text-emerald-700 font-bold whitespace-nowrap">
                      {row.cash_received > 0 ? formatCurrency(row.cash_received) : '—'}
                    </td>
                    <td className="px-2 py-2 text-right text-rose-700 whitespace-nowrap">
                      {row.cash_payment > 0 ? formatCurrency(row.cash_payment) : '—'}
                    </td>
                    <td className="px-2 py-2 text-right text-blue-700 font-bold whitespace-nowrap">
                      {row.bank_received > 0 ? formatCurrency(row.bank_received) : '—'}
                    </td>
                    <td className="px-2 py-2 text-right text-rose-700 whitespace-nowrap">
                      {row.bank_payment > 0 ? formatCurrency(row.bank_payment) : '—'}
                    </td>
                    <td className="px-2 py-2 font-sans text-slate-500 whitespace-nowrap">{row.date}</td>
                    <td className="px-2 py-2 font-sans text-slate-700 truncate max-w-[120px]">
                      {row.details}
                    </td>
                    <td className="px-2 py-2 text-right pr-2.5 text-slate-500 whitespace-nowrap">
                      {formatCurrency(row.total_amt_without_disc)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {/* Table Footer Totals */}
            <tfoot>
              <tr
                className={`border-t font-mono font-bold text-xs ${
                  isDark
                    ? 'bg-[#070b14]/95 text-white border-white/20'
                    : 'bg-slate-100 text-slate-950 border-slate-300'
                }`}
              >
                <td colSpan={2} className="p-3.5 pl-4 uppercase font-sans tracking-wider">
                  Totals ({filteredEntries.length} Invoices)
                </td>
                <td className="p-3.5 text-right">—</td>
                <td className="p-3.5 text-right text-amber-600 text-amber-700">—</td>
                <td className="p-3.5 text-right">{formatCurrency(totalNet)}</td>
                <td className="p-3.5 text-right text-emerald-600 text-emerald-700">
                  {formatCurrency(totalCashRec)}
                </td>
                <td className="p-3.5 text-right text-rose-600 text-rose-700">
                  {formatCurrency(totalCashPay)}
                </td>
                <td className="p-3.5 text-right text-blue-600 text-blue-700">
                  {formatCurrency(totalBankRec)}
                </td>
                <td className="p-3.5 text-right text-rose-600 text-rose-700">
                  {formatCurrency(totalBankPay)}
                </td>
                <td colSpan={3} className="p-3.5 text-right pr-4">
                  Net Cashflow: {formatCurrency(totalCashRec + totalBankRec - totalCashPay - totalBankPay)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
      )}

      {/* Cash & Bank Reconciliation Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Cash Register */}
        <div
          className={`p-4 rounded-2xl border space-y-2 text-xs shadow-xs ${
            isDark ? 'bg-[#121a2d] border-white/10 text-slate-100 shadow-xs' : 'bg-white border-slate-300 text-slate-800 shadow-xs'
          }`}
        >
          <div className="flex items-center space-x-2 text-emerald-600 text-emerald-700 border-b border-white/10 pb-2">
            <Wallet className="w-4 h-4" />
            <span className="font-bold uppercase tracking-wider">Cash Register Reconciliation</span>
          </div>
          <div className="grid grid-cols-2 gap-2 font-mono">
            <div>
              <span className="text-slate-400 block text-[10px]">Opening Till</span>
              <strong className="text-slate-900 text-slate-900 text-sm">
                {formatCurrency(summary.total_cash_opening)}
              </strong>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">Closing Till</span>
              <strong className="text-emerald-600 text-emerald-700 text-sm">
                {formatCurrency(summary.total_cash_closing)}
              </strong>
            </div>
          </div>
        </div>

        {/* Bank Ledger */}
        <div
          className={`p-4 rounded-2xl border space-y-2 text-xs shadow-xs ${
            isDark ? 'bg-[#121a2d] border-white/10 text-slate-100 shadow-xs' : 'bg-white border-slate-300 text-slate-800 shadow-xs'
          }`}
        >
          <div className="flex items-center space-x-2 text-blue-600 text-blue-700 border-b border-white/10 pb-2">
            <Building className="w-4 h-4" />
            <span className="font-bold uppercase tracking-wider">Bank Ledger Reconciliation</span>
          </div>
          <div className="grid grid-cols-2 gap-2 font-mono">
            <div>
              <span className="text-slate-400 block text-[10px]">Opening Bank</span>
              <strong className="text-slate-900 text-slate-900 text-sm">
                {formatCurrency(summary.bank_opening)}
              </strong>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">Closing Bank</span>
              <strong className={`${isDark ? 'text-blue-400' : 'text-blue-700'} text-sm`}>
                {formatCurrency(summary.bank_closing)}
              </strong>
            </div>
          </div>
        </div>
      </div>

      {gstSummary && (
        <div
          className={`p-4 rounded-2xl border grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs ${
            isDark
              ? 'bg-[#121a2d] border-white/10 text-slate-100'
              : 'bg-white border-slate-300 text-slate-800 shadow-xs'
          }`}
        >
          <div>
            <span className="opacity-65 block text-[10px] uppercase">Output GST Collected</span>
            <strong className="text-sm text-rose-500 font-mono">
              {formatCurrency(gstSummary.totalOutputTax)}
            </strong>
          </div>
          <div>
            <span className="opacity-65 block text-[10px] uppercase">Input GST ITC Credit</span>
            <strong className="text-sm text-emerald-500 font-mono">
              {formatCurrency(gstSummary.totalInputItc)}
            </strong>
          </div>
          <div>
            <span className="opacity-65 block text-[10px] uppercase">CGST + SGST Split (Net)</span>
            <strong className="text-xs font-mono">
              ₹{Math.round(gstSummary.outputCgst - gstSummary.inputCgst).toLocaleString('en-IN')} + ₹
              {Math.round(gstSummary.outputSgst - gstSummary.inputSgst).toLocaleString('en-IN')}
            </strong>
          </div>
          <div>
            <span className="opacity-65 block text-[10px] uppercase">Net GST Liability / (ITC)</span>
            <strong
              className={`text-sm font-mono ${
                gstSummary.netGstPayable >= 0 ? 'text-amber-500' : 'text-emerald-500'
              }`}
            >
              {formatCurrency(gstSummary.netGstPayable)}
            </strong>
          </div>
        </div>
      )}

      <FieldHelpModal
        isOpen={showHelp}
        onClose={() => setShowHelp(false)}
        screenName="Day Book"
      />
    </div>
  );
};
