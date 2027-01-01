// TypeScript Definitions for Modernized Field-Preserved Jewellery ERP

export type NavSection =
  | 'dashboard'
  | 'branches'
  | 'masters'
  | 'transactions'
  | 'accounts'
  | 'stock'
  | 'catalogue'
  | 'reports'
  | 'gold_scheme'
  | 'messenger'
  | 'backup'
  | 'settings'
  | 'field_dictionary';

export type MasterSubView = 'account_master' | 'customer_master' | 'vendor_master' | 'karagir_master' | 'item_creation' | 'barcode';
export type TransactionSubView = 'new_order' | 'purchase' | 'refinery_in' | 'sales_invoice';
export type AccountSubView = 'day_book' | 'book_display' | 'account_display';
export type StockSubView = 'stock_report' | 'stock_refill' | 'catalogue';

// ----------------------------------------------------
// Theme Types & Customization (Strict 3 Luxury Themes)
// ----------------------------------------------------
export type ThemeId =
  | 'apple-glass'
  | 'modern-dark'
  | 'royal-gold'
  | 'sapphire-glass'
  | 'obsidian-velvet'
  | 'custom';

export type UserRole =
  | 'Owner'
  | 'Super Admin'
  | 'Admin'
  | 'Manager'
  | 'Cashier'
  | 'Sales Executive'
  | 'Inventory Manager'
  | 'Barcode Operator'
  | 'Accountant'
  | 'Karagir'
  | 'Vendor'
  | (string & {});

export type RolePermissionAction =
  | 'view'
  | 'add'
  | 'edit'
  | 'delete'
  | 'print'
  | 'download'
  | 'approve'
  | 'configure';

export type RbacModuleKey =
  | 'dashboard'
  | 'branches'
  | 'item_creation'
  | 'opening_stock'
  | 'barcode'
  | 'stock_transfer'
  | 'grid_settings'
  | 'sales'
  | 'order_booking'
  | 'purchase'
  | 'refinery'
  | 'customer_master'
  | 'vendor_master'
  | 'karagir_master'
  | 'account_master'
  | 'accounts'
  | 'stock'
  | 'reports'
  | 'bullion_rates'
  | 'catalogue'
  | 'gold_scheme'
  | 'messenger'
  | 'backup'
  | 'employee_access'
  | 'settings';

export type RbacModulePermissionMap = Partial<
  Record<RbacModuleKey, Partial<Record<RolePermissionAction, boolean>>>
>;

export interface DynamicRoleDefinition {
  id: string;
  tenant_id: string;
  role_name: string;
  description: string;
  is_system?: boolean;
  is_active: boolean;
  permissions: RbacModulePermissionMap;
  updated_at?: string;
}

export interface AuditLogEntry {
  id: string;
  tenant_id: string;
  actor_code: string;
  actor_name: string;
  action: string;
  module: string;
  target_id?: string;
  details?: Record<string, unknown>;
  created_at: string;
}

export interface BullionRateHistoryRecord {
  id: string;
  tenant_id: string;
  provider: string;
  gold_24k: number;
  gold_22k: number;
  gold_20k: number;
  gold_18k: number;
  gold_14k: number;
  silver_999: number;
  silver_925: number;
  usd_inr?: number;
  spot_xau_usd?: number;
  is_live: boolean;
  is_manual: boolean;
  formula_meta?: Record<string, unknown>;
  fetched_at: string;
  created_by?: string;
}

export interface StockMovementRecord {
  id: string;
  tenant_id: string;
  branch_id?: BranchId;
  movement_type:
    | 'opening_stock'
    | 'barcode_created'
    | 'transfer_loose_to_barcode'
    | 'transfer_barcode_to_loose'
    | 'sale_deducted'
    | 'return_restored'
    | 'purchase_inward'
    | 'refinery_melt'
    | 'item_modified'
    | 'item_deleted';
  voucher_no?: string;
  manual_no?: string;
  source_stock_id?: string;
  item_name: string;
  before_qty: number;
  after_qty: number;
  delta_qty: number;
  before_net_wt: number;
  after_net_wt: number;
  delta_net_wt: number;
  tags_affected?: string[];
  notes?: string;
  actor_code?: string;
  created_at: string;
}

export type BranchId = 'all' | 'mumbai' | 'pune' | 'thane' | (string & {});

export interface TenantConfig {
  id: string;
  slug: string;
  shop_code: string;
  custom_domain?: string;
  company_name: string;
  headquarters: string;
  huid_license: string;
  support_phone: string;
  helpline?: string;
  primary_color?: string;
  is_demo?: boolean;
  plan_status?: 'Active' | 'Trial' | 'Suspended';
  plan_name?: string;
  owner_name?: string;
  owner_code?: string;
  sale_date?: string;
  sale_amount?: number;
  sold_notes?: string;
  status: 'Active' | 'Inactive';
  created_at: string;
}

export type SequenceDocumentType =
  | 'SALE_INV'
  | 'ESTIMATE'
  | 'ORDER'
  | 'PURCHASE'
  | 'VENDOR_PO'
  | 'CUSTOMER'
  | 'VENDOR'
  | 'EMPLOYEE';

export interface DocumentSequenceConfig {
  id: string;
  tenant_id: string;
  scope_branch_id: string;    // Branch ID (e.g. 'mumbai') or 'ALL'
  doc_type: SequenceDocumentType;
  fy: string;                 // Financial year e.g. '26-27' or '*'
  prefix: string;             // e.g. 'INV/MUM/26-27/'
  last_number: number;        // Atomically incremented only when saved
  padding_digits: number;     // Zero-pad width e.g. 4 -> 0001
  updated_at: string;
}

export interface BranchInfo {
  id: BranchId;
  tenant_id?: string;
  code: string;
  name: string;
  shortName: string;
  city: string;
  state: string;
  address: string;
  gstin: string;
  license: string;
  phone: string;
  managerName: string;
  email?: string;
  tag?: string;
  isHeadOffice?: boolean;
  status: 'Active' | 'Inactive';
}

