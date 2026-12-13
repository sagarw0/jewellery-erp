import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Hammer,
  X,
  Scale,
  CheckCircle2,
  Printer,
  Phone,
  User,
  MessageCircle,
  Image,
  Upload,
  Plus,
  Save,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
} from 'lucide-react';
import { NewOrderBookingRecord, KaragirAssignment, Karagir, Vendor } from '../../types/erp';
import { INITIAL_KARAGIRS } from '../../utils/mockData';
import { formatCurrency, formatWeight, roundTo } from '../../utils/calculations';
import {
  buildKaragirOrderWhatsAppUrl,
  buildPartnerPortalLink,
} from '../../utils/partnerLinks';
import { useTheme } from '../../context/ThemeContext';
import { compressImageFileToDataUrl } from '../../utils/imageUtils';

export interface KaragirMasterProfile {
  id: string;
  name: string;
  phone: string;
  specialty: string;
  location: string;
  default_rate: number;
  default_wastage: number;
  active_jobs: number;
}

export const DEFAULT_KARAGIRS: KaragirMasterProfile[] = INITIAL_KARAGIRS.map((k) => ({
  id: k.id,
  name: k.karagir_name,
  phone: k.phone,
  specialty: k.specialty,
  location: k.workshop_name || k.city,
  default_rate: k.default_making_rate_per_gm,
  default_wastage: k.default_wastage_pct,
  active_jobs: k.active_jobs_count || 0,
}));

export const JEWELLERY_SAMPLE_PRESETS = [
  {
    name: '22K Traditional Mangalsutra',
    url: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=600&auto=format&fit=crop&q=80',
  },
  {
    name: 'Temple Nakas Choker Necklace',
    url: 'https://images.unsplash.com/photo-1601121141461-9d6647bca1ed?w=600&auto=format&fit=crop&q=80',
  },
  {
    name: 'Diamond Solitaire Ring',
    url: 'https://images.unsplash.com/photo-1605100804763-247f67b3557e?w=600&auto=format&fit=crop&q=80',
  },
  {
    name: 'Royal Filigree Kada Bangle',
    url: 'https://images.unsplash.com/photo-1611591475155-4286fa7c2e7f?w=600&auto=format&fit=crop&q=80',
  },
];

interface AssignKaragirModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: NewOrderBookingRecord;
  onAssign: (orderId: string, assignment: KaragirAssignment) => void;
  onPrintJobCard?: (order: NewOrderBookingRecord, assignment: KaragirAssignment) => void;
  karagirs?: Karagir[];
  vendors?: Vendor[];
  onSaveKaragir?: (karagir: Karagir) => void;
  companyName?: string;
}

