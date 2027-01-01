import {
  AccountMaster,
  BranchId,
  BranchInfo,
  DocumentSequenceConfig,
  ShopCatalogueConfig,
  TenantConfig,
} from '../types/erp';

export const DEFAULT_TENANT_ID = 'ten_akshay';
export const SAAS_PORTAL_ORIGIN = 'https://erp.ogaworld.in';
export const PLATFORM_TENANTS_KEY = 'swarna_platform_tenants';
export const ACTIVE_TENANT_KEY = 'swarna_active_tenant_id';

const SHARED_PORTAL_SUBDOMAINS = new Set(['www', 'app', 'erp', 'portal', 'swarna', 'jewelery', 'jewellery']);
const RESERVED_PATH_SEGMENTS = new Set([
  'api',
  'assets',
  'images',
  'static',
  'public',
  'src',
  'node_modules',
  'favicon.ico',
  'robots.txt',
  'sitemap.xml',
  'manifest.json',
  'index.html',
]);

export function isSharedPortalHost(hostname: string): boolean {
  const host = (hostname || '').trim().toLowerCase();
  if (!host || host === 'localhost' || host === '127.0.0.1' || host.endsWith('.vercel.app') || host === 'ogaworld.in') {
    return true;
  }
  const sub = host.split('.')[0];
  return Boolean(sub && SHARED_PORTAL_SUBDOMAINS.has(sub));
}

/**
 * Extracts a buyer store slug from clean path URLs like:
 *   /akashjewelers
 *   /store/akashjewelers
 *   /shop/akashjewelers
 * Returns null for '/', static assets (/assets/..., *.js), or /api/* endpoints.
 */
export function extractTenantSlugFromPath(pathnameInput?: string): string | null {
  const rawPath =
    pathnameInput !== undefined
      ? pathnameInput
      : typeof window !== 'undefined' && window.location?.pathname
        ? window.location.pathname
        : '';
  const parts = rawPath
    .split('/')
    .map((p) => {
      try {
        return decodeURIComponent(p.trim());
      } catch {
        return p.trim();
      }
    })
    .filter(Boolean);
  if (parts.length === 0) return null;

  const first = parts[0].toLowerCase();
  if (RESERVED_PATH_SEGMENTS.has(first) || first.includes('.')) return null;

  if ((first === 'store' || first === 'shop') && parts.length >= 2) {
    const candidate = parts[1].toLowerCase();
    if (!candidate || RESERVED_PATH_SEGMENTS.has(candidate) || candidate.includes('.')) return null;
    return /^[a-z0-9][a-z0-9_-]*$/.test(candidate) ? candidate : null;
  }

  if (parts.length === 1 && /^[a-z0-9][a-z0-9_-]*$/.test(first)) {
    return first;
  }
  return null;
}

export interface ProvisionedStaffSeed {
  code: string;
  name: string;
  role: 'Owner' | 'Super Admin' | 'Admin' | 'Manager' | 'Cashier' | 'Sales Executive' | 'Inventory Manager' | 'Barcode Operator' | 'Accountant' | 'Karagir' | 'Vendor' | (string & {});
  branch: string;
  branchId: BranchId;
  password: string;
  email?: string;
  phone?: string;
  status: 'Active' | 'Suspended';
  lastActive?: string;
  isOwner?: boolean;
  tenant_id?: string;
}

export interface NewTenantOnboardingInput {
  company_name: string;
  slug?: string;
  shop_code?: string;
  custom_domain?: string;
  headquarters: string;
  huid_license: string;
  support_phone: string;
  owner_name: string;
  owner_code?: string;
  owner_password: string;
  owner_email?: string;
  plan_name?: string;
  sale_amount?: number;
  sold_notes?: string;
  branches: Array<{
    code: string;
    name: string;
    city: string;
    state: string;
    address: string;
    gstin: string;
    license: string;
    phone: string;
    managerName: string;
  }>;
  starting_invoice_no?: number;
}

