import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Building2,
  Plus,
  Trash2,
  X,
  CheckCircle2,
  Globe,
  ShieldCheck,
  KeyRound,
  Hash,
  Copy,
  Check,
  ExternalLink,
  Lock,
  Send,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { BranchInfo, DocumentSequenceConfig, TenantConfig } from '../../types/erp';
import {
  buildBuyerLaunchUrls,
  provisionNewTenantBuyer,
  ProvisionedStaffSeed,
  slugifyTenantCode,
  verifySellerCredentials,
} from '../../utils/tenantEngine';
import {
  checkVercelDomainRemote,
  provisionVercelDomainRemote,
  VercelDomainProvisionResponse,
} from '../../lib/supabase';

export interface TenantOnboardingResult {
  tenant: TenantConfig;
  branches: BranchInfo[];
  ownerUser: ProvisionedStaffSeed;
  initialSequences?: DocumentSequenceConfig[];
}

export interface TenantOnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  sellerStaff?: Array<{ code: string; role?: string; name?: string; password?: string }>;
  defaultCustomDomain?: string;
  onTenantProvisioned: (
    result: TenantOnboardingResult,
    options?: { switchImmediately?: boolean }
  ) => void;
  onSyncToCloud?: (result: TenantOnboardingResult) => Promise<{ ok: boolean; error?: string }>;
}

interface BranchDraft {
  code: string;
  name: string;
  city: string;
  state: string;
  address: string;
  gstin: string;
  license: string;
  phone: string;
  managerName: string;
}

const STATES_LIST = [
  'Maharashtra (27)',
  'Gujarat (24)',
  'Karnataka (29)',
  'Delhi (07)',
  'Rajasthan (08)',
  'Tamil Nadu (33)',
  'Telangana (36)',
  'West Bengal (19)',
];

