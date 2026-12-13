import React from 'react';
import { Building2, Gem, Layers, Sparkles, ArrowRight } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import {
  NewOrderBookingRecord,
  SundryDebtorRow,
  StockItem,
  StockRefillItem,
  BranchId,
  BranchInfo,
  AuthUser,
  NavSection,
} from '../../types/erp';
import { INITIAL_BRANCHES, getBranchDisplayName } from '../../utils/branchEngine';
import { resolveActiveTenantProfile } from '../../utils/tenantEngine';

interface DashboardViewProps {
  onQuickAction?: (actionId: string) => void;
  gold24kRate: number;
  gold22kRate: number;
  silverRate: number;
  orders?: NewOrderBookingRecord[];
  debtors?: SundryDebtorRow[];
  stockItems?: StockItem[];
  refillItems?: StockRefillItem[];
  onOpenStockRefill?: () => void;
  currentUser?: AuthUser | null;
  branches?: BranchInfo[];
  selectedBranch?: BranchId;
  onSelectBranch?: (branchId: BranchId) => void;
  onOpenBullionRates?: () => void;
  onOpenThemePicker?: () => void;
  onOpenWorkingHistory?: () => void;
  onOpenAnalytics?: () => void;
  onOpenAiAssistant?: () => void;
  onLogout?: () => void;
  onSelectSection?: (section: NavSection, subView?: string) => void;
  companyName?: string;
  headquarters?: string;
  huidLicense?: string;
  isDemoTenant?: boolean;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  gold24kRate,
  gold22kRate,
  silverRate,
  currentUser,
  branches = INITIAL_BRANCHES,
  selectedBranch = 'all',
  onSelectBranch,
  onOpenBullionRates,
  onSelectSection,
  companyName,
  headquarters,
  huidLicense,
  isDemoTenant,
}) => {
  const { isDark } = useTheme();
  const activeTenantProfile = resolveActiveTenantProfile();
  const displayCompanyName = (companyName || currentUser?.companyName || activeTenantProfile.company_name || 'Swarna ERP').trim();
  const effectiveIsDemo = typeof isDemoTenant === 'boolean' ? isDemoTenant : Boolean(activeTenantProfile.is_demo);
  const activeBranchObj =
    selectedBranch !== 'all'
      ? branches.find((b) => String(b.id) === String(selectedBranch)) || branches[0]
      : branches[0];
  const displayLocation =
    selectedBranch !== 'all' && activeBranchObj?.name
      ? `${activeBranchObj.name}${activeBranchObj.city ? ` • ${activeBranchObj.city}` : ''}`
      : headquarters || activeTenantProfile.headquarters || activeBranchObj?.city || 'Flagship Showroom';
  const displayHuid = huidLicense || activeBranchObj?.license || activeTenantProfile.huid_license || 'BIS 916';
  return (
    <div
      className={`relative w-full flex-1 flex flex-col items-center justify-center py-8 px-4 text-center select-none overflow-hidden rounded-2xl animate-in fade-in zoom-in-95 duration-200 ${
        isDark ? 'bg-[#0b0f19]' : 'bg-white'
      }`}
    >
      {/* Luxury Subtle Ambient Glow in the center */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-fuchsia-500/8 via-pink-500/3 to-transparent pointer-events-none" />

      {/* Decorative Gem Icon Badge */}
      <div className="relative mb-3.5 z-10">
        <div
          className={`w-14 h-14 sm:w-16 sm:h-16 mx-auto rounded-2xl bg-gradient-to-tr from-[#97144d] via-[#c2185b] to-[#d946ef] flex items-center justify-center text-white shadow-xl shadow-fuchsia-500/25 border-2 ${
            isDark ? 'border-white/10' : 'border-white/60'
          }`}
        >
          <Gem className="w-7 h-7 sm:w-8 sm:h-8 text-amber-200 drop-shadow-xs" />
        </div>
        <div className="absolute -inset-2 rounded-full bg-gradient-to-r from-fuchsia-500 via-pink-500 to-rose-500 opacity-25 blur-lg pointer-events-none" />
      </div>

      {/* Active Tenant Brand Heading - Dynamic per Registered Store */}
      <h1
        data-testid="dashboard-company-name"
        style={{ color: '#d946ef' }}
        className="relative z-10 text-3xl sm:text-4xl md:text-5xl font-black font-serif tracking-[0.14em] uppercase leading-tight bg-gradient-to-r from-[#97144d] via-[#d946ef] to-[#c2185b] bg-clip-text text-transparent drop-shadow-xs"
      >
        {displayCompanyName}
      </h1>

      {/* Decorative Subtle Accent */}
      <div className="relative z-10 flex items-center justify-center gap-3 my-3 w-48 sm:w-64 opacity-80">
        <span className="h-[1px] flex-1 bg-gradient-to-r from-transparent to-[#d946ef]" />
        <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        <span className="h-[1px] flex-1 bg-gradient-to-l from-transparent to-[#d946ef]" />
      </div>

      {/* Subtitle & Professional Badges */}
      <div className="relative z-10 space-y-1.5 max-w-xl">
        <p
          className={`text-xs sm:text-sm font-bold tracking-[0.16em] uppercase font-sans ${
            isDark ? 'text-slate-200' : 'text-slate-700'
          }`}
        >
          Pure 916 BIS Hallmarked Jewellery • Bullion & Custom Ornaments
        </p>
        <p
          className={`text-[10.5px] sm:text-xs font-medium tracking-[0.15em] uppercase ${
            isDark ? 'text-slate-400' : 'text-slate-500'
          }`}
        >
          {effectiveIsDemo && selectedBranch === 'all'
            ? `${displayLocation} • Estd 1994 • Enterprise ERP`
            : `${displayLocation} • ${displayHuid} • Enterprise ERP`}
        </p>
      </div>

      {/* Live Bullion Rates Ticker Strip - Glassmorphic Professional Finish */}
      <div className="relative z-10 mt-6 flex flex-wrap items-center justify-center gap-3 font-mono text-xs">
        <div
          onClick={onOpenBullionRates}
          role="button"
          className={`px-4 py-2 rounded-xl backdrop-blur-xs border shadow-xs flex items-center space-x-2 cursor-pointer hover:border-[#d946ef] hover:shadow-sm transition ${
            isDark ? 'bg-slate-900/90 border-white/10' : 'bg-white/90 border-amber-200/80'
          }`}
          title="Click to view live 24K gold rates"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className={`font-bold ${isDark ? 'text-[#d946ef]' : 'text-[#97144d]'}`}>24K Gold:</span>
          <span className={`font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>₹{gold24kRate.toLocaleString('en-IN')}/g</span>
        </div>

        <div
          onClick={onOpenBullionRates}
          role="button"
          className={`px-4 py-2 rounded-xl backdrop-blur-xs border shadow-xs flex items-center space-x-2 cursor-pointer hover:border-[#d946ef] hover:shadow-sm transition ${
            isDark ? 'bg-slate-900/90 border-white/10' : 'bg-white/90 border-amber-200/80'
          }`}
          title="Click to view live 22K gold rates"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className={`font-bold ${isDark ? 'text-[#d946ef]' : 'text-[#97144d]'}`}>22K Gold:</span>
          <span className={`font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>₹{gold22kRate.toLocaleString('en-IN')}/g</span>
        </div>

        <div
          onClick={onOpenBullionRates}
          role="button"
          className={`px-4 py-2 rounded-xl backdrop-blur-xs border shadow-xs flex items-center space-x-2 cursor-pointer hover:border-[#d946ef] hover:shadow-sm transition ${
            isDark ? 'bg-slate-900/90 border-white/10' : 'bg-white/90 border-slate-200'
          }`}
          title="Click to view live silver rates"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className={`font-bold ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>Silver 999:</span>
          <span className={`font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>₹{silverRate.toLocaleString('en-IN')}/g</span>
        </div>
      </div>

      {/* Multi-Branch Scope Quick Bar (Consolidated vs Branch-Wise) */}
      <div
        className={`relative z-10 mt-5 px-4 py-3 rounded-2xl border backdrop-blur-xs flex flex-wrap items-center justify-center gap-2 text-xs max-w-3xl ${
          isDark ? 'bg-slate-900/80 border-white/10 text-slate-200' : 'bg-slate-50/90 border-slate-200 text-slate-800'
        }`}
      >
        <div className="flex items-center space-x-1.5 mr-1">
          <Building2 className="w-4 h-4 text-[#97144d]" />
          <span className="font-bold">Active Scope:</span>
          <span className="font-mono font-bold text-[#97144d]">
            {getBranchDisplayName(branches, selectedBranch)}
          </span>
        </div>

        {onSelectBranch && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectBranch('all')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer flex items-center space-x-1 ${
                selectedBranch === 'all'
                  ? 'bg-[#97144d] text-white shadow-xs'
                  : isDark
                    ? 'bg-white/5 text-slate-300 hover:bg-white/10'
                    : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
              }`}
            >
              <Layers className="w-3 h-3" />
              <span>All Branches</span>
            </button>
            {branches.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => onSelectBranch(b.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  selectedBranch === b.id
                    ? 'bg-[#97144d] text-white shadow-xs'
                    : isDark
                      ? 'bg-white/5 text-slate-300 hover:bg-white/10'
                      : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
                }`}
              >
                {b.city}
              </button>
            ))}
          </div>
        )}

        {onSelectSection && (
          <button
            type="button"
            onClick={() => onSelectSection('branches')}
            className="px-3 py-1 rounded-lg bg-gradient-to-r from-[#97144d] to-[#c2185b] text-white text-[11px] font-bold flex items-center space-x-1 shadow-xs hover:opacity-95 transition cursor-pointer"
          >
            <span>View All Branches Details</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        )}
      </div>
    </div>
  );
};
