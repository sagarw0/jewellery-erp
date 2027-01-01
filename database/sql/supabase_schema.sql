-- ==============================================================================
-- OGAWORLD.IN SWARNA JEWELLERY ERP - MULTI-TENANT SUPABASE CLOUD SCHEMA
-- Supports: Multi-Tenant Isolation (tenant_id + JWT RLS), Multi-Branch,
--           Atomic Per-Store/Branch Sequences (GST Rule 46), and
--           Branch-Scoped Vendor Onboarding & Portal Access.
-- Execute in Supabase Dashboard: SQL Editor -> New Query -> Run
-- ==============================================================================

-- 0. Multi-Tenant Master Registry
CREATE TABLE IF NOT EXISTS erp_tenants (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  shop_code TEXT UNIQUE NOT NULL,
  custom_domain TEXT UNIQUE,
  company_name TEXT NOT NULL,
  headquarters TEXT,
  huid_license TEXT,
  support_phone TEXT,
  primary_color TEXT DEFAULT '#97144d',
  is_demo BOOLEAN DEFAULT FALSE,
  plan_status TEXT DEFAULT 'Active',
  plan_name TEXT,
  owner_name TEXT,
  owner_code TEXT,
  sale_date DATE,
  sale_amount NUMERIC,
  sold_notes TEXT,
  status TEXT DEFAULT 'Active',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 0b. Per-Tenant Branches Table (Dynamic per jeweller buyer)
CREATE TABLE IF NOT EXISTS erp_branches (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES erp_tenants(id) ON DELETE CASCADE,
  branch_code TEXT NOT NULL,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'Maharashtra (27)',
  address TEXT,
  gstin TEXT,
  license TEXT,
  phone TEXT,
  manager_name TEXT,
  email TEXT,
  tag TEXT,
  is_head_office BOOLEAN DEFAULT FALSE,
  status TEXT DEFAULT 'Active',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (tenant_id, branch_code)
);

-- 0c. Staff Users Mapped to Auth & Tenant/Branch RBAC
CREATE TABLE IF NOT EXISTS erp_staff_users (
  id TEXT PRIMARY KEY,
  auth_user_id UUID,
  tenant_id TEXT NOT NULL REFERENCES erp_tenants(id) ON DELETE CASCADE,
  employee_code TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL, -- Owner, Manager, Cashier, Accountant, Karagir
  assigned_branch_id TEXT NOT NULL DEFAULT 'all',
  password TEXT,
  email TEXT,
  phone TEXT,
  status TEXT DEFAULT 'Active',
  is_owner BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (tenant_id, employee_code)
);

-- 0d. Atomic Per-Tenant / Per-Branch Document & ID Sequence Table
CREATE TABLE IF NOT EXISTS erp_sequences (
  tenant_id TEXT NOT NULL REFERENCES erp_tenants(id) ON DELETE CASCADE,
  scope_branch_id TEXT NOT NULL DEFAULT 'ALL', -- Branch ID (e.g. 'mumbai') or 'ALL'
  doc_type TEXT NOT NULL,                      -- SALE_INV, ESTIMATE, ORDER, PURCHASE, VENDOR_PO, CUSTOMER, VENDOR, EMPLOYEE
  fy TEXT NOT NULL DEFAULT '*',                -- e.g. '26-27' or '*'
  prefix TEXT NOT NULL,
  last_number INTEGER NOT NULL DEFAULT 0,
  padding_digits INTEGER NOT NULL DEFAULT 4,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (tenant_id, scope_branch_id, doc_type, fy)
);

-- Atomic Gap-Free Serial Allocator (Call inside save transactions / RPC)
CREATE OR REPLACE FUNCTION allocate_next_doc_number(
  p_tenant_id TEXT,
  p_branch_id TEXT,
  p_doc_type TEXT,
  p_fy TEXT,
  p_default_prefix TEXT,
  p_padding INTEGER DEFAULT 4
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_scope TEXT := COALESCE(NULLIF(p_branch_id, ''), 'ALL');
  v_fy TEXT := COALESCE(NULLIF(p_fy, ''), '*');
  v_next INTEGER;
  v_prefix TEXT;
  v_pad INTEGER;
BEGIN
  INSERT INTO erp_sequences (tenant_id, scope_branch_id, doc_type, fy, prefix, last_number, padding_digits, updated_at)
  VALUES (p_tenant_id, v_scope, p_doc_type, v_fy, p_default_prefix, 1, GREATEST(3, COALESCE(p_padding, 4)), NOW())
  ON CONFLICT (tenant_id, scope_branch_id, doc_type, fy)
  DO UPDATE SET
    last_number = erp_sequences.last_number + 1,
    updated_at = NOW()
  RETURNING last_number, prefix, padding_digits
  INTO v_next, v_prefix, v_pad;

  RETURN v_prefix || LPAD(v_next::TEXT, v_pad, '0');
END;
$$;

-- 1. Account Master Table (Composite Tenant Scope)
CREATE TABLE IF NOT EXISTS erp_accounts (
  id TEXT DEFAULT gen_random_uuid()::TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  account_code TEXT NOT NULL,
  account_name TEXT NOT NULL,
  account_type TEXT NOT NULL,
  account_group TEXT NOT NULL,
  opening_balance NUMERIC DEFAULT 0,
  balance_type TEXT DEFAULT 'Dr',
  card_charges JSONB DEFAULT '{"card_charges": false, "for_customer_pct": 0, "for_us_pct": 0}'::jsonb,
  phone TEXT,
  area TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (tenant_id, account_code)
);

-- 2. New Order Booking Table
CREATE TABLE IF NOT EXISTS erp_orders (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  branch_id TEXT NOT NULL DEFAULT 'mumbai',
  fy TEXT DEFAULT '26-27',
  order_no TEXT NOT NULL,
  header JSONB NOT NULL,
  items JSONB NOT NULL,
  payment JSONB NOT NULL,
  status TEXT DEFAULT 'Booked',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (tenant_id, branch_id, fy, order_no)
);

-- 3. Wholesale Purchases Table
CREATE TABLE IF NOT EXISTS erp_purchases (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  branch_id TEXT NOT NULL DEFAULT 'mumbai',
  fy TEXT DEFAULT '26-27',
  header JSONB NOT NULL,
  items JSONB NOT NULL,
  payment JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Refinery Inward Table
CREATE TABLE IF NOT EXISTS erp_refineries (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  branch_id TEXT NOT NULL DEFAULT 'mumbai',
  header JSONB NOT NULL,
  items JSONB NOT NULL,
  weight_summary JSONB NOT NULL,
  calculation JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Day Book Register Table
CREATE TABLE IF NOT EXISTS erp_daybook (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  branch_id TEXT NOT NULL DEFAULT 'mumbai',
  invoice_type TEXT NOT NULL,
  invoice_no TEXT NOT NULL,
  total_amt NUMERIC DEFAULT 0,
  urd_amt NUMERIC DEFAULT 0,
  net_amt NUMERIC DEFAULT 0,
  cash_received NUMERIC DEFAULT 0,
  cash_payment NUMERIC DEFAULT 0,
  bank_received NUMERIC DEFAULT 0,
  bank_payment NUMERIC DEFAULT 0,
  date TEXT NOT NULL,
  details TEXT,
  total_amt_without_disc NUMERIC DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Stock Inventory Table
CREATE TABLE IF NOT EXISTS erp_stock (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  branch_id TEXT NOT NULL DEFAULT 'mumbai',
  item_name TEXT NOT NULL,
  qty NUMERIC DEFAULT 1,
  gross_wt NUMERIC DEFAULT 0,
  net_wt NUMERIC DEFAULT 0,
  fine_wt NUMERIC DEFAULT 0,
  purity NUMERIC DEFAULT 91.6,
  category TEXT DEFAULT 'Gold',
  tag_no TEXT,
  is_urd BOOLEAN DEFAULT FALSE,
  rate_per_gm NUMERIC DEFAULT 0,
  total_value NUMERIC DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Customers Master Table (Tenant + Branch Scoped, DOB, Anniversary, PAN & Referral)
CREATE TABLE IF NOT EXISTS erp_customers (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  branch_id TEXT DEFAULT 'mumbai',
  customer_code TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  alternate_phone TEXT,
  dob DATE,
  anniversary_date DATE,
  city TEXT,
  state TEXT NOT NULL DEFAULT 'Maharashtra (27)',
  address TEXT,
  gstin TEXT,
  pan_no TEXT,
  referred_by_code TEXT,
  referred_by_name TEXT,
  referred_by_phone TEXT,
  opening_balance NUMERIC DEFAULT 0,
  balance_type TEXT DEFAULT 'Dr',
  pending_wt NUMERIC DEFAULT 0,
  status TEXT DEFAULT 'Active',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (tenant_id, customer_code)
);

-- 8. Vendors Master Table (Single Company KYC + Configurable Branch Access List)
CREATE TABLE IF NOT EXISTS erp_vendors (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  vendor_code TEXT NOT NULL,
  vendor_name TEXT NOT NULL,
  contact_person TEXT,
  phone TEXT NOT NULL,
  email TEXT,
  gstin TEXT,
  pan_no TEXT,
  city TEXT,
  state TEXT NOT NULL DEFAULT 'Maharashtra (27)',
  address TEXT,
  vendor_type TEXT NOT NULL DEFAULT 'Bullion Dealer',
  onboarded_branch_id TEXT DEFAULT 'mumbai',
  onboarded_branch_name TEXT,
  allowed_branch_ids TEXT[] NOT NULL DEFAULT ARRAY['mumbai']::TEXT[],
  portal_access_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  portal_pin TEXT,
  opening_balance_gold_fine_gm NUMERIC DEFAULT 0,
  opening_balance_silver_fine_gm NUMERIC DEFAULT 0,
  opening_balance_cash NUMERIC DEFAULT 0,
  balance_type TEXT DEFAULT 'Cr',
  status TEXT DEFAULT 'Active',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (tenant_id, vendor_code),
  UNIQUE (tenant_id, phone)
);

ALTER TABLE erp_vendors ADD COLUMN IF NOT EXISTS onboarded_branch_id TEXT DEFAULT 'mumbai';
ALTER TABLE erp_vendors ADD COLUMN IF NOT EXISTS onboarded_branch_name TEXT;
ALTER TABLE erp_vendors ADD COLUMN IF NOT EXISTS allowed_branch_ids TEXT[] NOT NULL DEFAULT ARRAY['mumbai']::TEXT[];
ALTER TABLE erp_vendors ADD COLUMN IF NOT EXISTS portal_access_enabled BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE erp_vendors ADD COLUMN IF NOT EXISTS portal_pin TEXT;

-- 8b. Karagirs / Goldsmiths Master Table
CREATE TABLE IF NOT EXISTS erp_karagirs (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  karagir_code TEXT NOT NULL,
  karagir_name TEXT NOT NULL,
  contact_person TEXT,
  phone TEXT,
  email TEXT,
  specialty TEXT NOT NULL DEFAULT 'Gold Jewellery',
  workshop_name TEXT,
  address TEXT,
  city TEXT,
  state TEXT,
  pincode TEXT,
  pan_no TEXT,
  gstin TEXT,
  default_making_rate_per_gm NUMERIC DEFAULT 380,
  default_wastage_pct NUMERIC DEFAULT 1.5,
  opening_balance_gold_fine_gm NUMERIC DEFAULT 0,
  opening_balance_silver_fine_gm NUMERIC DEFAULT 0,
  opening_balance_cash NUMERIC DEFAULT 0,
  balance_type TEXT DEFAULT 'Cr',
  bank_name TEXT,
  bank_account_no TEXT,
  ifsc_code TEXT,
  branch_name TEXT,
  active_jobs_count INTEGER DEFAULT 0,
  status TEXT DEFAULT 'Active',
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (tenant_id, karagir_code)
);

-- 9. Branch-Scoped Vendor Purchase Orders Table
CREATE TABLE IF NOT EXISTS erp_vendor_orders (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  branch_id TEXT NOT NULL DEFAULT 'mumbai',
  branch_name TEXT,
  branch_gstin TEXT,
  fy TEXT DEFAULT '26-27',
  po_no TEXT NOT NULL,
  po_date DATE NOT NULL,
  expected_date DATE,
  vendor_id TEXT NOT NULL,
  vendor_code TEXT,
  vendor_name TEXT NOT NULL,
  vendor_phone TEXT,
  item_name TEXT NOT NULL,
  category TEXT DEFAULT 'Gold',
  qty INTEGER DEFAULT 1,
  gross_wt NUMERIC DEFAULT 0,
  purity NUMERIC DEFAULT 91.6,
  expected_rate NUMERIC DEFAULT 0,
  estimated_amount NUMERIC DEFAULT 0,
  status TEXT DEFAULT 'Assigned to Vendor',
  vendor_dispatched_wt NUMERIC,
  dispatched_net_wt NUMERIC,
  vendor_invoice_no TEXT,
  courier_awb TEXT,
  vendor_notes TEXT,
  linked_purchase_invoice_no TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (tenant_id, branch_id, fy, po_no)
);

-- 10. Branch-Scoped Vendor Low Stock Notifications Table
CREATE TABLE IF NOT EXISTS erp_vendor_notifications (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  branch_id TEXT DEFAULT 'mumbai',
  branch_name TEXT,
  refill_item_id TEXT NOT NULL,
  item_name TEXT NOT NULL,
  category TEXT NOT NULL,
  purity NUMERIC DEFAULT 91.6,
  current_qty INTEGER DEFAULT 0,
  min_limit_qty INTEGER DEFAULT 0,
  required_qty INTEGER DEFAULT 0,
  est_total_wt_gm NUMERIC DEFAULT 0,
  vendor_id TEXT NOT NULL,
  vendor_code TEXT,
  vendor_name TEXT NOT NULL,
  vendor_phone TEXT,
  status TEXT DEFAULT 'Unread',
  triggered_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 11. Sales Invoices Table (Strict Per-Tenant + Per-Branch + FY Serial Uniqueness)
CREATE TABLE IF NOT EXISTS erp_sales_invoices (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  branch_id TEXT NOT NULL DEFAULT 'mumbai',
  fy TEXT DEFAULT '26-27',
  invoice_no TEXT NOT NULL,
  invoice_date DATE NOT NULL,
  bill_mode TEXT DEFAULT 'Tax Invoice',
  customer_code TEXT,
  customer_name TEXT NOT NULL,
  customer_phone TEXT,
  items JSONB NOT NULL,
  taxable_amount NUMERIC DEFAULT 0,
  gst_amt NUMERIC DEFAULT 0,
  total_bill NUMERIC DEFAULT 0,
  net_due NUMERIC DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (tenant_id, branch_id, fy, invoice_no)
);

-- ==============================================================================
-- IDEMPOTENT COLUMN & CONSTRAINT UPGRADES FOR EXISTING SUPABASE DATABASES
-- ==============================================================================
ALTER TABLE erp_tenants ADD COLUMN IF NOT EXISTS plan_name TEXT;
ALTER TABLE erp_tenants ADD COLUMN IF NOT EXISTS owner_name TEXT;
ALTER TABLE erp_tenants ADD COLUMN IF NOT EXISTS owner_code TEXT;
ALTER TABLE erp_tenants ADD COLUMN IF NOT EXISTS sale_date DATE;
ALTER TABLE erp_tenants ADD COLUMN IF NOT EXISTS sale_amount NUMERIC;
ALTER TABLE erp_tenants ADD COLUMN IF NOT EXISTS sold_notes TEXT;
ALTER TABLE erp_staff_users ADD COLUMN IF NOT EXISTS password TEXT;
ALTER TABLE erp_accounts ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT 'ten_akshay';
CREATE UNIQUE INDEX IF NOT EXISTS idx_erp_accounts_tenant_code ON erp_accounts(tenant_id, account_code);
ALTER TABLE erp_orders ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT 'ten_akshay';
ALTER TABLE erp_orders ADD COLUMN IF NOT EXISTS branch_id TEXT NOT NULL DEFAULT 'mumbai';
ALTER TABLE erp_purchases ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT 'ten_akshay';
ALTER TABLE erp_purchases ADD COLUMN IF NOT EXISTS branch_id TEXT NOT NULL DEFAULT 'mumbai';
ALTER TABLE erp_refineries ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT 'ten_akshay';
ALTER TABLE erp_refineries ADD COLUMN IF NOT EXISTS branch_id TEXT NOT NULL DEFAULT 'mumbai';
ALTER TABLE erp_daybook ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT 'ten_akshay';
ALTER TABLE erp_daybook ADD COLUMN IF NOT EXISTS branch_id TEXT NOT NULL DEFAULT 'mumbai';
ALTER TABLE erp_stock ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT 'ten_akshay';
ALTER TABLE erp_stock ADD COLUMN IF NOT EXISTS branch_id TEXT NOT NULL DEFAULT 'mumbai';
ALTER TABLE erp_customers ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT 'ten_akshay';
ALTER TABLE erp_customers ADD COLUMN IF NOT EXISTS branch_id TEXT DEFAULT 'mumbai';
ALTER TABLE erp_customers ADD COLUMN IF NOT EXISTS alternate_phone TEXT;
ALTER TABLE erp_customers ADD COLUMN IF NOT EXISTS dob DATE;
ALTER TABLE erp_customers ADD COLUMN IF NOT EXISTS anniversary_date DATE;
ALTER TABLE erp_customers ADD COLUMN IF NOT EXISTS pan_no TEXT;
ALTER TABLE erp_customers ADD COLUMN IF NOT EXISTS referred_by_code TEXT;
ALTER TABLE erp_customers ADD COLUMN IF NOT EXISTS referred_by_name TEXT;
ALTER TABLE erp_customers ADD COLUMN IF NOT EXISTS referred_by_phone TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_erp_customers_tenant_code ON erp_customers(tenant_id, customer_code);
ALTER TABLE erp_vendor_notifications ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT 'ten_akshay';
ALTER TABLE erp_vendor_notifications ADD COLUMN IF NOT EXISTS branch_id TEXT DEFAULT 'mumbai';
ALTER TABLE erp_vendor_notifications ADD COLUMN IF NOT EXISTS branch_name TEXT;

-- Seed Platform Demo Tenant safely so foreign keys succeed
INSERT INTO erp_tenants (id, slug, shop_code, custom_domain, company_name, headquarters, huid_license, support_phone, is_demo, status)
VALUES (
  'ten_akshay',
  'akshayjewellers',
  'AKSHAY',
  'akshayjewellers.ogaworld.in',
  'Akshay Jewellers',
  'Zaveri Bazaar, Mumbai, Maharashtra',
  'HM-916-MH-4421',
  '+91 97672 11065',
  TRUE,
  'Active'
)
ON CONFLICT (id) DO NOTHING;

-- ==============================================================================
-- ROW-LEVEL SECURITY (JWT TENANT + ANON FALLBACK + VENDOR BRANCH ISOLATION)
-- ==============================================================================
CREATE OR REPLACE FUNCTION current_jwt_tenant_id()
RETURNS TEXT
LANGUAGE SQL
STABLE
AS $$
  SELECT COALESCE(
    NULLIF(auth.jwt() -> 'app_metadata' ->> 'tenant_id', ''),
    NULLIF(auth.jwt() ->> 'tenant_id', '')
  );
$$;

CREATE OR REPLACE FUNCTION current_jwt_vendor_id()
RETURNS TEXT
LANGUAGE SQL
STABLE
AS $$
  SELECT COALESCE(
    NULLIF(auth.jwt() -> 'app_metadata' ->> 'vendor_id', ''),
    NULLIF(auth.jwt() ->> 'vendor_id', '')
  );
$$;

ALTER TABLE erp_tenants ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Tenant discovery read" ON erp_tenants;
CREATE POLICY "Tenant discovery read" ON erp_tenants
  FOR SELECT USING (status = 'Active');
DROP POLICY IF EXISTS "Tenant provision write" ON erp_tenants;
CREATE POLICY "Tenant provision write" ON erp_tenants
  FOR ALL USING (current_jwt_tenant_id() IS NULL OR id = current_jwt_tenant_id())
  WITH CHECK (current_jwt_tenant_id() IS NULL OR id = current_jwt_tenant_id());

ALTER TABLE erp_branches ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Branch read active tenant" ON erp_branches;
CREATE POLICY "Branch read active tenant" ON erp_branches
  FOR ALL USING (
    current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id()
  )
  WITH CHECK (
    current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id()
  );

ALTER TABLE erp_staff_users ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Tenant isolated staff users" ON erp_staff_users;
CREATE POLICY "Tenant isolated staff users" ON erp_staff_users
  FOR ALL USING (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id())
  WITH CHECK (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id());

ALTER TABLE erp_sequences ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Tenant isolated sequences" ON erp_sequences;
CREATE POLICY "Tenant isolated sequences" ON erp_sequences
  FOR ALL USING (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id())
  WITH CHECK (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id());

ALTER TABLE erp_accounts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Tenant isolated erp_accounts" ON erp_accounts;
CREATE POLICY "Tenant isolated erp_accounts" ON erp_accounts
  FOR ALL USING (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id())
  WITH CHECK (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id());

ALTER TABLE erp_orders ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Tenant isolated erp_orders" ON erp_orders;
CREATE POLICY "Tenant isolated erp_orders" ON erp_orders
  FOR ALL USING (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id())
  WITH CHECK (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id());

ALTER TABLE erp_purchases ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Tenant isolated erp_purchases" ON erp_purchases;
CREATE POLICY "Tenant isolated erp_purchases" ON erp_purchases
  FOR ALL USING (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id())
  WITH CHECK (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id());

ALTER TABLE erp_refineries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Tenant isolated erp_refineries" ON erp_refineries;
CREATE POLICY "Tenant isolated erp_refineries" ON erp_refineries
  FOR ALL USING (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id())
  WITH CHECK (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id());

ALTER TABLE erp_daybook ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Tenant isolated erp_daybook" ON erp_daybook;
CREATE POLICY "Tenant isolated erp_daybook" ON erp_daybook
  FOR ALL USING (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id())
  WITH CHECK (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id());

ALTER TABLE erp_stock ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Tenant isolated erp_stock" ON erp_stock;
CREATE POLICY "Tenant isolated erp_stock" ON erp_stock
  FOR ALL USING (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id())
  WITH CHECK (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id());

ALTER TABLE erp_customers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Tenant isolated erp_customers" ON erp_customers;
CREATE POLICY "Tenant isolated erp_customers" ON erp_customers
  FOR ALL USING (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id())
  WITH CHECK (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id());

ALTER TABLE erp_karagirs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Tenant isolated erp_karagirs" ON erp_karagirs;
CREATE POLICY "Tenant isolated erp_karagirs" ON erp_karagirs
  FOR ALL USING (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id())
  WITH CHECK (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id());

ALTER TABLE erp_vendors ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Tenant and self vendor access" ON erp_vendors;
CREATE POLICY "Tenant and self vendor access" ON erp_vendors
  FOR ALL USING (
    (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id())
    AND (current_jwt_vendor_id() IS NULL OR id = current_jwt_vendor_id())
  )
  WITH CHECK (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id());

ALTER TABLE erp_vendor_orders ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Tenant and branch-scoped vendor orders" ON erp_vendor_orders;
CREATE POLICY "Tenant and branch-scoped vendor orders" ON erp_vendor_orders
  FOR ALL USING (
    (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id())
    AND (
      current_jwt_vendor_id() IS NULL
      OR (
        vendor_id = current_jwt_vendor_id()
        AND EXISTS (
          SELECT 1 FROM erp_vendors v
          WHERE v.id = erp_vendor_orders.vendor_id
            AND v.tenant_id = erp_vendor_orders.tenant_id
            AND (
              'all' = ANY(v.allowed_branch_ids)
              OR erp_vendor_orders.branch_id = ANY(v.allowed_branch_ids)
            )
        )
      )
    )
  )
  WITH CHECK (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id());

ALTER TABLE erp_vendor_notifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Tenant and branch-scoped vendor notifications" ON erp_vendor_notifications;
CREATE POLICY "Tenant and branch-scoped vendor notifications" ON erp_vendor_notifications
  FOR ALL USING (
    (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id())
    AND (
      current_jwt_vendor_id() IS NULL
      OR (
        vendor_id = current_jwt_vendor_id()
        AND EXISTS (
          SELECT 1 FROM erp_vendors v
          WHERE v.id = erp_vendor_notifications.vendor_id
            AND v.tenant_id = erp_vendor_notifications.tenant_id
            AND (
              'all' = ANY(v.allowed_branch_ids)
              OR erp_vendor_notifications.branch_id = ANY(v.allowed_branch_ids)
            )
        )
      )
    )
  )
  WITH CHECK (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id());

ALTER TABLE erp_sales_invoices ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Tenant isolated erp_sales_invoices" ON erp_sales_invoices;
CREATE POLICY "Tenant isolated erp_sales_invoices" ON erp_sales_invoices
  FOR ALL USING (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id())
  WITH CHECK (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id());

-- 12. Teams-Style Collaboration Chat (Jewellery Shop <-> Vendors <-> Karagirs)
CREATE TABLE IF NOT EXISTS erp_partner_chats (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  channel_id TEXT NOT NULL,
  channel_type TEXT NOT NULL DEFAULT 'shop_vendor',
  channel_title TEXT NOT NULL,
  branch_id TEXT,
  branch_name TEXT,
  vendor_id TEXT,
  vendor_name TEXT,
  karagir_id TEXT,
  karagir_name TEXT,
  ref_no TEXT,
  sender_role TEXT NOT NULL,
  sender_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  message TEXT NOT NULL,
  attachment_url TEXT,
  attachment_name TEXT,
  read_by_shop BOOLEAN DEFAULT FALSE,
  read_by_vendor BOOLEAN DEFAULT FALSE,
  read_by_karagir BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_partner_chats_channel ON erp_partner_chats(tenant_id, channel_id, created_at);

ALTER TABLE erp_partner_chats ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Tenant isolated erp_partner_chats" ON erp_partner_chats;
CREATE POLICY "Tenant isolated erp_partner_chats" ON erp_partner_chats
  FOR ALL USING (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id())
  WITH CHECK (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id());

-- ==============================================================================
-- Master Implementation Additive Migration (Stock, Barcode, Grid, Rates, RBAC, Audit)
-- ==============================================================================
ALTER TABLE erp_stock ADD COLUMN IF NOT EXISTS huid TEXT;
ALTER TABLE erp_stock ADD COLUMN IF NOT EXISTS is_loose BOOLEAN DEFAULT FALSE;
ALTER TABLE erp_stock ADD COLUMN IF NOT EXISTS is_printed BOOLEAN DEFAULT FALSE;
ALTER TABLE erp_stock ADD COLUMN IF NOT EXISTS printed_at TIMESTAMPTZ;
ALTER TABLE erp_stock ADD COLUMN IF NOT EXISTS print_count INTEGER DEFAULT 0;
ALTER TABLE erp_stock ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE erp_stock ADD COLUMN IF NOT EXISTS source_invoice_no TEXT;
ALTER TABLE erp_stock ADD COLUMN IF NOT EXISTS supplier_name TEXT;
ALTER TABLE erp_stock ADD COLUMN IF NOT EXISTS inward_date TEXT;
ALTER TABLE erp_stock ADD COLUMN IF NOT EXISTS item_group TEXT;
ALTER TABLE erp_stock ADD COLUMN IF NOT EXISTS item_code TEXT;
ALTER TABLE erp_stock ADD COLUMN IF NOT EXISTS barcode_weight NUMERIC DEFAULT 0;
ALTER TABLE erp_stock ADD COLUMN IF NOT EXISTS extra_fields JSONB DEFAULT '{}'::jsonb;
ALTER TABLE erp_stock ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

ALTER TABLE erp_staff_users ADD COLUMN IF NOT EXISTS roles JSONB DEFAULT '[]'::jsonb;
ALTER TABLE erp_staff_users ADD COLUMN IF NOT EXISTS module_permissions JSONB DEFAULT '{}'::jsonb;
ALTER TABLE erp_staff_users ADD COLUMN IF NOT EXISTS branch_label TEXT;
ALTER TABLE erp_staff_users ADD COLUMN IF NOT EXISTS last_active TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS erp_master_items (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  branch_id TEXT NOT NULL DEFAULT 'mumbai',
  item_code TEXT NOT NULL,
  item_name TEXT NOT NULL,
  item_group TEXT NOT NULL DEFAULT '22K Gold',
  item_category TEXT NOT NULL DEFAULT 'Gold',
  item_type TEXT DEFAULT 'Ornament',
  purity NUMERIC DEFAULT 91.6,
  default_gross_wt NUMERIC DEFAULT 0,
  black_beads_wt NUMERIC DEFAULT 0,
  stone_wt NUMERIC DEFAULT 0,
  diamond_wt NUMERIC DEFAULT 0,
  bag_wt NUMERIC DEFAULT 0,
  loss_wt NUMERIC DEFAULT 0,
  loss_pct NUMERIC DEFAULT 0,
  sales_wastage_pct NUMERIC DEFAULT 0,
  making_type TEXT DEFAULT 'Making Gram',
  making_rate NUMERIC DEFAULT 0,
  making_discount_pct NUMERIC DEFAULT 0,
  stone_rate NUMERIC DEFAULT 0,
  diamond_rate NUMERIC DEFAULT 0,
  fix_rate NUMERIC DEFAULT 0,
  pur_rate NUMERIC DEFAULT 0,
  pur_wastage_pct NUMERIC DEFAULT 0,
  pur_making_gm NUMERIC DEFAULT 0,
  reorder_val NUMERIC DEFAULT 0,
  huid TEXT,
  hallmark_charges NUMERIC DEFAULT 45,
  hsn_code TEXT DEFAULT '71131910',
  uom TEXT DEFAULT 'GRAM',
  salesman TEXT,
  location TEXT,
  shelf_tray TEXT,
  size TEXT,
  description TEXT,
  image_url TEXT,
  extra_fields JSONB DEFAULT '{}'::jsonb,
  total_stock_wt NUMERIC DEFAULT 0,
  remaining_stock_wt NUMERIC DEFAULT 0,
  total_stock_qty INTEGER DEFAULT 0,
  remaining_stock_qty INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (tenant_id, item_code)
);
CREATE INDEX IF NOT EXISTS idx_master_items_tenant ON erp_master_items(tenant_id, item_name);

CREATE TABLE IF NOT EXISTS erp_stock_movements (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  branch_id TEXT NOT NULL DEFAULT 'mumbai',
  movement_type TEXT NOT NULL,
  voucher_no TEXT,
  manual_no TEXT,
  source_stock_id TEXT,
  item_name TEXT NOT NULL,
  before_qty NUMERIC DEFAULT 0,
  after_qty NUMERIC DEFAULT 0,
  delta_qty NUMERIC DEFAULT 0,
  before_net_wt NUMERIC DEFAULT 0,
  after_net_wt NUMERIC DEFAULT 0,
  delta_net_wt NUMERIC DEFAULT 0,
  tags_affected JSONB DEFAULT '[]'::jsonb,
  notes TEXT,
  actor_code TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_stock_movements_tenant ON erp_stock_movements(tenant_id, created_at DESC);

CREATE TABLE IF NOT EXISTS erp_grid_configs (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  screen_key TEXT NOT NULL,
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (tenant_id, screen_key)
);

CREATE TABLE IF NOT EXISTS erp_bullion_rate_history (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  provider TEXT NOT NULL DEFAULT 'gold-api',
  gold_24k NUMERIC NOT NULL,
  gold_22k NUMERIC NOT NULL,
  gold_20k NUMERIC NOT NULL DEFAULT 0,
  gold_18k NUMERIC NOT NULL,
  gold_14k NUMERIC NOT NULL DEFAULT 0,
  silver_999 NUMERIC NOT NULL,
  silver_925 NUMERIC NOT NULL DEFAULT 0,
  usd_inr NUMERIC DEFAULT 0,
  spot_xau_usd NUMERIC DEFAULT 0,
  is_live BOOLEAN DEFAULT FALSE,
  is_manual BOOLEAN DEFAULT FALSE,
  formula_meta JSONB DEFAULT '{}'::jsonb,
  fetched_at TIMESTAMPTZ DEFAULT NOW(),
  created_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_bullion_history_tenant ON erp_bullion_rate_history(tenant_id, fetched_at DESC);

CREATE TABLE IF NOT EXISTS erp_roles_permissions (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  role_name TEXT NOT NULL,
  description TEXT,
  is_system BOOLEAN DEFAULT FALSE,
  is_active BOOLEAN DEFAULT TRUE,
  permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (tenant_id, role_name)
);

CREATE TABLE IF NOT EXISTS erp_audit_logs (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  actor_code TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  action TEXT NOT NULL,
  module TEXT NOT NULL,
  target_id TEXT,
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant ON erp_audit_logs(tenant_id, created_at DESC);

ALTER TABLE erp_master_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Tenant isolated erp_master_items" ON erp_master_items;
CREATE POLICY "Tenant isolated erp_master_items" ON erp_master_items
  FOR ALL USING (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id())
  WITH CHECK (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id());

ALTER TABLE erp_stock_movements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Tenant isolated erp_stock_movements" ON erp_stock_movements;
CREATE POLICY "Tenant isolated erp_stock_movements" ON erp_stock_movements
  FOR ALL USING (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id())
  WITH CHECK (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id());

ALTER TABLE erp_grid_configs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Tenant isolated erp_grid_configs" ON erp_grid_configs;
CREATE POLICY "Tenant isolated erp_grid_configs" ON erp_grid_configs
  FOR ALL USING (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id())
  WITH CHECK (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id());

ALTER TABLE erp_bullion_rate_history ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Tenant isolated erp_bullion_rate_history" ON erp_bullion_rate_history;
CREATE POLICY "Tenant isolated erp_bullion_rate_history" ON erp_bullion_rate_history
  FOR ALL USING (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id())
  WITH CHECK (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id());

ALTER TABLE erp_roles_permissions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Tenant isolated erp_roles_permissions" ON erp_roles_permissions;
CREATE POLICY "Tenant isolated erp_roles_permissions" ON erp_roles_permissions
  FOR ALL USING (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id())
  WITH CHECK (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id());

ALTER TABLE erp_audit_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Tenant isolated erp_audit_logs" ON erp_audit_logs;
CREATE POLICY "Tenant isolated erp_audit_logs" ON erp_audit_logs
  FOR ALL USING (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id())
  WITH CHECK (current_jwt_tenant_id() IS NULL OR tenant_id = current_jwt_tenant_id());

CREATE OR REPLACE FUNCTION verify_staff_permission(
  p_tenant_id TEXT,
  p_emp_code TEXT,
  p_module TEXT,
  p_action TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user RECORD;
  v_role RECORD;
  v_role_name TEXT;
  v_allowed BOOLEAN := FALSE;
  v_override JSONB;
  v_perm_json JSONB;
BEGIN
  SELECT * INTO v_user
  FROM erp_staff_users
  WHERE tenant_id = p_tenant_id
    AND UPPER(employee_code) = UPPER(p_emp_code)
  LIMIT 1;
  IF NOT FOUND OR COALESCE(v_user.status, 'Active') <> 'Active' THEN
    RETURN FALSE;
  END IF;
  IF COALESCE(v_user.is_owner, FALSE) = TRUE OR UPPER(COALESCE(v_user.role, '')) IN ('OWNER', 'SUPER ADMIN') THEN
    RETURN TRUE;
  END IF;
  v_override := COALESCE(v_user.module_permissions, '{}'::jsonb) -> p_module -> p_action;
  IF v_override IS NOT NULL THEN
    RETURN (v_override)::BOOLEAN;
  END IF;
  FOR v_role_name IN
    SELECT DISTINCT val
    FROM (
      SELECT v_user.role AS val
      UNION ALL
      SELECT jsonb_array_elements_text(COALESCE(v_user.roles, '[]'::jsonb)) AS val
    ) s
    WHERE val IS NOT NULL AND val <> ''
  LOOP
    SELECT * INTO v_role
    FROM erp_roles_permissions
    WHERE tenant_id = p_tenant_id
      AND LOWER(role_name) = LOWER(v_role_name)
      AND COALESCE(is_active, TRUE) = TRUE
    LIMIT 1;
    IF FOUND THEN
      v_perm_json := COALESCE(v_role.permissions, '{}'::jsonb) -> p_module -> p_action;
      IF v_perm_json IS NOT NULL AND (v_perm_json)::BOOLEAN = TRUE THEN
        v_allowed := TRUE;
      END IF;
    END IF;
  END LOOP;
  RETURN v_allowed;
END;
$$;

CREATE TABLE IF NOT EXISTS public.erp_vendor_products (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  vendor_id TEXT NOT NULL,
  vendor_name TEXT NOT NULL,
  vendor_phone TEXT NOT NULL DEFAULT '',
  product_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Gold',
  purity NUMERIC NOT NULL DEFAULT 91.6,
  gross_wt NUMERIC NOT NULL DEFAULT 0,
  net_wt NUMERIC NOT NULL DEFAULT 0,
  rate_per_gm NUMERIC NOT NULL DEFAULT 0,
  making_per_gm NUMERIC NOT NULL DEFAULT 0,
  available_qty INTEGER NOT NULL DEFAULT 1,
  description TEXT,
  image_url TEXT,
  status TEXT NOT NULL DEFAULT 'Available',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_erp_vendor_products_tenant ON public.erp_vendor_products (tenant_id, vendor_id);
ALTER TABLE public.erp_vendor_products ENABLE ROW LEVEL SECURITY;
