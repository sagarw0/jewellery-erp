import { createClient } from '@supabase/supabase-js';
import {
  AccountMaster,
  BranchInfo,
  CustomerRecord,
  DayBookEntry,
  DocumentSequenceConfig,
  Karagir,
  NewOrderBookingRecord,
  PartnerChatMessage,
  PurchaseRecord,
  SequenceDocumentType,
  StockItem,
  TenantConfig,
  UserRole,
  Vendor,
  VendorLowStockNotification,
  VendorOrderRecord,
} from '../types/erp';
import { resolveActiveTenantId } from '../utils/tenantEngine';

const env = (import.meta as any).env || {};
const supabaseUrl = env.VITE_SUPABASE_URL || 'https://fbmbvnvnfypkkrpslnag.supabase.co';
const supabaseAnonKey = env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_ciV3Ijfe0jlyaqZRZlRebQ_igT0K8EK';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export const checkSupabaseConnection = async (): Promise<{ connected: boolean; message: string }> => {
  try {
    const { error } = await supabase.from('erp_accounts').select('account_code').limit(1);
    if (error) {
      if (error.code === '42P01' || error.message.includes('relation "public.erp_accounts" does not exist')) {
        return {
          connected: true,
          message: 'Connected to Supabase! (Tables need to be created via SQL Editor)',
        };
      }
      return { connected: false, message: error.message };
    }
    return { connected: true, message: 'Connected to Live Cloud Database' };
  } catch (err: any) {
    return { connected: false, message: err?.message || 'Connection failed' };
  }
};

// ----------------------------------------------------
// Tenant-Scoped Cloud Data Services
// ----------------------------------------------------