export interface AuthUser {
  code: string;
  name: string;
  role: UserRole;
  roles?: string[];
  module_permissions?: RbacModulePermissionMap;
  isOwner?: boolean;
  status?: 'Active' | 'Inactive' | 'Suspended';
  branch: string;
  branchId: BranchId;
  tenantId?: string;
  companyName?: string;
  allowedBranchIds?: BranchId[];
  phone?: string;
  partnerId?: string;
  partnerType?: 'vendor' | 'karagir';
}

export type UiDensity = 'compact' | 'comfortable';

export type GlassBlurIntensity = 'low' | 'standard' | 'ultra' | 'solid';
export type CardCornerRadius = 'standard' | 'squircle' | 'ultra';
export type ShadowGlowDepth = 'minimal' | 'deep' | 'glow';

export type CardTextSize = 'small' | 'medium' | 'large' | 'xlarge';
export type CardFontWeight = 'normal' | 'medium' | 'semibold' | 'bold';

export interface DashboardCardTypographyConfig {
  textSize: CardTextSize;
  fontWeight: CardFontWeight;
  isItalic: boolean;
  titleColorHex?: string;
  valueColorHex?: string;
  labelColorHex?: string;
}

export interface CustomThemeConfig {
  presetId: ThemeId;
  bgBaseHex: string;
  accentHex: string;
  brightness: number; // -50 to +50
  glassBlur?: GlassBlurIntensity;
  cornerRadius?: CardCornerRadius;
  shadowDepth?: ShadowGlowDepth;
  cardTypography?: DashboardCardTypographyConfig;
  isCustom: boolean;
}

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  subtitle: string;
  isDark: boolean;
  swatchPrimary: string;
  swatchSecondary: string;
  bgBaseHex?: string;
  bgGradient: string;
  cardBg: string;
  cardBorder: string;
  cardHover: string;
  primaryBtn: string;
  secondaryBtn: string;
  accentText: string;
  badgeBg: string;
  headerBg: string;
  appBg: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  subnavBg: string;
  activePill: string;
  inputBorder: string;
  inputBg: string;
  tableHeaderBg: string;
  tableRowHover: string;
  glassCard: string;
  glassBorder: string;
}

// ----------------------------------------------------
// 1. Account Master & Groups (Spec #3, #4)
// ----------------------------------------------------
export interface CardCharges {
  card_charges: boolean;        // "Card Charges"
  for_customer_pct: number;     // "For Customer in %"
  for_us_pct: number;           // "For Us in %"
}

export interface AccountMaster {
  account_code: string;         // "Account Code"
  account_name: string;         // "Account Name"
  account_type: string;         // "Account Type" (e.g. Assets, Liabilities, Expense, Income)
  account_group: string;        // "Account Group" (Bank Charges, Cash Account, CGST1P5, etc.)
  opening_balance: number;      // "Opening Balance"
  balance_type: 'Dr' | 'Cr';
  card_charges: CardCharges;
  phone?: string;
  area?: string;
  created_at?: string;
}

// ----------------------------------------------------
// 1b. Vendor Master / Supplier Management
// ----------------------------------------------------
export type VendorType =
  | 'Bullion Dealer'
  | 'Manufacturer / Karigar'
  | 'Casting Unit'
  | 'Diamond Merchant'
  | 'Silver Artisan'
  | 'Wholesaler'
  | 'Packaging & Others';

export interface Vendor {
  id: string;
  vendor_code: string;         // e.g. "SUP-101", "VEN-102"
  vendor_name: string;         // e.g. "MMTC-PAMP India Bullion Ltd"
  contact_person?: string;     // e.g. "Rajesh Sharma"
  phone: string;               // e.g. "+91 98200 11223"
  email?: string;              // e.g. "bullion@mmtc.com"
  gstin?: string;              // e.g. "27AABCM8921J1ZX"
  pan_no?: string;             // e.g. "AABCM8921J"
  city: string;                // e.g. "Mumbai"
  state: string;               // e.g. "Maharashtra (27)"
  address?: string;            // e.g. "Plot 14, Bullion Complex, Zaveri Bazaar"
  pincode?: string;            // e.g. "400002"
  vendor_type: VendorType;
  bank_name?: string;          // e.g. "HDFC Bank Ltd"
  bank_account_no?: string;    // e.g. "50200089211244"
  ifsc_code?: string;          // e.g. "HDFC0000145"
  branch_name?: string;        // e.g. "Fort Mumbai"
  credit_limit?: number;       // ₹ Credit Limit
  credit_days?: number;        // Credit Period in Days
  opening_balance_gold_fine_gm?: number; // Pure Gold fine weight balance (g)
  opening_balance_silver_fine_gm?: number; // Pure Silver fine weight balance (g)
  opening_balance_cash: number; // ₹ Opening ledger amount
  balance_type: 'Cr' | 'Dr';    // 'Cr' = Payable (We owe), 'Dr' = Receivable (Advance paid)
  status: 'Active' | 'Inactive';
  tenant_id?: string;
  onboarded_branch_id?: BranchId;
  onboarded_branch_name?: string;
  allowed_branch_ids?: BranchId[]; // Branch IDs this vendor is registered/authorized to supply
  portal_access_enabled?: boolean;
  portal_pin?: string;
  notes?: string;
  created_at?: string;
}

export type KaragirSpecialty =
  | 'Mangalsutra & Antique Filigree'
  | 'Bangles, Kada & CNC Machine'
  | 'Nakas, Temple Jewellery & Choker'
  | 'Casting Rings, Solitaires & Studs'
  | 'Micro-Prong Setting & Rhodium'
  | 'Plain Gold Chains & Kolhapuri Saaj'
  | 'Silver Articles & Utensils'
  | 'Diamond Setting Specialist'
  | 'General Goldsmith';

export interface Karagir {
  id: string;
  karagir_code: string;         // e.g. "KARA-101"
  karagir_name: string;         // e.g. "Soni Govindbhai & Sons"
  contact_person?: string;      // e.g. "Govindbhai Soni"
  phone: string;                // e.g. "+91 98920 44556"
  email?: string;
  specialty: KaragirSpecialty | string;
  workshop_name?: string;       // e.g. "Dadar Jewellery Workshop Unit 4"
  address: string;
  city: string;
  state: string;
  pincode?: string;
  pan_no?: string;
  gstin?: string;
  default_making_rate_per_gm: number; // e.g. ₹380/g
  default_wastage_pct: number;        // e.g. 1.5%
  opening_balance_gold_fine_gm: number; // Pure Gold fine weight balance (g)
  opening_balance_silver_fine_gm: number;
  opening_balance_cash: number;       // ₹ Opening ledger amount
  balance_type: 'Cr' | 'Dr';          // 'Cr' = Payable to karagir, 'Dr' = Advance paid
  bank_name?: string;
  bank_account_no?: string;
  ifsc_code?: string;
  branch_name?: string;
  active_jobs_count?: number;
  status: 'Active' | 'Inactive';
  notes?: string;
  created_at?: string;
}

