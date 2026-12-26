import { BarcodeGridRow, GridColumnConfig, StockItem } from '../types/erp';
import { calculateStandardNetWeight, roundTo } from './calculations';

export interface BarcodeSystemFieldDef {
  key: keyof BarcodeGridRow | string;
  systemField: string;
  aliases?: string[];
  dbField: string;
  defaultLabel: string;
  width: number;
  defaultVisible: boolean;
  align: 'left' | 'right' | 'center';
  isNumeric?: boolean;
  group: 'Core' | 'Weight' | 'Stone & Diamond' | 'Making & Pricing' | 'Purchase Info' | 'Metadata';
}

/**
 * Canonical single-source registry for all Barcode Grid columns & Additional Column Configuration.
 * Every system field maps cleanly to a unique database field (`dbField`) preventing duplicates
 * even when custom display names are configured per organization.
 */
export const BARCODE_SYSTEM_FIELDS: BarcodeSystemFieldDef[] = [
  { key: 'tag', systemField: 'Tag', dbField: 'tag_no', defaultLabel: 'Tag / Barcode', width: 112, defaultVisible: true, align: 'left', group: 'Core' },
  { key: 'photo', systemField: 'AddImage', aliases: ['Image'], dbField: 'image_url', defaultLabel: 'Upload / Image', width: 115, defaultVisible: true, align: 'center', group: 'Core' },
  { key: 'item_name', systemField: 'ItemName', dbField: 'item_name', defaultLabel: 'Item Name', width: 145, defaultVisible: false, align: 'left', group: 'Core' },
  { key: 'gross_wt', systemField: 'GrossWt', dbField: 'gross_wt', defaultLabel: 'GrossWt', width: 76, defaultVisible: true, align: 'right', isNumeric: true, group: 'Weight' },
  { key: 'black_b', systemField: 'BlackB', dbField: 'black_b', defaultLabel: 'Black.B', width: 66, defaultVisible: true, align: 'right', isNumeric: true, group: 'Weight' },
  { key: 'qty', systemField: 'Qty', dbField: 'qty', defaultLabel: 'Qty', width: 52, defaultVisible: true, align: 'right', isNumeric: true, group: 'Core' },
  { key: 'net_wt', systemField: 'NetWt', dbField: 'net_wt', defaultLabel: 'NetWt', width: 76, defaultVisible: true, align: 'right', isNumeric: true, group: 'Weight' },
  { key: 'purity', systemField: 'Purity', dbField: 'purity', defaultLabel: 'Purity', width: 62, defaultVisible: true, align: 'right', isNumeric: true, group: 'Weight' },
  { key: 'stone_wt', systemField: 'StoneWt', dbField: 'stone_wt', defaultLabel: 'StoneWt', width: 68, defaultVisible: true, align: 'right', isNumeric: true, group: 'Stone & Diamond' },
  { key: 'mkg_gm', systemField: 'Makingpergram', dbField: 'making_per_gm', defaultLabel: 'Mkg/Gm', width: 72, defaultVisible: true, align: 'right', isNumeric: true, group: 'Making & Pricing' },
  { key: 'making_pct', systemField: 'MakingPercent', dbField: 'making_pct', defaultLabel: 'MakingPercent', width: 88, defaultVisible: true, align: 'right', isNumeric: true, group: 'Making & Pricing' },
  { key: 'size', systemField: 'Size', dbField: 'size', defaultLabel: 'Size', width: 56, defaultVisible: true, align: 'center', group: 'Metadata' },
  { key: 'hallmark_charges', systemField: 'HallMCharges', dbField: 'hallmark_charges', defaultLabel: 'HallM.Charges', width: 88, defaultVisible: true, align: 'right', isNumeric: true, group: 'Making & Pricing' },
  { key: 'huid', systemField: 'HUID', dbField: 'huid', defaultLabel: 'HUID', width: 82, defaultVisible: true, align: 'center', group: 'Core' },
  { key: 'manual_tag', systemField: 'ManualTag', dbField: 'manual_tag', defaultLabel: 'Manual Tag', width: 86, defaultVisible: true, align: 'left', group: 'Core' },

  // Additional System Fields
  { key: 'item_group', systemField: 'ItemGroup', dbField: 'item_group', defaultLabel: 'Item Group', width: 92, defaultVisible: false, align: 'left', group: 'Metadata' },
  { key: 'category', systemField: 'ItemCategory', dbField: 'category', defaultLabel: 'Category', width: 88, defaultVisible: false, align: 'left', group: 'Metadata' },
  { key: 'location', systemField: 'Location', dbField: 'location', defaultLabel: 'Location', width: 92, defaultVisible: false, align: 'left', group: 'Metadata' },
  { key: 'shelf_tray', systemField: 'Shelf', dbField: 'shelf_tray', defaultLabel: 'Shelf', width: 86, defaultVisible: false, align: 'left', group: 'Metadata' },
  { key: 'bag_wt', systemField: 'BagWt', dbField: 'bag_wt', defaultLabel: 'BagWt', width: 70, defaultVisible: false, align: 'right', isNumeric: true, group: 'Weight' },
  { key: 'total_bag_wt', systemField: 'TotalBagWt', dbField: 'total_bag_wt', defaultLabel: 'TotalBagWt', width: 82, defaultVisible: false, align: 'right', isNumeric: true, group: 'Weight' },
  { key: 'stone_rate', systemField: 'StoneRate', dbField: 'stone_rate', defaultLabel: 'StoneRate', width: 80, defaultVisible: false, align: 'right', isNumeric: true, group: 'Stone & Diamond' },
  { key: 'stone_amt', systemField: 'StoneAmt', dbField: 'stone_amt', defaultLabel: 'StoneAmt', width: 82, defaultVisible: false, align: 'right', isNumeric: true, group: 'Stone & Diamond' },
  { key: 'diamond_wt', systemField: 'DiamondWt', dbField: 'diamond_wt', defaultLabel: 'DiamondWt', width: 84, defaultVisible: false, align: 'right', isNumeric: true, group: 'Stone & Diamond' },
  { key: 'diamond_rate', systemField: 'DiamondRate', dbField: 'diamond_rate', defaultLabel: 'DiamondRate', width: 86, defaultVisible: false, align: 'right', isNumeric: true, group: 'Stone & Diamond' },
  { key: 'diamond_amt', systemField: 'DiamondAmt', dbField: 'diamond_amt', defaultLabel: 'DiamondAmt', width: 88, defaultVisible: false, align: 'right', isNumeric: true, group: 'Stone & Diamond' },
  { key: 'wastage_pct', systemField: 'WastagtePer', dbField: 'wastage_pct', defaultLabel: 'Wastage %', width: 76, defaultVisible: false, align: 'right', isNumeric: true, group: 'Making & Pricing' },
  { key: 'wastage_per_gm', systemField: 'Wasterpergram', dbField: 'wastage_per_gm', defaultLabel: 'Wastage/Gm', width: 84, defaultVisible: false, align: 'right', isNumeric: true, group: 'Making & Pricing' },
  { key: 'final_wt', systemField: 'FinalWt', dbField: 'final_wt', defaultLabel: 'FinalWt', width: 78, defaultVisible: false, align: 'right', isNumeric: true, group: 'Weight' },
  { key: 'making_fixed', systemField: 'MakingFixed', dbField: 'making_fixed', defaultLabel: 'MakingFixed', width: 84, defaultVisible: false, align: 'right', isNumeric: true, group: 'Making & Pricing' },
  { key: 'fix_rate', systemField: 'FixRate', dbField: 'fix_rate', defaultLabel: 'FixRate', width: 76, defaultVisible: false, align: 'right', isNumeric: true, group: 'Making & Pricing' },
  { key: 'making_in_kg', systemField: 'MakingInKg', dbField: 'making_in_kg', defaultLabel: 'MakingInKg', width: 84, defaultVisible: false, align: 'right', isNumeric: true, group: 'Making & Pricing' },
  { key: 'reorder_val', systemField: 'Reorder', dbField: 'reorder_val', defaultLabel: 'Reorder', width: 70, defaultVisible: false, align: 'right', isNumeric: true, group: 'Metadata' },
  { key: 'vat_pct', systemField: 'Vat', dbField: 'vat_pct', defaultLabel: 'GST / Vat %', width: 72, defaultVisible: false, align: 'right', isNumeric: true, group: 'Making & Pricing' },
  { key: 'salesman', systemField: 'SalesMan', dbField: 'salesman', defaultLabel: 'SalesMan', width: 90, defaultVisible: false, align: 'left', group: 'Metadata' },
  { key: 'making_on_qty', systemField: 'MakingOnQty', dbField: 'making_on_qty', defaultLabel: 'MakingOnQty', width: 84, defaultVisible: false, align: 'right', isNumeric: true, group: 'Making & Pricing' },
  { key: 'new_item_code', systemField: 'newitemcode', dbField: 'new_item_code', defaultLabel: 'New Item Code', width: 95, defaultVisible: false, align: 'left', group: 'Metadata' },
  { key: 'hsn_code', systemField: 'thsn', dbField: 'hsn_code', defaultLabel: 'HSN (thsn)', width: 78, defaultVisible: false, align: 'center', group: 'Metadata' },
  { key: 'add_wt', systemField: 'addwt', dbField: 'add_wt', defaultLabel: 'Add Wt', width: 70, defaultVisible: false, align: 'right', isNumeric: true, group: 'Weight' },
  { key: 'less_wt', systemField: 'leswt', dbField: 'less_wt', defaultLabel: 'Less Wt', width: 70, defaultVisible: false, align: 'right', isNumeric: true, group: 'Weight' },
  { key: 'description', systemField: 'txt_descript', dbField: 'description', defaultLabel: 'Description', width: 120, defaultVisible: false, align: 'left', group: 'Metadata' },
  { key: 'purchase_rate', systemField: 'PurchaseRate', dbField: 'purchase_rate', defaultLabel: 'Purchase Rate', width: 90, defaultVisible: false, align: 'right', isNumeric: true, group: 'Purchase Info' },
  { key: 'description2', systemField: 'Description2', dbField: 'description2', defaultLabel: 'Description 2', width: 115, defaultVisible: false, align: 'left', group: 'Metadata' },
  { key: 'code1', systemField: 'code1', dbField: 'code1', defaultLabel: 'Code 1', width: 78, defaultVisible: false, align: 'left', group: 'Metadata' },
  { key: 'supplier_name', systemField: 'SupplierName', dbField: 'supplier_name', defaultLabel: 'Supplier', width: 115, defaultVisible: false, align: 'left', group: 'Purchase Info' },
  { key: 'entry_date', systemField: 'EntryDate', dbField: 'inward_date', defaultLabel: 'Entry Date', width: 92, defaultVisible: false, align: 'center', group: 'Purchase Info' },
  { key: 'pur_wastage_pct', systemField: 'PurWastagePer', dbField: 'pur_wastage_pct', defaultLabel: 'Pur Wastage %', width: 88, defaultVisible: false, align: 'right', isNumeric: true, group: 'Purchase Info' },
  { key: 'pur_wastage_per_gm', systemField: 'PurWastagepergram', dbField: 'pur_wastage_per_gm', defaultLabel: 'Pur Wastage/Gm', width: 94, defaultVisible: false, align: 'right', isNumeric: true, group: 'Purchase Info' },
  { key: 'pur_making_per_gm', systemField: 'PurMakingPerGram', dbField: 'pur_making_per_gm', defaultLabel: 'Pur Mkg/Gm', width: 88, defaultVisible: false, align: 'right', isNumeric: true, group: 'Purchase Info' },
  { key: 'pur_making_pct', systemField: 'PurMakingPercent', dbField: 'pur_making_pct', defaultLabel: 'Pur Making %', width: 88, defaultVisible: false, align: 'right', isNumeric: true, group: 'Purchase Info' },
  { key: 'pur_making_qty', systemField: 'PurMakingQty', dbField: 'pur_making_qty', defaultLabel: 'Pur Making Qty', width: 90, defaultVisible: false, align: 'right', isNumeric: true, group: 'Purchase Info' },
  { key: 'shape', systemField: 'Shape', dbField: 'shape', defaultLabel: 'Shape', width: 76, defaultVisible: false, align: 'left', group: 'Stone & Diamond' },
  { key: 'colour', systemField: 'Colour', dbField: 'colour', defaultLabel: 'Colour', width: 76, defaultVisible: false, align: 'left', group: 'Stone & Diamond' },
  { key: 'clarity', systemField: 'Clearity', dbField: 'clarity', defaultLabel: 'Clarity', width: 76, defaultVisible: false, align: 'left', group: 'Stone & Diamond' },
  { key: 'barcode_weight', systemField: 'BarcodeWeight', dbField: 'barcode_weight', defaultLabel: 'Barcode Wt', width: 84, defaultVisible: false, align: 'right', isNumeric: true, group: 'Weight' },
  { key: 'grs_wt1', systemField: 'GrsWt1', dbField: 'grs_wt1', defaultLabel: 'GrsWt1', width: 74, defaultVisible: false, align: 'right', isNumeric: true, group: 'Weight' },
];

