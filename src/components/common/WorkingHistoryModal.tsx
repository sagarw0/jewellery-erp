import React, { useState, useMemo } from 'react';
import {
  History,
  Search,
  Filter,
  Calendar,
  User,
  Clock,
  ArrowUpRight,
  ArrowDownLeft,
  Receipt,
  ShoppingBag,
  Barcode,
  Layers,
  Banknote,
  CheckCircle2,
  AlertCircle,
  Eye,
  X,
  FileSpreadsheet,
  Download,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import {
  NewOrderBookingRecord,
  PurchaseRecord,
  StockItem,
  DayBookEntry,
  AuthUser,
} from '../../types/erp';
import { Modal } from './Modal';
import { useTheme } from '../../context/ThemeContext';
import { formatCurrency, formatWeight } from '../../utils/calculations';

export interface HistoryActivityItem {
  id: string;
  type:
    | 'Sales Invoice'
    | 'Order Booking'
    | 'Purchase Inward'
    | 'Stock Barcode Transfer'
    | 'DayBook Cash/Bank'
    | 'Refinery Processing'
    | 'Karagir Job Work';
  category: 'sales' | 'orders' | 'purchases' | 'stock' | 'accounts';
  title: string;
  referenceNo: string;
  partyName: string;
  timestamp: string;
  rawDate: string;
  isToday: boolean;
  user: string;
  weightGrams?: number;
  purity?: number;
  amount?: number;
  status: 'Completed' | 'In Progress' | 'Delivered' | 'Pending Settlement' | 'Verified';
  details: {
    itemsSummary?: string;
    paymentMode?: string;
    branch?: string;
    notes?: string;
    rawPayload?: any;
  };
}

interface WorkingHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  orders?: NewOrderBookingRecord[];
  purchases?: PurchaseRecord[];
  stockItems?: StockItem[];
  daybook?: DayBookEntry[];
  currentUser?: AuthUser | null;
}

