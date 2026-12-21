import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Boxes,
  SlidersHorizontal,
  Send,
  Plus,
  Search,
  Filter,
  RefreshCw,
  Edit2,
  Check,
  X,
  Building2,
  Phone,
  Calculator,
  Download,
  Printer,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Package,
  Layers,
  ArrowUpDown,
  Copy,
  ChevronDown,
  Trash2,
  Hammer,
  Bell,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import {
  StockRefillItem,
  AuthUser,
  Vendor,
  Karagir,
  VendorLowStockNotification,
} from '../../types/erp';
import { formatCurrency, formatWeight } from '../../utils/calculations';
import { resolveMappedPartner } from '../../utils/vendorStockMonitor';
import { normalizeMobile10 } from '../../utils/partnerLinks';

interface StockRefillManagerViewProps {
  refillItems: StockRefillItem[];
  onUpdateRefillItem: (item: StockRefillItem) => void;
  onAddRefillItem?: (item: StockRefillItem) => void;
  onDeleteRefillItem?: (id: string) => void;
  onOpenAlertModal?: () => void;
  lowStockNotifications?: VendorLowStockNotification[];
  currentUser?: AuthUser | null;
  vendors?: Vendor[];
  karagirs?: Karagir[];
  gold24kRate?: number;
  gold22kRate?: number;
}

