import {
  BranchId,
  BranchInfo,
  Karagir,
  StockItem,
  StockRefillItem,
  Vendor,
  VendorLowStockNotification,
  VendorOrderRecord,
} from '../types/erp';
import { roundTo } from './calculations';
import { normalizeMobile10 } from './partnerLinks';

/**
 * Returns true if a vendor is authorized / registered for the given showroom branch.
 * - Explicit `allowed_branch_ids`: strictly checks membership (or 'all').
 * - Legacy fixtures without `allowed_branch_ids` fall back to `onboarded_branch_id` if present, otherwise true.
 */
export function isVendorAuthorizedForBranch(
  vendor: Vendor | null | undefined,
  branchId?: BranchId | string
): boolean {
  if (!vendor) return false;
  if (!branchId || branchId === 'all') return true;
  if (vendor.allowed_branch_ids && vendor.allowed_branch_ids.length > 0) {
    return (
      vendor.allowed_branch_ids.includes('all') ||
      vendor.allowed_branch_ids.includes(branchId)
    );
  }
  if (vendor.onboarded_branch_id && vendor.onboarded_branch_id !== 'all') {
    return vendor.onboarded_branch_id === branchId;
  }
  return true;
}

/**
 * Computes human-readable showroom & branch registration summary for a vendor
 * (displayed during login verification and inside the Vendor Portal header).
 */
export function getVendorRegisteredBranches(
  vendor: Vendor | null | undefined,
  branches: BranchInfo[] = []
): {
  onboardedBranch: BranchInfo | undefined;
  allowedBranches: BranchInfo[];
  isAllBranches: boolean;
  summaryLabel: string;
} {
  if (!vendor) {
    return {
      onboardedBranch: undefined,
      allowedBranches: [],
      isAllBranches: false,
      summaryLabel: 'Unassigned',
    };
  }

  const activeBranches = branches.filter((b) => b.status !== 'Inactive');
  const onboardedBranch = activeBranches.find((b) => b.id === vendor.onboarded_branch_id) || activeBranches[0];
  const explicitIds = vendor.allowed_branch_ids || (vendor.onboarded_branch_id ? [vendor.onboarded_branch_id] : []);
  const isAllBranches =
    explicitIds.includes('all') ||
    (activeBranches.length > 0 && activeBranches.every((b) => explicitIds.includes(b.id)));

  const allowedBranches = isAllBranches
    ? activeBranches
    : activeBranches.filter((b) => explicitIds.includes(b.id));

  const resolvedList = allowedBranches.length > 0 ? allowedBranches : onboardedBranch ? [onboardedBranch] : [];
  const summaryLabel = isAllBranches
    ? `All Showrooms (${resolvedList.map((b) => b.city || b.name).join(', ')})`
    : resolvedList.length > 0
      ? resolvedList.map((b) => b.shortName || b.name).join(', ')
      : vendor.onboarded_branch_name || 'Head Office';

  return {
    onboardedBranch,
    allowedBranches: resolvedList,
    isAllBranches,
    summaryLabel,
  };
}

/**
 * Matches a configured StockRefillItem to its mapped Vendor from Vendor Master.
 */
export function resolveMappedVendor(
  item: StockRefillItem,
  vendors: Vendor[]
): Vendor | undefined {
  if (!vendors || vendors.length === 0) return undefined;
  const itemPhone10 = normalizeMobile10(item.vendor_phone);
  return vendors.find(
    (v) =>
      (item.vendor_id && (v.id === item.vendor_id || v.vendor_code === item.vendor_id)) ||
      (item.vendor_name && v.vendor_name.trim().toLowerCase() === item.vendor_name.trim().toLowerCase()) ||
      (itemPhone10 && normalizeMobile10(v.phone) === itemPhone10)
  );
}

/**
 * Resolves a StockRefillItem to its registered Vendor OR Karagir master record so any
 * displayed mobile number is guaranteed to be valid for partner login.
 */
export function resolveMappedPartner(
  item: StockRefillItem,
  vendors: Vendor[],
  karagirs: Karagir[] = []
): { kind: 'vendor'; partner: Vendor } | { kind: 'karagir'; partner: Karagir } | undefined {
  const v = resolveMappedVendor(item, vendors);
  if (v) return { kind: 'vendor', partner: v };
  const itemPhone10 = normalizeMobile10(item.vendor_phone);
  const k = karagirs.find(
    (x) =>
      (item.vendor_id && (x.id === item.vendor_id || x.karagir_code === item.vendor_id)) ||
      (item.vendor_name && x.karagir_name.trim().toLowerCase() === item.vendor_name.trim().toLowerCase()) ||
      (itemPhone10 && normalizeMobile10(x.phone) === itemPhone10)
  );
  if (k) return { kind: 'karagir', partner: k };
  return undefined;
}