export function verifySellerCredentials(
  adminIdRaw: string,
  adminPasswordRaw: string,
  sellerStaff?: Array<{ code: string; role?: string; name?: string; password?: string }>
): { ok: boolean; error?: string; adminName?: string } {
  const cleanId = (adminIdRaw || '').trim().toUpperCase();
  const cleanPass = (adminPasswordRaw || '').trim();
  if (!cleanId || !cleanPass) {
    return { ok: false, error: 'Please enter both your Seller Admin ID and Admin Password.' };
  }

  let savedDefaultStaff: Array<{ code: string; role?: string; name?: string; password?: string }> = [];
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(`swarna_db_${DEFAULT_TENANT_ID}:erp_staff_users`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) savedDefaultStaff = parsed;
      }
    } catch {
      // ignore storage read error
    }
  }

  const candidates = [...(sellerStaff || []), ...savedDefaultStaff];
  const matched = candidates.find((u) => (u.code || '').toUpperCase() === cleanId);
  if (matched) {
    const roleOk = !matched.role || matched.role === 'Owner' || matched.code === 'OWNER-01';
    if (!roleOk) {
      return { ok: false, error: `Staff ID ${cleanId} is "${matched.role}". Only Seller / Owner credentials can provision sold shops.` };
    }
    const expectedPass = (matched.password || (matched.code === 'OWNER-01' ? 'admin123' : '')).trim();
    if (expectedPass && cleanPass === expectedPass) {
      return { ok: true, adminName: matched.name || cleanId };
    }
    return { ok: false, error: 'Incorrect Seller Admin Password.' };
  }

  if (cleanId === 'OWNER-01' && cleanPass === 'admin123') {
    return { ok: true, adminName: 'Sagar Wadkar' };
  }

  return { ok: false, error: `Unrecognized Seller Admin ID "${cleanId}". Verify your Owner ID & Password.` };
}

export function resolveDefaultPortalOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    const h = (window.location.hostname || '').trim().toLowerCase();
    if (h === 'localhost' || h === '127.0.0.1') {
      return window.location.origin.replace(/\/+$/, '');
    }
    return SAAS_PORTAL_ORIGIN;
  }
  return SAAS_PORTAL_ORIGIN;
}

export function buildBuyerLaunchUrls(
  tenant: Pick<TenantConfig, 'slug' | 'custom_domain' | 'shop_code'>,
  originOverride?: string
): { cleanPathUrl: string; directAppUrl: string; customDomainUrl: string } {
  const origin = originOverride || resolveDefaultPortalOrigin();
  const cleanOrigin = origin.replace(/\/+$/, '');
  const cleanPathUrl = `${cleanOrigin}/${encodeURIComponent(tenant.slug)}`;
  const directAppUrl = `${cleanOrigin}/?tenant=${encodeURIComponent(tenant.slug)}`;
  const host = (tenant.custom_domain || `${tenant.slug}.ogaworld.in`).trim().toLowerCase();
  const customDomainUrl = host.startsWith('http') ? host : `https://${host}`;
  return { cleanPathUrl, directAppUrl, customDomainUrl };
}

export const DEFAULT_TENANT: TenantConfig = {
  id: DEFAULT_TENANT_ID,
  slug: 'akshayjewellers',
  shop_code: 'SWARNA DEMO',
  custom_domain: 'akshayjewellers.ogaworld.in',
  company_name: 'Swarna ERP Demo Jewellers',
  headquarters: 'Zaveri Bazaar, Mumbai, Maharashtra',
  huid_license: 'HM-916-MH-4421',
  support_phone: '+91 97672 11065',
  helpline: '8796940259',
  primary_color: '#97144d',
  is_demo: true,
  plan_status: 'Active',
  status: 'Active',
  created_at: '2026-01-01',
};

export const SECOND_SAMPLE_TENANT: TenantConfig = {
  id: 'ten_shreehari',
  slug: 'shreehari',
  shop_code: 'SHREEHARI',
  custom_domain: 'shreehari.ogaworld.in',
  company_name: 'Shree Hari Jewellers',
  headquarters: 'Chauta Bazaar, Surat, Gujarat',
  huid_license: 'HM-916-GJ-2209',
  support_phone: '+91 98251 11220',
  helpline: '9825111220',
  primary_color: '#97144d',
  is_demo: false,
  plan_status: 'Active',
  status: 'Active',
  created_at: '2026-04-01',
};

