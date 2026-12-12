import {
  BranchId,
  BranchInfo,
  CatalogueEnquiry,
  DayBookEntry,
  DayBookSummary,
  NewOrderBookingRecord,
  PurchaseRecord,
  RefineryRecord,
  SalesInvoiceRecord,
  ShopCatalogueConfig,
  StockItem,
} from '../types/erp';
import { roundTo } from './calculations';

export const INITIAL_BRANCHES: BranchInfo[] = [
  {
    id: 'mumbai',
    code: 'MUM-01',
    name: 'Mumbai Flagship Showroom',
    shortName: 'Mumbai Flagship (Zaveri)',
    city: 'Mumbai',
    state: 'Maharashtra (27)',
    address: 'Shop 14-18, Bullion Tower, Zaveri Bazaar, Kalbadevi, Mumbai - 400002',
    gstin: '27AAACS1234F1Z8',
    license: 'HM-916-MH-4421',
    phone: '022-23456789 / +91 98200 11223',
    managerName: 'Pravin Shah',
    email: 'mumbai@akshayjewellers.in',
    tag: 'Zaveri Bazaar',
    isHeadOffice: true,
    status: 'Active',
  },
  {
    id: 'pune',
    code: 'PUN-02',
    name: 'Pune Camp Showroom',
    shortName: 'Pune Camp Branch',
    city: 'Pune',
    state: 'Maharashtra (27)',
    address: 'MG Road Heritage Plaza, Camp Area, Pune - 411001',
    gstin: '27AAACS1234F2Z6',
    license: 'HM-916-PN-1102',
    phone: '020-26134455 / +91 98450 66778',
    managerName: 'Priya Deshmukh',
    email: 'pune@akshayjewellers.in',
    tag: 'Camp MG Road',
    isHeadOffice: false,
    status: 'Active',
  },
  {
    id: 'thane',
    code: 'THN-03',
    name: 'Thane West Luxury Boutique',
    shortName: 'Thane West Boutique',
    city: 'Thane',
    state: 'Maharashtra (27)',
    address: 'Gokhale Road, Naupada Luxury Enclave, Thane West - 400602',
    gstin: '27AAACS1234F3Z4',
    license: 'HM-916-TH-8833',
    phone: '022-25428833 / +91 98670 77889',
    managerName: 'Amit Patil',
    email: 'thane@akshayjewellers.in',
    tag: 'Naupada Luxury',
    isHeadOffice: false,
    status: 'Active',
  },
];

/**
 * Deterministic default branch mapping for initial / legacy seed IDs
 * so existing localStorage datasets immediately display accurate multi-branch splits
 * while rolling up 100% consistently to the All Branches Consolidated View.
 */
export const DEFAULT_RECORD_BRANCH_MAP: Record<string, string> = {
  // Initial Stock Distribution across 3 Showrooms
  'stk-1': 'mumbai',
  'stk-2': 'mumbai',
  'stk-3': 'mumbai',
  'stk-4': 'mumbai',
  'stk-5': 'pune',
  'stk-6': 'mumbai',
  'stk-7': 'mumbai',
  'stk-8': 'pune',
  'stk-9': 'pune',
  'stk-10': 'pune',
  'stk-11': 'thane',
  'stk-12': 'thane',
  'stk-13': 'thane',
  // Initial Orders
  'ord-101': 'mumbai',
  'ord-102': 'pune',
  // Initial Purchases & Refinery
  'pur-01': 'mumbai',
  'ref-01': 'mumbai',
  // Initial Day Book Entries
  'db-1': 'mumbai',
  'db-2': 'pune',
  'db-3': 'mumbai',
  'db-4': 'thane',
};

export interface BranchStaffMember {
  code: string;
  name: string;
  role: string;
  branchId: BranchId;
  branch?: string;
  phone?: string;
  status?: string;
}