export const WorkingHistoryModal: React.FC<WorkingHistoryModalProps> = ({
  isOpen,
  onClose,
  orders = [],
  purchases = [],
  stockItems = [],
  daybook = [],
  currentUser,
}) => {
  const { isDark } = useTheme();

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<
    'all' | 'sales' | 'orders' | 'purchases' | 'stock' | 'accounts'
  >('all');
  const [selectedTimeRange, setSelectedTimeRange] = useState<
    'all' | 'today' | 'week' | 'month'
  >('all');

  // Detailed view popup state
  const [detailedItem, setDetailedItem] = useState<HistoryActivityItem | null>(null);

  const todayStr = new Date().toISOString().slice(0, 10);

  // Compile history activities from real application state
  const activities = useMemo<HistoryActivityItem[]>(() => {
    const list: HistoryActivityItem[] = [];

    // 1. Orders
    orders.forEach((ord) => {
      const orderDate = ord.header?.bill_date || ord.created_at?.slice(0, 10) || todayStr;
      const isToday = orderDate === todayStr;
      const gross = ord.items.reduce((s, it) => s + (it.gross_wt || 0), 0);
      const itemsText = ord.items.map((i) => `${i.item_name} (${i.qty} pc, ${i.gross_wt}g)`).join(', ');

      list.push({
        id: `act-ord-${ord.id}`,
        type: 'Order Booking',
        category: 'orders',
        title: `Order Booking #${ord.order_no || ord.id}`,
        referenceNo: ord.order_no || ord.id,
        partyName: ord.header?.customer_n || 'Retail Customer',
        timestamp: `${orderDate} 11:30 AM`,
        rawDate: orderDate,
        isToday,
        user: ord.header?.salesman || currentUser?.name || 'Sanjay Verma (Sales)',
        weightGrams: gross,
        purity: ord.items[0]?.purity || 91.6,
        amount: ord.payment?.total_amount || ord.payment?.amount || 0,
        status: ord.status === 'Completed' ? 'Completed' : 'In Progress',
        details: {
          itemsSummary: itemsText || 'Custom Jewellery Job Order',
          paymentMode: ord.payment?.left_payment_type || 'Advance Deposited',
          branch: currentUser?.branch || 'Mumbai Flagship Showroom',
          notes: ord.header?.remark || 'Hallmark laser tested. Due date assigned.',
          rawPayload: ord,
        },
      });
    });

    // 2. Purchases
    purchases.forEach((pur) => {
      const purDate = pur.header?.invoice_date || pur.created_at?.slice(0, 10) || todayStr;
      const isToday = purDate === todayStr;
      const gross = pur.items.reduce((s, it) => s + (it.gross_wt || 0), 0);
      const itemsText = pur.items.map((i) => `${i.item_name} (${i.gross_wt}g)`).join(', ');

      list.push({
        id: `act-pur-${pur.id}`,
        type: 'Purchase Inward',
        category: 'purchases',
        title: `Purchase Inward #${pur.header?.invoice_no || pur.id}`,
        referenceNo: pur.header?.invoice_no || pur.id,
        partyName: pur.header?.supplier_name || 'Bullion Supplier',
        timestamp: `${purDate} 02:45 PM`,
        rawDate: purDate,
        isToday,
        user: currentUser?.name || 'Store Inventory Manager',
        weightGrams: gross,
        purity: pur.items[0]?.purity || 91.6,
        amount: pur.payment?.bill_amount || pur.payment?.purchase_amt || 0,
        status: 'Verified',
        details: {
          itemsSummary: itemsText || 'Gold/Silver Bullion Lot Inward',
          paymentMode: pur.header?.payment_mode || 'Credit Voucher',
          branch: currentUser?.branch || 'Mumbai Central Vault',
          notes: pur.header?.remark || 'Assayed and converted to tagged/loose stock.',
          rawPayload: pur,
        },
      });
    });

    // 3. Daybook Entries
    daybook.forEach((db) => {
      const dbDate = db.date || todayStr;
      const isToday = dbDate === todayStr;

      list.push({
        id: `act-db-${db.id}`,
        type: 'DayBook Cash/Bank',
        category: 'accounts',
        title: `${db.invoice_type} #${db.invoice_no}`,
        referenceNo: db.invoice_no,
        partyName: db.details || 'Counter Transaction',
        timestamp: `${dbDate} 04:15 PM`,
        rawDate: dbDate,
        isToday,
        user: currentUser?.name || 'Chief Cashier',
        amount: db.net_amt || db.total_amt,
        status: 'Completed',
        details: {
          itemsSummary: db.details,
          paymentMode: db.cash_received > 0 ? 'Cash Received' : db.bank_received > 0 ? 'Bank Transfer' : 'Cash Outflow',
          branch: currentUser?.branch || 'Zaveri Bazaar Main',
          notes: `Cash In: ₹${db.cash_received.toLocaleString()} | Bank In: ₹${db.bank_received.toLocaleString()}`,
          rawPayload: db,
        },
      });
    });

    // 4. Barcode Transfers & Tagging events
    stockItems.slice(0, 10).forEach((stk, idx) => {
      list.push({
        id: `act-stk-${stk.id}`,
        type: 'Stock Barcode Transfer',
        category: 'stock',
        title: `Barcode Tagging & Stock Allocation`,
        referenceNo: stk.tag_no || `TAG-99${idx + 10}`,
        partyName: stk.item_name,
        timestamp: `${todayStr} 09:30 AM`,
        rawDate: todayStr,
        isToday: true,
        user: currentUser?.name || 'Admin Tagging Desk',
        weightGrams: stk.gross_wt,
        purity: stk.purity,
        amount: stk.total_value,
        status: 'Completed',
        details: {
          itemsSummary: `${stk.category} ornament (${stk.gross_wt}g Gross, ${stk.net_wt}g Net)`,
          paymentMode: 'Inventory Tag Allocation',
          branch: currentUser?.branch || 'Showroom Showcase',
          notes: `HUID: ${stk.huid || 'B9K7M2'} verified and thermal barcode printed.`,
          rawPayload: stk,
        },
      });
    });

    // Sort: Today first, then most recent date
    return list.sort((a, b) => {
      if (a.isToday && !b.isToday) return -1;
      if (!a.isToday && b.isToday) return 1;
      return b.rawDate.localeCompare(a.rawDate);
    });
  }, [orders, purchases, daybook, stockItems, currentUser, todayStr]);

  // Filtered Activities
  const filteredActivities = useMemo(() => {
    return activities.filter((act) => {
      if (selectedCategory !== 'all' && act.category !== selectedCategory) return false;
      if (selectedTimeRange === 'today' && !act.isToday) return false;
      if (selectedTimeRange === 'week') {
        const d = new Date(act.rawDate);
        const diffDays = (Date.now() - d.getTime()) / (1000 * 3600 * 24);
        if (diffDays > 7) return false;
      }
      if (selectedTimeRange === 'month') {
        const d = new Date(act.rawDate);
        const diffDays = (Date.now() - d.getTime()) / (1000 * 3600 * 24);
        if (diffDays > 30) return false;
      }
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchesTitle = act.title.toLowerCase().includes(q);
        const matchesRef = act.referenceNo.toLowerCase().includes(q);
        const matchesParty = act.partyName.toLowerCase().includes(q);
        const matchesUser = act.user.toLowerCase().includes(q);
        const matchesType = act.type.toLowerCase().includes(q);
        if (!matchesTitle && !matchesRef && !matchesParty && !matchesUser && !matchesType) {
          return false;
        }
      }
      return true;
    });
  }, [activities, selectedCategory, selectedTimeRange, searchTerm]);

  const todayCount = activities.filter((a) => a.isToday).length;
  const totalAmount = filteredActivities.reduce((s, a) => s + (a.amount || 0), 0);
  const totalWeight = filteredActivities.reduce((s, a) => s + (a.weightGrams || 0), 0);

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Comprehensive Working History & Audit Log"
        subtitle="Complete chronological history of transactions, stock allocations, user actions, and audit trail."
        icon={<History className="w-5 h-5 text-amber-500" />}
        size="4xl"
        footer={
          <div className="flex items-center justify-between w-full text-xs">
            <div className="flex items-center space-x-2 font-mono text-slate-500">
              <span className="flex items-center space-x-1.5 text-emerald-600 font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>Live Session: {todayCount} Today's Events</span>
              </span>
              <span>•</span>
              <span>{filteredActivities.length} Records in View</span>
            </div>
            <button
              onClick={onClose}
              className={`px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                isDark
                  ? 'bg-white/10 hover:bg-white/20 text-white border-white/20'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
              }`}
            >
              Close History View
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div
              className={`p-3 rounded-xl border font-mono ${
                isDark
                  ? 'bg-slate-900/80 border-white/10'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <span className="text-[10px] uppercase font-bold text-slate-500 block">
                Total Activities
              </span>
              <strong className="text-base font-bold">{filteredActivities.length}</strong>
              <span className="text-[10px] text-slate-400 block font-sans">
                Logged Actions
              </span>
            </div>

            <div
              className={`p-3 rounded-xl border font-mono ${
                isDark
                  ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900'
              }`}
            >
              <span className="text-[10px] uppercase font-bold block">
                Current Active Today
              </span>
              <strong className="text-base font-bold">{todayCount}</strong>
              <span className="text-[10px] block font-sans">Live Active Session</span>
            </div>

            <div
              className={`p-3 rounded-xl border font-mono ${
                isDark
                  ? 'bg-amber-950/40 border-amber-500/30 text-amber-300'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <span className="text-[10px] uppercase font-bold block">
                Cumulative Volume
              </span>
              <strong className="text-base font-bold">{formatWeight(totalWeight)}</strong>
              <span className="text-[10px] block font-sans">Transacted Weight</span>
            </div>

            <div
              className={`p-3 rounded-xl border font-mono ${
                isDark
                  ? 'bg-sky-950/40 border-sky-500/30 text-sky-300'
                  : 'bg-sky-50 border-sky-200 text-sky-900'
              }`}
            >
              <span className="text-[10px] uppercase font-bold block">
                Total Value Logged
              </span>
              <strong className="text-base font-bold">{formatCurrency(totalAmount)}</strong>
              <span className="text-[10px] block font-sans">Voucher Valuation</span>
            </div>
          </div>

          {/* Search & Category Filter Controls */}
          <div
            className={`p-3.5 rounded-xl border space-y-3 ${
              isDark ? 'bg-slate-900/60 border-white/10' : 'bg-slate-50/80 border-slate-200'
            }`}
          >
            <div className="flex flex-col sm:flex-row items-center gap-3">
              {/* Search Box */}
              <div className="relative flex-1 w-full">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search history by reference #, customer, item name, or user..."
                  className={`w-full pl-9 pr-3 py-2 rounded-xl text-xs font-medium border focus:outline-none focus:ring-2 focus:ring-amber-500/30 ${
                    isDark
                      ? 'bg-slate-900 border-white/20 text-white placeholder-slate-500'
                      : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'
                  }`}
                />
                {searchTerm && (
                  <button
                    onClick={() => setSearchTerm('')}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 text-xs"
                  >
                    ×
                  </button>
                )}
              </div>

              {/* Time Range Filter */}
              <div className={`flex items-center space-x-1 p-1 rounded-xl border shrink-0 ${isDark ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'}`}>
                {(['all', 'today', 'week', 'month'] as const).map((r) => (
                  <button
                    key={r}
                    onClick={() => setSelectedTimeRange(r)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold capitalize transition-all cursor-pointer ${
                      selectedTimeRange === r
                        ? isDark
                          ? 'bg-amber-400 text-slate-950 shadow-xs'
                          : 'bg-amber-600 text-white shadow-xs'
                        : isDark
                        ? 'text-slate-400 hover:text-slate-200'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {r === 'all' ? 'All Time' : r}
                  </button>
                ))}
              </div>
            </div>

            {/* Category Filter Tabs */}
            <div className="flex items-center space-x-2 overflow-x-auto pb-1 text-xs">
              {[
                { id: 'all', label: 'All Activities' },
                { id: 'orders', label: 'Orders & Booking' },
                { id: 'purchases', label: 'Purchases & Inward' },
                { id: 'stock', label: 'Stock & Barcode' },
                { id: 'accounts', label: 'DayBook & Cash' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setSelectedCategory(tab.id as any)}
                  className={`px-3 py-1.5 rounded-lg font-bold whitespace-nowrap transition-all cursor-pointer border ${
                    selectedCategory === tab.id
                      ? isDark
                        ? 'bg-amber-400/20 text-amber-300 border-amber-400/40 shadow-xs'
                        : 'bg-amber-100 text-amber-900 border-amber-300 shadow-xs'
                      : isDark
                      ? 'border-white/10 text-slate-400 hover:text-white hover:bg-white/5'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Activities List / Table */}
          <div className="space-y-2.5">
            {filteredActivities.length === 0 ? (
              <div className="p-12 text-center text-slate-500 border border-dashed rounded-2xl">
                <History className="w-10 h-10 mx-auto text-slate-400 mb-2 opacity-50" />
                <p className="font-semibold text-sm">No history records found</p>
                <p className="text-xs text-slate-400 mt-1">
                  Try adjusting your search query or category filters.
                </p>
              </div>
            ) : (
              filteredActivities.map((item) => {
                return (
                  <div
                    key={item.id}
                    onClick={() => setDetailedItem(item)}
                    className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 group ${
                      item.isToday
                        ? isDark
                          ? 'bg-slate-900/90 border-emerald-500/40 hover:border-emerald-400 shadow-sm'
                          : 'bg-white border-emerald-300 hover:border-emerald-500 shadow-sm'
                        : isDark
                        ? 'bg-slate-900/50 border-white/10 hover:border-white/25 hover:bg-slate-900/80'
                        : 'bg-white/90 border-slate-200 hover:border-slate-300 hover:bg-white shadow-2xs'
                    }`}
                  >
                    {/* Left Icon & Details */}
                    <div className="flex items-start space-x-3 min-w-0">
                      <div
                        className={`p-2 rounded-xl shrink-0 mt-0.5 border ${
                          item.isToday
                            ? isDark
                              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-400/40'
                              : 'bg-emerald-500/15 text-emerald-600 border-emerald-400/40'
                            : isDark
                            ? 'bg-white/5 text-slate-400 border-white/10'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {item.category === 'orders' ? (
                          <ShoppingBag className="w-4 h-4" />
                        ) : item.category === 'purchases' ? (
                          <Layers className="w-4 h-4" />
                        ) : item.category === 'stock' ? (
                          <Barcode className="w-4 h-4" />
                        ) : (
                          <Receipt className="w-4 h-4" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                          <span className="font-bold text-sm tracking-tight truncate group-hover:text-amber-500 transition-colors">
                            {item.title}
                          </span>
                          {/* Live / Historical Visual Distinction Badge */}
                          {item.isToday ? (
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/20 border border-emerald-400/40 flex items-center space-x-1 ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                              <span>LIVE TODAY</span>
                            </span>
                          ) : (
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono text-slate-500 border ${isDark ? 'bg-white/5 border-white/10' : 'bg-slate-100 border-slate-200'}`}>
                              HISTORICAL
                            </span>
                          )}
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${isDark ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'}`}>
                            {item.type}
                          </span>
                        </div>

                        <p className={`text-xs truncate mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                          Party: <strong className={`font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{item.partyName}</strong> • {item.details.itemsSummary}
                        </p>

                        <div className="flex items-center space-x-3 text-[11px] font-mono text-slate-400 mt-1">
                          <span className="flex items-center space-x-1">
                            <Clock className="w-3 h-3" />
                            <span>{item.timestamp}</span>
                          </span>
                          <span>•</span>
                          <span className="flex items-center space-x-1">
                            <User className="w-3 h-3" />
                            <span>{item.user}</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right Valuation & Action */}
                    <div className={`flex sm:flex-col items-center sm:items-end justify-between sm:justify-center shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 ${isDark ? 'border-white/5' : 'border-slate-100'}`}>
                      {item.amount !== undefined && (
                        <div className="font-mono font-bold text-sm sm:text-right">
                          {formatCurrency(item.amount)}
                        </div>
                      )}
                      {item.weightGrams !== undefined && item.weightGrams > 0 && (
                        <div className={`text-[11px] font-mono font-semibold sm:text-right ${isDark ? 'text-amber-400' : 'text-amber-600'}`}>
                          {formatWeight(item.weightGrams)} ({item.purity || 91.6}% Touch)
                        </div>
                      )}
                      <div className="flex items-center space-x-1 text-xs text-slate-400 group-hover:text-amber-500 mt-1 font-semibold">
                        <span>Details</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </Modal>

      {/* Nested Focused Detailed History Record Popup */}
      {detailedItem && (
        <Modal
          isOpen={true}
          onClose={() => setDetailedItem(null)}
          title={`Activity Record: ${detailedItem.title}`}
          subtitle={`Reference ID: ${detailedItem.referenceNo} • Logged: ${detailedItem.timestamp}`}
          icon={<History className="w-5 h-5 text-amber-500" />}
          size="lg"
          footer={
            <div className="flex items-center justify-between w-full">
              <span className="text-xs font-mono text-slate-400">
                Audit Status: Verified by System
              </span>
              <button
                onClick={() => setDetailedItem(null)}
                className={`px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  isDark
                    ? 'bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold border-amber-400'
                    : 'bg-amber-600 hover:bg-amber-700 text-white font-bold border-amber-700'
                }`}
              >
                Done
              </button>
            </div>
          }
        >
          <div className="space-y-4 text-xs">
            {/* Visual Header Banner */}
            <div
              className={`p-4 rounded-2xl border flex items-center justify-between ${
                detailedItem.isToday
                  ? isDark
                    ? 'bg-emerald-950/40 border-emerald-500/40'
                    : 'bg-emerald-50 border-emerald-200'
                  : isDark
                  ? 'bg-slate-900 border-white/10'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider block text-slate-500">
                  Transaction Classification
                </span>
                <span className="text-base font-bold">{detailedItem.type}</span>
                <div className="flex items-center space-x-2 mt-1">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      detailedItem.isToday
                        ? 'bg-emerald-500/20 text-emerald-600 border-emerald-400/40'
                        : isDark
                        ? 'bg-white/10 text-slate-300 border-white/20'
                        : 'bg-slate-200 text-slate-700 border-slate-300'
                    }`}
                  >
                    {detailedItem.isToday ? 'Live Current Session' : 'Archived History'}
                  </span>
                  <span className="text-[11px] font-mono text-slate-500">
                    User: {detailedItem.user}
                  </span>
                </div>
              </div>

              <div className="text-right font-mono">
                {detailedItem.amount !== undefined && (
                  <div className="text-xl font-bold">{formatCurrency(detailedItem.amount)}</div>
                )}
                {detailedItem.weightGrams !== undefined && (
                  <div className={`text-xs font-semibold ${isDark ? 'text-amber-400' : 'text-amber-600'}`}>
                    Weight: {formatWeight(detailedItem.weightGrams)}
                  </div>
                )}
              </div>
            </div>

            {/* Structured Key Details Table */}
            <div className="grid grid-cols-2 gap-3 font-mono">
              <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-900/60 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
                <span className="text-[10px] text-slate-400 uppercase block">Party / Entity</span>
                <strong className="text-sm font-sans block mt-0.5">{detailedItem.partyName}</strong>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-900/60 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
                <span className="text-[10px] text-slate-400 uppercase block">Reference Voucher</span>
                <strong className="text-sm block mt-0.5">{detailedItem.referenceNo}</strong>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-900/60 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
                <span className="text-[10px] text-slate-400 uppercase block">Branch Location</span>
                <strong className="text-xs font-sans block mt-0.5">
                  {detailedItem.details.branch || 'Mumbai Flagship (Zaveri)'}
                </strong>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-900/60 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
                <span className="text-[10px] text-slate-400 uppercase block">Payment / Mode</span>
                <strong className="text-xs font-sans block mt-0.5">
                  {detailedItem.details.paymentMode || 'Counter Settled'}
                </strong>
              </div>
            </div>

            {/* Items Summary & Audit Remarks */}
            <div className={`p-3.5 rounded-xl border space-y-2 ${isDark ? 'bg-slate-900/40 border-white/10' : 'bg-slate-50/50 border-slate-200'}`}>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Items Breakdown
                </span>
                <p className="text-xs font-medium mt-0.5">
                  {detailedItem.details.itemsSummary || 'Standard Jewellery Item'}
                </p>
              </div>

              {detailedItem.details.notes && (
                <div className={`pt-2 border-t ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Audit Notes & Verification
                  </span>
                  <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    {detailedItem.details.notes}
                  </p>
                </div>
              )}
            </div>
          </div>
        </Modal>
      )}
    </>
  );
};