export const DEFAULT_BARCODE_GRID_COLUMNS: GridColumnConfig[] = BARCODE_SYSTEM_FIELDS.map((f) => ({
  key: String(f.key),
  label: f.defaultLabel,
  systemField: f.systemField,
  dbField: f.dbField,
  width: f.width,
  visible: f.defaultVisible,
  align: f.align,
  isNumeric: f.isNumeric,
}));

/**
 * Merges saved tenant columns with canonical defaults while deduplicating strictly
 * by underlying `dbField` AND `key` (never allowing duplicate field mappings).
 */
export function mergeAndDeduplicateColumns(
  savedCols?: Partial<GridColumnConfig>[] | null
): GridColumnConfig[] {
  const byKey = new Map(BARCODE_SYSTEM_FIELDS.map((f) => [String(f.key), f]));
  const seenDbFields = new Set<string>();
  const seenKeys = new Set<string>();
  const result: GridColumnConfig[] = [];

  if (Array.isArray(savedCols)) {
    for (const raw of savedCols) {
      const k = String(raw?.key || '');
      const canonical = byKey.get(k);
      if (!canonical) continue;
      if (seenKeys.has(k) || seenDbFields.has(canonical.dbField)) continue;
      seenKeys.add(k);
      seenDbFields.add(canonical.dbField);
      result.push({
        key: k,
        label: raw?.label?.trim() || canonical.defaultLabel,
        systemField: canonical.systemField,
        dbField: canonical.dbField,
        width: raw?.width || canonical.width,
        visible: typeof raw?.visible === 'boolean' ? raw.visible : canonical.defaultVisible,
        align: canonical.align,
        isNumeric: canonical.isNumeric,
      });
    }
  }

  for (const def of DEFAULT_BARCODE_GRID_COLUMNS) {
    if (!seenKeys.has(def.key) && (!def.dbField || !seenDbFields.has(def.dbField))) {
      seenKeys.add(def.key);
      if (def.dbField) seenDbFields.add(def.dbField);
      result.push({ ...def });
    }
  }

  return result;
}

