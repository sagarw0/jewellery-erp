import { CatalogueEnquiry, ShopCatalogueConfig, StockItem } from '../types/erp';
import { roundTo } from './calculations';
import { formatWhatsAppDigits } from './partnerLinks';
import { extractTenantSlugFromPath } from './tenantEngine';

export const INITIAL_SHOP_CATALOGUES: ShopCatalogueConfig[] = [
  {
    shopId: 'mumbai',
    shopSlug: 'akshay-mumbai-flagship',
    shopName: 'Swarna ERP Demo Jewellers — Zaveri Bazaar Flagship',
    city: 'Mumbai',
    address: 'Shop 14-18, Bullion Tower, Zaveri Bazaar, Mumbai - 400002',
    tagline: 'BIS 916 Hallmarked Gold, IGI Solitaires & Bridal Heritage Since 1994',
    salesmanName: 'Sagar Wadkar',
    salesmanPhone: '9820011223',
    enabled: true,
    showPrices: true,
    showWeights: true,
    makingChargePct: 10,
    updatedAt: '2026-11-29T10:00:00.000Z',
  },
  {
    shopId: 'pune',
    shopSlug: 'akshay-pune-camp',
    shopName: 'Swarna ERP Demo Jewellers — Pune Camp Showroom',
    city: 'Pune',
    address: 'MG Road Heritage Plaza, Camp, Pune - 411001',
    tagline: 'Signature Maharashtrian Thushi, Kolhapuri Saaj & Lightweight Collections',
    salesmanName: 'Pravin Shah',
    salesmanPhone: '9811055432',
    enabled: true,
    showPrices: true,
    showWeights: true,
    makingChargePct: 9,
    updatedAt: '2026-11-29T10:00:00.000Z',
  },
  {
    shopId: 'thane',
    shopSlug: 'akshay-thane-boutique',
    shopName: 'Swarna ERP Demo Jewellers — Thane West Luxury Boutique',
    city: 'Thane',
    address: 'Gokhale Road, Naupada Luxury Enclave, Thane West - 400602',
    tagline: 'Bridal Couture Jewellery, Certified Diamonds & Custom Crafted Polki',
    salesmanName: 'Ramesh Kulkarni',
    salesmanPhone: '9842299881',
    enabled: true,
    showPrices: false,
    showWeights: true,
    makingChargePct: 12,
    updatedAt: '2026-11-29T10:00:00.000Z',
  },
];

export function sanitizeShopSlug(input: string): string {
  const clean = (input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean || `shop-${Date.now().toString().slice(-5)}`;
}

export function getAppOrigin(explicitOrigin?: string): string {
  if (explicitOrigin) return explicitOrigin.replace(/\/$/, '');
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/$/, '');
  }
  return 'http://localhost:5173';
}

export function parseCatalogueQueryParams(searchStr?: string): {
  catalogueSlug?: string;
  itemId?: string;
  namabhItemId?: string;
  shopId?: string;
} {
  const raw =
    searchStr !== undefined
      ? searchStr
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
  const params = new URLSearchParams(raw);
  return {
    catalogueSlug: params.get('catalogue') || undefined,
    itemId: params.get('item') || undefined,
    namabhItemId: params.get('namabh_item') || undefined,
    shopId: params.get('shop') || undefined,
  };
}

function getPathPrefixForOrigin(origin?: string): string {
  if (origin) return '';
  const slug = extractTenantSlugFromPath();
  return slug ? `/${encodeURIComponent(slug)}` : '';
}

export function buildShopCatalogueUrl(
  shopSlug: string,
  origin?: string,
  itemId?: string
): string {
  const base = getAppOrigin(origin);
  const pathPrefix = getPathPrefixForOrigin(origin);
  const params = new URLSearchParams();
  params.set('catalogue', shopSlug);
  if (itemId) params.set('item', itemId);
  return `${base}${pathPrefix}/?${params.toString()}`;
}

export function buildNamabhDirectItemUrl(
  itemId: string,
  shopId?: string,
  origin?: string
): string {
  const base = getAppOrigin(origin);
  const pathPrefix = getPathPrefixForOrigin(origin);
  const params = new URLSearchParams();
  params.set('namabh_item', itemId);
  if (shopId) params.set('shop', shopId);
  return `${base}${pathPrefix}/?${params.toString()}`;
}

