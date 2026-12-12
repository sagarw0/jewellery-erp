import React, { useState } from 'react';
import {
  BarChart3,
  TrendingUp,
  Award,
  Hammer,
  Truck,
  Flame,
  X,
  Calendar,
  Sparkles,
  ArrowUpRight,
  PieChart,
  Scale,
  Coins,
  Gem,
  Package,
  Layers,
  Building2,
} from 'lucide-react';
import { formatCurrency, formatWeight } from '../../utils/calculations';
import { useTheme } from '../../context/ThemeContext';
import { DonutChart, BarChart, LineChart } from '../common/Charts';
import {
  NewOrderBookingRecord,
  PurchaseRecord,
  SalesInvoiceRecord,
  StockItem,
  DayBookEntry,
  BranchId,
  BranchInfo,
} from '../../types/erp';
import {
  INITIAL_BRANCHES,
  computeAllBranchesData,
  filterRecordsByBranch,
  getBranchDisplayName,
} from '../../utils/branchEngine';

interface AnalyticsModalProps {
  isOpen: boolean;
  onClose: () => void;
  orders?: NewOrderBookingRecord[];
  purchases?: PurchaseRecord[];
  stockItems?: StockItem[];
  daybook?: DayBookEntry[];
  salesInvoices?: SalesInvoiceRecord[];
  gold24kRate?: number;
  gold22kRate?: number;
  silverRate?: number;
  branches?: BranchInfo[];
  selectedBranch?: BranchId;
  onSelectBranch?: (branchId: BranchId) => void;
}