// ----------------------------------------------------
// 2. New Order Booking (Spec #20, #21, #22, #23, #24)
// ----------------------------------------------------
export type NewOrderTab =
  | 'new_order_booking'
  | 'submit_order_to_karagir'
  | 'issue_material_to_karagir'
  | 'receive_order_from_karagir'
  | 'new_order_sales_invoice'
  | 'new_order_report'
  | 'advance';

export interface NewOrderItem {
  id: string;
  trans_type: string;           // "TransType" (e.g. Order, Repair, Jobwork)
  item_name: string;            // "Item Name"
  description: string;          // "Description"
  qty: number;                  // "QTY"
  gross_wt: number;             // "GrossWt"
  black_beats: number;          // "Black.Beats" (black beads in mangalsutra)
  stone_wt: number;             // "StoneWt"
  stone_amt: number;            // "StoneAmt"
  net_wt: number;               // "NetWt" = GrossWt - Black.Beats - StoneWt
  purity: number;               // "Purity" (e.g. 91.6, 75.0, 99.5)
  mkg_per_gm: number;           // "Mkg/Gm"
  mkg_amt: number;              // "MkgAmt"
  hallm_charges: number;        // "HallM.Charges"
  making_pct: number;           // "Making%"
  item_amt: number;             // Calculated total for line
  image_url?: string;           // Design / Ornament sample picture
}

export interface NewOrderHeader {
  customer_n: string;           // "Customer N" (Customer Name)
  address: string;              // "Address"
  ph_no: string;                // "Ph.No"
  remark: string;               // "Remark"
  area: string;                 // "Area"
  aadhar_no: string;            // "Aadhar No"
  pan_card: string;             // "Pan Card"
  bill_type: string;            // "Bill Type" (Estimate, Tax Invoice, Order)
  n5: string;                   // "N5" (Legacy Special Code/Category)
  bill_date: string;            // "Bill Date"
  delivery_date: string;        // "Delivery Date"
  manual_no: string;            // "Manual No"
  state: string;                // "State"
  salesman: string;             // "Salesman"
  gst_not_required: boolean;    // "GST Not Required"
  close_order: boolean;         // "Close Order"
  design_photo?: string;        // Master design / customer reference sample image
}

export interface NewOrderPayment {
  left_payment_type?: string;    // "Payment Type"
  left_amount?: number;          // "Amount"
  left_bank_name?: string;       // "Bank Name"
  left_voucher_no?: string;      // "Voucher No"
  left_cheque_date?: string;     // "Cheque Date"

  rate_cut_gold_wt?: number;     // "Rate Cut Gold Wt"
  rate_cut_gold_rate?: number;   // "Rate Cut Gold Rate"
  rate_cut_gold_amount?: number; // "Rate Cut Gold Amount"
  rate_cut_silver_wt?: number;   // "Rate Cut Silver Wt"
  rate_cut_silver_rate?: number; // "Rate Cut Silver Rate"
  rate_cut_silver_amount?: number; // "Rate Cut Silver Amount"

  gold_adv_wt?: number;          // "Gold Adv Wt"
  gold_adv_purity?: number;      // "Purity"
  gold_adv_fin_wt?: number;      // "Fin Wt"
  silver_adv_wt?: number;        // "Silver Adv Wt"
  silver_adv_purity?: number;    // "Purity"
  silver_adv_fin_wt?: number;    // "Fin Wt"

  old_gold_gross_wt?: number;    // "Old Gold - GrossWt"
  old_gold_dust?: number;        // "Dust"
  old_gold_net_wt?: number;      // "NetWt"
  old_gold_purity?: number;      // "Purity"
  old_gold_fin_wt?: number;      // "FinWt"
  old_gold_rate?: number;        // "Rate"
  old_gold_amt?: number;         // "Amount"

  old_silver_gross_wt?: number;  // "Old Silver - GrossWt"
  old_silver_dust?: number;      // "Dust"
  old_silver_net_wt?: number;    // "NetWt"
  old_silver_purity?: number;    // "Purity"
  old_silver_fin_wt?: number;    // "FinWt"
  old_silver_rate?: number;      // "Rate"
  old_silver_amt?: number;       // "Amount"

  total_amount?: number;         // "Total Amount"
  discount?: number;             // "Discount"
  balance_due?: number;          // "Balance Due"

  cash_received?: number;
  cash_payment_type?: string;
  cash_amount?: number;
  cash_bank_name?: string;
  cash_cheque_no?: string;
  cash_cheque_date?: string;

  gst_pct: number;
  hgst_pct?: number;
  mgst_pct?: number;
  gst_amt: number;
  hgst_amt?: number;
  mgst_amt?: number;

  advance_amt: number;
  other_amt: number;
  urd_bill_no?: string;
  bank_amt?: number;

  amount: number;
  bill_discount: number;
  total_discount?: number;
  purchase_amt: number;
  cash_final_amount?: number;
  balance_amount: number;
  manual_urd_amt?: number;
}

export interface KaragirAssignment {
  karagir_id: string;
  karagir_name: string;
  karagir_phone?: string;
  assigned_date: string;
  promised_date: string;
  issued_metal_type: string; // e.g. '24K Gold Bar', '916 Wire', '999 Fine Silver'
  issued_gross_wt: number;
  issued_purity: number;
  issued_fine_wt: number;
  alloy_added_wt?: number;
  karagir_rate_per_gm: number;
  agreed_making_charges: number;
  wastage_pct: number;
  special_instructions?: string;
  voucher_no: string;
  status: 'Assigned' | 'In Progress' | 'Received' | 'Polished' | 'Cancelled';
  received_gross_wt?: number;
  received_net_wt?: number;
  received_date?: string;
  return_scrap_wt?: number;
  design_photo?: string;        // Reference photo sent to karagir
  karagir_received_at?: string;
  karagir_submitted_at?: string;
  karagir_notes?: string;
  claimed_making_charges?: number;
  portal_link?: string;
}