export const SECOND_SAMPLE_BRANCHES: BranchInfo[] = [
  {
    id: 'surat_hq',
    tenant_id: 'ten_shreehari',
    code: 'SUR-01',
    name: 'Surat Flagship Showroom',
    shortName: 'Surat Flagship',
    city: 'Surat',
    state: 'Gujarat (24)',
    address: 'Ghod Dod Road Diamond Enclave, Surat - 395007',
    gstin: '24AABCS8821K1Z2',
    license: 'HM-916-GJ-2209',
    phone: '+91 98251 11220',
    managerName: 'Harshad Desai',
    email: 'surat@shreeharijewels.in',
    tag: 'Ghod Dod HQ',
    isHeadOffice: true,
    status: 'Active',
  },
  {
    id: 'ahmedabad',
    tenant_id: 'ten_shreehari',
    code: 'AMD-02',
    name: 'Ahmedabad CG Road Branch',
    shortName: 'Ahmedabad CG Road',
    city: 'Ahmedabad',
    state: 'Gujarat (24)',
    address: 'Navrangpura Heritage Plaza, CG Road, Ahmedabad - 380009',
    gstin: '24AABCS8821K1Z2',
    license: 'HM-916-GJ-2290',
    phone: '+91 98252 33440',
    managerName: 'Nidhi Patel',
    email: 'amd@shreeharijewels.in',
    tag: 'CG Road',
    isHeadOffice: false,
    status: 'Active',
  },
];

export const DEFAULT_SEEDED_TENANTS: TenantConfig[] = [DEFAULT_TENANT];

export function slugifyTenantCode(raw: string): string {
  return (raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 32);
}

export function getRegisteredTenants(): TenantConfig[] {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(PLATFORM_TENANTS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as TenantConfig[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Always ensure defaults remain resolvable
          const byId = new Map(DEFAULT_SEEDED_TENANTS.map((t) => [t.id, t]));
          parsed.forEach((t) => {
            if (t?.id) byId.set(t.id, t);
          });
          return Array.from(byId.values());
        }
      }
    }
  } catch {
    // Fallback cleanly to defaults
  }
  return DEFAULT_SEEDED_TENANTS;
}

export function saveRegisteredTenant(tenant: TenantConfig): TenantConfig[] {
  const existing = getRegisteredTenants();
  const idx = existing.findIndex(
    (t) => t.id === tenant.id || t.slug.toLowerCase() === tenant.slug.toLowerCase()
  );
  const next = idx >= 0 ? existing.map((t, i) => (i === idx ? tenant : t)) : [...existing, tenant];
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PLATFORM_TENANTS_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore storage quota issues in SSR/test contexts
  }
  return next;
}

/** One-time purge of legacy pre-seeded demo buyer tenants from browser storage */
export function purgeLegacySampleTenantsOnce(): TenantConfig[] {
  const current = getRegisteredTenants();
  try {
    if (typeof localStorage !== 'undefined' && !localStorage.getItem('swarna_purged_legacy_tenants_v2')) {
      const cleaned = current.filter((t) => t.id !== 'ten_shreehari');
      localStorage.setItem(PLATFORM_TENANTS_KEY, JSON.stringify(cleaned));
      localStorage.setItem('swarna_purged_legacy_tenants_v2', '1');
      if (localStorage.getItem(ACTIVE_TENANT_KEY) === 'ten_shreehari') {
        localStorage.setItem(ACTIVE_TENANT_KEY, DEFAULT_TENANT.id);
      }
      return cleaned;
    }
  } catch {
    // Ignore storage unavailability
  }
  return current;
}