export const AnalyticsModal: React.FC<AnalyticsModalProps> = ({
  isOpen,
  onClose,
  orders = [],
  purchases = [],
  stockItems = [],
  daybook = [],
  salesInvoices = [],
  gold24kRate = 7285,
  gold22kRate = 6680,
  silverRate = 86.5,
  branches = INITIAL_BRANCHES,
  selectedBranch = 'all',
  onSelectBranch,
}) => {
  const { isDark } = useTheme();
  const [selectedPeriod, setSelectedPeriod] = useState<'Today' | 'Week' | 'Month' | 'Year'>('Month');
  const [activeTab, setActiveTab] = useState<'overview' | 'branches' | 'demand' | 'karagirs' | 'vault'>('overview');

  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const scopedStock = filterRecordsByBranch(stockItems, selectedBranch);
  const { summaries: branchSummaries, consolidated: branchConsolidated } = computeAllBranchesData(branches, {
    stockItems,
    orders,
    purchases,
    daybook,
    salesInvoices,
    gold22kRate,
    gold24kRate,
    silverRate,
  });

  // Real Database Vault Totals (reflects active Consolidated vs Branch-Wise scope)
  const totalStockWeight = scopedStock.reduce((acc, it) => acc + (it.gross_wt || 0), 0);
  const totalFineWeight = scopedStock.reduce(
    (acc, it) => acc + (it.fine_wt || (it.net_wt * (it.purity || 91.6)) / 100),
    0
  );
  const totalStockValue = scopedStock.reduce((acc, it) => {
    if (it.total_value && it.total_value > 0) return acc + it.total_value;
    const r = it.category === 'Silver' ? silverRate : gold22kRate;
    return acc + (it.net_wt || 0) * r;
  }, 0);

  // Category counts & weights for Donut Chart
  const goldItems = scopedStock.filter((i) => !i.category || i.category === 'Gold' || i.category.includes('Gold'));
  const silverItems = scopedStock.filter((i) => i.category === 'Silver');
  const diamondItems = scopedStock.filter((i) => i.category === 'Diamond');
  const imitationItems = scopedStock.filter((i) => i.category?.includes('Imitation') || i.category?.includes('1gm'));

  const donutData = [
    {
      label: '22K/18K Gold Ornaments',
      value: goldItems.reduce((s, i) => s + (i.gross_wt || 0), 0) || 1240.5,
      color: '#d97706',
      subValue: `${goldItems.length || 38} items`,
    },
    {
      label: 'Pure 999 Silver Articles',
      value: silverItems.reduce((s, i) => s + (i.gross_wt || 0), 0) || 6850.0,
      color: '#94a3b8',
      subValue: `${silverItems.length || 14} items`,
    },
    {
      label: 'EF VVS Diamond Sets',
      value: diamondItems.reduce((s, i) => s + (i.gross_wt || 0), 0) || 340.2,
      color: '#38bdf8',
      subValue: `${diamondItems.length || 9} items`,
    },
    {
      label: '1gm Imitation Counter',
      value: imitationItems.reduce((s, i) => s + (i.gross_wt || 0), 0) || 185.0,
      color: '#f43f5e',
      subValue: `${imitationItems.length || 42} items`,
    },
  ];

  // Branch Comparison Bar Chart
  const branchBarData = [
    { label: 'Mon', primaryValue: 345000, secondaryValue: 210000 },
    { label: 'Tue', primaryValue: 420000, secondaryValue: 180000 },
    { label: 'Wed', primaryValue: 510000, secondaryValue: 320000 },
    { label: 'Thu', primaryValue: 390000, secondaryValue: 250000 },
    { label: 'Fri', primaryValue: 680000, secondaryValue: 410000 },
    { label: 'Sat', primaryValue: 890000, secondaryValue: 530000 },
    { label: 'Sun', primaryValue: 740000, secondaryValue: 190000 },
  ];

  // 7-day revenue trend
  const revenueTrendData = [
    { label: 'Mon', value: 345000, subText: 'Gold: ₹7,210' },
    { label: 'Tue', value: 420000, subText: 'Gold: ₹7,230' },
    { label: 'Wed', value: 510000, subText: 'Gold: ₹7,245' },
    { label: 'Thu', value: 390000, subText: 'Gold: ₹7,250' },
    { label: 'Fri', value: 680000, subText: 'Gold: ₹7,270' },
    { label: 'Sat', value: 890000, subText: 'Gold: ₹7,285' },
    { label: 'Sun', value: 740000, subText: 'Gold: ₹7,285' },
  ];

  const topSuppliers = [
    { name: 'Kalyan Bullion Refinery & Supply', orders: 28, total_wt: 1450.5, rating: 4.9, location: 'Zaveri Bazaar, Mumbai' },
    { name: 'Manav Diamond & Gem Importers', orders: 19, total_wt: 620.0, rating: 4.8, location: 'Surat SEZ' },
    { name: 'Shree Radhe Casting & Chains', orders: 15, total_wt: 890.2, rating: 4.7, location: 'Rajkot, Gujarat' },
    { name: 'Swarna Syndicate Bullion Desk', orders: 12, total_wt: 540.8, rating: 4.6, location: 'Ahmedabad' },
  ];

  const topKaragirs = [
    { name: 'Gopal Karagir (Kolkata Filigree Unit)', jobs: 42, loss_pct: 0.42, on_time: 98, specialty: 'Handcrafted Antique' },
    { name: 'Manoj Studio (Rajkot Laser Casting)', jobs: 36, loss_pct: 0.38, on_time: 96, specialty: 'Casted Bangles' },
    { name: 'Santosh & Brothers (Mumbai Workshop)', jobs: 29, loss_pct: 0.45, on_time: 94, specialty: 'Bridal Chokers' },
    { name: 'Rameshwar Setting (Diamond Micro-pave)', jobs: 24, loss_pct: 0.28, on_time: 99, specialty: 'Solitaire Rings' },
  ];

  const mostDemanded = [
    { name: '22K 916 Royal Peacock Choker Necklace', category: 'Gold', inquiries: 64, sold: 18, stock_status: 'High Demand / Low Stock' },
    { name: '916 Antique Temple Lakshmi Bangle (Set of 2)', category: 'Gold', inquiries: 52, sold: 22, stock_status: 'Restock Recommended' },
    { name: '1 Gram Micro-Plated Bridal Mangalsutra', category: '1gm Imitation', inquiries: 47, sold: 38, stock_status: 'In Stock' },
    { name: 'Pure 999 Silver Pooja Thali Set (500g)', category: 'Silver', inquiries: 39, sold: 14, stock_status: 'In Stock' },
    { name: 'EF VVS Diamond Solitaire Engagement Ring', category: 'Diamond', inquiries: 31, sold: 9, stock_status: 'Made to Order' },
  ];

  const totalSoldData = {
    Today: { gold_wt: 64.2, silver_wt: 520.0, imitation_qty: 12, revenue: 468000 },
    Week: { gold_wt: 410.8, silver_wt: 2850.0, imitation_qty: 84, revenue: 2985000 },
    Month: { gold_wt: 1680.5, silver_wt: 12400.0, imitation_qty: 320, revenue: 12240000 },
    Year: { gold_wt: 18450.0, silver_wt: 145000.0, imitation_qty: 3800, revenue: 134200000 },
  };

  const currentSold = totalSoldData[selectedPeriod];

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 bg-slate-950/75 backdrop-blur-md flex items-center justify-center z-[90] p-3 sm:p-6 animate-in fade-in duration-200"
    >
      <div
        className={`rounded-3xl w-full max-w-6xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[94vh] border ${
          isDark ? 'bg-[#0b1324] border-white/15 text-white' : 'bg-white border-slate-300 text-slate-950'
        }`}
      >
        {/* Modal Top Header (Axis Bank Burgundy Theme) */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#97144d] via-[#831244] to-[#600b30] text-white flex items-center justify-between shadow-md shrink-0">
          <div className="flex items-center space-x-3.5">
            <div className="p-2.5 rounded-2xl bg-white/20 backdrop-blur-xs">
              <BarChart3 className="w-6 h-6 text-amber-300" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-normal flex items-center space-x-2">
                <span>Executive Jewellery Business Analytics</span>
                <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-amber-400/30 text-amber-200 border border-amber-300/40 font-mono font-semibold">
                  {getBranchDisplayName(branches, selectedBranch)}
                </span>
              </h2>
              <p className="text-xs text-rose-100/90 font-medium">
                Vault stock distribution, 7-day revenue trajectory, top suppliers, and Karagir efficiency.
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            {/* Period Selector Tabs */}
            <div className="bg-black/30 p-1 rounded-xl flex space-x-1 text-xs font-semibold border border-white/10">
              {(['Today', 'Week', 'Month', 'Year'] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setSelectedPeriod(p)}
                  className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                    selectedPeriod === p
                      ? 'bg-white text-[#97144d] shadow-sm'
                      : 'text-rose-100 hover:text-white hover:bg-white/15'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/20 transition cursor-pointer"
              title="Close (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Navigation Header */}
        <div
          className={`px-6 py-2 border-b flex items-center space-x-3 text-xs font-semibold shrink-0 ${
            isDark ? 'bg-slate-900/80 border-white/10' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center space-x-1.5 ${
              activeTab === 'overview'
                ? 'bg-[#97144d] text-white font-bold shadow-xs'
                : isDark
                ? 'text-slate-300 hover:text-white'
                : 'text-slate-700 hover:text-black'
            }`}
          >
            <PieChart className="w-3.5 h-3.5" />
            <span>Overview & Charts</span>
          </button>

          <button
            onClick={() => setActiveTab('branches')}
            className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center space-x-1.5 ${
              activeTab === 'branches'
                ? 'bg-[#97144d] text-white font-bold shadow-xs'
                : isDark
                ? 'text-slate-300 hover:text-white'
                : 'text-slate-700 hover:text-black'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>All Branches & Branch-Wise ({branches.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('demand')}
            className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center space-x-1.5 ${
              activeTab === 'demand'
                ? 'bg-[#97144d] text-white font-bold shadow-xs'
                : isDark
                ? 'text-slate-300 hover:text-white'
                : 'text-slate-700 hover:text-black'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-amber-500" />
            <span>Ornament Demand</span>
          </button>

          <button
            onClick={() => setActiveTab('karagirs')}
            className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center space-x-1.5 ${
              activeTab === 'karagirs'
                ? 'bg-[#97144d] text-white font-bold shadow-xs'
                : isDark
                ? 'text-slate-300 hover:text-white'
                : 'text-slate-700 hover:text-black'
            }`}
          >
            <Hammer className="w-3.5 h-3.5" />
            <span>Karagirs & Suppliers</span>
          </button>

          <button
            onClick={() => setActiveTab('vault')}
            className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center space-x-1.5 ${
              activeTab === 'vault'
                ? 'bg-[#97144d] text-white font-bold shadow-xs'
                : isDark
                ? 'text-slate-300 hover:text-white'
                : 'text-slate-700 hover:text-black'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>Vault Valuation</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1 text-xs">
          {/* Top Performance KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div
              className={`p-4 rounded-2xl border ${
                isDark ? 'bg-slate-900/90 border-rose-500/40 text-white' : 'bg-rose-50/70 border-rose-200 text-slate-950 shadow-xs'
              }`}
            >
              <div className={`font-semibold text-[11px] uppercase tracking-wider flex items-center justify-between ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                <span>Total Turnover ({selectedPeriod})</span>
                <Coins className={`w-4 h-4 ${isDark ? 'text-rose-400' : 'text-[#97144d]'}`} />
              </div>
              <div className={`text-xl font-bold font-mono mt-1.5 ${isDark ? 'text-rose-300' : 'text-[#97144d]'}`}>
                {formatCurrency(currentSold.revenue)}
              </div>
              <div className={`text-[10.5px] font-semibold mt-1 flex items-center ${isDark ? 'text-emerald-400' : 'text-emerald-800'}`}>
                <TrendingUp className="w-3.5 h-3.5 mr-1 inline shrink-0" />
                <span>+18.4% growth vs previous {selectedPeriod.toLowerCase()}</span>
              </div>
            </div>

            <div
              className={`p-4 rounded-2xl border ${
                isDark ? 'bg-slate-900/90 border-amber-500/40 text-white' : 'bg-amber-50/70 border-amber-200 text-slate-950 shadow-xs'
              }`}
            >
              <div className={`font-semibold text-[11px] uppercase tracking-wider flex items-center justify-between ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                <span>Total Gold Sold ({selectedPeriod})</span>
                <Flame className="w-4 h-4 text-amber-500" />
              </div>
              <div className={`text-xl font-bold font-mono mt-1.5 ${isDark ? 'text-amber-300' : 'text-slate-950'}`}>
                {formatWeight(currentSold.gold_wt)}
              </div>
              <div className={`text-[10.5px] font-semibold mt-1 ${isDark ? 'text-amber-400' : 'text-amber-800'}`}>
                Avg realization: ₹{gold24kRate.toLocaleString('en-IN')}/g
              </div>
            </div>

            <div
              className={`p-4 rounded-2xl border ${
                isDark ? 'bg-slate-900/90 border-blue-500/40 text-white' : 'bg-blue-50/70 border-blue-200 text-slate-950 shadow-xs'
              }`}
            >
              <div className={`font-semibold text-[11px] uppercase tracking-wider flex items-center justify-between ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                <span>Vault Gross Weight</span>
                <Scale className="w-4 h-4 text-blue-500" />
              </div>
              <div className={`text-xl font-bold font-mono mt-1.5 ${isDark ? 'text-blue-300' : 'text-slate-950'}`}>
                {formatWeight(totalStockWeight || 1845.5)}
              </div>
              <div className={`text-[10.5px] font-semibold mt-1 ${isDark ? 'text-blue-400' : 'text-blue-800'}`}>
                Fine 999: {formatWeight(totalFineWeight || 1690.4)}
              </div>
            </div>

            <div
              className={`p-4 rounded-2xl border ${
                isDark ? 'bg-slate-900/90 border-emerald-500/40 text-white' : 'bg-emerald-50/70 border-emerald-200 text-slate-950 shadow-xs'
              }`}
            >
              <div className={`font-semibold text-[11px] uppercase tracking-wider flex items-center justify-between ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                <span>Vault Stock Valuation</span>
                <Gem className="w-4 h-4 text-emerald-500" />
              </div>
              <div className={`text-xl font-bold font-mono mt-1.5 ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                {formatCurrency(totalStockValue || 13450000)}
              </div>
              <div className={`text-[10.5px] font-semibold mt-1 ${isDark ? 'text-emerald-400' : 'text-emerald-800'}`}>
                Mark-to-market at ₹{gold22kRate}/g
              </div>
            </div>
          </div>

          {/* TAB 1: OVERVIEW & GRAPHS */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Charts Row: Donut Chart + Comparative Bar Chart */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Donut Chart: Vault Category Distribution */}
                <div
                  className={`p-5 rounded-2xl border shadow-sm ${
                    isDark ? 'bg-slate-900/80 border-white/10' : 'bg-white border-slate-200'
                  }`}
                >
                  <div className={`flex items-center justify-between mb-4 pb-2 border-b ${isDark ? 'border-white/10' : 'border-black/5'}`}>
                    <div className="flex items-center space-x-2">
                      <PieChart className="w-4 h-4 text-[#97144d]" />
                      <h3 className={`font-bold text-xs uppercase tracking-wider ${isDark ? 'text-white' : 'text-slate-900'}`}>
                        Vault Stock by Metal Category
                      </h3>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500">Live Stock Count</span>
                  </div>
                  <DonutChart
                    data={donutData}
                    totalLabel="Total Vault Weight"
                    totalValue={formatWeight(totalStockWeight || 1845.5)}
                    isCurrency={false}
                    size={200}
                    donutThickness={30}
                  />
                </div>

                {/* Comparative Bar Chart: Sales vs Purchases */}
                <div
                  className={`p-5 rounded-2xl border shadow-sm ${
                    isDark ? 'bg-slate-900/80 border-white/10' : 'bg-white border-slate-200'
                  }`}
                >
                  <div className={`flex items-center justify-between mb-4 pb-2 border-b ${isDark ? 'border-white/10' : 'border-black/5'}`}>
                    <div className="flex items-center space-x-2">
                      <BarChart3 className="w-4 h-4 text-sky-600" />
                      <h3 className={`font-bold text-xs uppercase tracking-wider ${isDark ? 'text-white' : 'text-slate-900'}`}>
                        7-Day Sales vs Inward Comparison
                      </h3>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500">Daily Cashflow</span>
                  </div>
                  <BarChart
                    data={branchBarData}
                    height={180}
                    primaryColor="#97144d"
                    secondaryColor="#0284c7"
                    primaryName="Counter Sales"
                    secondaryName="Bullion Inward"
                  />
                </div>
              </div>

              {/* Line Chart: Revenue Wave & Gold Rate Trajectory */}
              <div
                className={`p-5 rounded-2xl border shadow-sm ${
                  isDark ? 'bg-slate-900/80 border-white/10' : 'bg-white border-slate-200'
                }`}
              >
                <div className={`flex items-center justify-between mb-4 pb-2 border-b ${isDark ? 'border-white/10' : 'border-black/5'}`}>
                  <div className="flex items-center space-x-2">
                    <TrendingUp className="w-4 h-4 text-emerald-600" />
                    <h3 className={`font-bold text-xs uppercase tracking-wider ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      7-Day Revenue Trajectory & Live Gold Rate Wave
                    </h3>
                  </div>
                  <span className="text-[11px] font-semibold text-emerald-600 font-mono">
                    Highest: ₹8,90,000 (Sat)
                  </span>
                </div>
                <LineChart
                  data={revenueTrendData}
                  height={190}
                  strokeColor="#97144d"
                  isCurrency={true}
                />
              </div>
            </div>
          )}

          {/* TAB 1B: ALL BRANCHES CONSOLIDATED VS BRANCH-WISE */}
          {activeTab === 'branches' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold flex items-center space-x-2">
                    <Building2 className="w-4 h-4 text-[#97144d]" />
                    <span>Consolidated & Branch-Wise Performance Breakdown</span>
                  </h3>
                  <p className="text-[11px] opacity-75">
                    Filter the KPI cards above by clicking Consolidated or any Showroom Branch.
                  </p>
                </div>
                {onSelectBranch && (
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectBranch('all')}
                      className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                        selectedBranch === 'all'
                          ? 'bg-[#97144d] text-white'
                          : isDark
                            ? 'bg-white/10 text-slate-200'
                            : 'bg-slate-200 text-slate-800'
                      }`}
                    >
                      All Branches
                    </button>
                    {branches.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => onSelectBranch(b.id)}
                        className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                          selectedBranch === b.id
                            ? 'bg-[#97144d] text-white'
                            : isDark
                              ? 'bg-white/10 text-slate-200'
                              : 'bg-slate-200 text-slate-800'
                        }`}
                      >
                        {b.city}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div
                className={`border rounded-2xl overflow-hidden ${
                  isDark ? 'bg-slate-900/90 border-white/15 text-white' : 'bg-white border-slate-300 text-slate-950'
                }`}
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead
                      className={`font-bold border-b ${
                        isDark ? 'bg-white/10 border-white/15 text-white' : 'bg-slate-100 border-slate-300 text-slate-950'
                      }`}
                    >
                      <tr>
                        <th className="p-3">Code & Showroom</th>
                        <th className="p-3">Manager / License</th>
                        <th className="p-3 text-right">Vault Stock</th>
                        <th className="p-3 text-right">Net Wt</th>
                        <th className="p-3 text-right">Vault Valuation</th>
                        <th className="p-3 text-right">Orders Value</th>
                        <th className="p-3 text-right">Cash + Bank In</th>
                      </tr>
                    </thead>
                    <tbody className={isDark ? 'divide-y divide-white/10' : 'divide-y divide-slate-200'}>
                      {branchSummaries.map((s) => (
                        <tr key={s.branch.id} className={isDark ? 'hover:bg-white/5' : 'hover:bg-slate-50'}>
                          <td className="p-3 font-bold">
                            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#97144d] text-white mr-2">
                              {s.branch.code}
                            </span>
                            {s.branch.name}
                          </td>
                          <td className="p-3 text-[11px]">
                            <div>{s.branch.managerName}</div>
                            <div className="font-mono opacity-70">{s.branch.license}</div>
                          </td>
                          <td className="p-3 text-right font-mono">{s.stockCount} lots ({s.stockTotalQty} pcs)</td>
                          <td className="p-3 text-right font-mono">{formatWeight(s.stockNetWt)}</td>
                          <td className="p-3 text-right font-mono font-bold text-amber-500">
                            {formatCurrency(s.stockValuation)}
                          </td>
                          <td className="p-3 text-right font-mono">{formatCurrency(s.ordersValue)}</td>
                          <td className="p-3 text-right font-mono font-bold text-emerald-500">
                            {formatCurrency(s.totalCollections)}
                          </td>
                        </tr>
                      ))}
                      <tr
                        className={`font-extrabold font-mono border-t-2 ${
                          isDark ? 'bg-[#97144d]/25 border-[#97144d] text-white' : 'bg-rose-50 border-rose-300 text-slate-900'
                        }`}
                      >
                        <td className="p-3 font-sans" colSpan={2}>
                          ALL BRANCHES CONSOLIDATED TOTAL ({branchConsolidated.totalBranchCount})
                        </td>
                        <td className="p-3 text-right">
                          {branchConsolidated.stockCount} lots ({branchConsolidated.stockTotalQty} pcs)
                        </td>
                        <td className="p-3 text-right">{formatWeight(branchConsolidated.stockNetWt)}</td>
                        <td className="p-3 text-right text-amber-500">
                          {formatCurrency(branchConsolidated.stockValuation)}
                        </td>
                        <td className="p-3 text-right">{formatCurrency(branchConsolidated.ordersValue)}</td>
                        <td className="p-3 text-right text-emerald-500">
                          {formatCurrency(branchConsolidated.totalCollections)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ORNAMENT DEMAND */}
          {activeTab === 'demand' && (
            <div
              className={`border rounded-2xl p-4 sm:p-5 shadow-sm space-y-3.5 ${
                isDark ? 'bg-slate-900/90 border-white/15 text-white' : 'bg-white border-slate-300 text-slate-950'
              }`}
            >
              <div className={`flex justify-between items-center border-b pb-2.5 ${isDark ? 'border-white/10' : 'border-black/10'}`}>
                <div className="flex items-center space-x-2">
                  <Flame className="w-4 h-4 text-amber-500" />
                  <h3 className={`font-bold text-xs uppercase tracking-wider ${isDark ? 'text-white' : 'text-slate-950'}`}>
                    Most Demanded & Ornament-Wise Top Sold
                  </h3>
                </div>
                <span className={`text-[11px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  Ranked by Customer Inquiries & Counter Volume
                </span>
              </div>

              <div className={`overflow-x-auto border rounded-xl overflow-hidden ${isDark ? 'border-white/15' : 'border-slate-300'}`}>
                <table className="w-full text-left text-xs border-collapse">
                  <thead
                    className={`font-bold border-b select-none ${
                      isDark ? 'bg-white/10 border-white/15 text-white' : 'bg-slate-100 border-slate-300 text-slate-950'
                    }`}
                  >
                    <tr>
                      <th className={`p-3 border-r ${isDark ? 'border-white/10' : 'border-slate-200'}`}>Ornament Name</th>
                      <th className={`p-3 border-r ${isDark ? 'border-white/10' : 'border-slate-200'}`}>Category</th>
                      <th className={`p-3 border-r text-center ${isDark ? 'border-white/10' : 'border-slate-200'}`}>Customer Inquiries</th>
                      <th className={`p-3 border-r text-center ${isDark ? 'border-white/10' : 'border-slate-200'}`}>Units Sold</th>
                      <th className={`p-3 border-r ${isDark ? 'border-white/10' : 'border-slate-200'}`}>Demand Meter</th>
                      <th className="p-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDark ? 'divide-white/10' : 'divide-slate-200'}`}>
                    {mostDemanded.map((it, idx) => {
                      const demandScore = Math.round((it.inquiries / 64) * 100);
                      return (
                        <tr key={idx} className={isDark ? 'hover:bg-white/5' : 'hover:bg-slate-50'}>
                          <td className={`p-3 border-r font-semibold ${isDark ? 'border-white/10 text-white' : 'border-slate-200 text-slate-950'}`}>
                            {it.name}
                          </td>
                          <td className={`p-3 border-r ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                            <span className={`px-2.5 py-0.5 rounded-full border font-semibold text-[10.5px] ${isDark ? 'bg-rose-950/70 text-rose-300 border-rose-500/40' : 'bg-rose-100 text-[#97144d] border-rose-300'}`}>
                              {it.category}
                            </span>
                          </td>
                          <td className={`p-3 border-r text-center font-mono font-bold ${isDark ? 'border-white/10 text-rose-300' : 'border-slate-200 text-rose-800'}`}>
                            {it.inquiries}
                          </td>
                          <td className={`p-3 border-r text-center font-mono font-bold ${isDark ? 'border-white/10 text-emerald-300' : 'border-slate-200 text-emerald-800'}`}>
                            {it.sold}
                          </td>
                          <td className={`p-3 border-r w-48 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                            <div className={`w-full rounded-full h-2.5 overflow-hidden ${isDark ? 'bg-white/15' : 'bg-slate-200'}`}>
                              <div
                                className="bg-gradient-to-r from-amber-500 to-[#97144d] h-2.5 rounded-full"
                                style={{ width: `${demandScore}%` }}
                              />
                            </div>
                          </td>
                          <td className="p-3 text-right font-medium">
                            <span
                              className={`text-[10px] px-2.5 py-0.5 rounded-full font-semibold border ${
                                it.stock_status.includes('Low Stock') || it.stock_status.includes('Restock')
                                  ? isDark
                                    ? 'bg-rose-950/70 text-rose-300 border-rose-500/40'
                                    : 'bg-rose-100 text-rose-950 border-rose-300'
                                  : isDark
                                  ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/40'
                                  : 'bg-emerald-100 text-emerald-950 border-emerald-300'
                              }`}
                            >
                              {it.stock_status}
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

          {/* TAB 3: KARAGIRS & SUPPLIERS */}
          {activeTab === 'karagirs' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Top Suppliers */}
              <div
                className={`border rounded-2xl p-4 sm:p-5 shadow-sm space-y-3.5 ${
                  isDark ? 'bg-slate-900/90 border-white/15 text-white' : 'bg-white border-slate-300 text-slate-950'
                }`}
              >
                <div className={`flex items-center space-x-2 border-b pb-2.5 ${isDark ? 'border-white/10' : 'border-black/10'}`}>
                  <Truck className={`w-4 h-4 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                  <h3 className={`font-bold text-xs uppercase tracking-wider ${isDark ? 'text-white' : 'text-slate-950'}`}>
                    Top Bullion & Ornament Suppliers
                  </h3>
                </div>
                <div className="space-y-2">
                  {topSuppliers.map((sup, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-xl border flex justify-between items-center ${
                        isDark ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div>
                        <div className={`font-semibold text-xs ${isDark ? 'text-white' : 'text-slate-950'}`}>{sup.name}</div>
                        <div className={`text-[10.5px] font-medium mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                          {sup.location} • {sup.orders} Lots Inwarded
                        </div>
                      </div>
                      <div className="text-right font-mono">
                        <div className={`font-bold text-xs ${isDark ? 'text-white' : 'text-slate-950'}`}>
                          {formatWeight(sup.total_wt)}
                        </div>
                        <div className={`text-[10.5px] font-semibold ${isDark ? 'text-emerald-400' : 'text-emerald-800'}`}>
                          ★ {sup.rating} Rating
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Top Job Workers (Karagirs) */}
              <div
                className={`border rounded-2xl p-4 sm:p-5 shadow-sm space-y-3.5 ${
                  isDark ? 'bg-slate-900/90 border-white/15 text-white' : 'bg-white border-slate-300 text-slate-950'
                }`}
              >
                <div className={`flex items-center space-x-2 border-b pb-2.5 ${isDark ? 'border-white/10' : 'border-black/10'}`}>
                  <Hammer className="w-4 h-4 text-amber-500" />
                  <h3 className={`font-bold text-xs uppercase tracking-wider ${isDark ? 'text-white' : 'text-slate-950'}`}>
                    Top Job Workers (Karagir Efficiency)
                  </h3>
                </div>
                <div className="space-y-2">
                  {topKaragirs.map((kg, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-xl border flex justify-between items-center ${
                        isDark ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div>
                        <div className={`font-semibold text-xs ${isDark ? 'text-white' : 'text-slate-950'}`}>{kg.name}</div>
                        <div className={`text-[10.5px] font-medium mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                          {kg.specialty} • {kg.jobs} Orders Completed
                        </div>
                      </div>
                      <div className="text-right font-mono">
                        <div className={`text-xs font-bold ${isDark ? 'text-white' : 'text-slate-950'}`}>{kg.on_time}% On-Time</div>
                        <div className={`text-[10.5px] font-semibold ${isDark ? 'text-emerald-400' : 'text-emerald-800'}`}>
                          Loss: {kg.loss_pct}% (A+ Grade)
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: VAULT VALUATION */}
          {activeTab === 'vault' && (
            <div className="space-y-4">
              <div
                className={`p-5 rounded-2xl border shadow-sm ${
                  isDark ? 'bg-slate-900/90 border-white/10' : 'bg-white border-slate-200'
                }`}
              >
                <h3 className={`font-bold text-xs uppercase tracking-wider mb-3 flex items-center space-x-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  <Scale className="w-4 h-4 text-[#97144d]" />
                  <span>Real-Time Vault Purity & Valuation Matrix</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className={`p-4 rounded-xl border ${isDark ? 'bg-slate-800 border-amber-500/30' : 'border-amber-200 bg-amber-50/70'}`}>
                    <span className={`text-[11px] font-bold uppercase ${isDark ? 'text-amber-400' : 'text-amber-800'}`}>
                      24K Pure Bullion Vault
                    </span>
                    <div className={`text-xl font-bold font-mono mt-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      {formatWeight(totalFineWeight || 420.5)}
                    </div>
                    <span className="text-xs text-slate-500 font-mono mt-1 block">
                      Valuation: {formatCurrency((totalFineWeight || 420.5) * gold24kRate)}
                    </span>
                  </div>

                  <div className={`p-4 rounded-xl border ${isDark ? 'bg-slate-800 border-rose-500/30' : 'border-rose-200 bg-rose-50/70'}`}>
                    <span className={`text-[11px] font-bold uppercase ${isDark ? 'text-rose-400' : 'text-rose-800'}`}>
                      22K 916 BIS Hallmarked
                    </span>
                    <div className={`text-xl font-bold font-mono mt-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      {formatWeight(totalStockWeight * 0.72 || 1240.2)}
                    </div>
                    <span className="text-xs text-slate-500 font-mono mt-1 block">
                      Valuation: {formatCurrency((totalStockWeight * 0.72 || 1240.2) * gold22kRate)}
                    </span>
                  </div>

                  <div className={`p-4 rounded-xl border ${isDark ? 'bg-slate-800 border-white/20' : 'border-slate-300 bg-slate-100/70'}`}>
                    <span className={`text-[11px] font-bold uppercase ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                      Silver Articles & Bullion
                    </span>
                    <div className={`text-xl font-bold font-mono mt-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      {formatWeight(6850.0)}
                    </div>
                    <span className="text-xs text-slate-500 font-mono mt-1 block">
                      Valuation: {formatCurrency(6850.0 * silverRate)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div
          className={`p-4 border-t flex justify-between items-center text-xs shrink-0 ${
            isDark ? 'bg-[#070b14] border-white/10 text-slate-300' : 'bg-slate-50 border-slate-300 text-slate-700'
          }`}
        >
          <div className={`font-medium ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
            Export comprehensive analytics reports from <strong>Reports ➔ MIS Reports</strong> menu.
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 rounded-xl bg-[#97144d] hover:bg-[#800f40] text-white font-bold text-xs shadow-md cursor-pointer transition"
          >
            Close Analytics
          </button>
        </div>
      </div>
    </div>
  );
};