export function resolveStockItemImage(item: Pick<StockItem, 'item_name' | 'category' | 'image_url'>): string {
  if (item.image_url && item.image_url.trim()) {
    return item.image_url.trim();
  }
  const n = (item.item_name || '').toLowerCase();
  const cat = (item.category || '').toLowerCase();
  if (n.includes('bangle') || n.includes('kada')) return '/catalogue/gold-bangles.svg';
  if (n.includes('choker') || n.includes('necklace') || n.includes('haar')) return '/catalogue/royal-choker.svg';
  if (n.includes('mangalsutra')) return '/catalogue/bridal-mangalsutra.svg';
  if (n.includes('jhumka') || n.includes('earring') || n.includes('stud')) return '/catalogue/temple-jhumkas.svg';
  if (n.includes('chain')) return '/catalogue/gold-chain.svg';
  if (n.includes('payal') || cat === 'silver') return '/catalogue/silver-payal.svg';
  if (n.includes('ingot') || n.includes('bullion') || n.includes('coin') || n.includes('bar')) {
    return '/catalogue/bullion-gold.svg';
  }
  if (cat === 'diamond' || n.includes('solitaire') || n.includes('diamond')) {
    return '/catalogue/diamond-ring.svg';
  }
  if (n.includes('ring') || n.includes('band')) return '/catalogue/gold-ring.svg';
  return '/catalogue/royal-choker.svg';
}

export function resolveAbsoluteItemImageUrl(item: StockItem, origin?: string): string {
  const src = resolveStockItemImage(item);
  if (src.startsWith('data:') || src.startsWith('http://') || src.startsWith('https://')) {
    return src;
  }
  const base = getAppOrigin(origin);
  return `${base}${src.startsWith('/') ? src : `/${src}`}`;
}

/**
 * Determines whether an inventory item is published for the specified shop's digital catalogue.
 */
export function isStockItemPublishedForShop(item: StockItem, shopId: string): boolean {
  if (!item) return false;
  if (item.is_urd && item.catalogue_published !== true) return false;
  if (item.catalogue_published === false) return false;
  if (item.shop_id && item.shop_id !== 'all' && item.shop_id !== shopId) return false;
  return true;
}

export interface CatalogueProductView {
  item: StockItem;
  id: string;
  tagNo: string;
  name: string;
  category: string;
  purity: number;
  unitGrossWt: number;
  unitNetWt: number;
  availableQty: number;
  inStock: boolean;
  unitPriceInr: number;
  imageUrl: string;
  description: string;
  featured: boolean;
}

/**
 * Dynamically synchronizes inventory StockItem[] into customer catalogue products,
 * reacting live to stock qty, weight, rate, image_url, and publish edits.
 */
export function buildCatalogueProducts(
  stockItems: StockItem[],
  shop: ShopCatalogueConfig,
  liveRates: { gold24kRate: number; gold22kRate: number; silverRate: number }
): CatalogueProductView[] {
  return stockItems
    .filter((item) => isStockItemPublishedForShop(item, shop.shopId))
    .map((item) => {
      const qty = Math.max(0, Number(item.qty) || 0);
      const divisor = qty > 0 ? qty : 1;
      const unitGrossWt = roundTo((Number(item.gross_wt) || 0) / divisor, 3);
      const unitNetWt = roundTo((Number(item.net_wt) || Number(item.gross_wt) || 0) / divisor, 3);

      let unitPrice = 0;
      if (typeof item.catalogue_price_override === 'number' && item.catalogue_price_override > 0) {
        unitPrice = roundTo(item.catalogue_price_override, 0);
      } else {
        const catLower = (item.category || '').toLowerCase();
        let activeRate = Number(item.rate_per_gm) || liveRates.gold22kRate;
        if (catLower === 'silver') {
          activeRate = liveRates.silverRate || Number(item.rate_per_gm) || 95;
        } else if (item.purity >= 99) {
          activeRate = liveRates.gold24kRate || activeRate;
        } else if (catLower === 'gold') {
          const base22 = liveRates.gold22kRate || activeRate;
          activeRate = item.purity >= 90 ? base22 : roundTo((base22 * item.purity) / 91.6, 2);
        }

        const unitMetalValue = unitNetWt * activeRate;
        const unitStoredValue = qty > 0 && item.total_value > 0 ? item.total_value / qty : 0;
        const taxableBase = Math.max(unitMetalValue, unitStoredValue);
        const isBullion = item.purity >= 99 || /ingot|coin|bullion/i.test(item.item_name);
        const makingPct = isBullion ? 1.5 : Math.max(0, shop.makingChargePct || 10);
        const withMaking = taxableBase * (1 + makingPct / 100);
        const withGst = withMaking * 1.03; // 3% statutory jewellery GST
        unitPrice = roundTo(withGst, 0);
      }

      const defaultDesc =
        item.catalogue_description ||
        `${item.category} (${item.purity}% Pure • Hallmark Certified)${
          unitNetWt > 0 ? ` • Approx. Net Wt ${unitNetWt.toFixed(2)}g per piece` : ''
        }`;

      return {
        item,
        id: item.id,
        tagNo: item.tag_no || item.id.toUpperCase(),
        name: item.item_name,
        category: item.category || 'Gold',
        purity: item.purity || 91.6,
        unitGrossWt,
        unitNetWt,
        availableQty: qty,
        inStock: qty > 0,
        unitPriceInr: unitPrice,
        imageUrl: resolveStockItemImage(item),
        description: defaultDesc,
        featured: Boolean(item.catalogue_featured) || qty > 0,
      };
    });
}

