import { AutocompleteOption } from '../components/common/SmartAutocompleteInput';
import { CustomerRecord, StockItem, Vendor } from '../types/erp';
import { resolveMetalRate } from './calculations';
import { localDb } from '../db/database';
import { resolveActiveTenantId } from './tenantEngine';

export interface CatalogItemTemplate {
  name: string;
  category: 'Gold' | 'Silver' | 'Diamond' | 'Platinum';
  purity: number;
  grossWt: number;
  blackBeats: number;
  stoneWt: number;
  makingPerGm: number;
  wastagePct: number;
  huid: string;
}

export const GLOBAL_CATALOG_PRESETS: CatalogItemTemplate[] = [
  { name: '22K 916 Royal Peacock Choker', category: 'Gold', purity: 91.6, grossWt: 32.5, blackBeats: 0, stoneWt: 1.2, makingPerGm: 480, wastagePct: 1.2, huid: 'RP916C' },
  { name: '22K 916 Casted Floral Bangle Pair', category: 'Gold', purity: 91.6, grossWt: 24.4, blackBeats: 0, stoneWt: 0.4, makingPerGm: 420, wastagePct: 1.0, huid: 'CF916B' },
  { name: '22K 916 Traditional Mangalsutra', category: 'Gold', purity: 91.6, grossWt: 18.6, blackBeats: 0.45, stoneWt: 0.3, makingPerGm: 490, wastagePct: 1.1, huid: 'TM916M' },
  { name: '22K 916 Temple Laxmi Haar', category: 'Gold', purity: 91.6, grossWt: 42.5, blackBeats: 0, stoneWt: 1.5, makingPerGm: 520, wastagePct: 1.5, huid: 'TL916H' },
  { name: '22K 916 Jents Angathi Ring', category: 'Gold', purity: 91.6, grossWt: 8.2, blackBeats: 0, stoneWt: 0, makingPerGm: 410, wastagePct: 0.8, huid: 'JA916R' },
  { name: '18K Diamond Solitaire Engagement Ring', category: 'Diamond', purity: 75.0, grossWt: 4.8, blackBeats: 0, stoneWt: 0.35, makingPerGm: 650, wastagePct: 1.0, huid: 'DS750E' },
  { name: '24K 999 MMTC-PAMP Mint Gold Coin', category: 'Gold', purity: 99.9, grossWt: 10.0, blackBeats: 0, stoneWt: 0, makingPerGm: 180, wastagePct: 0, huid: 'MC999G' },
  { name: '925 Sterling Silver Heavy Payal Pair', category: 'Silver', purity: 92.5, grossWt: 65.0, blackBeats: 0, stoneWt: 0, makingPerGm: 65, wastagePct: 0.5, huid: 'SP925S' },
  { name: 'Badam Peti Antique Choker', category: 'Gold', purity: 91.6, grossWt: 24.65, blackBeats: 0.2, stoneWt: 0.6, makingPerGm: 480, wastagePct: 1.0, huid: 'BP916A' },
  { name: '22K Chandrakor Mangalsutra', category: 'Gold', purity: 91.6, grossWt: 14.5, blackBeats: 0.3, stoneWt: 0.4, makingPerGm: 500, wastagePct: 1.0, huid: 'CK916M' },
];

export function buildCustomerOptions(
  customers: CustomerRecord[],
  excludeIdOrCode?: string
): AutocompleteOption<CustomerRecord>[] {
  return customers
    .filter(
      (c) =>
        !excludeIdOrCode ||
        (c.id !== excludeIdOrCode && c.customer_code !== excludeIdOrCode)
    )
    .map((c) => ({
      id: c.id || c.customer_code,
      label: c.customer_name,
      sublabel: `${c.phone} • ${c.state}${c.pan_no ? ` • PAN: ${c.pan_no}` : ''}`,
      badge: c.customer_code,
      meta: c.opening_balance > 0 ? `₹${c.opening_balance.toLocaleString('en-IN')} ${c.balance_type}` : undefined,
      searchText: `${c.customer_name} ${c.phone} ${c.customer_code} ${c.pan_no || ''} ${c.gstin || ''} ${c.city || ''}`,
      data: c,
    }));
}

