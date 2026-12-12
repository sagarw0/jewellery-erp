# Swarna Jewellery ERP - Database Architecture

## 1. Overview & Dual Storage Strategy

Swarna Jewellery ERP uses an **Offline-First Hybrid Persistence Model**:
1. **Local Fast Storage (Indexed / localStorage with Repository Pattern)**:
   - Primary operations (POS billing, barcode scanning, order updates) execute with sub-millisecond local latency.
   - Guaranteed uninterrupted operation even when internet connectivity drops in retail showroom basements.
2. **Cloud PostgreSQL Mirror (Supabase)**:
   - Automated two-way sync for multi-branch reporting, off-site backup, and owner mobile audits.

---

## 2. Table Specifications & Schemas

### 2.1 Accounts (`erp_accounts`)
- **Primary Key**: `id` (VARCHAR)
- **Columns**: `account_name`, `group_name`, `mobile_no`, `city`, `state`, `gstin`, `pan_no`, `current_balance`, `metal_balance_gold`, `metal_balance_silver`
- **Purpose**: Unified ledger for customers, karagirs, vendors, and expense accounts.

### 2.2 Vendors & Suppliers (`erp_vendors`)
- **Primary Key**: `id` (VARCHAR)
- **Columns**: `vendor_name`, `contact_person`, `phone`, `gstin`, `city`, `state`, `gold_balance_gm`, `silver_balance_gm`, `cash_balance_inr`
- **Purpose**: Bullion dealers, casting suppliers, and finished ornament wholesalers.

### 2.3 Karagirs / Artisans (`erp_karagirs`)
- **Primary Key**: `id` (VARCHAR)
- **Columns**: `karagir_name`, `contact_person`, `phone`, `skill_specialty`, `pure_gold_balance_gm`, `pure_silver_balance_gm`, `making_balance_inr`
- **Purpose**: Tracking job work, issue/receive of raw metal vs finished ornament, scrap, and melting loss.

### 2.4 New Order Booking (`erp_orders`)
- **Primary Key**: `id` (VARCHAR)
- **Columns**: `order_no`, `order_date`, `delivery_date`, `customer_id`, `customer_name`, `item_type`, `metal_type`, `sample_purity`, `gross_weight_approx`, `advance_cash`, `advance_gold_gm`, `assigned_karagir`, `status`
- **Purpose**: Custom manufacturing order lifecycles from customer advance through karagir job card to final delivery.

### 2.5 Purchases (`erp_purchases`)
- **Primary Key**: `id` (VARCHAR)
- **Columns**: `purchase_no`, `purchase_date`, `vendor_id`, `vendor_name`, `gross_weight`, `net_weight`, `purity`, `fine_weight`, `rate_per_gram`, `total_amount`, `gst_amount`, `is_old_gold`
- **Purpose**: Tracking Bullion purchase invoices, Finished Ornament GST bills, and Old Gold (URD) inward.

### 2.6 Refineries & Melting Batches (`erp_refineries`)
- **Primary Key**: `id` (VARCHAR)
- **Columns**: `batch_no`, `batch_date`, `refinery_name`, `input_gross_weight`, `expected_purity`, `output_pure_weight`, `melting_loss_weight`, `recovery_rate`, `status`
- **Purpose**: Tracking old gold scrap sent to refinery, assay certificates, fire assay testing, and 99.9% 24K bars returned.

### 2.7 DayBook (`erp_daybook`)
- **Primary Key**: `id` (VARCHAR)
- **Columns**: `entry_no`, `entry_date`, `account_id`, `account_name`, `voucher_type`, `debit_amount`, `credit_amount`, `debit_metal_gm`, `credit_metal_gm`, `narration`
- **Purpose**: Double-entry financial journal tracking every cash, bank, and metal movement for daily closing.

### 2.8 Stock & Inventory (`erp_stock`)
- **Primary Key**: `id` (VARCHAR)
- **Columns**: `tag_no`, `barcode`, `item_name`, `category`, `metal_type`, `purity`, `gross_weight`, `net_weight`, `stone_weight`, `fine_weight`, `making_charge_type`, `making_rate`, `huid`, `status`
- **Purpose**: Per-piece RFID/Barcode tracked showroom inventory and safe inventory.

---

## 3. SQL DDL Files Location

Canonical SQL scripts are maintained in:
- `database/sql/local_schema.sql`: Client-side structure and migration definitions.
- `database/sql/supabase_schema.sql`: Supabase PostgreSQL tables, RLS policies, indexes, and triggers.
