import React, { useEffect, useMemo, useState } from 'react';
import {
  ReceiptText,
  Save,
  Trash2,
  XCircle,
  Barcode,
  Coins,
  Printer,
  UserPlus,
  Plus,
  ShoppingBag,
  Sliders,
  GripVertical,
} from 'lucide-react';
import {
  calculateTaxes,
  formatCurrency,
  formatWeight,
  isInterStateSupply,
  roundTo,
  scaleLineWeightsOnQtyChange,
} from '../../utils/calculations';
import { PrintVoucherModal } from '../common/PrintVoucherModal';
import {
  BranchInfo,
  CustomerRecord,
  NewOrderBookingRecord,
  SalesInvoiceRecord,
  SalesLineItem,
  SequenceDocumentType,
  StockItem,
} from '../../types/erp';
import { useTheme } from '../../context/ThemeContext';
import { SmartAutocompleteInput } from '../common/SmartAutocompleteInput';
import {
  buildCustomerOptions,
  buildGlobalItemOptions,
  UnifiedItemPayload,
} from '../../utils/autocompleteHelpers';
import {
  loadUserSalesConfig,
  reorderSalesFields,
  SalesScreenConfiguration,
  saveUserSalesConfig,
} from '../../utils/salesFieldConfig';
import { SalesFieldConfigModal } from './SalesFieldConfigModal';
import { QuickAddCustomerModal } from '../common/QuickAddCustomerModal';
import { allocateNextDocNumber, previewNextDocNumber } from '../../utils/sequenceEngine';
import { resolveActiveTenantId } from '../../utils/tenantEngine';

const GST_STATES = [
  'Maharashtra (27)',
  'Gujarat (24)',
  'Delhi (07)',
  'Karnataka (29)',
  'Tamil Nadu (33)',
  'Rajasthan (08)',
  'Uttar Pradesh (09)',
  'West Bengal (19)',
];

interface SalesInvoiceViewProps {
  onClose: () => void;
  goldRate: number;
  silverRate?: number;
  customers?: CustomerRecord[];
  onSaveCustomer?: (customer: CustomerRecord) => void;
  stockItems?: StockItem[];
  readyOrders?: NewOrderBookingRecord[];
  preselectedCustomer?: CustomerRecord | null;
  preselectedOrder?: NewOrderBookingRecord | null;
  onSaveSale?: (sale: SalesInvoiceRecord) => void;
  currentUserCode?: string;
  currentUserName?: string;
  branches?: BranchInfo[];
  activeBranchId?: string;
  tenantId?: string;
  companyName?: string;
  huidLicense?: string;
  headquarters?: string;
  gstin?: string;
  existingInvoiceNos?: string[];
}