export interface NewOrderBookingRecord {
  id: string;
  tenant_id?: string;
  order_no: string;
  branch_id?: string;
  header: NewOrderHeader;
  items: NewOrderItem[];
  payment: NewOrderPayment;
  status: string;
  assigned_karagir?: string;
  karagir_issue_date?: string;
  karagir_delivery_date?: string;
  karagir_assignment?: KaragirAssignment;
  design_photo?: string;
  design_photos?: string[];
  created_at: string;
}

// ----------------------------------------------------
// 3. Refinery In (Spec #25 to #32)
// ----------------------------------------------------
export type RefineryTab =
  | 'new_refinery'
  | 'refinery_in'
  | 'refinery_out'
  | 'account_cum_stock_display'
  | 'purchase_consignment';

export interface RefineryHeader {
  refinery_name: string;        // "Refinery Name"
  remark: string;               // "Remark"
  payment_mode: 'Cash' | 'Credit'; // "Cash" / "Credit"
  invoice_prefix: string;       // "Invoice Prefix"
  manual_no: string;            // "Manual No"
  invoice_date: string;         // "Invoice Date"
  invoice_no: string;           // "Invoice No"
  state: string;                // "State"
  gst_not_required: boolean;    // "GST Not Required"
}

export interface RefineryMaterialInItem {
  id: string;
  source_stock_id?: string;
  no: number;                   // "No"
  trans_type: string;           // "TransType"
  item_name: string;            // "Itemname"
  qty?: number;                 // "Qty / Units"
  gross_wt: number;             // "GrossWt"
  net_wt: number;               // "NetWt"
  purity: number;               // "Purity"
  fin_wt: number;               // "FinWt" = NetWt * Purity / 100
  rate: number;                 // "Rate"
  amount: number;               // "Amount"
  refinery_loss: number;        // "RefineryLoss"
  refinery_profit: number;      // "RefineryProfit"
  total_amt: number;            // "Total.Amt"
  making_on_qty: number;        // "Making On Qty"
}

export interface RefineryWeightSummary {
  balance_wgt_grswt: number;    // "Balance Wgt - GrsWt -"
  net_wgt: number;              // "NetWgt -"
  fin_wgt: number;              // "FinWgt -"
}

export interface RefineryCalculation {
  against_refout_bill_no: string; // "Against Refout Bill No"
  by_cash: number;              // "By Cash"
  payment_type: string;         // "Payment Type"
  by_cheque: number;            // "By Cheque"
  bank_name: string;            // "Bank Name"
  cheque_no: string;            // "Cheque No"
  cheque_date: string;          // "Cheque Date"
  details: string;              // "Details"

  // Tax
  gst_pct: number;              // "GST"
  hgst_pct: number;             // "HGST"
  mgst_pct: number;             // "MGST"
  tds_pct: number;              // "TDS"
  gst_amt: number;
  hgst_amt: number;
  mgst_amt: number;
  tds_amt: number;

  // Amounts
  purchase_amt: number;         // "Purchase Amt."
  discount: number;             // "Discount"
  sales_amt: number;            // "Sales Amt."
  bill_amount: number;          // "Bill Amount"
  sub_tax: number;              // "Sub Tax"
  tcs_tax_pct: number;          // "TCS Tax %"
  tcs_tax_amt: number;          // "TCS Tax Amt"
  paid_amount: number;          // "Paid Amount"
  net_balance: number;          // "Net Balance" (positive = Vendor Cr, negative = settles prev Cr / Advance Dr)
  settlement_mode?: 'Paid' | 'Credit' | 'Metal' | 'Split';
  paid_submode?: 'Cash' | 'Bank' | 'Cash+Bank';
  paid_metal_wt_eq?: number;    // Grams settled via Cash / Bank
  credit_wt_fine?: number;      // Remaining fine metal weight kept on credit with vendor (g)
  credit_wt_net?: number;       // Remaining net weight equivalent kept on credit with vendor (g)
  vendor_gold_wt_delta?: number;   // Signed Fine Gold weight delta applied to Vendor Ledger (+Cr / -settled)
  vendor_silver_wt_delta?: number; // Signed Fine Silver weight delta applied to Vendor Ledger (+Cr / -settled)
  metal_provided?: {
    category: 'Gold' | 'Silver';
    item_name: string;
    gross_wt: number;
    purity: number;
    net_wt: number;
    fine_wt: number;
    rate_per_gm: number;
    amount: number;
    stock_id?: string;
  };
}

export interface RefineryRecord {
  id: string;
  branch_id?: string;
  header: RefineryHeader;
  items: RefineryMaterialInItem[];
  weight_summary: RefineryWeightSummary;
  calculation: RefineryCalculation;
  created_at: string;
}

// ----------------------------------------------------
// 4. Purchase Invoice (Spec #33, #34, #35, #36, #37)
// ----------------------------------------------------
export type PurchaseTab =
  | 'supplier'
  | 'purchase_bill'
  | 'payment'
  | 'account_display'
  | 'account_cum_stock_display'
  | 'purchase_consignment'
  | 'stock_cash_settlement';

export interface PurchaseHeader {
  supplier_name: string;        // "Supplier Name"
  remark: string;               // "Remark"
  payment_mode: 'Cash' | 'Credit' | 'Paid' | 'Metal' | 'Split';
  invoice_prefix: string;       // "Invoice Prefix"
  manual_no: string;            // "Manual No"
  invoice_date: string;         // "Invoice Date"
  invoice_no: string;           // "Invoice No"
  state: string;                // "State"
  gst_not_required: boolean;    // "GST Not Required"
  weightwise: boolean;          // "Weightwise"
}

