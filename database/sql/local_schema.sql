-- ==============================================================================
-- SWARNA JEWELLERY ERP - LOCAL SQL DATABASE SCHEMA SPECIFICATION
-- Multi-Tenant (tenant_id), Multi-Branch (branch_id), Atomic Serial Sequences
-- ==============================================================================

-- 0. Multi-Tenant Buyer Registry & Dynamic Branches
CREATE TABLE IF NOT EXISTS erp_tenants (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  shop_code TEXT UNIQUE NOT NULL,
  custom_domain TEXT UNIQUE,
  company_name TEXT NOT NULL,
  headquarters TEXT,
  huid_license TEXT,
  support_phone TEXT,
  primary_color TEXT NOT NULL DEFAULT '#97144d',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'Active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS erp_branches (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  branch_code TEXT NOT NULL,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'Maharashtra (27)',
  gstin TEXT,
  license TEXT,
  phone TEXT,
  is_head_office BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'Active',
  UNIQUE (tenant_id, branch_code)
);

CREATE TABLE IF NOT EXISTS erp_sequences (
  tenant_id TEXT NOT NULL,
  scope_branch_id TEXT NOT NULL DEFAULT 'ALL',
  doc_type TEXT NOT NULL,
  fy TEXT NOT NULL DEFAULT '*',
  prefix TEXT NOT NULL,
  last_number INTEGER NOT NULL DEFAULT 0,
  padding_digits INTEGER NOT NULL DEFAULT 4,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (tenant_id, scope_branch_id, doc_type, fy)
);

-- 1. Accounts Master (Composite Tenant Scope)
CREATE TABLE IF NOT EXISTS erp_accounts (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  account_code TEXT NOT NULL,
  account_name TEXT NOT NULL,
  account_type TEXT NOT NULL,
  account_group TEXT NOT NULL,
  opening_balance NUMERIC NOT NULL DEFAULT 0.00,
  balance_type TEXT NOT NULL DEFAULT 'Dr',
  card_charges JSONB,
  phone TEXT,
  area TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (tenant_id, account_code)
);
CREATE INDEX IF NOT EXISTS idx_accounts_tenant ON erp_accounts(tenant_id);

-- 2. Vendors Master (Tenant Scoped KYC + Branch Access Matrix)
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
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  vendor_type TEXT NOT NULL,
  onboarded_branch_id TEXT NOT NULL DEFAULT 'mumbai',
  allowed_branch_ids TEXT NOT NULL DEFAULT '["mumbai"]',
  portal_access_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  portal_pin TEXT,
  credit_limit NUMERIC NOT NULL DEFAULT 0.00,
  credit_days INTEGER NOT NULL DEFAULT 30,
  opening_balance_gold_fine_gm NUMERIC NOT NULL DEFAULT 0.000,
  opening_balance_silver_fine_gm NUMERIC NOT NULL DEFAULT 0.000,
  opening_balance_cash NUMERIC NOT NULL DEFAULT 0.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (tenant_id, vendor_code),
  UNIQUE (tenant_id, phone)
);

-- 3. Karagirs Master
CREATE TABLE IF NOT EXISTS erp_karagirs (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  karagir_code TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  specialization TEXT NOT NULL,
  address TEXT NOT NULL,
  skill_level TEXT NOT NULL DEFAULT 'Senior',
  active_jobs INTEGER NOT NULL DEFAULT 0,
  loss_allowance_pct NUMERIC NOT NULL DEFAULT 0.8,
  opening_metal_balance_gm NUMERIC NOT NULL DEFAULT 0.000,
  opening_cash_balance NUMERIC NOT NULL DEFAULT 0.00,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (tenant_id, karagir_code)
);

