import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Building2,
  MapPin,
  Phone,
  Mail,
  ShieldCheck,
  Users,
  Scale,
  Wallet,
  ShoppingBag,
  Plus,
  Edit3,
  Download,
  Printer,
  ArrowLeft,
  ArrowRight,
  Globe,
  CheckCircle2,
  X,
  Layers,
  Boxes,
  FileText,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import {
  BranchId,
  BranchInfo,
  CatalogueEnquiry,
  DayBookEntry,
  NewOrderBookingRecord,
  PurchaseRecord,
  RefineryRecord,
  SalesInvoiceRecord,
  ShopCatalogueConfig,
  StockItem,
} from '../../types/erp';
import {
  BranchStaffMember,
  buildBranchComparisonCsv,
  computeAllBranchesData,
  filterRecordsByBranch,
  sanitizeBranchCode,
} from '../../utils/branchEngine';
import { formatCurrency, formatWeight, roundTo } from '../../utils/calculations';
import { useTheme } from '../../context/ThemeContext';

interface BranchDetailsViewProps {
  branches: BranchInfo[];
  selectedBranch: BranchId;
  onSelectBranch: (branchId: BranchId) => void;
  onSaveBranch: (branch: BranchInfo, isNew: boolean) => void;
  stockItems: StockItem[];
  orders: NewOrderBookingRecord[];
  purchases: PurchaseRecord[];
  daybook: DayBookEntry[];
  salesInvoices?: SalesInvoiceRecord[];
  refineries?: RefineryRecord[];
  staffUsers?: BranchStaffMember[];
  shopCatalogues?: ShopCatalogueConfig[];
  catalogueEnquiries?: CatalogueEnquiry[];
  gold24kRate: number;
  gold22kRate: number;
  silverRate: number;
  onNavigateSection?: (actionId: string, branchId?: BranchId) => void;
  onOpenStorefrontPreview?: (shopSlug: string) => void;
  initialOpenAddBranch?: boolean;
  onConsumeAddBranch?: () => void;
}

type BranchSubTab = 'stock' | 'daybook' | 'orders_purchases' | 'staff_catalogue';

