import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookType,
  ColumnSetting,
  CreditLedgerEntry,
  CustomerRecord,
  DayBookEntry,
  DebitLedgerEntry,
  NewOrderBookingRecord,
  PurchaseRecord,
  ReturnRecord,
  SalesInvoiceRecord,
  StockItem,
  SundryDebtorRow,
  Vendor,
} from '../../types/erp';
import {
  BookOpen,
  Printer,
  XCircle,
  HelpCircle,
  Search,
  Sliders,
  Send,
  Download,
  Plus,
  RotateCcw,
  X,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react';
import { formatCurrency, formatWeight, roundTo } from '../../utils/calculations';
import { ColumnSettingsModal } from '../common/ColumnSettingsModal';
import { FieldHelpModal } from '../common/FieldHelpModal';
import { useTheme } from '../../context/ThemeContext';
import { resolveActiveTenantProfile } from '../../utils/tenantEngine';

interface BookDisplayViewProps {
  debtors: SundryDebtorRow[];
  vendors?: Vendor[];
  customers?: CustomerRecord[];
  purchases?: PurchaseRecord[];
  salesInvoices?: SalesInvoiceRecord[];
  daybook?: DayBookEntry[];
  returns?: ReturnRecord[];
  stockItems?: StockItem[];
  debitEntries?: DebitLedgerEntry[];
  creditEntries?: CreditLedgerEntry[];
  onSaveReturn?: (ret: ReturnRecord) => void;
  onRecordDebtorReceipt?: (payload: {
    customerCode: string;
    customerName: string;
    cashReceived: number;
    bankReceived: number;
    branchId?: string;
    note?: string;
  }) => void;
  onRecordVendorPayment?: (payload: {
    vendorCode: string;
    vendorName: string;
    cashPaid: number;
    bankPaid: number;
    goldFinePaidGm?: number;
    silverFinePaidGm?: number;
    branchId?: string;
    note?: string;
  }) => void;
  orders?: NewOrderBookingRecord[];
  initialBookType?: BookType;
  branchFilterIds?: string[];
  branchFilterLabel?: string;
  onClearBranchFilter?: () => void;
  branchLabel?: string;
  companyName?: string;
  onClose: () => void;
}

const DEFAULT_DEBTOR_COLUMNS: ColumnSetting[] = [
  { id: 'customer_name', label: 'Customer Name', visible: true, width: 220, order: 0 },
  { id: 'code', label: 'Code', visible: true, width: 100, order: 1 },
  { id: 'balance', label: 'Balance', visible: true, width: 120, order: 2 },
  { id: 'pending_wt', label: 'Pending WT', visible: true, width: 130, order: 3 },
  { id: 'phone', label: 'Phone', visible: true, width: 120, order: 4 },
];

export const BookDisplayView: React.FC<BookDisplayViewProps> = ({
  debtors,
  vendors = [],
  customers = [],
  purchases = [],
  salesInvoices = [],
  daybook = [],
  returns = [],
  debitEntries = [],
  creditEntries = [],
  onSaveReturn,
  onRecordDebtorReceipt,
  onRecordVendorPayment,
  orders = [],
  initialBookType,
  branchFilterIds,
  branchFilterLabel,
  onClearBranchFilter,
  branchLabel = 'All Branches (Consolidated)',
  companyName,
  onClose,
}) => {
  const displayCompany = (companyName || resolveActiveTenantProfile().company_name || 'Swarna ERP').trim();
  const { isDark } = useTheme();
  const [bookType, setBookType] = useState<BookType>(initialBookType || 'Sundry Debtor');

  useEffect(() => {
    if (initialBookType) {
      setBookType(initialBookType);
    }
  }, [initialBookType]);
  const [showAllDates, setShowAllDates] = useState(true);
  const [fromDate, setFromDate] = useState('2026-08-01');
  const [toDate, setToDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [searchTerm, setSearchTerm] = useState('');
  const [columns, setColumns] = useState<ColumnSetting[]>(DEFAULT_DEBTOR_COLUMNS);

  const [showColumnSettings, setShowColumnSettings] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [retForm, setRetForm] = useState<{
    return_type: 'Sales Return' | 'Purchase Return';
    party_name: string;
    original_invoice_no: string;
    item_name: string;
    category: string;
    qty: number;
    gross_wt: number;
    net_wt: number;
    purity: number;
    taxable_amount: number;
    refund_mode: 'Cash' | 'Bank' | 'Ledger Adjustment';
    reason: string;
  }>({
    return_type: 'Sales Return',
    party_name: debtors[0]?.customer_name || '',
    original_invoice_no: '',
    item_name: '22K 916 Gold Ornament',
    category: 'Gold',
    qty: 1,
    gross_wt: 10.0,
    net_wt: 9.8,
    purity: 91.6,
    taxable_amount: 105000,
    refund_mode: 'Ledger Adjustment',
    reason: 'Size exchange / design return',
  });
  const [returnFeedback, setReturnFeedback] = useState<string | null>(null);
  const [settleModal, setSettleModal] = useState<
    | { kind: 'debtor'; code: string; name: string; currentDue: number; branchId?: string }
    | { kind: 'vendor'; code: string; name: string; currentDue: number; currentGoldFine: number; currentSilverFine: number }
    | null
  >(null);
  const [settleCash, setSettleCash] = useState<string>('');
  const [settleBank, setSettleBank] = useState<string>('');
  const [settleGoldGm, setSettleGoldGm] = useState<string>('');
  const [settleSilverGm, setSettleSilverGm] = useState<string>('');
  const [settleNote, setSettleNote] = useState<string>('');

  const handleOpenSettleDebtor = (row: SundryDebtorRow & { resolvedBranch?: string }) => {
    setSettleCash('');
    setSettleBank(String(Math.max(0, roundTo(row.balance || 0, 2))));
    setSettleGoldGm('');
    setSettleSilverGm('');
    setSettleNote('Against Pending Dues');
    setSettleModal({
      kind: 'debtor',
      code: row.code,
      name: row.customer_name,
      currentDue: Math.max(0, Number(row.balance) || 0),
      branchId: row.resolvedBranch,
    });
  };

  const handleOpenSettleVendor = (v: Vendor) => {
    setSettleCash('');
    setSettleBank(String(Math.max(0, roundTo(v.opening_balance_cash || 0, 2))));
    setSettleGoldGm('');
    setSettleSilverGm('');
    setSettleNote('Vendor Ledger Payment');
    setSettleModal({
      kind: 'vendor',
      code: v.vendor_code,
      name: v.vendor_name,
      currentDue: Math.max(0, Number(v.opening_balance_cash) || 0),
      currentGoldFine: Math.max(0, Number(v.opening_balance_gold_fine_gm) || 0),
      currentSilverFine: Math.max(0, Number(v.opening_balance_silver_fine_gm) || 0),
    });
  };

  const handleSubmitSettle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleModal) return;
    const cashVal = Math.max(0, parseFloat(settleCash) || 0);
    const bankVal = Math.max(0, parseFloat(settleBank) || 0);
    const gVal = Math.max(0, parseFloat(settleGoldGm) || 0);
    const sVal = Math.max(0, parseFloat(settleSilverGm) || 0);
    if (cashVal + bankVal <= 0 && gVal + sVal <= 0) return;
    if (settleModal.kind === 'debtor') {
      onRecordDebtorReceipt?.({
        customerCode: settleModal.code,
        customerName: settleModal.name,
        cashReceived: cashVal,
        bankReceived: bankVal,
        branchId: settleModal.branchId,
        note: settleNote,
      });
      setReturnFeedback(
        `Receipt ${formatCurrency(cashVal + bankVal)} recorded for ${settleModal.name} — Debtor balance, Customer Master & Cash/Bank updated.`
      );
    } else {
      onRecordVendorPayment?.({
        vendorCode: settleModal.code,
        vendorName: settleModal.name,
        cashPaid: cashVal,
        bankPaid: bankVal,
        goldFinePaidGm: gVal,
        silverFinePaidGm: sVal,
        note: settleNote,
      });
      setReturnFeedback(
        `Payment ${formatCurrency(cashVal + bankVal)} paid to ${settleModal.name} — Vendor balance & Cash/Bank updated.`
      );
    }
    setSettleModal(null);
    setTimeout(() => setReturnFeedback(null), 4000);
  };

  const inDateRange = (dateStr?: string) => {
    if (showAllDates || !dateStr) return true;
    const d = dateStr.slice(0, 10);
    if (fromDate && d < fromDate) return false;
    if (toDate && d > toDate) return false;
    return true;
  };

  const q = searchTerm.trim().toLowerCase();

  const filteredDebtors = useMemo(() => {
    return debtors
      .map((d) => {
        const linkedCust = customers.find(
          (c) =>
            (d.code && c.customer_code === d.code) ||
            c.customer_name.toLowerCase() === d.customer_name.toLowerCase()
        );
        const linkedOrd = orders
          .filter(
            (o) =>
              !['delivered', 'cancelled', 'completed'].includes((o.status || '').toLowerCase()) &&
              ((o.header?.customer_n || '').toLowerCase() === d.customer_name.toLowerCase() ||
                (d.phone && (o.header?.ph_no || '').endsWith(d.phone.slice(-10))))
          )
          .sort((a, b) => (a.header?.delivery_date || '').localeCompare(b.header?.delivery_date || ''))[0];
        const linkedInv = salesInvoices.find(
          (inv) =>
            (d.code && inv.customer_code === d.code) ||
            inv.customer_name.toLowerCase() === d.customer_name.toLowerCase()
        );
        const cityStr = (linkedCust?.city || '').toLowerCase();
        const inferredCityBranch = cityStr.includes('pune')
          ? 'pune'
          : cityStr.includes('thane')
            ? 'thane'
            : cityStr.includes('mumbai')
              ? 'mumbai'
              : null;
        const resolvedBranch =
          d.branch_id ||
          linkedCust?.branch_id ||
          linkedInv?.branch_id ||
          linkedOrd?.branch_id ||
          inferredCityBranch ||
          'mumbai';
        const derivedDueDate = d.due_date || linkedOrd?.header?.delivery_date || '';
        return {
          ...d,
          resolvedBranch,
          derivedDueDate,
        };
      })
      .filter((d) => {
        if (branchFilterIds && branchFilterIds.length > 0 && !branchFilterIds.includes(d.resolvedBranch)) {
          return false;
        }
        if (!q) return true;
        return (
          d.customer_name.toLowerCase().includes(q) ||
          d.code.toLowerCase().includes(q) ||
          d.phone.includes(q)
        );
      });
  }, [debtors, customers, orders, salesInvoices, branchFilterIds, q]);

  const filteredVendors = useMemo(
    () =>
      vendors.filter((v) => {
        if (!q) return true;
        return (
          v.vendor_name.toLowerCase().includes(q) ||
          v.vendor_code.toLowerCase().includes(q) ||
          v.phone.includes(q) ||
          v.city.toLowerCase().includes(q)
        );
      }),
    [vendors, q]
  );

  const salesRegisterRows = useMemo(() => {
    const dbSales = daybook
      .filter((d) => {
        const t = (d.invoice_type || '').toLowerCase();
        return (t.includes('sales') && !t.includes('return')) || t === 'estimate';
      })
      .map((d) => ({
        id: d.id,
        date: d.date,
        invoiceNo: d.invoice_no,
        mode: d.invoice_type,
        party: d.details,
        grossAmt: d.total_amt,
        urdAmt: d.urd_amt,
        netAmt: d.net_amt,
        received: roundTo((d.cash_received || 0) + (d.bank_received || 0), 2),
      }));
    const explicitNos = new Set(dbSales.map((s) => s.invoiceNo));
    const extras = salesInvoices
      .filter((inv) => !explicitNos.has(inv.invoice_no))
      .map((inv) => ({
        id: inv.id,
        date: inv.invoice_date,
        invoiceNo: inv.invoice_no,
        mode: inv.bill_mode,
        party: `${inv.customer_name} (${inv.items.length} pcs)`,
        grossAmt: inv.total_bill,
        urdAmt: inv.urd_amount,
        netAmt: inv.total_bill,
        received: roundTo((inv.cash_received || 0) + (inv.bank_received || 0), 2),
      }));
    return [...extras, ...dbSales].filter(
      (r) =>
        inDateRange(r.date) &&
        (!q || r.invoiceNo.toLowerCase().includes(q) || r.party.toLowerCase().includes(q))
    );
  }, [daybook, salesInvoices, showAllDates, fromDate, toDate, q]);

  const cashBookRows = useMemo(
    () =>
      daybook.filter(
        (d) =>
          inDateRange(d.date) &&
          ((d.cash_received || 0) > 0 || (d.cash_payment || 0) > 0) &&
          (!q || d.invoice_no.toLowerCase().includes(q) || d.details.toLowerCase().includes(q))
      ),
    [daybook, showAllDates, fromDate, toDate, q]
  );

  const filteredPurchases = useMemo(
    () =>
      purchases.filter(
        (p) =>
          inDateRange(p.header.invoice_date) &&
          (!q ||
            p.header.invoice_no.toLowerCase().includes(q) ||
            p.header.supplier_name.toLowerCase().includes(q))
      ),
    [purchases, showAllDates, fromDate, toDate, q]
  );

  const filteredSalesReturns = useMemo(
    () =>
      returns.filter(
        (r) =>
          r.return_type === 'Sales Return' &&
          inDateRange(r.date) &&
          (!q ||
            r.return_no.toLowerCase().includes(q) ||
            r.party_name.toLowerCase().includes(q) ||
            r.item_name.toLowerCase().includes(q))
      ),
    [returns, showAllDates, fromDate, toDate, q]
  );

  const filteredPurchaseReturns = useMemo(
    () =>
      returns.filter(
        (r) =>
          r.return_type === 'Purchase Return' &&
          inDateRange(r.date) &&
          (!q ||
            r.return_no.toLowerCase().includes(q) ||
            r.party_name.toLowerCase().includes(q) ||
            r.item_name.toLowerCase().includes(q))
      ),
    [returns, showAllDates, fromDate, toDate, q]
  );

  const creditLimitRows = useMemo(() => {
    const custRows = debtors.map((d) => {
      const cust = customers.find((c) => c.customer_code === d.code || c.customer_name === d.customer_name);
      const limit = 250000;
      const pct = Math.min(100, Math.round(((d.balance || 0) / limit) * 100));
      return {
        code: d.code,
        name: d.customer_name,
        partyType: 'Customer (Dr)',
        phone: d.phone || cust?.phone || '—',
        limit,
        utilized: d.balance || 0,
        utilizationPct: pct,
        locked: (d.balance || 0) >= limit * 0.75,
      };
    });
    const venRows = vendors.map((v) => {
      const limit = v.credit_limit || 5000000;
      const utilized = v.opening_balance_cash || 0;
      const pct = limit > 0 ? Math.min(100, Math.round((utilized / limit) * 100)) : 0;
      return {
        code: v.vendor_code,
        name: v.vendor_name,
        partyType: 'Vendor (Cr)',
        phone: v.phone,
        limit,
        utilized,
        utilizationPct: pct,
        locked: utilized >= limit * 0.85,
      };
    });
    return [...custRows, ...venRows].filter(
      (r) => !q || r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q)
    );
  }, [debtors, customers, vendors, q]);

  const journalRows = useMemo(() => {
    const dr = debitEntries.map((e, i) => ({
      id: `j-dr-${i}`,
      date: e.date,
      ref: e.r_no,
      particulars: e.particulars,
      debit: e.rs,
      credit: 0,
    }));
    const cr = creditEntries.map((e, i) => ({
      id: `j-cr-${i}`,
      date: e.date,
      ref: e.v_no,
      particulars: e.particulars,
      debit: 0,
      credit: e.rs,
    }));
    return [...dr, ...cr]
      .filter((r) => inDateRange(r.date) && (!q || r.particulars.toLowerCase().includes(q) || r.ref.toLowerCase().includes(q)))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [debitEntries, creditEntries, showAllDates, fromDate, toDate, q]);

  const totalBalance = filteredDebtors.reduce((s, d) => s + (d.balance || 0), 0);
  const totalBilledAmt = filteredDebtors.reduce((s, d) => s + (d.tot_amt_inc_opening || d.balance || 0), 0);
  const totalPaidAmt = filteredDebtors.reduce((s, d) => s + (d.received_amt || 0), 0);
  const totalPendingWt = filteredDebtors.reduce((s, d) => s + (d.pending_wt || 0), 0);

  const bookTypes: BookType[] = [
    'Sales Book',
    'Cash Book',
    'Sales Return Book',
    'Sundry Debtor',
    'Purchase',
    'Sundry Creditor',
    'Purchase Return Book',
    'Credit Limit Locking',
    'Journal',
  ];

  const handleOpenReturnModal = (defaultType?: 'Sales Return' | 'Purchase Return') => {
    const rType = defaultType || (bookType === 'Purchase Return Book' ? 'Purchase Return' : 'Sales Return');
    setRetForm({
      return_type: rType,
      party_name:
        rType === 'Sales Return'
          ? debtors[0]?.customer_name || customers[0]?.customer_name || ''
          : vendors[0]?.vendor_name || '',
      original_invoice_no: rType === 'Sales Return' ? 'INV-2026-441' : purchases[0]?.header.invoice_no || '',
      item_name: rType === 'Sales Return' ? '22K 916 Gold Chain' : '22K 916 CNC Bangles Lot',
      category: 'Gold',
      qty: 1,
      gross_wt: 10.0,
      net_wt: 9.8,
      purity: 91.6,
      taxable_amount: 105000,
      refund_mode: 'Ledger Adjustment',
      reason: rType === 'Sales Return' ? 'Customer size / design exchange' : 'Damaged / purity mismatch return',
    });
    setShowReturnModal(true);
  };

  const handleSubmitReturn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!retForm.party_name.trim() || !retForm.item_name.trim() || retForm.taxable_amount <= 0) return;
    const gstAmt = roundTo(retForm.taxable_amount * 0.03, 2);
    const totalAmount = roundTo(retForm.taxable_amount + gstAmt, 2);
    const prefix = retForm.return_type === 'Sales Return' ? 'SRET' : 'PRET';
    const record: ReturnRecord = {
      id: `ret-${Date.now()}`,
      return_no: `${prefix}-${Date.now().toString().slice(-4)}`,
      return_type: retForm.return_type,
      date: new Date().toISOString().split('T')[0],
      party_name: retForm.party_name.trim(),
      original_invoice_no: retForm.original_invoice_no.trim() || undefined,
      item_name: retForm.item_name.trim(),
      category: retForm.category,
      qty: Math.max(1, Number(retForm.qty) || 1),
      gross_wt: Number(retForm.gross_wt) || Number(retForm.net_wt) || 0,
      net_wt: Number(retForm.net_wt) || 0,
      purity: Number(retForm.purity) || 91.6,
      taxable_amount: roundTo(Number(retForm.taxable_amount), 2),
      gst_amt: gstAmt,
      total_amount: totalAmount,
      refund_mode: retForm.refund_mode,
      reason: retForm.reason.trim() || undefined,
      created_at: new Date().toISOString(),
    };
    onSaveReturn?.(record);
    setShowReturnModal(false);
    setBookType(retForm.return_type === 'Sales Return' ? 'Sales Return Book' : 'Purchase Return Book');
    setReturnFeedback(
      `${retForm.return_type} ${record.return_no} recorded (${formatCurrency(record.total_amount)}) — Stock, DayBook, GST & Subledgers updated.`
    );
    setTimeout(() => setReturnFeedback(null), 4000);
  };

  const handleSendWhatsAppReminder = (debtor: SundryDebtorRow) => {
    const cleanPhone = debtor.phone.replace(/\D/g, '');
    const fullPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const msg = `*${displayCompany.toUpperCase()} - ACCOUNT BALANCE STATEMENT*\n\nDear *${debtor.customer_name}*,\n\nFriendly reminder regarding your ledger account (${debtor.code}):\nOutstanding Balance: ${formatCurrency(debtor.balance)}\nPending Fine Gold: ${formatWeight(debtor.pending_wt)}\n\nKindly clear the dues at your earliest convenience via NEFT/UPI or showroom visit.\n\n_Thank you for your valued patronage._`;
    const url = `https://wa.me/${fullPhone}?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
  };

  const handleExportCSV = () => {
    let headers: string[] = [];
    let rows: (string | number)[][] = [];
    if (bookType === 'Sundry Debtor') {
      headers = ['Customer Name', 'Account Code', 'Balance (Rs)', 'Pending Gold (gm)', 'Phone'];
      rows = filteredDebtors.map((d) => [`"${d.customer_name}"`, d.code, d.balance, d.pending_wt, `"${d.phone}"`]);
    } else if (bookType === 'Sundry Creditor') {
      headers = ['Vendor Code', 'Vendor Name', 'City', 'Cash Payable (Rs)', 'Gold Fine (g)', 'Phone'];
      rows = filteredVendors.map((v) => [v.vendor_code, `"${v.vendor_name}"`, v.city, v.opening_balance_cash, v.opening_balance_gold_fine_gm || 0, v.phone]);
    } else if (bookType === 'Purchase') {
      headers = ['Invoice No', 'Date', 'Supplier', 'Net Wt', 'Bill Amount', 'Paid', 'Net Balance'];
      rows = filteredPurchases.map((p) => [p.header.invoice_no, p.header.invoice_date, `"${p.header.supplier_name}"`, p.items.reduce((s, i) => s + i.net_wt, 0), p.payment.bill_amount, p.payment.paid_amount, p.payment.net_balance]);
    } else if (bookType === 'Sales Book') {
      headers = ['Invoice No', 'Date', 'Mode', 'Party / Details', 'URD Amt', 'Net Billed', 'Received'];
      rows = salesRegisterRows.map((s) => [s.invoiceNo, s.date, s.mode, `"${s.party}"`, s.urdAmt, s.netAmt, s.received]);
    } else if (bookType === 'Cash Book') {
      headers = ['Date', 'Voucher No', 'Type', 'Cash Received', 'Cash Payment', 'Details'];
      rows = cashBookRows.map((c) => [c.date, c.invoice_no, c.invoice_type, c.cash_received, c.cash_payment, `"${c.details}"`]);
    } else if (bookType === 'Sales Return Book' || bookType === 'Purchase Return Book') {
      const list = bookType === 'Sales Return Book' ? filteredSalesReturns : filteredPurchaseReturns;
      headers = ['Return No', 'Date', 'Party', 'Item', 'Net Wt', 'Taxable', 'GST', 'Total Amount', 'Refund Mode'];
      rows = list.map((r) => [r.return_no, r.date, `"${r.party_name}"`, `"${r.item_name}"`, r.net_wt, r.taxable_amount, r.gst_amt, r.total_amount, r.refund_mode]);
    } else if (bookType === 'Credit Limit Locking') {
      headers = ['Code', 'Party Name', 'Type', 'Credit Limit', 'Utilized', 'Utilization %', 'Status'];
      rows = creditLimitRows.map((r) => [r.code, `"${r.name}"`, r.partyType, r.limit, r.utilized, r.utilizationPct, r.locked ? 'LOCK WATCH' : 'OK']);
    } else {
      headers = ['Date', 'Ref No', 'Particulars', 'Debit (Rs)', 'Credit (Rs)'];
      rows = journalRows.map((j) => [j.date, j.ref, `"${j.particulars}"`, j.debit, j.credit]);
    }

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${bookType.replace(/\s+/g, '_')}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* Top Toolbar */}
      <div
        className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 shadow-xs ${
          isDark ? 'bg-[#121a2d] border-white/10 text-slate-100' : 'bg-white border-slate-300 text-slate-800'
        }`}
      >
        <div className="flex items-center space-x-3.5">
          <div className="p-2.5 rounded-2xl bg-blue-600 text-white shadow-xs">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-bold tracking-normal">
                Book Display Register &amp; Returns ({bookType})
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-blue-500/15 text-blue-600 border border-blue-400/30">
                9 Ledger Books
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#97144d]/15 text-[#97144d] border border-[#97144d]/30">
                {branchLabel}
              </span>
            </div>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              Live financial registers across Sales, Purchases, Cash, Debtors, Creditors, Sales/Purchase Returns &amp; Credit Limit Locking.
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 flex-wrap">
          {onSaveReturn && (
            <button
              type="button"
              onClick={() => handleOpenReturnModal()}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#97144d] hover:bg-[#800f40] text-white text-xs font-bold shadow-xs cursor-pointer transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>+ Record Return</span>
            </button>
          )}

          <button
            onClick={() => setShowColumnSettings(true)}
            className={`flex items-center space-x-1 px-2.5 py-1.5 rounded-xl text-xs font-mono font-semibold border transition-all cursor-pointer ${
              isDark ? 'bg-[#081020] border-white/20 text-white font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
            }`}
          >
            <Sliders className="w-3.5 h-3.5 text-blue-500" />
            <span>GS</span>
          </button>

          <button
            onClick={handleExportCSV}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
              isDark ? 'bg-[#081020] border-white/20 text-white font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
            }`}
          >
            <Download className="w-3.5 h-3.5 text-blue-500" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={() => window.print()}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
              isDark ? 'bg-[#081020] border-white/20 text-white font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
            }`}
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>

          <button
            onClick={() => setShowHelp(true)}
            className="p-2 rounded-xl bg-amber-500/10 text-amber-700 text-xs font-semibold border border-amber-400/40 hover:bg-amber-500/20 cursor-pointer"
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

      {returnFeedback && (
        <div className="px-4 py-2.5 rounded-xl border bg-emerald-500/15 border-emerald-500/30 text-emerald-500 text-xs font-bold flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{returnFeedback}</span>
        </div>
      )}

      {/* Book Type Selectors & Date Range Strip */}
      <div
        className={`p-4 rounded-2xl border space-y-3 shadow-xs ${
          isDark ? 'bg-[#121a2d] border-white/10 text-slate-100' : 'bg-white border-slate-300 text-slate-800'
        }`}
      >
        <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 scrollbar-none">
          {bookTypes.map((type) => (
            <button
              key={type}
              onClick={() => setBookType(type)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                bookType === type
                  ? isDark
                    ? 'bg-amber-400 text-slate-950 font-bold shadow-xs'
                    : 'bg-blue-700 text-white font-bold shadow-xs'
                  : isDark
                    ? 'bg-white/5 text-slate-300 hover:bg-white/10'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {type}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-black/10 text-xs items-end">
          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">Date Scope</label>
            <button
              type="button"
              onClick={() => setShowAllDates((v) => !v)}
              className={`w-full px-3 py-1.5 rounded-xl border font-bold cursor-pointer transition ${
                showAllDates
                  ? 'bg-[#97144d] text-white border-[#97144d]'
                  : isDark
                    ? 'bg-[#081020] border-white/20 text-slate-200'
                    : 'bg-slate-100 border-slate-300 text-slate-800'
              }`}
            >
              {showAllDates ? 'Showing All Dates' : 'Filtered by Date Range'}
            </button>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">From Date</label>
            <input
              type="date"
              disabled={showAllDates}
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className={`w-full px-2.5 py-1.5 rounded-xl border font-mono disabled:opacity-50 ${
                isDark ? 'bg-[#081020] border-white/20 text-white font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
              }`}
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">To Date</label>
            <input
              type="date"
              disabled={showAllDates}
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className={`w-full px-2.5 py-1.5 rounded-xl border font-mono disabled:opacity-50 ${
                isDark ? 'bg-[#081020] border-white/20 text-white font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
              }`}
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">Search {bookType}</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search party, bill #, code or item..."
                className={`w-full pl-8 pr-3 py-1.5 rounded-xl border text-xs ${
                  isDark ? 'bg-[#081020] border-white/20 text-white font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                }`}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main Dynamic Book Table */}
      <div
        className={`rounded-2xl border overflow-hidden shadow-xs ${
          isDark ? 'bg-[#121a2d] border-white/10 text-slate-100' : 'bg-white border-slate-300 text-slate-800'
        }`}
      >
        <div className="overflow-x-auto">
          {bookType === 'Sundry Debtor' && branchFilterIds && branchFilterIds.length > 0 && (
            <div className={`px-4 py-2 border-b flex items-center justify-between text-xs ${isDark ? 'bg-blue-950/30 border-white/10 text-blue-200' : 'bg-blue-50 border-blue-200 text-blue-900'}`}>
              <span className="font-semibold">
                Showing customer pending payments filtered to: <strong>{branchFilterLabel || branchFilterIds.join(', ')}</strong> ({filteredDebtors.length} customer{filteredDebtors.length === 1 ? '' : 's'})
              </span>
              {onClearBranchFilter && (
                <button
                  type="button"
                  onClick={onClearBranchFilter}
                  className="px-2.5 py-1 rounded-lg bg-white text-blue-800 border border-blue-300 text-[11px] font-bold hover:bg-blue-100 cursor-pointer"
                >
                  Show All Branches
                </button>
              )}
            </div>
          )}
          {bookType === 'Sundry Debtor' && (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className={`border-b font-mono font-bold uppercase tracking-wider text-[10.5px] ${isDark ? 'bg-[#070b14]/90 text-slate-300 border-white/10' : 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                  <th className="p-3.5 pl-4 w-12 text-center">#</th>
                  <th className="p-3.5 min-w-[180px]">Customer Name</th>
                  <th className="p-3.5">Mobile Number</th>
                  <th className="p-3.5 text-right font-bold">Total Amount (₹)</th>
                  <th className="p-3.5 text-right font-bold text-emerald-700">Amount Paid (₹)</th>
                  <th className="p-3.5 text-right font-bold text-rose-700">Pending Amount (₹)</th>
                  <th className="p-3.5 text-right font-bold">Pending WT (gm)</th>
                  <th className="p-3.5 text-center">Due Date</th>
                  <th className="p-3.5 text-right pr-4">WhatsApp Reminder</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-white/10' : 'divide-slate-200'} font-mono text-[11px]`}>
                {filteredDebtors.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-10 text-center text-slate-500 font-sans">
                      No pending customer payments matching criteria.
                    </td>
                  </tr>
                ) : (
                  filteredDebtors.map((row, idx) => (
                    <tr key={row.code || idx} className={isDark ? 'hover:bg-white/5' : 'hover:bg-blue-50/70'}>
                      <td className="p-3.5 pl-4 text-center text-slate-400">{idx + 1}</td>
                      <td className="p-3.5 font-sans font-bold">
                        <div>{row.customer_name}</div>
                        <div className="text-[10px] font-mono text-slate-400 font-normal">{row.code}</div>
                      </td>
                      <td className="p-3.5 font-sans">{row.phone || '—'}</td>
                      <td className="p-3.5 text-right font-medium">{formatCurrency(row.tot_amt_inc_opening || row.balance || 0)}</td>
                      <td className="p-3.5 text-right font-medium text-emerald-600">{formatCurrency(row.received_amt || 0)}</td>
                      <td className="p-3.5 text-right font-bold text-rose-600">{formatCurrency(row.balance)}</td>
                      <td className="p-3.5 text-right font-bold text-amber-600">{formatWeight(row.pending_wt)}</td>
                      <td className="p-3.5 text-center font-mono text-[11px]">{row.derivedDueDate || '—'}</td>
                      <td className="p-3.5 text-right pr-4">
                        <div className="inline-flex items-center gap-1.5">
                          {onRecordDebtorReceipt && (row.balance || 0) > 0 && (
                            <button
                              type="button"
                              onClick={() => handleOpenSettleDebtor(row)}
                              className="px-2.5 py-1.5 rounded-xl bg-[#97144d] hover:bg-[#800f40] text-white font-semibold text-xs shadow-xs inline-flex items-center space-x-1 cursor-pointer"
                            >
                              <span>+ Receive</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleSendWhatsAppReminder(row)}
                            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-semibold text-xs shadow-xs inline-flex items-center space-x-1.5 cursor-pointer"
                          >
                            <Send className="w-3 h-3" />
                            <span>WhatsApp</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className={`border-t font-mono font-bold text-xs ${isDark ? 'bg-[#070b14]/95 text-white border-white/20' : 'bg-slate-100 text-slate-950 border-slate-300'}`}>
                  <td colSpan={3} className="p-3.5 pl-4 uppercase font-sans tracking-wider">
                    Total Pending Receivable ({filteredDebtors.length} Customers)
                  </td>
                  <td className="p-3.5 text-right">{formatCurrency(totalBilledAmt)}</td>
                  <td className="p-3.5 text-right text-emerald-600">{formatCurrency(totalPaidAmt)}</td>
                  <td className="p-3.5 text-right text-rose-600">{formatCurrency(totalBalance)}</td>
                  <td className="p-3.5 text-right text-amber-600">{formatWeight(totalPendingWt)}</td>
                  <td colSpan={2} className="p-3.5 text-right pr-4 text-slate-400 font-sans">Customer Payment Status</td>
                </tr>
              </tfoot>
            </table>
          )}

          {bookType === 'Sundry Creditor' && (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className={`border-b font-mono font-bold uppercase tracking-wider text-[10.5px] ${isDark ? 'bg-[#070b14]/90 text-slate-300 border-white/10' : 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                  <th className="p-3.5 pl-4">Vendor Code</th>
                  <th className="p-3.5">Supplier Name</th>
                  <th className="p-3.5">City & GSTIN</th>
                  <th className="p-3.5 text-right">Cash Payable (₹)</th>
                  <th className="p-3.5 text-right">Fine Gold Due</th>
                  <th className="p-3.5 text-right">Fine Silver Due</th>
                  <th className="p-3.5">Phone</th>
                  <th className="p-3.5 text-right pr-4">Action</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-white/10' : 'divide-slate-200'} font-mono text-[11px]`}>
                {filteredVendors.map((v) => (
                  <tr key={v.id} className={isDark ? 'hover:bg-white/5' : 'hover:bg-blue-50/70'}>
                    <td className="p-3.5 pl-4 font-bold text-blue-600">{v.vendor_code}</td>
                    <td className="p-3.5 font-sans font-bold">{v.vendor_name}</td>
                    <td className="p-3.5 font-sans">{v.city} • {v.gstin || '—'}</td>
                    <td className="p-3.5 text-right font-bold text-rose-500">
                      {formatCurrency(v.opening_balance_cash)} {v.balance_type}
                    </td>
                    <td className="p-3.5 text-right font-semibold text-amber-500">{formatWeight(v.opening_balance_gold_fine_gm || 0)}</td>
                    <td className="p-3.5 text-right font-semibold text-slate-500">{formatWeight(v.opening_balance_silver_fine_gm || 0)}</td>
                    <td className="p-3.5">{v.phone}</td>
                    <td className="p-3.5 text-right pr-4 font-sans">
                      {onRecordVendorPayment &&
                        ((v.opening_balance_cash || 0) > 0 ||
                          (v.opening_balance_gold_fine_gm || 0) > 0 ||
                          (v.opening_balance_silver_fine_gm || 0) > 0) && (
                          <button
                            type="button"
                            onClick={() => handleOpenSettleVendor(v)}
                            className="px-2.5 py-1 rounded-xl bg-[#97144d] hover:bg-[#800f40] text-white font-bold text-xs cursor-pointer"
                          >
                            + Pay Vendor
                          </button>
                        )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {bookType === 'Purchase' && (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className={`border-b font-mono font-bold uppercase tracking-wider text-[10.5px] ${isDark ? 'bg-[#070b14]/90 text-slate-300 border-white/10' : 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                  <th className="p-3.5 pl-4">Bill Date</th>
                  <th className="p-3.5">Purchase Invoice #</th>
                  <th className="p-3.5">Supplier Name</th>
                  <th className="p-3.5 text-right">Lots / Net Wt</th>
                  <th className="p-3.5 text-right">Bill Amount (₹)</th>
                  <th className="p-3.5 text-right">Paid (₹)</th>
                  <th className="p-3.5 text-right pr-4">Balance Due (₹)</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-white/10' : 'divide-slate-200'} font-mono text-[11px]`}>
                {filteredPurchases.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-10 text-center text-slate-500 font-sans">
                      No purchase bills found for selected criteria.
                    </td>
                  </tr>
                ) : (
                  filteredPurchases.map((p) => (
                    <tr key={p.id} className={isDark ? 'hover:bg-white/5' : 'hover:bg-blue-50/70'}>
                      <td className="p-3.5 pl-4">{p.header.invoice_date}</td>
                      <td className="p-3.5 font-bold text-[#97144d]">{p.header.invoice_no}</td>
                      <td className="p-3.5 font-sans font-bold">{p.header.supplier_name}</td>
                      <td className="p-3.5 text-right">
                        {p.items.length} lots • {formatWeight(p.items.reduce((s, i) => s + (i.net_wt || 0), 0))}
                      </td>
                      <td className="p-3.5 text-right font-bold">{formatCurrency(p.payment.bill_amount)}</td>
                      <td className="p-3.5 text-right text-emerald-600">{formatCurrency(p.payment.paid_amount)}</td>
                      <td className="p-3.5 text-right pr-4 font-bold text-rose-500">{formatCurrency(p.payment.net_balance)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {bookType === 'Sales Book' && (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className={`border-b font-mono font-bold uppercase tracking-wider text-[10.5px] ${isDark ? 'bg-[#070b14]/90 text-slate-300 border-white/10' : 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                  <th className="p-3.5 pl-4">Date</th>
                  <th className="p-3.5">Invoice #</th>
                  <th className="p-3.5">Mode</th>
                  <th className="p-3.5">Customer & Items</th>
                  <th className="p-3.5 text-right">URD Offset</th>
                  <th className="p-3.5 text-right">Net Billed</th>
                  <th className="p-3.5 text-right pr-4">Cash+Bank Rec</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-white/10' : 'divide-slate-200'} font-mono text-[11px]`}>
                {salesRegisterRows.map((s) => (
                  <tr key={s.id} className={isDark ? 'hover:bg-white/5' : 'hover:bg-blue-50/70'}>
                    <td className="p-3.5 pl-4">{s.date}</td>
                    <td className="p-3.5 font-bold text-blue-600">{s.invoiceNo}</td>
                    <td className="p-3.5 font-sans">{s.mode}</td>
                    <td className="p-3.5 font-sans font-semibold">{s.party}</td>
                    <td className="p-3.5 text-right text-amber-600">{formatCurrency(s.urdAmt)}</td>
                    <td className="p-3.5 text-right font-bold">{formatCurrency(s.netAmt)}</td>
                    <td className="p-3.5 text-right pr-4 text-emerald-600 font-bold">{formatCurrency(s.received)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {bookType === 'Cash Book' && (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className={`border-b font-mono font-bold uppercase tracking-wider text-[10.5px] ${isDark ? 'bg-[#070b14]/90 text-slate-300 border-white/10' : 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                  <th className="p-3.5 pl-4">Date</th>
                  <th className="p-3.5">Voucher #</th>
                  <th className="p-3.5">Type</th>
                  <th className="p-3.5">Particulars</th>
                  <th className="p-3.5 text-right text-emerald-600">Cash In</th>
                  <th className="p-3.5 text-right pr-4 text-rose-500">Cash Out</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-white/10' : 'divide-slate-200'} font-mono text-[11px]`}>
                {cashBookRows.map((c) => (
                  <tr key={c.id} className={isDark ? 'hover:bg-white/5' : 'hover:bg-blue-50/70'}>
                    <td className="p-3.5 pl-4">{c.date}</td>
                    <td className="p-3.5 font-bold">{c.invoice_no}</td>
                    <td className="p-3.5 font-sans">{c.invoice_type}</td>
                    <td className="p-3.5 font-sans">{c.details}</td>
                    <td className="p-3.5 text-right font-bold text-emerald-600">
                      {c.cash_received > 0 ? formatCurrency(c.cash_received) : '—'}
                    </td>
                    <td className="p-3.5 text-right pr-4 font-bold text-rose-500">
                      {c.cash_payment > 0 ? formatCurrency(c.cash_payment) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {(bookType === 'Sales Return Book' || bookType === 'Purchase Return Book') && (() => {
            const isSalesRet = bookType === 'Sales Return Book';
            const rows = isSalesRet ? filteredSalesReturns : filteredPurchaseReturns;
            return (
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className={`border-b font-mono font-bold uppercase tracking-wider text-[10.5px] ${isDark ? 'bg-[#070b14]/90 text-slate-300 border-white/10' : 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                    <th className="p-3.5 pl-4">Return #</th>
                    <th className="p-3.5">Date</th>
                    <th className="p-3.5">Party &amp; Orig Ref</th>
                    <th className="p-3.5">Item &amp; Net Wt</th>
                    <th className="p-3.5 text-right">Taxable</th>
                    <th className="p-3.5 text-right">GST Reversed</th>
                    <th className="p-3.5 text-right pr-4">Total Refund / Adj</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDark ? 'divide-white/10' : 'divide-slate-200'} font-mono text-[11px]`}>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-10 text-center font-sans space-y-2">
                        <div className="text-slate-500">No {bookType} entries recorded yet.</div>
                        {onSaveReturn && (
                          <button
                            type="button"
                            onClick={() => handleOpenReturnModal(isSalesRet ? 'Sales Return' : 'Purchase Return')}
                            className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-[#97144d] text-white font-bold text-xs cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Record First {isSalesRet ? 'Sales Return' : 'Purchase Return'}</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ) : (
                    rows.map((r) => (
                      <tr key={r.id} className={isDark ? 'hover:bg-white/5' : 'hover:bg-blue-50/70'}>
                        <td className="p-3.5 pl-4 font-bold text-[#97144d]">{r.return_no}</td>
                        <td className="p-3.5">{r.date}</td>
                        <td className="p-3.5 font-sans">
                          <div className="font-bold">{r.party_name}</div>
                          <div className="text-[10px] opacity-70">{r.original_invoice_no || 'Manual'} • {r.refund_mode}</div>
                        </td>
                        <td className="p-3.5 font-sans">
                          {r.item_name} ({r.qty} pc • {formatWeight(r.net_wt)})
                        </td>
                        <td className="p-3.5 text-right">{formatCurrency(r.taxable_amount)}</td>
                        <td className="p-3.5 text-right text-amber-600">{formatCurrency(r.gst_amt)}</td>
                        <td className="p-3.5 text-right pr-4 font-bold text-emerald-600">{formatCurrency(r.total_amount)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            );
          })()}

          {bookType === 'Credit Limit Locking' && (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className={`border-b font-mono font-bold uppercase tracking-wider text-[10.5px] ${isDark ? 'bg-[#070b14]/90 text-slate-300 border-white/10' : 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                  <th className="p-3.5 pl-4">Code &amp; Type</th>
                  <th className="p-3.5">Party Name</th>
                  <th className="p-3.5 text-right">Sanctioned Limit</th>
                  <th className="p-3.5 text-right">Utilized Bal</th>
                  <th className="p-3.5 text-center">Utilization</th>
                  <th className="p-3.5 text-right pr-4">Lock Policy Status</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-white/10' : 'divide-slate-200'} font-mono text-[11px]`}>
                {creditLimitRows.map((r) => (
                  <tr key={`${r.partyType}-${r.code}`}>
                    <td className="p-3.5 pl-4">
                      <span className="font-bold text-blue-600">{r.code}</span>
                      <span className="block text-[10px] opacity-70 font-sans">{r.partyType}</span>
                    </td>
                    <td className="p-3.5 font-sans font-bold">{r.name}</td>
                    <td className="p-3.5 text-right">{formatCurrency(r.limit)}</td>
                    <td className="p-3.5 text-right font-bold">{formatCurrency(r.utilized)}</td>
                    <td className="p-3.5 text-center">{r.utilizationPct}%</td>
                    <td className="p-3.5 text-right pr-4">
                      <span
                        className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          r.locked
                            ? 'bg-rose-500/15 text-rose-500'
                            : 'bg-emerald-500/15 text-emerald-500'
                        }`}
                      >
                        {r.locked && <ShieldAlert className="w-3 h-3" />}
                        <span>{r.locked ? 'APPROVAL REQUIRED' : 'ACTIVE CREDIT OK'}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {bookType === 'Journal' && (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className={`border-b font-mono font-bold uppercase tracking-wider text-[10.5px] ${isDark ? 'bg-[#070b14]/90 text-slate-300 border-white/10' : 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                  <th className="p-3.5 pl-4">Date</th>
                  <th className="p-3.5">Voucher #</th>
                  <th className="p-3.5 font-sans">Journal Particulars</th>
                  <th className="p-3.5 text-right text-rose-500">Debit (Dr ₹)</th>
                  <th className="p-3.5 text-right pr-4 text-emerald-600">Credit (Cr ₹)</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-white/10' : 'divide-slate-200'} font-mono text-[11px]`}>
                {journalRows.map((j) => (
                  <tr key={j.id} className={isDark ? 'hover:bg-white/5' : 'hover:bg-blue-50/70'}>
                    <td className="p-3.5 pl-4">{j.date}</td>
                    <td className="p-3.5 font-bold">{j.ref}</td>
                    <td className="p-3.5 font-sans font-semibold">{j.particulars}</td>
                    <td className="p-3.5 text-right font-bold text-rose-500">
                      {j.debit > 0 ? formatCurrency(j.debit) : '—'}
                    </td>
                    <td className="p-3.5 text-right pr-4 font-bold text-emerald-600">
                      {j.credit > 0 ? formatCurrency(j.credit) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Record Sales / Purchase Return Modal */}
      {showReturnModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[95] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setShowReturnModal(false);
            }}
          >
            <div
              className={`w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden ${
                isDark ? 'bg-[#0b1324] border-white/15 text-white' : 'bg-white border-slate-300 text-slate-900'
              }`}
            >
              <div className="px-5 py-3.5 bg-gradient-to-r from-[#97144d] to-[#6a0a34] text-white flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <RotateCcw className="w-4 h-4 text-amber-300" />
                  <h3 className="font-bold text-sm">Record Credit / Debit Note (Return)</h3>
                </div>
                <button type="button" onClick={() => setShowReturnModal(false)} className="cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSubmitReturn} className="p-4 space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold mb-1">Return Type *</label>
                    <select
                      value={retForm.return_type}
                      onChange={(e) =>
                        setRetForm({
                          ...retForm,
                          return_type: e.target.value as 'Sales Return' | 'Purchase Return',
                        })
                      }
                      className={`w-full px-2.5 py-1.5 rounded-lg border ${
                        isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                      }`}
                    >
                      <option value="Sales Return">Sales Return (Credit Note)</option>
                      <option value="Purchase Return">Purchase Return (Debit Note)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Refund / Adjustment Mode *</label>
                    <select
                      value={retForm.refund_mode}
                      onChange={(e) =>
                        setRetForm({
                          ...retForm,
                          refund_mode: e.target.value as 'Cash' | 'Bank' | 'Ledger Adjustment',
                        })
                      }
                      className={`w-full px-2.5 py-1.5 rounded-lg border ${
                        isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                      }`}
                    >
                      <option value="Ledger Adjustment">Ledger Adjustment</option>
                      <option value="Cash">Cash</option>
                      <option value="Bank">Bank / UPI</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold mb-1">Party Name *</label>
                    <input
                      type="text"
                      required
                      value={retForm.party_name}
                      onChange={(e) => setRetForm({ ...retForm, party_name: e.target.value })}
                      className={`w-full px-2.5 py-1.5 rounded-lg border ${
                        isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Original Invoice Ref</label>
                    <input
                      type="text"
                      value={retForm.original_invoice_no}
                      onChange={(e) => setRetForm({ ...retForm, original_invoice_no: e.target.value })}
                      className={`w-full px-2.5 py-1.5 rounded-lg border font-mono ${
                        isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                      }`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold mb-1">Returned Jewellery / Bullion Item *</label>
                  <input
                    type="text"
                    required
                    value={retForm.item_name}
                    onChange={(e) => setRetForm({ ...retForm, item_name: e.target.value })}
                    className={`w-full px-2.5 py-1.5 rounded-lg border ${
                      isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                    }`}
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block font-bold mb-1">Qty *</label>
                    <input
                      type="number"
                      min={1}
                      value={retForm.qty}
                      onChange={(e) => {
                        const prevQty = Math.max(1, retForm.qty || 1);
                        const nextQty = Math.max(1, parseInt(e.target.value, 10) || 1);
                        const ratio = nextQty / prevQty;
                        setRetForm({
                          ...retForm,
                          qty: nextQty,
                          net_wt: roundTo((Number(retForm.net_wt) || 0) * ratio, 3),
                          gross_wt: roundTo((Number(retForm.gross_wt) || 0) * ratio, 3),
                          taxable_amount: roundTo((Number(retForm.taxable_amount) || 0) * ratio, 2),
                        });
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-lg border font-mono ${
                        isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Net Wt (g) *</label>
                    <input
                      type="number"
                      step="0.001"
                      min="0.001"
                      value={retForm.net_wt}
                      onChange={(e) =>
                        setRetForm({
                          ...retForm,
                          net_wt: Number(e.target.value) || 0,
                          gross_wt: Number(e.target.value) || 0,
                        })
                      }
                      className={`w-full px-2.5 py-1.5 rounded-lg border font-mono ${
                        isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Taxable Value (₹) *</label>
                    <input
                      type="number"
                      min={1}
                      value={retForm.taxable_amount}
                      onChange={(e) =>
                        setRetForm({ ...retForm, taxable_amount: Number(e.target.value) || 0 })
                      }
                      className={`w-full px-2.5 py-1.5 rounded-lg border font-mono ${
                        isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                      }`}
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-black/10 flex items-center justify-between">
                  <span className="font-mono text-[11px]">
                    3% GST Reversal: <strong>{formatCurrency(retForm.taxable_amount * 0.03)}</strong> • Total:{' '}
                    <strong className="text-[#97144d]">{formatCurrency(retForm.taxable_amount * 1.03)}</strong>
                  </span>
                  <div className="flex space-x-2">
                    <button
                      type="button"
                      onClick={() => setShowReturnModal(false)}
                      className="px-3 py-1.5 rounded-xl border font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-xl bg-[#97144d] hover:bg-[#800f40] text-white font-bold cursor-pointer"
                    >
                      Save Return Voucher
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Debtor Receipt / Vendor Payment Modal */}
      {settleModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[95] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setSettleModal(null);
            }}
          >
            <div
              className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden ${
                isDark ? 'bg-[#0b1324] border-white/15 text-white' : 'bg-white border-slate-300 text-slate-900'
              }`}
            >
              <div className="px-5 py-3.5 bg-gradient-to-r from-[#97144d] to-[#6a0a34] text-white flex items-center justify-between">
                <h3 className="font-bold text-sm">
                  {settleModal.kind === 'debtor'
                    ? `Receive Payment • ${settleModal.name}`
                    : `Pay Vendor • ${settleModal.name}`}
                </h3>
                <button type="button" onClick={() => setSettleModal(null)} className="cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSubmitSettle} className="p-4 space-y-3 text-xs">
                <div className={`p-2.5 rounded-xl border text-[11px] font-mono ${isDark ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
                  Current Outstanding: <strong>{formatCurrency(settleModal.currentDue)}</strong>
                  {settleModal.kind === 'vendor' && (settleModal.currentGoldFine > 0 || settleModal.currentSilverFine > 0) && (
                    <span className="ml-2 text-amber-600">
                      • Au: {formatWeight(settleModal.currentGoldFine)} • Ag: {formatWeight(settleModal.currentSilverFine)}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold mb-1">Cash Amount (₹)</label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={settleCash}
                      onChange={(e) => setSettleCash(e.target.value)}
                      placeholder="0"
                      className={`w-full px-2.5 py-1.5 rounded-lg border font-mono ${
                        isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Bank / UPI (₹)</label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={settleBank}
                      onChange={(e) => setSettleBank(e.target.value)}
                      placeholder="0"
                      className={`w-full px-2.5 py-1.5 rounded-lg border font-mono ${
                        isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                      }`}
                    />
                  </div>
                </div>
                {settleModal.kind === 'vendor' && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold mb-1">Fine Gold Given (g)</label>
                      <input
                        type="number"
                        min={0}
                        step="0.001"
                        value={settleGoldGm}
                        onChange={(e) => setSettleGoldGm(e.target.value)}
                        placeholder="0.000"
                        className={`w-full px-2.5 py-1.5 rounded-lg border font-mono ${
                          isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                        }`}
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Fine Silver Given (g)</label>
                      <input
                        type="number"
                        min={0}
                        step="0.001"
                        value={settleSilverGm}
                        onChange={(e) => setSettleSilverGm(e.target.value)}
                        placeholder="0.000"
                        className={`w-full px-2.5 py-1.5 rounded-lg border font-mono ${
                          isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                        }`}
                      />
                    </div>
                  </div>
                )}
                <div>
                  <label className="block font-bold mb-1">Narration / Note</label>
                  <input
                    type="text"
                    value={settleNote}
                    onChange={(e) => setSettleNote(e.target.value)}
                    className={`w-full px-2.5 py-1.5 rounded-lg border ${
                      isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                    }`}
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-black/10">
                  <button
                    type="button"
                    onClick={() => setSettleModal(null)}
                    className="px-3 py-1.5 rounded-xl border font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-xl bg-[#97144d] hover:bg-[#800f40] text-white font-bold cursor-pointer"
                  >
                    {settleModal.kind === 'debtor' ? 'Save Receipt' : 'Save Vendor Payment'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      <ColumnSettingsModal
        isOpen={showColumnSettings}
        columns={columns}
        onSave={setColumns}
        onClose={() => setShowColumnSettings(false)}
      />

      <FieldHelpModal
        isOpen={showHelp}
        onClose={() => setShowHelp(false)}
        screenName="Book Display"
      />
    </div>
  );
};