-- 4. Customer Order Bookings
CREATE TABLE IF NOT EXISTS erp_orders (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  branch_id TEXT NOT NULL DEFAULT 'mumbai',
  fy TEXT NOT NULL DEFAULT '26-27',
  order_no TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  item_type TEXT NOT NULL,
  metal_type TEXT NOT NULL DEFAULT 'Gold',
  purity NUMERIC NOT NULL DEFAULT 91.6,
  gross_wt NUMERIC NOT NULL DEFAULT 0.000,
  net_wt NUMERIC NOT NULL DEFAULT 0.000,
  advance_cash NUMERIC NOT NULL DEFAULT 0.00,
  advance_gold_gm NUMERIC NOT NULL DEFAULT 0.000,
  delivery_date DATE NOT NULL,
  assigned_karagir_id TEXT,
  status TEXT NOT NULL DEFAULT 'Booked',
  design_image_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (tenant_id, branch_id, fy, order_no)
);

-- 5. Supplier Purchases
CREATE TABLE IF NOT EXISTS erp_purchases (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  branch_id TEXT NOT NULL DEFAULT 'mumbai',
  fy TEXT NOT NULL DEFAULT '26-27',
  voucher_no TEXT NOT NULL,
  voucher_date DATE NOT NULL,
  supplier_name TEXT NOT NULL,
  invoice_ref TEXT,
  metal_type TEXT NOT NULL DEFAULT 'Gold',
  gross_wt NUMERIC NOT NULL DEFAULT 0.000,
  net_wt NUMERIC NOT NULL DEFAULT 0.000,
  purity NUMERIC NOT NULL DEFAULT 91.6,
  fine_wt NUMERIC NOT NULL DEFAULT 0.000,
  total_amount NUMERIC NOT NULL DEFAULT 0.00,
  gst_amount NUMERIC NOT NULL DEFAULT 0.00,
  payment_status TEXT NOT NULL DEFAULT 'Paid',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (tenant_id, branch_id, fy, voucher_no)
);