export const TenantOnboardingModal: React.FC<TenantOnboardingModalProps> = ({
  isOpen,
  onClose,
  sellerStaff,
  defaultCustomDomain = '',
  onTenantProvisioned,
  onSyncToCloud,
}) => {
  const { isDark } = useTheme();
  const [companyName, setCompanyName] = useState('');
  const [shopCode, setShopCode] = useState('');
  const [customDomain, setCustomDomain] = useState(defaultCustomDomain);
  const [headquarters, setHeadquarters] = useState('');
  const [huidLicense, setHuidLicense] = useState('HM-916-IND-01');
  const [supportPhone, setSupportPhone] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerCode, setOwnerCode] = useState('OWNER-01');
  const [ownerPassword, setOwnerPassword] = useState('admin123');
  const [startingInvoiceNo, setStartingInvoiceNo] = useState(0);
  const [planName, setPlanName] = useState('Enterprise Multi-Branch');
  const [saleAmount, setSaleAmount] = useState<string>('45000');
  const [soldNotes, setSoldNotes] = useState('');
  const [sellerAdminId, setSellerAdminId] = useState('OWNER-01');
  const [sellerAdminPassword, setSellerAdminPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [provisionedResult, setProvisionedResult] = useState<TenantOnboardingResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [cloudSyncState, setCloudSyncState] = useState<{
    status: 'idle' | 'syncing' | 'synced' | 'error';
    message?: string;
  }>({ status: 'idle' });
  const [vercelState, setVercelState] = useState<{
    status: 'idle' | 'provisioning' | 'ready' | 'dns_pending' | 'needs_token' | 'error';
    res?: VercelDomainProvisionResponse;
  }>({ status: 'idle' });

  const [branches, setBranches] = useState<BranchDraft[]>([
    {
      code: 'HQ-01',
      name: 'Main Flagship Showroom',
      city: '',
      state: 'Maharashtra (27)',
      address: '',
      gstin: '',
      license: '',
      phone: '',
      managerName: '',
    },
  ]);

  if (!isOpen) return null;

  const handleCompanyNameChange = (val: string) => {
    setCompanyName(val);
    const clean = slugifyTenantCode(val);
    if (!shopCode || slugifyTenantCode(shopCode) === slugifyTenantCode(companyName)) {
      setShopCode(clean.toUpperCase());
    }
  };

  const addBranchDraft = () => {
    const idx = branches.length + 1;
    setBranches((prev) => [
      ...prev,
      {
        code: `BR-0${idx}`,
        name: `Branch ${idx} Showroom`,
        city: '',
        state: prev[0]?.state || 'Maharashtra (27)',
        address: '',
        gstin: prev[0]?.gstin || '',
        license: '',
        phone: '',
        managerName: '',
      },
    ]);
  };

  const updateBranch = (idx: number, patch: Partial<BranchDraft>) => {
    setBranches((prev) => prev.map((b, i) => (i === idx ? { ...b, ...patch } : b)));
  };

  const removeBranch = (idx: number) => {
    if (branches.length <= 1) return;
    setBranches((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const authCheck = verifySellerCredentials(sellerAdminId, sellerAdminPassword, sellerStaff);
    if (!authCheck.ok) {
      setErrorMsg(authCheck.error || 'Seller Admin ID & Password verification failed.');
      return;
    }

    if (!companyName.trim() || !ownerName.trim() || !ownerPassword.trim()) {
      setErrorMsg('Shop Name, Owner Name, and Owner Password are required.');
      return;
    }
    if (branches.some((b) => !b.name.trim() || !b.city.trim())) {
      setErrorMsg('Every branch must have both a Branch Name and City.');
      return;
    }

    const parsedSaleAmount = saleAmount.trim() ? parseFloat(saleAmount) : undefined;

    const result = provisionNewTenantBuyer({
      company_name: companyName.trim(),
      slug: slugifyTenantCode(shopCode || companyName),
      shop_code: (shopCode || slugifyTenantCode(companyName)).toUpperCase(),
      custom_domain: customDomain.trim() || undefined,
      headquarters: headquarters.trim() || branches[0].city.trim(),
      huid_license: huidLicense.trim() || 'HM-916-REG-01',
      support_phone: supportPhone.trim() || branches[0].phone.trim() || '9820000000',
      owner_name: ownerName.trim(),
      owner_code: ownerCode.trim() || 'OWNER-01',
      owner_password: ownerPassword.trim(),
      plan_name: planName.trim() || 'Enterprise Multi-Branch',
      sale_amount: Number.isFinite(parsedSaleAmount) ? parsedSaleAmount : undefined,
      sold_notes: soldNotes.trim() || `Verified by ${authCheck.adminName || sellerAdminId}`,
      branches,
      starting_invoice_no: Math.max(0, Number(startingInvoiceNo) || 0),
    });

    onTenantProvisioned(result, { switchImmediately: false });
    const submittedAdminId = sellerAdminId;
    const submittedAdminPass = sellerAdminPassword;
    setProvisionedResult(result);
    setSellerAdminPassword('');
    if (onSyncToCloud) {
      setCloudSyncState({ status: 'syncing' });
      onSyncToCloud(result)
        .then((res) => {
          setCloudSyncState(
            res.ok
              ? { status: 'synced', message: 'Synced to Supabase Cloud (Tenant, Branches, Staff, COA & #0001 Sequences)!' }
              : { status: 'error', message: res.error || 'Supabase sync failed. Run database/sql/supabase_schema.sql first.' }
          );
        })
        .catch((err) => {
          setCloudSyncState({ status: 'error', message: err?.message || 'Supabase sync failed.' });
        });
    }
    if (result.tenant.custom_domain) {
      setVercelState({ status: 'provisioning' });
      provisionVercelDomainRemote({
        domain: result.tenant.custom_domain,
        sellerAdminId: submittedAdminId,
        sellerAdminPassword: submittedAdminPass,
      })
        .then((vRes) => {
          if (vRes.ok && vRes.dnsLive) {
            setVercelState({ status: 'ready', res: vRes });
          } else if (vRes.ok && vRes.attached) {
            setVercelState({ status: 'dns_pending', res: vRes });
          } else if (!vRes.vercelConfigured) {
            setVercelState({ status: 'needs_token', res: vRes });
          } else {
            setVercelState({ status: 'error', res: vRes });
          }
        })
        .catch(() => {
          setVercelState({ status: 'error' });
        });
    } else {
      setVercelState({ status: 'idle' });
    }
  };

  const handleCheckDomainStatus = async () => {
    const dom = provisionedResult?.tenant.custom_domain;
    if (!dom) return;
    setVercelState((prev) => ({ status: 'provisioning', res: prev.res }));
    const vRes = await checkVercelDomainRemote(dom);
    if (vRes.dnsLive) {
      setVercelState({ status: 'ready', res: vRes });
    } else if (vRes.attached) {
      setVercelState({ status: 'dns_pending', res: vRes });
    } else if (!vRes.vercelConfigured) {
      setVercelState({ status: 'needs_token', res: vRes });
    } else {
      setVercelState({ status: 'error', res: vRes });
    }
  };

  const handleRetryCloudSync = async () => {
    if (!provisionedResult || !onSyncToCloud) return;
    setCloudSyncState({ status: 'syncing' });
    const res = await onSyncToCloud(provisionedResult);
    setCloudSyncState(
      res.ok
        ? { status: 'synced', message: 'Synced to Supabase Cloud — ready on Buyer desktop/mobile!' }
        : { status: 'error', message: res.error || 'Supabase sync failed. Run database/sql/supabase_schema.sql first.' }
    );
  };

  const handleCopyText = (key: string, value: string) => {
    try {
      const p = navigator.clipboard?.writeText(value);
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {
      // ignore clipboard errors in headless environments
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleResetForAnother = () => {
    setProvisionedResult(null);
    setVercelState({ status: 'idle' });
    setCloudSyncState({ status: 'idle' });
    setCompanyName('');
    setShopCode('');
    setCustomDomain('');
    setHeadquarters('');
    setSupportPhone('');
    setOwnerName('');
    setOwnerPassword('admin123');
    setSoldNotes('');
    setErrorMsg(null);
  };

  const handleCloseModal = () => {
    setProvisionedResult(null);
    setErrorMsg(null);
    onClose();
  };

  const modalSurface = isDark
    ? 'bg-[#0b1324] border-white/20 text-white'
    : 'bg-white border-slate-300 text-slate-900';
  const inputCls = isDark
    ? 'bg-slate-800 border-white/20 text-white placeholder-slate-400'
    : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400';

  return createPortal(
    <div
      style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
      className="fixed inset-0 z-[120] bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
    >
      <div className={`w-full max-w-3xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh] ${modalSurface}`}>
        <div className="px-5 py-3.5 bg-gradient-to-r from-[#880d43] via-[#97144d] to-[#6a0a34] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2.5">
            <Building2 className="w-5 h-5 text-amber-300" />
            <div>
              <h2 className="text-sm font-bold leading-tight">
                Onboard New Jewellery Buyer (Isolated Tenant &amp; Branches)
              </h2>
              <p className="text-[11px] text-rose-100/90">
                Creates an isolated tenant_id, custom branches, owner credentials &amp; #0001 serial counters — zero shared/demo data.
              </p>
            </div>
          </div>
          <button type="button" onClick={handleCloseModal} className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {provisionedResult ? (
          (() => {
            const urls = buildBuyerLaunchUrls(provisionedResult.tenant);
            const welcomeKit = [
              `Welcome to ${provisionedResult.tenant.company_name} ERP (Powered by Swarna ERP)`,
              `Login Application URL: ${urls.cleanPathUrl}`,
              `Direct Backup URL: ${urls.directAppUrl}`,
              `Buyer Login Code: ${provisionedResult.tenant.shop_code}`,
              `Owner ID: ${provisionedResult.ownerUser.code}`,
              `Owner Password: ${provisionedResult.ownerUser.password}`,
              `Branches Activated: ${provisionedResult.branches.map((b) => `${b.code} (${b.city})`).join(', ')}`,
            ].join('\n');
            const phoneDigits = (provisionedResult.tenant.support_phone || '').replace(/\D/g, '').slice(-10);
            const waUrl = phoneDigits.length === 10
              ? `https://wa.me/91${phoneDigits}?text=${encodeURIComponent(welcomeKit)}`
              : `https://wa.me/?text=${encodeURIComponent(welcomeKit)}`;

            return (
              <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs" data-testid="sold-shop-success-receipt">
                <div className={`p-4 rounded-2xl border flex items-start gap-3 ${
                  isDark ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200' : 'bg-emerald-50 border-emerald-200 text-emerald-950'
                }`}>
                  <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-extrabold text-sm flex items-center gap-2">
                      <span>Sold Shop Live &amp; Provisioned: {provisionedResult.tenant.company_name}</span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-mono">
                        {provisionedResult.tenant.shop_code}
                      </span>
                    </div>
                    <p className="text-[11px] opacity-85">
                      Isolated Tenant ID <span className="font-mono font-bold">{provisionedResult.tenant.id}</span>, {provisionedResult.branches.length} showroom branch(es), sequential #0001 counters &amp; clean COA created.
                    </p>
                  </div>
                </div>

                {/* Live Supabase Sync Verification Status */}
                {cloudSyncState.status !== 'idle' && (
                  <div
                    className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold ${
                      cloudSyncState.status === 'synced'
                        ? isDark
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : cloudSyncState.status === 'syncing'
                          ? isDark
                            ? 'bg-sky-500/15 border-sky-500/35 text-sky-300'
                            : 'bg-sky-50 border-sky-200 text-sky-800'
                          : isDark
                            ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                            : 'bg-amber-50 border-amber-300 text-amber-900'
                    }`}
                  >
                    <span>
                      {cloudSyncState.status === 'syncing'
                        ? 'Syncing store, branches & Owner credentials to Supabase Cloud...'
                        : cloudSyncState.message}
                    </span>
                    {cloudSyncState.status === 'error' && onSyncToCloud && (
                      <button
                        type="button"
                        onClick={handleRetryCloudSync}
                        className="px-2.5 py-1 rounded-lg bg-[#97144d] text-white font-bold flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Retry Cloud Sync</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Vercel Custom Domain & GoDaddy DNS Status */}
                {provisionedResult.tenant.custom_domain && vercelState.status !== 'idle' && (
                  <div
                    className={`p-3 rounded-xl border space-y-2 text-[11px] ${
                      vercelState.status === 'ready'
                        ? isDark
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : vercelState.status === 'dns_pending'
                          ? isDark
                            ? 'bg-sky-500/15 border-sky-500/35 text-sky-200'
                            : 'bg-sky-50 border-sky-200 text-sky-900'
                          : isDark
                            ? 'bg-amber-500/15 border-amber-500/35 text-amber-200'
                            : 'bg-amber-50 border-amber-300 text-amber-900'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                      <span>
                        {vercelState.status === 'provisioning'
                          ? `Attaching "${provisionedResult.tenant.custom_domain}" to Vercel Project automatically...`
                          : vercelState.status === 'ready'
                            ? `Vercel Domain Attached & GoDaddy DNS Verified Live (${provisionedResult.tenant.custom_domain})!`
                            : vercelState.status === 'dns_pending'
                              ? `Attached to Vercel automatically — only GoDaddy DNS step remains:`
                              : vercelState.res?.error ||
                                `Domain auto-check unavailable locally — add 1 CNAME in GoDaddy if deploying live:`}
                      </span>
                      <button
                        type="button"
                        onClick={handleCheckDomainStatus}
                        className="px-2.5 py-1 rounded-lg bg-[#97144d] text-white font-bold flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <RefreshCw className={`w-3 h-3 ${vercelState.status === 'provisioning' ? 'animate-spin' : ''}`} />
                        <span>Check GoDaddy DNS</span>
                      </button>
                    </div>

                    {vercelState.status !== 'ready' && (
                      <div className={`rounded-lg border p-2.5 space-y-1.5 font-mono text-[10.5px] ${isDark ? 'bg-black/30 border-white/10' : 'bg-white border-slate-200'}`}>
                        {(vercelState.res?.dnsRecords && vercelState.res.dnsRecords.length > 0
                          ? vercelState.res.dnsRecords
                          : [
                              {
                                type: 'CNAME' as const,
                                name: provisionedResult.tenant.custom_domain.split('.')[0] || provisionedResult.tenant.slug,
                                value: 'cname.vercel-dns.com.',
                                ttl: '600',
                                purpose: 'Add in GoDaddy DNS → Records',
                              },
                            ]
                        ).map((rec, i) => (
                          <div key={i} className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-600 font-bold">{rec.type}</span>
                              <span>Host: <strong>{rec.name}</strong></span>
                              <span>→ Points To: <strong>{rec.value}</strong></span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCopyText(`dns_${i}`, rec.value)}
                              className="px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-800 text-white text-[10px] cursor-pointer"
                            >
                              {copiedKey === `dns_${i}` ? 'Copied!' : 'Copy Value'}
                            </button>
                          </div>
                        ))}
                        {vercelState.status === 'needs_token' && (
                          <div className="font-sans text-[10px] opacity-80 pt-1">
                            One-time Vercel auto-attach setup: create a Token at vercel.com/account/tokens and add{' '}
                            <span className="font-mono font-bold">VERCEL_API_TOKEN</span> in Vercel Project Settings → Environment Variables.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Direct Live Application Link + Copy Link */}
                <div className={`p-4 rounded-xl border space-y-3 ${isDark ? 'bg-white/5 border-white/15' : 'bg-slate-50 border-slate-200'}`}>
                  <div>
                    <label className="block text-[10.5px] font-extrabold uppercase tracking-wider mb-1 text-emerald-600">
                      Clean Store URL (Zero DNS Required — Live in 0 Seconds!)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        data-testid="sold-shop-path-url"
                        value={urls.cleanPathUrl}
                        className={`flex-1 px-3 py-2 rounded-lg border font-mono text-xs font-bold ${inputCls}`}
                      />
                      <button
                        type="button"
                        onClick={() => handleCopyText('cleanPathUrl', urls.cleanPathUrl)}
                        className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        {copiedKey === 'cleanPathUrl' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        <span>{copiedKey === 'cleanPathUrl' ? 'Copied URL!' : 'Copy Store URL'}</span>
                      </button>
                      <a
                        href={urls.cleanPathUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-2 rounded-lg border border-emerald-500/40 text-emerald-600 hover:bg-emerald-500/10 font-bold flex items-center gap-1 shrink-0"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open</span>
                      </a>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10.5px] font-extrabold uppercase tracking-wider mb-1 text-[#97144d]">
                      Buyer Direct Query URL (?tenant= — Same Store)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        data-testid="sold-shop-direct-url"
                        value={urls.directAppUrl}
                        className={`flex-1 px-3 py-1.5 rounded-lg border font-mono text-xs ${inputCls}`}
                      />
                      <button
                        type="button"
                        data-testid="copy-sold-shop-url"
                        onClick={() => handleCopyText('directUrl', urls.directAppUrl)}
                        className="px-3 py-1.5 rounded-lg bg-[#97144d] hover:bg-[#800f40] text-white font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        {copiedKey === 'directUrl' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === 'directUrl' ? 'Copied Link!' : 'Copy Link'}</span>
                      </button>
                      <a
                        href={urls.directAppUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-lg border border-[#97144d]/40 text-[#97144d] hover:bg-rose-500/10 font-bold flex items-center gap-1 shrink-0"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open</span>
                      </a>
                    </div>
                  </div>

                  {provisionedResult.tenant.custom_domain && (
                    <div>
                      <label className="block text-[10.5px] font-bold uppercase tracking-wider mb-1 opacity-75">
                        Optional Custom Subdomain URL (Auto-attached to Vercel — Ready after GoDaddy CNAME)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          readOnly
                          value={urls.customDomainUrl}
                          className={`flex-1 px-3 py-1.5 rounded-lg border font-mono text-xs ${inputCls}`}
                        />
                        <button
                          type="button"
                          onClick={() => handleCopyText('customDomainUrl', urls.customDomainUrl)}
                          className="px-3 py-1.5 rounded-lg bg-slate-600 hover:bg-slate-700 text-white font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          {copiedKey === 'customDomainUrl' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedKey === 'customDomainUrl' ? 'Copied' : 'Copy Domain'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Owner Credentials + Welcome Kit */}
                <div className={`p-4 rounded-xl border grid grid-cols-2 sm:grid-cols-4 gap-3 ${isDark ? 'bg-white/[0.03] border-white/10' : 'bg-white border-slate-200'}`}>
                  <div>
                    <span className="text-[10px] uppercase opacity-65 block">Buyer Owner</span>
                    <strong className="text-xs">{provisionedResult.ownerUser.name}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase opacity-65 block">Owner Login ID</span>
                    <strong className="font-mono text-xs text-amber-500">{provisionedResult.ownerUser.code}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase opacity-65 block">Owner Password</span>
                    <strong className="font-mono text-xs">{provisionedResult.ownerUser.password}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase opacity-65 block">Branches Created</span>
                    <strong className="text-xs">{provisionedResult.branches.map((b) => b.code).join(', ')}</strong>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-500/20">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyText('kit', welcomeKit)}
                      className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedKey === 'kit' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'kit' ? 'Welcome Kit Copied!' : 'Copy Full Buyer Credentials'}</span>
                    </button>
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send Link on WhatsApp</span>
                    </a>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleResetForAnother}
                      className="px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer"
                    >
                      + Add Another Shop
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onTenantProvisioned(provisionedResult, { switchImmediately: true });
                        handleCloseModal();
                      }}
                      className="px-4 py-2 rounded-xl bg-[#97144d] hover:bg-[#800f40] text-white font-bold flex items-center gap-1.5 cursor-pointer shadow"
                    >
                      <Sparkles className="w-4 h-4 text-amber-300" />
                      <span>Switch Workspace to New Shop →</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })()
        ) : (
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {errorMsg && (
            <div className="p-2.5 rounded-lg border bg-rose-500/15 border-rose-500/40 text-rose-500 font-semibold">
              {errorMsg}
            </div>
          )}

          {/* Buyer Identity & Custom Subdomain */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-bold mb-1 text-[11px]">Jewellery Shop / Company Name *</label>
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => handleCompanyNameChange(e.target.value)}
                placeholder="e.g. Kalyan Heritage Jewellers"
                className={`w-full px-3 py-1.5 rounded-lg border font-semibold ${inputCls}`}
              />
            </div>
            <div>
              <label className="block font-bold mb-1 text-[11px]">Buyer Login Code *</label>
              <input
                type="text"
                required
                value={shopCode}
                onChange={(e) => setShopCode(e.target.value.toUpperCase())}
                placeholder="e.g. KALYAN"
                className={`w-full px-3 py-1.5 rounded-lg border font-mono font-bold uppercase ${inputCls}`}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-bold mb-1 text-[11px] flex items-center gap-1">
                <Globe className="w-3.5 h-3.5 text-emerald-500" />
                <span>Auto-Generated Store Application URL (No New Domain Needed)</span>
              </label>
              <div
                className={`w-full px-3 py-1.5 rounded-lg border font-mono text-xs font-bold flex items-center justify-between gap-2 ${
                  isDark
                    ? 'bg-emerald-950/30 border-emerald-500/35 text-emerald-300'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                }`}
              >
                <span className="truncate">
                  https://erp.ogaworld.in/{slugifyTenantCode(shopCode || companyName) || 'shopname'}
                </span>
                <span className="text-[10px] font-sans uppercase px-1.5 py-0.5 rounded bg-emerald-600 text-white shrink-0">
                  Instant Fresh App
                </span>
              </div>
            </div>
            <div>
              <label className="block font-bold mb-1 text-[11px]">BIS HUID License</label>
              <input
                type="text"
                value={huidLicense}
                onChange={(e) => setHuidLicense(e.target.value.toUpperCase())}
                className={`w-full px-3 py-1.5 rounded-lg border font-mono uppercase ${inputCls}`}
              />
            </div>
          </div>

          {/* Owner & Starting Sequence */}
          <div
            className={`p-3.5 rounded-xl border grid grid-cols-1 sm:grid-cols-4 gap-3 ${
              isDark ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div>
              <label className="block font-bold mb-1 text-[11px] flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                <span>Owner Full Name *</span>
              </label>
              <input
                type="text"
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="e.g. Rajesh Zaveri"
                className={`w-full px-2.5 py-1.5 rounded-lg border font-semibold ${inputCls}`}
              />
            </div>
            <div>
              <label className="block font-bold mb-1 text-[11px]">Owner Employee Code</label>
              <input
                type="text"
                value={ownerCode}
                onChange={(e) => setOwnerCode(e.target.value.toUpperCase())}
                className={`w-full px-2.5 py-1.5 rounded-lg border font-mono font-bold uppercase ${inputCls}`}
              />
            </div>
            <div>
              <label className="block font-bold mb-1 text-[11px] flex items-center gap-1">
                <KeyRound className="w-3.5 h-3.5 text-amber-500" />
                <span>Owner Password *</span>
              </label>
              <input
                type="text"
                required
                value={ownerPassword}
                onChange={(e) => setOwnerPassword(e.target.value)}
                className={`w-full px-2.5 py-1.5 rounded-lg border font-mono ${inputCls}`}
              />
            </div>
            <div>
              <label className="block font-bold mb-1 text-[11px] flex items-center gap-1">
                <Hash className="w-3.5 h-3.5 text-blue-500" />
                <span>Last Bill # (0 = #0001)</span>
              </label>
              <input
                type="number"
                min={0}
                value={startingInvoiceNo}
                onChange={(e) => setStartingInvoiceNo(parseInt(e.target.value, 10) || 0)}
                className={`w-full px-2.5 py-1.5 rounded-lg border font-mono text-right ${inputCls}`}
              />
            </div>
          </div>

          {/* Buyer's Multiple Branches */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider">
                Showroom Branches ({branches.length})
              </span>
              <button
                type="button"
                onClick={addBranchDraft}
                className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Branch</span>
              </button>
            </div>

            {branches.map((br, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-xl border grid grid-cols-2 sm:grid-cols-6 gap-2.5 ${
                  isDark ? 'bg-white/[0.03] border-white/10' : 'bg-slate-50/70 border-slate-200'
                }`}
              >
                <div>
                  <label className="block text-[10px] font-bold opacity-75 mb-0.5">Code *</label>
                  <input
                    type="text"
                    required
                    value={br.code}
                    onChange={(e) => updateBranch(idx, { code: e.target.value.toUpperCase() })}
                    placeholder="SUR-01"
                    className={`w-full px-2 py-1 rounded border font-mono font-bold uppercase ${inputCls}`}
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[10px] font-bold opacity-75 mb-0.5">Branch Name *</label>
                  <input
                    type="text"
                    required
                    value={br.name}
                    onChange={(e) => updateBranch(idx, { name: e.target.value })}
                    placeholder="e.g. Surat Main Showroom"
                    className={`w-full px-2 py-1 rounded border font-semibold ${inputCls}`}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold opacity-75 mb-0.5">City *</label>
                  <input
                    type="text"
                    required
                    value={br.city}
                    onChange={(e) => updateBranch(idx, { city: e.target.value })}
                    placeholder="e.g. Surat"
                    className={`w-full px-2 py-1 rounded border ${inputCls}`}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold opacity-75 mb-0.5">State (GST)</label>
                  <select
                    value={br.state}
                    onChange={(e) => updateBranch(idx, { state: e.target.value })}
                    className={`w-full px-1.5 py-1 rounded border ${inputCls}`}
                  >
                    {STATES_LIST.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end justify-between gap-1">
                  <div className="flex-1">
                    <label className="block text-[10px] font-bold opacity-75 mb-0.5">GSTIN</label>
                    <input
                      type="text"
                      value={br.gstin}
                      onChange={(e) => updateBranch(idx, { gstin: e.target.value.toUpperCase() })}
                      placeholder="24AAA..."
                      className={`w-full px-2 py-1 rounded border font-mono uppercase ${inputCls}`}
                    />
                  </div>
                  {branches.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeBranch(idx)}
                      className="p-1.5 rounded bg-rose-500/15 text-rose-500 hover:bg-rose-500/25 cursor-pointer"
                      title="Remove branch"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <span className="font-mono font-bold text-[10px]">Add multi-branch details below</span>
              </div>
            ))}
          </div>

          {/* Commercial Plan & Seller Admin Verification Gate */}
          <div
            className={`p-3.5 rounded-xl border space-y-3 ${
              isDark ? 'bg-amber-500/10 border-amber-400/30' : 'bg-amber-50 border-amber-300'
            }`}
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block font-bold mb-1 text-[10.5px]">Subscription Plan</label>
                <select
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                  className={`w-full px-2.5 py-1.5 rounded-lg border font-semibold ${inputCls}`}
                >
                  <option value="Enterprise Multi-Branch">Enterprise Multi-Branch</option>
                  <option value="Standard Single-Store">Standard Single-Store</option>
                  <option value="Chain Premium (Unlimited)">Chain Premium (Unlimited)</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1 text-[10.5px]">Sold Deal Value (₹)</label>
                <input
                  type="number"
                  value={saleAmount}
                  onChange={(e) => setSaleAmount(e.target.value)}
                  placeholder="45000"
                  className={`w-full px-2.5 py-1.5 rounded-lg border font-mono text-right ${inputCls}`}
                />
              </div>
              <div>
                <label className="block font-bold mb-1 text-[10.5px]">Buyer Contact / Phone *</label>
                <input
                  type="text"
                  value={supportPhone}
                  onChange={(e) => setSupportPhone(e.target.value)}
                  placeholder="9820123456"
                  className={`w-full px-2.5 py-1.5 rounded-lg border font-mono ${inputCls}`}
                />
              </div>
            </div>

            <div className="pt-2 border-t border-amber-500/30">
              <div className="text-[11px] font-extrabold uppercase tracking-wider flex items-center gap-1.5 text-amber-600 mb-2">
                <Lock className="w-3.5 h-3.5" />
                <span>Seller / Platform Admin Authorization Required to Provision</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold mb-1 text-[10.5px]">* Your Seller Admin ID</label>
                  <input
                    type="text"
                    required
                    data-testid="seller-admin-id-input"
                    value={sellerAdminId}
                    onChange={(e) => setSellerAdminId(e.target.value.toUpperCase())}
                    placeholder="OWNER-01"
                    className={`w-full px-2.5 py-1.5 rounded-lg border font-mono font-bold uppercase ${inputCls}`}
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1 text-[10.5px]">* Your Admin Password</label>
                  <input
                    type="password"
                    required
                    data-testid="seller-admin-password-input"
                    value={sellerAdminPassword}
                    onChange={(e) => setSellerAdminPassword(e.target.value)}
                    placeholder="Enter admin password (e.g. admin123)"
                    className={`w-full px-2.5 py-1.5 rounded-lg border font-mono ${inputCls}`}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className={`pt-3 border-t flex items-center justify-end gap-2 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
            <button
              type="button"
              onClick={handleCloseModal}
              className="px-4 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              data-testid="submit-sold-shop-btn"
              className="px-5 py-1.5 rounded-lg bg-[#97144d] hover:bg-[#800f40] text-white text-xs font-bold flex items-center gap-1.5 shadow cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Verify &amp; Provision Sold Shop URL</span>
            </button>
          </div>
        </form>
        )}
      </div>
    </div>,
    document.body
  );
};