export interface PurchaseItem {
  id: string;
  trans_type: string;           // "TransType"
  item_name: string;            // "Itemname"
  qty: number;                  // "QTY"
  gross_wt: number;             // "GrossWt"
  black_b: number;              // "Black.B"
  stone_wt: number;             // "StoneWt"
  net_wt: number;               // "NetWt"
  purity: number;               // "Purity"
  rate: number;                 // "Rate"
  amount: number;               // "Amount"
  wastage_pct: number;          // "Wastage%"
  fin_plus_wastage: number;     // "Fin+Wastage"
  total_amt: number;            // "Total.Amt"
  huid: string;                 // "HUID" (6-character unique identifier)
}

export interface PurchasePayment {
  by_cash: number;              // "By Cash"
  payment_type: string;         // "Payment Type"
  by_cheque: number;            // "By Cheque"
  bank_name: string;            // "Bank Name"
  cheque_no: string;            // "Cheque No"
  cheque_date: string;          // "Cheque Date"
  details: string;              // "Details"

  gst_pct: number;
  hgst_pct: number;
  mgst_pct: number;
  tds_pct: number;
  gst_amt: number;
  hgst_amt: number;
  mgst_amt: number;
  tds_amt: number;

  purchase_amt: number;         // "Purchase Amt."
  discount: number;             // "Discount"
  sales_amt: number;            // "Sales Amt."
  bill_amount: number;          // "Bill Amount"
  sub_tax: number;              // "Sub Tax"
  tcs_tax_pct: number;          // "TCS Tax %"
  tcs_tax_amt: number;          // "TCS Tax Amt"
  paid_amount: number;          // "Paid Amount"
  net_balance: number;          // "Net Balance" (positive = Vendor Cr, negative = settles prev Cr / Advance Dr)
  settlement_mode?: 'Paid' | 'Credit' | 'Metal' | 'Split';
  paid_submode?: 'Cash' | 'Bank' | 'Cash+Bank';
  paid_metal_wt_eq?: number;    // Grams settled via Cash / Bank
  credit_wt_fine?: number;      // Remaining fine metal weight kept on credit with vendor (g)
  credit_wt_net?: number;       // Remaining net weight equivalent kept on credit with vendor (g)
  vendor_gold_wt_delta?: number;   // Signed Fine Gold weight delta applied to Vendor Ledger (+Cr / -settled)
  vendor_silver_wt_delta?: number; // Signed Fine Silver weight delta applied to Vendor Ledger (+Cr / -settled)
  metal_provided?: {
    category: 'Gold' | 'Silver';
    item_name: string;
    gross_wt: number;
    purity: number;
    net_wt: number;
    fine_wt: number;
    rate_per_gm: number;
    amount: number;
    stock_id?: string;
  };
}

export interface PurchaseRecord {
  id: string;
  tenant_id?: string;
  branch_id?: string;
  header: PurchaseHeader;
  items: PurchaseItem[];
  payment: PurchasePayment;
  created_at: string;
}

// ----------------------------------------------------
// 5. Day Book (Spec #10, #11, #12, #13)
// ----------------------------------------------------
export type DayBookTab = 'cash_book' | 'stock_book' | 'sales_book' | 'summary';

export interface DayBookEntry {
  id: string;
  branch_id?: string;
  invoice_type: string;         // "InvoiceType"
  invoice_no: string;           // "Invoice.No"
  total_amt: number;            // "Total.Amt"
  urd_amt: number;              // "URD.Amt"
  net_amt: number;              // "Net.Amt"
  cash_received: number;        // "Cash.Received"
  cash_payment: number;         // "Cash.Payment"
  bank_received: number;        // "Bank.Received"
  bank_payment: number;         // "Bank.Payment"
  date: string;                 // "Date"
  details: string;              // "Details"
  total_amt_without_disc: number; // "Total Amt without Disc"
}

export interface DayBookSummary {
  total_cash_opening: number;   // "Total Cash Opening"
  total_cash_closing: number;   // "Total Cash Closing"
  bank_opening: number;         // "Bank Opening"
  bank_closing: number;         // "Bank Closing"
}

// ----------------------------------------------------
// 6. Book Display (Spec #6, #7, #8, #9)
// ----------------------------------------------------
export type BookType =
  | 'Sales Book'
  | 'Cash Book'
  | 'Sales Return Book'
  | 'Sundry Debtor'
  | 'Purchase'
  | 'Sundry Creditor'
  | 'Purchase Return Book'
  | 'Credit Limit Locking'
  | 'Journal';

export interface SundryDebtorRow {
  sr_no: number;                // "Sr No"
  code: string;                 // "Code"
  customer_name: string;        // "Customer Name"
  opening_bal: number;          // "Opening Bal."
  tot_amt_inc_opening: number;  // "Tot. Amt. Inc. Opening"
  received_amt: number;         // "Received Amt."
  balance: number;              // "Balance"
  pending_wt: number;           // "Pending WT" (in Grams)
  phone: string;                // "Phone"
  branch_id?: string;           // Mapped branch ID for branch-scoped receivables
  due_date?: string;            // Optional payment due date (YYYY-MM-DD)
}

export interface ColumnSetting {
  id: string;
  label: string;
  visible: boolean;
  width: number;
  order: number;
}

// ----------------------------------------------------
// 7. Stock Report & Inventory
// ----------------------------------------------------
export interface StockFilter {
  select_type: string;          // "Select Type" (Gold, Silver, Platinum, Diamond)
  select_details: string;       // "Select Details" (All, Tagged, Loose)
  format: string;               // "Format" (Summary, Itemwise, Categorywise)
  show_all_items: boolean;      // "Show All Items"
  per: string;                  // "Per" (Gram, Piece, Carat)
  value: string;                // "Value" (Tag Rate, Fine Rate, Market Rate)
  dont_show_urd_item: boolean;  // "Don't Show URD Item"
}