export const cloudService = {
  // Tenants & Dynamic Branches
  async getTenantLookupWithDiag(
    domainOrSlug: string
  ): Promise<{ tenant: TenantConfig | null; error?: string; count?: number; knownCodes?: string[] }> {
    try {
      const clean = domainOrSlug
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, '')
        .replace(/\/+$/, '');
      if (!clean) return { tenant: null, error: 'Empty store identifier' };

      const { data, error } = await supabase
        .from('erp_tenants')
        .select('*')
        .order('created_at', { ascending: true });

      if (error) {
        return { tenant: null, error: `Supabase error (${error.code || 'DB'}): ${error.message}` };
      }
      const rows = (data || []) as TenantConfig[];
      const cleanSub = clean.includes('.') ? clean.split('.')[0] : clean;
      const matched =
        rows.find((t) => {
          const dom = (t.custom_domain || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, '');
          const domSub = dom.includes('.') ? dom.split('.')[0] : dom;
          return (
            t.id.toLowerCase() === clean ||
            t.slug.toLowerCase() === clean ||
            t.shop_code.toLowerCase() === clean ||
            (dom && dom === clean) ||
            (cleanSub && (t.slug.toLowerCase() === cleanSub || t.shop_code.toLowerCase() === cleanSub || domSub === cleanSub))
          );
        }) || null;

      return {
        tenant: matched,
        count: rows.length,
        knownCodes: rows.map((r) => r.custom_domain || r.slug || r.shop_code),
      };
    } catch (err: any) {
      return { tenant: null, error: err?.message || 'Network or Supabase unreachable' };
    }
  },

  async getTenantByDomainOrSlug(domainOrSlug: string): Promise<TenantConfig | null> {
    const res = await this.getTenantLookupWithDiag(domainOrSlug);
    return res.tenant;
  },

  async listAllTenants(): Promise<TenantConfig[] | null> {
    try {
      const { data, error } = await supabase
        .from('erp_tenants')
        .select('*')
        .order('created_at', { ascending: true });
      if (error || !data) return null;
      return data as TenantConfig[];
    } catch {
      return null;
    }
  },

  async saveTenant(tenant: TenantConfig): Promise<boolean> {
    const res = await this.saveTenantWithResult(tenant);
    return res.ok;
  },

  async saveTenantWithResult(tenant: TenantConfig): Promise<{ ok: boolean; error?: string }> {
    const cleanDomain = tenant.custom_domain
      ? tenant.custom_domain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, '')
      : null;
    try {
      const { error } = await supabase.from('erp_tenants').upsert(
        {
          id: tenant.id,
          slug: tenant.slug,
          shop_code: tenant.shop_code,
          custom_domain: cleanDomain,
          company_name: tenant.company_name,
          headquarters: tenant.headquarters || '',
          huid_license: tenant.huid_license || '',
          support_phone: tenant.support_phone || '',
          primary_color: tenant.primary_color || '#97144d',
          is_demo: Boolean(tenant.is_demo),
          plan_status: tenant.plan_status || 'Active',
          plan_name: tenant.plan_name || null,
          owner_name: tenant.owner_name || null,
          owner_code: tenant.owner_code || null,
          sale_date: tenant.sale_date || null,
          sale_amount: typeof tenant.sale_amount === 'number' ? tenant.sale_amount : null,
          sold_notes: tenant.sold_notes || null,
          status: tenant.status || 'Active',
        },
        { onConflict: 'id' }
      );
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Network or Supabase unreachable' };
    }
  },

  async syncTenantBundleToCloud(bundle: {
    tenant: TenantConfig;
    branches: BranchInfo[];
    staffUsers: Array<{
      code: string;
      name: string;
      role: UserRole;
      branchId: string;
      password?: string;
      email?: string;
      phone?: string;
      status?: string;
      isOwner?: boolean;
      tenant_id?: string;
    }>;
    accounts?: AccountMaster[];
    sequences?: DocumentSequenceConfig[];
  }): Promise<{ ok: boolean; error?: string }> {
    const tRes = await this.saveTenantWithResult(bundle.tenant);
    if (!tRes.ok) {
      return { ok: false, error: tRes.error || 'Failed writing erp_tenants (check database/sql/supabase_schema.sql)' };
    }
    for (const b of bundle.branches) {
      const bRes = await this.saveBranchWithResult(b, bundle.tenant.id);
      if (!bRes.ok) {
        return {
          ok: false,
          error: `Tenant saved, but branch "${b.code}" failed writing erp_branches: ${bRes.error || 'Unknown DB error'}`,
        };
      }
    }
    for (const su of bundle.staffUsers) {
      const sRes = await this.saveStaffUserWithResult(su, bundle.tenant.id);
      if (!sRes.ok) {
        return {
          ok: false,
          error: `Branches saved, but staff "${su.code}" failed writing erp_staff_users: ${sRes.error || 'Unknown DB error'}`,
        };
      }
    }
    if (bundle.accounts && bundle.accounts.length > 0) {
      for (const acc of bundle.accounts) {
        const aOk = await this.saveAccount(acc, bundle.tenant.id);
        if (!aOk) {
          return {
            ok: false,
            error: `Staff saved, but account "${acc.account_code}" failed writing erp_accounts.`,
          };
        }
      }
    }
    if (bundle.sequences && bundle.sequences.length > 0) {
      for (const seq of bundle.sequences) {
        const seqRes = await this.saveSequenceWithResult(seq, bundle.tenant.id);
        if (!seqRes.ok) {
          return {
            ok: false,
            error: `Store synced, but sequence "${seq.doc_type}" failed writing erp_sequences: ${seqRes.error || 'Unknown DB error'}`,
          };
        }
      }
    }
    return { ok: true };
  },

  async getSequences(tenantId: string = resolveActiveTenantId()): Promise<DocumentSequenceConfig[] | null> {
    try {
      const { data, error } = await supabase
        .from('erp_sequences')
        .select('*')
        .eq('tenant_id', tenantId);
      if (error || !data || data.length === 0) return null;
      return data.map((d: any) => ({
        id: `${d.tenant_id}::${d.scope_branch_id}::${d.doc_type}::${d.fy}`,
        tenant_id: d.tenant_id,
        scope_branch_id: d.scope_branch_id,
        doc_type: d.doc_type as SequenceDocumentType,
        fy: d.fy,
        prefix: d.prefix,
        last_number: Number(d.last_number || 0),
        padding_digits: Number(d.padding_digits || 4),
        updated_at: d.updated_at || new Date().toISOString(),
      }));
    } catch {
      return null;
    }
  },

  async saveSequenceWithResult(
    seq: DocumentSequenceConfig,
    tenantId: string = resolveActiveTenantId()
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      const tId = seq.tenant_id || tenantId;
      const { error } = await supabase.from('erp_sequences').upsert(
        {
          tenant_id: tId,
          scope_branch_id: seq.scope_branch_id || 'ALL',
          doc_type: seq.doc_type,
          fy: seq.fy || '*',
          prefix: seq.prefix,
          last_number: Number(seq.last_number || 0),
          padding_digits: Number(seq.padding_digits || 4),
          updated_at: seq.updated_at || new Date().toISOString(),
        },
        { onConflict: 'tenant_id,scope_branch_id,doc_type,fy' }
      );
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Sequence save failed' };
    }
  },

  async getBranches(tenantId: string = resolveActiveTenantId()): Promise<BranchInfo[] | null> {
    try {
      const { data, error } = await supabase
        .from('erp_branches')
        .select('*')
        .eq('tenant_id', tenantId);
      if (error || !data || data.length === 0) return null;
      return data.map((d: any) => ({
        id: d.id,
        tenant_id: d.tenant_id,
        code: d.branch_code || d.code,
        name: d.name,
        shortName: d.short_name || d.name,
        city: d.city,
        state: d.state || 'Maharashtra (27)',
        address: d.address || '',
        gstin: d.gstin || '',
        license: d.license || '',
        phone: d.phone || '',
        managerName: d.manager_name || '',
        email: d.email,
        tag: d.tag,
        isHeadOffice: Boolean(d.is_head_office),
        status: d.status || 'Active',
      }));
    } catch {
      return null;
    }
  },

  async saveBranchWithResult(
    branch: BranchInfo,
    tenantId: string = resolveActiveTenantId()
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      const { error } = await supabase.from('erp_branches').upsert({
        id: String(branch.id),
        tenant_id: branch.tenant_id || tenantId,
        branch_code: branch.code,
        name: branch.name,
        short_name: branch.shortName || branch.name,
        city: branch.city,
        state: branch.state,
        address: branch.address || '',
        gstin: branch.gstin || '',
        license: branch.license || '',
        phone: branch.phone || '',
        manager_name: branch.managerName || '',
        email: branch.email || '',
        tag: branch.tag || '',
        is_head_office: Boolean(branch.isHeadOffice),
        status: branch.status || 'Active',
      }, { onConflict: 'id' });
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Branch save failed' };
    }
  },

  async saveBranch(branch: BranchInfo, tenantId: string = resolveActiveTenantId()): Promise<boolean> {
    const res = await this.saveBranchWithResult(branch, tenantId);
    return res.ok;
  },

  // Atomic PostgreSQL Sequence RPC Allocator
  async allocateNextDocNumberCloud(
    tenantId: string,
    branchId: string,
    docType: SequenceDocumentType,
    fy: string,
    defaultPrefix: string,
    padding = 4
  ): Promise<string | null> {
    try {
      const { data, error } = await supabase.rpc('allocate_next_doc_number', {
        p_tenant_id: tenantId,
        p_branch_id: branchId || 'ALL',
        p_doc_type: docType,
        p_fy: fy || '*',
        p_default_prefix: defaultPrefix,
        p_padding: padding,
      });
      if (error || !data) return null;
      return String(data);
    } catch {
      return null;
    }
  },

  // Accounts
  async getAccounts(tenantId: string = resolveActiveTenantId()): Promise<AccountMaster[] | null> {
    try {
      const { data, error } = await supabase
        .from('erp_accounts')
        .select('*')
        .eq('tenant_id', tenantId);
      if (error || !data || data.length === 0) return null;
      return data.map((d: any) => ({
        account_code: d.account_code,
        account_name: d.account_name,
        account_type: d.account_type,
        account_group: d.account_group,
        opening_balance: Number(d.opening_balance),
        balance_type: d.balance_type || 'Dr',
        card_charges: d.card_charges || { card_charges: false, for_customer_pct: 0, for_us_pct: 0 },
        phone: d.phone,
        area: d.area,
      }));
    } catch {
      return null;
    }
  },

  async saveAccount(account: AccountMaster, tenantId: string = resolveActiveTenantId()): Promise<boolean> {
    try {
      const { error } = await supabase.from('erp_accounts').upsert({
        tenant_id: tenantId,
        account_code: account.account_code,
        account_name: account.account_name,
        account_type: account.account_type,
        account_group: account.account_group,
        opening_balance: account.opening_balance,
        balance_type: account.balance_type,
        card_charges: account.card_charges,
        phone: account.phone || '',
        area: account.area || '',
      }, { onConflict: 'tenant_id,account_code' });
      return !error;
    } catch {
      return false;
    }
  },

  // Vendors / Suppliers (Company-level KYC + Branch Access Matrix)
  async getVendors(tenantId: string = resolveActiveTenantId()): Promise<Vendor[] | null> {
    try {
      const { data, error } = await supabase
        .from('erp_vendors')
        .select('*')
        .eq('tenant_id', tenantId);
      if (error || !data || data.length === 0) return null;
      return data.map((d: any) => ({
        id: d.id,
        tenant_id: d.tenant_id || tenantId,
        vendor_code: d.vendor_code,
        vendor_name: d.vendor_name,
        contact_person: d.contact_person,
        phone: d.phone,
        email: d.email,
        gstin: d.gstin,
        pan_no: d.pan_no,
        city: d.city,
        state: d.state,
        address: d.address,
        pincode: d.pincode,
        vendor_type: d.vendor_type,
        bank_name: d.bank_name,
        bank_account_no: d.bank_account_no,
        ifsc_code: d.ifsc_code,
        branch_name: d.branch_name,
        onboarded_branch_id: d.onboarded_branch_id || 'mumbai',
        onboarded_branch_name: d.onboarded_branch_name,
        allowed_branch_ids: Array.isArray(d.allowed_branch_ids)
          ? d.allowed_branch_ids
          : [d.onboarded_branch_id || 'mumbai'],
        portal_access_enabled: d.portal_access_enabled !== false,
        portal_pin: d.portal_pin,
        credit_limit: Number(d.credit_limit || 0),
        credit_days: Number(d.credit_days || 0),
        opening_balance_gold_fine_gm: Number(d.opening_balance_gold_fine_gm || 0),
        opening_balance_silver_fine_gm: Number(d.opening_balance_silver_fine_gm || 0),
        opening_balance_cash: Number(d.opening_balance_cash || 0),
        balance_type: d.balance_type || 'Cr',
        status: d.status || 'Active',
        notes: d.notes,
        created_at: d.created_at,
      }));
    } catch {
      return null;
    }
  },

  async saveVendor(vendor: Vendor, tenantId: string = resolveActiveTenantId()): Promise<boolean> {
    try {
      const tId = vendor.tenant_id || tenantId;
      const { error } = await supabase.from('erp_vendors').upsert({
        id: vendor.id,
        tenant_id: tId,
        vendor_code: vendor.vendor_code,
        vendor_name: vendor.vendor_name,
        contact_person: vendor.contact_person || '',
        phone: vendor.phone || '',
        email: vendor.email || '',
        gstin: vendor.gstin || '',
        pan_no: vendor.pan_no || '',
        city: vendor.city || '',
        state: vendor.state || '',
        address: vendor.address || '',
        vendor_type: vendor.vendor_type,
        onboarded_branch_id: vendor.onboarded_branch_id || 'mumbai',
        onboarded_branch_name: vendor.onboarded_branch_name || '',
        allowed_branch_ids:
          vendor.allowed_branch_ids && vendor.allowed_branch_ids.length > 0
            ? vendor.allowed_branch_ids.map(String)
            : [String(vendor.onboarded_branch_id || 'mumbai')],
        portal_access_enabled: vendor.portal_access_enabled !== false,
        portal_pin: vendor.portal_pin || '',
        opening_balance_gold_fine_gm: vendor.opening_balance_gold_fine_gm || 0,
        opening_balance_silver_fine_gm: vendor.opening_balance_silver_fine_gm || 0,
        opening_balance_cash: vendor.opening_balance_cash || 0,
        balance_type: vendor.balance_type,
        status: vendor.status,
      }, { onConflict: 'id' });
      return !error;
    } catch {
      return false;
    }
  },

  async deleteVendor(id: string): Promise<boolean> {
    try {
      const { error } = await supabase.from('erp_vendors').delete().eq('id', id);
      return !error;
    } catch {
      return false;
    }
  },

  // Vendor Purchase Orders (Branch-Scoped)
  async saveVendorOrder(po: VendorOrderRecord, tenantId: string = resolveActiveTenantId()): Promise<boolean> {
    try {
      const { error } = await supabase.from('erp_vendor_orders').upsert({
        id: po.id,
        tenant_id: po.tenant_id || tenantId,
        branch_id: po.branch_id || 'mumbai',
        branch_name: po.branch_name || '',
        branch_gstin: po.branch_gstin || '',
        po_no: po.po_no,
        po_date: po.po_date,
        expected_date: po.expected_date || null,
        vendor_id: po.vendor_id,
        vendor_code: po.vendor_code,
        vendor_name: po.vendor_name,
        vendor_phone: po.vendor_phone || '',
        item_name: po.item_name,
        category: po.category,
        qty: po.qty,
        gross_wt: po.gross_wt,
        purity: po.purity,
        expected_rate: po.expected_rate,
        estimated_amount: po.estimated_amount,
        status: po.status,
        vendor_dispatched_wt: po.vendor_dispatched_wt ?? null,
        dispatched_net_wt: po.dispatched_net_wt ?? null,
        vendor_invoice_no: po.vendor_invoice_no || '',
        courier_awb: po.courier_awb || '',
        vendor_notes: po.vendor_notes || '',
        linked_purchase_invoice_no: po.linked_purchase_invoice_no || '',
      }, { onConflict: 'id' });
      return !error;
    } catch {
      return false;
    }
  },

  // Karagirs / Goldsmiths / Makers
  async getKaragirs(tenantId: string = resolveActiveTenantId()): Promise<Karagir[] | null> {
    try {
      const { data, error } = await supabase
        .from('erp_karagirs')
        .select('*')
        .eq('tenant_id', tenantId);
      if (error || !data || data.length === 0) return null;
      return data.map((d: any) => ({
        id: d.id,
        karagir_code: d.karagir_code,
        karagir_name: d.karagir_name || d.name,
        contact_person: d.contact_person,
        phone: d.phone,
        email: d.email,
        specialty: d.specialty || d.specialization,
        workshop_name: d.workshop_name,
        address: d.address,
        city: d.city,
        state: d.state,
        pincode: d.pincode,
        pan_no: d.pan_no,
        gstin: d.gstin,
        default_making_rate_per_gm: Number(d.default_making_rate_per_gm || 0),
        default_wastage_pct: Number(d.default_wastage_pct || 0),
        opening_balance_gold_fine_gm: Number(d.opening_balance_gold_fine_gm || 0),
        opening_balance_silver_fine_gm: Number(d.opening_balance_silver_fine_gm || 0),
        opening_balance_cash: Number(d.opening_balance_cash || 0),
        balance_type: d.balance_type || 'Cr',
        bank_name: d.bank_name,
        bank_account_no: d.bank_account_no,
        ifsc_code: d.ifsc_code,
        branch_name: d.branch_name,
        active_jobs_count: Number(d.active_jobs_count || 0),
        status: d.status || 'Active',
        notes: d.notes,
        created_at: d.created_at,
      }));
    } catch {
      return null;
    }
  },

  async saveKaragir(karagir: Karagir, tenantId: string = resolveActiveTenantId()): Promise<boolean> {
    try {
      const { error } = await supabase.from('erp_karagirs').upsert({
        id: karagir.id,
        tenant_id: tenantId,
        karagir_code: karagir.karagir_code,
        karagir_name: karagir.karagir_name,
        contact_person: karagir.contact_person || '',
        phone: karagir.phone || '',
        email: karagir.email || '',
        specialty: karagir.specialty,
        workshop_name: karagir.workshop_name || '',
        address: karagir.address || '',
        city: karagir.city || '',
        state: karagir.state || '',
        pincode: karagir.pincode || '',
        pan_no: karagir.pan_no || '',
        gstin: karagir.gstin || '',
        default_making_rate_per_gm: karagir.default_making_rate_per_gm || 0,
        default_wastage_pct: karagir.default_wastage_pct || 0,
        opening_balance_gold_fine_gm: karagir.opening_balance_gold_fine_gm || 0,
        opening_balance_silver_fine_gm: karagir.opening_balance_silver_fine_gm || 0,
        opening_balance_cash: karagir.opening_balance_cash || 0,
        balance_type: karagir.balance_type,
        bank_name: karagir.bank_name || '',
        bank_account_no: karagir.bank_account_no || '',
        ifsc_code: karagir.ifsc_code || '',
        branch_name: karagir.branch_name || '',
        active_jobs_count: karagir.active_jobs_count || 0,
        status: karagir.status,
        notes: karagir.notes || '',
      }, { onConflict: 'id' });
      return !error;
    } catch {
      return false;
    }
  },

  async deleteKaragir(id: string): Promise<boolean> {
    try {
      const { error } = await supabase.from('erp_karagirs').delete().eq('id', id);
      return !error;
    } catch {
      return false;
    }
  },

  // Orders
  async getOrders(tenantId: string = resolveActiveTenantId()): Promise<NewOrderBookingRecord[] | null> {
    try {
      const { data, error } = await supabase
        .from('erp_orders')
        .select('*')
        .eq('tenant_id', tenantId)
        .order('created_at', { ascending: false });
      if (error || !data || data.length === 0) return null;
      return data.map((d: any) => ({
        id: d.id,
        branch_id: d.branch_id,
        order_no: d.order_no,
        header: d.header,
        items: d.items,
        payment: d.payment,
        status: d.status,
        created_at: d.created_at,
      }));
    } catch {
      return null;
    }
  },

  async saveOrder(order: NewOrderBookingRecord, tenantId: string = resolveActiveTenantId()): Promise<boolean> {
    try {
      const { error } = await supabase.from('erp_orders').upsert({
        id: order.id,
        tenant_id: tenantId,
        branch_id: order.branch_id || 'mumbai',
        order_no: order.order_no,
        header: order.header,
        items: order.items,
        payment: order.payment,
        status: order.status,
        created_at: order.created_at || new Date().toISOString(),
      }, { onConflict: 'id' });
      return !error;
    } catch {
      return false;
    }
  },

  // Purchases
  async getPurchases(tenantId: string = resolveActiveTenantId()): Promise<PurchaseRecord[] | null> {
    try {
      const { data, error } = await supabase
        .from('erp_purchases')
        .select('*')
        .eq('tenant_id', tenantId);
      if (error || !data || data.length === 0) return null;
      return data.map((d: any) => ({
        id: d.id,
        branch_id: d.branch_id,
        header: d.header,
        items: d.items,
        payment: d.payment,
        created_at: d.created_at,
      }));
    } catch {
      return null;
    }
  },

  async savePurchase(purchase: PurchaseRecord, tenantId: string = resolveActiveTenantId()): Promise<boolean> {
    try {
      const { error } = await supabase.from('erp_purchases').upsert({
        id: purchase.id,
        tenant_id: tenantId,
        branch_id: purchase.branch_id || 'mumbai',
        header: purchase.header,
        items: purchase.items,
        payment: purchase.payment,
        created_at: purchase.created_at || new Date().toISOString(),
      }, { onConflict: 'id' });
      return !error;
    } catch {
      return false;
    }
  },

  // Stock
  async getStock(tenantId: string = resolveActiveTenantId()): Promise<StockItem[] | null> {
    try {
      const { data, error } = await supabase
        .from('erp_stock')
        .select('*')
        .eq('tenant_id', tenantId);
      if (error || !data || data.length === 0) return null;
      return data.map((d: any) => ({
        id: d.id,
        branch_id: d.branch_id,
        item_name: d.item_name,
        qty: Number(d.qty),
        gross_wt: Number(d.gross_wt),
        net_wt: Number(d.net_wt),
        fine_wt: Number(d.fine_wt),
        purity: Number(d.purity),
        category: d.category,
        tag_no: d.tag_no,
        is_urd: Boolean(d.is_urd),
        rate_per_gm: Number(d.rate_per_gm),
        total_value: Number(d.total_value),
      }));
    } catch {
      return null;
    }
  },

  async saveStockItem(item: StockItem, tenantId: string = resolveActiveTenantId()): Promise<boolean> {
    try {
      const { error } = await supabase.from('erp_stock').upsert({
        id: item.id,
        tenant_id: tenantId,
        branch_id: item.branch_id || 'mumbai',
        item_name: item.item_name,
        qty: item.qty,
        gross_wt: item.gross_wt,
        net_wt: item.net_wt,
        fine_wt: item.fine_wt,
        purity: item.purity,
        category: item.category,
        tag_no: item.tag_no || '',
        is_urd: item.is_urd,
        rate_per_gm: item.rate_per_gm,
        total_value: item.total_value,
      }, { onConflict: 'id' });
      return !error;
    } catch {
      return false;
    }
  },

  // DayBook
  async getDayBook(tenantId: string = resolveActiveTenantId()): Promise<DayBookEntry[] | null> {
    try {
      const { data, error } = await supabase
        .from('erp_daybook')
        .select('*')
        .eq('tenant_id', tenantId)
        .order('date', { ascending: false });
      if (error || !data || data.length === 0) return null;
      return data.map((d: any) => ({
        id: d.id,
        branch_id: d.branch_id,
        invoice_type: d.invoice_type,
        invoice_no: d.invoice_no,
        total_amt: Number(d.total_amt),
        urd_amt: Number(d.urd_amt),
        net_amt: Number(d.net_amt),
        cash_received: Number(d.cash_received),
        cash_payment: Number(d.cash_payment),
        bank_received: Number(d.bank_received),
        bank_payment: Number(d.bank_payment),
        date: d.date,
        details: d.details,
        total_amt_without_disc: Number(d.total_amt_without_disc),
      }));
    } catch {
      return null;
    }
  },

  async saveDayBookEntry(entry: DayBookEntry, tenantId: string = resolveActiveTenantId()): Promise<boolean> {
    try {
      const { error } = await supabase.from('erp_daybook').upsert({
        id: entry.id,
        tenant_id: tenantId,
        branch_id: entry.branch_id || 'mumbai',
        invoice_type: entry.invoice_type,
        invoice_no: entry.invoice_no,
        total_amt: entry.total_amt,
        urd_amt: entry.urd_amt,
        net_amt: entry.net_amt,
        cash_received: entry.cash_received,
        cash_payment: entry.cash_payment,
        bank_received: entry.bank_received,
        bank_payment: entry.bank_payment,
        date: entry.date,
        details: entry.details,
        total_amt_without_disc: entry.total_amt_without_disc,
      }, { onConflict: 'id' });
      return !error;
    } catch {
      return false;
    }
  },

  // Customers Master
  async getCustomers(tenantId: string = resolveActiveTenantId()): Promise<CustomerRecord[] | null> {
    try {
      const { data, error } = await supabase
        .from('erp_customers')
        .select('*')
        .eq('tenant_id', tenantId);
      if (error || !data || data.length === 0) return null;
      return data.map((d: any) => ({
        id: d.id,
        branch_id: d.branch_id,
        customer_code: d.customer_code,
        customer_name: d.customer_name,
        phone: d.phone,
        alternate_phone: d.alternate_phone || '',
        dob: d.dob || '',
        anniversary_date: d.anniversary_date || '',
        city: d.city || '',
        state: d.state || 'Maharashtra (27)',
        address: d.address || '',
        gstin: d.gstin || '',
        pan_no: d.pan_no || '',
        referred_by_code: d.referred_by_code || '',
        referred_by_name: d.referred_by_name || '',
        referred_by_phone: d.referred_by_phone || '',
        opening_balance: Number(d.opening_balance || 0),
        balance_type: d.balance_type || 'Dr',
        pending_wt: Number(d.pending_wt || 0),
        status: d.status || 'Active',
        created_at: d.created_at,
      }));
    } catch {
      return null;
    }
  },

  async saveCustomer(customer: CustomerRecord, tenantId: string = resolveActiveTenantId()): Promise<boolean> {
    try {
      const { error } = await supabase.from('erp_customers').upsert({
        id: customer.id,
        tenant_id: tenantId,
        branch_id: customer.branch_id || 'mumbai',
        customer_code: customer.customer_code,
        customer_name: customer.customer_name,
        phone: customer.phone,
        alternate_phone: customer.alternate_phone || '',
        dob: customer.dob || null,
        anniversary_date: customer.anniversary_date || null,
        city: customer.city || '',
        state: customer.state || 'Maharashtra (27)',
        address: customer.address || '',
        gstin: customer.gstin || '',
        pan_no: customer.pan_no || '',
        referred_by_code: customer.referred_by_code || '',
        referred_by_name: customer.referred_by_name || '',
        referred_by_phone: customer.referred_by_phone || '',
        opening_balance: customer.opening_balance || 0,
        balance_type: customer.balance_type || 'Dr',
        pending_wt: customer.pending_wt || 0,
        status: customer.status || 'Active',
      }, { onConflict: 'tenant_id,customer_code' });
      return !error;
    } catch {
      return false;
    }
  },

  async deleteCustomer(idOrCode: string, tenantId: string = resolveActiveTenantId()): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('erp_customers')
        .delete()
        .eq('tenant_id', tenantId)
        .or(`id.eq.${idOrCode},customer_code.eq.${idOrCode}`);
      return !error;
    } catch {
      return false;
    }
  },

  // Vendor Low Stock Notifications (Branch-Scoped)
  async saveVendorNotification(
    notif: VendorLowStockNotification,
    tenantId: string = resolveActiveTenantId()
  ): Promise<boolean> {
    try {
      const { error } = await supabase.from('erp_vendor_notifications').upsert({
        ...notif,
        tenant_id: notif.tenant_id || tenantId,
        branch_id: notif.branch_id || 'mumbai',
      }, { onConflict: 'id' });
      return !error;
    } catch {
      return false;
    }
  },

  // Staff Users / RBAC (Per-Tenant Sync)
  async getStaffUsers(tenantId: string = resolveActiveTenantId()): Promise<Array<{
    code: string;
    name: string;
    role: UserRole;
    branch: string;
    branchId: string;
    password?: string;
    email?: string;
    phone?: string;
    status: 'Active' | 'Suspended';
    isOwner?: boolean;
    tenant_id: string;
  }> | null> {
    try {
      const { data, error } = await supabase
        .from('erp_staff_users')
        .select('*')
        .eq('tenant_id', tenantId);
      if (error || !data || data.length === 0) return null;
      return data.map((d: any) => ({
        code: d.employee_code,
        name: d.name,
        role: (d.role || 'Cashier') as UserRole,
        branch: d.assigned_branch_id || 'Showroom Branch',
        branchId: d.assigned_branch_id || 'all',
        password: d.password || (d.is_owner ? 'admin123' : 'demo123'),
        email: d.email || '',
        phone: d.phone || '',
        status: d.status === 'Suspended' ? 'Suspended' : 'Active',
        isOwner: Boolean(d.is_owner),
        tenant_id: d.tenant_id || tenantId,
      }));
    } catch {
      return null;
    }
  },

  async saveStaffUserWithResult(
    user: {
      code: string;
      name: string;
      role: UserRole;
      branchId: string;
      password?: string;
      email?: string;
      phone?: string;
      status?: string;
      isOwner?: boolean;
      tenant_id?: string;
    },
    tenantId: string = resolveActiveTenantId()
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      const tId = user.tenant_id || tenantId;
      const { error } = await supabase.from('erp_staff_users').upsert(
        {
          id: `${tId}::${user.code}`,
          tenant_id: tId,
          employee_code: user.code,
          name: user.name,
          role: user.role,
          assigned_branch_id: String(user.branchId || 'all'),
          password: user.password || '',
          email: user.email || '',
          phone: user.phone || '',
          status: user.status || 'Active',
          is_owner: Boolean(user.isOwner),
        },
        { onConflict: 'tenant_id,employee_code' }
      );
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Staff save failed' };
    }
  },

  async saveStaffUser(
    user: {
      code: string;
      name: string;
      role: UserRole;
      branchId: string;
      password?: string;
      email?: string;
      phone?: string;
      status?: string;
      isOwner?: boolean;
      tenant_id?: string;
    },
    tenantId: string = resolveActiveTenantId()
  ): Promise<boolean> {
    const res = await this.saveStaffUserWithResult(user, tenantId);
    return res.ok;
  },

  // Microsoft Teams-Style Collaboration Chat (Shop <-> Vendor <-> Karagir)
  async getPartnerChats(tenantId: string = resolveActiveTenantId()): Promise<PartnerChatMessage[] | null> {
    try {
      const { data, error } = await supabase
        .from('erp_partner_chats')
        .select('*')
        .eq('tenant_id', tenantId)
        .order('created_at', { ascending: true });
      if (error || !data || data.length === 0) return null;
      return data as PartnerChatMessage[];
    } catch {
      return null;
    }
  },

  async savePartnerChat(
    msg: PartnerChatMessage,
    tenantId: string = resolveActiveTenantId()
  ): Promise<boolean> {
    try {
      const { error } = await supabase.from('erp_partner_chats').upsert(
        {
          ...msg,
          tenant_id: msg.tenant_id || tenantId,
        },
        { onConflict: 'id' }
      );
      return !error;
    } catch {
      return false;
    }
  },
};

