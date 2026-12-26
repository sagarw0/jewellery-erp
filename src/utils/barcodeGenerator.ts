import { StockItem, PurchaseRecord } from '../types/erp';
import { addWeightSafe, subtractWeightSafe } from './calculations';

export interface InwardStockLot {
  lotId: string;
  sourceType: 'Purchase' | 'Loose Stock' | 'Opening Stock' | 'URD';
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

export interface BarcodeGenerationOptions {
  purity?: number;
  startSeq?: number;
  includePurityCode?: boolean;
  tenantId?: string;
  persistSequence?: boolean;
}

const SEQ_STORAGE_KEY_PREFIX = 'swarna_barcode_seq_';

function readPersistedSerialCounter(tenantId: string, prefixKey: string): number {
  try {
    if (typeof localStorage === 'undefined') return 1001;
    const raw = localStorage.getItem(`${SEQ_STORAGE_KEY_PREFIX}${tenantId}_${prefixKey}`);
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 1001 ? parsed : 1001;
  } catch {
    return 1001;
  }
}

function writePersistedSerialCounter(tenantId: string, prefixKey: string, nextSeq: number): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(`${SEQ_STORAGE_KEY_PREFIX}${tenantId}_${prefixKey}`, String(nextSeq));
  } catch {}
}

/**
 * Derives a compact 2-3 char uppercase prefix for barcode tags from an item name/category.
 */
export function buildBarcodePrefix(itemName: string, category = 'Gold'): string {
  const words = (itemName || category || 'JW')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0 && !/^(22k|24k|20k|18k|916|833|750|999|gold|silver|non)$/i.test(w));

  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  if (words.length === 1 && words[0].length >= 2) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return (category || 'JW').slice(0, 2).toUpperCase();
}

export function formatPurityCode(purity?: number, category = 'Gold'): string {
  if ((category || '').toLowerCase() === 'non') return 'NON';
  const p = Number(purity) || 0;
  if (p <= 0) return '916';
  return String(Math.round(p * 10)).slice(0, 3);
}

/**
 * Generates N strictly serial, collision-free barcode strings.
 * Follows item name prefix, optional purity suffix, and persisted monotonic counter so sold/deleted
 * tags are never blindly reused while respecting custom start sequences.
 */
export function generateUniqueBarcodes(
  itemName: string,
  category: string,
  count: number,
  existingTags: Iterable<string>,
  options?: BarcodeGenerationOptions
): string[] {
  const used = new Set<string>();
  const prefix = buildBarcodePrefix(itemName, category);
  const yearSuffix = String(new Date().getFullYear()).slice(-2);
  const puritySegment =
    options?.includePurityCode && options?.purity !== undefined
      ? `-${formatPurityCode(options.purity, category)}`
      : '';
  const seriesPrefix = `${prefix}${yearSuffix}${puritySegment}-`;

  let highestSeenForSeries = 1000;
  for (const t of existingTags) {
    const clean = (t || '').trim().toUpperCase();
    if (!clean) continue;
    used.add(clean);
    if (clean.startsWith(seriesPrefix.toUpperCase())) {
      const tailMatch = clean.slice(seriesPrefix.length).match(/(\d+)$/);
      if (tailMatch) {
        const num = parseInt(tailMatch[1], 10);
        if (Number.isFinite(num) && num > highestSeenForSeries) {
          highestSeenForSeries = num;
        }
      }
    }
  }

  const tenantId = options?.tenantId || 'default';
  const persistedNext = options?.startSeq
    ? options.startSeq
    : options?.persistSequence
      ? readPersistedSerialCounter(tenantId, seriesPrefix)
      : 1001;

  let seq = options?.startSeq
    ? options.startSeq
    : Math.max(persistedNext, highestSeenForSeries + 1);
  const result: string[] = [];

  for (let i = 0; i < Math.max(1, count); i++) {
    let candidate = '';
    do {
      candidate = `${seriesPrefix}${String(seq).padStart(4, '0')}`;
      seq++;
    } while (used.has(candidate.toUpperCase()));
    used.add(candidate.toUpperCase());
    result.push(candidate);
  }

  if (options?.persistSequence) {
    writePersistedSerialCounter(tenantId, seriesPrefix, seq);
  }

  return result;
}

/**
 * Rearranges an array of tags into strict serial order (used when user confirms rearrange after row delete).
 */
export function buildRearrangedSerialTags(
  itemName: string,
  category: string,
  count: number,
  externalUsedTags: Iterable<string>,
  options?: BarcodeGenerationOptions
): string[] {
  if (count <= 0) return [];
  return generateUniqueBarcodes(itemName, category, count, externalUsedTags, {
    ...options,
    persistSequence: false,
  });
}

/**
 * Collects all inwarded stock lots directly from recorded Purchase Invoices & loose/opening vault stock.
 */
