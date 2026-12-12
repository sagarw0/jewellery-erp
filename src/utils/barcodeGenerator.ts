import { StockItem, PurchaseRecord } from '../types/erp';

export interface InwardStockLot {
  lotId: string;
  sourceType: 'Purchase' | 'Loose Stock';
  voucherNo: string;
  supplierName: string;
  inwardDate: string;
  stockId?: string;
  itemName: string;
  category: string;
  qty: number;
  grossWt: number;
  blackBeats: number;
  stoneWt: number;
  netWt: number;
  purity: number;
  wastagePct: number;
  ratePerGm: number;
  huid: string;
  imageUrl?: string;
  isBarcoded: boolean;
  linkedTags: string[];
}

/**
 * Derives a compact 2-3 char uppercase prefix for barcode tags from an item name/category.
 */
export function buildBarcodePrefix(itemName: string, category = 'Gold'): string {
  const words = (itemName || category || 'JW')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0 && !/^(22k|24k|18k|916|999|gold|silver)$/i.test(w));

  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  if (words.length === 1 && words[0].length >= 2) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return (category || 'JW').slice(0, 2).toUpperCase();
}

/**
 * Generates N guaranteed-unique barcode strings that do not collide with any existing tag numbers.
 */
export function generateUniqueBarcodes(
  itemName: string,
  category: string,
  count: number,
  existingTags: Iterable<string>
): string[] {
  const used = new Set<string>();
  for (const t of existingTags) {
    const clean = (t || '').trim().toUpperCase();
    if (clean) used.add(clean);
  }

  const prefix = buildBarcodePrefix(itemName, category);
  const yearSuffix = String(new Date().getFullYear()).slice(-2);
  let seq = 1001;
  const result: string[] = [];

  for (let i = 0; i < Math.max(1, count); i++) {
    let candidate = '';
    do {
      candidate = `${prefix}${yearSuffix}-${String(seq).padStart(4, '0')}`;
      seq++;
    } while (used.has(candidate));
    used.add(candidate);
    result.push(candidate);
  }

  return result;
}

/**
 * Collects all inwarded stock lots directly from recorded Purchase Invoices & loose vault stock.
 */
export function collectInwardStockLots(
  purchases: PurchaseRecord[],
  stockItems: StockItem[]
): InwardStockLot[] {
  const taggedBySourceInv = new Map<string, string[]>();
  stockItems.forEach((s) => {
    if (s.tag_no && s.source_invoice_no) {
      const key = `${s.source_invoice_no}::${s.item_name.toLowerCase()}`;
      const list = taggedBySourceInv.get(key) || [];
      list.push(s.tag_no);
      taggedBySourceInv.set(key, list);
    }
  });

  const lots: InwardStockLot[] = [];
  const coveredLooseKeys = new Set<string>();

  purchases.forEach((p) => {
    p.items.forEach((it, idx) => {
      const cat = it.item_name.toLowerCase().includes('silver')
        ? 'Silver'
        : it.item_name.toLowerCase().includes('diamond')
        ? 'Diamond'
        : 'Gold';
      const matchingLoose = stockItems.find(
        (s) =>
          !s.is_urd &&
          s.is_loose &&
          (s.source_invoice_no === p.header.invoice_no ||
            (s.item_name.toLowerCase() === it.item_name.toLowerCase() &&
              Math.abs(s.gross_wt - it.gross_wt) < 0.05))
      );
      if (matchingLoose) coveredLooseKeys.add(matchingLoose.id);

      const taggedKey = `${p.header.invoice_no}::${it.item_name.toLowerCase()}`;
      const linkedTags = stockItems
        .filter(
          (s) =>
            s.tag_no &&
            ((s.source_invoice_no && s.source_invoice_no === p.header.invoice_no && s.item_name.toLowerCase().includes(it.item_name.toLowerCase())) ||
              (taggedBySourceInv.get(taggedKey) || []).includes(s.tag_no))
        )
        .map((s) => s.tag_no!)
        .filter(Boolean);

      lots.push({
        lotId: `inward-pur-${p.id}-${idx}`,
        sourceType: 'Purchase',
        voucherNo: p.header.invoice_no,
        supplierName: p.header.supplier_name,
        inwardDate: p.header.invoice_date,
        stockId: matchingLoose?.id,
        itemName: it.item_name,
        category: cat,
        qty: Math.max(1, Number(matchingLoose?.qty ?? it.qty) || 1),
        grossWt: Number(matchingLoose?.gross_wt ?? it.gross_wt) || 0,
        blackBeats: Number(it.black_b) || 0,
        stoneWt: Number(it.stone_wt) || 0,
        netWt: Number(matchingLoose?.net_wt ?? it.net_wt) || 0,
        purity: Number(it.purity) || 91.6,
        wastagePct: Number(it.wastage_pct) || 0,
        ratePerGm: Number(it.rate) || 0,
        huid: it.huid || matchingLoose?.huid || '',
        imageUrl: matchingLoose?.image_url,
        isBarcoded: linkedTags.length > 0 && !matchingLoose,
        linkedTags,
      });
    });
  });

  // Also include any loose non-URD inward stock items that did not come directly from purchases array
  stockItems
    .filter((s) => !s.is_urd && (s.is_loose || !s.tag_no) && !coveredLooseKeys.has(s.id) && (s.qty || 0) > 0)
    .forEach((s) => {
      lots.push({
        lotId: `inward-stk-${s.id}`,
        sourceType: 'Loose Stock',
        voucherNo: s.source_invoice_no || 'LOOSE-INWARD',
        supplierName: s.supplier_name || 'Opening / Direct Inward',
        inwardDate: s.inward_date || new Date().toISOString().slice(0, 10),
        stockId: s.id,
        itemName: s.item_name,
        category: s.category || 'Gold',
        qty: Math.max(1, s.qty || 1),
        grossWt: s.gross_wt,
        blackBeats: 0,
        stoneWt: Math.max(0, Number((s.gross_wt - s.net_wt).toFixed(3))),
        netWt: s.net_wt,
        purity: s.purity || 91.6,
        wastagePct: 0,
        ratePerGm: s.rate_per_gm || 0,
        huid: s.huid || '',
        imageUrl: s.image_url,
        isBarcoded: false,
        linkedTags: [],
      });
    });

  return lots;
}
