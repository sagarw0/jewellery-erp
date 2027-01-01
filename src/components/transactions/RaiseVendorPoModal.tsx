import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  ClipboardList,
  Send,
  Copy,
  Check,
  Building2,
  Phone,
  ExternalLink,
  CheckCircle2,
  Save,
} from 'lucide-react';
import { BranchId, BranchInfo, Vendor, VendorOrderRecord, VendorProduct } from '../../types/erp';
import { useTheme } from '../../context/ThemeContext';
import { formatCurrency, formatWeight, roundTo } from '../../utils/calculations';
import {
  buildPartnerPortalLink,
  buildVendorPoWhatsAppUrl,
  normalizeMobile10,
} from '../../utils/partnerLinks';
import { INITIAL_BRANCHES } from '../../utils/branchEngine';
import { getVendorRegisteredBranches, isVendorAuthorizedForBranch } from '../../utils/vendorStockMonitor';
import { allocateNextDocNumber, previewNextDocNumber } from '../../utils/sequenceEngine';

export interface RaiseVendorPoModalProps {
  isOpen: boolean;
  onClose: () => void;
  vendors: Vendor[];
  gold24kRate: number;
  gold22kRate: number;
  silverRate?: number;
  existingPoCount?: number;
  existingPoNumbers?: string[];
  branches?: BranchInfo[];
  activeBranchId?: BranchId;
  tenantId?: string;
  tenantSlug?: string;
  companyName?: string;
  preselectedVendor?: Vendor | null;
  existingPo?: VendorOrderRecord | null;
  prefillProduct?: VendorProduct | null;
  onSavePo: (po: VendorOrderRecord) => void;
  onPreviewVendorPortal?: (vendor: Vendor, po: VendorOrderRecord) => void;
}

const inferVendorPreset = (
  vendor: Vendor | undefined,
  gold24kRate: number,
  gold22kRate: number,
  silverRate: number
) => {
  const vType = vendor?.vendor_type || 'Wholesaler';
  if (vType === 'Bullion Dealer') {
    return { category: 'Bullion', purity: 99.9, rate: gold24kRate || 11721 };
  }
  if (vType === 'Silver Artisan') {
    return { category: 'Silver', purity: 99.9, rate: silverRate || 135.5 };
  }
  if (vType === 'Diamond Merchant') {
    return { category: 'Diamond', purity: 75.0, rate: Math.round((gold22kRate || 10736) * 0.82) };
  }
  return { category: 'Gold', purity: 91.6, rate: gold22kRate || 10736 };
};