export const StockRefillManagerView: React.FC<StockRefillManagerViewProps> = ({
  refillItems,
  onUpdateRefillItem,
  onAddRefillItem,
  onDeleteRefillItem,
  onOpenAlertModal,
  lowStockNotifications = [],
  currentUser,
  vendors = [],
  karagirs = [],
  gold24kRate = 11721,
  gold22kRate = 10736,
}) => {
  const { isDark, computedTokens } = useTheme();

  const handleDelete = (id: string) => {
    if (window.confirm('Are you sure you want to remove this stock refill target?')) {
      if (onDeleteRefillItem) {
        onDeleteRefillItem(id);
      }
    }
  };

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'deficit_only' | 'critical' | 'adequate'>('all');

  // Inline editing state for Minimum Stock Limit & Mapped Vendor
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDesiredQty, setEditDesiredQty] = useState<number>(0);
  const [editVendorId, setEditVendorId] = useState<string>('');
  const [editVendorName, setEditVendorName] = useState<string>('');
  const [editVendorPhone, setEditVendorPhone] = useState<string>('');

  // Add Item Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [newItemCategory, setNewItemCategory] = useState('Gold');
  const [newItemPurity, setNewItemPurity] = useState(91.6);
  const [newItemDesired, setNewItemDesired] = useState(10);
  const [newItemCurrent, setNewItemCurrent] = useState(5);
  const [newItemSold, setNewItemSold] = useState(5);
  const [newItemUnitWt, setNewItemUnitWt] = useState(15.0);
  const [newItemVendorId, setNewItemVendorId] = useState<string>(() => vendors[0]?.id || '');
  const [newItemVendor, setNewItemVendor] = useState(() => vendors[0]?.vendor_name || 'Shree Ganesh Karagir Works');
  const [newItemPhone, setNewItemPhone] = useState(() => vendors[0]?.phone || '9820123456');

  // WhatsApp Single Item preview modal
  const [previewItem, setPreviewItem] = useState<StockRefillItem | null>(null);
  const [customOrderQty, setCustomOrderQty] = useState<number>(0);
  const [customNotes, setCustomNotes] = useState<string>('Urgent delivery required.');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Filter items
  const filteredItems = refillItems.filter((item) => {
    // Search
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchName = item.item_name.toLowerCase().includes(q);
      const matchVendor = item.vendor_name.toLowerCase().includes(q);
      const matchCategory = item.category.toLowerCase().includes(q);
      if (!matchName && !matchVendor && !matchCategory) return false;
    }

    // Category
    if (categoryFilter !== 'all' && item.category.toLowerCase() !== categoryFilter.toLowerCase()) {
      return false;
    }

    // Status
    if (statusFilter === 'deficit_only' && item.current_stock > item.desired_stock) {
      return false;
    }
    if (statusFilter === 'critical' && item.status !== 'critical') {
      return false;
    }
    if (statusFilter === 'adequate' && item.current_stock <= item.desired_stock) {
      return false;
    }

    return true;
  });

  // KPI Calculations (triggers when available stock reaches or falls below configured min limit)
  const totalSKUs = refillItems.length;
  const deficitItemsList = refillItems.filter(
    (i) => i.desired_stock > 0 && i.current_stock <= i.desired_stock
  );
  const totalDeficitCount = deficitItemsList.length;
  const totalDeficitPcs = deficitItemsList.reduce(
    (acc, it) => acc + Math.max(1, it.desired_stock - it.current_stock),
    0
  );
  const totalDeficitEstWt = deficitItemsList.reduce(
    (acc, it) => acc + Math.max(1, it.desired_stock - it.current_stock) * (it.gross_wt_per_unit || 15),
    0
  );

  const [copiedPhoneId, setCopiedPhoneId] = useState<string | null>(null);

  const handleCopyPartnerPhone = (itemId: string, rawPhone: string) => {
    const clean10 = normalizeMobile10(rawPhone) || rawPhone;
    navigator.clipboard?.writeText(clean10).catch(() => {});
    setCopiedPhoneId(itemId);
    setTimeout(() => setCopiedPhoneId((prev) => (prev === itemId ? null : prev)), 1500);
  };

  const handleStartEdit = (item: StockRefillItem) => {
    const mapped = resolveMappedPartner(item, vendors, karagirs);
    setEditingId(item.id);
    setEditDesiredQty(item.desired_stock);
    setEditVendorId(mapped?.partner.id || item.vendor_id || '');
    setEditVendorName(
      mapped
        ? mapped.kind === 'vendor'
          ? mapped.partner.vendor_name
          : mapped.partner.karagir_name
        : item.vendor_name
    );
    setEditVendorPhone(mapped?.partner.phone || item.vendor_phone);
  };

  const handleSaveEdit = (item: StockRefillItem) => {
    const desired = Math.max(0, Number(editDesiredQty) || 0);
    const deficit = desired - item.current_stock;
    const isLowOrReached = desired > 0 && item.current_stock <= desired;
    const newStatus: StockRefillItem['status'] = !isLowOrReached
      ? 'adequate'
      : item.current_stock <= Math.ceil(desired * 0.25)
      ? 'critical'
      : 'low';

    const selectedVendor = vendors.find((v) => v.id === editVendorId);
    const selectedKaragir = !selectedVendor
      ? karagirs.find((k) => k.id === editVendorId)
      : undefined;
    const updated: StockRefillItem = {
      ...item,
      desired_stock: desired,
      vendor_id: selectedVendor?.id || selectedKaragir?.id || editVendorId || item.vendor_id,
      vendor_name:
        selectedVendor?.vendor_name ||
        selectedKaragir?.karagir_name ||
        editVendorName.trim() ||
        item.vendor_name,
      vendor_phone:
        selectedVendor?.phone ||
        selectedKaragir?.phone ||
        editVendorPhone.trim() ||
        item.vendor_phone,
      status: newStatus,
      urgency: deficit > 5 ? 'HIGH' : 'MEDIUM',
    };

    onUpdateRefillItem(updated);
    setEditingId(null);
  };

  const handleQuickAdjustDesired = (item: StockRefillItem, delta: number) => {
    const newDesired = Math.max(0, item.desired_stock + delta);
    const isLowOrReached = newDesired > 0 && item.current_stock <= newDesired;
    const newStatus: StockRefillItem['status'] = !isLowOrReached
      ? 'adequate'
      : item.current_stock <= Math.ceil(newDesired * 0.25)
      ? 'critical'
      : 'low';

    onUpdateRefillItem({
      ...item,
      desired_stock: newDesired,
      status: newStatus,
    });
  };

  const getCleanPhone = (phoneStr: string) => {
    const cleaned = phoneStr.replace(/\D/g, '');
    if (cleaned.length === 10) return `91${cleaned}`;
    return cleaned;
  };

  const generateWhatsAppMessage = (
    item: StockRefillItem,
    orderQty: number,
    notes?: string
  ) => {
    const estTotalWt = (orderQty * (item.gross_wt_per_unit || 15)).toFixed(3);
    const today = new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const branchName = currentUser?.branch || 'Mumbai Flagship Showroom';

    return `*SWARNA JEWELLERY ERP - STOCK REFILL PURCHASE ORDER* 🏆
------------------------------------------
📅 *Date:* ${today} | *PO Ref:* PO-REFILL-${item.id.toUpperCase()}-${Date.now().toString().slice(-4)}
🏬 *Showroom:* ${branchName}

Dear *${item.vendor_name}*,

Please accept the following jewellery inventory refill order:

📦 *Item:* ${item.item_name}
💎 *Purity / Group:* ${item.category} (${item.purity}% BIS Hallmarked)
🎯 *Desired Min Level:* ${item.desired_stock} pcs
📉 *Sold in Current Period:* ${item.sold_stock} pcs
📦 *Current Floor Balance:* ${item.current_stock} pcs
------------------------------------------
⚡ *QUANTITY TO REFILL / CAST: ${orderQty} pcs* (~${estTotalWt} gm)
------------------------------------------
📝 *Remarks / Notes:* ${notes || 'Standard hallmark specifications. Fast-track delivery requested.'}

Please acknowledge receipt and share job completion delivery timeline.

_Authorized by: ${currentUser?.name || 'Inventory Manager'} (Swarna ERP Enterprise)_`;
  };

  const handleOpenWhatsAppPreview = (item: StockRefillItem) => {
    const def = Math.max(1, item.desired_stock - item.current_stock);
    setPreviewItem(item);
    setCustomOrderQty(def);
    setCustomNotes('Urgent hallmark casting order. Required within 48 hours.');
  };

  const handleSendCustomWhatsApp = () => {
    if (!previewItem) return;
    const msg = generateWhatsAppMessage(previewItem, customOrderQty, customNotes);
    const cleanPhone = getCleanPhone(previewItem.vendor_phone);
    const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;

    onUpdateRefillItem({
      ...previewItem,
      is_ordered: true,
      last_order_timestamp: new Date().toISOString(),
    });

    setPreviewItem(null);
    window.open(url, '_blank');
  };

  const handleCreateNewItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim()) return;

    const desired = Math.max(1, Number(newItemDesired) || 10);
    const current = Math.max(0, Number(newItemCurrent) || 0);
    const sold = Math.max(0, Number(newItemSold) || 0);
    const deficit = desired - current;
    const isLowOrReached = desired > 0 && current <= desired;
    const selectedVendor = vendors.find((v) => v.id === newItemVendorId);
    const selectedKaragir = !selectedVendor
      ? karagirs.find((k) => k.id === newItemVendorId)
      : undefined;

    const newItem: StockRefillItem = {
      id: `stk-${Date.now()}`,
      item_name: newItemName.trim(),
      category: newItemCategory,
      purity: Number(newItemPurity) || 91.6,
      desired_stock: desired,
      sold_stock: sold,
      current_stock: current,
      gross_wt_per_unit: Number(newItemUnitWt) || 15.0,
      vendor_id: selectedVendor?.id || selectedKaragir?.id || newItemVendorId || undefined,
      vendor_name:
        selectedVendor?.vendor_name ||
        selectedKaragir?.karagir_name ||
        newItemVendor.trim() ||
        vendors[0]?.vendor_name ||
        'MMTC-PAMP India Bullion Ltd',
      vendor_phone:
        selectedVendor?.phone ||
        selectedKaragir?.phone ||
        newItemPhone.trim() ||
        vendors[0]?.phone ||
        '+91 98200 11223',
      status: !isLowOrReached ? 'adequate' : current <= Math.ceil(desired * 0.25) ? 'critical' : 'low',
      urgency: deficit > 5 ? 'HIGH' : 'MEDIUM',
      is_ordered: false,
    };

    if (onAddRefillItem) {
      onAddRefillItem(newItem);
    } else {
      onUpdateRefillItem(newItem);
    }

    setShowAddModal(false);
    setNewItemName('');
  };

  const handleExportCSV = () => {
    const headers = [
      'Item Name',
      'Category',
      'Purity (%)',
      'Desired Stock (Pcs)',
      'Sold Stock (Pcs)',
      'Current Stock (Pcs)',
      'Deficit to Refill (Pcs)',
      'Unit Wt (g)',
      'Total Refill Wt (g)',
      'Status',
      'Vendor Name',
      'Vendor Phone',
    ];
    const rows = filteredItems.map((i) => {
      const def = Math.max(0, i.desired_stock - i.current_stock);
      const wt = (def * (i.gross_wt_per_unit || 15)).toFixed(2);
      return [
        `"${i.item_name}"`,
        i.category,
        i.purity,
        i.desired_stock,
        i.sold_stock,
        i.current_stock,
        def,
        i.gross_wt_per_unit || 15,
        wt,
        i.status.toUpperCase(),
        `"${i.vendor_name}"`,
        `"${i.vendor_phone}"`,
      ];
    });

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Stock_Refill_Targets_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* Top Header & Action Toolbar */}
      <div
        className={`flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-2xl border shadow-xs ${
          isDark ? 'bg-[#121a2d] border-white/10 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="flex items-center space-x-3.5">
          <div className="p-2.5 rounded-xl bg-[#97144d] text-white shadow-xs shrink-0">
            <SlidersHorizontal className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center flex-wrap gap-2">
              <h1 className={`text-base font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Stock Refill &amp; Vendor Notification Hub
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-600 border border-amber-500/30 whitespace-nowrap">
                Auto-Monitoring Active
              </span>
            </div>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              Configure SKU minimum stock limits, map registered Vendors / Karagirs, and trigger automatic portal alerts &amp; WhatsApp POs.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-nowrap">
          {onOpenAlertModal && (
            <button
              onClick={onOpenAlertModal}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                isDark
                  ? 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-400/30 text-amber-300'
                  : 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-800'
              }`}
              title="Preview Stock Refill Alert Summary"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
              <span>Alert Summary ({totalDeficitCount})</span>
            </button>
          )}

          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#97144d] hover:bg-[#7d103f] text-white text-xs font-bold shadow-xs transition cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Target SKU</span>
          </button>

          <button
            onClick={handleExportCSV}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer whitespace-nowrap ${
              isDark ? 'bg-[#081020] border-white/15 text-slate-200 hover:bg-white/5' : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
            }`}
          >
            <Download className="w-3.5 h-3.5 text-sky-500" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={() => window.print()}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer whitespace-nowrap ${
              isDark ? 'bg-[#081020] border-white/15 text-slate-200 hover:bg-white/5' : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
            }`}
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Monitoring Threshold Strip */}
      <div
        className={`px-4 py-3 rounded-2xl border flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
          isDark
            ? 'bg-[#0f172a] border-white/10 text-slate-200'
            : 'bg-slate-50/90 border-slate-200 text-slate-800'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-[#97144d]/15 text-[#97144d] shrink-0">
            <Calculator className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider block">
              Automatic Vendor Notification Rule
            </span>
            <span className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              When Available Qty &le; Min Limit Qty, the mapped vendor receives a live replenishment notification in their portal.
            </span>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-1.5 text-[11px] font-mono font-semibold">
          <span className="px-2.5 py-1 rounded-lg bg-sky-500/10 text-sky-600 border border-sky-500/20 whitespace-nowrap">
            Min Limit (Qty)
          </span>
          <span className="opacity-50">&minus;</span>
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 whitespace-nowrap">
            Current Stock
          </span>
          <span className="opacity-50">=</span>
          <span className="px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-600 border border-rose-500/20 whitespace-nowrap">
            Required Refill &rarr; Notify Mapped Vendor
          </span>
        </div>
      </div>

      {/* 4 Executive KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div
          className={`p-4 rounded-2xl border shadow-xs ${
            isDark ? 'bg-[#121a2d] border-white/10 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Monitored SKUs
            </span>
            <div className="p-1.5 rounded-lg bg-sky-500/15 text-sky-500">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold mt-1.5 font-mono tabular-nums">
            {totalSKUs}{' '}
            <span className={`text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Items</span>
          </div>
          <span className={`text-[11px] block mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Active threshold rules
          </span>
        </div>

        <div
          className={`p-4 rounded-2xl border shadow-xs ${
            isDark ? 'bg-[#121a2d] border-white/10 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Low / At-Limit Alerts
            </span>
            <div className="p-1.5 rounded-lg bg-rose-500/15 text-rose-500">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold mt-1.5 font-mono tabular-nums text-rose-600">
            {totalDeficitCount}{' '}
            <span className="text-xs font-semibold opacity-80">
              ({Math.round((totalDeficitCount / (totalSKUs || 1)) * 100)}%)
            </span>
          </div>
          <span className={`text-[11px] block mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Vendors notified automatically
          </span>
        </div>

        <div
          className={`p-4 rounded-2xl border shadow-xs ${
            isDark ? 'bg-[#121a2d] border-white/10 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Total Required Qty
            </span>
            <div className="p-1.5 rounded-lg bg-amber-500/15 text-amber-500">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold mt-1.5 font-mono tabular-nums text-amber-600">
            +{totalDeficitPcs}{' '}
            <span className={`text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Pcs</span>
          </div>
          <span className={`text-[11px] block mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Shortfall across SKUs
          </span>
        </div>

        <div
          className={`p-4 rounded-2xl border shadow-xs ${
            isDark ? 'bg-[#121a2d] border-white/10 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Est. Refill Weight
            </span>
            <div className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-500">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold mt-1.5 font-mono tabular-nums text-emerald-600">
            ~{totalDeficitEstWt.toFixed(2)}{' '}
            <span className={`text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>gm</span>
          </div>
          <span className={`text-[11px] block mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Approx. replenishment metal
          </span>
        </div>
      </div>

      {/* Search & Filter Strip */}
      <div
        className={`p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
          isDark ? 'bg-[#121a2d] border-white/10 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="flex items-center space-x-2 flex-1 min-w-[240px]">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by item name, mapped vendor or category..."
              className={`w-full pl-9 pr-3 py-1.5 rounded-xl text-xs border transition-all ${
                isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500' : 'bg-white border-slate-300 text-slate-900'
              }`}
            />
          </div>
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="text-xs text-slate-400 hover:text-slate-600 px-2 py-1 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 flex-nowrap">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
              isDark ? 'bg-[#081020] border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
            }`}
          >
            <option value="all">All Categories</option>
            <option value="Gold">Gold (22K / 18K / 24K)</option>
            <option value="Silver">Silver (92.5%)</option>
            <option value="Diamond">Diamond Ornaments</option>
            <option value="Platinum">Platinum (950)</option>
          </select>

          <div
            className={`flex items-center space-x-1 p-1 rounded-xl border text-xs ${
              isDark ? 'bg-[#081020] border-white/15' : 'bg-slate-100 border-slate-200'
            }`}
          >
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer whitespace-nowrap ${
                statusFilter === 'all'
                  ? isDark
                    ? 'bg-white/15 text-white'
                    : 'bg-white text-slate-950 shadow-2xs'
                  : isDark
                  ? 'text-slate-400 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All ({totalSKUs})
            </button>
            <button
              onClick={() => setStatusFilter('deficit_only')}
              className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer whitespace-nowrap ${
                statusFilter === 'deficit_only'
                  ? 'bg-rose-600 text-white shadow-2xs'
                  : isDark
                  ? 'text-slate-400 hover:text-rose-400'
                  : 'text-slate-600 hover:text-rose-600'
              }`}
            >
              Alerts ({totalDeficitCount})
            </button>
            <button
              onClick={() => setStatusFilter('adequate')}
              className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer whitespace-nowrap ${
                statusFilter === 'adequate'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : isDark
                  ? 'text-slate-400 hover:text-emerald-400'
                  : 'text-slate-600 hover:text-emerald-600'
              }`}
            >
              Healthy ({totalSKUs - totalDeficitCount})
            </button>
          </div>
        </div>
      </div>

      {/* Main Executive Stock Refill Table */}
      <div
        className={`rounded-2xl border overflow-hidden shadow-xs ${
          isDark ? 'bg-[#121a2d] border-white/10 text-slate-100' : 'bg-white border-slate-200 text-slate-800'
        }`}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr
                className={`border-b font-semibold uppercase tracking-wider text-[10.5px] ${
                  isDark
                    ? 'bg-[#081020] text-slate-300 border-white/10'
                    : 'bg-slate-50 text-slate-600 border-slate-200'
                }`}
              >
                <th className="py-2.5 pl-3.5 pr-2 whitespace-nowrap">Item &amp; Specification</th>
                <th className="py-2.5 px-2 text-center whitespace-nowrap">Category</th>
                <th className="py-2.5 px-2 text-center whitespace-nowrap">Min Limit</th>
                <th className="py-2.5 px-2 text-right whitespace-nowrap">Sold</th>
                <th className="py-2.5 px-2 text-right whitespace-nowrap">Avail.</th>
                <th className="py-2.5 px-2 text-center whitespace-nowrap">Required</th>
                <th className="py-2.5 px-2 whitespace-nowrap">Mapped Vendor</th>
                <th className="py-2.5 px-2 text-center whitespace-nowrap">Status</th>
                <th className="py-2.5 pl-2 pr-3.5 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? 'divide-white/10' : 'divide-slate-200/80'}`}>
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-10 text-center text-slate-500">
                    No matching stock items found for current filter.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const isEditing = editingId === item.id;
                  const deficit = item.desired_stock - item.current_stock;
                  const hasDeficit = item.desired_stock > 0 && item.current_stock <= item.desired_stock;
                  const requiredQty = deficit > 0 ? deficit : 1;
                  const isCritical = item.status === 'critical';
                  const resolved = resolveMappedPartner(item, vendors, karagirs);
                  const displayName = resolved
                    ? resolved.kind === 'vendor'
                      ? resolved.partner.vendor_name
                      : resolved.partner.karagir_name
                    : item.vendor_name;
                  const displayPhone = resolved?.partner.phone || item.vendor_phone;
                  const loginDigits10 = normalizeMobile10(displayPhone);
                  const isKaragirPartner = resolved?.kind === 'karagir';
                  const activeNotif = lowStockNotifications.find((n) => n.refill_item_id === item.id);

                  return (
                    <tr
                      key={item.id}
                      className={`transition-colors ${
                        hasDeficit
                          ? isCritical
                            ? isDark
                              ? 'bg-rose-500/[0.06] hover:bg-rose-500/10'
                              : 'bg-rose-50/40 hover:bg-rose-50/75'
                            : isDark
                            ? 'hover:bg-white/[0.04]'
                            : 'hover:bg-amber-50/40'
                          : isDark
                          ? 'hover:bg-white/[0.04]'
                          : 'hover:bg-slate-50/80'
                      }`}
                    >
                      {/* Item Name */}
                      <td className="py-2.5 pl-3.5 pr-2 max-w-[210px]">
                        <div className={`text-[12px] font-bold leading-snug ${isDark ? 'text-white' : 'text-slate-900'}`}>
                          {item.item_name}
                        </div>
                        <div className={`text-[10.5px] font-medium mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                          Unit Wt: ~{item.gross_wt_per_unit || 15}g
                        </div>
                      </td>

                      {/* Category & Purity */}
                      <td className="py-2.5 px-2 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded-md font-mono text-[10.5px] font-semibold border ${
                            isDark
                              ? 'bg-white/5 text-slate-200 border-white/15'
                              : 'bg-slate-100 text-slate-800 border-slate-200'
                          }`}
                        >
                          {item.category} &bull; {item.purity}%
                        </span>
                      </td>

                      {/* Min Limit Target (INLINE EDITABLE) */}
                      <td className="py-2.5 px-2 text-center whitespace-nowrap">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="number"
                              min="0"
                              value={editDesiredQty}
                              onChange={(e) => setEditDesiredQty(Number(e.target.value))}
                              className={`w-14 px-1.5 py-1 text-center font-bold text-xs rounded-lg border border-amber-500 ${
                                isDark ? 'bg-[#081020] text-amber-300' : 'bg-amber-50 text-amber-950'
                              }`}
                            />
                            <button
                              onClick={() => handleSaveEdit(item)}
                              className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer"
                              title="Save Min Limit & Mapped Vendor"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setEditingId(null)}
                              className="p-1.5 rounded-lg bg-slate-500 text-white hover:bg-slate-600 cursor-pointer"
                              title="Cancel"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1 group">
                            <button
                              onClick={() => handleQuickAdjustDesired(item, -1)}
                              className="w-4 h-4 rounded flex items-center justify-center bg-slate-500/15 hover:bg-[#97144d] hover:text-white opacity-0 group-hover:opacity-100 transition cursor-pointer"
                              title="Decrease min limit by 1"
                            >
                              -
                            </button>
                            <span
                              className={`inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded-lg font-mono font-bold text-[11.5px] tabular-nums ${
                                isDark ? 'bg-sky-500/15 text-sky-300' : 'bg-sky-50 text-sky-700 border border-sky-200'
                              }`}
                            >
                              {item.desired_stock} pcs
                            </span>
                            <button
                              onClick={() => handleQuickAdjustDesired(item, +1)}
                              className="w-4 h-4 rounded flex items-center justify-center bg-slate-500/15 hover:bg-[#97144d] hover:text-white opacity-0 group-hover:opacity-100 transition cursor-pointer"
                              title="Increase min limit by 1"
                            >
                              +
                            </button>
                            <button
                              onClick={() => handleStartEdit(item)}
                              className="p-1 rounded-md text-slate-400 hover:text-amber-500 hover:bg-amber-500/10 cursor-pointer transition"
                              title="Edit Min Limit & Mapped Vendor"
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </td>

                      {/* Sold Stock */}
                      <td className="py-2.5 px-2 text-right font-mono font-bold tabular-nums whitespace-nowrap text-rose-600">
                        {item.sold_stock} pcs
                      </td>

                      {/* Current Stock */}
                      <td className="py-2.5 px-2 text-right font-mono font-bold tabular-nums whitespace-nowrap text-emerald-600">
                        {item.current_stock} pcs
                      </td>

                      {/* Shortfall Deficit */}
                      <td className="py-2.5 px-2 text-center whitespace-nowrap">
                        {hasDeficit ? (
                          <div className="inline-flex flex-col items-center px-2 py-0.5 rounded-lg bg-rose-500/10 border border-rose-500/25 whitespace-nowrap">
                            <span className="font-mono font-bold text-[11.5px] text-rose-600 tabular-nums">
                              +{requiredQty} pcs
                            </span>
                            <span className={`font-mono text-[9.5px] ${isDark ? 'text-rose-300/80' : 'text-rose-700/80'}`}>
                              ~{(requiredQty * (item.gross_wt_per_unit || 15)).toFixed(1)}g
                            </span>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 font-bold text-[10.5px] whitespace-nowrap">
                            Adequate
                          </span>
                        )}
                      </td>

                      {/* Mapped Vendor / Karagir */}
                      <td className="py-2.5 px-2 max-w-[205px]">
                        {isEditing ? (
                          <div className="space-y-1">
                            {vendors.length > 0 || karagirs.length > 0 ? (
                              <select
                                value={editVendorId}
                                onChange={(e) => {
                                  const v = vendors.find((x) => x.id === e.target.value);
                                  const k = !v ? karagirs.find((x) => x.id === e.target.value) : undefined;
                                  setEditVendorId(e.target.value);
                                  if (v) {
                                    setEditVendorName(v.vendor_name);
                                    setEditVendorPhone(v.phone);
                                  } else if (k) {
                                    setEditVendorName(k.karagir_name);
                                    setEditVendorPhone(k.phone);
                                  }
                                }}
                                className={`w-48 px-2 py-1.5 rounded-lg border text-xs font-semibold ${
                                  isDark ? 'bg-[#081020] border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
                                }`}
                              >
                                <option value="">-- Select Partner --</option>
                                {vendors.length > 0 && (
                                  <optgroup label="Registered Vendors (Vendor Master)">
                                    {vendors.map((v) => (
                                      <option key={v.id} value={v.id}>
                                        {v.vendor_name} ({normalizeMobile10(v.phone)})
                                      </option>
                                    ))}
                                  </optgroup>
                                )}
                                {karagirs.length > 0 && (
                                  <optgroup label="Registered Karagirs (Karagir Master)">
                                    {karagirs.map((k) => (
                                      <option key={k.id} value={k.id}>
                                        {k.karagir_name} ({normalizeMobile10(k.phone)})
                                      </option>
                                    ))}
                                  </optgroup>
                                )}
                              </select>
                            ) : (
                              <input
                                type="text"
                                value={editVendorName}
                                onChange={(e) => setEditVendorName(e.target.value)}
                                className="w-40 px-2 py-1 rounded border border-amber-400 text-xs"
                              />
                            )}
                          </div>
                        ) : (
                          <div className="flex items-start gap-2">
                            <div
                              className={`p-1 rounded-lg shrink-0 mt-0.5 ${
                                isKaragirPartner
                                  ? 'bg-emerald-500/15 text-emerald-600'
                                  : 'bg-[#97144d]/10 text-[#97144d]'
                              }`}
                            >
                              {isKaragirPartner ? (
                                <Hammer className="w-3 h-3" />
                              ) : (
                                <Building2 className="w-3 h-3" />
                              )}
                            </div>
                            <div className="min-w-0 space-y-0.5">
                              <div
                                className={`font-bold text-[11.5px] leading-snug truncate max-w-[175px] ${isDark ? 'text-white' : 'text-slate-900'}`}
                                title={displayName}
                              >
                                {displayName}
                              </div>
                              <div className="flex items-center gap-1 flex-wrap">
                                <button
                                  type="button"
                                  onClick={() => handleCopyPartnerPhone(item.id, displayPhone)}
                                  className={`inline-flex items-center gap-1 font-mono text-[10.5px] font-semibold px-1.5 py-0.5 rounded border cursor-pointer transition whitespace-nowrap ${
                                    copiedPhoneId === item.id
                                      ? 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30'
                                      : isDark
                                      ? 'bg-white/5 text-slate-300 border-white/10 hover:border-white/25'
                                      : 'bg-slate-100 text-slate-700 border-slate-200 hover:border-slate-300'
                                  }`}
                                  title={`Click to copy login mobile (${loginDigits10})`}
                                >
                                  <span>{loginDigits10 || displayPhone}</span>
                                  {copiedPhoneId === item.id ? (
                                    <Check className="w-2.5 h-2.5 text-emerald-500" />
                                  ) : (
                                    <Copy className="w-2.5 h-2.5 opacity-60" />
                                  )}
                                </button>
                                {hasDeficit && activeNotif && (
                                  <span className="inline-flex items-center gap-0.5 text-[9.5px] font-semibold text-rose-500 whitespace-nowrap">
                                    <Bell className="w-2.5 h-2.5" />
                                    <span>Notified</span>
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-2.5 px-2 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide whitespace-nowrap border ${
                            item.status === 'critical'
                              ? 'bg-rose-500/15 text-rose-600 border-rose-500/30'
                              : item.status === 'low'
                              ? 'bg-amber-500/15 text-amber-600 border-amber-500/30'
                              : 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              item.status === 'critical'
                                ? 'bg-rose-500'
                                : item.status === 'low'
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'
                            }`}
                          />
                          <span>
                            {item.status === 'critical'
                              ? 'Critical'
                              : item.status === 'low'
                              ? 'Low'
                              : 'Healthy'}
                          </span>
                        </span>
                      </td>

                      {/* Action */}
                      <td className="py-2.5 pl-2 pr-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          {hasDeficit && (
                            <button
                              onClick={() => {
                                setPreviewItem({
                                  ...item,
                                  vendor_name: displayName,
                                  vendor_phone: displayPhone,
                                });
                                setCustomOrderQty(requiredQty);
                                setCustomNotes('');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] shadow-2xs cursor-pointer transition whitespace-nowrap"
                              title="Send WhatsApp Refill PO"
                            >
                              <Send className="w-3 h-3 shrink-0" />
                              <span>WhatsApp PO</span>
                            </button>
                          )}

                          <button
                            onClick={() => handleDelete(item.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition cursor-pointer"
                            title="Remove target rule"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* WhatsApp Modal Dialog (Portaled above Nav) */}
      {previewItem &&
        createPortal(
          <div
            style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in"
            onClick={() => setPreviewItem(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-lg rounded-2xl border shadow-2xl p-5 space-y-4 ${
                isDark
                  ? 'bg-[#0b1324] border-white/20 text-white'
                  : 'bg-white border-slate-300 text-slate-800 shadow-xs'
              }`}
            >
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center space-x-2">
                <div className="p-2 rounded-xl bg-emerald-500 text-white">
                  <Send className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold">Dispatch WhatsApp Refill Order</h3>
                  <p className="text-xs text-slate-400">
                    Vendor: {previewItem.vendor_name} ({previewItem.vendor_phone})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setPreviewItem(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Editable Order Parameters */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Refill Quantity (Pcs)
                </label>
                <input
                  type="number"
                  min="1"
                  value={customOrderQty}
                  onChange={(e) => setCustomOrderQty(Number(e.target.value))}
                  className={`w-full px-3 py-1.5 rounded-xl border font-semibold ${
                    isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                  }`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Est. Casting Weight (gm)
                </label>
                <div className="px-3 py-1.5 rounded-xl bg-slate-100  font-mono font-semibold">
                  ~{(customOrderQty * (previewItem.gross_wt_per_unit || 15)).toFixed(2)} gm
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Custom Remarks / Delivery Instructions
              </label>
              <textarea
                rows={2}
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                className={`w-full p-2.5 rounded-xl border text-xs ${
                  isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                }`}
                placeholder="Add special instructions or delivery deadlines..."
              />
            </div>

            {/* WhatsApp Message Preview Box */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Live WhatsApp Message Preview
              </label>
              <div className="p-3 rounded-2xl bg-emerald-950/20 border border-emerald-500/30 text-[11px] font-mono whitespace-pre-line text-emerald-300 max-h-44 overflow-y-auto">
                {generateWhatsAppMessage(previewItem, customOrderQty, customNotes)}
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-white/10">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(
                    generateWhatsAppMessage(previewItem, customOrderQty, customNotes)
                  );
                  setCopiedId(previewItem.id);
                  setTimeout(() => setCopiedId(null), 2000);
                }}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  isDark ? 'border-white/15 hover:bg-white/10' : 'border-slate-300 hover:bg-slate-100'
                }`}
              >
                {copiedId === previewItem.id ? '✓ Copied' : 'Copy Text'}
              </button>

              <button
                onClick={handleSendCustomWhatsApp}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-semibold text-xs shadow-md flex items-center space-x-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Open in WhatsApp</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Add New SKU Target Modal (Portaled Minimal) */}
      {showAddModal &&
        createPortal(
          <div
            style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in"
            onClick={() => setShowAddModal(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-lg rounded-2xl border shadow-2xl p-5 space-y-4 ${
                isDark
                  ? 'bg-[#0b1324] border-white/20 text-white'
                  : 'bg-white border-slate-300 text-slate-800 shadow-xs'
              }`}
            >
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center space-x-2">
                <div className="p-2 rounded-xl bg-amber-500 text-slate-950">
                  <Plus className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold">Add New Stock Refill Target SKU</h3>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateNewItem} className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Item Description / Name *
                </label>
                <input
                  type="text"
                  required
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  placeholder="e.g. 22K 916 Royal Peacock Kada Pair"
                  className={`w-full px-3 py-2 rounded-xl border ${
                    isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                  }`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Category
                  </label>
                  <select
                    value={newItemCategory}
                    onChange={(e) => setNewItemCategory(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border ${
                      isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                    }`}
                  >
                    <option value="Gold">Gold</option>
                    <option value="Silver">Silver</option>
                    <option value="Diamond">Diamond</option>
                    <option value="Platinum">Platinum</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Purity (%)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={newItemPurity}
                    onChange={(e) => setNewItemPurity(Number(e.target.value))}
                    className={`w-full px-3 py-2 rounded-xl border font-mono ${
                      isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-blue-400 mb-1">
                    Min Stock Limit (Pcs)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={newItemDesired}
                    onChange={(e) => setNewItemDesired(Number(e.target.value))}
                    className={`w-full px-3 py-2 rounded-xl border font-semibold ${
                      isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-rose-400 mb-1">
                    Sold (Pcs)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newItemSold}
                    onChange={(e) => setNewItemSold(Number(e.target.value))}
                    className={`w-full px-3 py-2 rounded-xl border font-semibold ${
                      isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-emerald-400 mb-1">
                    Current Floor (Pcs)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newItemCurrent}
                    onChange={(e) => setNewItemCurrent(Number(e.target.value))}
                    className={`w-full px-3 py-2 rounded-xl border font-semibold ${
                      isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Mapped Vendor / Karagir
                  </label>
                  {vendors.length > 0 || karagirs.length > 0 ? (
                    <select
                      value={newItemVendorId}
                      onChange={(e) => {
                        const v = vendors.find((x) => x.id === e.target.value);
                        const k = !v ? karagirs.find((x) => x.id === e.target.value) : undefined;
                        setNewItemVendorId(e.target.value);
                        if (v) {
                          setNewItemVendor(v.vendor_name);
                          setNewItemPhone(v.phone);
                        } else if (k) {
                          setNewItemVendor(k.karagir_name);
                          setNewItemPhone(k.phone);
                        }
                      }}
                      className={`w-full px-3 py-2 rounded-xl border font-semibold ${
                        isDark ? 'bg-[#081020] border-white/20 text-white font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                      }`}
                    >
                      <option value="">-- Select Partner --</option>
                      {vendors.length > 0 && (
                        <optgroup label="Registered Vendors (Vendor Master)">
                          {vendors.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.vendor_name} ({normalizeMobile10(v.phone)})
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {karagirs.length > 0 && (
                        <optgroup label="Registered Karagirs (Karagir Master)">
                          {karagirs.map((k) => (
                            <option key={k.id} value={k.id}>
                              {k.karagir_name} ({normalizeMobile10(k.phone)})
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={newItemVendor}
                      onChange={(e) => setNewItemVendor(e.target.value)}
                      placeholder="Supplier name"
                      className={`w-full px-3 py-2 rounded-xl border ${
                        isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                      }`}
                    />
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Vendor WhatsApp Phone
                  </label>
                  <input
                    type="text"
                    value={newItemPhone}
                    onChange={(e) => setNewItemPhone(e.target.value)}
                    placeholder="9820123456"
                    className={`w-full px-3 py-2 rounded-xl border font-mono ${
                      isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                    }`}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className={`px-4 py-2 rounded-xl font-semibold ${
                    isDark ? 'border border-white/15' : 'border border-slate-300'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold"
                >
                  Save Target SKU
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
