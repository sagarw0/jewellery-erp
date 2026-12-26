import React, { useState, useEffect } from 'react';
import {
  Gem,
  Lock,
  User,
  Building2,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Palette,
  ChevronDown,
  TrendingUp,
  CircleDot,
  Check,
  Layers,
  Image as ImageIcon,
  Phone,
  Hammer,
  UserCheck,
} from 'lucide-react';
import { useTheme, THEMES } from '../../context/ThemeContext';
import { ThemeId, UserRole, BranchId, BranchInfo, AuthUser, Vendor, Karagir, TenantConfig } from '../../types/erp';
import { ManagedUser, INITIAL_STAFF_USERS } from '../common/UserRoleManagementModal';
import { bullionRatesService, BullionRateData } from '../../services/bullionRatesService';
import { INITIAL_VENDORS, INITIAL_KARAGIRS } from '../../utils/mockData';
import { INITIAL_BRANCHES } from '../../utils/branchEngine';
import {
  DEFAULT_TENANT,
  DEFAULT_TENANT_ID,
  ProvisionedStaffSeed,
} from '../../utils/tenantEngine';
import { getVendorRegisteredBranches } from '../../utils/vendorStockMonitor';
import { TenantOnboardingModal } from '../common/TenantOnboardingModal';
import {
  findPartnerByMobile,
  normalizeMobile10,
  parsePortalQueryParams,
} from '../../utils/partnerLinks';

interface LoginViewProps {
  onLoginSuccess: (user: AuthUser) => void;
  vendors?: Vendor[];
  karagirs?: Karagir[];
  staffUsers?: ManagedUser[];
  activeTenant?: TenantConfig;
  allTenants?: TenantConfig[];
  lockedByDomain?: boolean;
  branches?: BranchInfo[];
  onSwitchTenant?: (tenantId: string) => void;
  onTenantProvisioned?: (
    result: {
      tenant: TenantConfig;
      branches: BranchInfo[];
      ownerUser: ProvisionedStaffSeed;
    },
    options?: { switchImmediately?: boolean }
  ) => void;
  onSyncToCloud?: (result: {
    tenant: TenantConfig;
    branches: BranchInfo[];
    ownerUser: ProvisionedStaffSeed;
  }) => Promise<{ ok: boolean; error?: string }>;
}

export const BRANCHES_LIST: { id: BranchId; label: string; city: string; code: string }[] = [
  { id: 'mumbai', label: 'Mumbai Flagship (HM-916-MH-4421)', city: 'Mumbai', code: 'MUM-01' },
  { id: 'pune', label: 'Pune Camp (HM-916-PN-1102)', city: 'Pune', code: 'PUN-02' },
  { id: 'thane', label: 'Thane West Luxury (HM-916-TH-8833)', city: 'Thane', code: 'THN-03' },
];

export const DEMO_USERS: {
  code: string;
  name: string;
  role: UserRole;
  branch: string;
  branchId: BranchId;
  pass: string;
  desc: string;
}[] = [
    {
      code: 'OWNER-01',
      name: 'Sagar Wadkar',
      role: 'Owner',
      branch: 'Mumbai Flagship (HM-916-MH-4421)',
      branchId: 'all',
      pass: 'admin123',
      desc: 'Full Access (All Modules + Vault)',
    },
    {
      code: 'CASH-101',
      name: 'Ramesh Kulkarni',
      role: 'Cashier',
      branch: 'Mumbai Flagship (HM-916-MH-4421)',
      branchId: 'mumbai',
      pass: 'demo123',
      desc: 'Sales POS Counter & Daybook',
    },
    {
      code: 'MGR-201',
      name: 'Pravin Shah',
      role: 'Manager',
      branch: 'Mumbai Flagship (HM-916-MH-4421)',
      branchId: 'mumbai',
      pass: 'demo123',
      desc: 'Sales, Stock, Barcodes & Masters',
    },
    {
      code: 'ACCT-301',
      name: 'Sunil Agrawal',
      role: 'Accountant',
      branch: 'Mumbai Flagship (HM-916-MH-4421)',
      branchId: 'mumbai',
      pass: 'demo123',
      desc: 'Accounts, Ledgers & Debtors',
    },
    {
      code: 'KARA-401',
      name: 'Govind Soni',
      role: 'Karagir',
      branch: 'Central Workshop Unit',
      branchId: 'mumbai',
      pass: 'demo123',
      desc: 'Workshop Job Cards & Melting',
    },
  ];

