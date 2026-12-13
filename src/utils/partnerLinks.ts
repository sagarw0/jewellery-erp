import {
  Karagir,
  KaragirAssignment,
  NewOrderBookingRecord,
  Vendor,
  VendorOrderRecord,
} from '../types/erp';
import { formatCurrency, formatWeight } from './calculations';
import { resolveActiveTenantProfile } from './tenantEngine';

/** Extract normalized 10-digit Indian mobile number from any formatted phone string */
export function normalizeMobile10(phone?: string): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return digits;
}

/** Format 10-digit mobile into WhatsApp international digits (e.g. 919820011223) */
export function formatWhatsAppDigits(phone?: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

/** Match a mobile number against registered Vendors & Karagirs */
export function findPartnerByMobile(
  mobileInput: string,
  vendors: Vendor[],
  karagirs: Karagir[]
): { vendor?: Vendor; karagir?: Karagir } {
  const target = normalizeMobile10(mobileInput);
  if (!target || target.length < 10) return {};
  const vendor = vendors.find((v) => normalizeMobile10(v.phone) === target);
  const karagir = karagirs.find((k) => normalizeMobile10(k.phone) === target);
  return { vendor, karagir };
}

export interface PortalUrlParams {
  role: 'vendor' | 'karagir';
  phone?: string;
  refNo?: string;
  tenantSlug?: string;
}

/** Parse partner portal deep-link query params from window.location.search */
export function parsePortalQueryParams(): {
  portal?: 'vendor' | 'karagir';
  ref?: string;
  mobile?: string;
  tenant?: string;
} {
  if (typeof window === 'undefined') return {};
  const params = new URLSearchParams(window.location.search);
  const rawPortal = params.get('portal');
  const portal =
    rawPortal === 'vendor' || rawPortal === 'karagir' ? rawPortal : undefined;
  return {
    portal,
    ref: params.get('ref') || undefined,
    mobile: params.get('mobile') || undefined,
    tenant: params.get('tenant') || undefined,
  };
}

/** Generate shareable Portal URL for Vendor PO or Karagir Job Order */
export function buildPartnerPortalLink({
  role,
  phone,
  refNo,
  tenantSlug,
}: PortalUrlParams): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'http://localhost:5173';
  const params = new URLSearchParams();
  if (tenantSlug) params.set('tenant', tenantSlug);
  params.set('portal', role);
  if (refNo) params.set('ref', refNo);
  const norm = normalizeMobile10(phone);
  if (norm) params.set('mobile', norm);
  return tenantSlug
    ? `${origin}/${encodeURIComponent(tenantSlug)}/?${params.toString()}`
    : `${origin}/?${params.toString()}`;
}

/** Generate WhatsApp click-to-chat URL with pre-filled Vendor PO summary & Portal Link */
export function buildVendorPoWhatsAppMessage(
  po: VendorOrderRecord,
  portalLink: string,
  companyName?: string
): string {
  const brand = (companyName || resolveActiveTenantProfile().company_name || 'Jewellery ERP').trim();
  const branchLine = po.branch_name ? `Showroom Branch: ${po.branch_name}${po.branch_gstin ? ` (GSTIN: ${po.branch_gstin})` : ''}\n` : '';
  return (
    `*${brand.toUpperCase()} — PURCHASE ORDER (${po.po_no})*\n` +
    branchLine +
    `Vendor: ${po.vendor_name} (${po.vendor_code})\n` +
    `Item: ${po.item_name} (${po.category} • ${po.purity}%)\n` +
    `Qty: ${po.qty} pc | Target Wt: ${formatWeight(po.gross_wt)}\n` +
    `Expected Rate: ₹${po.expected_rate.toLocaleString('en-IN')}/g | Est: ${formatCurrency(
      po.estimated_amount
    )}\n` +
    `Delivery Due: ${po.expected_date}\n\n` +
    `👉 *Open Vendor Portal (Login with your registered Mobile ${
      po.vendor_phone || ''
    }) to accept, raise/edit PO or submit dispatch details:*\n${portalLink}`
  );
}

