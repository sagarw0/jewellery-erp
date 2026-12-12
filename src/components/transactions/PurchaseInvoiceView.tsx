import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Plus,
  Trash2,
  Printer,
  CheckCircle2,
  FileText,
  PackageCheck,
  ShieldCheck,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Barcode,
  Send,
} from 'lucide-react';
import {
  AccountMaster,
  BranchInfo,
  PurchaseItem,
  PurchaseRecord,
  StockItem,
  Vendor,
  VendorOrderRecord,
} from '../../types/erp';
import { useTheme } from '../../context/ThemeContext';
import {
  SHOWROOM_STATE,
  calculateTaxes,
  formatCurrency,
  formatWeight,
  isInterStateSupply,
  roundTo,
  scaleLineWeightsOnQtyChange,
} from '../../utils/calculations';
import { RaiseVendorPoModal } from './RaiseVendorPoModal';
import { SmartAutocompleteInput } from '../common/SmartAutocompleteInput';
import { buildGlobalItemOptions, buildVendorOptions } from '../../utils/autocompleteHelpers';
import { allocateNextDocNumber, previewNextDocNumber } from '../../utils/sequenceEngine';
import { resolveActiveTenantId } from '../../utils/tenantEngine';

export interface PurchaseInvoiceViewProps {
  onClose: () => void;
  goldRate: number;
  gold22kRate?: number;
  silverRate?: number;
  vendors?: Vendor[];
  onSaveVendor?: (vendor: Vendor) => void;
  purchases?: PurchaseRecord[];
  onSavePurchase?: (record: PurchaseRecord, linkedPoId?: string) => void;
  onDeletePurchase?: (id: string) => void;
  accounts?: AccountMaster[];
  stockItems?: StockItem[];
  vendorOrders?: VendorOrderRecord[];
  onSaveVendorOrder?: (po: VendorOrderRecord) => void;
  preselectedVendor?: string;
  preselectedPo?: VendorOrderRecord | null;
  onNavigateToBarcode?: () => void;
  onPreviewVendorPortal?: (vendor: Vendor, po: VendorOrderRecord) => void;
  branches?: BranchInfo[];
  activeBranchId?: string;
  tenantId?: string;
  tenantSlug?: string;
  companyName?: string;
}

const INDIAN_STATES = [
  'Maharashtra (27)',
  'Gujarat (24)',
  'Karnataka (29)',
  'Delhi (07)',
  'Rajasthan (08)',
  'Tamil Nadu (33)',
  'Telangana (36)',
  'West Bengal (19)',
  'Uttar Pradesh (09)',
  'Madhya Pradesh (23)',
];

const METAL_PRESETS = [
  { label: '22K Gold (916)', transType: 'Gold Purchase', purity: 91.6 },
  { label: '24K Bullion (999)', transType: 'Bullion Purchase', purity: 99.9 },
  { label: '18K Gold (750)', transType: 'Gold Purchase', purity: 75.0 },
  { label: '999 Fine Silver', transType: 'Silver Purchase', purity: 99.9 },
  { label: 'Diamond Studded', transType: 'Diamond Purchase', purity: 75.0 },
];

const createEmptyRow = (ratePerGm: number, index = 1): PurchaseItem => ({
  id: `pi-row-${Date.now()}-${index}`,
  trans_type: 'Gold Purchase',
  item_name: '',
  qty: 1,
  gross_wt: 0,
  black_b: 0,
  stone_wt: 0,
  net_wt: 0,
  purity: 91.6,
  rate: ratePerGm,
  amount: 0,
  wastage_pct: 1.0,
  fin_plus_wastage: 0,
  total_amt: 0,
  huid: '',
});

const recomputeRow = (row: PurchaseItem): PurchaseItem => {
  const gross = Math.max(0, Number(row.gross_wt) || 0);
  const blackB = Math.max(0, Number(row.black_b) || 0);
  const stone = Math.max(0, Number(row.stone_wt) || 0);
  const net = roundTo(Math.max(0, gross - blackB - stone), 3);
  const purityPct = Math.max(0, Math.min(100, Number(row.purity) || 0));
  const wastagePct = Math.max(0, Number(row.wastage_pct) || 0);
  const effectivePurity = Math.min(100, purityPct + wastagePct);
  const finePlusWastage = roundTo(net * (effectivePurity / 100), 3);
  const rate = Math.max(0, Number(row.rate) || 0);
  const lineTotal = roundTo(net * rate, 2);
  return {
    ...row,
    net_wt: net,
    amount: lineTotal,
    fin_plus_wastage: finePlusWastage,
    total_amt: lineTotal,
  };
};

