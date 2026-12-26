import React, { useEffect, useState } from 'react';
import { Settings, Save, Building, Scale, Percent, Users, Palette, Sun, Moon, Check, Hash, Plus, Copy, ExternalLink, Globe, RefreshCw } from 'lucide-react';
import { bullionRatesService } from '../../services/bullionRatesService';
import { useTheme } from '../../context/ThemeContext';
import { BranchInfo, DocumentSequenceConfig, SequenceDocumentType, TenantConfig } from '../../types/erp';
import {
  defaultPrefixForDoc,
  getCurrentFinancialYearCode,
  isBranchScopedDocType,
  loadTenantSequences,
  updateSequenceConfig,
} from '../../utils/sequenceEngine';
import { buildBuyerLaunchUrls, DEFAULT_TENANT, DEFAULT_TENANT_ID } from '../../utils/tenantEngine';
import { checkVercelDomainRemote, cloudService } from '../../lib/supabase';

interface SettingsViewProps {
  gold24kRate: number;
  gold22kRate: number;
  silverRate: number;
  onUpdateRates: (g24: number, g22: number, sil: number) => void;
  onOpenUserRoleManagement?: () => void;
  activeTenant?: TenantConfig;
  allTenants?: TenantConfig[];
  branches?: BranchInfo[];
  onSaveTenantProfile?: (updated: TenantConfig) => void;
  onOpenTenantOnboarding?: () => void;
  onOpenAddBranch?: () => void;
  onSwitchTenant?: (tenantId: string) => void;
  onSyncTenantToCloud?: (tenant: TenantConfig) => Promise<{ ok: boolean; error?: string }>;
}

