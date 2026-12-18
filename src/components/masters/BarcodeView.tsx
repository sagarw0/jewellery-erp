import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Barcode,
  Printer,
  Plus,
  Trash2,
  Scale,
  X,
  Settings2,
  Calendar,
  CheckCircle2,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  Sliders,
  ChevronDown,
  Tag as TagIcon,
  RefreshCw,
  Search,
  Check,
  GripVertical,
  ExternalLink,
  Layers,
  Sparkles,
  ArrowRight,
  Camera,
  Upload,
  Eye,
  PackageCheck,
} from 'lucide-react';
import { PurchaseRecord, StockItem } from '../../types/erp';
import { useTheme } from '../../context/ThemeContext';
import {
  BulkBarcodePrintSheetModal,
  ThermalTagPreviewPanel,
  ThermalTagRecord,
} from '../common/ThermalTagCard';
import {
  BarcodeImageCaptureModal,
  BarcodeImageModalMode,
} from '../common/BarcodeImageCaptureModal';
import { AutocompleteOption, SmartAutocompleteInput } from '../common/SmartAutocompleteInput';
import {
  collectInwardStockLots,
  generateUniqueBarcodes,
  InwardStockLot,
} from '../../utils/barcodeGenerator';

export interface BarcodeViewProps {
  stockItems: StockItem[];
  purchases?: PurchaseRecord[];
  onClose: () => void;
  goldRate?: number;
  onSaveStockItem?: (item: StockItem) => void;
  onSaveBarcodeBatch?: (
    items: StockItem[],
    replacedLooseIds?: string[],
    looseDeductions?: {
      stockId: string;
      qtyDeducted: number;
      grossDeducted: number;
      netDeducted: number;
    }[]
  ) => void;
  onUpdateStockItemImage?: (stockIdOrTagNo: string, imageUrl: string | undefined) => void;
  onNavigateToSingleBarcode?: () => void;
  companyName?: string;
  huidLicense?: string;
}

export interface GridColumnConfig {
  key: string;
  label: string;
  width: number;
  visible: boolean;
  align: 'left' | 'right' | 'center';
  isNumeric?: boolean;
}

const DEFAULT_COLUMNS: GridColumnConfig[] = [
  { key: 'tag', label: 'Tag / Barcode', width: 105, visible: true, align: 'left' },
  { key: 'photo', label: 'Image / Upload', width: 115, visible: true, align: 'center' },
  { key: 'gross_wt', label: 'GrossWt', width: 75, visible: true, align: 'right', isNumeric: true },
  { key: 'black_b', label: 'Black.B', width: 65, visible: true, align: 'right', isNumeric: true },
  { key: 'qty', label: 'Qty', width: 45, visible: true, align: 'right', isNumeric: true },
  { key: 'net_wt', label: 'NetWt', width: 75, visible: true, align: 'right', isNumeric: true },
  { key: 'purity', label: 'Purity', width: 60, visible: true, align: 'right', isNumeric: true },
  { key: 'stone_wt', label: 'StoneWt', width: 65, visible: true, align: 'right', isNumeric: true },
  { key: 'mkg_gm', label: 'Mkg/Gm', width: 70, visible: true, align: 'right', isNumeric: true },
  { key: 'making_pct', label: 'MakingPercent', width: 85, visible: true, align: 'right', isNumeric: true },
  { key: 'size', label: 'Size', width: 55, visible: true, align: 'center' },
  { key: 'hallmark_charges', label: 'HallM.Charges', width: 85, visible: true, align: 'right', isNumeric: true },
  { key: 'huid', label: 'HUID', width: 75, visible: true, align: 'center' },
  { key: 'manual_tag', label: 'Manual Tag', width: 80, visible: true, align: 'left' },
  // Extra columns that can be toggled on:
  { key: 'item_name', label: 'Item Name', width: 150, visible: false, align: 'left' },
  { key: 'diamond_wt', label: 'Diamond(cts)', width: 85, visible: false, align: 'right', isNumeric: true },
  { key: 'location', label: 'Location', width: 90, visible: false, align: 'left' },
  { key: 'shelf_tray', label: 'Shelf Tray', width: 85, visible: false, align: 'left' },
  { key: 'description', label: 'Description', width: 120, visible: false, align: 'left' },
  { key: 'hsn_code', label: 'HSN Code', width: 75, visible: false, align: 'center' },
  { key: 'salesman', label: 'Salesman', width: 90, visible: false, align: 'left' },
  { key: 'category', label: 'Category', width: 90, visible: false, align: 'left' },
  { key: 'wastage_pct', label: 'Wastage %', width: 75, visible: false, align: 'right', isNumeric: true },
  { key: 'stone_rate', label: 'Stone Rate', width: 80, visible: false, align: 'right', isNumeric: true },
  { key: 'diamond_rate', label: 'Diamond Rate', width: 85, visible: false, align: 'right', isNumeric: true },
];

export interface BarcodeGridRow {
  id: string;
  tag: string;
  item_name?: string;
  qty: string | number;
  gross_wt: string | number;
  net_wt: string | number;
  purity: string | number;
  black_b: string | number;
  stone_wt: string | number;
  diamond_wt: string | number;
  mkg_gm: string | number;
  making_pct: string | number;
  size: string;
  hallmark_charges: string | number;
  huid: string;
  manual_tag: string;
  image_url?: string;
  source_stock_id?: string;
  source_invoice_no?: string;
  supplier_name?: string;
  location?: string;
  shelf_tray?: string;
  description?: string;
  hsn_code?: string;
  salesman?: string;
  category?: string;
  wastage_pct?: string | number;
  stone_rate?: string | number;
  diamond_rate?: string | number;
}

// Preset Catalog Lookup items
const CATALOG_ITEMS = [
  'A-ring Jod',
  'Jents Angathi',
  'Ledies Angathi',
  'Bebi Angathi',
  'Chain Tops',
  'Ledies Pendant',
  'Chandrakor',
  'Akkasaheb Doral',
  'Dorale Vati',
  'Disine Vati Jod',
  'Shimpla Vati Jod',
  'Badam Peti',
  'Gents Bali',
  'Fancy Ring Jod',
  'Kudak Jod',
  'Springbali Jod',
];

const ITEM_BATCH_PRESETS: Record<
  string,
  { prefix: string; purity: number; gross: number; blackB: number; stone: number; mkgGm: number; size: string; huidBase: string }
> = {
  'A-ring Jod': { prefix: 'A-R', purity: 91.6, gross: 6.5, blackB: 0, stone: 0.25, mkgGm: 420, size: '18', huidBase: 'AR10' },
  'Jents Angathi': { prefix: 'J-A', purity: 91.6, gross: 8.2, blackB: 0, stone: 0, mkgGm: 410, size: '22', huidBase: 'JA20' },
  'Ledies Angathi': { prefix: 'L-A', purity: 91.6, gross: 4.8, blackB: 0, stone: 0.35, mkgGm: 460, size: '14', huidBase: 'LA30' },
  'Bebi Angathi': { prefix: 'B-A', purity: 91.6, gross: 2.5, blackB: 0, stone: 0, mkgGm: 390, size: '10', huidBase: 'BA40' },
  'Chain Tops': { prefix: 'C-T', purity: 91.6, gross: 5.4, blackB: 0, stone: 0.2, mkgGm: 490, size: 'Std', huidBase: 'CT50' },
  'Ledies Pendant': { prefix: 'L-P', purity: 91.6, gross: 7.0, blackB: 0, stone: 0.4, mkgGm: 470, size: 'Std', huidBase: 'LP60' },
  Chandrakor: { prefix: 'C-K', purity: 91.6, gross: 14.5, blackB: 0.3, stone: 0.4, mkgGm: 500, size: '18"', huidBase: 'CK70' },
  'Akkasaheb Doral': { prefix: 'A-D', purity: 91.6, gross: 18.2, blackB: 0.5, stone: 0.3, mkgGm: 490, size: '20"', huidBase: 'AD80' },
  'Dorale Vati': { prefix: 'D-V', purity: 91.6, gross: 9.8, blackB: 0.2, stone: 0, mkgGm: 450, size: 'Std', huidBase: 'DV90' },
  'Disine Vati Jod': { prefix: 'D-J', purity: 91.6, gross: 11.2, blackB: 0.25, stone: 0.15, mkgGm: 470, size: 'Std', huidBase: 'DJ10' },
  'Shimpla Vati Jod': { prefix: 'S-V', purity: 91.6, gross: 10.5, blackB: 0.2, stone: 0, mkgGm: 460, size: 'Std', huidBase: 'SV11' },
  'Badam Peti': { prefix: 'B-P', purity: 91.6, gross: 24.65, blackB: 0.2, stone: 0.6, mkgGm: 480, size: '16"', huidBase: 'BP13' },
  'Gents Bali': { prefix: 'G-B', purity: 91.6, gross: 3.8, blackB: 0, stone: 0, mkgGm: 400, size: '14mm', huidBase: 'GB14' },
  'Fancy Ring Jod': { prefix: 'F-R', purity: 91.6, gross: 7.6, blackB: 0, stone: 0.45, mkgGm: 510, size: '17', huidBase: 'FR15' },
  'Kudak Jod': { prefix: 'K-J', purity: 91.6, gross: 4.2, blackB: 0, stone: 0.2, mkgGm: 440, size: 'Std', huidBase: 'KJ16' },
  'Springbali Jod': { prefix: 'S-B', purity: 91.6, gross: 5.8, blackB: 0, stone: 0, mkgGm: 450, size: '20mm', huidBase: 'SB17' },
};

const buildBatchRowsForItem = (itemName: string): BarcodeGridRow[] => {
  const clean = itemName.trim();
  const preset = ITEM_BATCH_PRESETS[clean] || {
    prefix: clean.slice(0, 2).toUpperCase().replace(/[^A-Z]/g, 'T') + '-T',
    purity: 91.6,
    gross: 8.5,
    blackB: 0,
    stone: 0.2,
    mkgGm: 450,
    size: 'Std',
    huidBase: 'HM91',
  };
  const net1 = parseFloat(Math.max(0, preset.gross - preset.blackB - preset.stone).toFixed(3));
  const gross2 = parseFloat((preset.gross + 1.15).toFixed(3));
  const net2 = parseFloat(Math.max(0, gross2 - preset.blackB - preset.stone).toFixed(3));
  return [
    {
      id: `row-${Date.now()}-1`,
      tag: `${preset.prefix}01042`,
      qty: 1,
      gross_wt: preset.gross,
      net_wt: net1,
      purity: preset.purity,
      black_b: preset.blackB,
      stone_wt: preset.stone,
      diamond_wt: 0,
      mkg_gm: preset.mkgGm,
      making_pct: 0,
      size: preset.size,
      hallmark_charges: 45,
      huid: `${preset.huidBase}42`,
      manual_tag: 'M-01',
    },
    {
      id: `row-${Date.now()}-2`,
      tag: `${preset.prefix}01043`,
      qty: 1,
      gross_wt: gross2,
      net_wt: net2,
      purity: preset.purity,
      black_b: preset.blackB,
      stone_wt: preset.stone,
      diamond_wt: 0,
      mkg_gm: preset.mkgGm,
      making_pct: 0,
      size: preset.size,
      hallmark_charges: 45,
      huid: `${preset.huidBase}43`,
      manual_tag: 'M-02',
    },
  ];
};