export function collectInwardStockLots(
  purchases: PurchaseRecord[],
  stockItems: StockItem[],
  includeUrd = false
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

  const cleanBaseName = (name: string) =>
    (name || '')
      .replace(/\s*\([A-Z0-9-]+\)\s*$/i, '')
      .trim()
      .toLowerCase();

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
          ((s.source_invoice_no === p.header.invoice_no &&
            cleanBaseName(s.item_name) === cleanBaseName(it.item_name)) ||
            (s.source_invoice_no === p.header.invoice_no &&
              Math.abs(s.gross_wt - it.gross_wt) < 0.05) ||
            (cleanBaseName(s.item_name) === cleanBaseName(it.item_name) &&
              Math.abs(s.gross_wt - it.gross_wt) < 0.05))
      );
      if (matchingLoose) coveredLooseKeys.add(matchingLoose.id);

      const taggedKey = `${p.header.invoice_no}::${it.item_name.toLowerCase()}`;
      const linkedStockRows = stockItems.filter(
        (s) =>
          !s.is_urd &&
          !s.is_loose &&
          Boolean(s.tag_no) &&
          ((s.source_invoice_no &&
            s.source_invoice_no === p.header.invoice_no &&
            (cleanBaseName(s.item_name) === cleanBaseName(it.item_name) ||
              s.item_name.toLowerCase().includes(it.item_name.toLowerCase()))) ||
            (taggedBySourceInv.get(taggedKey) || []).includes(s.tag_no!))
      );
      const linkedTags = linkedStockRows.map((s) => s.tag_no!).filter(Boolean);

      const taggedQty = linkedStockRows.reduce((s, x) => s + (Number(x.qty) || 0), 0);
      const taggedGross = linkedStockRows.reduce((s, x) => addWeightSafe(s, Number(x.gross_wt) || 0), 0);
      const taggedNet = linkedStockRows.reduce((s, x) => addWeightSafe(s, Number(x.net_wt) || 0), 0);

      const baseQty = Math.max(1, Number(it.qty) || 1);
      const remQty = matchingLoose
        ? Math.max(0, Number(matchingLoose.qty) || 0)
        : linkedTags.length > 0
          ? Math.max(0, baseQty - taggedQty)
          : baseQty;
      const remGross = matchingLoose
        ? Math.max(0, Number(matchingLoose.gross_wt) || 0)
        : linkedTags.length > 0
          ? subtractWeightSafe(Number(it.gross_wt) || 0, taggedGross)
          : Number(it.gross_wt) || 0;
      const remNet = matchingLoose
        ? Math.max(0, Number(matchingLoose.net_wt) || 0)
        : linkedTags.length > 0
          ? subtractWeightSafe(Number(it.net_wt) || 0, taggedNet)
          : Number(it.net_wt) || 0;

      lots.push({
        lotId: `inward-pur-${p.id}-${idx}`,
        sourceType: 'Purchase',
        voucherNo: p.header.invoice_no,
        supplierName: p.header.supplier_name,
        inwardDate: p.header.invoice_date,
        stockId: matchingLoose?.id,
        itemName: it.item_name,
        category: cat,
        qty: remQty,
        grossWt: remGross,
        blackBeats: Number(it.black_b) || 0,
        stoneWt: Number(it.stone_wt) || 0,
        netWt: remNet,
        purity: Number(it.purity) || 91.6,
        wastagePct: Number(it.wastage_pct) || 0,
        ratePerGm: Number(it.rate) || 0,
        huid: it.huid || matchingLoose?.huid || '',
        imageUrl: matchingLoose?.image_url,
        isBarcoded: remQty <= 0 && remNet <= 0.001 && linkedTags.length > 0,
        linkedTags,
      });
    });
  });

  // Opening Stock / Loose Vault Stock (never hidden, directly serves Barcode Creation & Stock Transfer)
  stockItems
    .filter(
      (s) =>
        (!s.is_urd || includeUrd) &&
        (s.is_loose || !s.tag_no) &&
        !coveredLooseKeys.has(s.id) &&
        ((s.qty || 0) > 0 || (s.net_wt || 0) > 0)
    )
    .forEach((s) => {
      lots.push({
        lotId: `inward-stk-${s.id}`,
        sourceType: s.is_urd
          ? 'URD'
          : (s.source_invoice_no || '').startsWith('OP')
            ? 'Opening Stock'
            : 'Loose Stock',
        voucherNo: s.source_invoice_no || 'OPENING-POOL',
        supplierName: s.supplier_name || (s.is_urd ? 'URD Customer Purchase' : 'Opening / Loose Vault'),
        inwardDate: s.inward_date || new Date().toISOString().slice(0, 10),
        stockId: s.id,
        itemName: s.item_name,
        category: s.category || 'Gold',
        qty: Math.max(1, s.qty || 1),
        grossWt: s.gross_wt,
        blackBeats: Number(s.black_b) || 0,
        stoneWt: Number(s.stone_wt) ?? Math.max(0, subtractWeightSafe(s.gross_wt, s.net_wt)),
        netWt: s.net_wt,
        purity: s.category === 'Non' ? 0 : s.purity || 91.6,
        wastagePct: Number(s.wastage_pct) || 0,
        ratePerGm: s.rate_per_gm || 0,
        huid: s.huid || '',
        imageUrl: s.image_url,
        isBarcoded: false,
        linkedTags: [],
      });
    });

  return lots;
}