export const AssignKaragirModal: React.FC<AssignKaragirModalProps> = ({
  isOpen,
  onClose,
  order,
  onAssign,
  onPrintJobCard,
  karagirs = INITIAL_KARAGIRS,
  vendors = [],
  onSaveKaragir,
  companyName,
}) => {
  const { isDark } = useTheme();
  const totalRequiredNetWt = order.items.reduce((s, it) => s + (it.net_wt || 0), 0) || 10;

  const availableAssignees = useMemo(() => {
    const kList = (karagirs && karagirs.length > 0 ? karagirs : INITIAL_KARAGIRS).map((k) => ({
      id: k.id || k.karagir_code,
      kind: 'Karagir' as const,
      name: k.karagir_name,
      phone: k.phone,
      specialty: k.specialty,
      default_rate: k.default_making_rate_per_gm,
      default_wastage: k.default_wastage_pct,
    }));
    const vList = (vendors || []).map((v) => ({
      id: v.id || v.vendor_code,
      kind: 'Vendor' as const,
      name: v.vendor_name,
      phone: v.phone,
      specialty: v.vendor_type,
      default_rate: 420,
      default_wastage: 1.5,
    }));
    return { kList, vList, all: [...kList, ...vList] };
  }, [karagirs, vendors]);

  const initialAssignee = availableAssignees.all[0] || {
    id: 'kara-1',
    kind: 'Karagir' as const,
    name: DEFAULT_KARAGIRS[0].name,
    phone: DEFAULT_KARAGIRS[0].phone,
    specialty: DEFAULT_KARAGIRS[0].specialty,
    default_rate: DEFAULT_KARAGIRS[0].default_rate,
    default_wastage: DEFAULT_KARAGIRS[0].default_wastage,
  };

  const [selectedKaragirId, setSelectedKaragirId] = useState<string>(
    order.karagir_assignment?.karagir_id || initialAssignee.id
  );
  const [karagirPhone, setKaragirPhone] = useState<string>(
    order.karagir_assignment?.karagir_phone || initialAssignee.phone
  );
  const [showOptional, setShowOptional] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const [showQuickAddKaragir, setShowQuickAddKaragir] = useState(false);
  const [quickKaragirData, setQuickKaragirData] = useState({
    code: `KARA-${(karagirs?.length || 5) + 101}`,
    name: '',
    phone: '',
    specialty: 'Mangalsutra & Antique Filigree',
    rate: 380,
    wastage: 1.5,
  });

  const [metalType, setMetalType] = useState<string>(
    order.karagir_assignment?.issued_metal_type || '24K Pure Gold Granules (999)'
  );
  const [issuedGrossWt, setIssuedGrossWt] = useState<number>(
    order.karagir_assignment?.issued_gross_wt || roundTo(totalRequiredNetWt + 1.2, 3)
  );
  const [issuedPurity, setIssuedPurity] = useState<number>(
    order.karagir_assignment?.issued_purity || 99.9
  );
  const [makingRatePerGm, setMakingRatePerGm] = useState<number>(
    order.karagir_assignment?.karagir_rate_per_gm || initialAssignee.default_rate
  );
  const [wastagePct, setWastagePct] = useState<number>(
    order.karagir_assignment?.wastage_pct || initialAssignee.default_wastage
  );
  const [promisedDate, setPromisedDate] = useState<string>(
    order.karagir_assignment?.promised_date ||
      order.header.delivery_date ||
      new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]
  );
  const issueDate = order.karagir_assignment?.assigned_date || new Date().toISOString().split('T')[0];
  const [specialInstructions, setSpecialInstructions] = useState<string>(
    order.karagir_assignment?.special_instructions ||
      'Strict 916 BIS Hallmark stamping & clean finish.'
  );

  const existingPhoto =
    order.karagir_assignment?.design_photo ||
    order.design_photo ||
    order.header?.design_photo ||
    order.items[0]?.image_url ||
    '';
  const [designPhoto, setDesignPhoto] = useState<string>(existingPhoto);

  if (!isOpen) return null;

  const issuedFineWt = roundTo((issuedGrossWt * issuedPurity) / 100, 3);
  const totalAgreedMaking = roundTo(totalRequiredNetWt * makingRatePerGm, 2);

  const handleAssigneeChange = (id: string) => {
    setSelectedKaragirId(id);
    const match = availableAssignees.all.find((x) => x.id === id);
    if (match) {
      setKaragirPhone(match.phone);
      setMakingRatePerGm(match.default_rate);
      setWastagePct(match.default_wastage);
    }
  };

  const handleSaveQuickKaragir = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickKaragirData.name.trim()) return;
    const newKaragir: Karagir = {
      id: `kara-${Date.now()}`,
      karagir_code: quickKaragirData.code || `KARA-${Date.now().toString().slice(-4)}`,
      karagir_name: quickKaragirData.name.trim(),
      phone: quickKaragirData.phone.trim(),
      specialty: quickKaragirData.specialty as any,
      address: 'Zaveri Bazaar',
      city: 'Mumbai',
      state: 'Maharashtra (27)',
      default_making_rate_per_gm: quickKaragirData.rate || 350,
      default_wastage_pct: quickKaragirData.wastage || 1.2,
      opening_balance_gold_fine_gm: 0,
      opening_balance_silver_fine_gm: 0,
      opening_balance_cash: 0,
      balance_type: 'Cr',
      active_jobs_count: 0,
      status: 'Active',
      created_at: new Date().toISOString(),
    };
    if (onSaveKaragir) onSaveKaragir(newKaragir);
    setSelectedKaragirId(newKaragir.id);
    setKaragirPhone(newKaragir.phone);
    setMakingRatePerGm(newKaragir.default_making_rate_per_gm);
    setWastagePct(newKaragir.default_wastage_pct);
    setShowQuickAddKaragir(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFileToDataUrl(file, 900, 0.82);
      setDesignPhoto(compressed);
    } catch {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') setDesignPhoto(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const portalLink = buildPartnerPortalLink({
    role: 'karagir',
    phone: karagirPhone,
    refNo: order.order_no,
  });

  const buildAssignmentData = (): KaragirAssignment => {
    const matched = availableAssignees.all.find((k) => k.id === selectedKaragirId);
    return {
      karagir_id: selectedKaragirId,
      karagir_name: matched?.name || initialAssignee.name,
      karagir_phone: karagirPhone,
      assigned_date: issueDate,
      promised_date: promisedDate,
      issued_metal_type: metalType,
      issued_gross_wt: issuedGrossWt,
      issued_purity: issuedPurity,
      issued_fine_wt: issuedFineWt,
      karagir_rate_per_gm: makingRatePerGm,
      agreed_making_charges: totalAgreedMaking,
      wastage_pct: wastagePct,
      special_instructions: specialInstructions,
      voucher_no: `ISS-${order.order_no.replace('ORD-', '')}`,
      status: 'Assigned',
      design_photo: designPhoto,
      portal_link: portalLink,
    };
  };

  const handleSave = (shouldPrint = false) => {
    const assignmentData = buildAssignmentData();
    onAssign(order.id, assignmentData);
    if (shouldPrint && onPrintJobCard) onPrintJobCard(order, assignmentData);
    onClose();
  };

  const handleSendWhatsApp = () => {
    const assignmentData = buildAssignmentData();
    onAssign(order.id, assignmentData);
    const waUrl = buildKaragirOrderWhatsAppUrl(
      karagirPhone,
      order,
      assignmentData,
      portalLink,
      companyName
    );
    window.open(waUrl, '_blank');
    onClose();
  };

  const inputCls = isDark
    ? 'bg-slate-800/90 border-white/20 text-white'
    : 'bg-white border-slate-300 text-slate-900';
  const labelCls = isDark ? 'text-slate-300' : 'text-slate-600';

  const node = (
    <div
      style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
      className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px] flex items-start sm:items-center justify-center z-[105] p-3 sm:p-4"
    >
      <div
        className={`w-full max-w-xl rounded-2xl border shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[92vh] ${
          isDark ? 'bg-[#0b1324] border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
        }`}
      >
        <div className="px-4 py-3 bg-gradient-to-r from-[#880d43] via-[#97144d] to-[#6a0a34] text-white flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Hammer className="w-4 h-4 text-amber-300" />
            <div>
              <h3 className="text-sm font-bold leading-tight">Assign Order to Vendor / Karagir</h3>
              <p className="text-[10.5px] text-rose-100/90">
                {order.order_no} • {order.header.customer_n || 'Customer Order'} • Target {formatWeight(totalRequiredNetWt)}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-white/15 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-3 text-xs">
          {/* Required Fields Only */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="sm:col-span-2">
              <label className={`block text-[11px] font-bold mb-1 flex items-center space-x-1 ${labelCls}`}>
                <User className="w-3.5 h-3.5 text-amber-500" />
                <span>Assign Vendor / Karagir *</span>
              </label>
              <div className="flex space-x-1.5">
                <select
                  value={selectedKaragirId}
                  onChange={(e) => handleAssigneeChange(e.target.value)}
                  className={`flex-1 rounded-lg border px-2.5 py-1.5 font-semibold text-xs ${inputCls}`}
                >
                  <optgroup label="Karagirs / Goldsmiths">
                    {availableAssignees.kList.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.name} — ₹{k.default_rate}/g
                      </option>
                    ))}
                  </optgroup>
                  {availableAssignees.vList.length > 0 && (
                    <optgroup label="Vendors / Suppliers">
                      {availableAssignees.vList.map((v) => (
                        <option key={v.id} value={v.id}>
                          [Vendor] {v.name} ({v.specialty})
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
                <button
                  type="button"
                  onClick={() => setShowQuickAddKaragir(true)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#97144d] hover:bg-[#831244] text-white font-bold text-xs flex items-center space-x-1 shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New</span>
                </button>
              </div>
            </div>

            <div>
              <label className={`block text-[11px] font-bold mb-1 ${labelCls}`}>
                <Phone className="w-3 h-3 inline mr-1 text-emerald-500" />
                Phone / WhatsApp *
              </label>
              <input
                type="text"
                value={karagirPhone}
                onChange={(e) => setKaragirPhone(e.target.value)}
                className={`w-full rounded-lg border px-2.5 py-1.5 font-mono text-xs ${inputCls}`}
              />
            </div>

            <div>
              <label className={`block text-[11px] font-bold mb-1 ${labelCls}`}>Delivery Deadline *</label>
              <input
                type="date"
                value={promisedDate}
                onChange={(e) => setPromisedDate(e.target.value)}
                className={`w-full rounded-lg border px-2.5 py-1.5 font-mono text-xs ${inputCls}`}
              />
            </div>
          </div>

          {/* Required Metal & Labour */}
          <div className={`p-3 rounded-xl border space-y-2.5 ${isDark ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="flex items-center space-x-1">
                <Scale className="w-3.5 h-3.5 text-amber-500" />
                <span>Metal Issue & Making Agreement</span>
              </span>
              <span className="font-mono text-amber-500">Fine Issued: {formatWeight(issuedFineWt)}</span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-3 sm:col-span-1">
                <label className={`block text-[10px] font-bold mb-0.5 ${labelCls}`}>Metal Issued</label>
                <select
                  value={metalType}
                  onChange={(e) => setMetalType(e.target.value)}
                  className={`w-full rounded-lg border px-2 py-1 text-xs ${inputCls}`}
                >
                  <option value="24K Pure Gold Granules (999)">24K Pure Gold (999)</option>
                  <option value="916 Fine Gold Wire / Plate">22K Wire / Plate (916)</option>
                  <option value="999 Fine Silver Granules">999 Pure Silver</option>
                </select>
              </div>
              <div>
                <label className={`block text-[10px] font-bold mb-0.5 ${labelCls}`}>Gross Wt (g) *</label>
                <input
                  type="number"
                  step={0.001}
                  value={issuedGrossWt}
                  onChange={(e) => setIssuedGrossWt(parseFloat(e.target.value) || 0)}
                  className={`w-full rounded-lg border px-2 py-1 font-mono text-right text-xs ${inputCls}`}
                />
              </div>
              <div>
                <label className={`block text-[10px] font-bold mb-0.5 ${labelCls}`}>Purity (%) *</label>
                <input
                  type="number"
                  step={0.1}
                  value={issuedPurity}
                  onChange={(e) => setIssuedPurity(parseFloat(e.target.value) || 99.9)}
                  className={`w-full rounded-lg border px-2 py-1 font-mono text-center text-xs ${inputCls}`}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              <div>
                <label className={`block text-[10px] font-bold mb-0.5 ${labelCls}`}>Making Rate (₹/g) *</label>
                <input
                  type="number"
                  value={makingRatePerGm}
                  onChange={(e) => setMakingRatePerGm(parseFloat(e.target.value) || 0)}
                  className={`w-full rounded-lg border px-2 py-1 font-mono text-right text-xs ${inputCls}`}
                />
              </div>
              <div>
                <label className={`block text-[10px] font-bold mb-0.5 ${labelCls}`}>Wastage (%) *</label>
                <input
                  type="number"
                  step={0.1}
                  value={wastagePct}
                  onChange={(e) => setWastagePct(parseFloat(e.target.value) || 0)}
                  className={`w-full rounded-lg border px-2 py-1 font-mono text-right text-xs ${inputCls}`}
                />
              </div>
              <div>
                <label className={`block text-[10px] font-bold mb-0.5 ${labelCls}`}>Agreed Labour</label>
                <div className={`w-full rounded-lg border px-2 py-1 font-mono text-right font-bold text-xs ${
                  isDark ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                }`}>
                  {formatCurrency(totalAgreedMaking)}
                </div>
              </div>
            </div>
          </div>

          {/* Optional Design Reference & Notes */}
          <button
            type="button"
            onClick={() => setShowOptional(!showOptional)}
            className={`flex items-center space-x-1 text-[11px] font-bold cursor-pointer ${
              isDark ? 'text-rose-300 hover:text-rose-200' : 'text-[#97144d] hover:underline'
            }`}
          >
            {showOptional ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>{showOptional ? 'Hide Optional Photo & Notes' : '+ Optional Design Reference & Instructions'}</span>
          </button>

          {showOptional && (
            <div className={`p-3 rounded-xl border space-y-2 ${isDark ? 'bg-white/5 border-white/10' : 'bg-amber-50/50 border-amber-200'}`}>
              <div className="flex items-center space-x-3">
                {designPhoto && (
                  <img src={designPhoto} alt="Design" className="w-14 h-14 rounded-lg object-cover border border-amber-300 shrink-0" />
                )}
                <div className="flex flex-wrap gap-1.5 items-center">
                  <label className="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-bold text-[11px] flex items-center space-x-1 cursor-pointer">
                    <Upload className="w-3 h-3" />
                    <span>Upload Design</span>
                    <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                  </label>
                  {designPhoto && (
                    <button
                      type="button"
                      onClick={() => setDesignPhoto('')}
                      className="px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer"
                    >
                      Clear Photo
                    </button>
                  )}
                </div>
              </div>
              <input
                type="text"
                value={specialInstructions}
                onChange={(e) => setSpecialInstructions(e.target.value)}
                placeholder="Special instructions (e.g. BIS 916 hallmarking)"
                className={`w-full rounded-lg border px-2.5 py-1.5 text-xs ${inputCls}`}
              />
            </div>
          )}

          {/* Shareable Karagir Order Portal Link */}
          <div
            className={`p-2.5 rounded-xl border space-y-1.5 ${
              isDark ? 'bg-emerald-950/25 border-emerald-500/30' : 'bg-emerald-50/70 border-emerald-200'
            }`}
          >
            <span className="block text-[10.5px] font-bold text-emerald-500">
              Karagir Order Portal Link (Receive Order &amp; Submit Finished Ornament)
            </span>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                readOnly
                value={portalLink}
                className={`w-full rounded-lg border px-2 py-1 text-[10.5px] font-mono ${inputCls}`}
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(portalLink);
                  setCopiedLink(true);
                  setTimeout(() => setCopiedLink(false), 1800);
                }}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold shrink-0 flex items-center gap-1 cursor-pointer ${
                  isDark ? 'border-white/20 hover:bg-white/10' : 'bg-white border-slate-300 hover:bg-slate-100'
                }`}
              >
                {copiedLink ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                <span>{copiedLink ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
        </div>

        <div className={`px-4 py-3 border-t flex items-center justify-between flex-wrap gap-2 ${
          isDark ? 'bg-[#080f1d] border-white/10' : 'bg-slate-50 border-slate-200'
        }`}>
          <button
            type="button"
            onClick={onClose}
            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
              isDark ? 'border-white/20 text-slate-300 hover:bg-white/10' : 'border-slate-300 text-slate-700 hover:bg-slate-100'
            }`}
          >
            Cancel
          </button>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={handleSendWhatsApp}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center space-x-1 cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </button>
            <button
              type="button"
              onClick={() => handleSave(true)}
              className={`px-3 py-1.5 rounded-lg border font-bold text-xs flex items-center space-x-1 cursor-pointer ${
                isDark ? 'bg-white/5 border-white/20 text-slate-200 hover:bg-white/10' : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
              }`}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Job Card</span>
            </button>
            <button
              type="button"
              onClick={() => handleSave(false)}
              className="px-4 py-1.5 rounded-lg bg-[#97144d] hover:bg-[#831244] text-white font-bold text-xs flex items-center space-x-1 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Assign Order</span>
            </button>
          </div>
        </div>

        {/* Minimal Quick Add Karagir Modal */}
        {showQuickAddKaragir && (
          <div
            style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
            className="fixed inset-0 bg-slate-950/75 z-[115] flex items-center justify-center p-4"
          >
            <div
              className={`rounded-2xl max-w-sm w-full shadow-2xl border overflow-hidden ${
                isDark ? 'bg-[#0b1324] border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
              }`}
            >
              <div className="px-4 py-2.5 bg-gradient-to-r from-[#880d43] via-[#97144d] to-[#6a0a34] text-white flex items-center justify-between">
                <span className="text-xs font-bold">Quick Add Karagir / Artisan</span>
                <button type="button" onClick={() => setShowQuickAddKaragir(false)} className="cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSaveQuickKaragir} className="p-4 space-y-2.5 text-xs">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[10.5px] font-bold block mb-1">Code *</label>
                    <input
                      type="text"
                      required
                      value={quickKaragirData.code}
                      onChange={(e) => setQuickKaragirData({ ...quickKaragirData, code: e.target.value })}
                      className={`w-full rounded-lg border px-2.5 py-1.5 font-mono ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="text-[10.5px] font-bold block mb-1">Phone *</label>
                    <input
                      type="text"
                      required
                      placeholder="9892044556"
                      value={quickKaragirData.phone}
                      onChange={(e) => setQuickKaragirData({ ...quickKaragirData, phone: e.target.value })}
                      className={`w-full rounded-lg border px-2.5 py-1.5 font-mono ${inputCls}`}
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[10.5px] font-bold block mb-1">Artisan Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ramesh Sutar Goldsmith"
                    value={quickKaragirData.name}
                    onChange={(e) => setQuickKaragirData({ ...quickKaragirData, name: e.target.value })}
                    className={`w-full rounded-lg border px-2.5 py-1.5 font-semibold ${inputCls}`}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[10.5px] font-bold block mb-1">Making (₹/g)</label>
                    <input
                      type="number"
                      value={quickKaragirData.rate}
                      onChange={(e) => setQuickKaragirData({ ...quickKaragirData, rate: parseFloat(e.target.value) || 0 })}
                      className={`w-full rounded-lg border px-2.5 py-1.5 font-mono text-right ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="text-[10.5px] font-bold block mb-1">Wastage (%)</label>
                    <input
                      type="number"
                      step={0.1}
                      value={quickKaragirData.wastage}
                      onChange={(e) => setQuickKaragirData({ ...quickKaragirData, wastage: parseFloat(e.target.value) || 0 })}
                      className={`w-full rounded-lg border px-2.5 py-1.5 font-mono text-right ${inputCls}`}
                    />
                  </div>
                </div>
                <div className="flex justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowQuickAddKaragir(false)}
                    className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-lg bg-[#97144d] text-white text-xs font-bold flex items-center space-x-1 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save & Select</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(node, document.body) : node;
};