export const BranchDetailsView: React.FC<BranchDetailsViewProps> = ({
  branches,
  selectedBranch,
  onSelectBranch,
  onSaveBranch,
  stockItems,
  orders,
  purchases,
  daybook,
  salesInvoices = [],
  refineries = [],
  staffUsers = [],
  shopCatalogues = [],
  catalogueEnquiries = [],
  gold24kRate,
  gold22kRate,
  silverRate,
  onNavigateSection,
  onOpenStorefrontPreview,
  initialOpenAddBranch = false,
  onConsumeAddBranch,
}) => {
  const { isDark } = useTheme();
  const [branchSubTab, setBranchSubTab] = useState<BranchSubTab>('stock');
  const [editingBranch, setEditingBranch] = useState<BranchInfo | null>(null);
  const [isNewBranchModal, setIsNewBranchModal] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (initialOpenAddBranch) {
      const nextNum = String(branches.length + 1).padStart(2, '0');
      setFormError(null);
      setIsNewBranchModal(true);
      setEditingBranch({
        id: `branch-${Date.now().toString().slice(-5)}`,
        code: `BR-${nextNum}`,
        name: '',
        shortName: '',
        city: '',
        state: 'Maharashtra (27)',
        address: '',
        gstin: '',
        license: `HM-916-MH-${Math.floor(1000 + Math.random() * 8999)}`,
        phone: '',
        managerName: '',
        email: '',
        tag: 'Showroom',
        isHeadOffice: false,
        status: 'Active',
      });
      onConsumeAddBranch?.();
    }
  }, [initialOpenAddBranch]);

  const { summaries, consolidated } = useMemo(
    () =>
      computeAllBranchesData(branches, {
        stockItems,
        orders,
        purchases,
        daybook,
        salesInvoices,
        refineries,
        staffUsers,
        shopCatalogues,
        catalogueEnquiries,
        gold22kRate,
        gold24kRate,
        silverRate,
      }),
    [
      branches,
      stockItems,
      orders,
      purchases,
      daybook,
      salesInvoices,
      refineries,
      staffUsers,
      shopCatalogues,
      catalogueEnquiries,
      gold22kRate,
      gold24kRate,
      silverRate,
    ]
  );

  const activeBranchSummary = useMemo(() => {
    if (!selectedBranch || selectedBranch === 'all') return null;
    return summaries.find((s) => s.branch.id === selectedBranch) || summaries[0] || null;
  }, [selectedBranch, summaries]);

  const branchFilteredData = useMemo(() => {
    const targetBranch = activeBranchSummary ? activeBranchSummary.branch.id : 'all';
    const bStock = filterRecordsByBranch(stockItems, targetBranch);
    const bOrders = filterRecordsByBranch(orders, targetBranch);
    const bPurchases = filterRecordsByBranch(purchases, targetBranch);
    const bDaybook = filterRecordsByBranch(daybook, targetBranch);
    const bStaff = staffUsers.filter(
      (u) =>
        targetBranch === 'all' ||
        u.branchId === targetBranch ||
        (activeBranchSummary?.branch.isHeadOffice && u.branchId === 'all')
    );
    const linkedShop = shopCatalogues.find((s) => s.shopId === targetBranch);
    return { bStock, bOrders, bPurchases, bDaybook, bStaff, linkedShop };
  }, [
    activeBranchSummary,
    stockItems,
    orders,
    purchases,
    daybook,
    staffUsers,
    shopCatalogues,
  ]);

  const maxBranchValuation = useMemo(
    () => Math.max(1, ...summaries.map((s) => s.stockValuation)),
    [summaries]
  );

  const handleOpenAddModal = () => {
    const nextNum = String(branches.length + 1).padStart(2, '0');
    setFormError(null);
    setIsNewBranchModal(true);
    setEditingBranch({
      id: `branch-${Date.now().toString().slice(-5)}`,
      code: `BR-${nextNum}`,
      name: '',
      shortName: '',
      city: '',
      state: 'Maharashtra (27)',
      address: '',
      gstin: '',
      license: `HM-916-MH-${Math.floor(1000 + Math.random() * 8999)}`,
      phone: '',
      managerName: '',
      email: '',
      tag: 'Showroom',
      isHeadOffice: false,
      status: 'Active',
    });
  };

  const handleOpenEditModal = (branch: BranchInfo) => {
    setFormError(null);
    setIsNewBranchModal(false);
    setEditingBranch({ ...branch });
  };

  const handleSubmitBranchModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBranch) return;
    if (!editingBranch.name.trim() || !editingBranch.city.trim()) {
      setFormError('Branch Name and City are required.');
      return;
    }
    const cleanId = isNewBranchModal
      ? editingBranch.city
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') || editingBranch.id
      : String(editingBranch.id);

    const uniqueId =
      isNewBranchModal && branches.some((b) => b.id === cleanId)
        ? `${cleanId}-${Date.now().toString().slice(-3)}`
        : cleanId;

    onSaveBranch(
      {
        ...editingBranch,
        id: uniqueId,
        code: sanitizeBranchCode(editingBranch.code || editingBranch.city),
        name: editingBranch.name.trim(),
        shortName: editingBranch.shortName.trim() || editingBranch.name.trim(),
        city: editingBranch.city.trim(),
      },
      isNewBranchModal
    );
    setEditingBranch(null);
  };

  const handleExportCsv = () => {
    const csv = buildBranchComparisonCsv(summaries, consolidated);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Swarna_ERP_Branches_${selectedBranch}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const cardSurface = isDark
    ? 'bg-[#121a2d] border-white/12 text-white'
    : 'bg-white border-slate-200 text-slate-900 shadow-xs';
  const mutedText = isDark ? 'text-slate-400' : 'text-slate-500';
  const subtleSurface = isDark ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200';

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* Header & View Mode Switcher Bar */}
      <div className={`rounded-2xl border p-4 sm:p-5 ${cardSurface}`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start space-x-3">
            <div
              className={`p-2.5 rounded-xl border ${
                isDark
                  ? 'bg-[#97144d]/30 border-rose-400/30 text-amber-300'
                  : 'bg-rose-50 border-rose-200 text-[#97144d]'
              }`}
            >
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight">
                  Multi-Branch Network Hub
                </h1>
                <span
                  className={`text-[10.5px] font-bold px-2.5 py-0.5 rounded-full border ${
                    selectedBranch === 'all'
                      ? isDark
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : isDark
                        ? 'bg-amber-500/20 text-amber-300 border-amber-400/30'
                        : 'bg-amber-50 text-amber-800 border-amber-300'
                  }`}
                >
                  {selectedBranch === 'all'
                    ? `Consolidated View (${branches.length} Branches)`
                    : `Branch-Wise View: ${activeBranchSummary?.branch.shortName || selectedBranch}`}
                </span>
              </div>
              <p className={`text-xs mt-0.5 ${mutedText}`}>
                Switch effortlessly between All Branches Consolidated totals and Branch-Wise comprising details (statutory info, vault inventory, cashflow, orders & staff).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={handleExportCsv}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center space-x-1.5 cursor-pointer transition ${
                isDark
                  ? 'border-white/15 bg-white/5 hover:bg-white/10 text-slate-200'
                  : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
              }`}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center space-x-1.5 cursor-pointer transition ${
                isDark
                  ? 'border-white/15 bg-white/5 hover:bg-white/10 text-slate-200'
                  : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
              }`}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={handleOpenAddModal}
              className="px-3.5 py-1.5 rounded-xl bg-[#97144d] hover:bg-[#800f40] text-white text-xs font-bold flex items-center space-x-1.5 shadow-sm cursor-pointer transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add New Branch</span>
            </button>
          </div>
        </div>

        {/* Consolidated vs Branch-Wise Pill Switcher */}
        <div className="mt-4 pt-3 border-t border-black/10 flex flex-wrap items-center gap-2">
          <span className={`text-[11px] font-bold uppercase tracking-wider mr-1 ${mutedText}`}>
            Scope View:
          </span>
          <button
            type="button"
            onClick={() => onSelectBranch('all')}
            data-testid="branch-pill-all"
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center space-x-1.5 border ${
              selectedBranch === 'all'
                ? 'bg-[#97144d] text-white border-[#97144d] shadow-sm'
                : isDark
                  ? 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                  : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200/70'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>All Branches Consolidated ({branches.length})</span>
          </button>

          {branches.map((b) => {
            const isSelected = selectedBranch === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => onSelectBranch(b.id)}
                data-testid={`branch-pill-${b.id}`}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center space-x-1.5 border ${
                  isSelected
                    ? 'bg-[#97144d] text-white border-[#97144d] shadow-sm'
                    : isDark
                      ? 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-[#97144d]/50'
                }`}
              >
                <span className="font-mono text-[10px] opacity-80">{b.code}</span>
                <span>{b.shortName || b.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* MODE 1: ALL BRANCHES CONSOLIDATED VIEW                               */}
      {/* ===================================================================== */}
      {selectedBranch === 'all' && (
        <div className="space-y-4">
          {/* Consolidated Company KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className={`rounded-2xl border p-4 ${cardSurface}`}>
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
                <span className={mutedText}>Showroom Network</span>
                <Building2 className="w-4 h-4 text-[#97144d]" />
              </div>
              <div className="text-2xl font-extrabold font-mono mt-1.5">
                {consolidated.activeBranchCount} / {consolidated.totalBranchCount} Active
              </div>
              <div className={`text-[11px] mt-1 font-medium ${mutedText}`}>
                {consolidated.staffCount} Assigned Staff • {shopCatalogues.filter((s) => s.enabled).length} Digital Storefronts
              </div>
            </div>

            <div className={`rounded-2xl border p-4 ${cardSurface}`}>
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
                <span className={mutedText}>Combined Vault Stock</span>
                <Scale className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-2xl font-extrabold font-mono mt-1.5 text-amber-500">
                {formatCurrency(consolidated.stockValuation)}
              </div>
              <div className={`text-[11px] mt-1 font-medium ${mutedText}`}>
                {consolidated.stockCount} Lots ({consolidated.stockTotalQty} pcs) • Net {formatWeight(consolidated.stockNetWt)}
              </div>
            </div>

            <div className={`rounded-2xl border p-4 ${cardSurface}`}>
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
                <span className={mutedText}>Consolidated Collections</span>
                <Wallet className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-2xl font-extrabold font-mono mt-1.5 text-emerald-600">
                {formatCurrency(consolidated.totalCollections)}
              </div>
              <div className={`text-[11px] mt-1 font-medium ${mutedText}`}>
                Cash In: {formatCurrency(consolidated.cashReceived)} • Bank: {formatCurrency(consolidated.bankReceived)}
              </div>
            </div>

            <div className={`rounded-2xl border p-4 ${cardSurface}`}>
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
                <span className={mutedText}>Orders & Procurement</span>
                <ShoppingBag className="w-4 h-4 text-sky-500" />
              </div>
              <div className="text-2xl font-extrabold font-mono mt-1.5 text-sky-600">
                {formatCurrency(consolidated.ordersValue)}
              </div>
              <div className={`text-[11px] mt-1 font-medium ${mutedText}`}>
                {consolidated.ordersCount} Orders ({consolidated.activeOrdersCount} Active) • Purchases: {formatCurrency(consolidated.purchasesValue)}
              </div>
            </div>
          </div>

          {/* Branch Vault & Revenue Contribution Matrix Bar */}
          <div className={`rounded-2xl border p-4 sm:p-5 ${cardSurface}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-bold flex items-center space-x-2">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>Branch-Wise Contribution & Comparative Split</span>
                </h2>
                <p className={`text-[11px] ${mutedText}`}>
                  Click any showroom row or card below to drill into its dedicated Branch-Wise Comprising Details.
                </p>
              </div>
              <span className={`text-[11px] font-mono font-bold ${mutedText}`}>
                Total Combined Fine 24K Weight: {formatWeight(consolidated.stockFineWt)}
              </span>
            </div>

            <div className="space-y-3">
              {summaries.map((s) => {
                const sharePct =
                  consolidated.stockValuation > 0
                    ? roundTo((s.stockValuation / consolidated.stockValuation) * 100, 1)
                    : 0;
                const barWidth = Math.max(4, Math.round((s.stockValuation / maxBranchValuation) * 100));
                return (
                  <div key={s.branch.id} className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between text-xs gap-2">
                      <div className="flex items-center space-x-2">
                        <span className="font-mono text-[10.5px] font-bold px-2 py-0.5 rounded bg-[#97144d]/15 text-[#97144d]">
                          {s.branch.code}
                        </span>
                        <span className="font-bold">{s.branch.name}</span>
                        <span className={`text-[11px] ${mutedText}`}>({s.branch.city})</span>
                      </div>
                      <div className="flex items-center space-x-4 font-mono text-xs">
                        <span>
                          Vault: <strong>{formatCurrency(s.stockValuation)}</strong> ({sharePct}%)
                        </span>
                        <span className={mutedText}>
                          Collections: {formatCurrency(s.totalCollections)}
                        </span>
                      </div>
                    </div>
                    <div
                      className={`w-full h-2.5 rounded-full overflow-hidden ${
                        isDark ? 'bg-white/10' : 'bg-slate-100'
                      }`}
                    >
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#97144d] via-[#c2185b] to-amber-500 transition-all duration-300"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Comprehensive All-Branches Comparison Table */}
          <div className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
            <div className="px-4 py-3 border-b border-black/10 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold uppercase tracking-wider">
                All Branches Comprising Summary Matrix
              </h2>
              <span className={`text-[11px] font-medium ${mutedText}`}>
                Statutory, Vault, Cashflow, Orders & Staff Consolidated Table
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse min-w-[960px]">
                <thead>
                  <tr
                    className={`border-b text-[11px] uppercase tracking-wider font-bold ${
                      isDark ? 'bg-white/5 border-white/10 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <th className="p-3">Branch & Code</th>
                    <th className="p-3">City & Manager</th>
                    <th className="p-3">BIS License & GSTIN</th>
                    <th className="p-3 text-right">Vault Stock</th>
                    <th className="p-3 text-right">Net / Fine Wt</th>
                    <th className="p-3 text-right">Vault Valuation</th>
                    <th className="p-3 text-right">Orders Pipeline</th>
                    <th className="p-3 text-right">Cash + Bank In</th>
                    <th className="p-3 text-center">Staff</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className={isDark ? 'divide-y divide-white/10' : 'divide-y divide-slate-200'}>
                  {summaries.map((s) => (
                    <tr
                      key={s.branch.id}
                      className={`transition ${isDark ? 'hover:bg-white/5' : 'hover:bg-rose-50/40'}`}
                    >
                      <td className="p-3">
                        <div className="flex items-center space-x-2">
                          <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#97144d]/15 text-[#97144d]">
                            {s.branch.code}
                          </span>
                          <div>
                            <div className="font-bold flex items-center space-x-1.5">
                              <span>{s.branch.name}</span>
                              {s.branch.isHeadOffice && (
                                <span className="text-[9.5px] px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-600 font-bold">
                                  HQ
                                </span>
                              )}
                            </div>
                            <div className={`text-[10.5px] ${mutedText}`}>{s.branch.phone}</div>
                          </div>
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="font-semibold">{s.branch.city}</div>
                        <div className={`text-[10.5px] ${mutedText}`}>Mgr: {s.branch.managerName || 'Unassigned'}</div>
                      </td>
                      <td className="p-3 font-mono text-[11px]">
                        <div className="font-bold">{s.branch.license}</div>
                        <div className={mutedText}>{s.branch.gstin || '—'}</div>
                      </td>
                      <td className="p-3 text-right font-mono">
                        <div className="font-bold">{s.stockCount} lots</div>
                        <div className={`text-[10.5px] ${mutedText}`}>{s.stockTotalQty} pcs</div>
                      </td>
                      <td className="p-3 text-right font-mono">
                        <div className="font-bold">{formatWeight(s.stockNetWt)}</div>
                        <div className={`text-[10.5px] ${mutedText}`}>Fine: {formatWeight(s.stockFineWt)}</div>
                      </td>
                      <td className="p-3 text-right font-mono font-bold text-amber-600">
                        {formatCurrency(s.stockValuation)}
                      </td>
                      <td className="p-3 text-right font-mono">
                        <div className="font-bold">{formatCurrency(s.ordersValue)}</div>
                        <div className={`text-[10.5px] ${mutedText}`}>{s.ordersCount} orders</div>
                      </td>
                      <td className="p-3 text-right font-mono">
                        <div className="font-bold text-emerald-600">{formatCurrency(s.totalCollections)}</div>
                        <div className={`text-[10.5px] ${mutedText}`}>
                          Pur: {formatCurrency(s.purchasesValue)}
                        </div>
                      </td>
                      <td className="p-3 text-center font-mono font-bold">{s.staffCount}</td>
                      <td className="p-3 text-right">
                        <div className="inline-flex items-center space-x-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectBranch(s.branch.id)}
                            className="px-2.5 py-1 rounded-lg bg-[#97144d] hover:bg-[#800f40] text-white text-[11px] font-bold cursor-pointer inline-flex items-center space-x-1 transition"
                          >
                            <span>Branch View</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(s.branch)}
                            className={`p-1.5 rounded-lg border cursor-pointer transition ${
                              isDark ? 'border-white/15 hover:bg-white/10' : 'border-slate-300 hover:bg-slate-100'
                            }`}
                            title="Edit Branch Details"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {/* Consolidated Grand Total Row */}
                  <tr
                    className={`font-extrabold font-mono border-t-2 ${
                      isDark ? 'bg-[#97144d]/20 border-[#97144d]/60 text-white' : 'bg-rose-50 border-rose-300 text-slate-900'
                    }`}
                  >
                    <td className="p-3 font-sans" colSpan={3}>
                      ALL BRANCHES CONSOLIDATED TOTAL ({consolidated.totalBranchCount} Showrooms)
                    </td>
                    <td className="p-3 text-right">
                      {consolidated.stockCount} lots / {consolidated.stockTotalQty} pcs
                    </td>
                    <td className="p-3 text-right">
                      {formatWeight(consolidated.stockNetWt)}
                    </td>
                    <td className="p-3 text-right text-amber-600">
                      {formatCurrency(consolidated.stockValuation)}
                    </td>
                    <td className="p-3 text-right">
                      {formatCurrency(consolidated.ordersValue)} ({consolidated.ordersCount})
                    </td>
                    <td className="p-3 text-right text-emerald-600">
                      {formatCurrency(consolidated.totalCollections)}
                    </td>
                    <td className="p-3 text-center">{consolidated.staffCount}</td>
                    <td className="p-3 text-right font-sans text-[11px]">Consolidated</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Comprehensive Showroom Cards Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {summaries.map((s) => (
              <div key={s.branch.id} className={`rounded-2xl border p-4 space-y-3 flex flex-col justify-between ${cardSurface}`}>
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="font-mono text-[10.5px] font-bold px-2 py-0.5 rounded bg-[#97144d] text-white">
                          {s.branch.code}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            s.branch.status === 'Active'
                              ? 'bg-emerald-500/15 text-emerald-600'
                              : 'bg-slate-500/15 text-slate-500'
                          }`}
                        >
                          {s.branch.status}
                        </span>
                        {s.branch.isHeadOffice && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-600">
                            Head Office
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-extrabold mt-1.5">{s.branch.name}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenEditModal(s.branch)}
                      className={`p-1.5 rounded-lg border cursor-pointer transition ${
                        isDark ? 'border-white/15 hover:bg-white/10' : 'border-slate-200 hover:bg-slate-100'
                      }`}
                      title="Edit branch profile"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Statutory & Contact Info */}
                  <div className={`rounded-xl border p-2.5 text-[11px] space-y-1 ${subtleSurface}`}>
                    <div className="flex items-start space-x-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#97144d] shrink-0 mt-0.5" />
                      <span>{s.branch.address || `${s.branch.city}, ${s.branch.state}`}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="flex items-center space-x-1 font-mono">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                        <span>BIS: {s.branch.license}</span>
                      </span>
                      <span className="font-mono">{s.branch.gstin || 'No GSTIN'}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center space-x-1">
                        <Users className="w-3.5 h-3.5 text-sky-500" />
                        <span>Mgr: {s.branch.managerName || '—'} ({s.staffCount} staff)</span>
                      </span>
                      <span className="flex items-center space-x-1 font-mono">
                        <Phone className="w-3 h-3" />
                        <span>{(s.branch.phone || '').split('/')[0]}</span>
                      </span>
                    </div>
                  </div>

                  {/* Metal Split & Financials */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className={`rounded-xl border p-2.5 ${subtleSurface}`}>
                      <span className={`text-[10px] uppercase font-bold ${mutedText}`}>Vault Stock</span>
                      <div className="font-mono font-extrabold text-amber-600 mt-0.5">
                        {formatCurrency(s.stockValuation)}
                      </div>
                      <div className={`text-[10px] font-mono ${mutedText}`}>
                        Gold {s.metalBreakdown.goldWt.toFixed(1)}g • Sil {s.metalBreakdown.silverWt.toFixed(1)}g • Dia {s.metalBreakdown.diamondWt.toFixed(1)}g
                      </div>
                    </div>
                    <div className={`rounded-xl border p-2.5 ${subtleSurface}`}>
                      <span className={`text-[10px] uppercase font-bold ${mutedText}`}>Collections & Orders</span>
                      <div className="font-mono font-extrabold text-emerald-600 mt-0.5">
                        {formatCurrency(s.totalCollections)}
                      </div>
                      <div className={`text-[10px] font-mono ${mutedText}`}>
                        {s.ordersCount} Orders • {s.catalogueEnquiriesCount} Enq
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Quick Actions */}
                <div className="pt-2 border-t border-black/10 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectBranch(s.branch.id)}
                    className="flex-1 py-1.5 px-3 rounded-xl bg-[#97144d] hover:bg-[#800f40] text-white text-xs font-bold cursor-pointer transition flex items-center justify-center space-x-1.5"
                  >
                    <span>Inspect Branch-Wise</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  {onNavigateSection && (
                    <button
                      type="button"
                      onClick={() => onNavigateSection('stock_report', s.branch.id)}
                      className={`py-1.5 px-3 rounded-xl border text-xs font-bold cursor-pointer transition ${
                        isDark ? 'border-white/15 hover:bg-white/10' : 'border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      Vault Stock
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODE 2: BRANCH-WISE DETAILED VIEW                                     */}
      {/* ===================================================================== */}
      {selectedBranch !== 'all' && activeBranchSummary && (
        <div className="space-y-4">
          {/* Branch Profile Header Card */}
          <div className={`rounded-2xl border p-4 sm:p-5 ${cardSurface}`}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectBranch('all')}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center space-x-1 cursor-pointer transition ${
                      isDark ? 'border-white/15 hover:bg-white/10' : 'border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>All Branches Consolidated</span>
                  </button>
                  <span className="font-mono text-xs font-extrabold px-2.5 py-0.5 rounded bg-[#97144d] text-white">
                    {activeBranchSummary.branch.code}
                  </span>
                  {activeBranchSummary.branch.isHeadOffice && (
                    <span className="text-[10.5px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-600">
                      Headquarters
                    </span>
                  )}
                  <span className="text-[10.5px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600">
                    {activeBranchSummary.branch.status}
                  </span>
                </div>

                <h2 className="text-xl font-extrabold">{activeBranchSummary.branch.name}</h2>
                <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-xs ${mutedText}`}>
                  <span className="flex items-center space-x-1">
                    <MapPin className="w-3.5 h-3.5 text-[#97144d]" />
                    <span>{activeBranchSummary.branch.address || `${activeBranchSummary.branch.city}, ${activeBranchSummary.branch.state}`}</span>
                  </span>
                  <span className="flex items-center space-x-1 font-mono">
                    <Phone className="w-3.5 h-3.5" />
                    <span>{activeBranchSummary.branch.phone || '—'}</span>
                  </span>
                  {activeBranchSummary.branch.email && (
                    <span className="flex items-center space-x-1">
                      <Mail className="w-3.5 h-3.5" />
                      <span>{activeBranchSummary.branch.email}</span>
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-mono">
                  <span>
                    BIS License: <strong>{activeBranchSummary.branch.license}</strong>
                  </span>
                  <span>
                    GSTIN: <strong>{activeBranchSummary.branch.gstin || 'Unregistered'}</strong>
                  </span>
                  <span>
                    Branch Manager: <strong className="font-sans">{activeBranchSummary.branch.managerName || '—'}</strong>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={() => handleOpenEditModal(activeBranchSummary.branch)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center space-x-1.5 cursor-pointer transition ${
                    isDark ? 'border-white/15 hover:bg-white/10' : 'border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Branch Details</span>
                </button>
                {onNavigateSection && (
                  <button
                    type="button"
                    onClick={() => onNavigateSection('day_book', activeBranchSummary.branch.id)}
                    className="px-3 py-1.5 rounded-xl bg-[#97144d] hover:bg-[#800f40] text-white text-xs font-bold cursor-pointer transition"
                  >
                    Open Branch Day Book
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Branch-Wise KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className={`rounded-2xl border p-4 ${cardSurface}`}>
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
                <span className={mutedText}>Branch Vault Stock</span>
                <Boxes className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-xl font-extrabold font-mono text-amber-600 mt-1.5">
                {formatCurrency(activeBranchSummary.stockValuation)}
              </div>
              <div className={`text-[11px] mt-1 ${mutedText}`}>
                {activeBranchSummary.stockCount} lots ({activeBranchSummary.stockTotalQty} pcs) • Net {formatWeight(activeBranchSummary.stockNetWt)}
              </div>
            </div>

            <div className={`rounded-2xl border p-4 ${cardSurface}`}>
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
                <span className={mutedText}>Branch Collections</span>
                <Wallet className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-xl font-extrabold font-mono text-emerald-600 mt-1.5">
                {formatCurrency(activeBranchSummary.totalCollections)}
              </div>
              <div className={`text-[11px] mt-1 ${mutedText}`}>
                Cash In: {formatCurrency(activeBranchSummary.cashReceived)} • Bank In: {formatCurrency(activeBranchSummary.bankReceived)}
              </div>
            </div>

            <div className={`rounded-2xl border p-4 ${cardSurface}`}>
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
                <span className={mutedText}>Branch Orders & Purchases</span>
                <ShoppingBag className="w-4 h-4 text-sky-500" />
              </div>
              <div className="text-xl font-extrabold font-mono text-sky-600 mt-1.5">
                {formatCurrency(activeBranchSummary.ordersValue)}
              </div>
              <div className={`text-[11px] mt-1 ${mutedText}`}>
                {activeBranchSummary.ordersCount} Orders • {activeBranchSummary.purchasesCount} Purchases ({formatCurrency(activeBranchSummary.purchasesValue)})
              </div>
            </div>

            <div className={`rounded-2xl border p-4 ${cardSurface}`}>
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
                <span className={mutedText}>Team & Digital Catalogue</span>
                <Globe className="w-4 h-4 text-[#97144d]" />
              </div>
              <div className="text-xl font-extrabold font-mono mt-1.5">
                {activeBranchSummary.staffCount} Staff Members
              </div>
              <div className={`text-[11px] mt-1 ${mutedText}`}>
                Storefront: {activeBranchSummary.catalogueEnabled ? 'Live' : 'Not Configured'} • {activeBranchSummary.catalogueEnquiriesCount} Enquiries
              </div>
            </div>
          </div>

          {/* Branch-Wise Comprising Sub-Tabs */}
          <div className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
            <div className="px-4 py-2.5 border-b border-black/10 flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'stock', label: `Vault Stock (${branchFilteredData.bStock.length})` },
                  { id: 'daybook', label: `Day Book & Cashflow (${branchFilteredData.bDaybook.length})` },
                  {
                    id: 'orders_purchases',
                    label: `Orders & Purchases (${branchFilteredData.bOrders.length + branchFilteredData.bPurchases.length})`,
                  },
                  { id: 'staff_catalogue', label: `Staff & Storefront (${branchFilteredData.bStaff.length})` },
                ] as { id: BranchSubTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setBranchSubTab(tab.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    branchSubTab === tab.id
                      ? 'bg-[#97144d] text-white shadow-xs'
                      : isDark
                        ? 'text-slate-300 hover:bg-white/10'
                        : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="p-4">
              {branchSubTab === 'stock' && (
                <div className="overflow-x-auto">
                  {branchFilteredData.bStock.length === 0 ? (
                    <div className={`text-center py-8 text-xs ${mutedText}`}>
                      No vault stock assigned to this branch yet.
                    </div>
                  ) : (
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className={`border-b font-bold ${isDark ? 'border-white/10 text-slate-300' : 'border-slate-200 text-slate-700'}`}>
                          <th className="p-2.5">Tag / ID</th>
                          <th className="p-2.5">Item Name</th>
                          <th className="p-2.5">Category</th>
                          <th className="p-2.5 text-center">Qty</th>
                          <th className="p-2.5 text-right">Net Wt</th>
                          <th className="p-2.5 text-right">Purity</th>
                          <th className="p-2.5 text-right">Valuation</th>
                        </tr>
                      </thead>
                      <tbody className={isDark ? 'divide-y divide-white/10' : 'divide-y divide-slate-200'}>
                        {branchFilteredData.bStock.map((it) => (
                          <tr key={it.id}>
                            <td className="p-2.5 font-mono text-[11px]">{it.tag_no || it.id}</td>
                            <td className="p-2.5 font-semibold">{it.item_name}</td>
                            <td className="p-2.5">{it.category}{it.is_urd ? ' (URD)' : ''}</td>
                            <td className="p-2.5 text-center font-mono">{it.qty}</td>
                            <td className="p-2.5 text-right font-mono">{formatWeight(it.net_wt)}</td>
                            <td className="p-2.5 text-right font-mono">{it.purity}%</td>
                            <td className="p-2.5 text-right font-mono font-bold text-amber-600">
                              {formatCurrency(it.total_value || it.net_wt * gold22kRate)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {branchSubTab === 'daybook' && (
                <div className="overflow-x-auto">
                  {branchFilteredData.bDaybook.length === 0 ? (
                    <div className={`text-center py-8 text-xs ${mutedText}`}>
                      No Day Book vouchers recorded under this branch yet.
                    </div>
                  ) : (
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className={`border-b font-bold ${isDark ? 'border-white/10 text-slate-300' : 'border-slate-200 text-slate-700'}`}>
                          <th className="p-2.5">Date</th>
                          <th className="p-2.5">Voucher #</th>
                          <th className="p-2.5">Type</th>
                          <th className="p-2.5">Details</th>
                          <th className="p-2.5 text-right">Cash In/Out</th>
                          <th className="p-2.5 text-right">Bank In/Out</th>
                        </tr>
                      </thead>
                      <tbody className={isDark ? 'divide-y divide-white/10' : 'divide-y divide-slate-200'}>
                        {branchFilteredData.bDaybook.map((d) => (
                          <tr key={d.id}>
                            <td className="p-2.5 font-mono">{d.date}</td>
                            <td className="p-2.5 font-mono font-bold">{d.invoice_no}</td>
                            <td className="p-2.5">{d.invoice_type}</td>
                            <td className="p-2.5">{d.details}</td>
                            <td className="p-2.5 text-right font-mono">
                              {d.cash_received > 0 ? `+${formatCurrency(d.cash_received)}` : d.cash_payment > 0 ? `-${formatCurrency(d.cash_payment)}` : '—'}
                            </td>
                            <td className="p-2.5 text-right font-mono">
                              {d.bank_received > 0 ? `+${formatCurrency(d.bank_received)}` : d.bank_payment > 0 ? `-${formatCurrency(d.bank_payment)}` : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {branchSubTab === 'orders_purchases' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className={`rounded-xl border p-3.5 ${subtleSurface}`}>
                    <h4 className="font-bold text-xs uppercase tracking-wider mb-2.5 flex items-center space-x-1.5">
                      <ShoppingBag className="w-3.5 h-3.5 text-[#97144d]" />
                      <span>Customer Orders ({branchFilteredData.bOrders.length})</span>
                    </h4>
                    <div className="space-y-2">
                      {branchFilteredData.bOrders.length === 0 ? (
                        <div className={`text-xs ${mutedText}`}>No customer orders in this branch.</div>
                      ) : (
                        branchFilteredData.bOrders.map((o) => (
                          <div key={o.id} className={`rounded-lg border p-2.5 flex items-center justify-between text-xs ${cardSurface}`}>
                            <div>
                              <div className="font-bold">{o.order_no} • {o.header.customer_n}</div>
                              <div className={`text-[10.5px] ${mutedText}`}>
                                {o.items[0]?.item_name} • {o.status}
                              </div>
                            </div>
                            <div className="text-right font-mono font-bold">
                              {formatCurrency(o.payment?.amount || 0)}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className={`rounded-xl border p-3.5 ${subtleSurface}`}>
                    <h4 className="font-bold text-xs uppercase tracking-wider mb-2.5 flex items-center space-x-1.5">
                      <FileText className="w-3.5 h-3.5 text-sky-500" />
                      <span>Supplier Purchases ({branchFilteredData.bPurchases.length})</span>
                    </h4>
                    <div className="space-y-2">
                      {branchFilteredData.bPurchases.length === 0 ? (
                        <div className={`text-xs ${mutedText}`}>No supplier purchases in this branch.</div>
                      ) : (
                        branchFilteredData.bPurchases.map((p) => (
                          <div key={p.id} className={`rounded-lg border p-2.5 flex items-center justify-between text-xs ${cardSurface}`}>
                            <div>
                              <div className="font-bold">{p.header.invoice_no} • {p.header.supplier_name}</div>
                              <div className={`text-[10.5px] ${mutedText}`}>
                                {p.header.invoice_date} • {p.items.length} lots
                              </div>
                            </div>
                            <div className="text-right font-mono font-bold">
                              {formatCurrency(p.payment?.bill_amount || 0)}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              {branchSubTab === 'staff_catalogue' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className={`rounded-xl border p-3.5 ${subtleSurface}`}>
                    <h4 className="font-bold text-xs uppercase tracking-wider mb-2.5 flex items-center space-x-1.5">
                      <Users className="w-3.5 h-3.5 text-[#97144d]" />
                      <span>Assigned Branch Staff ({branchFilteredData.bStaff.length})</span>
                    </h4>
                    <div className="space-y-2">
                      {branchFilteredData.bStaff.length === 0 ? (
                        <div className={`text-xs ${mutedText}`}>No staff assigned directly to this branch.</div>
                      ) : (
                        branchFilteredData.bStaff.map((u) => (
                          <div key={u.code} className={`rounded-lg border p-2.5 flex items-center justify-between text-xs ${cardSurface}`}>
                            <div>
                              <div className="font-bold">{u.name}</div>
                              <div className={`text-[10.5px] font-mono ${mutedText}`}>{u.code} • {u.phone || '—'}</div>
                            </div>
                            <span className="px-2 py-0.5 rounded-full bg-[#97144d]/15 text-[#97144d] text-[10.5px] font-bold">
                              {u.role}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className={`rounded-xl border p-3.5 ${subtleSurface}`}>
                    <h4 className="font-bold text-xs uppercase tracking-wider mb-2.5 flex items-center space-x-1.5">
                      <Globe className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Digital Showroom Catalogue</span>
                    </h4>
                    {branchFilteredData.linkedShop ? (
                      <div className="space-y-2.5 text-xs">
                        <div className="font-bold text-sm">{branchFilteredData.linkedShop.shopName}</div>
                        <div className={mutedText}>{branchFilteredData.linkedShop.address}</div>
                        <div className="flex flex-wrap gap-2 font-mono text-[11px]">
                          <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-600 font-bold">
                            {branchFilteredData.linkedShop.enabled ? 'Storefront Active' : 'Paused'}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-600 font-bold">
                            {branchFilteredData.linkedShop.showPrices ? 'Prices Shown' : 'Price on Request'}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2 pt-1">
                          {onOpenStorefrontPreview && (
                            <button
                              type="button"
                              onClick={() => onOpenStorefrontPreview(branchFilteredData.linkedShop!.shopSlug)}
                              className="px-3 py-1.5 rounded-xl bg-[#97144d] hover:bg-[#800f40] text-white text-xs font-bold inline-flex items-center space-x-1.5 cursor-pointer transition"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Open Public Storefront</span>
                            </button>
                          )}
                          {onNavigateSection && (
                            <button
                              type="button"
                              onClick={() => onNavigateSection('catalogue', activeBranchSummary.branch.id)}
                              className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition ${
                                isDark ? 'border-white/15 hover:bg-white/10' : 'border-slate-300 hover:bg-white'
                              }`}
                            >
                              Manage QR & Items
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className={`text-xs ${mutedText}`}>
                        No digital catalogue linked yet for this branch. Create one from the Catalogue Studio.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Branch Modal */}
      {editingBranch &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[95] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setEditingBranch(null);
            }}
          >
            <div
              className={`w-full max-w-xl rounded-2xl border shadow-2xl overflow-hidden ${
                isDark ? 'bg-[#0b1324] border-white/15 text-white' : 'bg-white border-slate-300 text-slate-900'
              }`}
            >
              <div className="px-5 py-3.5 bg-gradient-to-r from-[#97144d] to-[#6a0a34] text-white flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Building2 className="w-5 h-5 text-amber-300" />
                  <h3 className="font-bold text-sm">
                    {isNewBranchModal ? 'Add New Showroom Branch' : `Edit Branch — ${editingBranch.code}`}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingBranch(null)}
                  className="p-1 rounded-lg hover:bg-white/20 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmitBranchModal} className="p-5 space-y-3 text-xs">
                {formError && (
                  <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-400/40 text-rose-500 font-semibold">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold mb-1">Branch Code *</label>
                    <input
                      type="text"
                      value={editingBranch.code}
                      onChange={(e) => setEditingBranch({ ...editingBranch, code: e.target.value })}
                      placeholder="NSK-04"
                      className={`w-full px-3 py-1.5 rounded-lg border outline-hidden font-mono ${
                        isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                      }`}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold mb-1">Branch / Showroom Name *</label>
                    <input
                      type="text"
                      value={editingBranch.name}
                      onChange={(e) => setEditingBranch({ ...editingBranch, name: e.target.value })}
                      placeholder="Nashik College Road Showroom"
                      className={`w-full px-3 py-1.5 rounded-lg border outline-hidden ${
                        isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                      }`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold mb-1">Short Label</label>
                    <input
                      type="text"
                      value={editingBranch.shortName}
                      onChange={(e) => setEditingBranch({ ...editingBranch, shortName: e.target.value })}
                      placeholder="Nashik Showroom"
                      className={`w-full px-3 py-1.5 rounded-lg border outline-hidden ${
                        isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">City *</label>
                    <input
                      type="text"
                      value={editingBranch.city}
                      onChange={(e) => setEditingBranch({ ...editingBranch, city: e.target.value })}
                      placeholder="Nashik"
                      className={`w-full px-3 py-1.5 rounded-lg border outline-hidden ${
                        isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Manager Name</label>
                    <input
                      type="text"
                      value={editingBranch.managerName}
                      onChange={(e) => setEditingBranch({ ...editingBranch, managerName: e.target.value })}
                      placeholder="Sneha Joshi"
                      className={`w-full px-3 py-1.5 rounded-lg border outline-hidden ${
                        isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                      }`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold mb-1">BIS Hallmark License</label>
                    <input
                      type="text"
                      value={editingBranch.license}
                      onChange={(e) => setEditingBranch({ ...editingBranch, license: e.target.value })}
                      className={`w-full px-3 py-1.5 rounded-lg border outline-hidden font-mono ${
                        isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">GSTIN Number</label>
                    <input
                      type="text"
                      value={editingBranch.gstin}
                      onChange={(e) => setEditingBranch({ ...editingBranch, gstin: e.target.value })}
                      className={`w-full px-3 py-1.5 rounded-lg border outline-hidden font-mono ${
                        isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                      }`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold mb-1">Phone Number</label>
                    <input
                      type="text"
                      value={editingBranch.phone}
                      onChange={(e) => setEditingBranch({ ...editingBranch, phone: e.target.value })}
                      placeholder="0253-2345678 / +91 98200 55443"
                      className={`w-full px-3 py-1.5 rounded-lg border outline-hidden ${
                        isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Branch Email</label>
                    <input
                      type="email"
                      value={editingBranch.email || ''}
                      onChange={(e) => setEditingBranch({ ...editingBranch, email: e.target.value })}
                      placeholder="nashik@akshayjewellers.in"
                      className={`w-full px-3 py-1.5 rounded-lg border outline-hidden ${
                        isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                      }`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold mb-1">Full Showroom Address</label>
                  <input
                    type="text"
                    value={editingBranch.address}
                    onChange={(e) => setEditingBranch({ ...editingBranch, address: e.target.value })}
                    className={`w-full px-3 py-1.5 rounded-lg border outline-hidden ${
                      isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                    }`}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <label className="inline-flex items-center space-x-2 cursor-pointer font-semibold">
                    <input
                      type="checkbox"
                      checked={Boolean(editingBranch.isHeadOffice)}
                      onChange={(e) =>
                        setEditingBranch({ ...editingBranch, isHeadOffice: e.target.checked })
                      }
                    />
                    <span>Mark as Head Office</span>
                  </label>

                  <div className="flex items-center space-x-2">
                    <span className="font-bold">Status:</span>
                    <select
                      value={editingBranch.status}
                      onChange={(e) =>
                        setEditingBranch({
                          ...editingBranch,
                          status: e.target.value as 'Active' | 'Inactive',
                        })
                      }
                      className={`px-2.5 py-1 rounded-lg border outline-hidden ${
                        isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                      }`}
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>
                </div>

                <div className="pt-3 border-t border-black/10 flex justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setEditingBranch(null)}
                    className={`px-4 py-1.5 rounded-xl border font-bold cursor-pointer ${
                      isDark ? 'border-white/15 hover:bg-white/10' : 'border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-1.5 rounded-xl bg-[#97144d] hover:bg-[#800f40] text-white font-bold cursor-pointer flex items-center space-x-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isNewBranchModal ? 'Create Branch' : 'Save Branch'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