export const RaiseVendorPoModal: React.FC<RaiseVendorPoModalProps> = ({
  isOpen,
  onClose,
  vendors,
  gold24kRate,
  gold22kRate,
  silverRate = 135.5,
  existingPoCount = 1,
  existingPoNumbers = [],
  branches = INITIAL_BRANCHES,
  activeBranchId = 'all',
  tenantId,
  tenantSlug,
  companyName = 'Demo jewelers',
  preselectedVendor = null,
  existingPo = null,
  prefillProduct = null,
  onSavePo,
  onPreviewVendorPortal,
}) => {
  const { isDark } = useTheme();

  const initialVendor = useMemo(() => {
    if (existingPo) {
      return (
        vendors.find((v) => v.id === existingPo.vendor_id || v.vendor_name === existingPo.vendor_name) ||
        vendors[0]
      );
    }
    return preselectedVendor || vendors[0];
  }, [existingPo, preselectedVendor, vendors]);

  const [vendorId, setVendorId] = useState<string>(initialVendor?.id || '');
  const [poBranchId, setPoBranchId] = useState<string>(() =>
    existingPo?.branch_id ||
    (activeBranchId && activeBranchId !== 'all' ? String(activeBranchId) : '') ||
    String(initialVendor?.onboarded_branch_id || branches[0]?.id || 'mumbai')
  );
  const [phoneLookup, setPhoneLookup] = useState<string>('');
  const [whatsappNumber, setWhatsappNumber] = useState<string>(
    existingPo?.whatsapp_sent_to || existingPo?.vendor_phone || initialVendor?.phone || ''
  );

  const selectedVendor = useMemo(
    () => vendors.find((v) => v.id === vendorId) || initialVendor,
    [vendors, vendorId, initialVendor]
  );

  const defaultPreset = useMemo(
    () => inferVendorPreset(selectedVendor, gold24kRate, gold22kRate, silverRate),
    [selectedVendor, gold24kRate, gold22kRate, silverRate]
  );

  const [itemName, setItemName] = useState<string>(existingPo?.item_name || '');
  const [category, setCategory] = useState<string>(existingPo?.category || defaultPreset.category);
  const [qty, setQty] = useState<number>(existingPo?.qty || 1);
  const [grossWt, setGrossWt] = useState<number>(existingPo?.gross_wt || 25);
  const [purity, setPurity] = useState<number>(existingPo?.purity || defaultPreset.purity);
  const [expectedRate, setExpectedRate] = useState<number>(
    existingPo?.expected_rate || defaultPreset.rate
  );
  const [expectedDate, setExpectedDate] = useState<string>(() => {
    if (existingPo?.expected_date) return existingPo.expected_date;
    const d = new Date();
    d.setDate(d.getDate() + 5);
    return d.toISOString().split('T')[0];
  });
  const [notes, setNotes] = useState<string>(existingPo?.notes || '');
  const [savedPo, setSavedPo] = useState<VendorOrderRecord | null>(existingPo);
  const [copied, setCopied] = useState(false);

  // Sync defaults when selectedVendor changes for a fresh PO
  useEffect(() => {
    if (!isOpen) return;
    if (existingPo) {
      setVendorId(existingPo.vendor_id || initialVendor?.id || '');
      setWhatsappNumber(
        existingPo.whatsapp_sent_to || existingPo.vendor_phone || initialVendor?.phone || ''
      );
      setItemName(existingPo.item_name);
      setCategory(existingPo.category);
      setQty(existingPo.qty);
      setGrossWt(existingPo.gross_wt);
      setPurity(existingPo.purity);
      setExpectedRate(existingPo.expected_rate);
      setExpectedDate(existingPo.expected_date);
      setNotes(existingPo.notes || '');
      setSavedPo(existingPo);
      return;
    }
    const v = preselectedVendor || vendors[0];
    if (v) {
      setVendorId(v.id);
      setWhatsappNumber(v.phone || '');
      const preset = inferVendorPreset(v, gold24kRate, gold22kRate, silverRate);
      setCategory(preset.category);
      setPurity(preset.purity);
      setExpectedRate(preset.rate);
      const prefBr =
        activeBranchId && activeBranchId !== 'all' && isVendorAuthorizedForBranch(v, activeBranchId)
          ? String(activeBranchId)
          : String(v.allowed_branch_ids?.[0] || v.onboarded_branch_id || branches[0]?.id || 'mumbai');
      setPoBranchId(prefBr);
    } else if (branches[0]?.id) {
      setPoBranchId(String(branches[0].id));
    }
    setSavedPo(null);
    if (prefillProduct) {
      setItemName(prefillProduct.product_name || '');
      setCategory(prefillProduct.category || 'Gold');
      setQty(Math.max(1, Number(prefillProduct.available_qty) || 1));
      setGrossWt(Number(prefillProduct.gross_wt) || 10);
      setPurity(Number(prefillProduct.purity) || 91.6);
      setExpectedRate(Number(prefillProduct.rate_per_gm) || defaultPreset.rate);
      setNotes(prefillProduct.description || 'Ordered from Vendor Available Catalog');
    } else {
      setItemName('');
      setNotes('');
    }
  }, [isOpen, existingPo, preselectedVendor, prefillProduct]);

  if (!isOpen) return null;

  const handleVendorChange = (nextVendorId: string) => {
    setVendorId(nextVendorId);
    const v = vendors.find((item) => item.id === nextVendorId);
    if (v) {
      setWhatsappNumber(v.phone || '');
      if (!isVendorAuthorizedForBranch(v, poBranchId)) {
        const reg = getVendorRegisteredBranches(v, branches);
        if (reg.allowedBranches[0]) {
          setPoBranchId(String(reg.allowedBranches[0].id));
        }
      }
      if (!existingPo) {
        const preset = inferVendorPreset(v, gold24kRate, gold22kRate, silverRate);
        setCategory(preset.category);
        setPurity(preset.purity);
        setExpectedRate(preset.rate);
      }
    }
  };

  const handlePhoneQuickMatch = (val: string) => {
    setPhoneLookup(val);
    const clean = normalizeMobile10(val);
    if (clean.length === 10) {
      const match = vendors.find((v) => normalizeMobile10(v.phone) === clean);
      if (match) {
        handleVendorChange(match.id);
      }
    }
  };

  const poBranchObj = branches.find((b) => String(b.id) === poBranchId) || branches[0];
  const vendorHasBranchAccess = isVendorAuthorizedForBranch(selectedVendor, poBranchId);
  const vendorRegBranches = getVendorRegisteredBranches(selectedVendor, branches);

  const estimatedAmount = roundTo((Number(grossWt) || 0) * (Number(expectedRate) || 0), 2);
  const poNoPreview =
    savedPo?.po_no ||
    previewNextDocNumber({
      tenantId,
      branchId: poBranchId,
      branches,
      docType: 'VENDOR_PO',
      existingNumbers: existingPoNumbers,
    }) ||
    `PO-${new Date().getFullYear().toString().slice(-2)}-${String(existingPoCount + 1).padStart(3, '0')}`;
  const activePortalLink = buildPartnerPortalLink({
    role: 'vendor',
    phone: whatsappNumber || selectedVendor?.phone,
    refNo: poNoPreview,
    tenantSlug,
  });

  const buildPoPayload = (): VendorOrderRecord | null => {
    if (!selectedVendor || !itemName.trim()) return null;
    const nowIso = new Date().toISOString();
    const allocatedPoNo =
      savedPo?.po_no ||
      allocateNextDocNumber({
        tenantId,
        branchId: poBranchId,
        branches,
        docType: 'VENDOR_PO',
        dateStr: nowIso.slice(0, 10),
        existingNumbers: existingPoNumbers,
      }).formattedNo;
    const finalLink = buildPartnerPortalLink({
      role: 'vendor',
      phone: whatsappNumber || selectedVendor.phone,
      refNo: allocatedPoNo,
      tenantSlug,
    });
    return {
      id: savedPo?.id || `po-${Date.now()}`,
      tenant_id: tenantId,
      branch_id: poBranchId,
      branch_name: poBranchObj?.shortName || poBranchObj?.name || 'Head Office',
      branch_gstin: poBranchObj?.gstin,
      branch_address: poBranchObj?.address,
      po_no: allocatedPoNo,
      po_date: savedPo?.po_date || nowIso.slice(0, 10),
      expected_date: expectedDate,
      vendor_id: selectedVendor.id,
      vendor_code: selectedVendor.vendor_code,
      vendor_name: selectedVendor.vendor_name,
      vendor_phone: selectedVendor.phone,
      vendor_state: selectedVendor.state,
      vendor_gstin: selectedVendor.gstin,
      item_name: itemName.trim(),
      category,
      qty: Math.max(1, Number(qty) || 1),
      gross_wt: Math.max(0.1, Number(grossWt) || 0),
      purity: Number(purity) || 91.6,
      expected_rate: Number(expectedRate) || 0,
      estimated_amount: estimatedAmount,
      notes: notes.trim() || undefined,
      status: savedPo?.status && savedPo.status !== 'Draft' ? savedPo.status : 'Assigned to Vendor',
      raised_by: savedPo?.raised_by || 'Shop',
      whatsapp_sent_to: whatsappNumber.trim() || selectedVendor.phone,
      portal_link: finalLink,
      created_at: savedPo?.created_at || nowIso,
    };
  };

  const handleSaveOnly = (e?: React.FormEvent) => {
    e?.preventDefault();
    const po = buildPoPayload();
    if (!po) return;
    onSavePo(po);
    setSavedPo(po);
    onClose();
  };

  const handleSaveAndWhatsApp = () => {
    const po = buildPoPayload();
    if (!po) return;
    onSavePo(po);
    setSavedPo(po);
    const waUrl = buildVendorPoWhatsAppUrl(
      whatsappNumber || po.vendor_phone || '',
      po,
      po.portal_link || activePortalLink,
      companyName
    );
    window.open(waUrl, '_blank');
  };

  const handleCopyLink = () => {
    const po = buildPoPayload();
    if (po) {
      onSavePo(po);
      setSavedPo(po);
    }
    navigator.clipboard.writeText(activePortalLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleOpenPreview = () => {
    if (!selectedVendor) return;
    const po = buildPoPayload();
    if (po) {
      onSavePo(po);
      setSavedPo(po);
      if (onPreviewVendorPortal) {
        onPreviewVendorPortal(selectedVendor, po);
        onClose();
        return;
      }
    }
    window.open(activePortalLink, '_blank');
  };

  const inputCls = isDark
    ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 focus:border-rose-500'
    : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-rose-600';
  const subSurface = isDark ? 'bg-[#121a2d] border-white/10' : 'bg-slate-50 border-slate-200';
  const labelCls = `block text-[10.5px] font-bold uppercase tracking-wide mb-1 ${
    isDark ? 'text-slate-300' : 'text-slate-600'
  }`;

  return createPortal(
    <div
      style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
      className="fixed inset-0 z-[105] flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-950/65 backdrop-blur-[2px] overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-xl rounded-2xl border shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col animate-in fade-in zoom-in-95 duration-150 ${
          isDark ? 'bg-[#0b1324] border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
        }`}
      >
        {/* Header */}
        <div className="px-4 py-3 bg-gradient-to-r from-[#880d43] via-[#97144d] to-[#6a0a34] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2.5">
            <ClipboardList className="w-4 h-4 text-amber-300" />
            <div>
              <h2 className="text-sm font-bold leading-tight">
                {existingPo ? `Raise / Share Vendor PO (${existingPo.po_no})` : `Raise Vendor Purchase Order (${poNoPreview})`}
              </h2>
              <p className="text-[10.5px] text-rose-100/90">
                Pre-fills Vendor Master profile &amp; sends WhatsApp Portal Link
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-white/15 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSaveOnly} className="p-4 overflow-y-auto space-y-3 text-xs">
          {/* Vendor Selection + Quick Mobile Match */}
          <div className={`p-3 rounded-xl border space-y-2.5 ${subSurface}`}>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-5">
                <label className={labelCls}>* Select Registered Vendor</label>
                <select
                  required
                  value={vendorId}
                  onChange={(e) => handleVendorChange(e.target.value)}
                  className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-semibold outline-none ${inputCls}`}
                >
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.vendor_name} ({v.vendor_code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-4">
                <label className={labelCls}>* Ordering &amp; Delivery Branch</label>
                <select
                  value={poBranchId}
                  onChange={(e) => setPoBranchId(e.target.value)}
                  className={`w-full rounded-lg border px-2 py-1.5 text-xs font-semibold outline-none ${inputCls}`}
                >
                  {branches.map((b) => (
                    <option key={String(b.id)} value={String(b.id)}>
                      {b.shortName || b.name} ({b.code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <label className={labelCls}>Find Mobile</label>
                <input
                  type="text"
                  value={phoneLookup}
                  onChange={(e) => handlePhoneQuickMatch(e.target.value)}
                  placeholder="10-digit..."
                  className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono outline-none ${inputCls}`}
                />
              </div>
            </div>

            {selectedVendor && !vendorHasBranchAccess && (
              <div className="p-2 rounded-lg border bg-amber-500/15 border-amber-500/40 text-amber-500 text-[11px] font-semibold">
                Note: {selectedVendor.vendor_name} is currently registered only for {vendorRegBranches.summaryLabel}. Grant {poBranchObj?.city || poBranchId} access in Vendor Master so they can view this PO in their portal.
              </div>
            )}

            {/* Auto-Populated Vendor Master Snapshot */}
            {selectedVendor && (
              <div
                className={`p-2.5 rounded-lg border grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] ${
                  isDark ? 'bg-[#081020]/70 border-white/10' : 'bg-white border-slate-200'
                }`}
              >
                <div>
                  <span className="opacity-65 block text-[9.5px] uppercase">Vendor Code / Type</span>
                  <strong className="font-mono text-amber-500">{selectedVendor.vendor_code}</strong>{' '}
                  <span className="opacity-80">• {selectedVendor.vendor_type}</span>
                </div>
                <div>
                  <span className="opacity-65 block text-[9.5px] uppercase">Supply State</span>
                  <strong>{selectedVendor.state}</strong>
                </div>
                <div>
                  <span className="opacity-65 block text-[9.5px] uppercase">GSTIN</span>
                  <strong className="font-mono">{selectedVendor.gstin || 'Unregistered'}</strong>
                </div>
                <div>
                  <span className="opacity-65 block text-[9.5px] uppercase">Ledger Balance</span>
                  <strong className={selectedVendor.balance_type === 'Cr' ? 'text-amber-500' : 'text-emerald-500'}>
                    {formatCurrency(selectedVendor.opening_balance_cash)} {selectedVendor.balance_type}
                  </strong>
                </div>
              </div>
            )}
          </div>

          {/* PO Ornament / Weight Details */}
          <div className="grid grid-cols-12 gap-2.5">
            <div className="col-span-12 sm:col-span-8">
              <label className={labelCls}>* Item / Ornament Description</label>
              <input
                type="text"
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="e.g. 22K 916 CNC Bangles Lot / 24K Bullion Bar"
                className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-semibold outline-none ${inputCls}`}
              />
            </div>
            <div className="col-span-12 sm:col-span-4">
              <label className={labelCls}>Metal Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={`w-full rounded-lg border px-2 py-1.5 text-xs outline-none ${inputCls}`}
              >
                <option value="Gold">Gold</option>
                <option value="Bullion">Bullion</option>
                <option value="Silver">Silver</option>
                <option value="Diamond">Diamond</option>
              </select>
            </div>

            <div className="col-span-4 sm:col-span-3">
              <label className={labelCls}>Qty *</label>
              <input
                type="number"
                min={1}
                value={qty}
                onChange={(e) => setQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className={`w-full rounded-lg border px-2 py-1.5 text-xs font-mono text-center outline-none ${inputCls}`}
              />
            </div>
            <div className="col-span-4 sm:col-span-3">
              <label className={labelCls}>* Target Wt (g)</label>
              <input
                type="number"
                step="0.001"
                required
                value={grossWt}
                onChange={(e) => setGrossWt(parseFloat(e.target.value) || 0)}
                className={`w-full rounded-lg border px-2 py-1.5 text-xs font-mono text-right font-bold outline-none ${inputCls}`}
              />
            </div>
            <div className="col-span-4 sm:col-span-3">
              <label className={labelCls}>Purity %</label>
              <input
                type="number"
                step="0.1"
                value={purity}
                onChange={(e) => setPurity(parseFloat(e.target.value) || 91.6)}
                className={`w-full rounded-lg border px-2 py-1.5 text-xs font-mono text-center outline-none ${inputCls}`}
              />
            </div>
            <div className="col-span-6 sm:col-span-3">
              <label className={labelCls}>Rate (₹/g)</label>
              <input
                type="number"
                value={expectedRate}
                onChange={(e) => setExpectedRate(parseFloat(e.target.value) || 0)}
                className={`w-full rounded-lg border px-2 py-1.5 text-xs font-mono text-right outline-none ${inputCls}`}
              />
            </div>

            <div className="col-span-6 sm:col-span-5">
              <label className={labelCls}>* Expected Delivery Date</label>
              <input
                type="date"
                required
                value={expectedDate}
                onChange={(e) => setExpectedDate(e.target.value)}
                className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono outline-none ${inputCls}`}
              />
            </div>
            <div className="col-span-12 sm:col-span-7">
              <label className={labelCls}>Remarks / Dispatch Note</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional hallmark / sizing instruction..."
                className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${inputCls}`}
              />
            </div>
          </div>

          {/* WhatsApp No & Portal Link Sharing Strip */}
          <div
            className={`p-3 rounded-xl border space-y-2 ${
              isDark ? 'bg-emerald-950/25 border-emerald-500/30' : 'bg-emerald-50/70 border-emerald-200'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold flex items-center gap-1.5 text-emerald-500">
                <Phone className="w-3.5 h-3.5" />
                Vendor WhatsApp Number &amp; Portal Link
              </span>
              <span className="text-[11px] font-mono font-bold">
                Est. PO Value: {formatCurrency(estimatedAmount)} ({formatWeight(grossWt)})
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <div className="sm:col-span-5">
                <input
                  type="text"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="Enter Vendor WhatsApp No..."
                  className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono font-bold outline-none ${inputCls}`}
                />
              </div>
              <div className="sm:col-span-7 flex items-center gap-1.5">
                <input
                  type="text"
                  readOnly
                  value={activePortalLink}
                  className={`w-full rounded-lg border px-2 py-1.5 text-[10.5px] font-mono opacity-85 outline-none ${inputCls}`}
                />
                <button
                  type="button"
                  onClick={handleCopyLink}
                  title="Save PO & Copy Portal Link"
                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold shrink-0 flex items-center gap-1 cursor-pointer ${
                    isDark ? 'border-white/20 hover:bg-white/10' : 'bg-white border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div
            className={`pt-2.5 border-t flex flex-wrap items-center justify-between gap-2 ${
              isDark ? 'border-white/10' : 'border-slate-200'
            }`}
          >
            <button
              type="button"
              onClick={handleOpenPreview}
              className={`px-3 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                isDark ? 'border-white/20 text-amber-300 hover:bg-white/10' : 'border-slate-300 text-rose-700 hover:bg-slate-50'
              }`}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Preview Vendor Portal</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className={`px-3.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  isDark ? 'border-white/20 hover:bg-white/10 text-white' : 'border-slate-300 hover:bg-slate-100 text-slate-800'
                }`}
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save PO</span>
              </button>

              <button
                type="button"
                onClick={handleSaveAndWhatsApp}
                className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send Link on WhatsApp</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
