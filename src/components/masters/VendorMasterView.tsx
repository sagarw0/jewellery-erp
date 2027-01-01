import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { BranchId, BranchInfo, Vendor, VendorOrderRecord, VendorProduct, VendorType } from '../../types/erp';
import {
  Building2,
  Plus,
  Search,
  Edit2,
  Trash2,
  Phone,
  MapPin,
  CreditCard,
  Scale,
  Coins,
  X,
  Save,
  Download,
  ShoppingBag,
  ClipboardList,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  ArrowRight,
  Send,
} from 'lucide-react';
import { formatCurrency, formatWeight, roundTo } from '../../utils/calculations';
import { useTheme } from '../../context/ThemeContext';
import { RaiseVendorPoModal } from '../transactions/RaiseVendorPoModal';
import { INITIAL_BRANCHES } from '../../utils/branchEngine';
import { getVendorRegisteredBranches } from '../../utils/vendorStockMonitor';
import { normalizeMobile10 } from '../../utils/partnerLinks';
import { allocateNextDocNumber, previewNextDocNumber } from '../../utils/sequenceEngine';
import { VendorProductsPanel } from '../portal/VendorProductsPanel';
import { resolveActiveTenantId } from '../../utils/tenantEngine';

interface VendorMasterViewProps {
  vendors: Vendor[];
  onSaveVendor: (vendor: Vendor) => void;
  onDeleteVendor: (id: string) => void;
  onClose: () => void;
  onNavigateToPurchase?: (vendor: Vendor) => void;
  vendorOrders?: VendorOrderRecord[];
  onSaveVendorOrder?: (order: VendorOrderRecord) => void;
  onConvertVendorOrderToPurchase?: (order: VendorOrderRecord) => void;
  gold24kRate?: number;
  gold22kRate?: number;
  silverRate?: number;
  onPreviewVendorPortal?: (vendor: Vendor, po: VendorOrderRecord) => void;
  branches?: BranchInfo[];
  activeBranchId?: BranchId;
  tenantId?: string;
  tenantSlug?: string;
  companyName?: string;
}

const VENDOR_TYPES: VendorType[] = [
  'Bullion Dealer',
  'Manufacturer / Karigar',
  'Casting Unit',
  'Diamond Merchant',
  'Silver Artisan',
  'Wholesaler',
  'Packaging & Others',
];

const GST_STATE_CODES: Record<string, string> = {
  '27': 'Maharashtra (27)',
  '24': 'Gujarat (24)',
  '07': 'Delhi (07)',
  '33': 'Tamil Nadu (33)',
  '29': 'Karnataka (29)',
  '09': 'Uttar Pradesh (09)',
  '19': 'West Bengal (19)',
  '08': 'Rajasthan (08)',
  '23': 'Madhya Pradesh (23)',
  '36': 'Telangana (36)',
  '37': 'Andhra Pradesh (37)',
  '32': 'Kerala (32)',
  '06': 'Haryana (06)',
  '03': 'Punjab (03)',
  '21': 'Odisha (21)',
  '10': 'Bihar (10)',
};