export interface BranchMetricsSummary {
  branch: BranchInfo;
  stockCount: number;
  stockTotalQty: number;
  stockGrossWt: number;
  stockNetWt: number;
  stockFineWt: number;
  stockValuation: number;
  urdStockWt: number;
  metalBreakdown: {
    goldWt: number;
    silverWt: number;
    diamondWt: number;
    urdWt: number;
  };
  ordersCount: number;
  activeOrdersCount: number;
  ordersValue: number;
  ordersAdvance: number;
  ordersBalanceDue: number;
  purchasesCount: number;
  purchasesValue: number;
  salesInvoicesCount: number;
  salesRevenue: number;
  dayBookEntriesCount: number;
  cashReceived: number;
  cashPaid: number;
  bankReceived: number;
  bankPaid: number;
  netCashFlow: number;
  netBankFlow: number;
  totalCollections: number;
  staffCount: number;
  catalogueEnabled: boolean;
  catalogueShowPrices: boolean;
  catalogueEnquiriesCount: number;
  catalogueSlug?: string;
}

export interface ConsolidatedBranchTotals {
  activeBranchCount: number;
  totalBranchCount: number;
  stockCount: number;
  stockTotalQty: number;
  stockGrossWt: number;
  stockNetWt: number;
  stockFineWt: number;
  stockValuation: number;
  ordersCount: number;
  activeOrdersCount: number;
  ordersValue: number;
  ordersAdvance: number;
  ordersBalanceDue: number;
  purchasesCount: number;
  purchasesValue: number;
  salesInvoicesCount: number;
  salesRevenue: number;
  dayBookEntriesCount: number;
  cashReceived: number;
  cashPaid: number;
  bankReceived: number;
  bankPaid: number;
  netCashFlow: number;
  netBankFlow: number;
  totalCollections: number;
  staffCount: number;
  catalogueEnquiriesCount: number;
}

export function resolveRecordBranchId(
  record: { id?: string; branch_id?: string } | null | undefined,
  fallbackBranchId = 'mumbai'
): string {
  if (!record) return fallbackBranchId;
  if (record.branch_id && record.branch_id.trim() && record.branch_id !== 'all') {
    return record.branch_id.trim();
  }
  if (record.id && DEFAULT_RECORD_BRANCH_MAP[record.id]) {
    return DEFAULT_RECORD_BRANCH_MAP[record.id];
  }
  return fallbackBranchId;
}

export function resolveWriteBranchId(
  selectedBranch: BranchId,
  userBranchId?: BranchId,
  defaultBranchId = 'mumbai'
): string {
  if (selectedBranch && selectedBranch !== 'all') return String(selectedBranch);
  if (userBranchId && userBranchId !== 'all') return String(userBranchId);
  return defaultBranchId;
}

export function filterRecordsByBranch<T extends { id?: string; branch_id?: string }>(
  records: T[],
  selectedBranch: BranchId,
  fallbackBranchId = 'mumbai'
): T[] {
  if (!selectedBranch || selectedBranch === 'all') return records;
  return records.filter(
    (item) => resolveRecordBranchId(item, fallbackBranchId) === String(selectedBranch)
  );
}