/** Reconciles local tenant directory strictly with live Supabase erp_tenants rows */
export function reconcileRegisteredTenantsWithCloud(cloudTenants: TenantConfig[]): TenantConfig[] {
  const byId = new Map<string, TenantConfig>([[DEFAULT_TENANT.id, DEFAULT_TENANT]]);
  cloudTenants.forEach((t) => {
    if (t?.id) byId.set(t.id, t);
  });
  const next = Array.from(byId.values());
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PLATFORM_TENANTS_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function findTenantByIdentifier(
  identifier: string | null | undefined,
  tenants: TenantConfig[] = getRegisteredTenants()
): TenantConfig | undefined {
  const clean = (identifier || '').trim().toLowerCase();
  if (!clean) return undefined;
  const cleanSub = clean.includes('.') ? clean.split('.')[0] : '';
  return tenants.find(
    (t) =>
      t.id.toLowerCase() === clean ||
      t.slug.toLowerCase() === clean ||
      t.shop_code.toLowerCase() === clean ||
      (cleanSub &&
        !SHARED_PORTAL_SUBDOMAINS.has(cleanSub) &&
        (t.slug.toLowerCase() === cleanSub || t.shop_code.toLowerCase() === cleanSub)) ||
      (t.custom_domain &&
        (t.custom_domain.toLowerCase() === clean ||
          t.custom_domain.split('.')[0].toLowerCase() === clean))
  );
}

/**
 * Resolves the active tenant strictly from:
 * 1) URL query (?tenant=... / ?shop=...)
 * 2) Clean path URL (/akashjewelers or /store/akashjewelers)
 * 3) Dedicated custom hostname / subdomain (e.g. shreehari.ogaworld.in -> ten_shreehari)
 * 4) Selected active tenant persisted for shared portal/localhost URL
 * 5) Default demo tenant (ten_akshay)
 */
export function resolveActiveTenantFromBrowser(
  tenants: TenantConfig[] = getRegisteredTenants()
): { tenant: TenantConfig; lockedByDomain: boolean } {
  if (typeof window !== 'undefined') {
    try {
      const urlParams = new URLSearchParams(window.location.search || '');
      const queryTenant = urlParams.get('tenant') || urlParams.get('shop');
      if (queryTenant) {
        const matched = findTenantByIdentifier(queryTenant, tenants);
        if (matched) return { tenant: matched, lockedByDomain: true };
      }

      const pathTenant = extractTenantSlugFromPath(window.location.pathname);
      if (pathTenant) {
        const matchedByPath = findTenantByIdentifier(pathTenant, tenants);
        if (matchedByPath) return { tenant: matchedByPath, lockedByDomain: true };
      }

      const host = (window.location.hostname || '').trim().toLowerCase();
      if (!isSharedPortalHost(host)) {
        const exactDomain = tenants.find(
          (t) => t.custom_domain && t.custom_domain.toLowerCase() === host
        );
        if (exactDomain) return { tenant: exactDomain, lockedByDomain: true };

        const sub = host.split('.')[0];
        if (sub) {
          const bySub = findTenantByIdentifier(sub, tenants);
          if (bySub) return { tenant: bySub, lockedByDomain: true };
        }
      }
    } catch {
      // Ignore malformed browser URL in test environments
    }
  }

  try {
    if (typeof localStorage !== 'undefined') {
      const savedId = localStorage.getItem(ACTIVE_TENANT_KEY);
      if (savedId) {
        const matched = findTenantByIdentifier(savedId, tenants);
        if (matched) return { tenant: matched, lockedByDomain: false };
      }
    }
  } catch {
    // Ignore storage unavailable
  }

  return { tenant: tenants[0] || DEFAULT_TENANT, lockedByDomain: false };
}

export function detectRequestedUnmatchedTenantIdentifier(
  tenants: TenantConfig[] = getRegisteredTenants()
): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const urlParams = new URLSearchParams(window.location.search || '');
    const queryTenant = (urlParams.get('tenant') || urlParams.get('shop') || '').trim();
    if (queryTenant) {
      const matched = findTenantByIdentifier(queryTenant, tenants);
      return matched ? null : queryTenant;
    }

    const pathTenant = extractTenantSlugFromPath(window.location.pathname);
    if (pathTenant) {
      const matchedByPath = findTenantByIdentifier(pathTenant, tenants);
      return matchedByPath ? null : pathTenant;
    }

    const host = (window.location.hostname || '').trim().toLowerCase();
    if (!isSharedPortalHost(host)) {
      const exactDomain = tenants.find(
        (t) => t.custom_domain && t.custom_domain.toLowerCase() === host
      );
      if (exactDomain) return null;
      const sub = host.split('.')[0];
      if (sub) {
        const bySub = findTenantByIdentifier(sub, tenants);
        if (bySub) return null;
      }
      return host;
    }
  } catch {
    // ignore URL check error
  }
  return null;
}

export function resolveActiveTenantId(): string {
  return resolveActiveTenantFromBrowser().tenant.id;
}

export function resolveActiveTenantProfile(): TenantConfig {
  return resolveActiveTenantFromBrowser().tenant;
}

export function setActiveTenantPreference(tenantId: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ACTIVE_TENANT_KEY, tenantId);
    }
  } catch {
    // Ignore
  }
}

export function getScopedStorageKey(baseKey: string, tenantId?: string): string {
  const resolvedId = (tenantId || resolveActiveTenantId() || DEFAULT_TENANT_ID).trim();
  return `swarna:${resolvedId}:${baseKey}`;
}