export interface StockItem {
  id: string;
  item_name: string;            // "Item Name"
  item_code?: string;
  item_group?: string;
  qty: number;                  // "Qty"
  gross_wt: number;             // "Gross Wt."
  net_wt: number;               // "Net Wt."
  fine_wt: number;              // "Fine Wt."
  purity: number;
  category: string;             // Gold, Silver, Imitation, URD Gold, URD Silver, Non, Diamond, Platinum
  tag_no?: string;
  huid?: string;
  is_urd: boolean;
  is_loose?: boolean;
  is_printed?: boolean;
  printed_at?: string;
  print_count?: number;
  rate_per_gm: number;
  total_value: number;
  image_url?: string;
  source_invoice_no?: string;
  supplier_name?: string;
  inward_date?: string;
  branch_id?: string;
  catalogue_published?: boolean;
  shop_id?: string;
  catalogue_description?: string;
  catalogue_price_override?: number;
  catalogue_featured?: boolean;
  // Extended Jewellery & Barcode Studio Attributes
  black_b?: number;
  stone_wt?: number;
  stone_rate?: number;
  stone_amt?: number;
  diamond_wt?: number;
  diamond_rate?: number;
  diamond_amt?: number;
  bag_wt?: number;
  total_bag_wt?: number;
  add_wt?: number;
  less_wt?: number;
  final_wt?: number;
  wastage_pct?: number;
  wastage_per_gm?: number;
  loss_wt?: number;
  making_per_gm?: number;
  making_pct?: number;
  making_fixed?: number;
  making_amt?: number;
  fix_rate?: number;
  making_in_kg?: number;
  making_on_qty?: number;
  making_type?: 'per_gm' | 'per_piece' | 'pct';
  vat_pct?: number;
  reorder_val?: number;
  salesman?: string;
  location?: string;
  shelf_tray?: string;
  size?: string;
  manual_tag?: string;
  hsn_code?: string;
  description?: string;
  description2?: string;
  code1?: string;
  pur_rate?: number;
  pur_wastage_pct?: number;
  pur_wastage_per_gm?: number;
  pur_making_per_gm?: number;
  pur_making_pct?: number;
  pur_making_qty?: number;
  shape?: string;
  colour?: string;
  clarity?: string;
  barcode_weight?: number;
  grs_wt1?: number;
  hallmark_charges?: number;
  extra_fields?: Record<string, string | number | boolean | undefined>;
}

export interface StockRefillItem {
  id: string;
  tenant_id?: string;
  branch_id?: BranchId;
  item_name: string;            // Item Description
  category: string;             // Gold, Silver, Diamond, Platinum, Bullion
  purity: number;               // 91.6, 75.0, 99.99, 92.5
  desired_stock: number;        // Target/Desired Min Stock (Pcs)
  sold_stock: number;           // Sold Stock in period (Pcs)
  current_stock: number;        // Current Available Stock (Pcs) = desired - sold (or current balance)
  gross_wt_per_unit: number;    // Approx weight per pc (gm)
  vendor_id?: string;
  vendor_name: string;          // Assigned Preferred Maker/Supplier
  vendor_phone: string;         // WhatsApp contact phone (e.g. 919820123456)
  last_refill_date?: string;
  status: 'critical' | 'low' | 'adequate' | 'surplus';
  urgency: 'HIGH' | 'MEDIUM' | 'NORMAL';
  is_ordered?: boolean;
  last_order_timestamp?: string;
}

// ----------------------------------------------------
// 8. Item Creation & Opening Stock Masters
// ----------------------------------------------------
export interface ItemMasterDefinition {
  id: string;
  item_name: string;
  item_type: string;            // Ring, Chain, Bangle, Necklace, Mangalsutra, Earring, Coin, etc.
  item_group: string;           // Gold, Silver, 1gm Imitation, URD Gold, URD Silver, Diamond, Platinum
  design: string;               // Casted, Handmade, Laser Cut, Filigree, Antique, Plain, Studded
  weight_or_qty: 'Weight' | 'QTY';
  total_stock_weight: number;   // Total batch weight added by owner
  remaining_weight: number;     // Remaining weight available to convert into tagged barcodes
  image_url?: string;
  created_at: string;
}

export interface OpeningStockItem {
  id: string;
  item_name: string;
  gross_wt: number;
  net_wt: number;
  black_beats: number;
  stone_wt: number;
  diamond_cts: number;
  bag_wt: number;
  purity: number;
  final_wt: number;
  qty: number;
  size?: string;
}

// ----------------------------------------------------
// 9. Barcode Studio & Tagging
// ----------------------------------------------------
export interface BarcodeTagItem {
  id: string;
  sr_no: number;
  tag_no: string;
  item_name: string;
  item_type: string;
  category: string;
  tray?: string;
  section?: string;
  attachment?: string;
  qty: number;
  gross_wt: number;
  net_wt: number;
  purity: number;
  black_b: number;
  stone_wt: number;
  making_per_gm: number;
  making_pct: number;
  size: string;
  hallmark_charges: number;
  huid: string;
  manual_tag: string;
  is_printed: boolean;
  is_loose: boolean;
  image_url?: string;
  created_at?: string;
}

export interface GridColumnConfig {
  key: string;
  label: string;
  systemField?: string;
  dbField?: string;
  width: number;
  visible: boolean;
  align: 'left' | 'right' | 'center';
  isNumeric?: boolean;
}

export interface BarcodeGridRow {
  id: string;
  tag: string;
  item_name?: string;
  item_group?: string;
  qty: string | number;
  gross_wt: string | number;
  net_wt: string | number;
  purity: string | number;
  bag_wt?: string | number;
  total_bag_wt?: string | number;
  black_b: string | number;
  stone_wt: string | number;
  stone_rate?: string | number;
  stone_amt?: string | number;
  diamond_wt: string | number;
  diamond_rate?: string | number;
  diamond_amt?: string | number;
  wastage_pct?: string | number;
  wastage_per_gm?: string | number;
  final_wt?: string | number;
  mkg_gm: string | number;
  making_fixed?: string | number;
  fix_rate?: string | number;
  making_in_kg?: string | number;
  reorder_val?: string | number;
  making_pct: string | number;
  vat_pct?: string | number;
  salesman?: string;
  making_on_qty?: string | number;
  new_item_code?: string;
  hsn_code?: string;
  add_wt?: string | number;
  less_wt?: string | number;
  description?: string;
  purchase_rate?: string | number;
  description2?: string;
  code1?: string;
  hallmark_charges: string | number;
  huid: string;
  supplier_name?: string;
  entry_date?: string;
  pur_wastage_pct?: string | number;
  pur_wastage_per_gm?: string | number;
  pur_making_per_gm?: string | number;
  pur_making_pct?: string | number;
  pur_making_qty?: string | number;
  shape?: string;
  colour?: string;
  clarity?: string;
  barcode_weight?: string | number;
  grs_wt1?: string | number;
  manual_tag: string;
  image_url?: string;
  source_lot_id?: string;
  source_stock_id?: string;
  source_invoice_no?: string;
  location?: string;
  shelf_tray?: string;
  size: string;
  category?: string;
  is_printed?: boolean;
  printed_at?: string;
  print_count?: number;
}