const LEGACY_PARTNER_REMAP: Record<string, string> = {
  '9820123456': 'ven-4',
  '9890122334': 'ven-6',
  '9822334455': 'ven-5',
  '9819876543': 'ven-2',
  '9833445566': 'ven-7',
};

/**
 * Reconciles StockRefillItem vendor/karagir names and phones (including stale cached localStorage entries)
 * with authentic registered Vendor / Karagir Master records so displayed phones can log in.
 */
export function reconcileRefillItemsWithPartners(
  items: StockRefillItem[],
  vendors: Vendor[],
  karagirs: Karagir[] = []
): StockRefillItem[] {
  return items.map((item) => {
    const phone10 = normalizeMobile10(item.vendor_phone);
    const remappedVendorId = LEGACY_PARTNER_REMAP[phone10];
    if (remappedVendorId) {
      const remapped = vendors.find((v) => v.id === remappedVendorId);
      if (remapped) {
        return {
          ...item,
          vendor_id: remapped.id,
          vendor_name: remapped.vendor_name,
          vendor_phone: remapped.phone,
        };
      }
    }
    const resolved = resolveMappedPartner(item, vendors, karagirs);
    if (resolved) {
      return {
        ...item,
        vendor_id: resolved.partner.id,
        vendor_name:
          resolved.kind === 'vendor'
            ? resolved.partner.vendor_name
            : resolved.partner.karagir_name,
        vendor_phone: resolved.partner.phone,
      };
    }
    return item;
  });
}

/**
 * Syncs configured refill item current_stock with matching non-URD vault stockItems (if present)
 * and recomputes status ('critical' | 'low' | 'adequate') when stock reaches/drops below minimum limit.
 */
export function syncRefillItemsWithVaultStock(
  refillItems: StockRefillItem[],
  stockItems: StockItem[]
): StockRefillItem[] {
  return refillItems.map((rule) => {
    const ruleNameLower = rule.item_name.trim().toLowerCase();
    const matchingStock = stockItems.filter(
      (s) =>
        !s.is_urd &&
        (!rule.branch_id || !s.branch_id || s.branch_id === rule.branch_id) &&
        (s.item_name.toLowerCase() === ruleNameLower ||
          s.item_name.toLowerCase().includes(ruleNameLower) ||
          ruleNameLower.includes(s.item_name.toLowerCase().replace(/\s*\([^)]*\)\s*$/, '').trim()))
    );

    const liveQty =
      matchingStock.length > 0
        ? matchingStock.reduce((sum, s) => sum + Math.max(0, Number(s.qty) || 0), 0)
        : rule.current_stock;

    const minLimit = Math.max(0, Number(rule.desired_stock) || 0);
    const status: StockRefillItem['status'] =
      liveQty <= Math.ceil(minLimit * 0.25)
        ? liveQty <= minLimit
          ? 'critical'
          : 'adequate'
        : liveQty <= minLimit
        ? 'low'
        : 'adequate';

    return {
      ...rule,
      current_stock: liveQty,
      status,
    };
  });
}

/**
 * Evaluates configured item minimum stock limits against current available quantities and produces
 * branch-scoped notifications ONLY when the mapped Vendor is authorized for that branch.
 */