/**
 * Standardized live row computation for barcode / stock-transfer cells.
 * Prevents double deduction of weights and calculates StoneAmt, DiamondAmt, TotalBagWt & FinalWt.
 */
export function recomputeBarcodeRowDerivedFields(
  row: BarcodeGridRow,
  changedField?: string
): BarcodeGridRow {
  const next: any = { ...row };
  const qty = Math.max(1, parseFloat(String(next.qty ?? 1)) || 1);
  const grossWt = parseFloat(String(next.gross_wt ?? 0)) || 0;
  const blackB = parseFloat(String(next.black_b ?? 0)) || 0;
  const stoneWt = parseFloat(String(next.stone_wt ?? 0)) || 0;
  const diamondCt = parseFloat(String(next.diamond_wt ?? 0)) || 0;
  const bagWt = parseFloat(String(next.bag_wt ?? 0)) || 0;
  const lessWt = parseFloat(String(next.less_wt ?? 0)) || 0;
  const addWt = parseFloat(String(next.add_wt ?? 0)) || 0;

  if (
    !changedField ||
    ['gross_wt', 'black_b', 'stone_wt', 'diamond_wt', 'less_wt', 'add_wt', 'bag_wt'].includes(
      changedField
    )
  ) {
    next.net_wt = calculateStandardNetWeight({
      grossWt: roundTo(grossWt + addWt, 3),
      blackBeats: blackB,
      stoneWt,
      diamondCt,
      lessWt,
    });
  }

  const netWt = parseFloat(String(next.net_wt ?? 0)) || 0;
  const wastagePct = parseFloat(String(next.wastage_pct ?? 0)) || 0;
  const wastagePerGm = parseFloat(String(next.wastage_per_gm ?? 0)) || 0;

  next.total_bag_wt = roundTo(bagWt * qty, 3);
  next.stone_amt = roundTo(stoneWt * (parseFloat(String(next.stone_rate ?? 0)) || 0), 2);
  next.diamond_amt = roundTo(diamondCt * (parseFloat(String(next.diamond_rate ?? 0)) || 0), 2);
  next.final_wt = roundTo(netWt + (netWt * wastagePct) / 100 + wastagePerGm * qty, 3);

  if (changedField === 'mkg_gm') {
    const mkgGm = parseFloat(String(next.mkg_gm ?? 0)) || 0;
    next.making_in_kg = roundTo(mkgGm * 1000, 2);
  }
  if (!next.barcode_weight && changedField === 'net_wt') {
    next.barcode_weight = netWt;
  }

  return next;
}