export const SalesInvoiceView: React.FC<SalesInvoiceViewProps> = ({
  onClose,
  goldRate,
  silverRate = 135,
  customers = [],
  onSaveCustomer,
  stockItems = [],
  readyOrders = [],
  preselectedCustomer = null,
  preselectedOrder = null,
  onSaveSale,
  currentUserCode = 'OWNER',
  currentUserName = 'Owner',
  branches = [],
  activeBranchId,
  tenantId,
  companyName,
  huidLicense,
  headquarters,
  gstin,
  existingInvoiceNos = [],
}) => {
  const { isDark } = useTheme();
  const effectiveTenantId = tenantId || resolveActiveTenantId();
  const effectiveBranchId =
    activeBranchId && activeBranchId !== 'all'
      ? activeBranchId
      : branches[0]?.id
        ? String(branches[0].id)
        : 'mumbai';

  const [billMode, setBillMode] = useState<'Tax Invoice' | 'Estimate'>('Tax Invoice');
  const [selectedCustomerCode, setSelectedCustomerCode] = useState<string>(
    preselectedOrder
      ? 'ORDER_CUST'
      : preselectedCustomer?.customer_code || customers[0]?.customer_code || 'WALKIN'
  );
  const [customerName, setCustomerName] = useState(
    preselectedOrder?.header.customer_n || preselectedCustomer?.customer_name || customers[0]?.customer_name || 'Walk-in Customer'
  );
  const [phone, setPhone] = useState(
    preselectedOrder?.header.ph_no || preselectedCustomer?.phone || customers[0]?.phone || '9820123456'
  );
  const [customerState, setCustomerState] = useState(
    preselectedOrder?.header.state || preselectedCustomer?.state || customers[0]?.state || 'Maharashtra (27)'
  );
  const [customerGstin, setCustomerGstin] = useState(preselectedCustomer?.gstin || '');
  const [customerPan, setCustomerPan] = useState(preselectedCustomer?.pan_no || '');
  const [customHeaderValues, setCustomHeaderValues] = useState<Record<string, string>>({});
  const [salesmanName, setSalesmanName] = useState(
    preselectedOrder?.header.salesman || 'Pooja Sharma (EMP-204)'
  );
  const [fieldConfig, setFieldConfig] = useState<SalesScreenConfiguration>(() =>
    loadUserSalesConfig(currentUserCode)
  );
  const [showFieldConfigModal, setShowFieldConfigModal] = useState(false);
  const [dragColIdx, setDragColIdx] = useState<number | null>(null);
  const [dragOverColIdx, setDragOverColIdx] = useState<number | null>(null);

  useEffect(() => {
    setFieldConfig(loadUserSalesConfig(currentUserCode));
  }, [currentUserCode]);

  const handleApplyFieldConfig = (nextCfg: SalesScreenConfiguration) => {
    setFieldConfig(nextCfg);
    saveUserSalesConfig(currentUserCode, nextCfg);
  };

  const customerSearchOptions = useMemo(() => buildCustomerOptions(customers), [customers]);
  const salesItemOptions = useMemo(
    () => buildGlobalItemOptions(stockItems, goldRate, { onlyAvailableStock: true }),
    [stockItems, goldRate]
  );
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split('T')[0]);
  const docTypeForMode: SequenceDocumentType = billMode === 'Estimate' ? 'ESTIMATE' : 'SALE_INV';
  const [invoiceNo, setInvoiceNo] = useState(() =>
    previewNextDocNumber({
      tenantId: effectiveTenantId,
      branchId: effectiveBranchId,
      branches,
      docType: billMode === 'Estimate' ? 'ESTIMATE' : 'SALE_INV',
      existingNumbers: existingInvoiceNos,
    })
  );
  const [lastAutoInvoiceNo, setLastAutoInvoiceNo] = useState(invoiceNo);

  useEffect(() => {
    const nextPreview = previewNextDocNumber({
      tenantId: effectiveTenantId,
      branchId: effectiveBranchId,
      branches,
      docType: docTypeForMode,
      dateStr: invoiceDate,
      existingNumbers: existingInvoiceNos,
    });
    if (invoiceNo === lastAutoInvoiceNo) {
      setInvoiceNo(nextPreview);
    }
    setLastAutoInvoiceNo(nextPreview);
  }, [effectiveTenantId, effectiveBranchId, docTypeForMode, invoiceDate, existingInvoiceNos.length]);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [selectedStockPickId, setSelectedStockPickId] = useState('');
  const [linkedOrderId, setLinkedOrderId] = useState<string>(preselectedOrder?.id || '');
  const [linkedOrderNo, setLinkedOrderNo] = useState<string>(preselectedOrder?.order_no || '');
  const [orderAdvanceAdjusted, setOrderAdvanceAdjusted] = useState<number>(
    preselectedOrder
      ? roundTo((preselectedOrder.payment.advance_amt || 0) + (preselectedOrder.payment.purchase_amt || 0), 2)
      : 0
  );

  const [items, setItems] = useState<SalesLineItem[]>(() => {
    if (preselectedOrder && preselectedOrder.items.length > 0) {
      return preselectedOrder.items.map((it, idx) => ({
        id: `sale-ord-${idx}-${Date.now()}`,
        item_name: it.item_name,
        qty: it.qty || 1,
        gross_wt: it.gross_wt,
        black_beats: it.black_beats || 0,
        stone_wt: it.stone_wt || 0,
        net_wt: it.net_wt,
        purity: it.purity || 91.6,
        rate: goldRate,
        making_per_gm: it.mkg_per_gm || 400,
        making_amt: it.mkg_amt || roundTo(it.net_wt * (it.mkg_per_gm || 400), 2),
        hallmark_charges: it.hallm_charges || 45,
        total_amt: it.item_amt || roundTo(it.net_wt * goldRate + (it.mkg_amt || 0) + (it.hallm_charges || 45), 2),
      }));
    }
    const firstStk = stockItems.find((s) => (s.qty || 0) > 0 && !s.is_urd);
    if (firstStk) {
      const nWt = Math.min(firstStk.net_wt, 15.0) || 15.0;
      const gWt = Math.min(firstStk.gross_wt, 15.5) || nWt;
      const mkg = roundTo(nWt * 420, 2);
      return [
        {
          id: `it-1-${firstStk.id}`,
          stock_id: firstStk.id,
          tag_no: firstStk.tag_no,
          item_name: firstStk.item_name,
          category: firstStk.category,
          qty: 1,
          gross_wt: gWt,
          black_beats: 0,
          stone_wt: roundTo(Math.max(0, gWt - nWt), 3),
          net_wt: nWt,
          purity: firstStk.purity,
          rate: firstStk.category === 'Silver' ? silverRate : goldRate,
          making_per_gm: 420,
          making_amt: mkg,
          hallmark_charges: 45,
          total_amt: roundTo(nWt * (firstStk.category === 'Silver' ? silverRate : goldRate) + mkg + 45, 2),
          huid: firstStk.huid,
        },
      ];
    }
    return [
      {
        id: 'it-1',
        item_name: '22K 916 Royal Peacock Choker',
        category: 'Gold',
        qty: 1,
        gross_wt: 32.5,
        black_beats: 0,
        stone_wt: 1.2,
        net_wt: 31.3,
        purity: 91.6,
        rate: goldRate,
        making_per_gm: 450,
        making_amt: 14085,
        hallmark_charges: 45,
        total_amt: roundTo(31.3 * goldRate + 14085 + 45, 2),
      },
    ];
  });

  const [urdAmount, setUrdAmount] = useState(0);
  const [discount, setDiscount] = useState(0);
  const [cashTendered, setCashTendered] = useState(25000);
  const [bankTendered, setBankTendered] = useState(0);

  const todayLocalIso = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();

  const [showPrint, setShowPrint] = useState(false);
  const [showQuickCust, setShowQuickCust] = useState(false);

  // Populate if preselectedOrder prop changes dynamically
  useEffect(() => {
    if (preselectedOrder) {
      loadOrderIntoPos(preselectedOrder);
    } else if (preselectedCustomer) {
      setSelectedCustomerCode(preselectedCustomer.customer_code);
      setCustomerName(preselectedCustomer.customer_name);
      setPhone(preselectedCustomer.phone);
      setCustomerState(preselectedCustomer.state || 'Maharashtra (27)');
      setCustomerGstin(preselectedCustomer.gstin || '');
      setCustomerPan(preselectedCustomer.pan_no || '');
    }
  }, [preselectedOrder, preselectedCustomer]);

  const loadOrderIntoPos = (ord: NewOrderBookingRecord) => {
    setLinkedOrderId(ord.id);
    setLinkedOrderNo(ord.order_no);
    setSelectedCustomerCode('ORDER_CUST');
    setCustomerName(ord.header.customer_n || 'Customer Order');
    setPhone(ord.header.ph_no || '');
    setCustomerState(ord.header.state || 'Maharashtra (27)');
    setSalesmanName(ord.header.salesman || 'Pooja Sharma (EMP-204)');
    setBillMode(ord.header.gst_not_required ? 'Estimate' : 'Tax Invoice');
    const adv = roundTo((ord.payment.advance_amt || 0) + (ord.payment.purchase_amt || 0), 2);
    setOrderAdvanceAdjusted(adv);
    setDiscount(ord.payment.bill_discount || 0);
    setUrdAmount(0);
    setItems(
      ord.items.map((it, idx) => ({
        id: `ord-sale-${ord.id}-${idx}`,
        tag_no: `ORD-${ord.order_no.slice(-3)}`,
        item_name: it.item_name,
        category: 'Gold',
        qty: it.qty || 1,
        gross_wt: it.gross_wt,
        black_beats: it.black_beats || 0,
        stone_wt: it.stone_wt || 0,
        net_wt: it.net_wt,
        purity: it.purity || 91.6,
        rate: goldRate,
        making_per_gm: it.mkg_per_gm || 400,
        making_amt: it.mkg_amt || roundTo(it.net_wt * (it.mkg_per_gm || 400), 2),
        hallmark_charges: it.hallm_charges || 45,
        total_amt: it.item_amt || roundTo(it.net_wt * goldRate + (it.mkg_amt || 0) + (it.hallm_charges || 45), 2),
      }))
    );
  };

  const subtotal = roundTo(items.reduce((s, it) => s + (it.total_amt || 0), 0), 2);
  const taxableAmount = Math.max(0, roundTo(subtotal - discount, 2));
  const interState = isInterStateSupply(customerState);
  const gstRate = billMode === 'Tax Invoice' ? 3.0 : 0.0;
  const taxes = calculateTaxes(taxableAmount, billMode !== 'Tax Invoice', gstRate, 0, 0, interState);
  const totalBill = roundTo(taxableAmount + taxes.gstAmt, 2);
  const netDue = Math.max(
    0,
    roundTo(totalBill - urdAmount - orderAdvanceAdjusted - cashTendered - bankTendered, 2)
  );

  const handleCustomerSelect = (code: string) => {
    setSelectedCustomerCode(code);
    const found = customers.find((c) => c.customer_code === code);
    if (found) {
      setCustomerName(found.customer_name);
      setPhone(found.phone);
      setCustomerState(found.state || 'Maharashtra (27)');
      setCustomerGstin(found.gstin || '');
      setCustomerPan(found.pan_no || '');
    } else if (code === 'WALKIN') {
      setCustomerName('Walk-in Customer');
      setPhone('');
      setCustomerState('Maharashtra (27)');
      setCustomerGstin('');
      setCustomerPan('');
    }
  };

  const handleAddFromStock = (stkId: string) => {
    const stk = stockItems.find((s) => s.id === stkId);
    if (!stk) return;
    const rate = stk.rate_per_gm || (stk.category === 'Silver' ? silverRate : goldRate);
    const mkgPerGm = stk.category === 'Silver' ? 60 : 420;
    const unitGrossWt = stk.qty > 1 ? roundTo(stk.gross_wt / stk.qty, 3) : stk.gross_wt;
    const unitNetWt = stk.qty > 1 ? roundTo(stk.net_wt / stk.qty, 3) : stk.net_wt;
    const mkgAmt = roundTo(unitNetWt * mkgPerGm, 2);
    const newItem: SalesLineItem = {
      id: `stk-line-${Date.now()}`,
      stock_id: stk.id,
      tag_no: stk.tag_no,
      item_name: stk.item_name,
      category: stk.category,
      qty: 1,
      gross_wt: unitGrossWt,
      black_beats: 0,
      stone_wt: 0,
      net_wt: unitNetWt,
      purity: stk.purity,
      rate,
      making_per_gm: mkgPerGm,
      making_amt: mkgAmt,
      hallmark_charges: 45,
      total_amt: roundTo(unitNetWt * rate + mkgAmt + 45, 2),
      huid: stk.huid,
    };
    setItems((prev) => [...prev, newItem]);
    setSelectedStockPickId('');
  };

  const handleScanBarcode = (e: React.FormEvent) => {
    e.preventDefault();
    const q = barcodeInput.trim().toLowerCase();
    if (!q) return;
    const stockMatch = stockItems.find(
      (s) =>
        (s.tag_no && s.tag_no.toLowerCase() === q) ||
        s.item_name.toLowerCase().includes(q)
    );
    if (stockMatch) {
      handleAddFromStock(stockMatch.id);
      setBarcodeInput('');
      return;
    }
    const newItem: SalesLineItem = {
      id: `it-${Date.now()}`,
      tag_no: barcodeInput.toUpperCase(),
      item_name: `Tagged Ornament (${barcodeInput.toUpperCase()})`,
      category: 'Gold',
      qty: 1,
      gross_wt: 12.0,
      black_beats: 0,
      stone_wt: 0,
      net_wt: 12.0,
      purity: 91.6,
      rate: goldRate,
      making_per_gm: 400,
      making_amt: 4800,
      hallmark_charges: 45,
      total_amt: roundTo(12.0 * goldRate + 4800 + 45, 2),
    };
    setItems((prev) => [...prev, newItem]);
    setBarcodeInput('');
  };

  const applyUnifiedItemToLine = (idx: number, payload: UnifiedItemPayload) => {
    setItems((prev) =>
      prev.map((row, rIdx) => {
        if (rIdx !== idx) return row;
        const nWt = payload.netWt || payload.grossWt || row.net_wt;
        const rt = payload.ratePerGm || row.rate;
        const mkgGm = payload.makingPerGm ?? row.making_per_gm;
        const mkgAmt = roundTo(nWt * mkgGm, 2);
        const hm = row.hallmark_charges ?? 45;
        return {
          ...row,
          stock_id: payload.stockItem?.id,
          tag_no: payload.tagNo || payload.stockItem?.tag_no || row.tag_no,
          item_name: payload.name,
          category: payload.category,
          gross_wt: payload.grossWt || row.gross_wt,
          black_beats: payload.blackBeats ?? row.black_beats,
          stone_wt: payload.stoneWt ?? row.stone_wt,
          net_wt: nWt,
          purity: payload.purity || row.purity,
          rate: rt,
          making_per_gm: mkgGm,
          making_amt: mkgAmt,
          hallmark_charges: hm,
          huid: payload.huid || row.huid,
          total_amt: roundTo(nWt * rt + mkgAmt + hm, 2),
        };
      })
    );
  };

  const appendUnifiedItem = (payload: UnifiedItemPayload) => {
    if (payload.stockItem) {
      handleAddFromStock(payload.stockItem.id);
      setBarcodeInput('');
      return;
    }
    const nWt = payload.netWt || payload.grossWt;
    const mkgAmt = roundTo(nWt * (payload.makingPerGm || 420), 2);
    setItems((prev) => [
      ...prev,
      {
        id: `it-auto-${Date.now()}`,
        tag_no: payload.tagNo,
        item_name: payload.name,
        category: payload.category,
        qty: 1,
        gross_wt: payload.grossWt,
        black_beats: payload.blackBeats,
        stone_wt: payload.stoneWt,
        net_wt: nWt,
        purity: payload.purity,
        rate: payload.ratePerGm,
        making_per_gm: payload.makingPerGm,
        making_amt: mkgAmt,
        hallmark_charges: 45,
        huid: payload.huid,
        total_amt: roundTo(nWt * payload.ratePerGm + mkgAmt + 45, 2),
      },
    ]);
    setBarcodeInput('');
  };

  const updateLine = (idx: number, field: keyof SalesLineItem, rawVal: number | string) => {
    setItems((prev) => {
      const next = [...prev];
      const existing = next[idx];
      let cur: SalesLineItem =
        field === 'qty'
          ? scaleLineWeightsOnQtyChange(
              {
                ...existing,
                hallmark_charges: existing.hallmark_charges ?? 45,
              },
              Number(rawVal) || 1
            )
          : { ...existing, [field]: rawVal };

      const g = Number(cur.gross_wt) || 0;
      const st = Number(cur.stone_wt) || 0;
      const bb = Number(cur.black_beats) || 0;
      if (['gross_wt', 'stone_wt', 'black_beats'].includes(field)) {
        cur.net_wt = Math.max(0, roundTo(g - st - bb, 3));
      }

      const nWt = Number(cur.net_wt) || 0;
      const rt = Number(cur.rate) || 0;
      const mkgRate = Number(cur.making_per_gm) || 0;

      if (field === 'making_amt') {
        const manualMkg = Number(rawVal) || 0;
        cur.making_amt = manualMkg;
        if (nWt > 0) cur.making_per_gm = roundTo(manualMkg / nWt, 2);
      } else if (field === 'qty') {
        cur.making_amt =
          mkgRate > 0 ? roundTo(nWt * mkgRate, 2) : roundTo(Number(cur.making_amt) || 0, 2);
      } else {
        cur.making_amt = mkgRate > 0 ? roundTo(nWt * mkgRate, 2) : roundTo(Number(cur.making_amt) || 0, 2);
      }

      const hm = Number(cur.hallmark_charges ?? 45) || 0;
      cur.total_amt = roundTo(nWt * rt + (Number(cur.making_amt) || 0) + hm, 2);
      next[idx] = cur;
      return next;
    });
  };

  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSave = () => {
    if (!customerName.trim() || items.length === 0) {
      setStatusMsg({ type: 'error', text: 'Please select Customer and at least one Item before saving.' });
      return;
    }
    const allocatedInv = allocateNextDocNumber({
      tenantId: effectiveTenantId,
      branchId: effectiveBranchId,
      branches,
      docType: docTypeForMode,
      dateStr: invoiceDate,
      existingNumbers: existingInvoiceNos,
    });
    const finalInvoiceNo =
      !invoiceNo.trim() || invoiceNo.trim() === lastAutoInvoiceNo
        ? allocatedInv.formattedNo
        : invoiceNo.trim();

    const saleRecord: SalesInvoiceRecord = {
      id: `sale-${Date.now()}`,
      tenant_id: effectiveTenantId,
      branch_id: effectiveBranchId,
      invoice_no: finalInvoiceNo,
      invoice_date: invoiceDate,
      bill_mode: billMode,
      customer_code: selectedCustomerCode !== 'WALKIN' ? selectedCustomerCode : undefined,
      customer_name: customerName.trim(),
      customer_phone: phone.trim(),
      customer_state: customerState,
      customer_gstin: customerGstin || undefined,
      salesman_name: salesmanName,
      items,
      subtotal,
      discount,
      taxable_amount: taxableAmount,
      gst_pct: gstRate,
      cgst_amt: taxes.cgstAmt,
      sgst_amt: taxes.sgstAmt,
      igst_amt: taxes.igstAmt,
      gst_amt: taxes.gstAmt,
      is_inter_state: interState,
      total_bill: totalBill,
      urd_amount: urdAmount,
      order_advance_adjusted: orderAdvanceAdjusted,
      cash_received: cashTendered,
      bank_received: bankTendered,
      net_due: netDue,
      linked_order_id: linkedOrderId || undefined,
      linked_order_no: linkedOrderNo || undefined,
      custom_header_fields: Object.keys(customHeaderValues).length > 0 ? customHeaderValues : undefined,
      created_at: new Date().toISOString(),
    };
    if (onSaveSale) {
      onSaveSale(saleRecord);
    }
    setStatusMsg({
      type: 'success',
      text: `${billMode} ${finalInvoiceNo} saved — Stock deducted, GST (${formatCurrency(taxes.gstAmt)}) & DayBook/Ledgers updated!`,
    });
    const nextPreviewAfterSave = previewNextDocNumber({
      tenantId: effectiveTenantId,
      branchId: effectiveBranchId,
      branches,
      docType: docTypeForMode,
      dateStr: invoiceDate,
      existingNumbers: [...existingInvoiceNos, finalInvoiceNo],
    });
    setInvoiceNo(nextPreviewAfterSave);
    setLastAutoInvoiceNo(nextPreviewAfterSave);
  };

  const handleQuickCustomerSaved = (rec: CustomerRecord) => {
    if (onSaveCustomer) onSaveCustomer(rec);
    setSelectedCustomerCode(rec.customer_code);
    setCustomerName(rec.customer_name);
    setPhone(rec.phone);
    setCustomerState(rec.state);
    setCustomerGstin(rec.gstin || '');
    setCustomerPan(rec.pan_no || '');
    setStatusMsg({
      type: 'success',
      text: `Customer ${rec.customer_name} (${rec.customer_code}) saved to Customer Master DB & selected!`,
    });
  };

  const cardCls = isDark
    ? 'bg-white/[0.04] border-white/15 text-slate-100'
    : 'bg-white border-slate-300 text-slate-800 shadow-xs';
  const inputCls = isDark
    ? 'bg-slate-800/90 border-white/20 text-white font-medium'
    : 'bg-white border-slate-300 text-slate-900 font-medium';
  const labelCls = isDark ? 'text-slate-300' : 'text-slate-700';

  const sellableOrders = readyOrders.filter((o) => o.status !== 'Completed (Invoiced)');

  return (
    <div className="space-y-2.5 animate-in fade-in duration-150">
      {statusMsg && (
        <div
          className={`px-3 py-2 rounded-lg text-xs font-medium border flex items-center justify-between ${statusMsg.type === 'success'
            ? isDark
              ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-300'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            : isDark
              ? 'bg-rose-950/60 border-rose-700/60 text-rose-300'
              : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
        >
          <span>{statusMsg.text}</span>
          <button type="button" onClick={() => setStatusMsg(null)} className="opacity-70 hover:opacity-100 cursor-pointer">
            ×
          </button>
        </div>
      )}
      {/* Dynamic User-Configured Customer & Invoice Header */}
      <div className={`border rounded-xl p-2.5 grid grid-cols-2 md:grid-cols-5 gap-2.5 text-xs ${cardCls}`}>
        {fieldConfig.headerFields
          .filter((f) => f.visible)
          .map((hf) => {
            if (hf.key === 'bill_mode') {
              return (
                <div key={hf.key}>
                  <label className={`block text-[10.5px] font-bold mb-1 ${labelCls}`}>{hf.label} *</label>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => setBillMode('Tax Invoice')}
                      className={`py-1 px-1.5 rounded-lg font-bold border text-[11px] cursor-pointer ${billMode === 'Tax Invoice'
                        ? 'bg-[#97144d] border-[#97144d] text-white'
                        : inputCls
                        }`}
                    >
                      GST 3%
                    </button>
                    <button
                      type="button"
                      onClick={() => setBillMode('Estimate')}
                      className={`py-1 px-1.5 rounded-lg font-bold border text-[11px] cursor-pointer ${billMode === 'Estimate'
                        ? 'bg-amber-600 border-amber-600 text-white'
                        : inputCls
                        }`}
                    >
                      Estimate
                    </button>
                  </div>
                </div>
              );
            }
            if (hf.key === 'customer') {
              return (
                <div key={hf.key}>
                  <div className="flex items-center justify-between mb-1">
                    <label className={`text-[10.5px] font-bold ${labelCls}`}>Customer *</label>
                    <button
                      type="button"
                      onClick={() => setShowQuickCust(true)}
                      className="text-[10px] font-bold text-[#97144d] hover:underline flex items-center space-x-0.5 cursor-pointer"
                    >
                      <UserPlus className="w-3 h-3" />
                      <span>+ New</span>
                    </button>
                  </div>
                  <SmartAutocompleteInput
                    value={customerName}
                    onChange={(val) => {
                      setCustomerName(val);
                      if (!val.trim()) setSelectedCustomerCode('WALKIN');
                    }}
                    options={customerSearchOptions}
                    onSelect={(opt) => {
                      const c = opt.data;
                      setSelectedCustomerCode(c.customer_code);
                      setCustomerName(c.customer_name);
                      setPhone(c.phone);
                      setCustomerState(c.state || 'Maharashtra (27)');
                      setCustomerGstin(c.gstin || '');
                      setCustomerPan(c.pan_no || '');
                    }}
                    placeholder="Search customer or mobile..."
                    clearButton={true}
                    onClear={() => handleCustomerSelect('WALKIN')}
                    className={`w-full px-2 py-1 rounded-lg border text-xs ${inputCls}`}
                  />
                </div>
              );
            }
            if (hf.key === 'phone') {
              return (
                <div key={hf.key}>
                  <label className={`block text-[10.5px] font-bold mb-1 ${labelCls}`}>{hf.label}</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={`w-full px-2 py-1 rounded-lg border font-mono text-xs ${inputCls}`}
                  />
                </div>
              );
            }
            if (hf.key === 'customer_state') {
              return (
                <div key={hf.key}>
                  <label className={`block text-[10.5px] font-bold mb-1 ${labelCls}`}>
                    Supply State ({interState ? 'IGST 3%' : 'CGST+SGST'}) *
                  </label>
                  <select
                    value={customerState}
                    onChange={(e) => setCustomerState(e.target.value)}
                    className={`w-full px-2 py-1 rounded-lg border text-xs ${inputCls}`}
                  >
                    {GST_STATES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              );
            }
            if (hf.key === 'invoice_meta') {
              return (
                <div key={hf.key}>
                  <label className={`block text-[10.5px] font-bold mb-1 ${labelCls}`}>Invoice No / Date *</label>
                  <div className="flex space-x-1">
                    <input
                      type="text"
                      value={invoiceNo}
                      onChange={(e) => setInvoiceNo(e.target.value)}
                      className={`w-1/2 px-1.5 py-1 rounded-lg border font-mono text-[11px] font-bold ${inputCls}`}
                    />
                    <input
                      type="date"
                      value={invoiceDate}
                      onChange={(e) => setInvoiceDate(e.target.value)}
                      className={`w-1/2 px-1 py-1 rounded-lg border font-mono text-[10.5px] ${inputCls}`}
                    />
                  </div>
                </div>
              );
            }
            if (hf.key === 'salesman_name') {
              return (
                <div key={hf.key}>
                  <label className={`block text-[10.5px] font-bold mb-1 ${labelCls}`}>{hf.label}</label>
                  <input
                    type="text"
                    value={salesmanName}
                    onChange={(e) => setSalesmanName(e.target.value)}
                    className={`w-full px-2 py-1 rounded-lg border text-xs ${inputCls}`}
                  />
                </div>
              );
            }
            if (hf.key === 'customer_gstin') {
              return (
                <div key={hf.key}>
                  <label className={`block text-[10.5px] font-bold mb-1 ${labelCls}`}>{hf.label}</label>
                  <input
                    type="text"
                    value={customerGstin}
                    onChange={(e) => setCustomerGstin(e.target.value.toUpperCase())}
                    placeholder={hf.placeholder}
                    className={`w-full px-2 py-1 rounded-lg border font-mono uppercase text-xs ${inputCls}`}
                  />
                </div>
              );
            }
            if (hf.key === 'customer_pan') {
              return (
                <div key={hf.key}>
                  <label className={`block text-[10.5px] font-bold mb-1 ${labelCls}`}>{hf.label}</label>
                  <input
                    type="text"
                    value={customerPan}
                    onChange={(e) => setCustomerPan(e.target.value.toUpperCase())}
                    placeholder={hf.placeholder}
                    className={`w-full px-2 py-1 rounded-lg border font-mono uppercase text-xs ${inputCls}`}
                  />
                </div>
              );
            }
            return (
              <div key={hf.key}>
                <label className={`block text-[10.5px] font-bold mb-1 ${labelCls}`}>{hf.label}</label>
                <input
                  type={hf.fieldType === 'number' ? 'number' : 'text'}
                  value={customHeaderValues[hf.key] || ''}
                  onChange={(e) =>
                    setCustomHeaderValues((prev) => ({ ...prev, [hf.key]: e.target.value }))
                  }
                  placeholder={hf.placeholder || hf.label}
                  className={`w-full px-2 py-1 rounded-lg border text-xs ${inputCls}`}
                />
              </div>
            );
          })}
      </div>

      {/* Stock Tag Autocomplete + Ready Order Import + Sales Config */}
      <div className={`border rounded-xl p-2 grid grid-cols-1 md:grid-cols-12 gap-2 items-center text-xs ${cardCls}`}>
        <form onSubmit={handleScanBarcode} className="md:col-span-5 flex items-center space-x-1.5">
          <Barcode className="w-4 h-4 text-[#97144d] shrink-0" />
          <SmartAutocompleteInput
            value={barcodeInput}
            onChange={setBarcodeInput}
            options={salesItemOptions}
            onSelect={(opt) => appendUnifiedItem(opt.data)}
            placeholder="Search Tag, Barcode, Item & Enter..."
            className={`flex-1 w-full px-2.5 py-1 rounded-lg font-mono text-xs border ${inputCls}`}
          />
          <button
            type="submit"
            className="px-2.5 py-1 rounded-lg bg-[#97144d] text-white font-bold text-xs cursor-pointer shrink-0"
          >
            Add
          </button>
        </form>

        <div className="md:col-span-4 flex items-center space-x-1.5 min-w-0">
          <select
            value={selectedStockPickId}
            onChange={(e) => handleAddFromStock(e.target.value)}
            className={`w-full min-w-0 flex-1 px-2 py-1 rounded-lg border text-xs ${inputCls}`}
          >
            <option value="">+ Pick from Ready Stock Vault ({stockItems.filter((s) => (s.qty || 0) > 0 && !s.is_urd).length})</option>
            {stockItems
              .filter((s) => (s.qty || 0) > 0 && !s.is_urd)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.tag_no ? `[${s.tag_no}] ` : ''}{s.item_name} — {s.net_wt}g ({s.qty} pc)
                </option>
              ))}
          </select>
        </div>

        <div className="md:col-span-3 flex items-center space-x-1.5 min-w-0">
          <ShoppingBag className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          <select
            value={linkedOrderId}
            onChange={(e) => {
              const found = sellableOrders.find((o) => o.id === e.target.value);
              if (found) loadOrderIntoPos(found);
              else {
                setLinkedOrderId('');
                setLinkedOrderNo('');
                setOrderAdvanceAdjusted(0);
              }
            }}
            className={`w-full min-w-0 flex-1 px-2 py-1 rounded-lg border text-xs ${inputCls}`}
          >
            <option value="">Ready Order ({sellableOrders.length})</option>
            {sellableOrders.map((o) => (
              <option key={o.id} value={o.id}>
                {o.order_no} • {o.header.customer_n} ({o.status})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Configurable Sales Items Grid with Header Drag-and-Drop & Row Item Autocomplete */}
      <div className={`border rounded-xl p-2 space-y-1.5 ${cardCls}`}>
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <span className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-2">
            <span>Sale Line Items ({items.length})</span>
            {linkedOrderNo && <span className="text-emerald-500 font-mono">Linked: {linkedOrderNo}</span>}
            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-500 font-mono text-[9.5px] normal-case">
              Profile: {fieldConfig.profileName}
            </span>
          </span>
          <div className="flex items-center space-x-1.5">
            <button
              type="button"
              onClick={() => setShowFieldConfigModal(true)}
              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-lg border flex items-center space-x-1 cursor-pointer ${isDark
                ? 'border-white/20 bg-white/5 hover:bg-white/15 text-slate-200'
                : 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
                }`}
              title="Add, remove, enable/disable or drag-and-drop sales fields"
            >
              <Sliders className="w-3 h-3 text-[#97144d]" />
              <span>Configure Fields</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setItems((prev) => [
                  ...prev,
                  {
                    id: `it-${Date.now()}`,
                    item_name: '22K 916 Gold Ornament',
                    category: 'Gold',
                    qty: 1,
                    gross_wt: 10,
                    black_beats: 0,
                    stone_wt: 0,
                    net_wt: 10,
                    purity: 91.6,
                    rate: goldRate,
                    making_per_gm: 400,
                    making_amt: 4000,
                    hallmark_charges: 45,
                    total_amt: roundTo(10 * goldRate + 4045, 2),
                  },
                ])
              }
              className="text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-[#97144d] text-white flex items-center space-x-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>Add Item</span>
            </button>
          </div>
        </div>

        <div className={`overflow-x-auto border rounded-lg ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
          <table className="w-full text-left text-xs border-collapse">
            <thead className={isDark ? 'bg-white/5 text-slate-200 border-b border-white/10' : 'bg-slate-50 text-slate-800 border-b border-slate-200'}>
              <tr>
                <th className="px-2 py-2 w-8 text-center">#</th>
                {fieldConfig.lineFields.map((col, colIdx) => {
                  if (!col.visible) return null;
                  const widthCls =
                    col.key === 'item_name'
                      ? 'min-w-[190px]'
                      : col.key === 'qty'
                        ? 'w-18 min-w-[68px]'
                        : col.key === 'purity'
                          ? 'w-20 min-w-[76px]'
                          : col.key === 'total_amt'
                            ? 'w-28 min-w-[112px] whitespace-nowrap'
                            : 'w-24 min-w-[88px]';
                  const justifyCls =
                    col.align === 'right'
                      ? 'justify-end text-right'
                      : col.align === 'center'
                        ? 'justify-center text-center'
                        : 'justify-start text-left';
                  return (
                    <th
                      key={col.key}
                      draggable={true}
                      onDragStart={(e) => {
                        setDragColIdx(colIdx);
                        e.dataTransfer.setData('text/plain', String(colIdx));
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dragOverColIdx !== colIdx) setDragOverColIdx(colIdx);
                      }}
                      onDragLeave={() => {
                        if (dragOverColIdx === colIdx) setDragOverColIdx(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (dragColIdx !== null && dragColIdx !== colIdx) {
                          const nextCfg: SalesScreenConfiguration = {
                            ...fieldConfig,
                            lineFields: reorderSalesFields(fieldConfig.lineFields, dragColIdx, colIdx),
                          };
                          handleApplyFieldConfig(nextCfg);
                        }
                        setDragColIdx(null);
                        setDragOverColIdx(null);
                      }}
                      onDragEnd={() => {
                        setDragColIdx(null);
                        setDragOverColIdx(null);
                      }}
                      className={`px-2 py-2 cursor-grab active:cursor-grabbing select-none ${widthCls} ${dragOverColIdx === colIdx ? 'bg-amber-400/30' : ''}`}
                      title="Drag to reorder column"
                    >
                      <div className={`flex items-center gap-1 whitespace-nowrap ${justifyCls}`}>
                        <GripVertical className="w-2.5 h-2.5 opacity-45 shrink-0" />
                        <span>
                          {col.label}
                          {col.mandatory ? ' *' : ''}
                        </span>
                      </div>
                    </th>
                  );
                })}
                <th className="px-2 py-2 w-9 text-center">✕</th>
              </tr>
            </thead>
            <tbody className={`divide-y font-mono text-[11px] ${isDark ? 'divide-white/10' : 'divide-slate-200'}`}>
              {items.map((it, idx) => {
                const visibleEditableCols = fieldConfig.lineFields.filter(
                  (c) => c.visible && c.key !== 'total_amt'
                );
                const firstEditableKey = visibleEditableCols[0]?.key || 'item_name';
                const lastEditableKey =
                  visibleEditableCols[visibleEditableCols.length - 1]?.key || 'hallmark_charges';

                const focusSalesCell = (targetRowIdx: number, targetColKey: string) => {
                  requestAnimationFrame(() => {
                    setTimeout(() => {
                      const el = document.querySelector<HTMLInputElement>(
                        `[data-cell="sales:${targetRowIdx}:${targetColKey}"]`
                      );
                      if (el) {
                        el.focus();
                        el.select?.();
                      }
                    }, 20);
                  });
                };

                const handleSalesCellKeyDown = (
                  e: React.KeyboardEvent<HTMLInputElement>,
                  colKey: string
                ) => {
                  if (e.key !== 'Tab') return;
                  if (!e.shiftKey && colKey === lastEditableKey) {
                    e.preventDefault();
                    if (idx === items.length - 1) {
                      const nextRowIdx = items.length;
                      setItems((prev) => [
                        ...prev,
                        {
                          id: `it-${Date.now()}-${nextRowIdx}`,
                          item_name: '',
                          category: 'Gold',
                          qty: 1,
                          gross_wt: 0,
                          black_beats: 0,
                          stone_wt: 0,
                          net_wt: 0,
                          purity: 91.6,
                          rate: goldRate,
                          making_per_gm: 400,
                          making_amt: 0,
                          hallmark_charges: 45,
                          total_amt: 0,
                        },
                      ]);
                      focusSalesCell(nextRowIdx, firstEditableKey);
                    } else {
                      focusSalesCell(idx + 1, firstEditableKey);
                    }
                  } else if (e.shiftKey && colKey === firstEditableKey && idx > 0) {
                    e.preventDefault();
                    focusSalesCell(idx - 1, lastEditableKey);
                  }
                };

                return (
                <tr key={it.id} className={isDark ? 'hover:bg-white/[0.03]' : 'hover:bg-slate-50'}>
                  <td className="px-2 py-1.5 text-center opacity-60">{idx + 1}</td>
                  {fieldConfig.lineFields
                    .filter((c) => c.visible)
                    .map((col) => {
                      if (col.key === 'item_name') {
                        return (
                          <td key={col.key} className="px-2 py-1.5 font-sans min-w-[190px]">
                            <SmartAutocompleteInput
                              value={it.item_name}
                              onChange={(val) => updateLine(idx, 'item_name', val)}
                              options={salesItemOptions}
                              onSelect={(opt) => applyUnifiedItemToLine(idx, opt.data)}
                              onKeyDown={(e) => handleSalesCellKeyDown(e, col.key)}
                              dataCell={`sales:${idx}:${col.key}`}
                              placeholder="Search item or tag..."
                              className={`w-full px-2 py-1 rounded border text-xs font-semibold ${inputCls}`}
                            />
                          </td>
                        );
                      }
                      if (col.key === 'total_amt') {
                        return (
                          <td key={col.key} className="px-2 py-1.5 text-right font-bold whitespace-nowrap w-28 min-w-[112px]">
                            {formatCurrency(it.total_amt)}
                          </td>
                        );
                      }
                      if (col.key === 'purity') {
                        return (
                          <td key={col.key} className="px-2 py-1.5 w-20 min-w-[76px]">
                            <input
                              data-cell={`sales:${idx}:${col.key}`}
                              type="number"
                              step={0.1}
                              value={it.purity}
                              onChange={(e) => updateLine(idx, 'purity', parseFloat(e.target.value) || 0)}
                              onKeyDown={(e) => handleSalesCellKeyDown(e, col.key)}
                              className={`w-full px-1.5 py-1 rounded border text-center text-xs ${inputCls}`}
                            />
                          </td>
                        );
                      }
                      if (col.key === 'qty') {
                        return (
                          <td key={col.key} className="px-2 py-1.5 w-18 min-w-[68px]">
                            <input
                              data-cell={`sales:${idx}:${col.key}`}
                              type="number"
                              min={1}
                              value={it.qty || 1}
                              onChange={(e) => updateLine(idx, 'qty', Math.max(1, parseInt(e.target.value, 10) || 1))}
                              onKeyDown={(e) => handleSalesCellKeyDown(e, col.key)}
                              className={`w-full px-1.5 py-1 rounded border text-center text-xs font-bold ${inputCls}`}
                            />
                          </td>
                        );
                      }
                      if (col.isCustom) {
                        return (
                          <td key={col.key} className="px-2 py-1.5 font-sans w-24 min-w-[88px]">
                            <input
                              data-cell={`sales:${idx}:${col.key}`}
                              type={col.fieldType === 'number' ? 'number' : 'text'}
                              value={it.custom_fields?.[col.key] ?? ''}
                              onChange={(e) =>
                                setItems((prev) =>
                                  prev.map((row, rIdx) =>
                                    rIdx === idx
                                      ? {
                                        ...row,
                                        custom_fields: {
                                          ...(row.custom_fields || {}),
                                          [col.key]:
                                            col.fieldType === 'number'
                                              ? parseFloat(e.target.value) || 0
                                              : e.target.value,
                                        },
                                      }
                                      : row
                                  )
                                )
                              }
                              onKeyDown={(e) => handleSalesCellKeyDown(e, col.key)}
                              placeholder={col.placeholder || col.label}
                              className={`w-full px-2 py-1 rounded border text-xs ${col.align === 'right' ? 'text-right font-mono' : 'text-left'
                                } ${inputCls}`}
                            />
                          </td>
                        );
                      }
                      const numFields = ['gross_wt', 'black_beats', 'stone_wt', 'net_wt', 'rate', 'making_per_gm', 'making_amt', 'hallmark_charges'];
                      const isNum = numFields.includes(col.key);
                      const rawValue = (it as any)[col.key] ?? '';
                      return (
                        <td key={col.key} className="px-2 py-1.5 w-24 min-w-[88px]">
                          <input
                            data-cell={`sales:${idx}:${col.key}`}
                            type={isNum ? 'number' : 'text'}
                            step={col.key.includes('wt') || col.key === 'black_beats' ? 0.001 : undefined}
                            value={rawValue}
                            onChange={(e) =>
                              updateLine(
                                idx,
                                col.key as keyof SalesLineItem,
                                isNum ? parseFloat(e.target.value) || 0 : e.target.value
                              )
                            }
                            onKeyDown={(e) => handleSalesCellKeyDown(e, col.key)}
                            className={`w-full px-2 py-1 rounded border text-xs ${col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left font-sans'
                              } ${col.key === 'net_wt' ? 'font-bold' : ''} ${inputCls}`}
                          />
                        </td>
                      );
                    })}
                  <td className="px-2 py-1.5 text-center w-9">
                    <button
                      type="button"
                      onClick={() => setItems(items.filter((x) => x.id !== it.id))}
                      className="text-rose-500 hover:text-rose-400 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inline Payment + GST Calculation Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono">
        <div className={`p-3 rounded-xl border space-y-2 ${cardCls}`}>
          <span className="font-bold font-sans flex items-center space-x-1.5 text-amber-500">
            <Coins className="w-4 h-4" />
            <span>URD Exchange & Discount</span>
          </span>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={`block text-[10px] mb-0.5 font-sans ${labelCls}`}>Old Gold URD (₹)</label>
              <input
                type="number"
                value={urdAmount}
                onChange={(e) => setUrdAmount(parseFloat(e.target.value) || 0)}
                className={`w-full px-2 py-1 rounded-lg border text-right font-bold ${inputCls}`}
              />
            </div>
            <div>
              <label className={`block text-[10px] mb-0.5 font-sans ${labelCls}`}>Discount (₹)</label>
              <input
                type="number"
                value={discount}
                onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
                className={`w-full px-2 py-1 rounded-lg border text-right font-bold ${inputCls}`}
              />
            </div>
          </div>
          {orderAdvanceAdjusted > 0 && (
            <div className="text-[11px] font-bold text-emerald-500 flex justify-between pt-0.5">
              <span>Order Advance Adjusted:</span>
              <span>-{formatCurrency(orderAdvanceAdjusted)}</span>
            </div>
          )}
        </div>

        <div className={`p-3 rounded-xl border space-y-2 ${cardCls}`}>
          <span className="font-bold font-sans block">Customer Payment Received</span>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={`block text-[10px] mb-0.5 font-sans ${labelCls}`}>Cash Tendered (₹)</label>
              <input
                type="number"
                value={cashTendered}
                onChange={(e) => setCashTendered(parseFloat(e.target.value) || 0)}
                className={`w-full px-2 py-1 rounded-lg border text-right font-bold ${inputCls}`}
              />
            </div>
            <div>
              <label className={`block text-[10px] mb-0.5 font-sans ${labelCls}`}>Bank / UPI / Card (₹)</label>
              <input
                type="number"
                value={bankTendered}
                onChange={(e) => setBankTendered(parseFloat(e.target.value) || 0)}
                className={`w-full px-2 py-1 rounded-lg border text-right font-bold ${inputCls}`}
              />
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-[#880d43] via-[#97144d] to-[#6a0a34] text-white p-3 rounded-xl space-y-1 shadow-md">
          <div className="flex justify-between text-[11px]">
            <span className="text-rose-100">Taxable Value:</span>
            <span>{formatCurrency(taxableAmount)}</span>
          </div>
          {billMode === 'Tax Invoice' ? (
            interState ? (
              <div className="flex justify-between text-[11px]">
                <span className="text-rose-100">IGST (3.0% Inter-State):</span>
                <span>{formatCurrency(taxes.igstAmt)}</span>
              </div>
            ) : (
              <div className="flex justify-between text-[11px]">
                <span className="text-rose-100">CGST (1.5%) + SGST (1.5%):</span>
                <span>{formatCurrency(taxes.cgstAmt)} + {formatCurrency(taxes.sgstAmt)}</span>
              </div>
            )
          ) : (
            <div className="flex justify-between text-[11px] text-amber-200">
              <span>GST:</span>
              <span>Exempt (Estimate)</span>
            </div>
          )}
          <div className="flex justify-between text-sm font-bold border-t border-white/20 pt-1">
            <span>Grand Bill (incl. GST):</span>
            <span className="text-amber-300">{formatCurrency(totalBill)}</span>
          </div>
          <div className="flex justify-between text-[11px] pt-0.5 border-t border-white/20">
            <span className="text-rose-100">Balance Due (Dr):</span>
            <span className={`font-bold ${netDue > 0 ? 'text-amber-200' : 'text-emerald-300'}`}>
              {formatCurrency(netDue)}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Primary Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={handleSave}
            className="flex items-center space-x-1.5 px-4 py-1.5 rounded-lg bg-[#97144d] hover:bg-[#831244] text-white text-xs font-bold shadow cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Sale, Update Stock & Post GST</span>
          </button>
          <button
            type="button"
            onClick={() => setShowPrint(true)}
            className={`flex items-center space-x-1 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${isDark ? 'bg-white/5 text-slate-200 border-white/15 hover:bg-white/10' : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
              }`}
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Bill</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className={`flex items-center space-x-1 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${isDark ? 'bg-white/5 text-slate-200 border-white/15 hover:bg-white/10' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
        >
          <XCircle className="w-3.5 h-3.5" />
          <span>Close</span>
        </button>
      </div>

      <QuickAddCustomerModal
        isOpen={showQuickCust}
        onClose={() => setShowQuickCust(false)}
        existingCustomers={customers}
        defaultState={customerState}
        tenantId={effectiveTenantId}
        branchId={effectiveBranchId}
        onSaveCustomer={handleQuickCustomerSaved}
      />

      <SalesFieldConfigModal
        isOpen={showFieldConfigModal}
        onClose={() => setShowFieldConfigModal(false)}
        userCode={currentUserCode}
        userName={currentUserName}
        config={fieldConfig}
        onApplyConfig={handleApplyFieldConfig}
      />

      <PrintVoucherModal
        isOpen={showPrint}
        onClose={() => setShowPrint(false)}
        voucherType="Sales Invoice"
        voucherNo={invoiceNo}
        date={invoiceDate}
        partyName={customerName}
        amount={totalBill}
        companyName={companyName}
        address={branches.find((b) => String(b.id) === String(effectiveBranchId))?.address || headquarters}
        gstin={branches.find((b) => String(b.id) === String(effectiveBranchId))?.gstin || gstin}
        huidLicense={branches.find((b) => String(b.id) === String(effectiveBranchId))?.license || huidLicense}
        data={{
          header: { invoice_no: invoiceNo, invoice_date: invoiceDate, customer_n: customerName, ph_no: phone, salesman: salesmanName },
          items,
          payment: { amount: taxableAmount, gst_amt: taxes.gstAmt, purchase_amt: urdAmount, advance_amt: orderAdvanceAdjusted, balance_amount: netDue },
        }}
      />
    </div>
  );
};