export interface VercelDnsRecordHint {
  type: 'CNAME' | 'TXT' | 'A';
  name: string;
  value: string;
  ttl: string;
  purpose: string;
}

export interface VercelDomainProvisionResponse {
  ok: boolean;
  vercelConfigured: boolean;
  domain: string;
  attached: boolean;
  verified: boolean;
  misconfigured: boolean;
  dnsLive: boolean;
  dnsCnames?: string[];
  dnsRecords?: VercelDnsRecordHint[];
  message?: string;
  error?: string;
}

export async function provisionVercelDomainRemote(params: {
  domain: string;
  sellerAdminId: string;
  sellerAdminPassword: string;
}): Promise<VercelDomainProvisionResponse> {
  const clean = params.domain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const subLabel = clean.split('.').slice(0, -2).join('.') || clean;
  try {
    const res = await fetch('/api/provision-domain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        domain: clean,
        sellerAdminId: params.sellerAdminId,
        sellerAdminPassword: params.sellerAdminPassword,
      }),
    });
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return {
        ok: false,
        vercelConfigured: false,
        domain: clean,
        attached: false,
        verified: false,
        misconfigured: true,
        dnsLive: false,
        dnsRecords: [
          {
            type: 'CNAME',
            name: subLabel,
            value: 'cname.vercel-dns.com.',
            ttl: '600',
            purpose: 'GoDaddy CNAME Record',
          },
        ],
        error: 'Vercel API route available once deployed to production (local Vite dev does not mount /api).',
      };
    }
    return (await res.json()) as VercelDomainProvisionResponse;
  } catch (err: any) {
    return {
      ok: false,
      vercelConfigured: false,
      domain: clean,
      attached: false,
      verified: false,
      misconfigured: true,
      dnsLive: false,
      error: err?.message || 'Unable to reach /api/provision-domain',
    };
  }
}

export async function checkVercelDomainRemote(domain: string): Promise<VercelDomainProvisionResponse> {
  const clean = domain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  try {
    const res = await fetch(`/api/provision-domain?domain=${encodeURIComponent(clean)}`);
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return {
        ok: false,
        vercelConfigured: false,
        domain: clean,
        attached: false,
        verified: false,
        misconfigured: true,
        dnsLive: false,
        error: 'Domain check endpoint available on live Vercel host.',
      };
    }
    return (await res.json()) as VercelDomainProvisionResponse;
  } catch (err: any) {
    return {
      ok: false,
      vercelConfigured: false,
      domain: clean,
      attached: false,
      verified: false,
      misconfigured: true,
      dnsLive: false,
      error: err?.message || 'Unable to check domain status',
    };
  }
}