const SEQUENCE_DOC_LABELS: { docType: SequenceDocumentType; label: string }[] = [
  { docType: 'SALE_INV', label: 'Sales Tax Invoice' },
  { docType: 'ESTIMATE', label: 'Sales Estimate' },
  { docType: 'ORDER', label: 'Custom Order Booking' },
  { docType: 'PURCHASE', label: 'Purchase Voucher' },
  { docType: 'VENDOR_PO', label: 'Vendor Purchase Order' },
  { docType: 'CUSTOMER', label: 'Customer Master Code' },
  { docType: 'VENDOR', label: 'Vendor Master Code' },
  { docType: 'EMPLOYEE', label: 'Employee / Staff Code' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  gold24kRate,
  gold22kRate,
  silverRate,
  onUpdateRates,
  onOpenUserRoleManagement,
  activeTenant = DEFAULT_TENANT,
  allTenants = [],
  branches = [],
  onSaveTenantProfile,
  onOpenTenantOnboarding,
  onOpenAddBranch,
  onSwitchTenant,
  onSyncTenantToCloud,
}) => {
  const { isDark, themeMode, setThemeMode } = useTheme();
  const isPlatformSellerStore = activeTenant.id === DEFAULT_TENANT_ID;
  const [copiedUrlId, setCopiedUrlId] = useState<string | null>(null);
  const [syncResults, setSyncResults] = useState<Record<string, { ok: boolean; msg: string }>>({});
  const [syncingTenantId, setSyncingTenantId] = useState<string | null>(null);
  const [showroomName, setShowroomName] = useState(activeTenant.company_name);
  const [customDomain, setCustomDomain] = useState(activeTenant.custom_domain || '');
  const [gstin, setGstin] = useState(branches[0]?.gstin || '27AAACS1234F1Z8');
  const [bisLicense, setBisLicense] = useState(activeTenant.huid_license || 'HM-916-MH-4421');
  const [address, setAddress] = useState(activeTenant.headquarters || 'Zaveri Bazaar, Mumbai, Maharashtra');
  const [phone, setPhone] = useState(activeTenant.support_phone || '9820011223');

  const currentFy = getCurrentFinancialYearCode();
  const [seqBranchId, setSeqBranchId] = useState<string>(String(branches[0]?.id || 'mumbai'));
  const [sequences, setSequences] = useState<DocumentSequenceConfig[]>(() =>
    loadTenantSequences(activeTenant.id)
  );
  const [seqStatus, setSeqStatus] = useState<string | null>(null);

  useEffect(() => {
    setShowroomName(activeTenant.company_name);
    setCustomDomain(activeTenant.custom_domain || '');
    setBisLicense(activeTenant.huid_license);
    setAddress(activeTenant.headquarters);
    setPhone(activeTenant.support_phone);
    setSequences(loadTenantSequences(activeTenant.id));
    if (branches[0]?.id) setSeqBranchId(String(branches[0].id));
  }, [activeTenant.id, branches.length]);

  const [rate24k, setRate24k] = useState(gold24kRate);
  const [rate22k, setRate22k] = useState(gold22kRate);
  const [rate20k, setRate20k] = useState(Math.round(gold24kRate * 0.833));
  const [rateSil, setRateSil] = useState(silverRate);

  useEffect(() => {
    setRate24k(gold24kRate);
    setRate22k(gold22kRate);
    setRate20k(Math.round(gold24kRate * 0.833));
    setRateSil(silverRate);
  }, [gold24kRate, gold22kRate, silverRate]);

  const [gstPct, setGstPct] = useState(3.0);
  const [tdsPct, setTdsPct] = useState(0.1);
  const [tcsPct, setTcsPct] = useState(1.0);

  const handleSave = () => {
    bullionRatesService.setCustomRates(rate24k, rateSil);
    onUpdateRates(rate24k, rate22k, rateSil);
    if (onSaveTenantProfile) {
      onSaveTenantProfile({
        ...activeTenant,
        company_name: showroomName.trim() || activeTenant.company_name,
        custom_domain: customDomain.trim() || activeTenant.custom_domain,
        huid_license: bisLicense.trim() || activeTenant.huid_license,
        headquarters: address.trim() || activeTenant.headquarters,
        support_phone: phone.trim() || activeTenant.support_phone,
      });
    }
    setSeqStatus('Tenant profile, tax rules & bullion rates saved cleanly.');
    setTimeout(() => setSeqStatus(null), 3000);
  };

  const handleSaveSeqRow = (docType: SequenceDocumentType, prefix: string, lastNumber: number, paddingDigits: number) => {
    const branchScoped = isBranchScopedDocType(docType);
    const scopeBranchId = branchScoped ? seqBranchId : 'ALL';
    const fy = branchScoped ? currentFy : '*';
    const record: DocumentSequenceConfig = {
      id: `${activeTenant.id}::${scopeBranchId}::${docType}::${fy}`,
      tenant_id: activeTenant.id,
      scope_branch_id: scopeBranchId,
      doc_type: docType,
      fy,
      prefix: prefix || defaultPrefixForDoc(docType, branches.find((b) => String(b.id) === seqBranchId)?.code || 'HO', fy),
      last_number: Math.max(0, lastNumber),
      padding_digits: Math.max(3, Math.min(6, paddingDigits || 4)),
      updated_at: new Date().toISOString(),
    };
    const next = updateSequenceConfig(record, activeTenant.id);
    setSequences(next);
    cloudService.saveSequenceWithResult(record, activeTenant.id);
    setSeqStatus(`Updated & synced ${docType} sequence for ${activeTenant.company_name} (${scopeBranchId}).`);
    setTimeout(() => setSeqStatus(null), 2500);
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      <div className={`border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm transition-all ${
        isDark ? 'bg-[#121a2d] border-white/10 text-slate-100 shadow-xs' : 'bg-white border-slate-300 text-slate-800 shadow-xs'
      }`}>
        <div className="flex items-center space-x-3">
          <div className={`p-2 rounded-lg border ${
            isDark ? 'bg-amber-400/20 text-amber-300 border-amber-400/30' : 'bg-blue-50 text-blue-600 border-slate-300'
          }`}>
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <h1 className={`text-base font-bold flex items-center space-x-2 ${'text-slate-900'}`}>
              <span>ERP System & Financial Settings</span>
            </h1>
            <p className={`text-xs ${'text-slate-500'}`}>
              Configure showroom profile, statutory BIS Hallmark license, GST tax heads, and staff access roles.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenAddBranch && (
            <button
              onClick={onOpenAddBranch}
              className={`flex items-center space-x-1.5 px-3 py-2 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                isDark
                  ? 'bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border-sky-500/30'
                  : 'bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-300 shadow-2xs'
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>Add New Branch</span>
            </button>
          )}
          {isPlatformSellerStore && onOpenTenantOnboarding && (
            <button
              onClick={onOpenTenantOnboarding}
              className={`flex items-center space-x-1.5 px-3 py-2 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                isDark
                  ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/30'
                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300 shadow-2xs'
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>Add Sold Shop &amp; URL</span>
            </button>
          )}
          {onOpenUserRoleManagement && (
            <button
              onClick={onOpenUserRoleManagement}
              className={`flex items-center space-x-1.5 px-3 py-2 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                isDark
                  ? 'bg-amber-400/10 hover:bg-amber-400/20 text-amber-300 border-amber-400/30'
                  : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300 shadow-2xs'
              }`}
            >
              <Users className="w-4 h-4 text-amber-500" />
              <span>Employee Roles (RBAC)</span>
            </button>
          )}

          <button
            onClick={handleSave}
            className={`flex items-center space-x-1.5 px-4 py-2 font-bold text-xs rounded-lg shadow transition-all cursor-pointer ${
              isDark
                ? 'bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-500 hover:to-yellow-600 text-slate-950 font-bold'
                : 'bg-blue-700 hover:bg-blue-800 text-white font-semibold shadow-xs'
            }`}
          >
            <Save className="w-4 h-4" />
            <span>Save Changes</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Showroom Profile */}
        <div className={`border rounded-xl p-5 shadow-sm space-y-3 text-xs transition-all ${
          isDark ? 'bg-[#121a2d] border-white/10 text-slate-100 shadow-xs' : 'bg-white border-slate-300 text-slate-800 shadow-xs'
        }`}>
          <div className={`flex items-center space-x-2 border-b pb-2 ${
            isDark ? 'text-amber-300 border-white/10' : 'text-blue-700 border-slate-100'
          }`}>
            <Building className="w-4 h-4" />
            <h3 className="font-bold uppercase tracking-wider">Company & Showroom Profile</h3>
          </div>

          <div className="space-y-2.5">
            <div>
              <label className={`text-[11px] font-bold ${'text-slate-700'}`}>Showroom Name</label>
              <input
                type="text"
                value={showroomName}
                onChange={(e) => setShowroomName(e.target.value)}
                className={`w-full px-3 py-1.5 rounded-lg font-semibold border outline-hidden ${
                  isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                }`}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={`text-[11px] font-bold ${'text-slate-700'}`}>GSTIN No</label>
                <input
                  type="text"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value)}
                  className={`w-full px-3 py-1.5 rounded-lg font-mono font-bold border outline-hidden ${
                    isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                  }`}
                />
              </div>
              <div>
                <label className={`text-[11px] font-bold ${'text-slate-700'}`}>BIS Hallmark License</label>
                <input
                  type="text"
                  value={bisLicense}
                  onChange={(e) => setBisLicense(e.target.value)}
                  className={`w-full px-3 py-1.5 rounded-lg font-mono font-bold border outline-hidden ${
                    isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                  }`}
                />
              </div>
            </div>

            <div>
              <label className={`text-[11px] font-bold ${'text-slate-700'}`}>Showroom Address</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className={`w-full px-3 py-1.5 rounded-lg border outline-hidden ${
                  isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                }`}
              />
            </div>

            <div>
              <label className={`text-[11px] font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Tenant Domain / Slug</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={customDomain}
                  onChange={(e) => setCustomDomain(e.target.value.toLowerCase())}
                  placeholder="e.g. erp.ogaworld.in/akshayjewellers"
                  className={`flex-1 px-3 py-1.5 rounded-lg font-mono border outline-hidden ${
                    isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                  }`}
                />
                <span className="px-2 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-600 font-mono text-[10.5px] font-bold">
                  {activeTenant.shop_code}
                </span>
              </div>
            </div>

            <div>
              <label className={`text-[11px] font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Phone Numbers</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={`w-full px-3 py-1.5 rounded-lg border outline-hidden ${
                  isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                }`}
              />
            </div>
          </div>
        </div>

        {/* Rates & Taxes */}
        <div className="space-y-4">
          <div className={`border rounded-xl p-5 shadow-sm space-y-3 text-xs transition-all ${
            isDark ? 'bg-[#121a2d] border-white/10 text-slate-100 shadow-xs' : 'bg-white border-slate-300 text-slate-800 shadow-xs'
          }`}>
            <div className={`flex items-center justify-between border-b pb-2 ${
              isDark ? 'text-amber-300 border-white/10' : 'text-blue-700 border-slate-100'
            }`}>
              <div className="flex items-center space-x-2">
                <Hash className="w-4 h-4" />
                <h3 className="font-bold uppercase tracking-wider">Per-Tenant &amp; Per-Branch Serial Sequences (FY {currentFy})</h3>
              </div>
              <select
                value={seqBranchId}
                onChange={(e) => setSeqBranchId(e.target.value)}
                className={`px-2 py-1 rounded border text-[11px] font-bold ${
                  isDark ? 'bg-slate-800 border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
                }`}
              >
                {branches.map((b) => (
                  <option key={String(b.id)} value={String(b.id)}>
                    {b.shortName || b.name} ({b.code})
                  </option>
                ))}
                <option value="ALL">ALL Branches (Consolidated Series)</option>
              </select>
            </div>
            {seqStatus && (
              <div className="p-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 text-[11px] font-bold">
                {seqStatus}
              </div>
            )}
            <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
              {SEQUENCE_DOC_LABELS.map(({ docType, label }) => {
                const scoped = isBranchScopedDocType(docType) ? seqBranchId : 'ALL';
                const fy = isBranchScopedDocType(docType) ? currentFy : '*';
                const brCode = branches.find((b) => String(b.id) === seqBranchId)?.code || 'HO';
                const existing = sequences.find(
                  (s) => s.tenant_id === activeTenant.id && s.scope_branch_id === scoped && s.doc_type === docType && s.fy === fy
                );
                const defPrefix = defaultPrefixForDoc(docType, brCode, fy);
                const curPrefix = existing?.prefix || defPrefix;
                const curLast = existing?.last_number ?? 0;
                const curPad = existing?.padding_digits ?? (isBranchScopedDocType(docType) ? 4 : 3);
                return (
                  <div
                    key={docType}
                    className={`grid grid-cols-12 gap-1.5 items-center p-1.5 rounded-lg border ${
                      isDark ? 'bg-white/[0.03] border-white/10' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="col-span-4 font-semibold truncate" title={label}>
                      {label}
                      <span className="block text-[9.5px] opacity-65 font-mono">{scoped === 'ALL' ? 'Store-Wide' : brCode}</span>
                    </div>
                    <input
                      type="text"
                      defaultValue={curPrefix}
                      onBlur={(e) => handleSaveSeqRow(docType, e.target.value, curLast, curPad)}
                      className={`col-span-4 px-1.5 py-1 rounded border font-mono text-[11px] ${
                        isDark ? 'bg-slate-800 border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                    <input
                      type="number"
                      min={0}
                      defaultValue={curLast}
                      onBlur={(e) => handleSaveSeqRow(docType, curPrefix, parseInt(e.target.value, 10) || 0, curPad)}
                      className={`col-span-2 px-1.5 py-1 rounded border font-mono text-right text-[11px] ${
                        isDark ? 'bg-slate-800 border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
                      }`}
                      title="Last issued number (next bill will be +1)"
                    />
                    <div className="col-span-2 text-right font-mono text-[10px] font-bold text-amber-500">
                      #{String(curLast + 1).padStart(curPad, '0')}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          {/* Appearance & Interface Theme Selector */}
          <div className="border rounded-xl p-5 shadow-xs space-y-3 text-xs bg-white border-slate-300 text-slate-800">
            <div className="flex items-center space-x-2 border-b border-slate-100 pb-2 text-blue-700">
              <Palette className="w-4 h-4" />
              <h3 className="font-bold uppercase tracking-wider">Application Interface Theme</h3>
            </div>
            <p className="text-[11px] text-slate-500">
              Select your preferred visual style. The theme applies instantly across all forms, tables, modals, and reports without interrupting active workflows.
            </p>

            <div className="grid grid-cols-2 gap-3 pt-1">
              {/* Existing Theme Card */}
              <button
                type="button"
                onClick={() => setThemeMode('existing')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer relative ${
                  themeMode === 'existing'
                    ? 'border-blue-700 bg-blue-50/50 shadow-xs ring-2 ring-blue-700/20'
                    : 'border-slate-300 hover:border-slate-400 bg-white'
                }`}
              >
                {themeMode === 'existing' && (
                  <span className="absolute top-2 right-2 flex items-center justify-center w-4 h-4 rounded-full bg-blue-700 text-white text-[9px]">
                    <Check className="w-3 h-3" />
                  </span>
                )}
                <div className="flex items-center space-x-2 mb-1.5">
                  <Sun className="w-4 h-4 text-amber-500" />
                  <span className="font-bold text-xs text-slate-900">White Theme</span>
                </div>
                <p className="text-[10.5px] text-slate-500 leading-snug mb-2">
                  Standardized clean enterprise light theme with pure white cards and royal blue accents.
                </p>
                <div className="flex items-center space-x-1.5 pt-1">
                  <span className="w-4 h-4 rounded-full bg-[#F8FAFC] border border-slate-300 inline-block" title="Background #F8FAFC" />
                  <span className="w-4 h-4 rounded-full bg-[#FFFFFF] border border-slate-300 inline-block" title="Card Surface #FFFFFF" />
                  <span className="w-4 h-4 rounded-full bg-[#1D4ED8] inline-block" title="Brand #1D4ED8" />
                  <span className="w-4 h-4 rounded-full bg-[#1E293B] inline-block" title="Text #1E293B" />
                </div>
              </button>

              {/* Modern Dark Theme Card */}
              <button
                type="button"
                onClick={() => setThemeMode('modern-dark')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer relative ${
                  themeMode === 'modern-dark'
                    ? 'border-[#E879F9] bg-[#181C20] shadow-xs ring-2 ring-[#E879F9]/30'
                    : 'border-slate-300 hover:border-slate-400 bg-white'
                }`}
              >
                {themeMode === 'modern-dark' && (
                  <span className="absolute top-2 right-2 flex items-center justify-center w-4 h-4 rounded-full bg-[#E879F9] text-[#15031E] text-[9px] font-bold">
                    <Check className="w-3 h-3" />
                  </span>
                )}
                <div className="flex items-center space-x-2 mb-1.5">
                  <Moon className="w-4 h-4 text-[#E879F9]" />
                  <span className="font-bold text-xs text-slate-900">Dark Theme</span>
                </div>
                <p className="text-[10.5px] text-slate-500 leading-snug mb-2">
                  Obsidian charcoal surfaces, subtle borders, pinkish violet accent & crisp high contrast.
                </p>
                <div className="flex items-center space-x-1.5 pt-1">
                  <span className="w-4 h-4 rounded-full bg-[#0D1013] border border-[#23282D] inline-block" title="App Background #0D1013" />
                  <span className="w-4 h-4 rounded-full bg-[#181C20] border border-[#23282D] inline-block" title="Card #181C20" />
                  <span className="w-4 h-4 rounded-full bg-[#E879F9] inline-block" title="Pinkish Violet #E879F9" />
                  <span className="w-4 h-4 rounded-full bg-[#F78154] inline-block" title="Warm Coral #F78154" />
                </div>
              </button>
            </div>
          </div>
          <div className={`border rounded-xl p-5 shadow-sm space-y-3 text-xs transition-all ${
            isDark ? 'bg-[#121a2d] border-white/10 text-slate-100 shadow-xs' : 'bg-white border-slate-300 text-slate-800 shadow-xs'
          }`}>
            <div className={`flex items-center space-x-2 border-b pb-2 ${
              isDark ? 'text-amber-300 border-white/10' : 'text-amber-700 border-slate-100'
            }`}>
              <Scale className="w-4 h-4" />
              <h3 className="font-bold uppercase tracking-wider">Bullion Rates (₹ / Gram)</h3>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div>
                <label className={`text-[11px] font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Gold 24K Pure</label>
                <input
                  type="number"
                  value={rate24k}
                  onChange={(e) => {
                    const g24 = parseFloat(e.target.value) || 0;
                    setRate24k(g24);
                    setRate22k(Math.round(g24 * 0.916));
                    setRate20k(Math.round(g24 * 0.833));
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-lg font-mono text-center font-semibold border outline-hidden ${
                    isDark ? 'bg-white/5 border-white/15 text-amber-300' : 'bg-amber-50 border-amber-300 text-amber-900'
                  }`}
                />
              </div>
              <div>
                <label className={`text-[11px] font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Gold 22K 916</label>
                <input
                  type="number"
                  value={rate22k}
                  onChange={(e) => setRate22k(parseFloat(e.target.value) || 0)}
                  className={`w-full px-2.5 py-1.5 rounded-lg font-mono text-center font-semibold border outline-hidden ${
                    isDark ? 'bg-white/5 border-white/15 text-amber-300' : 'bg-amber-50 border-amber-300 text-amber-900'
                  }`}
                />
              </div>
              <div>
                <label className={`text-[11px] font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Gold 20K 833</label>
                <input
                  type="number"
                  value={rate20k}
                  onChange={(e) => setRate20k(parseFloat(e.target.value) || 0)}
                  className={`w-full px-2.5 py-1.5 rounded-lg font-mono text-center font-semibold border outline-hidden ${
                    isDark ? 'bg-white/5 border-white/15 text-emerald-300' : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  }`}
                />
              </div>
              <div>
                <label className={`text-[11px] font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Silver 999</label>
                <input
                  type="number"
                  value={rateSil}
                  onChange={(e) => setRateSil(parseFloat(e.target.value) || 0)}
                  className={`w-full px-2.5 py-1.5 rounded-lg font-mono text-center font-bold border outline-hidden ${
                    isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                  }`}
                />
              </div>
            </div>
          </div>

          <div className={`border rounded-xl p-5 shadow-sm space-y-3 text-xs transition-all ${
            isDark ? 'bg-[#121a2d] border-white/10 text-slate-100 shadow-xs' : 'bg-white border-slate-300 text-slate-800 shadow-xs'
          }`}>
            <div className={`flex items-center space-x-2 border-b pb-2 ${
              isDark ? 'text-amber-300 border-white/10' : 'text-blue-700 border-slate-100'
            }`}>
              <Percent className="w-4 h-4" />
              <h3 className="font-bold uppercase tracking-wider">Statutory Tax Defaults</h3>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className={`text-[11px] font-bold ${'text-slate-700'}`}>GST (Jewellery %)</label>
                <input
                  type="number"
                  step={0.5}
                  value={gstPct}
                  onChange={(e) => setGstPct(parseFloat(e.target.value) || 3.0)}
                  className={`w-full px-2.5 py-1.5 rounded-lg font-mono text-center font-bold border outline-hidden ${
                    isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                  }`}
                />
                <span className={`text-[10px] block text-center mt-0.5 ${'text-slate-500'}`}>
                  1.5% CGST + 1.5% SGST
                </span>
              </div>
              <div>
                <label className={`text-[11px] font-bold ${'text-slate-700'}`}>TDS %</label>
                <input
                  type="number"
                  step={0.1}
                  value={tdsPct}
                  onChange={(e) => setTdsPct(parseFloat(e.target.value) || 0.1)}
                  className={`w-full px-2.5 py-1.5 rounded-lg font-mono text-center font-bold border outline-hidden ${
                    isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                  }`}
                />
                <span className={`text-[10px] block text-center mt-0.5 ${'text-slate-500'}`}>
                  Section 194Q
                </span>
              </div>
              <div>
                <label className={`text-[11px] font-bold ${'text-slate-700'}`}>TCS %</label>
                <input
                  type="number"
                  step={0.1}
                  value={tcsPct}
                  onChange={(e) => setTcsPct(parseFloat(e.target.value) || 1.0)}
                  className={`w-full px-2.5 py-1.5 rounded-lg font-mono text-center font-bold border outline-hidden ${
                    isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                  }`}
                />
                <span className={`text-[10px] block text-center mt-0.5 ${'text-slate-500'}`}>
                  Cash above ₹2L
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sold Jewellery Shops & Live Application URLs Directory (Platform Seller Store Only) */}
      {isPlatformSellerStore && (() => {
        const soldBuyerTenants = allTenants.filter((t) => t.id !== DEFAULT_TENANT_ID);
        return (
        <div
          className={`border rounded-xl p-5 shadow-sm space-y-3 text-xs transition-all ${
            isDark ? 'bg-[#121a2d] border-white/10 text-slate-100' : 'bg-white border-slate-300 text-slate-800'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-500/20 pb-2.5">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#97144d]" />
                <h3 className="font-bold uppercase tracking-wider">
                  Sold Jewellery Shops &amp; Live Application URLs ({soldBuyerTenants.length})
                </h3>
              </div>
              <p className="text-[10.5px] opacity-70">
                Every sold shop goes live immediately at <span className="font-mono font-semibold">https://erp.ogaworld.in/{'{shop_slug}'}</span> with a fresh database — zero domain additions needed.
              </p>
            </div>
            {isPlatformSellerStore && onOpenTenantOnboarding && (
              <button
                type="button"
                onClick={onOpenTenantOnboarding}
                className="px-3 py-1.5 rounded-lg bg-[#97144d] hover:bg-[#800f40] text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Provision Sold Shop</span>
              </button>
            )}
          </div>

          {soldBuyerTenants.length === 0 ? (
            <div className={`p-4 rounded-xl border border-dashed text-center text-xs ${isDark ? 'border-white/15 bg-white/[0.02] text-slate-300' : 'border-slate-300 bg-slate-50 text-slate-600'}`}>
              No sold buyer shops added yet. Click <strong>Provision Sold Shop</strong> above when selling Swarna ERP — only added shops appear here with their live{' '}
              <span className="font-mono font-semibold">https://erp.ogaworld.in/&lt;shop&gt;</span> URL.
            </div>
          ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {soldBuyerTenants.map((t) => {
              const urls = buildBuyerLaunchUrls(t);
              const isCurrent = t.id === activeTenant.id;
              return (
                <div
                  key={t.id}
                  className={`rounded-xl border p-3.5 space-y-2 ${
                    isCurrent
                      ? isDark
                        ? 'border-amber-400/50 bg-amber-400/5'
                        : 'border-[#97144d]/40 bg-rose-50/40'
                      : isDark
                        ? 'border-white/10 bg-white/[0.02]'
                        : 'border-slate-200 bg-slate-50/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-xs flex items-center gap-1.5 flex-wrap">
                        <span>{t.company_name}</span>
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 font-mono text-[10px]">
                          {t.shop_code}
                        </span>
                        {isCurrent && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9.5px] font-bold">
                            Active
                          </span>
                        )}
                      </div>
                      <div className="text-[10.5px] opacity-70 mt-0.5">
                        {t.headquarters} • {t.plan_name || (t.is_demo ? 'Platform Demo' : 'Buyer Store')}
                      </div>
                    </div>
                    {onSwitchTenant && !isCurrent && (
                      <button
                        type="button"
                        onClick={() => onSwitchTenant(t.id)}
                        className="px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-800 text-white text-[10.5px] font-bold cursor-pointer shrink-0"
                      >
                        Switch
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      readOnly
                      value={urls.cleanPathUrl}
                      className={`flex-1 px-2.5 py-1 rounded-lg border font-mono text-[10.5px] font-bold ${
                        isDark ? 'bg-[#081020] border-white/15 text-emerald-300' : 'bg-white border-slate-300 text-emerald-800'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(urls.cleanPathUrl)?.catch(() => {});
                        setCopiedUrlId(t.id);
                        setTimeout(() => setCopiedUrlId(null), 1800);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#97144d] text-white text-[10.5px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      {copiedUrlId === t.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedUrlId === t.id ? 'Copied' : 'Copy Link'}</span>
                    </button>
                    <a
                      href={urls.cleanPathUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded-lg border border-slate-500/30 hover:bg-slate-500/10"
                      title="Open Clean Store URL (Zero DNS)"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    {onSyncTenantToCloud && (
                      <button
                        type="button"
                        disabled={syncingTenantId === t.id}
                        onClick={async () => {
                          setSyncingTenantId(t.id);
                          const [res, domRes] = await Promise.all([
                            onSyncTenantToCloud(t),
                            t.custom_domain ? checkVercelDomainRemote(t.custom_domain) : Promise.resolve(null),
                          ]);
                          setSyncingTenantId(null);
                          const domNote = domRes
                            ? domRes.dnsLive
                              ? ' • Domain & SSL Live'
                              : domRes.attached
                                ? ` • Vercel Attached (GoDaddy CNAME -> ${domRes.dnsRecords?.[0]?.value || 'cname.vercel-dns.com.'})`
                                : domRes.dnsCnames && domRes.dnsCnames.length > 0
                                  ? ` • DNS CNAME: ${domRes.dnsCnames[0]}`
                                  : ''
                            : '';
                          setSyncResults((prev) => ({
                            ...prev,
                            [t.id]: {
                              ok: res.ok,
                              msg: res.ok
                                ? `Synced to Supabase Cloud${domNote}`
                                : res.error || 'Sync failed — check SQL schema',
                            },
                          }));
                        }}
                        className="px-2 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                        title="Push store, branches, sequences & credentials to Supabase Cloud and check Domain DNS"
                      >
                        <RefreshCw className={`w-3 h-3 ${syncingTenantId === t.id ? 'animate-spin' : ''}`} />
                        <span>Sync</span>
                      </button>
                    )}
                  </div>
                  {t.custom_domain && (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        readOnly
                        value={urls.customDomainUrl}
                        className={`flex-1 px-2.5 py-1 rounded-lg border font-mono text-[10px] ${
                          isDark ? 'bg-[#081020] border-white/15 text-amber-200' : 'bg-white border-slate-300 text-slate-700'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(urls.customDomainUrl)?.catch(() => {});
                          setCopiedUrlId(`${t.id}_dom`);
                          setTimeout(() => setCopiedUrlId(null), 1800);
                        }}
                        className="px-2 py-1 rounded-lg bg-slate-700 hover:bg-slate-800 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        {copiedUrlId === `${t.id}_dom` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedUrlId === `${t.id}_dom` ? 'Copied' : 'Domain'}</span>
                      </button>
                      <a
                        href={urls.customDomainUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-lg border border-slate-500/30 hover:bg-slate-500/10"
                        title="Open Custom Domain URL"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                  {syncResults[t.id] && (
                    <div
                      className={`text-[10px] font-semibold px-2 py-1 rounded ${
                        syncResults[t.id].ok
                          ? 'bg-emerald-500/15 text-emerald-500'
                          : 'bg-amber-500/15 text-amber-500'
                      }`}
                    >
                      {syncResults[t.id].msg}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          )}
        </div>
        );
      })()}
    </div>
  );
};