-- 6. Refinery & Melting Batches
CREATE TABLE IF NOT EXISTS erp_refineries (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  branch_id TEXT NOT NULL DEFAULT 'mumbai',
  batch_no TEXT NOT NULL,
  inward_date DATE NOT NULL,
  refinery_name TEXT NOT NULL,
  scrap_type TEXT NOT NULL,
  raw_weight NUMERIC NOT NULL DEFAULT 0.000,
  fine_weight NUMERIC NOT NULL DEFAULT 0.000,
  melted_fine_wt NUMERIC NOT NULL DEFAULT 0.000,
  loss_weight NUMERIC NOT NULL DEFAULT 0.000,
  status TEXT NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 7. DayBook & Cash Counter Register
CREATE TABLE IF NOT EXISTS erp_daybook (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  branch_id TEXT NOT NULL DEFAULT 'mumbai',
  entry_time TIME NOT NULL,
  voucher_no TEXT NOT NULL,
  account_name TEXT NOT NULL,
  particulars TEXT NOT NULL,
  debit_amount NUMERIC NOT NULL DEFAULT 0.00,
  credit_amount NUMERIC NOT NULL DEFAULT 0.00,
  cash_balance NUMERIC NOT NULL DEFAULT 0.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 8. Vault Stock Inventory
CREATE TABLE IF NOT EXISTS erp_stock (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  branch_id TEXT NOT NULL DEFAULT 'mumbai',
  tag_no TEXT NOT NULL,
  item_name TEXT NOT NULL,
  category TEXT NOT NULL,
  purity NUMERIC NOT NULL DEFAULT 91.6,
  gross_wt NUMERIC NOT NULL DEFAULT 0.000,
  net_wt NUMERIC NOT NULL DEFAULT 0.000,
  stone_wt NUMERIC NOT NULL DEFAULT 0.000,
  huid TEXT,
  status TEXT NOT NULL DEFAULT 'In Vault',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (tenant_id, tag_no)
);

-- 8b. Customers Master
CREATE TABLE IF NOT EXISTS erp_customers (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  branch_id TEXT NOT NULL DEFAULT 'mumbai',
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
  opening_balance NUMERIC NOT NULL DEFAULT 0.00,
  balance_type TEXT NOT NULL DEFAULT 'Dr',
  pending_wt NUMERIC NOT NULL DEFAULT 0.000,
  status TEXT NOT NULL DEFAULT 'Active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (tenant_id, customer_code)
);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON erp_customers(tenant_id, phone);
CREATE INDEX IF NOT EXISTS idx_customers_pan ON erp_customers(tenant_id, pan_no);

-- 8c. Vendor Low Stock Notifications (Branch-Scoped)
CREATE TABLE IF NOT EXISTS erp_vendor_notifications (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  branch_id TEXT NOT NULL DEFAULT 'mumbai',
  branch_name TEXT,
  refill_item_id TEXT NOT NULL,
  item_name TEXT NOT NULL,
  category TEXT NOT NULL,
  purity NUMERIC NOT NULL DEFAULT 91.6,
  current_qty INTEGER NOT NULL DEFAULT 0,
  min_limit_qty INTEGER NOT NULL DEFAULT 0,
  required_qty INTEGER NOT NULL DEFAULT 0,
  est_total_wt_gm NUMERIC NOT NULL DEFAULT 0.000,
  vendor_id TEXT NOT NULL,
  vendor_code TEXT,
  vendor_name TEXT NOT NULL,
  vendor_phone TEXT,
  status TEXT NOT NULL DEFAULT 'Unread',
  triggered_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 9. Staff Users & Role-Based Access Control (Tenant Scoped)
CREATE TABLE IF NOT EXISTS erp_staff_users (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  emp_code TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL,
  branch_id TEXT NOT NULL DEFAULT 'all',
  password TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (tenant_id, emp_code)
);

-- 10. Teams-Style Collaboration Chat (Shop • Vendors • Karagirs)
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_local_partner_chats ON erp_partner_chats(tenant_id, channel_id, created_at);

-- 11. Master Item Definitions & Opening Stock Balance Pool
CREATE TABLE IF NOT EXISTS erp_master_items (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  branch_id TEXT NOT NULL DEFAULT 'mumbai',
  item_code TEXT NOT NULL,
  item_name TEXT NOT NULL,
  item_group TEXT NOT NULL DEFAULT '22K Gold',
  item_category TEXT NOT NULL DEFAULT 'Gold',
  item_type TEXT DEFAULT 'Ornament',
  purity NUMERIC NOT NULL DEFAULT 91.6,
  total_stock_wt NUMERIC NOT NULL DEFAULT 0.000,
  remaining_stock_wt NUMERIC NOT NULL DEFAULT 0.000,
  total_stock_qty INTEGER NOT NULL DEFAULT 0,
  remaining_stock_qty INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (tenant_id, item_code)
);

-- 12. Stock Movements, Grid Configs, Bullion History, Roles & Audit Logs
CREATE TABLE IF NOT EXISTS erp_stock_movements (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  movement_type TEXT NOT NULL,
  voucher_no TEXT,
  item_name TEXT NOT NULL,
  delta_qty NUMERIC NOT NULL DEFAULT 0,
  delta_net_wt NUMERIC NOT NULL DEFAULT 0.000,
  actor_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS erp_grid_configs (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  screen_key TEXT NOT NULL,
  config_json TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (tenant_id, screen_key)
);

CREATE TABLE IF NOT EXISTS erp_bullion_rate_history (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  provider TEXT NOT NULL,
  gold_24k NUMERIC NOT NULL,
  gold_22k NUMERIC NOT NULL,
  gold_20k NUMERIC NOT NULL,
  gold_18k NUMERIC NOT NULL,
  silver_999 NUMERIC NOT NULL,
  is_live INTEGER NOT NULL DEFAULT 0,
  is_manual INTEGER NOT NULL DEFAULT 0,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS erp_roles_permissions (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ten_akshay',
  role_name TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  permissions_json TEXT NOT NULL,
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
  details_json TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS erp_vendor_products (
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