export const BarcodeView: React.FC<BarcodeViewProps> = ({
  stockItems,
  purchases = [],
  onClose,
  goldRate = 11120,
  onSaveStockItem,
  onSaveBarcodeBatch,
  onUpdateStockItemImage,
  onNavigateToSingleBarcode,
  companyName,
  huidLicense,
}) => {
  const { isDark } = useTheme();

  // Active top tab
  const [activeTab, setActiveTab] = useState<'multiple_opening_stock' | 'transfer_loose' | 'barcode_printing'>('multiple_opening_stock');

  // Filter Bar state (starts unselected until user chooses an item or inward lot)
  const [selectedItem, setSelectedItem] = useState('');
  const [fromDate, setFromDate] = useState('2026-11-25');
  const [toDate, setToDate] = useState('2026-11-25');
  const [useWeightMachine, setUseWeightMachine] = useState(false);
  const [downloadURD, setDownloadURD] = useState(false);
  const [showInwardPanel, setShowInwardPanel] = useState(true);

  // Column Configuration State (loaded from localStorage or default, ensuring Photo column exists)
  const [columns, setColumns] = useState<GridColumnConfig[]>(() => {
    try {
      const saved = localStorage.getItem('SWARNA_BARCODE_COLUMNS');
      if (saved) {
        const parsed: GridColumnConfig[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const hasPhoto = parsed.some((c) => c.key === 'photo');
          if (!hasPhoto) {
            const next = [...parsed];
            next.splice(1, 0, DEFAULT_COLUMNS[1]);
            return next;
          }
          return parsed;
        }
      }
    } catch {}
    return DEFAULT_COLUMNS;
  });

  // Drag and drop states for table header columns
  const [draggedHeaderKey, setDraggedHeaderKey] = useState<string | null>(null);
  const [dragOverHeaderKey, setDragOverHeaderKey] = useState<string | null>(null);

  // Drag and drop states for modal column list
  const [draggedModalIdx, setDraggedModalIdx] = useState<number | null>(null);
  const [dragOverModalIdx, setDragOverModalIdx] = useState<number | null>(null);

  const [showColumnModal, setShowColumnModal] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [selectedPrintRowIds, setSelectedPrintRowIds] = useState<string[]>([]);
  const [showBulkPrintModal, setShowBulkPrintModal] = useState(false);
  const [imageModalState, setImageModalState] = useState<{
    isOpen: boolean;
    rowIndex: number;
    mode: BarcodeImageModalMode;
  }>({ isOpen: false, rowIndex: 0, mode: 'choose' });

  // Active row & cell selection
  const [activeRowIndex, setActiveRowIndex] = useState(0);
  const [activeCellKey, setActiveCellKey] = useState<string>('tag');

  // Input elements refs for 4-way arrow keys & Tab/Enter navigation
  const cellRefs = useRef<{ [key: string]: HTMLInputElement | null }>({});

  // Grid Data (starts empty prior to user selecting an item or generating inward barcodes)
  const [gridRows, setGridRows] = useState<BarcodeGridRow[]>([]);

  // Active lot context when queueing rows individually
  const [selectedLotId, setSelectedLotId] = useState<string>('');

  // Inward stock collected directly from Purchase Invoices and loose stock (never fabricated presets)
  const inwardLots = useMemo(
    () => collectInwardStockLots(purchases, stockItems),
    [purchases, stockItems]
  );

  // Live queue consumption per inward lot (automatically reduces Qty & Weight as soon as added to queue)
  const inwardLotsWithRemaining = useMemo(() => {
    const cleanName = (s: string) => s.replace(/\s*\([A-Z0-9-]+\)\s*$/i, '').trim().toLowerCase();
    return inwardLots.map((lot) => {
      const queuedForLot = gridRows.filter((r: any) => {
        if (r.source_lot_id && r.source_lot_id === lot.lotId) return true;
        if (lot.stockId && r.source_stock_id && r.source_stock_id === lot.stockId) return true;
        if (!r.source_lot_id && !r.source_stock_id && r.source_invoice_no === lot.voucherNo) {
          return cleanName(r.item_name || '') === cleanName(lot.itemName);
        }
        return false;
      });
      const queuedQty = queuedForLot.reduce((s, r) => s + Math.max(1, parseInt(String(r.qty), 10) || 1), 0);
      const queuedGross = Number(
        queuedForLot.reduce((s, r) => s + (parseFloat(String(r.gross_wt)) || 0), 0).toFixed(3)
      );
      const queuedNet = Number(
        queuedForLot.reduce((s, r) => s + (parseFloat(String(r.net_wt)) || 0), 0).toFixed(3)
      );
      const remainingQty = Math.max(0, lot.qty - queuedQty);
      const remainingGrossWt = Number(Math.max(0, lot.grossWt - queuedGross).toFixed(3));
      const remainingNetWt = Number(Math.max(0, lot.netWt - queuedNet).toFixed(3));
      return {
        ...lot,
        queuedQty,
        queuedGross,
        queuedNet,
        remainingQty,
        remainingGrossWt,
        remainingNetWt,
      };
    });
  }, [inwardLots, gridRows]);

  const totalRemainingLooseNet = useMemo(
    () =>
      Number(
        inwardLotsWithRemaining
          .filter((l) => !l.isBarcoded && l.remainingNetWt > 0)
          .reduce((s, l) => s + l.remainingNetWt, 0)
          .toFixed(3)
      ),
    [inwardLotsWithRemaining]
  );

  // Group multi-item Purchase Invoices so multi-item stocks show total weight clearly
  const multiItemVoucherGroups = useMemo(() => {
    const map = new Map<string, typeof inwardLotsWithRemaining>();
    inwardLotsWithRemaining
      .filter((l) => !l.isBarcoded && l.remainingQty > 0)
      .forEach((l) => {
        const list = map.get(l.voucherNo) || [];
        list.push(l);
        map.set(l.voucherNo, list);
      });
    return Array.from(map.entries())
      .filter(([, list]) => list.length > 1)
      .map(([voucherNo, lots]) => ({
        voucherNo,
        supplierName: lots[0]?.supplierName || 'Supplier',
        lots,
        itemCount: lots.length,
        totalQty: lots.reduce((s, l) => s + l.remainingQty, 0),
        totalGrossWt: Number(lots.reduce((s, l) => s + l.remainingGrossWt, 0).toFixed(3)),
        totalNetWt: Number(lots.reduce((s, l) => s + l.remainingNetWt, 0).toFixed(3)),
      }));
  }, [inwardLotsWithRemaining]);

  const allExistingTags = useMemo(() => {
    const tags = new Set<string>();
    stockItems.forEach((s) => {
      if (s.tag_no) tags.add(s.tag_no.toUpperCase());
    });
    gridRows.forEach((r) => {
      if (r.tag) tags.add(r.tag.toUpperCase());
    });
    return tags;
  }, [stockItems, gridRows]);

  // Persist columns whenever modified
  useEffect(() => {
    localStorage.setItem('SWARNA_BARCODE_COLUMNS', JSON.stringify(columns));
  }, [columns]);

  // Sync print checkboxes when rows change
  useEffect(() => {
    setSelectedPrintRowIds(gridRows.map((r) => r.id));
  }, [gridRows.length]);

  // Keyboard shortcut listener for F6 (Attachment / Photo Studio)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F6') {
        e.preventDefault();
        if (gridRows.length > 0) {
          setImageModalState({
            isOpen: true,
            rowIndex: activeRowIndex,
            mode: gridRows[activeRowIndex]?.image_url ? 'preview' : 'choose',
          });
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gridRows, activeRowIndex]);

  // Safe Cell Value Change Handler (prevents string concatenation crashes and enables smooth typing)
  const handleCellChange = (rowIndex: number, field: string, rawVal: string) => {
 setGridRows((prev) => {
 const updated = [...prev];
 const prevRow = updated[rowIndex];
 if (!prevRow) return prev;

 const row: any = { ...prevRow, [field]: rawVal };

 // Automatically recalculate net weight if weight fields change
 if (['gross_wt', 'black_b', 'stone_wt', 'diamond_wt'].includes(field)) {
 const gross = parseFloat(String(field === 'gross_wt' ? rawVal : row.gross_wt)) || 0;
 const bb = parseFloat(String(field === 'black_b' ? rawVal : row.black_b)) || 0;
 const stone = parseFloat(String(field === 'stone_wt' ? rawVal : row.stone_wt)) || 0;
 const dia = parseFloat(String(field === 'diamond_wt' ? rawVal : row.diamond_wt)) || 0;
 const calcNet = gross - bb - stone - dia * 0.2;
 row.net_wt = calcNet > 0 ? parseFloat(calcNet.toFixed(3)) : 0;
 }

 updated[rowIndex] = row;
 return updated;
 });
  };

  // Focus a specific cell by row index and column key, selecting its text
  const focusCell = (rIdx: number, colKey: string) => {
 setActiveRowIndex(rIdx);
 setActiveCellKey(colKey);
 const refKey = `${rIdx}_${colKey}`;
 requestAnimationFrame(() => {
 const el = cellRefs.current[refKey];
 if (el) {
 el.focus();
 el.select();
 }
 });
  };

  // Get Weight from RS232 scale for active row
  const handleGetWeight = () => {
    if (gridRows.length === 0) {
      alert('Please select an Item first before reading weighing scale data.');
      return;
    }
    const simulated = parseFloat((Math.random() * 8 + 3).toFixed(3));
    handleCellChange(activeRowIndex, 'gross_wt', String(simulated));
    alert(`⚖️ Digital Scale: Synchronized Gross Weight ${simulated}g to row #${activeRowIndex + 1} (${gridRows[activeRowIndex]?.tag})`);
  };

  // Add a new row to grid with collision-free unique tag generation & automatic deduction from selected inward lot
  const handleAddRow = (focusFirstCell = true) => {
    setGridRows((prev) => {
      const existingPool = new Set<string>(allExistingTags);
      prev.forEach((r) => {
        if (r.tag) existingPool.add(r.tag.toUpperCase());
      });
      const activeLot =
        inwardLotsWithRemaining.find((l) => l.lotId === selectedLotId && l.remainingQty > 0) ||
        inwardLotsWithRemaining.find(
          (l) => selectedItem && l.itemName.toLowerCase() === selectedItem.toLowerCase() && l.remainingQty > 0
        );
      const itemTitle = activeLot?.itemName || selectedItem || 'Ornament';
      const catTitle = activeLot?.category || 'Gold';
      const [uniqueTag] = generateUniqueBarcodes(itemTitle, catTitle, 1, existingPool);
      const unitGross = activeLot && activeLot.remainingQty > 0
        ? Number((activeLot.remainingGrossWt / activeLot.remainingQty).toFixed(3))
        : 0;
      const unitNet = activeLot && activeLot.remainingQty > 0
        ? Number((activeLot.remainingNetWt / activeLot.remainingQty).toFixed(3))
        : 0;
      const newRow: BarcodeGridRow & { source_lot_id?: string } = {
        id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        tag: uniqueTag,
        item_name: itemTitle,
        qty: 1,
        gross_wt: unitGross,
        net_wt: unitNet,
        purity: activeLot?.purity || 91.6,
        black_b: activeLot ? Number((activeLot.blackBeats / Math.max(1, activeLot.qty)).toFixed(3)) : 0,
        stone_wt: activeLot ? Number((activeLot.stoneWt / Math.max(1, activeLot.qty)).toFixed(3)) : 0,
        diamond_wt: 0,
        mkg_gm: catTitle === 'Silver' ? 65 : 450,
        making_pct: 0,
        size: 'Std',
        hallmark_charges: 45,
        huid: activeLot?.huid || '',
        manual_tag: `M-${String(prev.length + 1).padStart(2, '0')}`,
        image_url: activeLot?.imageUrl,
        source_lot_id: activeLot?.lotId,
        source_stock_id: activeLot?.stockId,
        source_invoice_no: activeLot?.voucherNo,
        supplier_name: activeLot?.supplierName,
        category: catTitle,
      };
      const newRows = [...prev, newRow];
      if (focusFirstCell) {
        const nextIdx = newRows.length - 1;
        const visibleCols = columns.filter((c) => c.visible && c.key !== 'photo');
        const firstColKey = visibleCols[0]?.key || 'tag';
        setTimeout(() => {
          focusCell(nextIdx, firstColKey);
        }, 35);
      }
      return newRows;
    });
  };

  // Delete active or specified row
  const handleDeleteRow = (index?: number) => {
    const targetIdx = index !== undefined ? index : activeRowIndex;
    if (gridRows.length <= 1) {
      setGridRows([]);
      return;
    }
    setGridRows((prev) => prev.filter((_, idx) => idx !== targetIdx));
    if (activeRowIndex >= gridRows.length - 1) {
      setActiveRowIndex(Math.max(0, gridRows.length - 2));
    }
  };

  // Clear all grid rows and item filter
  const handleClear = () => {
    setSelectedItem('');
    setSelectedLotId('');
    setGridRows([]);
    setSelectedPrintRowIds([]);
    setActiveRowIndex(0);
  };

  // Generate unique per-piece rows from an inwarded lot (using remaining un-queued qty & weight)
  const buildUniqueRowsFromInwardLot = (
    lot: InwardStockLot & { remainingQty?: number; remainingGrossWt?: number; remainingNetWt?: number },
    existingPool: Set<string>,
    maxPiecesToQueue?: number
  ): (BarcodeGridRow & { source_lot_id?: string })[] => {
    const availQty = Math.max(0, lot.remainingQty ?? lot.qty ?? 1);
    const availGross = lot.remainingGrossWt ?? lot.grossWt ?? 0;
    const availNet = lot.remainingNetWt ?? lot.netWt ?? 0;
    if (availQty <= 0 && availNet <= 0) return [];
    const targetCount = maxPiecesToQueue ? Math.min(availQty || 1, maxPiecesToQueue) : availQty || 1;
    const pieceCount = Math.max(1, Math.min(25, Math.round(targetCount)));
    const uniqueTags = generateUniqueBarcodes(lot.itemName, lot.category, pieceCount, existingPool);
    uniqueTags.forEach((t) => existingPool.add(t.toUpperCase()));
    const unitQtyDenominator = Math.max(1, availQty || 1);
    const perGross = parseFloat((availGross / unitQtyDenominator).toFixed(3));
    const perBlackB = parseFloat((lot.blackBeats / Math.max(1, lot.qty || 1)).toFixed(3));
    const perStone = parseFloat((lot.stoneWt / Math.max(1, lot.qty || 1)).toFixed(3));
    const perNet = parseFloat(Math.max(0, availNet / unitQtyDenominator).toFixed(3));

    return uniqueTags.map((tagNo, i) => ({
      id: `inw-row-${lot.lotId}-${i}-${Date.now()}`,
      tag: tagNo,
      item_name: lot.itemName,
      qty: 1,
      gross_wt: perGross,
      net_wt: perNet,
      purity: lot.purity || 91.6,
      black_b: perBlackB,
      stone_wt: perStone,
      diamond_wt: 0,
      mkg_gm: lot.category === 'Silver' ? 65 : 450,
      making_pct: 0,
      size: 'Std',
      hallmark_charges: 45,
      huid: lot.huid || `HM${Math.floor(1000 + Math.random() * 8999)}`,
      manual_tag: `${lot.voucherNo}-${i + 1}`,
      image_url: lot.imageUrl,
      source_lot_id: lot.lotId,
      source_stock_id: lot.stockId,
      source_invoice_no: lot.voucherNo,
      supplier_name: lot.supplierName,
      category: lot.category,
      wastage_pct: lot.wastagePct,
    }));
  };

  const handleLoadInwardLot = (
    lot: InwardStockLot & { remainingQty?: number; remainingGrossWt?: number; remainingNetWt?: number },
    piecesToAdd?: number
  ) => {
    const pool = new Set<string>(allExistingTags);
    const newRows = buildUniqueRowsFromInwardLot(lot, pool, piecesToAdd);
    if (newRows.length === 0) {
      setSavedNotice(`All items & weight from ${lot.itemName} are already in the barcode queue.`);
      setTimeout(() => setSavedNotice(null), 2400);
      return;
    }
    setSelectedLotId(lot.lotId);
    setSelectedItem(lot.itemName);
    if (piecesToAdd && gridRows.length > 0) {
      setGridRows((prev) => [...prev, ...newRows]);
      setSelectedPrintRowIds((prev) => [...prev, ...newRows.map((r) => r.id)]);
    } else {
      setGridRows(newRows);
      setSelectedPrintRowIds(newRows.map((r) => r.id));
    }
    setActiveRowIndex(0);
    setSavedNotice(`Added ${newRows.length} item(s) to barcode queue (${newRows.reduce((s, r) => s + (Number(r.net_wt) || 0), 0).toFixed(3)}g Net deducted from inward lot)`);
    setTimeout(() => setSavedNotice(null), 2800);
  };

  const handleLoadVoucherGroup = (voucherNo: string) => {
    const groupLots = inwardLotsWithRemaining.filter(
      (l) => l.voucherNo === voucherNo && !l.isBarcoded && l.remainingQty > 0
    );
    if (groupLots.length === 0) return;
    const pool = new Set<string>(allExistingTags);
    const allGenerated: BarcodeGridRow[] = [];
    groupLots.forEach((lot) => {
      allGenerated.push(...buildUniqueRowsFromInwardLot(lot, pool));
    });
    const totalW = allGenerated.reduce((s, r) => s + (Number(r.net_wt) || 0), 0).toFixed(3);
    setSelectedLotId(groupLots[0].lotId);
    setSelectedItem(`${voucherNo} (${groupLots.length} items • ${totalW}g Net)`);
    setGridRows(allGenerated);
    setSelectedPrintRowIds(allGenerated.map((r) => r.id));
    setActiveRowIndex(0);
    setSavedNotice(`Loaded multi-item stock ${voucherNo}: ${allGenerated.length} barcode(s), Total Net ${totalW}g`);
    setTimeout(() => setSavedNotice(null), 2800);
  };

  const handleGenerateAllPendingInward = () => {
    const pending = inwardLotsWithRemaining.filter((l) => !l.isBarcoded && l.remainingQty > 0);
    if (pending.length === 0) {
      setSavedNotice('All inward lots already have barcodes queued/generated.');
      setTimeout(() => setSavedNotice(null), 2400);
      return;
    }
    const pool = new Set<string>(allExistingTags);
    const allGenerated: BarcodeGridRow[] = [];
    pending.forEach((lot) => {
      allGenerated.push(...buildUniqueRowsFromInwardLot(lot, pool));
    });
    setSelectedLotId(pending[0]?.lotId || '');
    setSelectedItem(pending.length === 1 ? pending[0].itemName : `All Inward Stock (${pending.length} lots)`);
    setGridRows((prev) => [...prev, ...allGenerated]);
    setSelectedPrintRowIds((prev) => [...prev, ...allGenerated.map((r) => r.id)]);
    setActiveRowIndex(0);
    setSavedNotice(`Generated ${allGenerated.length} unique barcodes across ${pending.length} inward lot(s)`);
    setTimeout(() => setSavedNotice(null), 2800);
  };

  const handleAssignUniqueBarcodesToGrid = () => {
    const pool = new Set<string>();
    stockItems.forEach((s) => {
      if (s.tag_no) pool.add(s.tag_no.toUpperCase());
    });
    setGridRows((prev) =>
      prev.map((row) => {
        const [uniqueTag] = generateUniqueBarcodes(row.item_name || selectedItem || 'Ornament', row.category || 'Gold', 1, pool);
        pool.add(uniqueTag.toUpperCase());
        return { ...row, tag: uniqueTag };
      })
    );
    setSavedNotice('Assigned collision-free unique barcodes to all grid rows');
    setTimeout(() => setSavedNotice(null), 2400);
  };

  // Save tags into Stock Vault Inventory
  const handleSaveAll = () => {
    const validRows = gridRows.filter(
      (r) => (Number(r.gross_wt) || 0) > 0 || (Number(r.net_wt) || 0) > 0 || r.tag
    );
    if (validRows.length === 0) {
      alert('Please select an inward lot or item and enter weights before saving.');
      return;
    }
    const barcodedStockItems: StockItem[] = validRows.map((r, idx) => {
      const gWt = parseFloat(String(r.gross_wt)) || 0;
      const nWt = parseFloat(String(r.net_wt)) || gWt;
      const pur = parseFloat(String(r.purity)) || 91.6;
      const fWt = parseFloat(((nWt * pur) / 100).toFixed(3));
      const q = Math.max(1, parseInt(String(r.qty), 10) || 1);
      const baseName = r.item_name || selectedItem || 'Ornament';
      return {
        id: `stk-bc-${r.id}-${idx}`,
        item_name: baseName.includes(r.tag) ? baseName : `${baseName} (${r.tag})`,
        qty: q,
        gross_wt: gWt,
        net_wt: nWt,
        fine_wt: fWt,
        purity: pur,
        category: (r.category as string) || 'Gold',
        tag_no: r.tag,
        huid: r.huid,
        is_urd: false,
        is_loose: false,
        rate_per_gm: goldRate || 7250,
        total_value: Math.round(nWt * (goldRate || 7250)),
        image_url: r.image_url,
        source_invoice_no: r.source_invoice_no,
        supplier_name: r.supplier_name,
        inward_date: new Date().toISOString().slice(0, 10),
      };
    });

    const deductionMap = new Map<
      string,
      { stockId: string; qtyDeducted: number; grossDeducted: number; netDeducted: number }
    >();
    validRows.forEach((r) => {
      if (!r.source_stock_id) return;
      const cur = deductionMap.get(r.source_stock_id) || {
        stockId: r.source_stock_id,
        qtyDeducted: 0,
        grossDeducted: 0,
        netDeducted: 0,
      };
      cur.qtyDeducted += Math.max(1, parseInt(String(r.qty), 10) || 1);
      cur.grossDeducted = Number((cur.grossDeducted + (parseFloat(String(r.gross_wt)) || 0)).toFixed(3));
      cur.netDeducted = Number((cur.netDeducted + (parseFloat(String(r.net_wt)) || 0)).toFixed(3));
      deductionMap.set(r.source_stock_id, cur);
    });
    const looseDeductions = Array.from(deductionMap.values());
    const replacedLooseIds = looseDeductions
      .filter((d) => {
        const src = stockItems.find((s) => s.id === d.stockId);
        if (!src) return true;
        return (src.qty || 0) - d.qtyDeducted <= 0 && (src.net_wt || 0) - d.netDeducted <= 0.001;
      })
      .map((d) => d.stockId);

    if (onSaveBarcodeBatch) {
      onSaveBarcodeBatch(barcodedStockItems, replacedLooseIds, looseDeductions);
    } else if (onSaveStockItem) {
      barcodedStockItems.forEach((stk) => onSaveStockItem(stk));
    }

    setGridRows([]);
    setSelectedPrintRowIds([]);
    setSelectedLotId('');
    setSavedNotice(`Saved ${barcodedStockItems.length} unique barcode(s) to Vault Stock & updated remaining inward stock`);
    setTimeout(() => setSavedNotice(null), 3000);
  };

  // Summary Totals (Safely parsed as Numbers to prevent string concatenation)
  const totals = useMemo(() => {
 let gross = 0;
 let net = 0;
 let fine = 0;
 let qty = 0;

 gridRows.forEach((r) => {
 const g = parseFloat(String(r.gross_wt)) || 0;
 const n = parseFloat(String(r.net_wt)) || 0;
 const p = parseFloat(String(r.purity)) || 91.6;
 const q = parseInt(String(r.qty), 10) || 0;

 gross += g;
 net += n;
 fine += (n * p) / 100;
 qty += q;
 });

 return {
 gross: Number(gross.toFixed(3)),
 net: Number(net.toFixed(3)),
 attachWt: 0.000,
 fine: Number(fine.toFixed(3)),
 qty,
 };
  }, [gridRows]);

  // Column management: Toggle Visibility
  const toggleColumnVisibility = (key: string) => {
 setColumns((prev) =>
 prev.map((c) => (c.key === key ? { ...c, visible: !c.visible } : c))
 );
  };

  // Column management: Move Up / Down by index
  const moveColumn = (index: number, direction: 'up' | 'down') => {
 const newIdx = direction === 'up' ? index - 1 : index + 1;
 if (newIdx < 0 || newIdx >= columns.length) return;
 setColumns((prev) => {
 const updated = [...prev];
 const temp = updated[index];
 updated[index] = updated[newIdx];
 updated[newIdx] = temp;
 return updated;
 });
  };

  // Column management: Reorder via Drag-and-Drop in Table Header
  const handleReorderHeaderColumns = (sourceKey: string, targetKey: string) => {
 if (sourceKey === targetKey) return;
 setColumns((prev) => {
 const sourceIdx = prev.findIndex((c) => c.key === sourceKey);
 const targetIdx = prev.findIndex((c) => c.key === targetKey);
 if (sourceIdx === -1 || targetIdx === -1) return prev;
 const next = [...prev];
 const [moved] = next.splice(sourceIdx, 1);
 next.splice(targetIdx, 0, moved);
 return next;
 });
  };

  // Column management: Reorder via Drag-and-Drop in Modal
  const handleReorderModalColumns = (fromIdx: number, toIdx: number) => {
 if (fromIdx === toIdx) return;
 setColumns((prev) => {
 const next = [...prev];
 const [moved] = next.splice(fromIdx, 1);
 next.splice(toIdx, 0, moved);
 return next;
 });
  };

  const resetColumns = () => {
 setColumns(DEFAULT_COLUMNS);
 localStorage.removeItem('SWARNA_BARCODE_COLUMNS');
  };

  const visibleColumns = useMemo(() => columns.filter((c) => c.visible), [columns]);

  const thermalTags = useMemo<ThermalTagRecord[]>(() => {
    const rowTags: ThermalTagRecord[] = gridRows.map((r) => ({
      id: r.id,
      tagNo: r.tag || 'TAG-NEW',
      itemName: r.item_name || selectedItem || 'Ornament',
      itemType: r.category || 'Gold',
      purity: r.purity || 91.6,
      grossWt: parseFloat(String(r.gross_wt)) || 0,
      netWt: parseFloat(String(r.net_wt)) || 0,
      stoneWt: parseFloat(String(r.stone_wt)) || 0,
      huid: r.huid || 'HM916X',
      size: r.size || undefined,
      imageUrl: r.image_url,
    }));

    const existingTagged: ThermalTagRecord[] = stockItems
      .filter((s) => !s.is_urd && !s.is_loose && Boolean(s.tag_no) && (s.qty || 0) > 0 && (s.net_wt || 0) > 0 && !rowTags.some((r) => r.tagNo === s.tag_no))
      .slice(0, 20)
      .map((s) => ({
        id: `stock-${s.id}`,
        tagNo: s.tag_no!,
        itemName: s.item_name,
        itemType: s.category,
        purity: s.purity,
        grossWt: s.gross_wt,
        netWt: s.net_wt,
        huid: s.huid,
        imageUrl: s.image_url,
      }));

    return [...rowTags, ...existingTagged];
  }, [gridRows, selectedItem, stockItems]);

  // Autocomplete shows ONLY actually added/inwarded stock & tagged vault stock (ZERO non-added preset templates)
  const itemAutocompleteOptions = useMemo<AutocompleteOption<any>[]>(() => {
    const voucherGroupOpts: AutocompleteOption<any>[] = multiItemVoucherGroups.map((vg) => ({
      id: `vg-${vg.voucherNo}`,
      label: `${vg.voucherNo} (${vg.itemCount} items — ${vg.supplierName})`,
      sublabel: `Multi-Item Inward • ${vg.totalQty} pcs • Gross ${vg.totalGrossWt.toFixed(3)}g • Net ${vg.totalNetWt.toFixed(3)}g`,
      badge: 'Multi-Item Lot',
      meta: `${vg.totalNetWt.toFixed(3)}g`,
      searchText: `${vg.voucherNo} ${vg.supplierName} ${vg.lots.map((l) => l.itemName).join(' ')}`,
      data: { isVoucherGroup: true, voucherNo: vg.voucherNo },
    }));

    const inwardOpts: AutocompleteOption<any>[] = inwardLotsWithRemaining
      .filter((lot) => lot.remainingQty > 0 || lot.remainingNetWt > 0)
      .map((lot) => ({
        id: lot.lotId,
        label: lot.itemName,
        sublabel: `${lot.voucherNo} • ${lot.supplierName} • Rem ${lot.remainingQty} pc(s) • Gr ${lot.remainingGrossWt}g / Net ${lot.remainingNetWt}g`,
        badge: 'Added Inward',
        meta: `${lot.remainingGrossWt}g`,
        searchText: `${lot.itemName} ${lot.voucherNo} ${lot.supplierName} ${lot.category} ${lot.huid}`,
        data: lot,
      }));

    const stockOpts: AutocompleteOption<StockItem>[] = stockItems
      .filter((s) => !s.is_urd && Boolean(s.tag_no) && (s.qty || 0) > 0 && (s.net_wt || 0) > 0)
      .map((s) => ({
        id: `stkopt-${s.id}`,
        label: s.item_name,
        sublabel: `Tag: ${s.tag_no} • ${s.qty} pc(s) • HUID: ${s.huid || 'N/A'}`,
        badge: 'Vault Stock',
        meta: `${s.net_wt}g`,
        searchText: `${s.item_name} ${s.tag_no || ''} ${s.huid || ''} ${s.category}`,
        data: s,
      }));

    return [...voucherGroupOpts, ...inwardOpts, ...stockOpts];
  }, [multiItemVoucherGroups, inwardLotsWithRemaining, stockItems]);

  const handleSelectAutocompleteItem = (opt: AutocompleteOption<any>) => {
    if (opt.data?.isVoucherGroup) {
      handleLoadVoucherGroup(opt.data.voucherNo);
      return;
    }
    if (opt.badge?.startsWith('Added Inward')) {
      handleLoadInwardLot(opt.data);
      return;
    }
    if (opt.badge === 'Vault Stock') {
      const stk = opt.data as StockItem;
      setSelectedItem(stk.item_name);
      setSelectedLotId('');
      const row: BarcodeGridRow = {
        id: `row-stk-${stk.id}`,
        tag: stk.tag_no || '',
        item_name: stk.item_name,
        qty: stk.qty || 1,
        gross_wt: stk.gross_wt,
        net_wt: stk.net_wt,
        purity: stk.purity,
        black_b: 0,
        stone_wt: Math.max(0, Number((stk.gross_wt - stk.net_wt).toFixed(3))),
        diamond_wt: 0,
        mkg_gm: 450,
        making_pct: 0,
        size: 'Std',
        hallmark_charges: 45,
        huid: stk.huid || '',
        manual_tag: stk.source_invoice_no || '',
        image_url: stk.image_url,
        category: stk.category,
        source_invoice_no: stk.source_invoice_no,
        supplier_name: stk.supplier_name,
      };
      setGridRows([row]);
      setSelectedPrintRowIds([row.id]);
      setActiveRowIndex(0);
    }
  };

  // Autofocus the first cell only when grid rows exist
  useEffect(() => {
    if (gridRows.length === 0) return;
    const firstCol = visibleColumns[0]?.key || 'tag';
    const timer = setTimeout(() => {
      focusCell(0, firstCol);
    }, 120);
    return () => clearTimeout(timer);
  }, []);

  // Full 4-way arrow keys & Tab/Enter walking navigation
  const handleCellKeyDown = (
 e: React.KeyboardEvent<HTMLInputElement>,
 rIdx: number,
 colKey: string
  ) => {
 const colIdx = visibleColumns.findIndex((c) => c.key === colKey);
 if (colIdx === -1) return;

 const input = e.currentTarget;
 const isAllSelected = input.selectionStart === 0 && input.selectionEnd === input.value.length;
 const isAtStart = input.selectionStart === 0;
 const isAtEnd = input.selectionStart === input.value.length;

 // 1. Arrow Up: Move to row above
 if (e.key === 'ArrowUp') {
 e.preventDefault();
 if (rIdx > 0) {
 focusCell(rIdx - 1, colKey);
 }
 return;
 }

 // 2. Arrow Down: Move to row below
 if (e.key === 'ArrowDown') {
 e.preventDefault();
 if (rIdx < gridRows.length - 1) {
 focusCell(rIdx + 1, colKey);
 } else {
 // If at bottom row, ArrowDown appends a new record down
 handleAddRow(true);
 }
 return;
 }

 // 3. Arrow Left: Walk to previous cell horizontally
 if (e.key === 'ArrowLeft') {
 if (isAllSelected || isAtStart) {
 e.preventDefault();
 if (colIdx > 0) {
 focusCell(rIdx, visibleColumns[colIdx - 1].key);
 } else if (rIdx > 0) {
 // Wrap to last cell of previous row
 focusCell(rIdx - 1, visibleColumns[visibleColumns.length - 1].key);
 }
 }
 return;
 }

 // 4. Arrow Right: Walk to next cell horizontally
 if (e.key === 'ArrowRight') {
 if (isAllSelected || isAtEnd) {
 e.preventDefault();
 if (colIdx < visibleColumns.length - 1) {
 focusCell(rIdx, visibleColumns[colIdx + 1].key);
 } else if (rIdx < gridRows.length - 1) {
 // Wrap to first cell of next row
 focusCell(rIdx + 1, visibleColumns[0].key);
 }
 }
 return;
 }

 // 5. Shift + Tab: Walk backwards
 if (e.key === 'Tab' && e.shiftKey) {
 e.preventDefault();
 if (colIdx > 0) {
 focusCell(rIdx, visibleColumns[colIdx - 1].key);
 } else if (rIdx > 0) {
 focusCell(rIdx - 1, visibleColumns[visibleColumns.length - 1].key);
 }
 return;
 }

 // 6. Enter or Tab: Walk forward; at last cell of last row, add new record down
 if (e.key === 'Enter' || e.key === 'Tab') {
 e.preventDefault();
 const isLastCol = colIdx === visibleColumns.length - 1;
 const isLastRow = rIdx === gridRows.length - 1;

 if (!isLastCol) {
 // Walk to next cell in current row
 focusCell(rIdx, visibleColumns[colIdx + 1].key);
 } else if (!isLastRow) {
 // Walk to first cell of next row
 focusCell(rIdx + 1, visibleColumns[0].key);
 } else {
 // At last cell of last row -> ADD NEW RECORD DOWN
 handleAddRow(true);
 }
 return;
 }
  };

  return (
    <div
      className={`flex flex-col min-h-0 select-none font-sans text-xs w-full rounded-xl border p-2.5 shadow-xs ${
        isDark
          ? 'bg-[#0b1324] border-white/10 text-slate-100'
          : 'bg-white border-slate-200 text-slate-900'
      }`}
    >
      {/* ------------------------------------------------------------- */}
      {/* 1. TOP TABS STRIP (Minimal Height: Tabs + Action Pills)       */}
      {/* ------------------------------------------------------------- */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b pb-2 mb-2 shrink-0 ${
          isDark ? 'border-white/10' : 'border-slate-200'
        }`}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('multiple_opening_stock')}
            className={`px-3 py-1 text-xs font-semibold rounded-lg transition cursor-pointer flex items-center space-x-1.5 ${
              activeTab === 'multiple_opening_stock'
                ? 'bg-gradient-to-r from-[#97144d] to-[#831244] text-white shadow-xs font-bold'
                : isDark
                ? 'text-slate-300 bg-white/5 hover:bg-white/10 hover:text-white'
                : 'text-slate-600 bg-slate-100/70 hover:bg-slate-200/80 hover:text-slate-900'
            }`}
          >
            <Barcode className="w-3.5 h-3.5" />
            <span>Multiple Barcode Opening Stock</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('transfer_loose')}
            className={`px-3 py-1 text-xs font-semibold rounded-lg transition cursor-pointer flex items-center space-x-1.5 ${
              activeTab === 'transfer_loose'
                ? 'bg-gradient-to-r from-[#97144d] to-[#831244] text-white shadow-xs font-bold'
                : isDark
                ? 'text-slate-300 bg-white/5 hover:bg-white/10 hover:text-white'
                : 'text-slate-600 bg-slate-100/70 hover:bg-slate-200/80 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Stock Transfer Loose to Barcode</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('barcode_printing')}
            className={`px-3 py-1 text-xs font-semibold rounded-lg transition cursor-pointer flex items-center space-x-1.5 ${
              activeTab === 'barcode_printing'
                ? 'bg-gradient-to-r from-[#97144d] to-[#831244] text-white shadow-xs font-bold'
                : isDark
                ? 'text-slate-300 bg-white/5 hover:bg-white/10 hover:text-white'
                : 'text-slate-600 bg-slate-100/70 hover:bg-slate-200/80 hover:text-slate-900'
            }`}
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Thermal Tag View</span>
          </button>
        </div>

        <div className="flex items-center space-x-2">
          {savedNotice && (
            <span className="text-[11px] font-bold text-emerald-500 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-md flex items-center space-x-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Saved!</span>
            </span>
          )}

          {/* F6 shortcut still active silently via keyboard; single row-level Upload button kept below */}

          {/* Configure Columns button */}
          <button
            type="button"
            onClick={() => setShowColumnModal(true)}
            className={`px-2.5 py-1 rounded-lg border font-semibold flex items-center space-x-1.5 cursor-pointer shadow-2xs transition text-[11px] ${
              isDark
                ? 'border-white/20 bg-white/5 hover:bg-white/10 text-slate-200'
                : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-800 hover:border-[#97144d]'
            }`}
            title="Add, remove or drag table columns"
          >
            <Settings2 className={`w-3.5 h-3.5 ${isDark ? 'text-rose-400' : 'text-[#97144d]'}`} />
            <span>Configure Columns</span>
            <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
              isDark ? 'bg-rose-500/20 text-rose-300' : 'bg-[#97144d]/10 text-[#97144d]'
            }`}>
              {visibleColumns.length}
            </span>
          </button>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 2. FILTER & CONTROLS BAR (Clean Single Row)                   */}
      {/* ------------------------------------------------------------- */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border mb-2 shrink-0 text-xs ${
          isDark
            ? 'bg-white/[0.04] border-white/10 text-slate-200'
            : 'bg-slate-50 border-slate-200 text-slate-700'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Dynamic Global Item / Inward Search Autocomplete */}
          <div className="flex items-center space-x-1.5 relative">
            <span className="font-semibold text-[11px] shrink-0">Item / Inward:</span>
            <div className="w-64">
              <SmartAutocompleteInput
                value={selectedItem}
                onChange={(val) => {
                  setSelectedItem(val);
                  if (!val.trim()) setGridRows([]);
                }}
                options={itemAutocompleteOptions}
                onSelect={handleSelectAutocompleteItem}
                placeholder="Search inward lot, tag, item & Enter..."
                showSearchIcon={true}
                clearButton={true}
                onClear={handleClear}
                className={`w-full h-7 px-2 text-xs border rounded-lg font-semibold focus:outline-none focus:ring-1 focus:ring-[#97144d] ${
                  isDark
                    ? 'border-white/20 bg-slate-800 text-white placeholder:text-slate-400'
                    : 'border-slate-300 bg-white text-slate-900 placeholder:text-slate-400'
                }`}
              />
            </div>

            <button
              type="button"
              onClick={() => {
                if (!selectedItem.trim()) return;
                const q = selectedItem.trim().toLowerCase();
                const matchingLots = inwardLotsWithRemaining.filter(
                  (l) => l.remainingQty > 0 && (l.itemName.toLowerCase().includes(q) || l.voucherNo.toLowerCase().includes(q))
                );
                if (matchingLots.length > 1) {
                  const pool = new Set<string>(allExistingTags);
                  const rows = matchingLots.flatMap((lot) => buildUniqueRowsFromInwardLot(lot, pool));
                  setGridRows(rows);
                  setSelectedPrintRowIds(rows.map((r) => r.id));
                  setActiveRowIndex(0);
                  setSavedNotice(`Loaded ${rows.length} added stock row(s) (${rows.reduce((s, r) => s + (Number(r.net_wt) || 0), 0).toFixed(3)}g Net)`);
                } else if (matchingLots.length === 1) {
                  handleLoadInwardLot(matchingLots[0]);
                } else {
                  const stkMatches = stockItems.filter((s) => !s.is_urd && (s.qty || 0) > 0 && s.item_name.toLowerCase().includes(q));
                  if (stkMatches.length > 0) {
                    const rows: BarcodeGridRow[] = stkMatches.map((stk) => ({
                      id: `row-stk-${stk.id}`,
                      tag: stk.tag_no || '',
                      item_name: stk.item_name,
                      qty: stk.qty || 1,
                      gross_wt: stk.gross_wt,
                      net_wt: stk.net_wt,
                      purity: stk.purity,
                      black_b: 0,
                      stone_wt: Math.max(0, Number((stk.gross_wt - stk.net_wt).toFixed(3))),
                      diamond_wt: 0,
                      mkg_gm: 450,
                      making_pct: 0,
                      size: 'Std',
                      hallmark_charges: 45,
                      huid: stk.huid || '',
                      manual_tag: stk.source_invoice_no || '',
                      image_url: stk.image_url,
                      category: stk.category,
                      source_invoice_no: stk.source_invoice_no,
                      supplier_name: stk.supplier_name,
                    }));
                    setGridRows(rows);
                    setSelectedPrintRowIds(rows.map((r) => r.id));
                    setActiveRowIndex(0);
                    setSavedNotice(`Loaded ${rows.length} added vault stock item(s)`);
                  } else {
                    setSavedNotice('No added/inwarded stock matches that name.');
                  }
                }
                setTimeout(() => setSavedNotice(null), 2200);
              }}
              className="h-7 px-2.5 bg-[#97144d] hover:bg-[#831244] text-white font-bold text-xs rounded-lg transition cursor-pointer shadow-2xs"
            >
              Show
            </button>

            <button
              type="button"
              onClick={() => setShowInwardPanel((s) => !s)}
              className={`h-7 px-2.5 rounded-lg border font-bold text-[11px] flex items-center space-x-1 cursor-pointer transition ${
                isDark
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                  : 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
              }`}
            >
              <PackageCheck className="w-3.5 h-3.5" />
              <span>Added Inward ({inwardLotsWithRemaining.filter((l) => l.remainingQty > 0).length})</span>
            </button>
          </div>

          {/* Date Range */}
          <div
            className={`flex items-center space-x-1.5 text-[11px] px-2.5 h-7 rounded-lg border shadow-2xs ${
              isDark
                ? 'bg-slate-800 border-white/15 text-white'
                : 'bg-white border-slate-300 text-slate-800'
            }`}
          >
            <Calendar className={`w-3.5 h-3.5 shrink-0 ${isDark ? 'text-rose-400' : 'text-[#97144d]'}`} />
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-5 px-0.5 text-[11px] bg-transparent border-0 font-mono font-medium focus:outline-none"
            />
            <span className="opacity-50 font-bold text-[10px]">TO</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-5 px-0.5 text-[11px] bg-transparent border-0 font-mono font-medium focus:outline-none"
            />
          </div>
        </div>

        {/* Right side controls: GetWt and Checkboxes */}
        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={handleGetWeight}
            className="h-7 px-3 rounded-lg bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-bold text-[11px] transition flex items-center space-x-1.5 cursor-pointer shadow-2xs active:scale-95"
            title="Read weight from weighing machine for current row"
          >
            <Scale className="w-3.5 h-3.5" />
            <span>GetWt</span>
          </button>

          <label className="flex items-center space-x-1.5 text-[11px] font-semibold cursor-pointer select-none">
            <input
              type="checkbox"
              checked={useWeightMachine}
              onChange={(e) => setUseWeightMachine(e.target.checked)}
              className="w-3.5 h-3.5 rounded border-slate-300 accent-[#97144d] cursor-pointer"
            />
            <span>Weight Machine</span>
          </label>

          <label className="flex items-center space-x-1.5 text-[11px] font-semibold cursor-pointer select-none">
            <input
              type="checkbox"
              checked={downloadURD}
              onChange={(e) => setDownloadURD(e.target.checked)}
              className="w-3.5 h-3.5 rounded border-slate-300 accent-[#97144d] cursor-pointer"
            />
            <span>Download URD</span>
          </label>
        </div>
      </div>

      {/* ALL INWARDED STOCK READY FOR BARCODING (Auto-reduces Qty & Weight as queued) */}
      {showInwardPanel && inwardLotsWithRemaining.length > 0 && activeTab !== 'barcode_printing' && (
        <div
          className={`mb-2 px-3 py-2 rounded-xl border shrink-0 space-y-1.5 ${
            isDark ? 'bg-white/[0.03] border-white/15' : 'bg-emerald-50/40 border-emerald-200'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center space-x-2">
              <PackageCheck className="w-4 h-4 text-emerald-500" />
              <span className="font-bold text-[11.5px]">
                Added Inward Stock Ready for Barcoding ({inwardLotsWithRemaining.filter((l) => l.remainingQty > 0).length} pending)
              </span>
              <span className="text-[10px] opacity-70">
                Queueing rows automatically deducts remaining qty &amp; weight below. Total Remaining: {totalRemainingLooseNet.toFixed(3)}g Net
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {multiItemVoucherGroups.map((vg) => (
                <button
                  key={vg.voucherNo}
                  type="button"
                  onClick={() => handleLoadVoucherGroup(vg.voucherNo)}
                  className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[10.5px] flex items-center space-x-1 cursor-pointer shadow-2xs"
                  title={`Load all ${vg.itemCount} items from ${vg.voucherNo}`}
                >
                  <Layers className="w-3 h-3" />
                  <span>Load {vg.voucherNo} ({vg.itemCount} items • {vg.totalGrossWt}g Gr / {vg.totalNetWt}g Net)</span>
                </button>
              ))}
              <button
                type="button"
                onClick={handleGenerateAllPendingInward}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10.5px] flex items-center space-x-1 cursor-pointer shadow-2xs"
              >
                <Sparkles className="w-3 h-3" />
                <span>Generate All Inward Barcodes</span>
              </button>
            </div>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            {inwardLotsWithRemaining.map((lot) => (
              <div
                key={lot.lotId}
                className={`min-w-[245px] max-w-[280px] shrink-0 rounded-lg border p-2 flex flex-col justify-between gap-1.5 ${
                  lot.remainingQty === 0
                    ? isDark ? 'bg-slate-900/40 border-emerald-500/30 opacity-75' : 'bg-emerald-50/40 border-emerald-200 opacity-80'
                    : isDark ? 'bg-slate-900/90 border-white/15' : 'bg-white border-slate-200 shadow-2xs'
                }`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <div className="min-w-0">
                    <div className="font-bold text-[11px] truncate">{lot.itemName}</div>
                    <div className="text-[10px] opacity-70 truncate">
                      {lot.voucherNo} • {lot.supplierName}
                    </div>
                  </div>
                  <span
                    className={`px-1.5 py-0.2 rounded text-[9px] font-bold shrink-0 ${
                      lot.remainingQty === 0
                        ? 'bg-emerald-500/20 text-emerald-500'
                        : lot.queuedQty > 0
                          ? 'bg-sky-500/20 text-sky-400'
                          : 'bg-amber-500/20 text-amber-500'
                    }`}
                  >
                    {lot.remainingQty === 0
                      ? (lot.queuedQty > 0 ? 'All Queued' : `${lot.linkedTags.length} Tagged`)
                      : lot.queuedQty > 0
                        ? `Queued ${lot.queuedQty}/${lot.qty}`
                        : 'Pending Tag'}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[10px] font-mono opacity-90">
                  <span>Rem Qty: <strong>{lot.remainingQty}</strong>/{lot.qty}</span>
                  <span>Gr: <strong>{lot.remainingGrossWt}g</strong></span>
                  <span>Net: <strong>{lot.remainingNetWt}g</strong></span>
                  <span>{lot.purity}%</span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={lot.remainingQty <= 0 && lot.remainingNetWt <= 0}
                    onClick={() => handleLoadInwardLot(lot, 1)}
                    className="py-1 px-2 rounded bg-slate-700 hover:bg-slate-800 disabled:opacity-40 text-white font-bold text-[10px] cursor-pointer transition shrink-0"
                    title="Queue 1 piece and reduce inward lot qty & weight"
                  >
                    +1 Pc
                  </button>
                  <button
                    type="button"
                    disabled={lot.remainingQty <= 0 && lot.remainingNetWt <= 0}
                    onClick={() => handleLoadInwardLot(lot)}
                    className="flex-1 py-1 px-2 rounded bg-[#97144d] hover:bg-[#831244] disabled:opacity-40 text-white font-bold text-[10.5px] flex items-center justify-center space-x-1 cursor-pointer transition"
                  >
                    <Barcode className="w-3 h-3" />
                    <span>{lot.remainingQty > 0 ? `Queue Barcodes (${lot.remainingQty})` : 'Queued'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SELECTED MULTI-ITEM TOTAL WEIGHT & QUEUE SUMMARY BANNER */}
      {gridRows.length > 0 && activeTab !== 'barcode_printing' && (
        <div
          className={`mb-2 px-3 py-1.5 rounded-lg border text-[11px] font-mono flex flex-wrap items-center justify-between gap-2 shrink-0 ${
            isDark
              ? 'bg-indigo-950/35 border-indigo-500/30 text-indigo-100'
              : 'bg-indigo-50/70 border-indigo-200 text-indigo-950'
          }`}
        >
          <span className="font-sans font-bold">
            Selected Stock Queue: {selectedItem || `${gridRows.length} item(s)`} ({gridRows.length} row{gridRows.length > 1 ? 's' : ''} • {totals.qty} pc)
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <span>Total Gross Wt: <strong>{totals.gross.toFixed(3)} g</strong></span>
            <span>Total Net Wt: <strong className="text-emerald-600">{totals.net.toFixed(3)} g</strong></span>
            <span>Total Fine Wt: <strong className="text-amber-600">{totals.fine.toFixed(3)} g</strong></span>
          </div>
        </div>
      )}

      {/* Mode Banner for Transfer tab */}
      {activeTab === 'transfer_loose' && (
        <div
          className={`mb-2 px-3 py-1.5 rounded-lg border text-[11px] font-medium flex items-center justify-between shrink-0 ${
            isDark
              ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <span><strong>Stock Transfer (Loose → Tagged Barcode):</strong> Assign gross & net weights from bulk loose inventory{selectedItem ? <> of <strong>{selectedItem}</strong></> : ''} to generate individual trackable HUID tags.</span>
          <span className="font-mono font-bold text-amber-500">Available Loose: {totalRemainingLooseNet.toFixed(3)} g</span>
        </div>
      )}

      {/* THERMAL TAG VIEW TAB OR SPREADSHEET DATA GRID */}
      {activeTab === 'barcode_printing' ? (
        <div className="py-1">
          {gridRows.length === 0 && !selectedItem.trim() ? (
            <div
              className={`border rounded-xl p-6 text-center space-y-2 ${
                isDark
                  ? 'bg-white/5 border-white/15 text-slate-300'
                  : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              <Printer className={`w-7 h-7 mx-auto ${isDark ? 'text-rose-400' : 'text-[#97144d]'}`} />
              <p className="text-xs font-semibold">
                Select an Item Name above to load & preview its Thermal Barcode Tags
              </p>
              <p className="text-[11px] opacity-75">
                Pick from the Item dropdown above to display generated tags, HUID, and dumbbell label preview.
              </p>
            </div>
          ) : (
              <ThermalTagPreviewPanel
                tags={thermalTags}
                selectedTagId={gridRows[activeRowIndex]?.id || thermalTags[0]?.id}
                onSelectTag={(tag) => {
                  const idx = gridRows.findIndex((r) => r.id === tag.id);
                  if (idx !== -1) setActiveRowIndex(idx);
                }}
                title="Thermal Dumbbell Label & Barcode View"
                listTitle="Batch & Stock Tags"
                compact={true}
                companyName={companyName}
                huidLicense={huidLicense}
              />
          )}
        </div>
      ) : (
      <div
        className={`flex-1 border rounded-xl overflow-hidden flex flex-col min-h-0 shadow-2xs ${
          isDark ? 'border-white/15 bg-slate-900/70' : 'border-slate-300 bg-white'
        }`}
      >
        <div className="flex-1 overflow-x-auto overflow-y-auto">
          <table className="w-full border-collapse text-xs select-none whitespace-nowrap">
            {/* Table Header with Drag and Drop Support */}
            <thead className="sticky top-0 z-20 bg-gradient-to-r from-[#97144d] via-[#831244] to-[#7a0e3d] text-white border-b border-[#600b30] text-[11px] font-bold shadow-xs">
              <tr>
                <th className="w-8 px-1 py-2 text-center border-r border-white/15">
                  <input
                    type="checkbox"
                    checked={gridRows.length > 0 && selectedPrintRowIds.length === gridRows.length}
                    onChange={(e) =>
                      setSelectedPrintRowIds(e.target.checked ? gridRows.map((r) => r.id) : [])
                    }
                    className="rounded accent-amber-400 cursor-pointer"
                    title="Select all for Bulk Print"
                  />
                </th>
                <th className="w-9 px-1.5 py-2 text-center border-r border-white/15 text-rose-200">
                  #
                </th>
                {visibleColumns.map((col) => {
                  const isBeingDragged = draggedHeaderKey === col.key;
                  const isDragTarget = dragOverHeaderKey === col.key;

                  return (
                    <th
                      key={col.key}
                      draggable={true}
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', col.key);
                        e.dataTransfer.effectAllowed = 'move';
                        setDraggedHeaderKey(col.key);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        if (dragOverHeaderKey !== col.key) {
                          setDragOverHeaderKey(col.key);
                        }
                      }}
                      onDragLeave={() => {
                        if (dragOverHeaderKey === col.key) setDragOverHeaderKey(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const sourceKey = e.dataTransfer.getData('text/plain') || draggedHeaderKey;
                        if (sourceKey && sourceKey !== col.key) {
                          handleReorderHeaderColumns(sourceKey, col.key);
                        }
                        setDraggedHeaderKey(null);
                        setDragOverHeaderKey(null);
                      }}
                      onDragEnd={() => {
                        setDraggedHeaderKey(null);
                        setDragOverHeaderKey(null);
                      }}
                      style={{ minWidth: `${Math.max(58, (col.width || 70) - 8)}px` }}
                      className={`px-2 py-2 border-r border-white/15 select-none cursor-grab active:cursor-grabbing transition-all ${
                        col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                      } ${
                        isBeingDragged
                          ? 'opacity-40 bg-black/20'
                          : isDragTarget
                          ? 'bg-amber-400 text-slate-950 ring-2 ring-inset ring-white'
                          : 'hover:bg-white/10'
                      }`}
                      title="Drag to change column position"
                    >
                      <div className={`flex items-center gap-1 ${
                        col.align === 'right' ? 'justify-end' : col.align === 'center' ? 'justify-center' : 'justify-between'
                      }`}>
                        <span className="truncate">{col.label}</span>
                        <GripVertical className="w-3 h-3 text-rose-200 opacity-75 hover:opacity-100 shrink-0" />
                      </div>
                    </th>
                  );
                })}
                <th className="w-8 px-1 py-2 text-center text-rose-200 border-l border-white/15">✕</th>
              </tr>
            </thead>

            {/* Table Body */}
            <tbody>
              {gridRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={visibleColumns.length + 3}
                    className={`py-6 text-center text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}
                  >
                    Select an <strong>Inward Stock Lot</strong> above or search an <strong>Item</strong> to generate unique barcode tags (or click <strong>+ Add Row</strong>).
                  </td>
                </tr>
              ) : (
                gridRows.map((row, rIdx) => {
                const isRowSelected = rIdx === activeRowIndex;
                const isCheckedForPrint = selectedPrintRowIds.includes(row.id);
                const isEven = rIdx % 2 === 0;

                return (
                  <tr
                    key={row.id}
                    onClick={() => setActiveRowIndex(rIdx)}
                    className={`border-b transition-colors group ${
                      isDark ? 'border-white/10' : 'border-slate-200'
                    } ${
                      isRowSelected
                        ? isDark
                          ? 'bg-sky-500/20'
                          : 'bg-sky-50/70'
                        : isEven
                        ? isDark
                          ? 'bg-slate-900 hover:bg-slate-800/70'
                          : 'bg-white hover:bg-slate-50'
                        : isDark
                        ? 'bg-slate-800/40 hover:bg-slate-800/80'
                        : 'bg-slate-50/60 hover:bg-slate-100/80'
                    }`}
                  >
                    {/* Bulk Print Selection Checkbox */}
                    <td
                      className={`px-1 py-0.5 text-center border-r select-none ${
                        isDark ? 'border-white/10' : 'border-slate-200'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isCheckedForPrint}
                        onChange={() =>
                          setSelectedPrintRowIds((prev) =>
                            prev.includes(row.id) ? prev.filter((x) => x !== row.id) : [...prev, row.id]
                          )
                        }
                        onClick={(e) => e.stopPropagation()}
                        className="rounded accent-[#97144d] cursor-pointer"
                        title="Select for bulk print"
                      />
                    </td>

                    {/* Row Index */}
                    <td
                      className={`px-1 py-0.5 text-center text-[10px] border-r font-mono select-none ${
                        isDark ? 'border-white/10' : 'border-slate-200'
                      } ${
                        isRowSelected
                          ? isDark
                            ? 'bg-sky-600/40 text-white font-bold border-l-2 border-l-sky-400'
                            : 'bg-sky-100 text-sky-900 font-bold border-l-2 border-l-[#0284c7]'
                          : isDark
                          ? 'text-slate-400'
                          : 'text-slate-500'
                      }`}
                    >
                      {rIdx + 1}
                    </td>

                    {/* Dynamic Columns */}
                    {visibleColumns.map((col) => {
                      const isCellActive = isRowSelected && activeCellKey === col.key;
                      const val = (row as any)[col.key] ?? '';

                      if (col.key === 'photo') {
                        return (
                          <td
                            key={col.key}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveRowIndex(rIdx);
                            }}
                            className={`px-1.5 py-0.5 border-r text-center ${
                              isDark ? 'border-white/10' : 'border-slate-200'
                            }`}
                          >
                            {row.image_url ? (
                              <div className="flex items-center justify-center space-x-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setImageModalState({ isOpen: true, rowIndex: rIdx, mode: 'preview' })
                                  }
                                  className="relative group w-8 h-8 rounded-lg overflow-hidden border border-amber-500/40 cursor-pointer shrink-0 shadow-2xs"
                                  title="Click thumbnail to view full-size image"
                                >
                                  <img
                                    src={row.image_url}
                                    alt={row.tag}
                                    className="w-full h-full object-cover"
                                  />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setGridRows((prev) =>
                                      prev.map((gr, i) => (i === rIdx ? { ...gr, image_url: undefined } : gr))
                                    );
                                    if (row.tag) onUpdateStockItemImage?.(row.tag, undefined);
                                  }}
                                  className="p-1 rounded text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                                  title="Delete Picture"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-center">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setImageModalState({ isOpen: true, rowIndex: rIdx, mode: 'choose' })
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-[#97144d] hover:bg-[#831244] text-white text-[10.5px] font-bold flex items-center space-x-1 cursor-pointer shadow-2xs"
                                  title="Upload or Capture Item Photo"
                                >
                                  <Upload className="w-3 h-3" />
                                  <span>Upload</span>
                                </button>
                              </div>
                            )}
                          </td>
                        );
                      }

                      return (
                        <td
                          key={col.key}
                          onClick={() => {
                            setActiveRowIndex(rIdx);
                            setActiveCellKey(col.key);
                          }}
                          className={`relative p-0 h-8 border-r ${
                            isDark ? 'border-white/10' : 'border-slate-200'
                          } ${isCellActive ? 'z-20 cell-active-td bg-[#0284c7]' : ''}`}
                        >
                          <input
                            ref={(el) => {
                              cellRefs.current[`${rIdx}_${col.key}`] = el;
                            }}
                            type="text"
                            inputMode={col.isNumeric ? 'decimal' : 'text'}
                            value={val}
                            onChange={(e) => handleCellChange(rIdx, col.key, e.target.value)}
                            onFocus={() => {
                              setActiveRowIndex(rIdx);
                              setActiveCellKey(col.key);
                            }}
                            onKeyDown={(e) => handleCellKeyDown(e, rIdx, col.key)}
                            className={`erp-grid-cell-input ${
                              isCellActive ? 'cell-active' : ''
                            } absolute inset-0 w-full h-full block border-0 focus:outline-none font-mono text-xs transition-none px-2 box-border ${
                              isCellActive
                                ? 'bg-[#0284c7] text-white font-bold placeholder-white/70'
                                : isDark
                                ? 'bg-transparent text-slate-100 hover:bg-white/10'
                                : 'bg-transparent text-slate-900 hover:bg-slate-200/40'
                            } ${
                              col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                            } ${
                              !isCellActive && col.key === 'net_wt'
                                ? isDark
                                  ? 'font-bold text-emerald-400'
                                  : 'font-bold text-emerald-700'
                                : ''
                            }`}
                          />
                        </td>
                      );
                    })}

                    {/* Delete Row Action */}
                    <td className="px-1 py-0.5 text-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteRow(rIdx);
                        }}
                        className="text-slate-400 hover:text-rose-600 transition cursor-pointer p-1 rounded"
                        title="Delete row"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              }))}
            </tbody>
          </table>
        </div>

        {/* ------------------------------------------------------------- */}
        {/* 4. SUMMARY FOOTER ROW (Gross, Net, Attach, Fine, Qty)         */}
        {/* ------------------------------------------------------------- */}
        <div
          className={`border-t px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono font-semibold shrink-0 tabular-nums ${
            isDark
              ? 'bg-white/[0.04] border-white/10 text-slate-200'
              : 'bg-slate-50 border-slate-200 text-slate-800'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <span className={`px-2.5 py-1 rounded-lg border shadow-2xs ${isDark ? 'bg-slate-900 border-white/15' : 'bg-white border-slate-300'}`}>
              Gross Wt.{' '}
              <span className={`font-bold ml-1 ${isDark ? 'text-white' : 'text-slate-950'}`}>{totals.gross.toFixed(3)}</span>
            </span>
            <span className={`px-2.5 py-1 rounded-lg border shadow-2xs ${isDark ? 'bg-emerald-950/50 border-emerald-500/30' : 'bg-emerald-50 border-emerald-200'}`}>
              Net. Wt{' '}
              <span className={`font-bold ml-1 ${isDark ? 'text-emerald-300' : 'text-emerald-800'}`}>{totals.net.toFixed(3)}</span>
            </span>
            <span className={`px-2.5 py-1 rounded-lg border shadow-2xs ${isDark ? 'bg-slate-900 border-white/15' : 'bg-white border-slate-300'}`}>
              Attach Wt{' '}
              <span className={`font-bold ml-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{totals.attachWt.toFixed(3)}</span>
            </span>
            <span className={`px-2.5 py-1 rounded-lg border shadow-2xs ${isDark ? 'bg-amber-950/40 border-amber-500/30' : 'bg-amber-50 border-amber-200'}`}>
              Fine{' '}
              <span className={`font-bold ml-1 ${isDark ? 'text-amber-300' : 'text-amber-800'}`}>{totals.fine.toFixed(3)}</span>
            </span>
            <span className={`px-2.5 py-1 rounded-lg border shadow-2xs ${isDark ? 'bg-indigo-950/40 border-indigo-500/30' : 'bg-indigo-50 border-indigo-200'}`}>
              Qty <span className={`font-bold ml-1 ${isDark ? 'text-indigo-300' : 'text-indigo-800'}`}>{totals.qty}</span>
            </span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => handleAddRow(true)}
              className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center space-x-1 cursor-pointer shadow-xs active:scale-95 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Row</span>
            </button>
          </div>
        </div>
      </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 5. BOTTOM ACTION BUTTONS                                      */}
      {/* ------------------------------------------------------------- */}
      <div className="pt-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleSaveAll}
            className="px-4 py-1.5 rounded-lg text-xs font-bold bg-[#97144d] hover:bg-[#831244] text-white shadow-xs transition cursor-pointer flex items-center space-x-1.5 active:scale-95"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Save</span>
          </button>

          <button
            type="button"
            onClick={() => handleDeleteRow()}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border shadow-2xs transition cursor-pointer flex items-center space-x-1 ${
              isDark
                ? 'bg-white/5 text-rose-300 border-rose-500/30 hover:bg-rose-500/20'
                : 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>

          <button
            type="button"
            onClick={handleClear}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border shadow-2xs transition cursor-pointer flex items-center space-x-1 ${
              isDark
                ? 'bg-white/5 text-slate-200 border-white/20 hover:bg-white/10'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border shadow-2xs transition cursor-pointer flex items-center space-x-1 ${
              isDark
                ? 'bg-white/5 text-slate-200 border-white/20 hover:bg-white/10'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
          >
            <X className="w-3.5 h-3.5" />
            <span>Close</span>
          </button>

          <button
            type="button"
            onClick={handleAssignUniqueBarcodesToGrid}
            disabled={gridRows.length === 0}
            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white shadow-xs transition cursor-pointer flex items-center space-x-1.5 active:scale-95"
            title="Assign unique non-colliding barcodes to every row"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Unique Barcodes</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (gridRows.length > 0 && selectedPrintRowIds.length > 0) {
                setShowBulkPrintModal(true);
              } else {
                setActiveTab('barcode_printing');
              }
            }}
            className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-indigo-700 hover:bg-indigo-800 text-white shadow-xs transition cursor-pointer flex items-center space-x-1.5 active:scale-95"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>
              {gridRows.length > 0 && selectedPrintRowIds.length > 0
                ? `Bulk Print (${selectedPrintRowIds.length})`
                : activeTab === 'barcode_printing'
                ? 'Thermal Preview Active'
                : 'Print Barcode'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => alert(`📊 GS (Gold Scheme Summary):\nGross Wt: ${totals.gross}g\nFine Gold: ${totals.fine}g\nActive Rate: ₹${goldRate}/g`)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border shadow-2xs transition cursor-pointer flex items-center space-x-1 ${
              isDark
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/30 hover:bg-amber-500/25'
                : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
            }`}
            title="Gold Scheme Summary"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>GS</span>
          </button>
        </div>

        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={() => {
              if (onNavigateToSingleBarcode) onNavigateToSingleBarcode();
              else alert('Navigating to Single Item Master barcode screen.');
            }}
            className="px-4 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-[#97144d] to-[#831244] hover:from-[#831244] hover:to-[#600b30] text-white shadow-xs transition cursor-pointer flex items-center space-x-1.5 active:scale-95"
          >
            <span>Create Single Barcode</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

 {/* ------------------------------------------------------------- */}
 {/* MODAL: CONFIGURE COLUMNS (Drag and Drop List + Up/Down) */}
 {/* ------------------------------------------------------------- */}
 {showColumnModal && (
 <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 bg-black/60 animate-in fade-in duration-150">
 <div className={`w-full max-w-lg border rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] ${
   isDark ? 'bg-[#0b1324] border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
 }`}>
 {/* Modal Header */}
 <div className="px-4 py-2.5 bg-gradient-to-r from-[#97144d] via-[#831244] to-[#600b30] text-white flex items-center justify-between shrink-0">
 <div className="flex items-center space-x-2">
 <Settings2 className="w-4 h-4 text-amber-300" />
 <span className="text-xs font-bold text-white tracking-wide">
 Configure Table Columns & Grid Layout
 </span>
 <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-mono font-bold text-amber-200">
 {columns.filter((c) => c.visible).length}/{columns.length} Active
 </span>
 </div>
 <button
 type="button"
 onClick={() => setShowColumnModal(false)}
 className="p-1 rounded-lg text-rose-200 hover:text-white hover:bg-white/15 transition cursor-pointer"
 >
 <X className="w-4 h-4" />
 </button>
 </div>

 {/* Modal Body */}
 <div className="p-3 space-y-2.5 overflow-y-auto flex-1">
 <div className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
 <span>Check/uncheck fields to show or hide. <strong>Drag items up/down</strong> or click arrows to change column order.</span>
 </div>

 {/* Quick Presets */}
 <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
 <span className={`font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Quick Presets:</span>
 <button
 type="button"
 onClick={resetColumns}
 className={`px-2.5 py-0.5 rounded border cursor-pointer font-medium ${
   isDark ? 'border-white/20 hover:bg-white/10 text-slate-200' : 'border-slate-200 hover:bg-slate-100 text-slate-700'
 }`}
 >
 Standard (Photo Match)
 </button>
 <button
 type="button"
 onClick={() => setColumns((prev) => prev.map((c) => ({ ...c, visible: true })))}
 className={`px-2.5 py-0.5 rounded border cursor-pointer font-medium ${
   isDark ? 'border-white/20 hover:bg-white/10 text-slate-200' : 'border-slate-200 hover:bg-slate-100 text-slate-700'
 }`}
 >
 Show All Columns
 </button>
 <button
 type="button"
 onClick={() =>
 setColumns((prev) =>
 prev.map((c) => ({
 ...c,
 visible: ['tag', 'gross_wt', 'net_wt', 'purity', 'qty', 'mkg_gm'].includes(c.key),
 }))
 )
 }
 className={`px-2.5 py-0.5 rounded border cursor-pointer font-medium ${
   isDark ? 'border-white/20 hover:bg-white/10 text-slate-200' : 'border-slate-200 hover:bg-slate-100 text-slate-700'
 }`}
 >
 Compact
 </button>
 </div>

 {/* Draggable Column Items List */}
 <div className={`space-y-1 max-h-64 overflow-y-auto pr-1 border rounded-lg p-2 ${
   isDark ? 'border-white/15 bg-white/[0.03]' : 'border-slate-200 bg-slate-50'
 }`}>
 {columns.map((col, idx) => {
 const isBeingDragged = draggedModalIdx === idx;
 const isDragTarget = dragOverModalIdx === idx;

 return (
 <div
 key={col.key}
 draggable={true}
 onDragStart={(e) => {
 setDraggedModalIdx(idx);
 e.dataTransfer.setData('text/plain', String(idx));
 e.dataTransfer.effectAllowed = 'move';
 }}
 onDragOver={(e) => {
 e.preventDefault();
 e.dataTransfer.dropEffect = 'move';
 if (dragOverModalIdx !== idx) setDragOverModalIdx(idx);
 }}
 onDragLeave={() => {
 if (dragOverModalIdx === idx) setDragOverModalIdx(null);
 }}
 onDrop={(e) => {
 e.preventDefault();
 if (draggedModalIdx !== null && draggedModalIdx !== idx) {
 handleReorderModalColumns(draggedModalIdx, idx);
 }
 setDraggedModalIdx(null);
 setDragOverModalIdx(null);
 }}
 onDragEnd={() => {
 setDraggedModalIdx(null);
 setDragOverModalIdx(null);
 }}
 className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition cursor-grab active:cursor-grabbing border ${
 isBeingDragged
 ? 'opacity-40 border-dashed border-amber-500 bg-amber-500/10'
 : isDragTarget
 ? 'border-amber-500 bg-amber-500/20 ring-2 ring-amber-500'
 : col.visible
 ? isDark
   ? 'bg-slate-800 border-white/15 shadow-2xs font-semibold text-white'
   : 'bg-white border-slate-200 shadow-2xs font-semibold text-slate-900'
 : isDark
 ? 'opacity-50 hover:opacity-80 border-transparent bg-white/5'
 : 'opacity-50 hover:opacity-80 border-transparent bg-slate-100/50'
 }`}
 >
 <div className="flex items-center space-x-2.5 flex-1 min-w-0">
 <GripVertical className="w-3.5 h-3.5 text-slate-400 shrink-0 cursor-grab" />
 <input
 type="checkbox"
 checked={col.visible}
 onChange={() => toggleColumnVisibility(col.key)}
 className="rounded border-slate-300 accent-[#97144d] cursor-pointer"
 />
 <span className="truncate">
 {col.label}
 </span>
 {col.isNumeric && (
 <span className="text-[10px] font-mono text-slate-400 ml-1">123</span>
 )}
 </div>

 {/* Reorder Buttons (Move Up / Move Down) */}
 <div className="flex items-center space-x-1 shrink-0">
 <button
 type="button"
 disabled={idx === 0}
 onClick={() => moveColumn(idx, 'up')}
 className={`p-1 rounded disabled:opacity-20 cursor-pointer ${isDark ? 'hover:bg-white/10' : 'hover:bg-slate-200'}`}
 title="Move Column Up"
 >
 <ArrowUp className="w-3.5 h-3.5" />
 </button>
 <button
 type="button"
 disabled={idx === columns.length - 1}
 onClick={() => moveColumn(idx, 'down')}
 className={`p-1 rounded disabled:opacity-20 cursor-pointer ${isDark ? 'hover:bg-white/10' : 'hover:bg-slate-200'}`}
 title="Move Column Down"
 >
 <ArrowDown className="w-3.5 h-3.5" />
 </button>
 </div>
 </div>
 );
 })}
 </div>
 </div>

 {/* Modal Footer */}
 <div className={`px-4 py-2.5 border-t flex items-center justify-between shrink-0 ${
   isDark ? 'bg-[#080f1d] border-white/10' : 'bg-slate-50 border-slate-200'
 }`}>
 <button
 type="button"
 onClick={resetColumns}
 className={`px-3 py-1 text-xs flex items-center space-x-1 cursor-pointer ${
   isDark ? 'text-slate-300 hover:text-white' : 'text-slate-600 hover:text-slate-900'
 }`}
 >
 <RotateCcw className="w-3 h-3" />
 <span>Reset to Default</span>
 </button>

 <button
 type="button"
 onClick={() => setShowColumnModal(false)}
 className="px-4 py-1.5 rounded-lg text-xs font-bold bg-[#97144d] text-white hover:bg-[#831244] shadow-xs transition cursor-pointer flex items-center space-x-1"
 >
 <Check className="w-3.5 h-3.5" />
 <span>Apply & Save Layout</span>
 </button>
 </div>
 </div>
 </div>
 )}

      {/* MODAL: BARCODE ITEM PHOTO UPLOAD / CAPTURE / PREVIEW */}
      <BarcodeImageCaptureModal
        isOpen={imageModalState.isOpen}
        onClose={() => setImageModalState((s) => ({ ...s, isOpen: false }))}
        itemLabel={gridRows[imageModalState.rowIndex]?.item_name || selectedItem || 'Ornament'}
        tagNo={gridRows[imageModalState.rowIndex]?.tag || ''}
        currentImageUrl={gridRows[imageModalState.rowIndex]?.image_url}
        initialMode={imageModalState.mode}
        onSaveImage={(dataUrl) => {
          const idx = imageModalState.rowIndex;
          const targetRow = gridRows[idx];
          setGridRows((prev) =>
            prev.map((r, i) => (i === idx ? { ...r, image_url: dataUrl } : r))
          );
          if (targetRow?.tag) {
            onUpdateStockItemImage?.(targetRow.tag, dataUrl);
          }
        }}
        onDeleteImage={() => {
          const idx = imageModalState.rowIndex;
          const targetRow = gridRows[idx];
          setGridRows((prev) =>
            prev.map((r, i) => (i === idx ? { ...r, image_url: undefined } : r))
          );
          if (targetRow?.tag) {
            onUpdateStockItemImage?.(targetRow.tag, undefined);
          }
        }}
      />

      {/* MODAL: BULK THERMAL BARCODE PRINT SHEET */}
      <BulkBarcodePrintSheetModal
        isOpen={showBulkPrintModal}
        onClose={() => setShowBulkPrintModal(false)}
        tags={thermalTags.filter((t) => selectedPrintRowIds.includes(t.id))}
        companyName={companyName}
        huidLicense={huidLicense}
      />
    </div>
  );
};