/**
 * Converts a BarcodeGridRow (including any enabled Additional Columns) cleanly into a persistent StockItem.
 */
export function buildStockItemFromBarcodeRow(
  r: BarcodeGridRow,
  opts: {
    selectedItem?: string;
    goldRate?: number;
    defaultRatePerGm?: number;
    isPrinted?: boolean;
    printCount?: number;
    printedAt?: string;
  }
): StockItem {
  const gWt = parseFloat(String(r.gross_wt)) || 0;
  const nWt = parseFloat(String(r.net_wt)) || gWt;
  const pur = parseFloat(String(r.purity)) || 91.6;
  const fWt = roundTo((nWt * pur) / 100, 3);
  const q = Math.max(1, parseInt(String(r.qty), 10) || 1);
  const baseName = r.item_name || opts.selectedItem || 'Ornament';
  const rate =
    parseFloat(String(r.fix_rate || 0)) ||
    opts.defaultRatePerGm ||
    opts.goldRate ||
    7250;

  return {
    id: `stk-bc-${r.id}`,
    item_name: baseName.includes(r.tag) || !r.tag ? baseName : `${baseName} (${r.tag})`,
    qty: q,
    gross_wt: gWt,
    net_wt: nWt,
    fine_wt: fWt,
    purity: pur,
    category: (r.category as string) || 'Gold',
    item_group: r.item_group || (r.category as string) || 'Gold',
    tag_no: r.tag,
    huid: r.huid,
    manual_tag: r.manual_tag,
    location: r.location,
    shelf_tray: r.shelf_tray,
    size: r.size,
    hsn_code: r.hsn_code || '71131910',
    black_b: parseFloat(String(r.black_b)) || 0,
    stone_wt: parseFloat(String(r.stone_wt)) || 0,
    stone_rate: parseFloat(String(r.stone_rate)) || 0,
    stone_amt: parseFloat(String(r.stone_amt)) || 0,
    diamond_wt: parseFloat(String(r.diamond_wt)) || 0,
    diamond_rate: parseFloat(String(r.diamond_rate)) || 0,
    diamond_amt: parseFloat(String(r.diamond_amt)) || 0,
    making_per_gm: parseFloat(String(r.mkg_gm)) || 0,
    making_pct: parseFloat(String(r.making_pct)) || 0,
    making_fixed: parseFloat(String(r.making_fixed)) || 0,
    hallmark_charges: parseFloat(String(r.hallmark_charges)) || 0,
    wastage_pct: parseFloat(String(r.wastage_pct)) || 0,
    final_wt: parseFloat(String(r.final_wt)) || nWt,
    salesman: r.salesman,
    description: r.description,
    is_urd: false,
    is_loose: false,
    is_printed: Boolean(opts.isPrinted || r.is_printed),
    printed_at: opts.printedAt || r.printed_at,
    print_count: opts.printCount ?? r.print_count ?? (opts.isPrinted || r.is_printed ? 1 : 0),
    rate_per_gm: rate,
    total_value: Math.round(nWt * rate + (parseFloat(String(r.stone_amt)) || 0) + (parseFloat(String(r.diamond_amt)) || 0)),
    image_url: r.image_url,
    source_invoice_no: r.source_invoice_no,
    supplier_name: r.supplier_name,
    inward_date: r.entry_date || new Date().toISOString().slice(0, 10),
    extra_fields: {
      bag_wt: r.bag_wt,
      total_bag_wt: r.total_bag_wt,
      wastage_per_gm: r.wastage_per_gm,
      fix_rate: r.fix_rate,
      making_in_kg: r.making_in_kg,
      reorder_val: r.reorder_val,
      vat_pct: r.vat_pct,
      making_on_qty: r.making_on_qty,
      new_item_code: r.new_item_code,
      add_wt: r.add_wt,
      less_wt: r.less_wt,
      purchase_rate: r.purchase_rate,
      description2: r.description2,
      code1: r.code1,
      pur_wastage_pct: r.pur_wastage_pct,
      pur_wastage_per_gm: r.pur_wastage_per_gm,
      pur_making_per_gm: r.pur_making_per_gm,
      pur_making_pct: r.pur_making_pct,
      pur_making_qty: r.pur_making_qty,
      shape: r.shape,
      colour: r.colour,
      clarity: r.clarity,
      barcode_weight: r.barcode_weight,
      grs_wt1: r.grs_wt1,
    },
  };
}