export const PurchaseInvoiceView: React.FC<PurchaseInvoiceViewProps> = ({
  onClose,
  goldRate,
  gold22kRate: gold22kProp,
  silverRate = 138,
  vendors = [],
  onSaveVendor,
  purchases = [],
  onSavePurchase,
  stockItems = [],
  vendorOrders = [],
  onSaveVendorOrder,
  preselectedVendor,
  preselectedPo,
  onNavigateToBarcode,
  onPreviewVendorPortal,
  branches = [],
  activeBranchId,
  tenantId,
  tenantSlug,
  companyName,
}) => {
  const { isDark } = useTheme();
  const base22kRate =
    gold22kProp && gold22kProp > 0
      ? gold22kProp
      : goldRate > 0
        ? goldRate > 11200
          ? Math.round(goldRate * 0.916)
          : goldRate
        : 10736;
  const gold24kCalc = goldRate > 11200 ? goldRate : Math.round(base22kRate / 0.916);

  const effectiveTenantId = tenantId || resolveActiveTenantId();
  const effectiveBranchId =
    activeBranchId && activeBranchId !== 'all'
      ? activeBranchId
      : branches[0]?.id
        ? String(branches[0].id)
        : 'mumbai';
  const activeBranchObj = useMemo(
    () => branches.find((b) => String(b.id) === effectiveBranchId),
    [branches, effectiveBranchId]
  );

  const [showRaisePoModal, setShowRaisePoModal] = useState(false);
  const [editingSharePo, setEditingSharePo] = useState<VendorOrderRecord | null>(null);

  const [activeTab, setActiveTab] = useState<'entry' | 'pos' | 'register'>('entry');
  const [invoiceDate, setInvoiceDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [invoiceNo, setInvoiceNo] = useState(() =>
    previewNextDocNumber({
      tenantId: effectiveTenantId,
      branchId: effectiveBranchId,
      branches,
      docType: 'PURCHASE',
      existingNumbers: purchases.map((p) => p.header.invoice_no),
    })
  );
  const [lastAutoInvoiceNo, setLastAutoInvoiceNo] = useState(invoiceNo);

  useEffect(() => {
    const nextPreview = previewNextDocNumber({
      tenantId: effectiveTenantId,
      branchId: effectiveBranchId,
      branches,
      docType: 'PURCHASE',
      dateStr: invoiceDate,
      existingNumbers: purchases.map((p) => p.header.invoice_no),
    });
    if (invoiceNo === lastAutoInvoiceNo) {
      setInvoiceNo(nextPreview);
    }
    setLastAutoInvoiceNo(nextPreview);
  }, [effectiveTenantId, effectiveBranchId, invoiceDate, purchases.length]);

  const [supplierName, setSupplierName] = useState(
    preselectedPo?.vendor_name || preselectedVendor || vendors[0]?.vendor_name || ''
  );
  const [selectedPoId, setSelectedPoId] = useState<string>(preselectedPo?.id || '');
  const [supplyState, setSupplyState] = useState<string>(
    preselectedPo?.vendor_state || activeBranchObj?.state || SHOWROOM_STATE
  );
  const [isTaxExempt, setIsTaxExempt] = useState(false);
  const [applyTds, setApplyTds] = useState(false);
  const [showOptionalMeta, setShowOptionalMeta] = useState(false);
  const [remark, setRemark] = useState(preselectedPo ? `Linked to PO ${preselectedPo.po_no}` : '');
  const [manualNo, setManualNo] = useState('');

  const [items, setItems] = useState<PurchaseItem[]>(() => {
    if (preselectedPo) {
      const purity = preselectedPo.purity || 91.6;
      const rate = preselectedPo.expected_rate || base22kRate;
      return [
        recomputeRow({
          ...createEmptyRow(rate, 1),
          item_name: preselectedPo.item_name,
          trans_type: `${preselectedPo.category || 'Gold'} Purchase`,
          qty: preselectedPo.qty || 1,
          gross_wt: preselectedPo.gross_wt || 0,
          purity,
        }),
      ];
    }
    return [createEmptyRow(base22kRate, 1)];
  });

  // Payment fields
  const [byCash, setByCash] = useState<string>('0');
  const [byCheque, setByCheque] = useState<string>('0');
  const [bankName, setBankName] = useState<string>('HDFC Current A/c');

  // Status + Last receipt
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [savedReceipt, setSavedReceipt] = useState<PurchaseRecord | null>(null);

  // Minimal Quick Add Vendor modal (z-[105] portaled above FocusedInputPopup)
  const [showAddVendor, setShowAddVendor] = useState(false);
  const [newVendorName, setNewVendorName] = useState('');
  const [newVendorPhone, setNewVendorPhone] = useState('');
  const [newVendorState, setNewVendorState] = useState(SHOWROOM_STATE);
  const [newVendorGstin, setNewVendorGstin] = useState('');

  const selectedVendorObj = useMemo(
    () => vendors.find((v) => v.vendor_name.toLowerCase() === supplierName.trim().toLowerCase()),
    [vendors, supplierName]
  );

  useEffect(() => {
    if (selectedVendorObj?.state) {
      setSupplyState(selectedVendorObj.state);
    }
  }, [selectedVendorObj]);

  useEffect(() => {
    if (preselectedPo) {
      setSelectedPoId(preselectedPo.id);
      setSupplierName(preselectedPo.vendor_name);
      if (preselectedPo.vendor_state) setSupplyState(preselectedPo.vendor_state);
      const rate = preselectedPo.expected_rate || base22kRate;
      setItems([
        recomputeRow({
          ...createEmptyRow(rate, 1),
          item_name: preselectedPo.item_name,
          trans_type: `${preselectedPo.category || 'Gold'} Purchase`,
          qty: preselectedPo.qty || 1,
          gross_wt: preselectedPo.gross_wt || 0,
          purity: preselectedPo.purity || 91.6,
        }),
      ]);
      setRemark(`Linked to PO ${preselectedPo.po_no}`);
    } else if (preselectedVendor) {
      setSupplierName(preselectedVendor);
    }
  }, [preselectedPo, preselectedVendor, base22kRate]);

  const openVendorPOs = useMemo(
    () =>
      vendorOrders
        .filter((po) => {
          if (po.status === 'Received (Billed)' || po.status === 'Cancelled') return false;
          if (activeBranchId && activeBranchId !== 'all' && po.branch_id && po.branch_id !== 'all') {
            return po.branch_id === activeBranchId;
          }
          return true;
        })
        .sort((a, b) => {
          if (a.status === 'Submitted by Vendor' && b.status !== 'Submitted by Vendor') return -1;
          if (b.status === 'Submitted by Vendor' && a.status !== 'Submitted by Vendor') return 1;
          return 0;
        }),
    [vendorOrders, activeBranchId]
  );

  const applyVendorOrderToForm = (po: VendorOrderRecord) => {
    setSelectedPoId(po.id);
    setSupplierName(po.vendor_name);
    const vObj = vendors.find((v) => v.id === po.vendor_id || v.vendor_name === po.vendor_name);
    if (vObj?.state) setSupplyState(vObj.state);
    else if (po.vendor_state) setSupplyState(po.vendor_state);
    if (po.vendor_invoice_no) setManualNo(po.vendor_invoice_no);

    const dispatchGross = po.vendor_dispatched_wt || po.dispatched_net_wt || po.gross_wt || 0;
    const rate = po.expected_rate || (po.purity >= 99 ? Math.round(base22kRate / 0.916) : base22kRate);
    setItems([
      recomputeRow({
        ...createEmptyRow(rate, 1),
        item_name: po.item_name,
        trans_type: `${po.category || 'Gold'} Purchase`,
        qty: po.qty || 1,
        gross_wt: dispatchGross,
        purity: po.purity || 91.6,
      }),
    ]);
    const qcNote = [
      `Linked to PO ${po.po_no}`,
      po.branch_name ? `Branch: ${po.branch_name}` : '',
      po.courier_awb ? `AWB: ${po.courier_awb}` : '',
    ]
      .filter(Boolean)
      .join(' | ');
    setRemark(qcNote);
    setActiveTab('entry');
    setStatusMessage({
      type: 'success',
      text: `Loaded PO ${po.po_no} (${po.vendor_name}) — verify physical weight (${formatWeight(
        dispatchGross
      )}), stone deduction & HUID QC before saving.`,
    });
  };

  const vendorSearchOptions = useMemo(() => buildVendorOptions(vendors), [vendors]);
  const purchaseItemOptions = useMemo(
    () => buildGlobalItemOptions(stockItems, base22kRate),
    [stockItems, base22kRate]
  );

  const handleRowChange = (idx: number, field: keyof PurchaseItem, value: string | number) => {
    setItems((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        if (field === 'qty') {
          const scaled = scaleLineWeightsOnQtyChange(row, Number(value) || 1);
          return recomputeRow(scaled);
        }
        return recomputeRow({ ...row, [field]: value });
      })
    );
  };

  const handlePresetChange = (idx: number, presetLabel: string) => {
    const preset = METAL_PRESETS.find((m) => m.label === presetLabel);
    if (!preset) return;
    const rate =
      preset.transType.includes('Bullion')
        ? Math.round(base22kRate / 0.916)
        : preset.transType.includes('Silver')
          ? 138
          : preset.purity === 75
            ? Math.round(base22kRate * 0.82)
            : base22kRate;
    setItems((prev) =>
      prev.map((row, i) =>
        i === idx
          ? recomputeRow({
            ...row,
            trans_type: preset.transType,
            purity: preset.purity,
            rate,
          })
          : row
      )
    );
  };

  const handleAddRow = () => {
    setItems((prev) => [...prev, createEmptyRow(base22kRate, prev.length + 1)]);
  };

  const handleRemoveRow = (idx: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const isInterState = useMemo(
    () => isInterStateSupply(supplyState, SHOWROOM_STATE),
    [supplyState]
  );

  const totals = useMemo(() => {
    const validRows = items.filter((r) => r.item_name.trim() || r.gross_wt > 0);
    const totalGross = roundTo(validRows.reduce((s, r) => s + (Number(r.gross_wt) || 0), 0), 3);
    const totalNet = roundTo(validRows.reduce((s, r) => s + (Number(r.net_wt) || 0), 0), 3);
    const totalFine = roundTo(
      validRows.reduce((s, r) => s + (Number(r.fin_plus_wastage) || 0), 0),
      3
    );
    const taxableValue = roundTo(validRows.reduce((s, r) => s + (Number(r.total_amt) || 0), 0), 2);

    const gstPct = isTaxExempt ? 0 : 3.0;
    const tdsPct = applyTds ? 1.0 : 0;
    const taxes = calculateTaxes(taxableValue, isTaxExempt, gstPct, tdsPct, 0, isInterState);

    const netPayable = Math.round(taxableValue + taxes.gstAmt - taxes.tdsAmt);
    const cash = Math.max(0, Number(byCash) || 0);
    const bank = Math.max(0, Number(byCheque) || 0);
    const paidAmount = roundTo(cash + bank, 2);
    const netBalance = roundTo(Math.max(0, netPayable - paidAmount), 2);

    return {
      totalGross,
      totalNet,
      totalFine,
      taxableValue,
      gstPct,
      tdsPct,
      taxes,
      netPayable,
      cash,
      bank,
      paidAmount,
      netBalance,
    };
  }, [items, isTaxExempt, isInterState, applyTds, byCash, byCheque]);

  const handleSaveQuickVendor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVendorName.trim() || !newVendorPhone.trim()) return;
    const allocatedVen = allocateNextDocNumber({
      tenantId: effectiveTenantId,
      docType: 'VENDOR',
      existingNumbers: vendors.map((v) => v.vendor_code),
    });
    const vendor: Vendor = {
      id: `v-${Date.now()}`,
      tenant_id: effectiveTenantId,
      vendor_code: allocatedVen.formattedNo,
      vendor_name: newVendorName.trim(),
      contact_person: newVendorName.trim(),
      phone: newVendorPhone.trim(),
      city: newVendorState.split(' ')[0],
      state: newVendorState,
      gstin: newVendorGstin.trim() || undefined,
      address: `${newVendorState} Bullion & Jewellery Market`,
      vendor_type: 'Wholesaler',
      onboarded_branch_id: effectiveBranchId,
      onboarded_branch_name: activeBranchObj?.shortName || activeBranchObj?.name || 'Head Office',
      allowed_branch_ids: [effectiveBranchId],
      portal_access_enabled: true,
      opening_balance_cash: 0,
      balance_type: 'Cr',
      status: 'Active',
      created_at: new Date().toISOString(),
    };
    onSaveVendor?.(vendor);
    setSupplierName(vendor.vendor_name);
    setSupplyState(vendor.state);
    setNewVendorName('');
    setNewVendorPhone('');
    setNewVendorGstin('');
    setShowAddVendor(false);
    setStatusMessage({
      type: 'success',
      text: `Vendor "${vendor.vendor_name}" created and selected.`,
    });
  };

  const handleSubmitBill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierName.trim()) {
      setStatusMessage({ type: 'error', text: 'Please select or create a Vendor first.' });
      return;
    }
    const validLines = items.filter((r) => r.item_name.trim() && r.gross_wt > 0);
    if (validLines.length === 0) {
      setStatusMessage({
        type: 'error',
        text: 'Add at least one ornament with Item Name and Gross Weight > 0.',
      });
      return;
    }

    const allocatedPur = allocateNextDocNumber({
      tenantId: effectiveTenantId,
      branchId: effectiveBranchId,
      branches,
      docType: 'PURCHASE',
      dateStr: invoiceDate,
      existingNumbers: purchases.map((p) => p.header.invoice_no),
    });
    const finalPurchaseNo =
      !invoiceNo.trim() || invoiceNo.trim() === lastAutoInvoiceNo
        ? allocatedPur.formattedNo
        : invoiceNo.trim();

    const record: PurchaseRecord = {
      id: `pur-${Date.now()}`,
      tenant_id: effectiveTenantId,
      branch_id: effectiveBranchId,
      header: {
        supplier_name: supplierName.trim(),
        remark: remark.trim(),
        payment_mode: totals.netBalance > 0 ? 'Credit' : 'Cash',
        invoice_prefix: finalPurchaseNo.split('/')[0] || 'PUR',
        manual_no: manualNo.trim(),
        invoice_date: invoiceDate,
        invoice_no: finalPurchaseNo,
        state: supplyState,
        gst_not_required: isTaxExempt,
        weightwise: true,
      },
      items: validLines,
      payment: {
        by_cash: totals.cash,
        payment_type: totals.bank > 0 ? 'NEFT / RTGS' : totals.cash > 0 ? 'Cash' : 'Credit',
        by_cheque: totals.bank,
        bank_name: bankName,
        cheque_no: '',
        cheque_date: invoiceDate,
        details: selectedPoId ? `Against PO (${selectedPoId})` : 'Standard Purchase Inward',
        gst_pct: isInterState ? 0 : totals.taxes.cgstPct,
        hgst_pct: isInterState ? 0 : totals.taxes.sgstPct,
        mgst_pct: isInterState ? totals.taxes.igstPct : 0,
        tds_pct: totals.tdsPct,
        gst_amt: isInterState ? 0 : totals.taxes.cgstAmt,
        hgst_amt: isInterState ? 0 : totals.taxes.sgstAmt,
        mgst_amt: isInterState ? totals.taxes.igstAmt : 0,
        tds_amt: totals.taxes.tdsAmt,
        purchase_amt: totals.taxableValue,
        discount: 0,
        sales_amt: 0,
        bill_amount: totals.netPayable,
        sub_tax: totals.taxes.gstAmt,
        tcs_tax_pct: 0,
        tcs_tax_amt: 0,
        paid_amount: totals.paidAmount,
        net_balance: totals.netBalance,
      },
      created_at: new Date().toISOString(),
    };

    onSavePurchase?.(record, selectedPoId || undefined);
    setSavedReceipt(record);
    setStatusMessage({
      type: 'success',
      text: `Purchase Bill ${record.header.invoice_no} saved (${formatCurrency(
        record.payment.bill_amount
      )}) — Ready Stock, Vendor Ledger & Input GST ITC updated!`,
    });

    const nextPreviewAfterSave = previewNextDocNumber({
      tenantId: effectiveTenantId,
      branchId: effectiveBranchId,
      branches,
      docType: 'PURCHASE',
      dateStr: invoiceDate,
      existingNumbers: [...purchases.map((p) => p.header.invoice_no), finalPurchaseNo],
    });
    setInvoiceNo(nextPreviewAfterSave);
    setLastAutoInvoiceNo(nextPreviewAfterSave);
    setSelectedPoId('');
    setItems([createEmptyRow(base22kRate, 1)]);
    setByCash('0');
    setByCheque('0');
    setRemark('');
    setManualNo('');
  };

  // Theme tokens (White / Dark only)
  const subSurface = isDark ? 'bg-[#121a2d] border-white/10' : 'bg-slate-50 border-slate-200';
  const inputCls = isDark
    ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 focus:border-rose-500'
    : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-rose-600';
  const labelCls = `text-[11px] font-semibold uppercase tracking-wide ${isDark ? 'text-slate-300' : 'text-slate-600'
    }`;

  return (
    <div className="space-y-3.5 text-xs">
      {/* Top Toolbar: Tabs + GST Mode Pill */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-500/20">
        <div className="flex items-center gap-1.5">
          {[
            { id: 'entry', label: 'New Purchase Bill' },
            { id: 'pos', label: `Open Vendor POs (${openVendorPOs.length})` },
            { id: 'register', label: `Purchase Register (${purchases.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as typeof activeTab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${activeTab === t.id
                ? 'bg-[#871246] text-white shadow'
                : isDark
                  ? 'bg-white/5 text-slate-300 hover:bg-white/10'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-[11px]">
          <span
            className={`px-2.5 py-1 rounded-full font-semibold ${isTaxExempt
              ? 'bg-slate-500/15 text-slate-400'
              : isInterState
                ? 'bg-amber-500/15 text-amber-400'
                : 'bg-emerald-500/15 text-emerald-500'
              }`}
          >
            {isTaxExempt
              ? 'URD / Tax Exempt'
              : isInterState
                ? 'Inter-State IGST 3.0%'
                : 'Intra-State CGST 1.5% + SGST 1.5%'}
          </span>
          {onNavigateToBarcode && (
            <button
              type="button"
              onClick={onNavigateToBarcode}
              className={`px-2.5 py-1 rounded-lg border font-semibold inline-flex items-center gap-1 ${isDark
                ? 'border-white/15 hover:bg-white/10 text-amber-300'
                : 'border-slate-300 hover:bg-slate-100 text-rose-700'
                }`}
            >
              <Barcode className="w-3.5 h-3.5" /> Barcode Studio (F3)
            </button>
          )}
        </div>
      </div>

      {/* Feedback Banner */}
      {statusMessage && (
        <div
          className={`px-3.5 py-2 rounded-lg text-xs font-medium flex items-center justify-between border ${statusMessage.type === 'success'
            ? isDark
              ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-300'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            : isDark
              ? 'bg-rose-950/60 border-rose-700/60 text-rose-300'
              : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
        >
          <span className="flex items-center gap-2">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            {statusMessage.text}
          </span>
          <button type="button" onClick={() => setStatusMessage(null)}>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* TAB 1: MINIMAL PURCHASE ENTRY */}
      {activeTab === 'entry' && (
        <form onSubmit={handleSubmitBill} className="space-y-3.5">
          {/* Required Header Strip */}
          <div className={`p-3.5 rounded-xl border grid grid-cols-1 sm:grid-cols-12 gap-3 ${subSurface}`}>
            <div className="sm:col-span-4">
              <div className="flex items-center justify-between mb-1">
                <label className={labelCls}>* Vendor / Supplier</label>
                <button
                  type="button"
                  onClick={() => setShowAddVendor(true)}
                  className="text-[11px] font-bold text-rose-500 hover:underline flex items-center gap-0.5 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Quick Vendor
                </button>
              </div>
              <SmartAutocompleteInput
                value={supplierName}
                onChange={(val) => {
                  setSupplierName(val);
                  const exact = vendors.find((v) => v.vendor_name.toLowerCase() === val.trim().toLowerCase());
                  if (exact?.state) setSupplyState(exact.state);
                }}
                options={vendorSearchOptions}
                onSelect={(opt) => {
                  const v = opt.data;
                  setSupplierName(v.vendor_name);
                  if (v.state) setSupplyState(v.state);
                }}
                placeholder="Search vendor name, phone or code & Enter..."
                required={true}
                showSearchIcon={true}
                clearButton={true}
                className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-medium outline-none ${inputCls}`}
              />
            </div>

            <div className="sm:col-span-2">
              <label className={`block mb-1 ${labelCls}`}>* Supplier Bill No</label>
              <input
                type="text"
                value={invoiceNo}
                onChange={(e) => setInvoiceNo(e.target.value)}
                required
                className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-semibold outline-none ${inputCls}`}
              />
            </div>

            <div className="sm:col-span-2">
              <label className={`block mb-1 ${labelCls}`}>* Bill Date</label>
              <input
                type="date"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                required
                className={`w-full rounded-lg border px-2 py-1.5 text-xs outline-none ${inputCls}`}
              />
            </div>

            <div className="sm:col-span-2">
              <label className={`block mb-1 ${labelCls}`}>Supply State</label>
              <select
                value={supplyState}
                onChange={(e) => setSupplyState(e.target.value)}
                className={`w-full rounded-lg border px-2 py-1.5 text-xs outline-none ${inputCls}`}
              >
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 flex flex-col justify-end gap-1.5">
              <label className="flex items-center gap-1.5 text-[11px] font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={isTaxExempt}
                  onChange={(e) => setIsTaxExempt(e.target.checked)}
                  className="rounded accent-rose-600"
                />
                URD / Tax Exempt
              </label>
              <button
                type="button"
                onClick={() => setShowOptionalMeta((s) => !s)}
                className={`text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${isDark ? 'text-amber-300' : 'text-rose-700'
                  }`}
              >
                {showOptionalMeta ? (
                  <ChevronUp className="w-3 h-3" />
                ) : (
                  <ChevronDown className="w-3 h-3" />
                )}
                Link PO / TDS
              </button>
            </div>

            {showOptionalMeta && (
              <div className="sm:col-span-12 pt-2.5 mt-1 border-t border-slate-500/20 grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className={`block mb-1 ${labelCls}`}>Load Open Vendor PO</label>
                  <select
                    value={selectedPoId}
                    onChange={(e) => {
                      const found = openVendorPOs.find((p) => p.id === e.target.value);
                      if (found) applyVendorOrderToForm(found);
                      else setSelectedPoId('');
                    }}
                    className={`w-full rounded-lg border px-2 py-1.5 text-xs outline-none ${inputCls}`}
                  >
                    <option value="">-- Optional: Link PO --</option>
                    {openVendorPOs.map((po) => (
                      <option key={po.id} value={po.id}>
                        {po.po_no} • {po.vendor_name} ({po.item_name})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={`block mb-1 ${labelCls}`}>Supplier Challan / Manual #</label>
                  <input
                    type="text"
                    value={manualNo}
                    onChange={(e) => setManualNo(e.target.value)}
                    placeholder="Optional slip number"
                    className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${inputCls}`}
                  />
                </div>
                <div>
                  <label className={`block mb-1 ${labelCls}`}>Remarks</label>
                  <input
                    type="text"
                    value={remark}
                    onChange={(e) => setRemark(e.target.value)}
                    placeholder="Lot verification notes"
                    className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${inputCls}`}
                  />
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex items-center gap-1.5 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={applyTds}
                      onChange={(e) => setApplyTds(e.target.checked)}
                      className="rounded accent-rose-600"
                    />
                    Apply TDS 1%
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* Ornament Line Grid */}
          <div className={`rounded-xl border overflow-hidden ${subSurface}`}>
            <div className="px-3.5 py-2 border-b border-slate-500/20 flex items-center justify-between">
              <span className="text-xs font-bold">Purchased Ornaments &amp; Bullion Lots</span>
              <button
                type="button"
                onClick={handleAddRow}
                className="px-2.5 py-1 rounded-lg bg-[#871246] hover:bg-[#6e0e39] text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Lot
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead
                  className={`text-[10px] uppercase border-b ${isDark ? 'bg-[#0b1222] border-white/10 text-slate-400' : 'bg-slate-100 border-slate-200 text-slate-600'
                    }`}
                >
                  <tr>
                    <th className="px-2.5 py-2">* Item / Ornament</th>
                    <th className="px-2 py-2">Category</th>
                    <th className="px-1.5 py-2 w-14 text-right">Qty</th>
                    <th className="px-1.5 py-2 w-20 text-right">* Gross(g)</th>
                    <th className="px-1.5 py-2 w-16 text-right">Less(g)</th>
                    <th className="px-2 py-2 w-18 text-right">Net(g)</th>
                    <th className="px-1.5 py-2 w-16 text-right">Wast%</th>
                    <th className="px-2 py-2 w-18 text-right">Fine(g)</th>
                    <th className="px-1.5 py-2 w-20 text-right">Rate/g</th>
                    <th className="px-1.5 py-2 w-20">HUID</th>
                    <th className="px-2.5 py-2 w-24 text-right">Taxable ₹</th>
                    <th className="px-1.5 py-2 w-8"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-500/15">
                  {items.map((row, idx) => (
                    <tr key={row.id}>
                      <td className="px-2 py-1.5">
                        <SmartAutocompleteInput
                          value={row.item_name}
                          onChange={(val) => handleRowChange(idx, 'item_name', val)}
                          options={purchaseItemOptions}
                          onSelect={(opt) => {
                            const p = opt.data;
                            const transType =
                              p.category === 'Silver'
                                ? 'Silver Purchase'
                                : p.category === 'Diamond'
                                ? 'Diamond Purchase'
                                : p.purity >= 99
                                ? 'Bullion Purchase'
                                : 'Gold Purchase';
                            setItems((prev) =>
                              prev.map((r, i) =>
                                i === idx
                                  ? recomputeRow({
                                      ...r,
                                      trans_type: transType,
                                      item_name: p.name,
                                      gross_wt: p.grossWt || r.gross_wt,
                                      black_b: p.blackBeats ?? r.black_b,
                                      stone_wt: p.stoneWt ?? r.stone_wt,
                                      purity: p.purity || r.purity,
                                      rate: p.ratePerGm || r.rate,
                                      wastage_pct: p.wastagePct ?? r.wastage_pct,
                                      huid: p.huid || r.huid,
                                    })
                                  : r
                              )
                            );
                          }}
                          placeholder="e.g. 22K Kasu Mala / search..."
                          className={`w-full min-w-[165px] rounded border px-2 py-1 text-xs outline-none ${inputCls}`}
                        />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <select
                          value={
                            METAL_PRESETS.find(
                              (m) => m.transType === row.trans_type && m.purity === row.purity
                            )?.label || '22K Gold (916)'
                          }
                          onChange={(e) => handlePresetChange(idx, e.target.value)}
                          className={`rounded border px-1.5 py-1 text-[11px] outline-none ${inputCls}`}
                        >
                          {METAL_PRESETS.map((m) => (
                            <option key={m.label} value={m.label}>
                              {m.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-1.5 py-1.5 w-14">
                        <input
                          type="number"
                          min={1}
                          value={row.qty}
                          onChange={(e) =>
                            handleRowChange(idx, 'qty', Math.max(1, parseInt(e.target.value) || 1))
                          }
                          className={`w-full rounded border px-1.5 py-1 text-xs text-right outline-none ${inputCls}`}
                        />
                      </td>
                      <td className="px-1.5 py-1.5 w-20">
                        <input
                          type="number"
                          step="0.001"
                          value={row.gross_wt || ''}
                          onChange={(e) =>
                            handleRowChange(idx, 'gross_wt', parseFloat(e.target.value) || 0)
                          }
                          placeholder="0.000"
                          className={`w-full rounded border px-1.5 py-1 text-xs text-right font-semibold outline-none ${inputCls}`}
                        />
                      </td>
                      <td className="px-1.5 py-1.5 w-16">
                        <input
                          type="number"
                          step="0.001"
                          value={row.stone_wt || ''}
                          onChange={(e) =>
                            handleRowChange(idx, 'stone_wt', parseFloat(e.target.value) || 0)
                          }
                          placeholder="0"
                          className={`w-full rounded border px-1.5 py-1 text-xs text-right outline-none ${inputCls}`}
                        />
                      </td>
                      <td className="px-2 py-1.5 w-18 text-right font-semibold tabular-nums">
                        {row.net_wt.toFixed(3)}
                      </td>
                      <td className="px-1.5 py-1.5 w-16">
                        <input
                          type="number"
                          step="0.1"
                          value={row.wastage_pct}
                          onChange={(e) =>
                            handleRowChange(idx, 'wastage_pct', parseFloat(e.target.value) || 0)
                          }
                          className={`w-full rounded border px-1 py-1 text-xs text-right outline-none ${inputCls}`}
                        />
                      </td>
                      <td className="px-2 py-1.5 w-18 text-right text-amber-500 font-semibold tabular-nums">
                        {row.fin_plus_wastage.toFixed(3)}
                      </td>
                      <td className="px-1.5 py-1.5 w-20">
                        <input
                          type="number"
                          value={row.rate}
                          onChange={(e) =>
                            handleRowChange(idx, 'rate', parseFloat(e.target.value) || 0)
                          }
                          className={`w-full rounded border px-1.5 py-1 text-xs text-right outline-none ${inputCls}`}
                        />
                      </td>
                      <td className="px-1.5 py-1.5 w-20">
                        <input
                          type="text"
                          maxLength={8}
                          value={row.huid || ''}
                          onChange={(e) => handleRowChange(idx, 'huid', e.target.value.toUpperCase())}
                          placeholder="HUID"
                          className={`w-full rounded border px-1.5 py-1 text-xs uppercase outline-none ${inputCls}`}
                        />
                      </td>
                      <td className="px-2.5 py-1.5 w-24 text-right font-bold tabular-nums whitespace-nowrap">
                        {formatCurrency(row.total_amt)}
                      </td>
                      <td className="px-1.5 py-1.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(idx)}
                          disabled={items.length <= 1}
                          className="p-1 text-slate-400 hover:text-rose-500 disabled:opacity-30"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Inline GST ITC & Payment Settlement */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            <div className={`lg:col-span-6 p-3.5 rounded-xl border space-y-2 ${subSurface}`}>
              <div className="flex items-center justify-between font-bold">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  Input GST ITC &amp; Weight Audit
                </span>
                <span className="text-[11px] font-semibold text-amber-500">
                  Net: {formatWeight(totals.totalNet)} • Fine+W: {formatWeight(totals.totalFine)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-y-1.5 pt-1 border-t border-slate-500/15">
                <span className="opacity-75">Taxable Value:</span>
                <span className="text-right font-semibold">{formatCurrency(totals.taxableValue)}</span>

                {isTaxExempt ? (
                  <>
                    <span className="opacity-75">Input GST:</span>
                    <span className="text-right font-semibold">Exempt (₹0)</span>
                  </>
                ) : isInterState ? (
                  <>
                    <span className="opacity-75">IGST @ 3.0% (Input ITC):</span>
                    <span className="text-right font-semibold text-emerald-500">
                      +{formatCurrency(totals.taxes.igstAmt)}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="opacity-75">CGST 1.5% + SGST 1.5% (ITC):</span>
                    <span className="text-right font-semibold text-emerald-500">
                      +{formatCurrency(totals.taxes.cgstAmt)} + {formatCurrency(totals.taxes.sgstAmt)}
                    </span>
                  </>
                )}

                {applyTds && (
                  <>
                    <span className="opacity-75">TDS Deducted (1%):</span>
                    <span className="text-right font-semibold text-rose-500">
                      -{formatCurrency(totals.taxes.tdsAmt)}
                    </span>
                  </>
                )}

                <span className="font-bold text-sm pt-1 border-t border-slate-500/20">
                  Net Payable Bill:
                </span>
                <span className="text-right font-bold text-base text-[#d9467e] pt-1 border-t border-slate-500/20">
                  {formatCurrency(totals.netPayable)}
                </span>
              </div>
            </div>

            <div className={`lg:col-span-6 p-3.5 rounded-xl border space-y-2.5 ${subSurface}`}>
              <div className="flex items-center justify-between">
                <span className="font-bold">Settlement &amp; Auto-Vault Posting</span>
                <button
                  type="button"
                  onClick={() => {
                    setByCheque(String(totals.netPayable));
                    setByCash('0');
                  }}
                  className="text-[11px] font-semibold text-rose-500 hover:underline cursor-pointer"
                >
                  Pay Full via Bank
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className={`block mb-1 ${labelCls}`}>Cash Paid (₹)</label>
                  <input
                    type="number"
                    value={byCash}
                    onChange={(e) => setByCash(e.target.value)}
                    className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-semibold outline-none ${inputCls}`}
                  />
                </div>
                <div>
                  <label className={`block mb-1 ${labelCls}`}>Bank / NEFT (₹)</label>
                  <input
                    type="number"
                    value={byCheque}
                    onChange={(e) => setByCheque(e.target.value)}
                    className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-semibold outline-none ${inputCls}`}
                  />
                </div>
                <div>
                  <label className={`block mb-1 ${labelCls}`}>Bank Account</label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${inputCls}`}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-500/15">
                <p className="text-[11px] opacity-80">
                  Balance Unpaid (Vendor Cr):{' '}
                  <strong className={totals.netBalance > 0 ? 'text-amber-500' : 'text-emerald-500'}>
                    {formatCurrency(totals.netBalance)}
                  </strong>
                </p>

                <div className="flex items-center gap-2">
                  {savedReceipt && (
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${isDark
                        ? 'border-white/15 hover:bg-white/10 text-slate-200'
                        : 'border-slate-300 hover:bg-slate-100 text-slate-700'
                        }`}
                    >
                      <Printer className="w-3.5 h-3.5" /> Print Last
                    </button>
                  )}
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#871246] hover:bg-[#6e0e39] text-white text-xs font-bold shadow flex items-center gap-1.5 cursor-pointer"
                  >
                    <PackageCheck className="w-4 h-4" />
                    Save Purchase &amp; Stock Inward
                  </button>
                </div>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* TAB 2: OPEN VENDOR POs */}
      {activeTab === 'pos' && (
        <div className={`rounded-xl border overflow-hidden ${subSurface}`}>
          <div className="px-3.5 py-2.5 border-b border-slate-500/20 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-bold block">Open Vendor Purchase Orders ({openVendorPOs.length})</span>
              <span className="text-[11px] opacity-70">
                Raise PO with auto pre-filled Vendor details, send WhatsApp portal link, or convert into Purchase Bill.
              </span>
            </div>
            {onSaveVendorOrder && vendors.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setEditingSharePo(null);
                  setShowRaisePoModal(true);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#871246] hover:bg-[#6e0e39] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Raise Vendor PO &amp; Send Link</span>
              </button>
            )}
          </div>
          {openVendorPOs.length === 0 ? (
            <div className="p-8 text-center text-xs opacity-65">
              No pending Vendor Purchase Orders. Click &quot;Raise Vendor PO &amp; Send Link&quot; above to create one.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead
                  className={`text-[10px] uppercase border-b ${isDark ? 'bg-[#0b1222] border-white/10 text-slate-400' : 'bg-slate-100 border-slate-200'
                    }`}
                >
                  <tr>
                    <th className="px-3 py-2">PO #</th>
                    <th className="px-3 py-2">Vendor</th>
                    <th className="px-3 py-2">Ornament</th>
                    <th className="px-3 py-2 text-right">Expected Gross Wt</th>
                    <th className="px-3 py-2">Expected Date</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-500/15">
                  {openVendorPOs.map((po) => (
                    <tr key={po.id}>
                      <td className="px-3 py-2 font-bold">
                        <div>{po.po_no}</div>
                        <div className="flex flex-wrap items-center gap-1 mt-0.5">
                          {po.branch_name && (
                            <span className="px-1.5 py-0.2 rounded bg-slate-500/15 text-[9.5px] font-semibold">
                              {po.branch_name}
                            </span>
                          )}
                          {po.raised_by === 'Vendor' && (
                            <span className="text-[9.5px] font-semibold text-sky-400">Vendor Submitted</span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2 font-medium">
                        <div>{po.vendor_name}</div>
                        {po.vendor_phone && (
                          <div className="text-[10px] font-mono opacity-65">{po.vendor_phone}</div>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <div>{po.item_name}</div>
                        {(po.vendor_invoice_no || po.courier_awb) && (
                          <div className="text-[10px] text-emerald-500 font-mono">
                            {po.vendor_invoice_no ? `Inv: ${po.vendor_invoice_no}` : 'Dispatch'} ({formatWeight(po.vendor_dispatched_wt || po.dispatched_net_wt || po.gross_wt)})
                            {po.courier_awb ? ` • AWB ${po.courier_awb}` : ''}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold">
                        {formatWeight(po.vendor_dispatched_wt || po.dispatched_net_wt || po.gross_wt)}
                      </td>
                      <td className="px-3 py-2">{po.expected_date}</td>
                      <td className="px-3 py-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${po.status === 'Submitted by Vendor'
                            ? 'bg-sky-500/15 text-sky-400'
                            : po.status === 'Accepted by Vendor'
                              ? 'bg-emerald-500/15 text-emerald-500'
                              : 'bg-amber-500/15 text-amber-500'
                            }`}
                        >
                          {po.status}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right space-x-1.5 whitespace-nowrap">
                        {onSaveVendorOrder && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSharePo(po);
                              setShowRaisePoModal(true);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            title="Send PO Portal Link on WhatsApp"
                          >
                            <Send className="w-3 h-3" />
                            <span>WhatsApp Link</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => applyVendorOrderToForm(po)}
                          className="px-3 py-1 rounded-lg bg-[#871246] hover:bg-[#6e0e39] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Receive into Bill
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PURCHASE REGISTER */}
      {activeTab === 'register' && (
        <div className={`rounded-xl border overflow-hidden ${subSurface}`}>
          <div className="px-3.5 py-2.5 border-b border-slate-500/20 flex items-center justify-between">
            <span className="font-bold flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-rose-500" />
              Purchase &amp; Input ITC History
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead
                className={`text-[10px] uppercase border-b ${isDark ? 'bg-[#0b1222] border-white/10 text-slate-400' : 'bg-slate-100 border-slate-200'
                  }`}
              >
                <tr>
                  <th className="px-3 py-2">Bill No</th>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Vendor</th>
                  <th className="px-3 py-2 text-right">Net Wt</th>
                  <th className="px-3 py-2 text-right">Taxable</th>
                  <th className="px-3 py-2 text-right">GST (ITC)</th>
                  <th className="px-3 py-2 text-right">Bill Total</th>
                  <th className="px-3 py-2 text-right">Unpaid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-500/15">
                {purchases.map((p) => {
                  const netSum = p.items.reduce((s, it) => s + (it.net_wt || 0), 0);
                  const gstTotal =
                    (p.payment.gst_amt || 0) +
                    (p.payment.hgst_amt || 0) +
                    (p.payment.mgst_amt || 0);
                  return (
                    <tr key={p.id}>
                      <td className="px-3 py-2 font-bold">{p.header.invoice_no}</td>
                      <td className="px-3 py-2">{p.header.invoice_date}</td>
                      <td className="px-3 py-2 font-medium">{p.header.supplier_name}</td>
                      <td className="px-3 py-2 text-right">{formatWeight(netSum)}</td>
                      <td className="px-3 py-2 text-right">
                        {formatCurrency(p.payment.purchase_amt)}
                      </td>
                      <td className="px-3 py-2 text-right text-emerald-500 font-semibold">
                        {formatCurrency(gstTotal)}
                      </td>
                      <td className="px-3 py-2 text-right font-bold">
                        {formatCurrency(p.payment.bill_amount)}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <span
                          className={
                            p.payment.net_balance > 0
                              ? 'text-amber-500 font-semibold'
                              : 'text-emerald-500'
                          }
                        >
                          {formatCurrency(p.payment.net_balance)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Minimal 4-Field Quick Add Vendor Modal */}
      {showAddVendor &&
        createPortal(
          <div
            className="fixed inset-0 z-[105] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
            onClick={() => setShowAddVendor(false)}
          >
            <form
              onSubmit={handleSaveQuickVendor}
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-md rounded-xl border shadow-2xl overflow-hidden ${isDark
                ? 'bg-[#0b1324] border-white/20 text-white'
                : 'bg-white border-slate-200 text-slate-900'
                }`}
            >
              <div className="bg-[#871246] text-white px-4 py-3 flex items-center justify-between">
                <h3 className="text-xs font-bold">Quick Add Registered Vendor</h3>
                <button type="button" onClick={() => setShowAddVendor(false)}>
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 space-y-3">
                <div>
                  <label className={`block mb-1 ${labelCls}`}>* Supplier / Firm Name</label>
                  <input
                    type="text"
                    required
                    value={newVendorName}
                    onChange={(e) => setNewVendorName(e.target.value)}
                    placeholder="e.g. Zaveri Bullion & Chains"
                    className={`w-full rounded-lg border px-3 py-1.5 text-xs outline-none ${inputCls}`}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={`block mb-1 ${labelCls}`}>* Phone / WhatsApp</label>
                    <input
                      type="text"
                      required
                      value={newVendorPhone}
                      onChange={(e) => setNewVendorPhone(e.target.value)}
                      placeholder="9820011223"
                      className={`w-full rounded-lg border px-3 py-1.5 text-xs outline-none ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className={`block mb-1 ${labelCls}`}>* State</label>
                    <select
                      value={newVendorState}
                      onChange={(e) => setNewVendorState(e.target.value)}
                      className={`w-full rounded-lg border px-2 py-1.5 text-xs outline-none ${inputCls}`}
                    >
                      {INDIAN_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className={`block mb-1 ${labelCls}`}>GSTIN (Optional)</label>
                  <input
                    type="text"
                    value={newVendorGstin}
                    onChange={(e) => setNewVendorGstin(e.target.value.toUpperCase())}
                    placeholder="27AAAAA0000A1Z5"
                    className={`w-full rounded-lg border px-3 py-1.5 text-xs uppercase outline-none ${inputCls}`}
                  />
                </div>
              </div>
              <div
                className={`px-4 py-2.5 border-t flex justify-end gap-2 ${isDark ? 'border-white/10 bg-[#121a2d]' : 'border-slate-200 bg-slate-50'
                  }`}
              >
                <button
                  type="button"
                  onClick={() => setShowAddVendor(false)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${isDark ? 'border-white/20 text-slate-300' : 'border-slate-300 text-slate-700'
                    }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-[#871246] hover:bg-[#6e0e39] text-white text-xs font-bold cursor-pointer"
                >
                  Save &amp; Select
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Raise / Share Vendor PO with WhatsApp Portal Link */}
      {onSaveVendorOrder && (
        <RaiseVendorPoModal
          isOpen={showRaisePoModal}
          onClose={() => {
            setShowRaisePoModal(false);
            setEditingSharePo(null);
          }}
          vendors={vendors}
          gold24kRate={gold24kCalc}
          gold22kRate={base22kRate}
          silverRate={silverRate}
          existingPoCount={vendorOrders.length}
          existingPoNumbers={vendorOrders.map((o) => o.po_no)}
          branches={branches}
          activeBranchId={effectiveBranchId}
          tenantId={effectiveTenantId}
          tenantSlug={tenantSlug}
          companyName={companyName}
          preselectedVendor={selectedVendorObj || null}
          existingPo={editingSharePo}
          onSavePo={(po) => {
            onSaveVendorOrder(po);
            setStatusMessage({
              type: 'success',
              text: `PO ${po.po_no} (${po.vendor_name}) ready — WhatsApp link prepared for ${po.whatsapp_sent_to || po.vendor_phone || 'vendor'}.`,
            });
          }}
          onPreviewVendorPortal={onPreviewVendorPortal}
        />
      )}
    </div>
  );
};