// ----------------------------------------------------
// 10. Dashboard & Analytics Modules
// ----------------------------------------------------
export interface DashboardNoticeItem {
  id: string;
  type: 'receivable' | 'birthday' | 'order_due' | 'anniversary' | 'bhishi' | 'debtor';
  title: string;
  subtitle: string;
  amount?: number;
  date?: string;
  tag?: string;
}

export interface BankBalanceItem {
  bank_name: string;
  account_no: string;
  balance: number;
  type: 'Current' | 'Savings' | 'OD / CC';
}

export interface AnalyticsData {
  top_suppliers: { name: string; total_orders: number; total_wt: number; rating: number }[];
  top_job_workers: { name: string; jobs_completed: number; loss_pct: number; on_time_pct: number }[];
  most_demanded: { item_name: string; category: string; inquiries: number; stock_status: string }[];
  total_sold: { period: string; gold_wt: number; silver_wt: number; amount: number }[];
  ornament_demand: { ornament: string; sold_qty: number; demand_score: number; growth: string }[];
}

// ----------------------------------------------------
// 11. Account Display
// ----------------------------------------------------
export interface DebitLedgerEntry {
  date: string;
  particulars: string;
  r_no: string;
  rs: number;
}

export interface CreditLedgerEntry {
  date: string;
  particulars: string;
  v_no: string;
  rs: number;
}

// ----------------------------------------------------
// 12. Backup Media
// ----------------------------------------------------
export type BackupMediaOption = 'Default Location' | 'USB Drive' | 'Google Drive' | 'HDD';

export interface BackupStatusInfo {
  media: BackupMediaOption;
  last_backup: string;
  backup_status: 'Success' | 'Failed' | 'In Progress' | 'Never Run';
  backup_size: string;
  backup_date: string;
  auto_cloud_sync: boolean;
}

// ----------------------------------------------------
// 13. Field Dictionary Entry
// ----------------------------------------------------
export interface FieldDictionaryEntry {
  screen: string;
  ui_label: string;
  database_field: string;
  type: 'Decimal' | 'String' | 'Date' | 'Boolean' | 'Integer';
  mandatory: boolean;
  calculation: boolean;
  formula_or_rule?: string;
  business_meaning: string;
}

// ----------------------------------------------------
// 14. Customer Maintenance & End-to-End Flow Records
// ----------------------------------------------------
export interface CustomerRecord {
  id: string;
  tenant_id?: string;
  customer_code: string;
  customer_name: string;
  phone: string;
  alternate_phone?: string;
  dob?: string;
  anniversary_date?: string;
  city?: string;
  state: string;
  address?: string;
  gstin?: string;
  pan_no?: string;
  referred_by_code?: string;
  referred_by_name?: string;
  referred_by_phone?: string;
  opening_balance: number;
  balance_type: 'Dr' | 'Cr';
  pending_wt?: number;
  branch_id?: string;
  status: 'Active' | 'Inactive';
  created_at?: string;
}

export interface VendorLowStockNotification {
  id: string;
  tenant_id?: string;
  branch_id?: BranchId;
  branch_name?: string;
  refill_item_id: string;
  item_name: string;
  category: string;
  purity: number;
  current_qty: number;
  min_limit_qty: number;
  required_qty: number;
  est_total_wt_gm: number;
  vendor_id: string;
  vendor_code?: string;
  vendor_name: string;
  vendor_phone?: string;
  status: 'Unread' | 'Acknowledged' | 'PO Raised' | 'Resolved';
  triggered_at: string;
  updated_at: string;
}

export interface VendorOrderRecord {
  id: string;
  tenant_id?: string;
  branch_id?: BranchId;
  branch_name?: string;
  branch_gstin?: string;
  branch_address?: string;
  po_no: string;
  po_date: string;
  expected_date: string;
  vendor_id: string;
  vendor_code: string;
  vendor_name: string;
  vendor_phone?: string;
  vendor_state?: string;
  vendor_gstin?: string;
  item_name: string;
  category: string;
  qty: number;
  gross_wt: number;
  purity: number;
  expected_rate: number;
  estimated_amount: number;
  notes?: string;
  status:
    | 'Draft'
    | 'Assigned to Vendor'
    | 'Accepted by Vendor'
    | 'Submitted by Vendor'
    | 'Received (Billed)'
    | 'Cancelled';
  linked_purchase_invoice_no?: string;
  raised_by?: 'Shop' | 'Vendor';
  vendor_dispatched_wt?: number;
  dispatched_net_wt?: number;
  courier_awb?: string;
  dispatch_photo?: string;
  vendor_invoice_no?: string;
  vendor_notes?: string;
  whatsapp_sent_to?: string;
  portal_link?: string;
  portal_updated_at?: string;
  created_at: string;
}

export interface SalesLineItem {
  id: string;
  stock_id?: string;
  tag_no?: string;
  item_name: string;
  category?: string;
  qty?: number;
  gross_wt: number;
  black_beats: number;
  stone_wt: number;
  net_wt: number;
  purity: number;
  rate: number;
  making_type?: 'per_gm' | 'per_piece' | 'pct';
  making_per_gm: number;
  making_amt: number;
  stone_amt?: number;
  hallmark_charges: number;
  total_amt: number;
  huid?: string;
  custom_fields?: Record<string, string | number>;
}

export interface SalesInvoiceRecord {
  id: string;
  tenant_id?: string;
  branch_id?: string;
  invoice_no: string;
  invoice_date: string;
  bill_mode: 'Tax Invoice' | 'Estimate';
  customer_code?: string;
  customer_name: string;
  customer_phone: string;
  customer_state: string;
  customer_gstin?: string;
  salesman_name: string;
  items: SalesLineItem[];
  subtotal: number;
  discount: number;
  taxable_amount: number;
  gst_pct: number;
  cgst_amt: number;
  sgst_amt: number;
  igst_amt: number;
  gst_amt: number;
  is_inter_state: boolean;
  total_bill: number;
  urd_amount: number;
  order_advance_adjusted: number;
  cash_received: number;
  bank_received: number;
  net_due: number;
  linked_order_id?: string;
  linked_order_no?: string;
  custom_header_fields?: Record<string, string>;
  created_at: string;
}