export const LoginView: React.FC<LoginViewProps> = ({
  onLoginSuccess,
  vendors = INITIAL_VENDORS,
  karagirs = INITIAL_KARAGIRS,
  staffUsers = INITIAL_STAFF_USERS,
  activeTenant = DEFAULT_TENANT,
  allTenants = [DEFAULT_TENANT],
  lockedByDomain = false,
  branches,
  onSwitchTenant,
  onTenantProvisioned,
  onSyncToCloud,
}) => {
  const { currentTheme, isDark, setTheme } = useTheme();
  const portalQuery = parsePortalQueryParams();
  const activeBranchesList = React.useMemo<BranchInfo[]>(
    () => (branches && branches.length > 0 ? branches : activeTenant.is_demo ? INITIAL_BRANCHES : []),
    [branches, activeTenant.is_demo]
  );

  const [loginTab, setLoginTab] = useState<'staff' | 'partner'>(
    portalQuery.portal ? 'partner' : 'staff'
  );
  const [partnerMobile, setPartnerMobile] = useState(portalQuery.mobile || '');
  const [partnerOtpSent, setPartnerOtpSent] = useState<string | null>(null);
  const [partnerOtpInput, setPartnerOtpInput] = useState('');
  const [showOnboardingModal, setShowOnboardingModal] = useState(false);

  const [employeeCode, setEmployeeCode] = useState('OWNER-01');
  const [branch, setBranch] = useState(activeBranchesList[0]?.name || BRANCHES_LIST[0].label);
  const [branchId, setBranchId] = useState<BranchId>('all');
  const [password, setPassword] = useState(activeTenant.is_demo ? 'admin123' : '');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberTerminal, setRememberTerminal] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showThemePicker, setShowThemePicker] = useState(false);
  const [displayGraphicMode, setDisplayGraphicMode] = useState<'photo' | 'bullion'>('photo');

  // Reset selected branch/form cleanly whenever activeTenant or its branches change
  useEffect(() => {
    const first = activeBranchesList[0];
    setBranch(first ? `${first.name} (${first.license || first.code})` : '');
    setBranchId(activeTenant.is_demo ? 'all' : (first?.id || 'all'));
    setPassword(activeTenant.is_demo ? 'admin123' : '');
    setPartnerOtpSent(null);
    setPartnerOtpInput('');
    setErrorMsg('');
  }, [activeTenant.id, activeBranchesList.length]);

  // Live bullion rates state
  const [rates, setRates] = useState<BullionRateData>(() => bullionRatesService.getRates());

  useEffect(() => {
    const unsub = bullionRatesService.subscribe((newRates) => {
      setRates(newRates);
    });
    return () => unsub();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const codeClean = employeeCode.trim().toUpperCase();
    if (!codeClean) {
      setErrorMsg('Enter Employee Code');
      return;
    }
    if (!password.trim()) {
      setErrorMsg('Enter Password');
      return;
    }

    if (activeTenant.plan_status === 'Suspended' || activeTenant.status === 'Inactive') {
      setErrorMsg(`Organization "${activeTenant.company_name}" access is suspended.`);
      return;
    }

    const staffMatch = staffUsers.find((u) => u.code.toUpperCase() === codeClean);
    const demoMatch = activeTenant.is_demo
      ? DEMO_USERS.find((u) => u.code.toUpperCase() === codeClean)
      : undefined;

    if (!staffMatch && !demoMatch) {
      setErrorMsg(`Invalid Employee Code for ${activeTenant.company_name}. Authorized tenant credentials required.`);
      return;
    }
    if (staffMatch && (String(staffMatch.status) === 'Suspended' || String(staffMatch.status) === 'Inactive')) {
      setErrorMsg('Account Suspended / Inactive. Contact Showroom Super Admin to activate access.');
      return;
    }

    const expectedPass = staffMatch?.password || demoMatch?.pass || (codeClean === 'OWNER-01' ? 'admin123' : 'demo123');
    if (password.trim() !== expectedPass) {
      setErrorMsg('Incorrect Password for this Employee Code.');
      return;
    }

    const resolvedBranchCheck = activeBranchesList.find(
      (b) => String(b.id) === String(staffMatch?.branchId ?? branchId)
    );
    if (resolvedBranchCheck && resolvedBranchCheck.status === 'Inactive') {
      setErrorMsg(`Assigned branch "${resolvedBranchCheck.name}" is currently marked Inactive.`);
      return;
    }

    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      const userName = staffMatch ? staffMatch.name : (demoMatch?.name || 'Staff Member');
      const userRole: UserRole = staffMatch ? staffMatch.role : (demoMatch?.role || 'Cashier');
      const userRoles: UserRole[] =
        staffMatch?.roles && staffMatch.roles.length > 0 ? staffMatch.roles : [userRole];
      const assignedBranchId = staffMatch?.branchId ?? demoMatch?.branchId ?? branchId;
      const isBranchRestricted = userRole === 'Cashier' || userRole === 'Karagir' || userRole === 'Vendor';
      const fallbackBrId = activeBranchesList[0]?.id || 'mumbai';
      const bId: BranchId = isBranchRestricted
        ? (assignedBranchId !== 'all' ? assignedBranchId : fallbackBrId)
        : (userRole === 'Owner' || userRole === 'Super Admin'
            ? branchId
            : (demoMatch ? demoMatch.branchId : assignedBranchId));

      const matchedBranch = activeBranchesList.find((b) => b.id === bId);
      onLoginSuccess({
        code: codeClean,
        name: userName,
        role: userRole,
        roles: userRoles,
        module_permissions: staffMatch?.module_permissions,
        isOwner: staffMatch?.isOwner || codeClean === 'OWNER-01',
        status: staffMatch?.status || 'Active',
        branch: matchedBranch ? `${matchedBranch.name} (${matchedBranch.license || matchedBranch.code})` : branch,
        branchId: bId,
        tenantId: activeTenant.id,
        companyName: activeTenant.company_name,
      });
    }, 350);
  };

  const handleQuickDemo = (user: typeof DEMO_USERS[0]) => {
    setEmployeeCode(user.code);
    setBranch(user.branch);
    setBranchId(user.branchId);
    setPassword(user.pass);
    setErrorMsg('');
  };

  // Scope partners strictly inside the resolved tenant (never bleed Akshay vendors into live tenants!)
  const effectiveVendors = React.useMemo(() => {
    if (!activeTenant.is_demo) return vendors;
    const map = new Map(INITIAL_VENDORS.map((v) => [v.id, v]));
    vendors.forEach((v) => map.set(v.id, v));
    return Array.from(map.values());
  }, [vendors, activeTenant.is_demo]);

  const effectiveKaragirs = React.useMemo(() => {
    if (!activeTenant.is_demo) return karagirs;
    const map = new Map(INITIAL_KARAGIRS.map((k) => [k.id, k]));
    karagirs.forEach((k) => map.set(k.id, k));
    return Array.from(map.values());
  }, [karagirs, activeTenant.is_demo]);

  const partnerMatch = findPartnerByMobile(partnerMobile, effectiveVendors, effectiveKaragirs);
  const resolvedPartner =
    portalQuery.portal === 'karagir' && partnerMatch.karagir
      ? { type: 'karagir' as const, karagir: partnerMatch.karagir }
      : portalQuery.portal === 'vendor' && partnerMatch.vendor
        ? { type: 'vendor' as const, vendor: partnerMatch.vendor }
        : partnerMatch.vendor
          ? { type: 'vendor' as const, vendor: partnerMatch.vendor }
          : partnerMatch.karagir
            ? { type: 'karagir' as const, karagir: partnerMatch.karagir }
            : null;

  const vendorBranchRegistration = React.useMemo(
    () =>
      resolvedPartner?.type === 'vendor'
        ? getVendorRegisteredBranches(resolvedPartner.vendor, activeBranchesList)
        : null,
    [resolvedPartner, activeBranchesList]
  );

  const triggerPartnerOtp = () => {
    const code = resolvedPartner?.type === 'vendor' && resolvedPartner.vendor.portal_pin
      ? resolvedPartner.vendor.portal_pin
      : String(1000 + (normalizeMobile10(partnerMobile).split('').reduce((a, c) => a * 31 + Number(c), 7) % 8999));
    setPartnerOtpSent(code);
    setErrorMsg('');
  };

  const handlePartnerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const digits = normalizeMobile10(partnerMobile);
    if (digits.length < 10) {
      setErrorMsg('Enter valid 10-digit registered mobile number.');
      return;
    }
    const freshMatch = findPartnerByMobile(partnerMobile, effectiveVendors, effectiveKaragirs);
    const chosen =
      resolvedPartner ||
      (freshMatch.vendor
        ? { type: 'vendor' as const, vendor: freshMatch.vendor }
        : freshMatch.karagir
          ? { type: 'karagir' as const, karagir: freshMatch.karagir }
          : null);
    if (!chosen) {
      setErrorMsg(`Mobile number not registered in ${activeTenant.company_name} Vendor / Karagir Master.`);
      return;
    }
    if (chosen.type === 'vendor' && (chosen.vendor.portal_access_enabled === false || (chosen.vendor as any).status === 'Inactive')) {
      setErrorMsg('Portal access is disabled or inactive for this vendor.');
      return;
    }
    if (chosen.type === 'karagir' && (chosen.karagir.status === 'Inactive' || (chosen.karagir as any).portal_access_enabled === false)) {
      setErrorMsg('Portal access is disabled or inactive for this Karagir.');
      return;
    }

    // Require 4-digit OTP / PIN verification before unlocking commercial portal data
    if (!partnerOtpSent) {
      triggerPartnerOtp();
      return;
    }
    const expectedOtp =
      chosen.type === 'vendor' && chosen.vendor.portal_pin
        ? chosen.vendor.portal_pin
        : partnerOtpSent;
    if (partnerOtpInput.trim() !== expectedOtp) {
      setErrorMsg('Enter the valid 4-digit verification OTP / PIN shown above to open portal.');
      return;
    }

    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      if (chosen.type === 'vendor') {
        const v = chosen.vendor;
        const regInfo = getVendorRegisteredBranches(v, activeBranchesList);
        onLoginSuccess({
          code: v.vendor_code,
          name: v.vendor_name,
          role: 'Vendor',
          branch: regInfo.summaryLabel,
          branchId: regInfo.isAllBranches ? 'all' : (regInfo.allowedBranches[0]?.id || 'all'),
          tenantId: activeTenant.id,
          companyName: activeTenant.company_name,
          allowedBranchIds: regInfo.allowedBranches.map((b) => b.id),
          phone: v.phone,
          partnerId: v.id,
          partnerType: 'vendor',
        });
      } else {
        const k = chosen.karagir;
        onLoginSuccess({
          code: k.karagir_code,
          name: k.karagir_name,
          role: 'Karagir',
          branch: k.workshop_name || 'Karagir Workshop',
          branchId: 'all',
          tenantId: activeTenant.id,
          companyName: activeTenant.company_name,
          phone: k.phone,
          partnerId: k.id,
          partnerType: 'karagir',
        });
      }
    }, 250);
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-[#800f40] via-[#5c0b2f] to-[#1f030e] text-white flex flex-col justify-between relative overflow-hidden font-sans select-none">
      {/* Background ambient lighting and luxury watermark */}
      <div className="absolute top-0 right-0 w-[550px] h-[550px] bg-gradient-to-b from-amber-400/15 via-rose-500/10 to-transparent rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-gradient-to-t from-black/50 via-transparent to-transparent pointer-events-none" />
      <div
        className="absolute inset-0 opacity-[0.04] pointer-events-none"
        style={{
          backgroundImage: `radial-gradient(circle at 25px 25px, #ffffff 2%, transparent 0%), radial-gradient(circle at 75px 75px, #ffd700 2%, transparent 0%)`,
          backgroundSize: '100px 100px',
        }}
      />

      {/* ------------------------------------------------------------- */}
      {/* 1. TOP HEADER BAR ON BANNER                                    */}
      {/* ------------------------------------------------------------- */}
      <header className="relative z-20 w-full px-5 py-3 border-b border-white/10 flex items-center justify-between">
        {/* Brand Name */}
        <div className="flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#97144d] to-[#40061e] border border-amber-400/50 flex items-center justify-center shadow-md">
            <Gem className="w-4 h-4 text-amber-300" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-base sm:text-lg font-black tracking-wide text-white uppercase">
                {activeTenant.company_name}
              </span>
              <span className="text-[10px] px-1.5 py-0.2 rounded font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-400/30">
                SWARNA ERP v3.0
              </span>
            </div>
          </div>
        </div>

        {/* Live Rates & Theme Picker Button */}
        <div className="flex items-center space-x-3">
          {/* Live Rates Capsule */}
          <div className="hidden md:flex items-center space-x-3 px-3 py-1 rounded-full bg-black/25 border border-white/15 text-xs font-mono">
            <span className="flex items-center space-x-1.5 text-emerald-400 font-bold">
              <CircleDot className="w-2.5 h-2.5 animate-pulse" />
              <span>LIVE</span>
            </span>
            <span>24K: ₹{rates.gold24k.toLocaleString('en-IN')}/g</span>
            <span className="opacity-40">•</span>
            <span>22K: ₹{rates.gold22k.toLocaleString('en-IN')}/g</span>
            <span className="opacity-40">•</span>
            <span>Silver: ₹{rates.silver999.toLocaleString('en-IN')}/g</span>
          </div>

          {/* Theme Dropdown Toggle */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowThemePicker(!showThemePicker)}
              className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold flex items-center space-x-1.5 cursor-pointer backdrop-blur-sm transition"
              title="Theme"
            >
              <Palette className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline">{isDark ? 'Dark Theme' : 'White Theme'}</span>
              <div
                className="w-2.5 h-2.5 rounded-full border border-white/50"
                style={{ backgroundColor: isDark ? '#0D1013' : '#FFFFFF' }}
              />
              <ChevronDown className="w-3 h-3 text-slate-300" />
            </button>

            {showThemePicker && (
              <div className="absolute right-0 mt-2 w-52 rounded-xl p-2 border border-white/20 bg-[#15020c]/95 text-white shadow-2xl backdrop-blur-2xl z-50 animate-in fade-in zoom-in-95 duration-100">
                <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-white/10">
                  <span className="text-[11px] font-bold text-amber-300 uppercase tracking-wider">
                    ERP Theme
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowThemePicker(false)}
                    className="text-xs text-slate-400 hover:text-white cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
                <div className="space-y-1">
                  {[THEMES['apple-glass'], THEMES['modern-dark']].map((theme) => {
                    const isSelectedTheme = isDark ? theme.id === 'modern-dark' : theme.id === 'apple-glass';
                    const displayLabel = theme.id === 'modern-dark' ? 'Dark Theme' : 'White Theme';
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => {
                          setTheme(theme.id as ThemeId);
                          setShowThemePicker(false);
                        }}
                        className={`w-full p-2 rounded-lg text-left flex items-center justify-between text-xs cursor-pointer transition ${isSelectedTheme
                          ? 'bg-white/20 text-white font-bold'
                          : 'hover:bg-white/10 text-slate-300'
                          }`}
                      >
                        <div className="flex items-center space-x-2">
                          <div
                            className="w-3.5 h-3.5 rounded-full border border-white/50 shadow-xs"
                            style={{ backgroundColor: theme.id === 'modern-dark' ? '#0D1013' : '#FFFFFF' }}
                          />
                          <span>{displayLabel}</span>
                        </div>
                        {isSelectedTheme && <Check className="w-3.5 h-3.5 text-amber-400" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ------------------------------------------------------------- */}
      {/* 2. MAIN BANNER CONTENT: SHOWCASE ON LEFT, LOGIN BOX ON RIGHT   */}
      {/* ------------------------------------------------------------- */}
      <main className="relative z-10 flex-1 max-w-7xl mx-auto w-full p-4 sm:p-6 lg:p-8 flex flex-col lg:flex-row items-center justify-between gap-6 lg:gap-10 my-auto">
        {/* LEFT SIDE: LUXURY JEWELLERY DISPLAY */}
        <div className="flex-1 w-full flex flex-col items-center lg:items-start text-center lg:text-left">
          {/* View Toggle (Photo vs 3D Vector) */}
          <div className="mb-3 flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setDisplayGraphicMode('photo')}
              className={`px-3 py-1 rounded-full text-[11px] font-bold flex items-center space-x-1.5 transition cursor-pointer border ${displayGraphicMode === 'photo'
                ? 'bg-amber-400/20 text-amber-300 border-amber-400/50 shadow-xs'
                : 'bg-black/20 text-slate-300 border-white/10 hover:bg-white/10'
                }`}
            >
              <ImageIcon className="w-3 h-3" />
              <span>Jewellery Collection</span>
            </button>

            <button
              type="button"
              onClick={() => setDisplayGraphicMode('bullion')}
              className={`px-3 py-1 rounded-full text-[11px] font-bold flex items-center space-x-1.5 transition cursor-pointer border ${displayGraphicMode === 'bullion'
                ? 'bg-amber-400/20 text-amber-300 border-amber-400/50 shadow-xs'
                : 'bg-black/20 text-slate-300 border-white/10 hover:bg-white/10'
                }`}
            >
              <Layers className="w-3 h-3" />
              <span>Bullion Ingot & Diamond</span>
            </button>
          </div>

          {/* Central Artwork Container */}
          <div className="w-full max-w-[540px] h-[240px] sm:h-[300px] rounded-2xl overflow-hidden border border-white/15 bg-black/30 backdrop-blur-md shadow-2xl relative flex items-center justify-center p-2 group">
            {displayGraphicMode === 'photo' ? (
              /* High-Resolution Luxury Jewellery Photo on Burgundy Velvet */
              <div className="relative w-full h-full rounded-xl overflow-hidden">
                <img
                  src="/luxury_jewellery_hero.jpg"
                  alt="Royal Gold & Diamond Bridal Jewellery"
                  className="w-full h-full object-cover object-center filter brightness-[1.02] contrast-[1.05] transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />
                <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-semibold text-rose-100">
                  <span className="bg-black/50 backdrop-blur-md px-2.5 py-0.5 rounded-full border border-white/15">
                    ✦ 22K Royal Kundan & Diamond Set
                  </span>
                  <span className="font-mono text-amber-300 bg-black/50 backdrop-blur-md px-2 py-0.5 rounded-full border border-white/15">
                    HUID Certified
                  </span>
                </div>
              </div>
            ) : (
              /* Vector 3D Gold Bar & Diamond */
              <svg
                viewBox="0 0 600 320"
                className="w-full h-full drop-shadow-[0_15px_30px_rgba(0,0,0,0.6)]"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <defs>
                  <linearGradient id="gBarBody" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FFF2A3" />
                    <stop offset="35%" stopColor="#F5C443" />
                    <stop offset="70%" stopColor="#DF9B18" />
                    <stop offset="100%" stopColor="#B37508" />
                  </linearGradient>
                  <linearGradient id="gBarTop" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#FFEAA7" />
                    <stop offset="50%" stopColor="#FFF7C2" />
                    <stop offset="100%" stopColor="#E29F1A" />
                  </linearGradient>
                  <linearGradient id="gBarSide" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#C47D08" />
                    <stop offset="100%" stopColor="#6C4100" />
                  </linearGradient>
                </defs>

                <ellipse cx="300" cy="270" rx="200" ry="24" fill="#000000" fillOpacity="0.4" />

                {/* 3D Gold Bar */}
                <g transform="translate(60, 45)">
                  <polygon points="60,60 260,60 290,140 30,140" fill="url(#gBarTop)" stroke="#FFDF73" strokeWidth="1.5" />
                  <polygon points="30,140 290,140 280,185 20,185" fill="url(#gBarBody)" stroke="#C47D08" strokeWidth="1.5" />
                  <polygon points="260,60 290,140 280,185 250,95" fill="url(#gBarSide)" stroke="#6C4100" strokeWidth="1.5" />
                  <line x1="30" y1="141" x2="290" y2="141" stroke="#FFFFFF" strokeWidth="2" strokeOpacity="0.7" />
                  <g transform="translate(160, 102) rotate(-2)" textAnchor="middle">
                    <text x="0" y="-8" fontSize="8" fontWeight="bold" fill="#754100" letterSpacing="2">
                      {activeTenant.company_name.toUpperCase()}
                    </text>
                    <text x="0" y="6" fontSize="13" fontWeight="900" fill="#5E3300" letterSpacing="3">
                      999.9 FINE GOLD
                    </text>
                    <text x="0" y="19" fontSize="9" fontWeight="bold" fill="#754100" letterSpacing="2">
                      NET 1000g • HM-916
                    </text>
                  </g>
                </g>

                {/* Diamond */}
                <g transform="translate(370, 40)">
                  <polygon points="70,40 120,40 145,70 45,70" fill="#E0F7FA" stroke="#FFFFFF" strokeWidth="1.2" />
                  <polygon points="70,40 45,70 20,70" fill="#B2EBF2" stroke="#FFFFFF" strokeWidth="1" />
                  <polygon points="120,40 145,70 170,70" fill="#80DEEA" stroke="#FFFFFF" strokeWidth="1" />
                  <polygon points="20,70 95,160 45,70" fill="#00838F" stroke="#FFFFFF" strokeWidth="1" />
                  <polygon points="45,70 95,160 145,70" fill="#4DD0E1" stroke="#FFFFFF" strokeWidth="1.2" />
                  <polygon points="145,70 95,160 170,70" fill="#006064" stroke="#FFFFFF" strokeWidth="1" />
                </g>
              </svg>
            )}
          </div>

          {/* Rate Ticker Cards */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3 w-full max-w-[540px] mt-3">
            <div className="bg-black/30 backdrop-blur-md border border-white/15 rounded-xl p-2 text-center">
              <span className="text-[10px] font-bold text-amber-300 block uppercase">Gold 24K</span>
              <div className="text-xs sm:text-sm font-black text-white font-mono mt-0.5">
                ₹{rates.gold24k.toLocaleString('en-IN')}<span className="text-[9px] font-normal">/g</span>
              </div>
            </div>
            <div className="bg-black/30 backdrop-blur-md border border-white/15 rounded-xl p-2 text-center">
              <span className="text-[10px] font-bold text-rose-200 block uppercase">Gold 22K (916)</span>
              <div className="text-xs sm:text-sm font-black text-white font-mono mt-0.5">
                ₹{rates.gold22k.toLocaleString('en-IN')}<span className="text-[9px] font-normal">/g</span>
              </div>
            </div>
            <div className="bg-black/30 backdrop-blur-md border border-white/15 rounded-xl p-2 text-center">
              <span className="text-[10px] font-bold text-sky-300 block uppercase">Silver (999)</span>
              <div className="text-xs sm:text-sm font-black text-white font-mono mt-0.5">
                ₹{rates.silver999.toLocaleString('en-IN')}<span className="text-[9px] font-normal">/g</span>
              </div>
            </div>
          </div>
        </div>

        {/* ----------------------------------------------------------- */}
        {/* RIGHT SIDE: LOGIN MENU IN FROSTED BURGUNDY BOX ON BANNER    */}
        {/* ----------------------------------------------------------- */}
        <div className="w-full lg:w-[410px] shrink-0">
          <div
            className="w-full rounded-2xl p-6 border border-white/20 bg-[#420621]/80 backdrop-blur-xl shadow-[0_24px_60px_rgba(0,0,0,0.55)] ring-1 ring-white/15 relative"
          >
            {/* Box Header - Required Text Only */}
            <div className="flex items-center space-x-3 pb-3 mb-3 border-b border-white/15">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#97144d] to-[#590b2d] border border-amber-400/50 flex items-center justify-center shrink-0 shadow-md">
                <Gem className="w-4.5 h-4.5 text-amber-300" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-base font-black tracking-wide text-white leading-tight">
                  SWARNA ERP LOGIN
                </h2>
                <span className="text-[11px] text-amber-300 font-semibold tracking-wide truncate block">
                  {activeTenant.company_name} • {activeTenant.custom_domain || `erp.ogaworld.in/${activeTenant.slug}`}
                </span>
              </div>
            </div>

            {/* Active Tenant / Buyer Store Switcher */}
            <div className="mb-3 p-2 rounded-xl bg-black/30 border border-white/15 flex items-center justify-between gap-2 text-[11px]">
              {lockedByDomain ? (
                <div className="flex items-center justify-between w-full gap-2">
                  <span className="text-emerald-300 font-bold flex items-center gap-1 min-w-0 truncate">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Isolated Tenant: {activeTenant.shop_code}</span>
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-mono text-[10px] text-white/75">{activeBranchesList.length} branches</span>
                    {activeTenant.id === DEFAULT_TENANT_ID && onTenantProvisioned && (
                      <button
                        type="button"
                        onClick={() => setShowOnboardingModal(true)}
                        className="px-2 py-0.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-200 font-bold text-[10.5px] cursor-pointer"
                      >
                        + New Buyer
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <select
                    aria-label="Select Jewellery Buyer Tenant"
                    value={activeTenant.id}
                    onChange={(e) => onSwitchTenant?.(e.target.value)}
                    className="bg-[#2b0416] text-white border border-white/20 rounded-lg px-2 py-1 text-[11px] font-bold flex-1 min-w-0 cursor-pointer"
                  >
                    {allTenants.map((t) => (
                      <option key={t.id} value={t.id} className="bg-[#2b0416] text-white">
                        {t.shop_code} — {t.company_name}
                      </option>
                    ))}
                  </select>
                  {activeTenant.id === DEFAULT_TENANT_ID && onTenantProvisioned && (
                    <button
                      type="button"
                      onClick={() => setShowOnboardingModal(true)}
                      className="px-2 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-200 font-bold text-[10.5px] shrink-0 cursor-pointer"
                    >
                      + New Buyer
                    </button>
                  )}
                </>
              )}
            </div>

            {/* Staff vs Vendor/Karagir Mobile Portal Toggle */}
            <div className="grid grid-cols-2 gap-1.5 p-1 mb-3.5 rounded-xl bg-black/35 border border-white/10 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setLoginTab('staff');
                  setErrorMsg('');
                }}
                className={`py-1.5 rounded-lg transition cursor-pointer flex items-center justify-center space-x-1.5 ${loginTab === 'staff'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-white/80 hover:text-white'
                  }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>Staff Login</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginTab('partner');
                  setErrorMsg('');
                }}
                className={`py-1.5 rounded-lg transition cursor-pointer flex items-center justify-center space-x-1.5 ${loginTab === 'partner'
                  ? 'bg-emerald-500 text-slate-950 shadow'
                  : 'text-white/80 hover:text-white'
                  }`}
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Vendor / Karagir</span>
              </button>
            </div>

            {/* Error Message Alert */}
            {errorMsg && (
              <div className="p-2.5 mb-3 rounded-xl text-xs font-semibold flex items-center space-x-2 bg-rose-950/85 border border-rose-500/50 text-rose-200">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Partner Mobile Login Mode */}
            {loginTab === 'partner' ? (
              <>
                <form onSubmit={handlePartnerSubmit} className="space-y-3.5 text-sm">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-rose-100/90 mb-1.5">
                      Registered Mobile Number (Vendor / Karagir)
                    </label>
                    <div className="relative group">
                      <Phone className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-emerald-400 pointer-events-none" />
                      <input
                        type="text"
                        value={partnerMobile}
                        onChange={(e) => {
                          setPartnerMobile(e.target.value);
                          setPartnerOtpSent(null);
                          setPartnerOtpInput('');
                          setErrorMsg('');
                        }}
                        placeholder="e.g. 9820011223 or 9892044556"
                        className="w-full pl-11 pr-4 py-3 rounded-xl text-[15px] font-bold font-mono tracking-wide bg-black/35 border border-white/25 hover:border-white/40 text-white placeholder-white/40 shadow-inner focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/30 focus:bg-black/55 focus:outline-none transition-all duration-200"
                      />
                    </div>
                  </div>

                  {resolvedPartner ? (
                    <div className="p-2.5 rounded-xl bg-emerald-950/65 border border-emerald-400/40 text-xs space-y-2 text-emerald-100">
                      <div className="flex items-start space-x-2">
                        <UserCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <div className="font-bold truncate">
                            {resolvedPartner.type === 'vendor'
                              ? resolvedPartner.vendor.vendor_name
                              : resolvedPartner.karagir.karagir_name}
                          </div>
                          <div className="text-[10.5px] opacity-85 font-mono">
                            {resolvedPartner.type === 'vendor'
                              ? `Vendor (${resolvedPartner.vendor.vendor_code}) • ${activeTenant.company_name}`
                              : `Karagir (${resolvedPartner.karagir.karagir_code}) • ${resolvedPartner.karagir.specialty}`}
                          </div>
                        </div>
                      </div>

                      {resolvedPartner.type === 'vendor' && vendorBranchRegistration && (
                        <div className="pt-1.5 border-t border-emerald-400/25 space-y-1">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                            Registered Branches in {activeTenant.company_name}:
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {vendorBranchRegistration.allowedBranches.map((br) => (
                              <span
                                key={String(br.id)}
                                className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-black/35 border border-emerald-300/35 text-emerald-200"
                              >
                                {br.code} • {br.shortName || br.name}
                                {resolvedPartner.vendor.onboarded_branch_id === br.id ? ' (Onboarded)' : ''}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-2 rounded-xl bg-black/25 border border-white/10 text-[11px] text-rose-100/75">
                      Enter the 10-digit mobile number registered in {activeTenant.company_name} Vendor or Karagir Master.
                    </div>
                  )}

                  {resolvedPartner && partnerOtpSent && (
                    <div className="p-2.5 rounded-xl bg-black/35 border border-amber-400/35 space-y-1.5">
                      <div className="flex items-center justify-between text-[10.5px]">
                        <span className="font-bold text-amber-300">Enter 4-Digit Verification OTP / PIN</span>
                        {!(resolvedPartner.type === 'vendor' && resolvedPartner.vendor.portal_pin) && (
                          <button
                            type="button"
                            onClick={() => setPartnerOtpInput(partnerOtpSent)}
                            className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 hover:bg-amber-400/30 cursor-pointer"
                            title="Click to autofill simulated OTP"
                          >
                            OTP: {partnerOtpSent}
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        maxLength={6}
                        value={partnerOtpInput}
                        onChange={(e) => setPartnerOtpInput(e.target.value)}
                        placeholder="Enter 4-digit OTP / PIN"
                        className="w-full px-3 py-2 rounded-lg bg-black/45 border border-white/25 text-white font-mono font-bold text-sm tracking-widest focus:border-emerald-400 outline-none"
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-3 px-4 rounded-xl text-sm font-bold uppercase tracking-wider text-slate-950 shadow-lg cursor-pointer transition-all flex items-center justify-center space-x-2 bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-500 hover:from-emerald-300 hover:to-teal-400"
                  >
                    {isLoading ? (
                      <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <span>{partnerOtpSent ? 'Verify OTP & Open Portal' : 'Send OTP / Login with Mobile'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                {/* Registered Vendor & Karagir Quick-Fill Directory (Demo / Dev only) */}
                {activeTenant.is_demo && (
                <div className="mt-4 pt-3 border-t border-white/15">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-rose-200/90 mb-2">
                    Registered Partner Mobiles (Click to Fill)
                  </span>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px] max-h-32 overflow-y-auto pr-0.5">
                    {effectiveVendors.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          setPartnerMobile(normalizeMobile10(v.phone));
                          setPartnerOtpSent(null);
                          setPartnerOtpInput('');
                          setErrorMsg('');
                        }}
                        className="px-2 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-left cursor-pointer transition"
                      >
                        <div className="font-bold text-amber-300 truncate flex items-center gap-1">
                          <Building2 className="w-3 h-3 shrink-0" />
                          <span>{v.vendor_name.split(' ')[0]}</span>
                        </div>
                        <div className="font-mono text-[10px] text-white/80">{normalizeMobile10(v.phone)}</div>
                      </button>
                    ))}
                    {effectiveKaragirs.map((k) => (
                      <button
                        key={k.id}
                        type="button"
                        onClick={() => {
                          setPartnerMobile(normalizeMobile10(k.phone));
                          setPartnerOtpSent(null);
                          setPartnerOtpInput('');
                          setErrorMsg('');
                        }}
                        className="px-2 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-left cursor-pointer transition"
                      >
                        <div className="font-bold text-emerald-300 truncate flex items-center gap-1">
                          <Hammer className="w-3 h-3 shrink-0" />
                          <span>{k.karagir_name.split(' ')[0]}</span>
                        </div>
                        <div className="font-mono text-[10px] text-white/80">{normalizeMobile10(k.phone)}</div>
                      </button>
                    ))}
                  </div>
                </div>
                )}
              </>
            ) : (
              <>
                {/* Required Form Inputs Only */}
                <form onSubmit={handleSubmit} className="space-y-4 text-sm">
                  {/* 1. Employee Code */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-rose-100/90 mb-1.5">
                      Employee Code
                    </label>
                    <div className="relative group">
                      <User className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-amber-300/90 group-focus-within:text-amber-300 pointer-events-none transition-colors" />
                      <input
                        type="text"
                        value={employeeCode}
                        onChange={(e) => setEmployeeCode(e.target.value)}
                        placeholder="e.g. OWNER-01"
                        className="w-full pl-11 pr-4 py-3 rounded-xl text-[15px] font-bold font-mono tracking-wide bg-black/35 border border-white/25 hover:border-white/40 text-white placeholder-white/40 shadow-inner focus:border-amber-400 focus:ring-2 focus:ring-amber-400/30 focus:bg-black/55 focus:outline-none transition-all duration-200"
                      />
                    </div>
                  </div>

                  {/* 2. Branch */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-rose-100/90 mb-1.5">
                      Branch
                    </label>
                    <div className="relative group">
                      <Building2 className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-amber-300/90 group-focus-within:text-amber-300 pointer-events-none transition-colors" />
                      <select
                        value={branchId}
                        onChange={(e) => {
                          const nextId = e.target.value as BranchId;
                          const selected = activeBranchesList.find((b) => String(b.id) === String(nextId));
                          setBranchId(nextId);
                          setBranch(selected ? `${selected.name} (${selected.license || selected.code})` : 'All Branches');
                        }}
                        className="w-full pl-11 pr-10 py-3 rounded-xl text-[15px] font-medium bg-black/35 border border-white/25 hover:border-white/40 text-white shadow-inner focus:border-amber-400 focus:ring-2 focus:ring-amber-400/30 focus:bg-[#300517] focus:outline-none appearance-none cursor-pointer transition-all duration-200"
                      >
                        <option value="all" className="bg-[#2b0416] text-white">
                          All Branches (Consolidated)
                        </option>
                        {activeBranchesList.map((b) => (
                          <option key={String(b.id)} value={String(b.id)} className="bg-[#2b0416] text-white">
                            {b.shortName || b.name} ({b.code})
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-white/60 group-hover:text-white/90 transition-colors" />
                    </div>
                  </div>

                  {/* 3. Password */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-rose-100/90 mb-1.5">
                      Password
                    </label>
                    <div className="relative group">
                      <Lock className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-amber-300/90 group-focus-within:text-amber-300 pointer-events-none transition-colors" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter password"
                        className="w-full pl-11 pr-11 py-3 rounded-xl text-[15px] font-medium bg-black/35 border border-white/25 hover:border-white/40 text-white placeholder-white/40 shadow-inner focus:border-amber-400 focus:ring-2 focus:ring-amber-400/30 focus:bg-black/55 focus:outline-none transition-all duration-200"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 cursor-pointer transition"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Remember Terminal Checkbox */}
                  <div className="flex items-center justify-between pt-0.5 text-xs">
                    <label className="flex items-center space-x-2 cursor-pointer text-white/85 hover:text-white select-none transition">
                      <input
                        type="checkbox"
                        checked={rememberTerminal}
                        onChange={(e) => setRememberTerminal(e.target.checked)}
                        className="w-3.5 h-3.5 rounded accent-amber-500 border-white/30 bg-black/30 cursor-pointer"
                      />
                      <span>Remember terminal</span>
                    </label>
                    {activeTenant.is_demo && (
                      <span className="text-amber-300 font-semibold font-mono text-[11px]">Default: admin123</span>
                    )}
                  </div>

                  {/* Login Button */}
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-3 px-4 mt-1.5 rounded-xl text-sm font-bold uppercase tracking-wider text-white shadow-lg shadow-amber-950/50 cursor-pointer transition-all flex items-center justify-center space-x-2 bg-gradient-to-r from-amber-500 via-amber-600 to-amber-700 hover:from-amber-400 hover:via-amber-500 hover:to-amber-600 border border-amber-300/40 active:scale-[0.99]"
                  >
                    {isLoading ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <span>Login</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                {/* Quick Demo Switcher - Shown ONLY for Demo Tenant */}
                {activeTenant.is_demo && (
                  <div className="mt-4 pt-3 border-t border-white/15">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-rose-200/90 mb-2">
                      Quick Roles
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {DEMO_USERS.slice(0, 4).map((user) => {
                        const isSelected = employeeCode === user.code;
                        return (
                          <button
                            key={user.code}
                            type="button"
                            onClick={() => handleQuickDemo(user)}
                            className={`px-2.5 py-2 rounded-xl text-left transition-all cursor-pointer border flex items-center justify-between text-xs ${isSelected
                              ? 'bg-amber-400/20 border-amber-400 text-white font-bold shadow-sm shadow-amber-500/20'
                              : 'bg-white/10 hover:bg-white/15 border-white/15 text-white/90'
                              }`}
                          >
                            <span className="truncate">{user.name.split(' ')[0]}</span>
                            <span className="text-[10px] font-mono text-amber-300 ml-1">{user.role}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Minimal Trust Badge */}
            <div className="pt-2.5 mt-3 border-t border-white/10 flex items-center justify-between text-[10px] text-rose-200/80">
              <span className="flex items-center space-x-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>256-Bit SSL Workstation</span>
              </span>
              <span className="font-mono">{activeTenant.huid_license}</span>
            </div>
          </div>
        </div>
      </main>

      {/* ------------------------------------------------------------- */}
      {/* 3. FOOTER ON BANNER                                           */}
      {/* ------------------------------------------------------------- */}
      <footer className="relative z-10 w-full px-5 py-2 border-t border-white/10 flex flex-wrap items-center justify-between text-[10px] text-rose-200/80 font-mono">
        <span>{activeTenant.company_name} • {activeTenant.headquarters}</span>
        <span>•</span>
        <span>Multi-Tenant &amp; Branch Isolated DB</span>
        <span>•</span>
        <span>BIS Hallmark &amp; HUID 100% Compliant</span>
      </footer>

      <TenantOnboardingModal
        isOpen={showOnboardingModal}
        onClose={() => setShowOnboardingModal(false)}
        sellerStaff={staffUsers}
        onTenantProvisioned={(res, opts) => {
          onTenantProvisioned?.(res, opts);
          if (opts?.switchImmediately) {
            setEmployeeCode(res.ownerUser.code);
            setPassword(res.ownerUser.password);
          }
        }}
        onSyncToCloud={onSyncToCloud}
      />
    </div>
  );
};