export function buildCleanChartOfAccounts(): AccountMaster[] {
  return [
    {
      account_code: 'ACC-CASH-01',
      account_name: 'Showroom Counter Cash A/c',
      account_type: 'Assets',
      account_group: 'Cash-in-Hand',
      opening_balance: 0,
      balance_type: 'Dr',
      card_charges: { card_charges: false, for_customer_pct: 0, for_us_pct: 0 },
    },
    {
      account_code: 'ACC-BANK-01',
      account_name: 'Primary Current Bank A/c',
      account_type: 'Assets',
      account_group: 'Bank Accounts',
      opening_balance: 0,
      balance_type: 'Dr',
      card_charges: { card_charges: true, for_customer_pct: 0, for_us_pct: 0.4 },
    },
    {
      account_code: 'ACC-SALES-01',
      account_name: 'Jewellery Sales Account',
      account_type: 'Income',
      account_group: 'Sales Accounts',
      opening_balance: 0,
      balance_type: 'Cr',
      card_charges: { card_charges: false, for_customer_pct: 0, for_us_pct: 0 },
    },
    {
      account_code: 'ACC-PUR-01',
      account_name: 'Bullion & Ornament Purchases A/c',
      account_type: 'Expense',
      account_group: 'Purchase Accounts',
      opening_balance: 0,
      balance_type: 'Dr',
      card_charges: { card_charges: false, for_customer_pct: 0, for_us_pct: 0 },
    },
    {
      account_code: 'ACC-CGST-OUT',
      account_name: 'Output CGST Payable (1.5%)',
      account_type: 'Liabilities',
      account_group: 'Duties & Taxes',
      opening_balance: 0,
      balance_type: 'Cr',
      card_charges: { card_charges: false, for_customer_pct: 0, for_us_pct: 0 },
    },
    {
      account_code: 'ACC-SGST-OUT',
      account_name: 'Output SGST Payable (1.5%)',
      account_type: 'Liabilities',
      account_group: 'Duties & Taxes',
      opening_balance: 0,
      balance_type: 'Cr',
      card_charges: { card_charges: false, for_customer_pct: 0, for_us_pct: 0 },
    },
  ];
}

export function buildTenantCatalogues(tenant: TenantConfig, branches: BranchInfo[]): ShopCatalogueConfig[] {
  const nowIso = new Date().toISOString();
  return branches.map((b) => ({
    shopId: String(b.id),
    shopSlug: `${tenant.slug}-${slugifyTenantCode(b.city) || b.id}`,
    shopName: `${tenant.company_name} — ${b.shortName || b.name}`,
    city: b.city,
    address: b.address || `${b.city}, India`,
    tagline: b.city ? `${b.city} Hallmarked Showroom` : 'Certified Jewellery',
    salesmanName: b.managerName || 'Showroom Executive',
    salesmanPhone: (b.phone || tenant.support_phone || '').replace(/\D/g, '').slice(-10) || '9820011223',
    enabled: true,
    showPrices: true,
    showWeights: true,
    makingChargePct: 12,
    updatedAt: nowIso,
  }));
}

/**
 * Seeds clean isolated storage + defaults for a freshly onboarded buyer tenant (or second sample tenant).
 * Ensures ZERO leakage of Akshay Jewellers demo data into new paying stores.
 */
export function ensureTenantSeeded(
  tenant: TenantConfig,
  branchesInput: BranchInfo[],
  staffSeed?: ProvisionedStaffSeed[],
  initialSequences?: DocumentSequenceConfig[]
): void {
  if (typeof localStorage === 'undefined' || tenant.is_demo) return;

  const writeIfMissing = (baseKey: string, val: unknown) => {
    const scoped = getScopedStorageKey(baseKey, tenant.id);
    if (localStorage.getItem(scoped) === null) {
      localStorage.setItem(scoped, JSON.stringify(val));
    }
  };

  const taggedBranches = branchesInput.map((b) => ({ ...b, tenant_id: tenant.id }));
  writeIfMissing('erp_branches', taggedBranches);
  writeIfMissing('erp_accounts', buildCleanChartOfAccounts());
  writeIfMissing('erp_customers', []);
  writeIfMissing('erp_vendors', []);
  writeIfMissing('erp_karagirs', []);
  writeIfMissing('erp_orders', []);
  writeIfMissing('erp_purchases', []);
  writeIfMissing('erp_refineries', []);
  writeIfMissing('erp_daybook', []);
  writeIfMissing('erp_daybook_summary', {
    total_cash_opening: 0,
    total_cash_closing: 0,
    bank_opening: 0,
    bank_closing: 0,
  });
  writeIfMissing('erp_debtors', []);
  writeIfMissing('erp_debit_ledger', []);
  writeIfMissing('erp_credit_ledger', []);
  writeIfMissing('erp_sales_invoices', []);
  writeIfMissing('erp_gst_ledger', []);
  writeIfMissing('erp_returns', []);
  writeIfMissing('erp_vendor_orders', []);
  writeIfMissing('erp_vendor_low_stock_notifications', []);
  writeIfMissing('erp_stock', []);
  writeIfMissing('erp_stock_refill', []);
  writeIfMissing('swarna_stock_refill_items', []);
  writeIfMissing('erp_catalogue_shops', buildTenantCatalogues(tenant, taggedBranches));
  writeIfMissing('erp_catalogue_enquiries', []);

  if (staffSeed && staffSeed.length > 0) {
    writeIfMissing('erp_staff_users', staffSeed);
  }
  if (initialSequences && initialSequences.length > 0) {
    writeIfMissing('erp_sequences', initialSequences);
  }
}