export function buildVendorPoWhatsAppUrl(
  whatsappNumber: string,
  po: VendorOrderRecord,
  portalLink: string,
  companyName?: string
): string {
  const brand = (companyName || resolveActiveTenantProfile().company_name || 'Jewellery ERP').trim();
  const waDigits = formatWhatsAppDigits(whatsappNumber || po.vendor_phone);
  const text = buildVendorPoWhatsAppMessage(po, portalLink, brand);
  return `https://wa.me/${waDigits}?text=${encodeURIComponent(text)}`;
}

/** Generate WhatsApp message & link for Karagir Order assignment */
export function buildKaragirOrderWhatsAppMessage(
  order: NewOrderBookingRecord,
  assignment: KaragirAssignment,
  portalLink: string,
  companyName?: string
): string {
  const brand = (companyName || resolveActiveTenantProfile().company_name || 'Jewellery ERP').trim();
  const itemsSummary = order.items
    .map(
      (it, idx) =>
        `${idx + 1}. *${it.item_name}* (Net: ${formatWeight(it.net_wt)}, ${it.purity}%)`
    )
    .join('\n');
  return (
    `*${brand.toUpperCase()} — WORK ORDER (${assignment.voucher_no})*\n` +
    `Order: ${order.order_no} (${order.header.customer_n})\n` +
    `Karagir: ${assignment.karagir_name}\n` +
    `${itemsSummary}\n` +
    `Metal Issued: ${formatWeight(assignment.issued_gross_wt)} @ ${
      assignment.issued_purity
    }% (Fine: ${formatWeight(assignment.issued_fine_wt)})\n` +
    `Making Rate: ₹${assignment.karagir_rate_per_gm}/g | Wastage: ${assignment.wastage_pct}%\n` +
    `Promised Delivery: ${assignment.promised_date}\n\n` +
    `👉 *Open Karagir Order Link (Login with registered Mobile ${
      assignment.karagir_phone || ''
    }) to receive order & submit finished jewellery:*\n${portalLink}`
  );
}

export function buildKaragirOrderWhatsAppUrl(
  whatsappNumber: string,
  order: NewOrderBookingRecord,
  assignment: KaragirAssignment,
  portalLink: string,
  companyName?: string
): string {
  const brand = (companyName || resolveActiveTenantProfile().company_name || 'Jewellery ERP').trim();
  const waDigits = formatWhatsAppDigits(whatsappNumber || assignment.karagir_phone);
  const text = buildKaragirOrderWhatsAppMessage(order, assignment, portalLink, brand);
  return `https://wa.me/${waDigits}?text=${encodeURIComponent(text)}`;
}

/**
 * Verifies whether a specific Karagir is strictly assigned to the given Order ID.
 * Returns false if karagir is null/unauthenticated or assigned to another artisan.
 */
export function isOrderAssignedToKaragir(
  order: NewOrderBookingRecord,
  karagir: Karagir | null | undefined
): boolean {
  if (!order || !karagir) return false;
  const assignment = order.karagir_assignment;
  const kPhone10 = normalizeMobile10(karagir.phone);
  const aPhone10 = normalizeMobile10(assignment?.karagir_phone);

  if (assignment?.karagir_id && assignment.karagir_id === karagir.id) return true;
  if (kPhone10 && aPhone10 && kPhone10 === aPhone10) return true;

  const targetName = (assignment?.karagir_name || order.assigned_karagir || '')
    .trim()
    .toLowerCase();
  if (targetName && targetName === karagir.karagir_name.trim().toLowerCase()) return true;

  return false;
}

/**
 * Returns design/reference images attached to a specific order ONLY when accessed by its assigned Karagir.
 */
export function getOrderImagesForKaragir(
  order: NewOrderBookingRecord,
  karagir: Karagir | null | undefined
): string[] {
  if (!isOrderAssignedToKaragir(order, karagir)) return [];
  const raw: Array<string | undefined> = [
    order.design_photo,
    ...(order.design_photos || []),
    order.karagir_assignment?.design_photo,
    order.header?.design_photo,
    ...(order.items || []).map((it) => it.image_url),
  ];
  const seen = new Set<string>();
  const unique: string[] = [];
  raw.forEach((src) => {
    const clean = (src || '').trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      unique.push(clean);
    }
  });
  return unique;
}