export function evaluateVendorLowStockNotifications(
  refillItems: StockRefillItem[],
  vendors: Vendor[],
  existingNotifications: VendorLowStockNotification[] = [],
  branches: BranchInfo[] = [],
  tenantId?: string
): VendorLowStockNotification[] {
  const nowIso = new Date().toISOString();
  const next: VendorLowStockNotification[] = [];

  refillItems.forEach((item) => {
    const minLimit = Math.max(0, Number(item.desired_stock) || 0);
    const currentQty = Math.max(0, Number(item.current_stock) || 0);
    if (minLimit <= 0 || currentQty > minLimit) return;

    const mappedVendor = resolveMappedVendor(item, vendors);
    if (!mappedVendor) return;

    const targetBranchId = item.branch_id || mappedVendor.onboarded_branch_id;
    if (targetBranchId && !isVendorAuthorizedForBranch(mappedVendor, targetBranchId)) {
      return;
    }

    const branchObj = targetBranchId ? branches.find((b) => b.id === targetBranchId) : undefined;
    const requiredQty = currentQty < minLimit ? minLimit - currentQty : 1;
    const prev = existingNotifications.find(
      (n) => n.refill_item_id === item.id && n.vendor_id === mappedVendor.id
    );
    const qtyWorsened = prev ? currentQty < prev.current_qty || minLimit > prev.min_limit_qty : true;
    const status: VendorLowStockNotification['status'] =
      prev && !qtyWorsened && prev.status !== 'Resolved' ? prev.status : 'Unread';
    const unchanged =
      prev &&
      prev.item_name === item.item_name &&
      prev.current_qty === currentQty &&
      prev.min_limit_qty === minLimit &&
      prev.required_qty === requiredQty &&
      prev.status === status &&
      prev.vendor_name === mappedVendor.vendor_name &&
      prev.vendor_phone === mappedVendor.phone &&
      prev.branch_id === targetBranchId;

    next.push({
      id: `vnotif-${item.id}-${mappedVendor.id}`,
      tenant_id: item.tenant_id || mappedVendor.tenant_id || tenantId,
      branch_id: targetBranchId,
      branch_name: branchObj?.shortName || branchObj?.name,
      refill_item_id: item.id,
      item_name: item.item_name,
      category: item.category,
      purity: item.purity,
      current_qty: currentQty,
      min_limit_qty: minLimit,
      required_qty: requiredQty,
      est_total_wt_gm: roundTo(requiredQty * (item.gross_wt_per_unit || 15), 2),
      vendor_id: mappedVendor.id,
      vendor_code: mappedVendor.vendor_code,
      vendor_name: mappedVendor.vendor_name,
      vendor_phone: mappedVendor.phone,
      status,
      triggered_at: prev?.triggered_at || nowIso,
      updated_at: unchanged ? prev.updated_at : nowIso,
    });
  });

  return next;
}

function matchesVendorIdentity(
  rec: { vendor_id?: string; vendor_code?: string; vendor_name: string; vendor_phone?: string; tenant_id?: string },
  vendor: Vendor
): boolean {
  if (vendor.tenant_id && rec.tenant_id && rec.tenant_id !== vendor.tenant_id) {
    return false;
  }
  const vPhone10 = normalizeMobile10(vendor.phone);
  return (
    rec.vendor_id === vendor.id ||
    (Boolean(vendor.vendor_code) && rec.vendor_code === vendor.vendor_code) ||
    rec.vendor_name.trim().toLowerCase() === vendor.vendor_name.trim().toLowerCase() ||
    Boolean(vPhone10 && normalizeMobile10(rec.vendor_phone) === vPhone10)
  );
}

/**
 * Strictly scopes low-stock notifications to items mapped to this vendor AND belonging to
 * branches in `vendor.allowed_branch_ids`.
 */
export function filterNotificationsForVendor(
  notifications: VendorLowStockNotification[],
  vendor: Vendor | null | undefined,
  selectedBranchFilter?: string
): VendorLowStockNotification[] {
  if (!vendor) return [];
  return notifications.filter((n) => {
    if (n.status === 'Resolved') return false;
    if (!matchesVendorIdentity(n, vendor)) return false;
    if (n.branch_id && !isVendorAuthorizedForBranch(vendor, n.branch_id)) return false;
    if (selectedBranchFilter && selectedBranchFilter !== 'all' && n.branch_id && n.branch_id !== selectedBranchFilter) {
      return false;
    }
    return true;
  });
}

/**
 * Strictly scopes Vendor Purchase Orders to orders belonging to this vendor AND their authorized branches.
 */
export function filterVendorOrdersForVendor(
  orders: VendorOrderRecord[],
  vendor: Vendor | null | undefined,
  selectedBranchFilter?: string
): VendorOrderRecord[] {
  if (!vendor) return [];
  return orders.filter((po) => {
    if (!matchesVendorIdentity(po, vendor)) return false;
    if (po.branch_id && !isVendorAuthorizedForBranch(vendor, po.branch_id)) return false;
    if (selectedBranchFilter && selectedBranchFilter !== 'all' && po.branch_id && po.branch_id !== selectedBranchFilter) {
      return false;
    }
    return true;
  });
}