export const VendorMasterView: React.FC<VendorMasterViewProps> = ({
  vendors,
  onSaveVendor,
  onDeleteVendor,
  onClose,
  onNavigateToPurchase,
  vendorOrders = [],
  onSaveVendorOrder,
  onConvertVendorOrderToPurchase,
  gold24kRate = 11721,
  gold22kRate = 10736,
  silverRate = 138,
  onPreviewVendorPortal,
  branches = INITIAL_BRANCHES,
  activeBranchId = 'all',
  tenantId,
  tenantSlug,
  companyName,
}) => {
  const { currentTheme, isDark } = useTheme();
  const [vendorViewMode, setVendorViewMode] = useState<'suppliers' | 'products'>('suppliers');
  const [poPrefillProduct, setPoPrefillProduct] = useState<VendorProduct | null>(null);
  const effectiveTenantId = tenantId || resolveActiveTenantId();
  const defaultOnboardingBranchId: BranchId =
    activeBranchId && activeBranchId !== 'all'
      ? activeBranchId
      : branches[0]?.id || 'mumbai';

  // Search & Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'name' | 'code' | 'balance'>('name');

  // Minimal Modal State for Add / Edit Vendor
  const [showModal, setShowModal] = useState(false);
  const [editingVendor, setEditingVendor] = useState<Vendor | null>(null);
  const [showOptionalDetails, setShowOptionalDetails] = useState(false);

  // Unified Raise Vendor Purchase Order (PO) Modal State
  const [showPoModal, setShowPoModal] = useState(false);
  const [poTargetVendor, setPoTargetVendor] = useState<Vendor | null>(null);
  const [sharingPo, setSharingPo] = useState<VendorOrderRecord | null>(null);

  // Form State
  const [formState, setFormState] = useState<Partial<Vendor>>({
    vendor_code: '',
    vendor_name: '',
    contact_person: '',
    phone: '',
    email: '',
    gstin: '',
    pan_no: '',
    city: '',
    state:
      branches.find((b) => String(b.id) === String(defaultOnboardingBranchId))?.state ||
      branches[0]?.state ||
      'Maharashtra (27)',
    address: '',
    pincode: '',
    vendor_type: 'Bullion Dealer',
    bank_name: '',
    bank_account_no: '',
    ifsc_code: '',
    branch_name: '',
    credit_limit: 10000000,
    credit_days: 15,
    opening_balance_gold_fine_gm: 0,
    opening_balance_silver_fine_gm: 0,
    opening_balance_cash: 0,
    balance_type: 'Cr',
    status: 'Active',
    onboarded_branch_id: defaultOnboardingBranchId,
    allowed_branch_ids: [defaultOnboardingBranchId],
    portal_access_enabled: true,
    portal_pin: '',
    notes: '',
  });

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Auto-generate next sequential vendor code scoped inside active tenant
  const nextVendorCode = useMemo(
    () =>
      previewNextDocNumber({
        tenantId,
        docType: 'VENDOR',
        existingNumbers: vendors.map((v) => v.vendor_code),
      }),
    [vendors, tenantId]
  );

  // Open Add Modal
  const handleOpenAdd = () => {
    setEditingVendor(null);
    setFormState({
      id: `ven-${Date.now()}`,
      vendor_code: nextVendorCode,
      vendor_name: '',
      contact_person: '',
      phone: '',
      email: '',
      gstin: '',
      pan_no: '',
      city: '',
      state:
        branches.find((b) => String(b.id) === String(defaultOnboardingBranchId))?.state ||
        branches[0]?.state ||
        'Maharashtra (27)',
      address: '',
      pincode: '',
      vendor_type: 'Bullion Dealer',
      bank_name: '',
      bank_account_no: '',
      ifsc_code: '',
      branch_name: '',
      credit_limit: 10000000,
      credit_days: 15,
      opening_balance_gold_fine_gm: 0,
      opening_balance_silver_fine_gm: 0,
      opening_balance_cash: 0,
      balance_type: 'Cr',
      status: 'Active',
      onboarded_branch_id: defaultOnboardingBranchId,
      allowed_branch_ids: [defaultOnboardingBranchId],
      portal_access_enabled: true,
      portal_pin: '',
      notes: '',
    });
    setFormErrors({});
    setShowOptionalDetails(false);
    setShowModal(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (v: Vendor) => {
    setEditingVendor(v);
    const onb = v.onboarded_branch_id || defaultOnboardingBranchId;
    setFormState({
      ...v,
      onboarded_branch_id: onb,
      allowed_branch_ids:
        v.allowed_branch_ids && v.allowed_branch_ids.length > 0 ? v.allowed_branch_ids : [onb],
      portal_access_enabled: v.portal_access_enabled !== false,
      portal_pin: v.portal_pin || '',
    });
    setFormErrors({});
    setShowOptionalDetails(Boolean(v.contact_person || v.address || v.bank_name || v.opening_balance_cash));
    setShowModal(true);
  };

  const handleOpenCreatePo = (v?: Vendor) => {
    setSharingPo(null);
    setPoPrefillProduct(null);
    setPoTargetVendor(v || vendors[0] || null);
    setShowPoModal(true);
  };

  const handleOrderFromVendorProduct = (prod: VendorProduct) => {
    const matchedVendor = vendors.find((v) => v.id === prod.vendor_id) || vendors[0] || null;
    setSharingPo(null);
    setPoPrefillProduct(prod);
    setPoTargetVendor(matchedVendor);
    setShowPoModal(true);
  };

  // Handle GSTIN change with state detection
  const handleGstinChange = (gstin: string) => {
    const cleanGstin = gstin.toUpperCase().trim();
    let pan = formState.pan_no || '';
    let state = formState.state || 'Maharashtra (27)';

    if (cleanGstin.length >= 2) {
      const stateCode = cleanGstin.substring(0, 2);
      if (GST_STATE_CODES[stateCode]) {
        state = GST_STATE_CODES[stateCode];
      }
    }
    if (cleanGstin.length >= 12) {
      pan = cleanGstin.substring(2, 12);
    }

    setFormState((prev) => ({
      ...prev,
      gstin: cleanGstin,
      pan_no: pan,
      state,
    }));
  };

  // Validate and Save
  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};

    if (!formState.vendor_name?.trim()) {
      errors.vendor_name = 'Vendor / Supplier name is required.';
    }
    if (!formState.vendor_code?.trim()) {
      errors.vendor_code = 'Vendor code is required.';
    }
    if (!formState.phone?.trim()) {
      errors.phone = 'Mobile / Contact phone is required.';
    } else {
      const phone10 = normalizeMobile10(formState.phone);
      const dupPhone = vendors.find(
        (v) => v.id !== formState.id && phone10.length === 10 && normalizeMobile10(v.phone) === phone10
      );
      if (dupPhone) {
        errors.phone = `Mobile already registered to ${dupPhone.vendor_name} (${dupPhone.vendor_code}). Share branches on that vendor record instead of duplicating.`;
      }
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    const onboardedId = formState.onboarded_branch_id || defaultOnboardingBranchId;
    const onboardedBranchObj = branches.find((b) => b.id === onboardedId);
    const allowedIds =
      formState.allowed_branch_ids && formState.allowed_branch_ids.length > 0
        ? Array.from(new Set(formState.allowed_branch_ids))
        : [onboardedId];

    const finalCode =
      !editingVendor && formState.vendor_code?.trim().toUpperCase() === nextVendorCode
        ? allocateNextDocNumber({
            tenantId,
            docType: 'VENDOR',
            existingNumbers: vendors.map((v) => v.vendor_code),
          }).formattedNo
        : formState.vendor_code!.trim().toUpperCase();

    const vendorToSave: Vendor = {
      id: formState.id || `ven-${Date.now()}`,
      tenant_id: tenantId,
      vendor_code: finalCode,
      vendor_name: formState.vendor_name!.trim(),
      contact_person: formState.contact_person?.trim() || '',
      phone: formState.phone!.trim(),
      email: formState.email?.trim() || '',
      gstin: formState.gstin?.trim().toUpperCase() || '',
      pan_no: formState.pan_no?.trim().toUpperCase() || '',
      city: formState.city?.trim() || '',
      state: formState.state || 'Maharashtra (27)',
      address: formState.address?.trim() || '',
      pincode: formState.pincode?.trim() || '',
      vendor_type: (formState.vendor_type as VendorType) || 'Bullion Dealer',
      bank_name: formState.bank_name?.trim() || '',
      bank_account_no: formState.bank_account_no?.trim() || '',
      ifsc_code: formState.ifsc_code?.trim().toUpperCase() || '',
      branch_name: formState.branch_name?.trim() || '',
      onboarded_branch_id: onboardedId,
      onboarded_branch_name: onboardedBranchObj?.shortName || onboardedBranchObj?.name || 'Head Office',
      allowed_branch_ids: allowedIds,
      portal_access_enabled: formState.portal_access_enabled !== false,
      portal_pin: formState.portal_pin?.trim() || undefined,
      credit_limit: Number(formState.credit_limit) || 0,
      credit_days: Number(formState.credit_days) || 0,
      opening_balance_gold_fine_gm: Number(formState.opening_balance_gold_fine_gm) || 0,
      opening_balance_silver_fine_gm: Number(formState.opening_balance_silver_fine_gm) || 0,
      opening_balance_cash: Number(formState.opening_balance_cash) || 0,
      balance_type: formState.balance_type || 'Cr',
      status: formState.status || 'Active',
      notes: formState.notes?.trim() || '',
      created_at: formState.created_at || new Date().toISOString().split('T')[0],
    };

    onSaveVendor(vendorToSave);
    setShowModal(false);
  };

  // Filtered and Sorted Vendors
  const filteredVendors = useMemo(() => {
    return vendors
      .filter((v) => {
        const matchesSearch =
          v.vendor_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          v.vendor_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (v.contact_person && v.contact_person.toLowerCase().includes(searchTerm.toLowerCase())) ||
          (v.city && v.city.toLowerCase().includes(searchTerm.toLowerCase())) ||
          v.phone.includes(searchTerm) ||
          (v.gstin && v.gstin.toLowerCase().includes(searchTerm.toLowerCase()));

        const matchesType = selectedType === 'all' || v.vendor_type === selectedType;
        const matchesStatus =
          selectedStatus === 'all'
            ? true
            : selectedStatus === 'active'
            ? v.status === 'Active'
            : selectedStatus === 'inactive'
            ? v.status === 'Inactive'
            : selectedStatus === 'balance'
            ? (v.opening_balance_cash > 0 || (v.opening_balance_gold_fine_gm || 0) > 0)
            : true;

        return matchesSearch && matchesType && matchesStatus;
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.vendor_name.localeCompare(b.vendor_name);
        if (sortBy === 'code') return a.vendor_code.localeCompare(b.vendor_code);
        if (sortBy === 'balance') return (b.opening_balance_cash || 0) - (a.opening_balance_cash || 0);
        return 0;
      });
  }, [vendors, searchTerm, selectedType, selectedStatus, sortBy]);

  // Aggregate Metrics
  const metrics = useMemo(() => {
    const totalActive = vendors.filter((v) => v.status === 'Active').length;
    const totalCashPayable = vendors
      .filter((v) => v.balance_type === 'Cr')
      .reduce((sum, v) => sum + (v.opening_balance_cash || 0), 0);
    const totalGoldGrams = vendors
      .filter((v) => v.balance_type === 'Cr')
      .reduce((sum, v) => sum + (v.opening_balance_gold_fine_gm || 0), 0);
    const totalSilverGrams = vendors
      .filter((v) => v.balance_type === 'Cr')
      .reduce((sum, v) => sum + (v.opening_balance_silver_fine_gm || 0), 0);

    return {
      totalActive,
      totalCashPayable,
      totalGoldGrams,
      totalSilverGrams,
    };
  }, [vendors]);

  // Export to CSV
  const handleExportCSV = () => {
    const headers = [
      'Vendor Code',
      'Vendor Name',
      'Category',
      'Contact Person',
      'Phone',
      'Email',
      'GSTIN',
      'City',
      'State',
      'Bank Name',
      'A/c No',
      'IFSC',
      'Opening Cash (INR)',
      'Balance Type',
      'Fine Gold (g)',
      'Fine Silver (g)',
      'Credit Limit (INR)',
      'Credit Days',
      'Status'
    ];

    const rows = filteredVendors.map((v) => [
      `"${v.vendor_code}"`,
      `"${v.vendor_name}"`,
      `"${v.vendor_type}"`,
      `"${v.contact_person || ''}"`,
      `"${v.phone}"`,
      `"${v.email || ''}"`,
      `"${v.gstin || ''}"`,
      `"${v.city}"`,
      `"${v.state}"`,
      `"${v.bank_name || ''}"`,
      `"${v.bank_account_no || ''}"`,
      `"${v.ifsc_code || ''}"`,
      v.opening_balance_cash,
      v.balance_type,
      v.opening_balance_gold_fine_gm || 0,
      v.opening_balance_silver_fine_gm || 0,
      v.credit_limit || 0,
      v.credit_days || 0,
      v.status
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `swarna_vendor_master_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className={`p-4 md:p-6 space-y-6 max-w-7xl mx-auto ${currentTheme.textPrimary}`}>
      {/* Top Banner & Title Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2.5">
            <div className="p-2.5 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-700 text-slate-950 font-bold shadow-md">
              <Building2 className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className={`text-xl font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-950'}`}>
                  Vendor & Supplier Master
                </h1>
                <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border shadow-2xs ${
                  isDark ? 'bg-amber-400/20 text-amber-300 border-amber-400/40' : 'bg-amber-100 text-amber-950 border-amber-400'
                }`}>
                  व्हेंडर व पुरवठादार व्यवस्थापन
                </span>
              </div>
              <p className={`text-xs font-semibold mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-700'}`}>
                Manage Bullion Dealers, Karigars, Casting Units, Wholesalers & auto-populate Purchase Inwards
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={handleExportCSV}
            className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center space-x-1.5 transition-all cursor-pointer shadow-xs ${
              isDark
                ? 'bg-white/10 hover:bg-white/15 border-white/15 text-white'
                : 'border-slate-300 bg-white hover:bg-slate-100 text-slate-900'
            }`}
            title="Download CSV"
          >
            <Download className={`w-4 h-4 ${isDark ? 'text-amber-400' : 'text-slate-700'}`} />
            <span className="hidden sm:inline">Export CSV</span>
          </button>

          <button
            onClick={() => handleOpenCreatePo()}
            className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-xs flex items-center space-x-1.5 transition-all cursor-pointer"
          >
            <ClipboardList className="w-4 h-4" />
            <span>+ Vendor Order (PO)</span>
          </button>

          <button
            onClick={handleOpenAdd}
            className={`px-4 py-2 rounded-xl font-bold text-xs shadow-md flex items-center space-x-2 transition-all cursor-pointer active:scale-95 ${
              isDark
                ? 'bg-[#E879F9] hover:bg-[#F0ABFC] text-[#15031E] font-bold shadow-sm'
                : 'bg-gradient-to-r from-blue-600 to-indigo-700 hover:from-blue-700 hover:to-indigo-800 text-white'
            }`}
          >
            <Plus className="w-4 h-4" />
            <span>Add New Vendor</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <div className={`p-4 rounded-2xl border transition-all ${
          isDark ? 'bg-[#121a2d] border-white/10 text-slate-100 shadow-xs' : 'bg-white border-slate-300 text-slate-800 shadow-xs'
        }`}>
          <div className={`flex items-center justify-between text-xs font-bold mb-1 ${
            'text-slate-700'
          }`}>
            <span>Active Suppliers</span>
            <Building2 className={`w-4 h-4 ${isDark ? 'text-amber-400' : 'text-blue-600'}`} />
          </div>
          <div className={`text-xl font-bold ${isDark ? 'text-white' : 'text-slate-950'}`}>
            {metrics.totalActive} <span className={`text-xs font-bold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>/ {vendors.length} Total</span>
          </div>
          <div className={`text-[11px] font-bold mt-1 ${isDark ? 'text-emerald-400' : 'text-emerald-800'}`}>
            ✓ Ready for Purchase & Orders
          </div>
        </div>

        <div className={`p-4 rounded-2xl border transition-all ${
          isDark ? 'bg-[#121a2d] border-white/10 text-slate-100 shadow-xs' : 'bg-white border-slate-300 text-slate-800 shadow-xs'
        }`}>
          <div className={`flex items-center justify-between text-xs font-bold mb-1 ${
            'text-slate-700'
          }`}>
            <span>Outstanding Payable (₹)</span>
            <CreditCard className="w-4 h-4 text-amber-500" />
          </div>
          <div className={`text-xl font-bold font-mono tracking-normal ${isDark ? 'text-amber-300' : 'text-amber-950'}`}>
            {formatCurrency(metrics.totalCashPayable)}
          </div>
          <div className={`text-[11px] font-semibold mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            Total ledger credit balance
          </div>
        </div>

        <div className={`p-4 rounded-2xl border transition-all ${
          isDark ? 'bg-[#121a2d] border-white/10 text-slate-100 shadow-xs' : 'bg-white border-slate-300 text-slate-800 shadow-xs'
        }`}>
          <div className={`flex items-center justify-between text-xs font-bold mb-1 ${
            'text-slate-700'
          }`}>
            <span>Fine Gold Due (g)</span>
            <Coins className="w-4 h-4 text-amber-500" />
          </div>
          <div className={`text-xl font-bold font-mono tracking-normal ${isDark ? 'text-amber-300' : 'text-amber-950'}`}>
            {formatWeight(metrics.totalGoldGrams)}
          </div>
          <div className={`text-[11px] font-semibold mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            ~{(metrics.totalGoldGrams / 11.664).toFixed(2)} tolas pure gold
          </div>
        </div>

        <div className={`p-4 rounded-2xl border transition-all ${
          isDark ? 'bg-[#121a2d] border-white/10 text-slate-100 shadow-xs' : 'bg-white border-slate-300 text-slate-800 shadow-xs'
        }`}>
          <div className={`flex items-center justify-between text-xs font-bold mb-1 ${
            'text-slate-700'
          }`}>
            <span>Fine Silver Due (g)</span>
            <Scale className={`w-4 h-4 ${isDark ? 'text-slate-400' : 'text-slate-600'}`} />
          </div>
          <div className={`text-xl font-bold font-mono tracking-normal ${isDark ? 'text-white' : 'text-slate-950'}`}>
            {formatWeight(metrics.totalSilverGrams)}
          </div>
          <div className={`text-[11px] font-semibold mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            ~{(metrics.totalSilverGrams / 1000).toFixed(2)} kg 999 silver
          </div>
        </div>
      </div>

      {/* Suppliers / Vendor Products Toggle */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setVendorViewMode('suppliers')}
          className={`px-4 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition ${
            vendorViewMode === 'suppliers'
              ? 'bg-[#97144d] text-white border-[#97144d] shadow-xs'
              : isDark
                ? 'bg-[#121a2d] border-white/10 text-slate-300'
                : 'bg-white border-slate-300 text-slate-700'
          }`}
        >
          Suppliers Directory ({vendors.length})
        </button>
        <button
          type="button"
          onClick={() => setVendorViewMode('products')}
          className={`px-4 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition ${
            vendorViewMode === 'products'
              ? 'bg-[#97144d] text-white border-[#97144d] shadow-xs'
              : isDark
                ? 'bg-[#121a2d] border-white/10 text-slate-300'
                : 'bg-white border-slate-300 text-slate-700'
          }`}
        >
          Available Vendor Products
        </button>
      </div>

      {vendorViewMode === 'products' ? (
        <VendorProductsPanel
          mode="jeweller"
          tenantId={effectiveTenantId}
          vendors={vendors}
          gold22kRate={gold22kRate}
          onOrderProduct={onSaveVendorOrder ? handleOrderFromVendorProduct : undefined}
        />
      ) : (
        <>
      {/* Filter and Search Bar */}
      <div className={`p-3 rounded-2xl border flex flex-col md:flex-row items-center justify-between gap-3 ${
        isDark ? 'bg-[#121a2d] border-white/10 text-slate-100 shadow-xs' : 'bg-white border-slate-300 text-slate-800 shadow-xs'
      }`}>
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-600" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by vendor name, code (SUP-101), mobile, GSTIN, city..."
            className={`w-full pl-9 pr-4 py-2 rounded-xl text-xs outline-hidden border transition-all font-medium ${
              isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
            }`}
          />
        </div>

        <div className="flex items-center space-x-2 w-full md:w-auto overflow-x-auto">
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className={`text-xs font-bold px-3 py-2 rounded-xl border outline-hidden cursor-pointer ${
              isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
            }`}
          >
            <option value="all">All Vendor Categories</option>
            {VENDOR_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>

          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className={`text-xs font-bold px-3 py-2 rounded-xl border outline-hidden cursor-pointer ${
              isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
            }`}
          >
            <option value="all">All Status</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive</option>
            <option value="balance">Has Outstanding Balance</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className={`text-xs font-bold px-3 py-2 rounded-xl border outline-hidden cursor-pointer ${
              isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
            }`}
          >
            <option value="name">Sort by Name</option>
            <option value="code">Sort by Code</option>
            <option value="balance">Sort by Balance Due</option>
          </select>
        </div>
      </div>

      {/* Vendors Interactive Data Table */}
      <div className={`rounded-2xl border overflow-hidden transition-all shadow-sm ${
        isDark ? 'bg-[#121a2d] border-white/10 text-slate-100 shadow-xs' : 'bg-white border-slate-300 text-slate-800 shadow-xs'
      }`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-800 text-slate-100 font-bold uppercase tracking-wider text-[11px] border-b border-slate-700">
              <tr>
                <th className="p-3.5 whitespace-nowrap">Vendor Code</th>
                <th className="p-3.5 whitespace-nowrap">Company & Category</th>
                <th className="p-3.5 whitespace-nowrap">Contact & Location</th>
                <th className="p-3.5 whitespace-nowrap">GSTIN & PAN</th>
                <th className="p-3.5 whitespace-nowrap text-right">Ledger Balance (₹)</th>
                <th className="p-3.5 whitespace-nowrap text-right">Fine Metal Due</th>
                <th className="p-3.5 whitespace-nowrap text-center">Status</th>
                <th className="p-3.5 whitespace-nowrap text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-sans">
              {filteredVendors.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-600">
                    <Building2 className="w-10 h-10 mx-auto mb-2 opacity-50 text-slate-500" />
                    <p className="font-bold text-slate-800 text-sm">No vendors found matching your filter</p>
                    <button
                      onClick={handleOpenAdd}
                      className="mt-3 px-4 py-2 rounded-lg bg-blue-700 text-white font-bold shadow-xs text-xs cursor-pointer shadow-sm hover:bg-blue-700"
                    >
                      + Create First Vendor
                    </button>
                  </td>
                </tr>
              ) : (
                filteredVendors.map((v) => (
                  <tr
                    key={v.id}
                    className={`transition-colors ${isDark ? 'hover:bg-white/5 bg-[#0b1324]' : 'hover:bg-amber-50/50 bg-white'}`}
                  >
                    {/* Code */}
                    <td className="p-3.5 font-mono whitespace-nowrap">
                      <span className="px-2.5 py-1 rounded-md bg-amber-100 text-amber-950 font-bold border border-amber-300 text-xs shadow-2xs">
                        {v.vendor_code}
                      </span>
                    </td>

                    {/* Name & Type */}
                    <td className="p-3.5">
                      <div className="font-bold text-slate-950 text-xs">
                        {v.vendor_name}
                      </div>
                      <div className="flex items-center space-x-1.5 mt-1 flex-wrap gap-y-1">
                        <span className="text-[10px] px-2 py-0.5 rounded-md font-semibold bg-indigo-100 text-indigo-950 border border-indigo-300">
                          {v.vendor_type}
                        </span>
                        {Boolean(v.credit_days && v.credit_days > 0) && (
                          <span className="text-[10px] text-slate-700 font-bold bg-slate-100 px-1.5 py-0.5 rounded border border-slate-300">
                            {v.credit_days}d credit
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Contact & Location */}
                    <td className="p-3.5">
                      <div className="font-bold text-emerald-950 flex items-center space-x-1">
                        <Phone className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        <span>{v.phone}</span>
                      </div>
                      <div className="text-[11px] text-slate-700 font-semibold flex items-center space-x-1 mt-0.5">
                        <MapPin className="w-3 h-3 text-slate-600 shrink-0" />
                        <span>{v.city ? `${v.city}, ${v.state.split(' ')[0]}` : v.state}</span>
                      </div>
                      {(() => {
                        const reg = getVendorRegisteredBranches(v, branches);
                        return (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {reg.isAllBranches ? (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-300 text-[9.5px] font-bold">
                                All {reg.allowedBranches.length} Showrooms
                              </span>
                            ) : (
                              reg.allowedBranches.map((br) => (
                                <span
                                  key={String(br.id)}
                                  className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-950 border border-amber-300 text-[9.5px] font-bold"
                                >
                                  {br.code} Only
                                </span>
                              ))
                            )}
                          </div>
                        );
                      })()}
                    </td>

                    {/* GSTIN & PAN */}
                    <td className="p-3.5 font-mono text-[11px]">
                      {v.gstin ? (
                        <div className="font-bold text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-300 inline-block">
                          {v.gstin}
                        </div>
                      ) : (
                        <span className="text-slate-600 font-semibold italic">Unregistered (URD)</span>
                      )}
                      {v.pan_no && (
                        <div className="text-[11px] text-slate-700 font-bold mt-0.5">
                          PAN: {v.pan_no}
                        </div>
                      )}
                    </td>

                    {/* Ledger Cash Balance */}
                    <td className="p-3.5 text-right font-mono whitespace-nowrap">
                      <div className={`text-xs font-bold ${v.balance_type === 'Cr' ? 'text-amber-950' : 'text-emerald-950'}`}>
                        {formatCurrency(v.opening_balance_cash)}
                      </div>
                      <span className="text-[10px] text-slate-700 font-bold font-sans">
                        {v.balance_type === 'Cr' ? '(Payable / Cr)' : '(Advance / Dr)'}
                      </span>
                    </td>

                    {/* Fine Metal Due */}
                    <td className="p-3.5 text-right font-mono whitespace-nowrap">
                      {(v.opening_balance_gold_fine_gm || 0) > 0 && (
                        <div className="text-amber-950 font-bold text-xs">
                          Au: {formatWeight(v.opening_balance_gold_fine_gm!)}
                        </div>
                      )}
                      {(v.opening_balance_silver_fine_gm || 0) > 0 && (
                        <div className="text-slate-800 font-bold text-[11px]">
                          Ag: {formatWeight(v.opening_balance_silver_fine_gm!)}
                        </div>
                      )}
                      {!(v.opening_balance_gold_fine_gm || 0) && !(v.opening_balance_silver_fine_gm || 0) && (
                        <span className="text-slate-500 font-bold font-sans text-[11px]">—</span>
                      )}
                    </td>

                    {/* Status */}
                    <td className="p-3.5 text-center whitespace-nowrap">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-semibold shadow-2xs ${
                        v.status === 'Active'
                          ? 'bg-emerald-100 text-emerald-950 border border-emerald-400'
                          : 'bg-slate-200 text-slate-900 border border-slate-400'
                      }`}>
                        {v.status}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="p-3.5 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center space-x-1.5">
                        <button
                          onClick={() => handleOpenCreatePo(v)}
                          className="px-2 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] shadow-sm flex items-center space-x-1 cursor-pointer"
                          title={`Create & Assign Purchase Order to ${v.vendor_name}`}
                        >
                          <ClipboardList className="w-3 h-3" />
                          <span className="hidden lg:inline text-[10px]">PO</span>
                        </button>

                        {/* Create Purchase Bill Button */}
                        {onNavigateToPurchase && (
                          <button
                            onClick={() => onNavigateToPurchase(v)}
                            className="px-2 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-[11px] shadow-sm flex items-center space-x-1 cursor-pointer"
                            title={`Create Purchase Bill for ${v.vendor_name} (F5)`}
                          >
                            <ShoppingBag className="w-3.5 h-3.5" />
                            <span className="hidden lg:inline text-[10px]">Buy</span>
                          </button>
                        )}

                        {/* Edit */}
                        <button
                          onClick={() => handleOpenEdit(v)}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-900 transition-colors cursor-pointer"
                          title="Edit Vendor Profile"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        {/* Delete */}
                        <button
                          onClick={() => {
                            if (window.confirm(`Are you sure you want to delete vendor "${v.vendor_name}" (${v.vendor_code})?`)) {
                              onDeleteVendor(v.id);
                            }
                          }}
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-700 hover:text-rose-900 transition-colors cursor-pointer"
                          title="Delete Vendor"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Active Vendor Orders (PO) Pipeline */}
      {vendorOrders.length > 0 && (
        <div className={`rounded-2xl border p-4 space-y-3 ${isDark ? 'bg-[#181C20] border-[#23282D] text-white' : 'bg-white border-slate-300 text-slate-900 shadow-xs'}`}>
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider flex items-center space-x-2">
              <ClipboardList className="w-4 h-4 text-amber-500" />
              <span>Active Vendor Purchase Orders ({vendorOrders.length})</span>
            </h2>
          </div>
          <div className={`overflow-x-auto border rounded-xl ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
            <table className="w-full text-left text-xs border-collapse">
              <thead className={isDark ? 'bg-white/5 text-slate-200 border-b border-white/10' : 'bg-slate-50 text-slate-700 border-b border-slate-200'}>
                <tr>
                  <th className="p-2.5">PO No</th>
                  <th className="p-2.5">Assigned Vendor</th>
                  <th className="p-2.5">Item & Purity</th>
                  <th className="p-2.5 text-right">Qty / Gross Wt</th>
                  <th className="p-2.5 text-right">Est. Value</th>
                  <th className="p-2.5 text-center">Status</th>
                  <th className="p-2.5 text-center">Next Step</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-white/10' : 'divide-slate-200'}`}>
                {vendorOrders.map((po) => (
                  <tr key={po.id} className={isDark ? 'hover:bg-white/5' : 'hover:bg-slate-50'}>
                    <td className="p-2.5 font-mono font-bold text-[#97144d]">{po.po_no}</td>
                    <td className="p-2.5 font-semibold">{po.vendor_name}</td>
                    <td className="p-2.5">{po.item_name} ({po.purity}%)</td>
                    <td className="p-2.5 text-right font-mono">{po.qty} pc / {formatWeight(po.gross_wt)}</td>
                    <td className="p-2.5 text-right font-mono font-bold">{formatCurrency(po.estimated_amount)}</td>
                    <td className="p-2.5 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        po.status === 'Received (Billed)'
                          ? 'bg-emerald-500/20 text-emerald-500'
                          : 'bg-amber-500/20 text-amber-500'
                      }`}>
                        {po.status}
                      </span>
                    </td>
                    <td className="p-2.5 text-center space-x-1.5 whitespace-nowrap">
                      {po.status !== 'Received (Billed)' && (
                        <button
                          type="button"
                          onClick={() => {
                            setSharingPo(po);
                            setPoTargetVendor(
                              vendors.find((v) => v.id === po.vendor_id || v.vendor_name === po.vendor_name) || null
                            );
                            setShowPoModal(true);
                          }}
                          className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-bold inline-flex items-center space-x-1 cursor-pointer"
                          title="Send PO Portal Link via WhatsApp"
                        >
                          <Send className="w-3 h-3" />
                          <span>WhatsApp</span>
                        </button>
                      )}
                      {po.status !== 'Received (Billed)' && onConvertVendorOrderToPurchase ? (
                        <button
                          onClick={() => onConvertVendorOrderToPurchase(po)}
                          className="px-2.5 py-1 rounded-lg bg-[#97144d] hover:bg-[#831244] text-white text-[10.5px] font-bold inline-flex items-center space-x-1 cursor-pointer"
                        >
                          <span>Receive in Purchase (F5)</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      ) : (
                        <span className="text-[11px] font-bold text-emerald-500 inline-flex items-center space-x-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{po.linked_purchase_invoice_no || 'Received'}</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

        </>
      )}

      {/* Minimal Add / Edit Vendor Modal Form (Portal, Required Fields Only) */}
      {showModal &&
        createPortal(
          <div
            style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
            className="fixed inset-0 z-[100] flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-[2px]"
          >
            <div
              className={`w-full max-w-lg rounded-2xl shadow-2xl border flex flex-col max-h-[90vh] overflow-hidden ${
                isDark ? 'bg-[#0b1324] border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
              }`}
            >
              <div className="px-4 py-3 bg-gradient-to-r from-[#880d43] via-[#97144d] to-[#6a0a34] text-white flex items-center justify-between shrink-0">
                <div className="flex items-center space-x-2">
                  <Building2 className="w-4 h-4 text-amber-300" />
                  <div>
                    <h2 className="text-sm font-bold leading-tight">
                      {editingVendor ? `Edit Vendor: ${editingVendor.vendor_name}` : 'New Vendor / Supplier'}
                    </h2>
                    <p className="text-[10.5px] text-rose-100/90">Required fields for GST billing & purchase inward</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmitForm} className="flex-1 overflow-y-auto p-4 space-y-3 text-xs font-sans">
                {Object.values(formErrors).length > 0 && (
                  <div className="p-2 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-500 text-[11px] font-semibold">
                    {Object.values(formErrors)[0]}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold mb-1 text-[11px]">
                      Vendor Code <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formState.vendor_code || ''}
                      onChange={(e) => setFormState({ ...formState, vendor_code: e.target.value.toUpperCase() })}
                      placeholder="e.g. SUP-108"
                      className={`w-full px-2.5 py-1.5 rounded-lg border font-mono font-bold ${
                        isDark ? 'bg-slate-800 border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
                      }`}
                      required
                    />
                  </div>

                  <div>
                    <label className="block font-bold mb-1 text-[11px]">
                      Mobile / Phone <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formState.phone || ''}
                      onChange={(e) => setFormState({ ...formState, phone: e.target.value })}
                      placeholder="+91 98201 98201"
                      className={`w-full px-2.5 py-1.5 rounded-lg border font-mono ${
                        isDark ? 'bg-slate-800 border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
                      }`}
                      required
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="block font-bold mb-1 text-[11px]">
                      Vendor / Company Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formState.vendor_name || ''}
                      onChange={(e) => setFormState({ ...formState, vendor_name: e.target.value })}
                      placeholder="e.g. Zaveri Bullion & Refinery"
                      className={`w-full px-2.5 py-1.5 rounded-lg border font-semibold ${
                        isDark ? 'bg-slate-800 border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
                      }`}
                      required
                    />
                  </div>

                  <div>
                    <label className="block font-bold mb-1 text-[11px]">
                      Category <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={formState.vendor_type || 'Bullion Dealer'}
                      onChange={(e) => setFormState({ ...formState, vendor_type: e.target.value as VendorType })}
                      className={`w-full px-2.5 py-1.5 rounded-lg border cursor-pointer ${
                        isDark ? 'bg-slate-800 border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    >
                      {VENDOR_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold mb-1 text-[11px]">
                      Supply State (GST) <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={formState.state || 'Maharashtra (27)'}
                      onChange={(e) => setFormState({ ...formState, state: e.target.value })}
                      className={`w-full px-2.5 py-1.5 rounded-lg border cursor-pointer ${
                        isDark ? 'bg-slate-800 border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    >
                      {Object.values(GST_STATE_CODES).map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-span-2">
                    <label className="block font-bold mb-1 text-[11px]">GSTIN (Optional — auto-detects State)</label>
                    <input
                      type="text"
                      maxLength={15}
                      value={formState.gstin || ''}
                      onChange={(e) => handleGstinChange(e.target.value)}
                      placeholder="e.g. 27AAACZ1234F1Z5"
                      className={`w-full px-2.5 py-1.5 rounded-lg border font-mono uppercase ${
                        isDark ? 'bg-slate-800 border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>

                  {/* Branch Access Scope (Single Showroom vs Shared Across Branches) */}
                  <div
                    className={`col-span-2 p-3 rounded-xl border space-y-2 ${
                      isDark ? 'bg-white/5 border-white/15' : 'bg-amber-50/60 border-amber-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-bold block">Showroom Branch Access &amp; Portal Control</span>
                        <span className="text-[10px] opacity-75">
                          Control whether this vendor sees alerts &amp; POs only for their onboarding branch or multiple branches
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const allIds = branches.map((b) => b.id);
                          const hasAll = allIds.every((id) => (formState.allowed_branch_ids || []).includes(id));
                          const onb = formState.onboarded_branch_id || defaultOnboardingBranchId;
                          setFormState((prev) => ({
                            ...prev,
                            allowed_branch_ids: hasAll ? [onb] : allIds,
                          }));
                        }}
                        className="px-2 py-1 rounded-lg bg-[#97144d] text-white text-[10px] font-bold cursor-pointer"
                      >
                        {branches.every((b) => (formState.allowed_branch_ids || []).includes(b.id))
                          ? 'Restrict to 1 Branch'
                          : 'Share All Branches'}
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold opacity-75 mb-0.5">Onboarded Branch</label>
                        <select
                          value={formState.onboarded_branch_id || defaultOnboardingBranchId}
                          onChange={(e) => {
                            const brId = e.target.value as BranchId;
                            setFormState((prev) => ({
                              ...prev,
                              onboarded_branch_id: brId,
                              allowed_branch_ids: prev.allowed_branch_ids?.includes(brId)
                                ? prev.allowed_branch_ids
                                : [...(prev.allowed_branch_ids || []), brId],
                            }));
                          }}
                          className={`w-full px-2 py-1 rounded border text-[11px] font-semibold ${
                            isDark ? 'bg-slate-800 border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
                          }`}
                        >
                          {branches.map((b) => (
                            <option key={String(b.id)} value={String(b.id)}>
                              {b.shortName || b.name} ({b.code})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold opacity-75 mb-0.5">Portal PIN (Optional 4-digit)</label>
                        <input
                          type="text"
                          maxLength={6}
                          value={formState.portal_pin || ''}
                          onChange={(e) => setFormState({ ...formState, portal_pin: e.target.value.replace(/\D/g, '') })}
                          placeholder="Auto OTP if blank"
                          className={`w-full px-2 py-1 rounded border font-mono text-[11px] ${
                            isDark ? 'bg-slate-800 border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
                          }`}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {branches.map((b) => {
                        const checked = (formState.allowed_branch_ids || []).includes(b.id);
                        return (
                          <button
                            key={String(b.id)}
                            type="button"
                            onClick={() => {
                              setFormState((prev) => {
                                const cur = prev.allowed_branch_ids || [];
                                const exists = cur.includes(b.id);
                                const next = exists ? cur.filter((x) => x !== b.id) : [...cur, b.id];
                                return {
                                  ...prev,
                                  allowed_branch_ids: next.length > 0 ? next : [b.id],
                                };
                              });
                            }}
                            className={`px-2 py-1 rounded-lg border text-[10.5px] font-bold cursor-pointer ${
                              checked
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : isDark
                                  ? 'bg-slate-800 border-white/20 text-slate-300'
                                  : 'bg-white border-slate-300 text-slate-700'
                            }`}
                          >
                            {checked ? '✓ ' : '+ '}
                            {b.city} ({b.code})
                          </button>
                        );
                      })}
                    </div>

                    <label className="flex items-center space-x-2 text-[11px] font-semibold cursor-pointer pt-0.5">
                      <input
                        type="checkbox"
                        checked={formState.portal_access_enabled !== false}
                        onChange={(e) => setFormState({ ...formState, portal_access_enabled: e.target.checked })}
                        className="rounded accent-[#97144d]"
                      />
                      <span>Allow Remote Vendor Portal Login via Mobile Number</span>
                    </label>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowOptionalDetails(!showOptionalDetails)}
                  className={`flex items-center space-x-1 text-[11px] font-bold cursor-pointer ${
                    isDark ? 'text-rose-300 hover:text-rose-200' : 'text-[#97144d] hover:underline'
                  }`}
                >
                  {showOptionalDetails ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  <span>{showOptionalDetails ? 'Hide Optional Details' : '+ Optional City, Bank & Opening Balances'}</span>
                </button>

                {showOptionalDetails && (
                  <div
                    className={`grid grid-cols-2 gap-2.5 p-2.5 rounded-xl border ${
                      isDark ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div>
                      <label className="block text-[10px] font-bold opacity-75 mb-0.5">City</label>
                      <input
                        type="text"
                        value={formState.city || ''}
                        onChange={(e) => setFormState({ ...formState, city: e.target.value })}
                        className={`w-full px-2 py-1 rounded border ${
                          isDark ? 'bg-slate-800 border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold opacity-75 mb-0.5">Contact Person</label>
                      <input
                        type="text"
                        value={formState.contact_person || ''}
                        onChange={(e) => setFormState({ ...formState, contact_person: e.target.value })}
                        className={`w-full px-2 py-1 rounded border ${
                          isDark ? 'bg-slate-800 border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold opacity-75 mb-0.5">Bank / IFSC</label>
                      <input
                        type="text"
                        value={formState.bank_name || ''}
                        onChange={(e) => setFormState({ ...formState, bank_name: e.target.value })}
                        placeholder="HDFC Bank"
                        className={`w-full px-2 py-1 rounded border ${
                          isDark ? 'bg-slate-800 border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold opacity-75 mb-0.5">Opening Balance (₹)</label>
                      <div className="flex space-x-1">
                        <input
                          type="number"
                          value={formState.opening_balance_cash || 0}
                          onChange={(e) => setFormState({ ...formState, opening_balance_cash: parseFloat(e.target.value) || 0 })}
                          className={`w-2/3 px-2 py-1 rounded border font-mono text-right ${
                            isDark ? 'bg-slate-800 border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
                          }`}
                        />
                        <select
                          value={formState.balance_type || 'Cr'}
                          onChange={(e) => setFormState({ ...formState, balance_type: e.target.value as 'Cr' | 'Dr' })}
                          className={`w-1/3 px-1 py-1 rounded border font-bold ${
                            isDark ? 'bg-slate-800 border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
                          }`}
                        >
                          <option value="Cr">Cr</option>
                          <option value="Dr">Dr</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                <div className={`pt-2.5 border-t flex items-center justify-end space-x-2 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                      isDark ? 'border-white/20 text-slate-300 hover:bg-white/10' : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg bg-[#97144d] hover:bg-[#831244] text-white text-xs font-bold shadow flex items-center space-x-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Vendor</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Unified Raise / Share Vendor Purchase Order Modal */}
      {onSaveVendorOrder && (
        <RaiseVendorPoModal
          isOpen={showPoModal}
          onClose={() => {
            setShowPoModal(false);
            setSharingPo(null);
            setPoPrefillProduct(null);
          }}
          vendors={vendors}
          gold24kRate={gold24kRate}
          gold22kRate={gold22kRate}
          silverRate={silverRate}
          existingPoCount={vendorOrders.length}
          existingPoNumbers={vendorOrders.map((p) => p.po_no)}
          branches={branches}
          activeBranchId={activeBranchId}
          tenantId={tenantId}
          tenantSlug={tenantSlug}
          companyName={companyName}
          preselectedVendor={poTargetVendor}
          existingPo={sharingPo}
          prefillProduct={poPrefillProduct}
          onSavePo={(po) => onSaveVendorOrder(po)}
          onPreviewVendorPortal={onPreviewVendorPortal}
        />
      )}
    </div>
  );
};