export function buildCatalogueEnquiryPayload(
  product: CatalogueProductView,
  shop: ShopCatalogueConfig,
  customer: { name?: string; phone?: string; note?: string },
  origin?: string
): {
  whatsappUrl: string;
  messageText: string;
  namabhItemUrl: string;
  storefrontItemUrl: string;
  imageShareUrl: string;
  record: CatalogueEnquiry;
} {
  const baseOrigin = getAppOrigin(origin);
  const namabhItemUrl = buildNamabhDirectItemUrl(product.id, shop.shopId, baseOrigin);
  const storefrontItemUrl = buildShopCatalogueUrl(shop.shopSlug, baseOrigin, product.id);
  const imageShareUrl = resolveAbsoluteItemImageUrl(product.item, baseOrigin);
  const imageForWa = imageShareUrl.startsWith('data:')
    ? `${storefrontItemUrl} (Embedded Photo Attached in Namabh)`
    : imageShareUrl;

  const lines = [
    `*JEWELLERY CATALOGUE ENQUIRY — ${shop.shopName}*`,
    ``,
    `*Item Name:* ${product.name}`,
    `*Unique Item ID:* ${product.id} (Tag: ${product.tagNo})`,
    `*Category / Purity:* ${product.category} • ${product.purity}%`,
    shop.showWeights ? `*Approx. Weight:* Net ${product.unitNetWt.toFixed(3)}g / Gross ${product.unitGrossWt.toFixed(3)}g` : '',
    shop.showPrices
      ? `*Catalogue Price:* ₹${product.unitPriceInr.toLocaleString('en-IN')} (Est. incl. GST)`
      : `*Price:* Requested by customer`,
    `*Item Image:* ${imageForWa}`,
    customer.name ? `*Customer Name:* ${customer.name}` : '',
    customer.phone ? `*Customer Phone:* ${customer.phone}` : '',
    customer.note ? `*Customer Message:* ${customer.note}` : '',
    ``,
    `🔗 *Salesman Direct Link in Namabh:*`,
    namabhItemUrl,
  ].filter((l, i, arr) => l !== '' || (arr[i - 1] !== '' && i < arr.length - 1));

  const messageText = lines.join('\n');
  const salesmanDigits = formatWhatsAppDigits(shop.salesmanPhone);
  const whatsappUrl = `https://wa.me/${salesmanDigits}?text=${encodeURIComponent(messageText)}`;

  const record: CatalogueEnquiry = {
    id: `enq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    shopId: shop.shopId,
    shopSlug: shop.shopSlug,
    shopName: shop.shopName,
    itemId: product.id,
    tagNo: product.tagNo,
    itemName: product.name,
    itemImage: product.imageUrl,
    category: product.category,
    purity: product.purity,
    netWt: product.unitNetWt,
    displayPrice: shop.showPrices ? product.unitPriceInr : undefined,
    customerName: customer.name?.trim() || undefined,
    customerPhone: customer.phone?.trim() || undefined,
    customerNote: customer.note?.trim() || undefined,
    salesmanPhone: shop.salesmanPhone,
    namabhItemUrl,
    createdAt: new Date().toISOString(),
    status: 'New',
  };

  return {
    whatsappUrl,
    messageText,
    namabhItemUrl,
    storefrontItemUrl,
    imageShareUrl,
    record,
  };
}