export interface GstTransactionEntry {
  id: string;
  date: string;
  voucher_no: string;
  voucher_type: 'Purchase' | 'Sales' | 'Refinery' | 'Order';
  direction: 'Input' | 'Output';
  party_name: string;
  party_gstin?: string;
  state: string;
  is_inter_state: boolean;
  taxable_value: number;
  cgst_amt: number;
  sgst_amt: number;
  igst_amt: number;
  total_gst: number;
  grand_total: number;
}

// ----------------------------------------------------
// 15. Gold Scheme Plans & Modification History
// ----------------------------------------------------
export interface SchemeFieldChange {
  field: string;
  from: string;
  to: string;
}

export interface SchemeModificationEntry {
  id: string;
  version: number;
  timestamp: string;
  modified_by: string;
  note?: string;
  changes: SchemeFieldChange[];
}

export interface GoldSchemePlan {
  id: string;
  scheme_code: string;
  scheme_name: string;
  description: string;
  installment_amount: number;
  installment_frequency: 'Monthly' | 'Weekly' | 'Flexible';
  duration_months: number;
  bonus_months: number;
  bonus_pct: number;
  enrollment_fee: number;
  late_fee_per_day: number;
  early_closure_charge_pct: number;
  making_charge_discount_pct: number;
  rate_protection_enabled: boolean;
  benefit_summary: string;
  status: 'Active' | 'Paused' | 'Archived';
  version: number;
  updated_at: string;
  modification_history: SchemeModificationEntry[];
}

export interface GoldSchemeTransaction {
  id: string;
  receipt_no: string;
  date: string;
  installment_no: number;
  amount_paid: number;
  gold_rate: number;
  gold_wt_credited: number;
  late_fee_charged: number;
  payment_mode: 'Cash' | 'UPI' | 'Bank' | 'Card';
  scheme_version_at_tx: number;
}

export interface GoldSchemeMemberRecord {
  id: string;
  member_no: string;
  scheme_id: string;
  scheme_name: string;
  enrolled_scheme_version: number;
  customer_code?: string;
  name: string;
  phone: string;
  monthly_amt: number;
  tenure_months: number;
  installments_paid: number;
  accumulated_amt: number;
  gold_wt_accrued: number;
  bonus_contribution: number;
  locked_charges_summary: string;
  locked_benefits_summary: string;
  status: string;
  enrolled_at: string;
  transactions: GoldSchemeTransaction[];
}

// ----------------------------------------------------
// 13. Digital Jewellery Catalogue & Shop Storefront
// ----------------------------------------------------
export interface ShopCatalogueConfig {
  shopId: string;               // e.g. 'mumbai', 'pune', 'thane', or custom shop id
  shopSlug: string;             // Unique shareable URL slug per jewellery shop
  shopName: string;
  city: string;
  address: string;
  tagline: string;
  salesmanName: string;
  salesmanPhone: string;        // WhatsApp salesman contact (10 digits or +91)
  enabled: boolean;             // Master enable/disable switch for customer link
  showPrices: boolean;          // Show live retail prices vs "Price on Request"
  showWeights: boolean;
  makingChargePct: number;
  updatedAt: string;
}

export interface CatalogueEnquiry {
  id: string;
  shopId: string;
  shopSlug: string;
  shopName: string;
  itemId: string;               // Exact unique StockItem.id for direct Namabh deep-link
  tagNo?: string;
  itemName: string;
  itemImage?: string;
  category: string;
  purity: number;
  netWt: number;
  displayPrice?: number;
  customerName?: string;
  customerPhone?: string;
  customerNote?: string;
  salesmanPhone: string;
  namabhItemUrl: string;        // Direct link to open exact item in Namabh ERP
  createdAt: string;
  status: 'New' | 'Contacted' | 'Converted';
}

export interface VendorProduct {
  id: string;
  tenant_id: string;
  vendor_id: string;
  vendor_name: string;
  vendor_phone: string;
  product_name: string;
  category: 'Gold' | 'Silver' | 'Diamond' | 'Platinum' | 'Bullion' | 'Other';
  purity: number;
  gross_wt: number;
  net_wt: number;
  rate_per_gm: number;
  making_per_gm: number;
  available_qty: number;
  description?: string;
  image_url?: string;
  status: 'Available' | 'Out of Stock';
  created_at: string;
}

export interface ReturnRecord {
  id: string;
  return_no: string;
  return_type: 'Sales Return' | 'Purchase Return';
  date: string;
  branch_id?: string;
  party_code?: string;
  party_name: string;
  original_invoice_no?: string;
  item_name: string;
  category: string;
  qty: number;
  gross_wt: number;
  net_wt: number;
  purity: number;
  taxable_amount: number;
  gst_amt: number;
  total_amount: number;
  refund_mode: 'Cash' | 'Bank' | 'Ledger Adjustment';
  reason?: string;
  created_at: string;
}

// ----------------------------------------------------
// 15. Teams-Style Collaboration Chat (Shop • Vendor • Karagir)
// ----------------------------------------------------
export type PartnerChatRole = 'Shop' | 'Vendor' | 'Karagir';
export type PartnerChatChannelType = 'shop_vendor' | 'shop_karagir' | 'order_team' | 'vendor_karagir';

export interface PartnerChatMessage {
  id: string;
  tenant_id: string;
  channel_id: string;
  channel_type: PartnerChatChannelType;
  channel_title: string;
  branch_id?: BranchId;
  branch_name?: string;
  vendor_id?: string;
  vendor_name?: string;
  karagir_id?: string;
  karagir_name?: string;
  ref_no?: string;
  sender_role: PartnerChatRole;
  sender_id: string;
  sender_name: string;
  message: string;
  attachment_url?: string;
  attachment_name?: string;
  read_by_shop?: boolean;
  read_by_vendor?: boolean;
  read_by_karagir?: boolean;
  created_at: string;
}