export function sanitizeBranchCode(codeOrName: string): string {
  const clean = (codeOrName || '')
    .toUpperCase()
    .replace(/[^A-Z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean || `BR-${Date.now().toString().slice(-3)}`;
}

export function getBranchDisplayName(branches: BranchInfo[], branchId: BranchId): string {
  if (!branchId || branchId === 'all') return 'All Branches (Consolidated)';
  const found = branches.find((b) => b.id === branchId);
  return found ? found.shortName || found.name : String(branchId);
}

export function computeBranchDayBookSummary(
  baseSummary: DayBookSummary,
  filteredEntries: DayBookEntry[],
  allEntries: DayBookEntry[],
  selectedBranch: BranchId
): DayBookSummary {
  if (!selectedBranch || selectedBranch === 'all') return baseSummary;
  const totalCount = Math.max(1, allEntries.length);
  const ratio = Math.min(1, Math.max(0.15, filteredEntries.length / totalCount));
  const cashOp = roundTo(baseSummary.total_cash_opening * ratio, 0);
  const bankOp = roundTo(baseSummary.bank_opening * ratio, 0);
  const cashRec = filteredEntries.reduce((s, e) => s + (e.cash_received || 0), 0);
  const cashPay = filteredEntries.reduce((s, e) => s + (e.cash_payment || 0), 0);
  const bankRec = filteredEntries.reduce((s, e) => s + (e.bank_received || 0), 0);
  const bankPay = filteredEntries.reduce((s, e) => s + (e.bank_payment || 0), 0);
  return {
    total_cash_opening: cashOp,
    total_cash_closing: roundTo(cashOp + cashRec - cashPay, 2),
    bank_opening: bankOp,
    bank_closing: roundTo(bankOp + bankRec - bankPay, 2),
  };
}

export interface MultiBranchDatasetInput {
  stockItems: StockItem[];
  orders: NewOrderBookingRecord[];
  purchases: PurchaseRecord[];
  daybook: DayBookEntry[];
  salesInvoices?: SalesInvoiceRecord[];
  refineries?: RefineryRecord[];
  staffUsers?: BranchStaffMember[];
  shopCatalogues?: ShopCatalogueConfig[];
  catalogueEnquiries?: CatalogueEnquiry[];
  gold22kRate: number;
  gold24kRate: number;
  silverRate: number;
}

export function computeBranchSummary(
  branch: BranchInfo,
  data: MultiBranchDatasetInput
): BranchMetricsSummary {
  const bId = String(branch.id);
  const branchStock = filterRecordsByBranch(data.stockItems || [], bId);
  const branchOrders = filterRecordsByBranch(data.orders || [], bId);
  const branchPurchases = filterRecordsByBranch(data.purchases || [], bId);
  const branchDayBook = filterRecordsByBranch(data.daybook || [], bId);
  const branchSales = filterRecordsByBranch(data.salesInvoices || [], bId);

  const stockCount = branchStock.length;
  const stockTotalQty = branchStock.reduce((s, i) => s + (Number(i.qty) || 0), 0);
  const stockGrossWt = roundTo(
    branchStock.reduce((s, i) => s + (Number(i.gross_wt) || 0), 0),
    3
  );
  const stockNetWt = roundTo(
    branchStock.reduce((s, i) => s + (Number(i.net_wt) || 0), 0),
    3
  );
  const stockFineWt = roundTo(
    branchStock.reduce(
      (s, i) => s + (Number(i.fine_wt) || ((Number(i.net_wt) || 0) * (Number(i.purity) || 91.6)) / 100),
      0
    ),
    3
  );
  const stockValuation = roundTo(
    branchStock.reduce((s, i) => {
      if (i.total_value && Number(i.total_value) > 0) return s + Number(i.total_value);
      const r =
        i.category === 'Silver'
          ? data.silverRate
          : (i.purity || 0) >= 99
            ? data.gold24kRate
            : data.gold22kRate;
      return s + (Number(i.net_wt) || 0) * r;
    }, 0),
    2
  );

  let goldWt = 0;
  let silverWt = 0;
  let diamondWt = 0;
  let urdWt = 0;
  branchStock.forEach((it) => {
    const wt = Number(it.net_wt) || 0;
    const cat = (it.category || '').toLowerCase();
    if (it.is_urd || cat.includes('urd')) urdWt += wt;
    else if (cat.includes('silver')) silverWt += wt;
    else if (cat.includes('diamond')) diamondWt += wt;
    else goldWt += wt;
  });

  const ordersCount = branchOrders.length;
  const activeOrdersCount = branchOrders.filter((o) => {
    const st = (o.status || '').toLowerCase();
    return st !== 'delivered' && st !== 'cancelled' && st !== 'completed';
  }).length;
  const ordersValue = roundTo(
    branchOrders.reduce((s, o) => s + (Number(o.payment?.amount) || 0), 0),
    2
  );
  const ordersAdvance = roundTo(
    branchOrders.reduce(
      (s, o) =>
        s +
        (Number(o.payment?.cash_received) || 0) +
        (Number(o.payment?.bank_amt) || 0) +
        (Number(o.payment?.purchase_amt) || 0),
      0
    ),
    2
  );
  const ordersBalanceDue = roundTo(
    branchOrders.reduce((s, o) => s + Math.max(0, Number(o.payment?.balance_amount) || 0), 0),
    2
  );

  const purchasesCount = branchPurchases.length;
  const purchasesValue = roundTo(
    branchPurchases.reduce((s, p) => s + (Number(p.payment?.bill_amount) || 0), 0),
    2
  );

  const dayBookSalesTotal = branchDayBook
    .filter((d) => (d.invoice_type || '').toLowerCase().includes('sales'))
    .reduce((s, d) => s + (Number(d.total_amt) || 0), 0);
  const explicitSalesTotal = branchSales.reduce((s, inv) => s + (Number(inv.total_bill) || 0), 0);
  const salesRevenue = roundTo(Math.max(dayBookSalesTotal, explicitSalesTotal), 2);
  const salesInvoicesCount = Math.max(
    branchSales.length,
    branchDayBook.filter((d) => (d.invoice_type || '').toLowerCase().includes('sales')).length
  );

  const cashReceived = roundTo(
    branchDayBook.reduce((s, d) => s + (Number(d.cash_received) || 0), 0),
    2
  );
  const cashPaid = roundTo(
    branchDayBook.reduce((s, d) => s + (Number(d.cash_payment) || 0), 0),
    2
  );
  const bankReceived = roundTo(
    branchDayBook.reduce((s, d) => s + (Number(d.bank_received) || 0), 0),
    2
  );
  const bankPaid = roundTo(
    branchDayBook.reduce((s, d) => s + (Number(d.bank_payment) || 0), 0),
    2
  );

  const staffList = (data.staffUsers || []).filter(
    (u) => u.branchId === bId || (branch.isHeadOffice && u.branchId === 'all')
  );

  const linkedShop = (data.shopCatalogues || []).find((s) => s.shopId === bId);
  const enquiriesCount = (data.catalogueEnquiries || []).filter((e) => e.shopId === bId).length;

  return {
    branch,
    stockCount,
    stockTotalQty,
    stockGrossWt,
    stockNetWt,
    stockFineWt,
    stockValuation,
    urdStockWt: roundTo(urdWt, 3),
    metalBreakdown: {
      goldWt: roundTo(goldWt, 3),
      silverWt: roundTo(silverWt, 3),
      diamondWt: roundTo(diamondWt, 3),
      urdWt: roundTo(urdWt, 3),
    },
    ordersCount,
    activeOrdersCount,
    ordersValue,
    ordersAdvance,
    ordersBalanceDue,
    purchasesCount,
    purchasesValue,
    salesInvoicesCount,
    salesRevenue,
    dayBookEntriesCount: branchDayBook.length,
    cashReceived,
    cashPaid,
    bankReceived,
    bankPaid,
    netCashFlow: roundTo(cashReceived - cashPaid, 2),
    netBankFlow: roundTo(bankReceived - bankPaid, 2),
    totalCollections: roundTo(cashReceived + bankReceived, 2),
    staffCount: staffList.length,
    catalogueEnabled: linkedShop?.enabled ?? false,
    catalogueShowPrices: linkedShop?.showPrices ?? false,
    catalogueEnquiriesCount: enquiriesCount,
    catalogueSlug: linkedShop?.shopSlug,
  };
}

export function computeAllBranchesData(
  branches: BranchInfo[],
  data: MultiBranchDatasetInput
): {
  summaries: BranchMetricsSummary[];
  consolidated: ConsolidatedBranchTotals;
} {
  const summaries = branches.map((b) => computeBranchSummary(b, data));

  // Compute consolidated metrics across ALL records (even if any record references a branch)
  const consolidated: ConsolidatedBranchTotals = summaries.reduce<ConsolidatedBranchTotals>(
    (acc, cur) => ({
      activeBranchCount: acc.activeBranchCount + (cur.branch.status === 'Active' ? 1 : 0),
      totalBranchCount: acc.totalBranchCount + 1,
      stockCount: acc.stockCount + cur.stockCount,
      stockTotalQty: acc.stockTotalQty + cur.stockTotalQty,
      stockGrossWt: roundTo(acc.stockGrossWt + cur.stockGrossWt, 3),
      stockNetWt: roundTo(acc.stockNetWt + cur.stockNetWt, 3),
      stockFineWt: roundTo(acc.stockFineWt + cur.stockFineWt, 3),
      stockValuation: roundTo(acc.stockValuation + cur.stockValuation, 2),
      ordersCount: acc.ordersCount + cur.ordersCount,
      activeOrdersCount: acc.activeOrdersCount + cur.activeOrdersCount,
      ordersValue: roundTo(acc.ordersValue + cur.ordersValue, 2),
      ordersAdvance: roundTo(acc.ordersAdvance + cur.ordersAdvance, 2),
      ordersBalanceDue: roundTo(acc.ordersBalanceDue + cur.ordersBalanceDue, 2),
      purchasesCount: acc.purchasesCount + cur.purchasesCount,
      purchasesValue: roundTo(acc.purchasesValue + cur.purchasesValue, 2),
      salesInvoicesCount: acc.salesInvoicesCount + cur.salesInvoicesCount,
      salesRevenue: roundTo(acc.salesRevenue + cur.salesRevenue, 2),
      dayBookEntriesCount: acc.dayBookEntriesCount + cur.dayBookEntriesCount,
      cashReceived: roundTo(acc.cashReceived + cur.cashReceived, 2),
      cashPaid: roundTo(acc.cashPaid + cur.cashPaid, 2),
      bankReceived: roundTo(acc.bankReceived + cur.bankReceived, 2),
      bankPaid: roundTo(acc.bankPaid + cur.bankPaid, 2),
      netCashFlow: roundTo(acc.netCashFlow + cur.netCashFlow, 2),
      netBankFlow: roundTo(acc.netBankFlow + cur.netBankFlow, 2),
      totalCollections: roundTo(acc.totalCollections + cur.totalCollections, 2),
      staffCount: acc.staffCount + cur.staffCount,
      catalogueEnquiriesCount: acc.catalogueEnquiriesCount + cur.catalogueEnquiriesCount,
    }),
    {
      activeBranchCount: 0,
      totalBranchCount: 0,
      stockCount: 0,
      stockTotalQty: 0,
      stockGrossWt: 0,
      stockNetWt: 0,
      stockFineWt: 0,
      stockValuation: 0,
      ordersCount: 0,
      activeOrdersCount: 0,
      ordersValue: 0,
      ordersAdvance: 0,
      ordersBalanceDue: 0,
      purchasesCount: 0,
      purchasesValue: 0,
      salesInvoicesCount: 0,
      salesRevenue: 0,
      dayBookEntriesCount: 0,
      cashReceived: 0,
      cashPaid: 0,
      bankReceived: 0,
      bankPaid: 0,
      netCashFlow: 0,
      netBankFlow: 0,
      totalCollections: 0,
      staffCount: 0,
      catalogueEnquiriesCount: 0,
    }
  );

  return { summaries, consolidated };
}

export function buildBranchComparisonCsv(
  summaries: BranchMetricsSummary[],
  consolidated: ConsolidatedBranchTotals
): string {
  const headers = [
    'Branch Code',
    'Branch Name',
    'City',
    'BIS License',
    'GSTIN',
    'Manager',
    'Status',
    'Vault Items',
    'Vault Qty',
    'Net Wt (g)',
    'Fine Wt (g)',
    'Vault Valuation (INR)',
    'Orders',
    'Orders Value (INR)',
    'Sales Revenue (INR)',
    'Cash In (INR)',
    'Bank In (INR)',
    'Total Collections (INR)',
    'Purchases Value (INR)',
    'Staff Count',
  ];

  const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;

  const rows = summaries.map((s) =>
    [
      s.branch.code,
      s.branch.name,
      s.branch.city,
      s.branch.license,
      s.branch.gstin,
      s.branch.managerName,
      s.branch.status,
      s.stockCount,
      s.stockTotalQty,
      s.stockNetWt.toFixed(3),
      s.stockFineWt.toFixed(3),
      s.stockValuation.toFixed(2),
      s.ordersCount,
      s.ordersValue.toFixed(2),
      s.salesRevenue.toFixed(2),
      s.cashReceived.toFixed(2),
      s.bankReceived.toFixed(2),
      s.totalCollections.toFixed(2),
      s.purchasesValue.toFixed(2),
      s.staffCount,
    ]
      .map(escape)
      .join(',')
  );

  const totalRow = [
    'ALL',
    `ALL BRANCHES CONSOLIDATED (${consolidated.totalBranchCount})`,
    'All Cities',
    '-',
    '-',
    'Owner Hub',
    'Consolidated',
    consolidated.stockCount,
    consolidated.stockTotalQty,
    consolidated.stockNetWt.toFixed(3),
    consolidated.stockFineWt.toFixed(3),
    consolidated.stockValuation.toFixed(2),
    consolidated.ordersCount,
    consolidated.ordersValue.toFixed(2),
    consolidated.salesRevenue.toFixed(2),
    consolidated.cashReceived.toFixed(2),
    consolidated.bankReceived.toFixed(2),
    consolidated.totalCollections.toFixed(2),
    consolidated.purchasesValue.toFixed(2),
    consolidated.staffCount,
  ]
    .map(escape)
    .join(',');

  return [headers.map(escape).join(','), ...rows, totalRow].join('\n');
}