export function buildVendorOptions(vendors: Vendor[]): AutocompleteOption<Vendor>[] {
  return vendors.map((v) => ({
    id: v.id || v.vendor_code,
    label: v.vendor_name,
    sublabel: `${v.phone} • ${v.city}, ${v.state}${v.gstin ? ` • ${v.gstin}` : ''}`,
    badge: v.vendor_code,
    meta: v.vendor_type,
    searchText: `${v.vendor_name} ${v.phone} ${v.vendor_code} ${v.gstin || ''} ${v.city || ''}`,
    data: v,
  }));
}

export interface UnifiedItemPayload {
  kind: 'stock' | 'preset';
  stockItem?: StockItem;
  preset?: CatalogItemTemplate;
  name: string;
  category: string;
  purity: number;
  grossWt: number;
  blackBeats: number;
  stoneWt: number;
  netWt: number;
  ratePerGm: number;
  makingPerGm: number;
  wastagePct: number;
  huid: string;
  tagNo?: string;
}

export function buildGlobalItemOptions(
  stockItems: StockItem[],
  goldRate: number,
  options?: {
    onlyAvailableStock?: boolean;
    includeUrd?: boolean;
    silverRate?: number;
    gold24kRate?: number;
    tenantId?: string;
    includePresets?: boolean;
  }
): AutocompleteOption<UnifiedItemPayload>[] {
  const onlyAvail = options?.onlyAvailableStock ?? false;
  const includeUrd = options?.includeUrd ?? false;
  const includePresets = options?.includePresets ?? true;
  const liveSilverRate = options?.silverRate ?? 135.5;
  const liveGold24kRate = options?.gold24kRate ?? (goldRate > 0 ? Math.round(goldRate / 0.916) : 11721);
  const tenantId = options?.tenantId || resolveActiveTenantId();

  const stkOpts: AutocompleteOption<UnifiedItemPayload>[] = stockItems
    .filter((s) => {
      if (!includeUrd && s.is_urd) return false;
      if (onlyAvail && ((s.qty || 0) <= 0 || (s.net_wt || 0) <= 0)) return false;
      return true;
    })
    .map((s) => {
      const rate =
        s.rate_per_gm ||
        resolveMetalRate(goldRate, liveGold24kRate, liveSilverRate, s.purity ?? 91.6, `${s.item_group || s.category} ${s.item_name}`);
      const caretBadge =
        (s.item_group || '').toLowerCase() === 'non' || s.category === 'Non'
          ? 'Non • No Purity'
          : `${s.category} ${s.purity}%`;
      const qtyCount = Math.max(1, Number(s.qty) || 1);
      const unitGross = qtyCount > 1 ? Number((s.gross_wt / qtyCount).toFixed(3)) : s.gross_wt;
      const unitNet = qtyCount > 1 ? Number((s.net_wt / qtyCount).toFixed(3)) : s.net_wt;
      const unitStone =
        s.stone_wt !== undefined
          ? qtyCount > 1
            ? Number((s.stone_wt / qtyCount).toFixed(3))
            : s.stone_wt
          : qtyCount > 1
            ? Math.max(0, Number(((s.gross_wt - s.net_wt) / qtyCount).toFixed(3)))
            : Math.max(0, Number((s.gross_wt - s.net_wt).toFixed(3)));
      const unitBb =
        s.black_b !== undefined
          ? qtyCount > 1
            ? Number((s.black_b / qtyCount).toFixed(3))
            : s.black_b
          : 0;
      return {
        id: `stk-${s.id}`,
        label: s.item_name,
        sublabel: `${s.tag_no ? `Tag: ${s.tag_no} • ` : ''}${caretBadge} • Gr: ${s.gross_wt}g / Net: ${s.net_wt}g • Qty: ${s.qty}`,
        badge: s.tag_no || (s.is_urd ? 'URD' : s.is_loose ? 'Opening/Loose' : 'Vault'),
        meta: `${unitNet}g`,
        searchText: `${s.item_name} ${s.tag_no || ''} ${s.huid || ''} ${s.category} ${s.purity}`,
        data: {
          kind: 'stock',
          stockItem: s,
          name: s.item_name,
          category: s.category,
          purity: s.purity ?? 91.6,
          grossWt: unitGross,
          blackBeats: unitBb,
          stoneWt: unitStone,
          netWt: unitNet,
          ratePerGm: rate,
          makingPerGm: s.making_per_gm ?? (s.category === 'Silver' ? 65 : 420),
          wastagePct: s.wastage_pct ?? 1.0,
          huid: s.huid || '',
          tagNo: s.tag_no,
        },
      };
    });

  // Include user-created Master Items so newly created items appear in Opening Stock, Orders, Purchase & Search
  const masterDefs = localDb.getTable<any[]>('erp_master_items', [], tenantId) || [];
  const seenNames = new Set(stkOpts.map((o) => o.data.name.toLowerCase()));
  const masterOpts: AutocompleteOption<UnifiedItemPayload>[] = !onlyAvail
    ? masterDefs
        .filter((m) => m?.name && !seenNames.has(String(m.name).toLowerCase()))
        .map((m, idx) => {
          const isNon = String(m.category || '').toLowerCase() === 'non' || String(m.group || '').toLowerCase() === 'non';
          const pur = isNon ? 0 : Number(m.purity) || 91.6;
          const gross = Number(m.defaultWt) || 0;
          const bb = Number(m.blackB) || 0;
          const st = Number(m.stoneWt) || 0;
          const netWt = Number(Math.max(0, gross - bb - st).toFixed(3));
          const rate = m.purRate > 0 ? Number(m.purRate) : resolveMetalRate(goldRate, liveGold24kRate, liveSilverRate, pur, `${m.category} ${m.name}`);
          seenNames.add(String(m.name).toLowerCase());
          return {
            id: `master-${m.code || idx}`,
            label: m.name,
            sublabel: `${m.type || m.group} (${isNon ? 'Non' : `${pur}%`}) • ${m.code}`,
            badge: 'Item Master',
            meta: `${netWt}g`,
            searchText: `${m.name} ${m.code || ''} ${m.category || ''} ${m.group || ''} ${pur}`,
            data: {
              kind: 'preset',
              name: m.name,
              category: m.category || 'Gold',
              purity: pur,
              grossWt: gross,
              blackBeats: bb,
              stoneWt: st,
              netWt,
              ratePerGm: rate,
              makingPerGm: Number(m.mkgGm) || 420,
              wastagePct: Number(m.salesWastagePct) || 1.0,
              huid: m.huid || '',
            },
          };
        })
    : [];

  const presetOpts: AutocompleteOption<UnifiedItemPayload>[] = includePresets
    ? GLOBAL_CATALOG_PRESETS.filter((p) => !onlyAvail || !seenNames.has(p.name.toLowerCase())).map((p, idx) => {
        const netWt = Number(Math.max(0, p.grossWt - p.blackBeats - p.stoneWt).toFixed(3));
        const rate = resolveMetalRate(goldRate, liveGold24kRate, liveSilverRate, p.purity, `${p.category} ${p.name}`);
        return {
          id: `preset-${idx}`,
          label: p.name,
          sublabel: `${p.category} ${p.purity}% • Est ${p.grossWt}g (${netWt}g net)`,
          badge: 'Catalog',
          meta: `${netWt}g`,
          searchText: `${p.name} ${p.category} ${p.purity} ${p.huid}`,
          data: {
            kind: 'preset',
            preset: p,
            name: p.name,
            category: p.category,
            purity: p.purity,
            grossWt: p.grossWt,
            blackBeats: p.blackBeats,
            stoneWt: p.stoneWt,
            netWt,
            ratePerGm: rate,
            makingPerGm: p.makingPerGm,
            wastagePct: p.wastagePct,
            huid: p.huid,
          },
        };
      })
    : [];

  return [...stkOpts, ...masterOpts, ...presetOpts];
}