export function ensureSecondSampleTenantSeeded(): void {
  if (typeof localStorage === 'undefined') return;
  saveRegisteredTenant(DEFAULT_TENANT);
  saveRegisteredTenant(SECOND_SAMPLE_TENANT);

  const staff: ProvisionedStaffSeed[] = [
    {
      code: 'OWNER-01',
      name: 'Harshad Desai',
      role: 'Owner',
      branch: 'Surat Flagship Showroom (HM-916-GJ-2209)',
      branchId: 'all',
      password: 'admin123',
      email: 'harshad@shreeharijewels.in',
      phone: '+91 98251 11220',
      status: 'Active',
      lastActive: 'Owner',
      isOwner: true,
      tenant_id: SECOND_SAMPLE_TENANT.id,
    },
    {
      code: 'CASH-01',
      name: 'Nidhi Patel',
      role: 'Cashier',
      branch: 'Surat Flagship Showroom (HM-916-GJ-2209)',
      branchId: 'surat_hq',
      password: 'demo123',
      email: 'nidhi@shreeharijewels.in',
      phone: '+91 98252 33440',
      status: 'Active',
      lastActive: 'Counter 1',
      isOwner: false,
      tenant_id: SECOND_SAMPLE_TENANT.id,
    },
  ];
  ensureTenantSeeded(SECOND_SAMPLE_TENANT, SECOND_SAMPLE_BRANCHES, staff);
}

export function buildDefaultBranchSequences(
  tenantId: string,
  branches: BranchInfo[],
  startingInvoiceNo = 0,
  fy = '26-27'
): DocumentSequenceConfig[] {
  const nowIso = new Date().toISOString();
  const startOffset = Math.max(0, Number(startingInvoiceNo) || 0);
  const seqs: DocumentSequenceConfig[] = [];
  branches.forEach((b) => {
    const bId = String(b.id);
    const bCode = String(b.code || 'HO').toUpperCase();
    seqs.push(
      {
        id: `${tenantId}::${bId}::SALE_INV::${fy}`,
        tenant_id: tenantId,
        scope_branch_id: bId,
        doc_type: 'SALE_INV',
        fy,
        prefix: `INV/${bCode}/${fy}/`,
        last_number: startOffset,
        padding_digits: 4,
        updated_at: nowIso,
      },
      {
        id: `${tenantId}::${bId}::ESTIMATE::${fy}`,
        tenant_id: tenantId,
        scope_branch_id: bId,
        doc_type: 'ESTIMATE',
        fy,
        prefix: `EST/${bCode}/${fy}/`,
        last_number: 0,
        padding_digits: 4,
        updated_at: nowIso,
      },
      {
        id: `${tenantId}::${bId}::ORDER::${fy}`,
        tenant_id: tenantId,
        scope_branch_id: bId,
        doc_type: 'ORDER',
        fy,
        prefix: `ORD/${bCode}/${fy}/`,
        last_number: 0,
        padding_digits: 4,
        updated_at: nowIso,
      },
      {
        id: `${tenantId}::${bId}::PURCHASE::${fy}`,
        tenant_id: tenantId,
        scope_branch_id: bId,
        doc_type: 'PURCHASE',
        fy,
        prefix: `PUR/${bCode}/${fy}/`,
        last_number: 0,
        padding_digits: 4,
        updated_at: nowIso,
      },
      {
        id: `${tenantId}::${bId}::VENDOR_PO::${fy}`,
        tenant_id: tenantId,
        scope_branch_id: bId,
        doc_type: 'VENDOR_PO',
        fy,
        prefix: `PO/${bCode}/${fy}/`,
        last_number: 0,
        padding_digits: 4,
        updated_at: nowIso,
      }
    );
  });
  return seqs;
}

/**
 * Provisions a brand-new paying jewellery tenant with multiple branches, clean accounting defaults,
 * Owner login credentials, and zero demo data contamination.
 */
export function provisionNewTenantBuyer(input: NewTenantOnboardingInput): {
  tenant: TenantConfig;
  branches: BranchInfo[];
  ownerUser: ProvisionedStaffSeed;
  initialSequences: DocumentSequenceConfig[];
} {
  const cleanSlug = slugifyTenantCode(input.slug || input.shop_code || input.company_name) || `shop${Date.now()}`;
  const cleanShopCode = (input.shop_code || cleanSlug).trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const tenantId = `ten_${cleanSlug}_${String(Date.now()).slice(-4)}`;
  const nowIso = new Date().toISOString().slice(0, 10);

  const ownerCode = (input.owner_code || 'OWNER-01').trim().toUpperCase();
  const normalizedCustomDomain = input.custom_domain
    ? input.custom_domain
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, '')
        .replace(/\/+$/, '')
    : undefined;
  const tenant: TenantConfig = {
    id: tenantId,
    slug: cleanSlug,
    shop_code: cleanShopCode,
    custom_domain: normalizedCustomDomain,
    company_name: input.company_name.trim(),
    headquarters: input.headquarters.trim() || input.branches[0]?.city || 'India',
    huid_license: input.huid_license.trim().toUpperCase() || 'HM-916-REG-01',
    support_phone: input.support_phone.trim(),
    primary_color: '#97144d',
    is_demo: false,
    plan_status: 'Active',
    plan_name: input.plan_name?.trim() || 'Enterprise Multi-Branch',
    owner_name: input.owner_name.trim(),
    owner_code: ownerCode,
    sale_date: nowIso,
    sale_amount: typeof input.sale_amount === 'number' && !Number.isNaN(input.sale_amount) ? input.sale_amount : undefined,
    sold_notes: input.sold_notes?.trim() || undefined,
    status: 'Active',
    created_at: nowIso,
  };

  const branches: BranchInfo[] = input.branches.map((b, idx) => {
    const cleanBrSlug = slugifyTenantCode(b.city || b.code || `br${idx + 1}`) || `br${idx + 1}`;
    const brId = `${cleanSlug}_${cleanBrSlug}_${idx + 1}`;
    const brCode = (b.code || `${cleanBrSlug.slice(0, 3).toUpperCase()}-${String(idx + 1).padStart(2, '0')}`).toUpperCase();
    return {
      id: brId,
      tenant_id: tenantId,
      code: brCode,
      name: b.name.trim(),
      shortName: b.name.trim().length > 26 ? `${b.city.trim()} (${brCode})` : b.name.trim(),
      city: b.city.trim(),
      state: b.state || 'Maharashtra (27)',
      address: b.address.trim(),
      gstin: b.gstin.trim().toUpperCase(),
      license: b.license.trim().toUpperCase(),
      phone: b.phone.trim(),
      managerName: b.managerName.trim() || input.owner_name.trim(),
      tag: b.city.trim(),
      isHeadOffice: idx === 0,
      status: 'Active',
    };
  });

  const ownerUser: ProvisionedStaffSeed = {
    code: ownerCode,
    name: input.owner_name.trim(),
    role: 'Owner',
    branch: `${branches[0]?.name || tenant.company_name} (${branches[0]?.license || tenant.huid_license})`,
    branchId: 'all',
    password: input.owner_password.trim() || 'admin123',
    email: input.owner_email?.trim(),
    phone: input.support_phone.trim(),
    status: 'Active',
    lastActive: 'Just Onboarded',
    isOwner: true,
    tenant_id: tenantId,
  };

  const startOffset = Math.max(0, Number(input.starting_invoice_no) || 0);
  const initialSeqs = buildDefaultBranchSequences(tenantId, branches, startOffset);

  saveRegisteredTenant(tenant);
  ensureTenantSeeded(tenant, branches, [ownerUser], initialSeqs);

  return { tenant, branches, ownerUser, initialSequences: initialSeqs };
}
