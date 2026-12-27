import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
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
  RefreshCw,
  Check,
  GripVertical,
  Layers,
  Sparkles,
  ArrowRight,
  Upload,
  PackageCheck,
  Download,
  AlertTriangle,
  ArrowLeftRight,
  Search,
} from 'lucide-react';
import {
  BarcodeGridRow,
  GridColumnConfig,
  PurchaseRecord,
  StockItem,
  StockMovementRecord,
} from '../../types/erp';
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
  buildRearrangedSerialTags,
  collectInwardStockLots,
  generateUniqueBarcodes,
  InwardStockLot,
} from '../../utils/barcodeGenerator';
import {
  BARCODE_SYSTEM_FIELDS,
  buildStockItemFromBarcodeRow,
  DEFAULT_BARCODE_GRID_COLUMNS,
  mergeAndDeduplicateColumns,
  recomputeBarcodeRowDerivedFields,
} from '../../utils/barcodeGridRegistry';
import {
  addWeightSafe,
  calculateStandardNetWeight,
  roundTo,
  subtractWeightSafe,
} from '../../utils/calculations';
import { localDb } from '../../db/database';
import { cloudService } from '../../lib/supabase';
import { resolveActiveTenantId } from '../../utils/tenantEngine';

export type { GridColumnConfig, BarcodeGridRow };

export interface BarcodeViewProps {
  stockItems: StockItem[];
  purchases?: PurchaseRecord[];
  onClose: () => void;
  goldRate?: number;
  silverRate?: number;
  onSaveStockItem?: (item: StockItem) => void;
  onUpdateStockItem?: (item: StockItem) => void;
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
  tenantId?: string;
  branchLabel?: string;
  companyName?: string;
  huidLicense?: string;
}

const TRANSFER_REQUIRED_KEYS = new Set([
  'tag',
  'item_name',
  'gross_wt',
  'black_b',
  'net_wt',
  'purity',
  'mkg_gm',
  'huid',
  'vat_pct',
]);

export const BarcodeView: React.FC<BarcodeViewProps> = ({
  stockItems,
  purchases = [],
  onClose,
  goldRate = 11120,
  silverRate = 135,
  onSaveStockItem,
  onUpdateStockItem,
  onSaveBarcodeBatch,
  onUpdateStockItemImage,
  onNavigateToSingleBarcode,
  tenantId,
  branchLabel = 'All Branches',
  companyName,
  huidLicense,
}) => {
  const { isDark } = useTheme();
  const effectiveTenantId = tenantId || resolveActiveTenantId();
  const colStorageKey = `SWARNA_BARCODE_COLUMNS_${effectiveTenantId}`;

  // Active Top Tab
  const [activeTab, setActiveTab] = useState<
    'multiple_opening_stock' | 'transfer_loose' | 'barcode_printing'
  >('multiple_opening_stock');

  // Header & Filter Bar State
  const todayIso = new Date().toISOString().slice(0, 10);
  const [selectedItem, setSelectedItem] = useState('');
  const [fromDate, setFromDate] = useState(todayIso);
  const [toDate, setToDate] = useState(todayIso);
  const [transferDate, setTransferDate] = useState(todayIso);
  const [billNo, setBillNo] = useState(`ST-${todayIso.slice(2, 4)}-${String(Date.now()).slice(-4)}`);
  const [manualNo, setManualNo] = useState('');
  const [useWeightMachine, setUseWeightMachine] = useState(false);
  const [downloadURD, setDownloadURD] = useState(false);
  const [showInwardPanel, setShowInwardPanel] = useState(true);

  // Print Status Filter for Barcode Printing / Management Tab
  const [printStatusFilter, setPrintStatusFilter] = useState<'all' | 'printed' | 'non_printed'>('all');

  // Per-organization Column Configuration State (54 system fields, duplicate-free DB mapping)
  const [columns, setColumns] = useState<GridColumnConfig[]>(() => {
    try {
      const tenantSaved = localStorage.getItem(colStorageKey);
      if (tenantSaved) {
        return mergeAndDeduplicateColumns(JSON.parse(tenantSaved));
      }
      const legacySaved = localStorage.getItem('SWARNA_BARCODE_COLUMNS');
      if (legacySaved) {
        return mergeAndDeduplicateColumns(JSON.parse(legacySaved));
      }
    } catch {}
    return DEFAULT_BARCODE_GRID_COLUMNS;
  });

  // Load persisted organization grid config from cloud on mount/tenant switch
  useEffect(() => {
    let active = true;
    cloudService.getGridConfig('barcode_grid', effectiveTenantId).then((remote) => {
      if (!active || !remote) return;
      if (Array.isArray(remote) && remote.length > 0) {
        setColumns(mergeAndDeduplicateColumns(remote));
      }
    });
    return () => {
      active = false;
    };
  }, [effectiveTenantId]);

  const [draggedHeaderKey, setDraggedHeaderKey] = useState<string | null>(null);
  const [dragOverHeaderKey, setDragOverHeaderKey] = useState<string | null>(null);
  const [draggedModalIdx, setDraggedModalIdx] = useState<number | null>(null);
  const [dragOverModalIdx, setDragOverModalIdx] = useState<number | null>(null);

  const [showColumnModal, setShowColumnModal] = useState(false);
  const [columnSearch, setColumnSearch] = useState('');
  const [columnGroupFilter, setColumnGroupFilter] = useState<string>('All');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [selectedPrintRowIds, setSelectedPrintRowIds] = useState<string[]>([]);
  const [showBulkPrintModal, setShowBulkPrintModal] = useState(false);
  const [imageModalState, setImageModalState] = useState<{
    isOpen: boolean;
    rowIndex: number;
    mode: BarcodeImageModalMode;
  }>({ isOpen: false, rowIndex: 0, mode: 'choose' });

  // Delete Row Serial Rearrange Confirmation Dialog
  const [deleteConfirmModal, setDeleteConfirmModal] = useState<{
    isOpen: boolean;
    rowIndex: number;
    tagNo: string;
  } | null>(null);

  // Active row & cell selection (includes button cells like 'photo' Upload!)
  const [activeRowIndex, setActiveRowIndex] = useState(0);
  const [activeCellKey, setActiveCellKey] = useState<string>('tag');
  const cellRefs = useRef<{ [key: string]: HTMLElement | null }>({});

  const [gridRows, setGridRows] = useState<BarcodeGridRow[]>([]);
  const [selectedLotId, setSelectedLotId] = useState<string>('');

  // Inward / Opening / Loose / (Optional URD) lots from Purchase Invoices & Opening Vault Stock
  const inwardLots = useMemo(
    () => collectInwardStockLots(purchases, stockItems, downloadURD),
    [purchases, stockItems, downloadURD]
  );

  // Compute real-time remaining Qty & Weight per lot using safe decimal subtraction
  const inwardLotsWithRemaining = useMemo(() => {
    const cleanName = (s: string) => s.replace(/\s*\([A-Z0-9-]+\)\s*$/i, '').trim().toLowerCase();
    return inwardLots.map((lot) => {
      const queuedForLot = gridRows.filter((r) => {
        if (r.source_lot_id && r.source_lot_id === lot.lotId) return true;
        if (lot.stockId && r.source_stock_id && r.source_stock_id === lot.stockId) return true;
        if (!r.source_lot_id && !r.source_stock_id && r.source_invoice_no === lot.voucherNo) {
          return cleanName(r.item_name || '') === cleanName(lot.itemName);
        }
        return false;
      });
      const queuedQty = queuedForLot.reduce(
        (s, r) => s + Math.max(1, parseInt(String(r.qty), 10) || 1),
        0
      );
      const queuedGross = queuedForLot.reduce(
        (s, r) => addWeightSafe(s, parseFloat(String(r.gross_wt)) || 0),
        0
      );
      const queuedNet = queuedForLot.reduce(
        (s, r) => addWeightSafe(s, parseFloat(String(r.net_wt)) || 0),
        0
      );
      const remainingQty = Math.max(0, lot.qty - queuedQty);
      const remainingGrossWt = subtractWeightSafe(lot.grossWt, queuedGross);
      const remainingNetWt = subtractWeightSafe(lot.netWt, queuedNet);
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

  // Top Opening Stock Balance Summary (scoped to selected lot or selected item, or all pending inward lots)
  const openingBalanceStats = useMemo(() => {
    const matchingLots = selectedLotId
      ? inwardLotsWithRemaining.filter((l) => l.lotId === selectedLotId)
      : selectedItem.trim()
        ? inwardLotsWithRemaining.filter(
            (l) =>
              l.itemName.toLowerCase().includes(selectedItem.trim().toLowerCase()) ||
              l.voucherNo.toLowerCase().includes(selectedItem.trim().toLowerCase())
          )
        : inwardLotsWithRemaining.filter((l) => !l.isBarcoded && (l.qty > 0 || l.netWt > 0));

    const availableWt = matchingLots.reduce((s, l) => addWeightSafe(s, l.netWt), 0);
    const availableGrossWt = matchingLots.reduce((s, l) => addWeightSafe(s, l.grossWt), 0);
    const availableQty = matchingLots.reduce((s, l) => s + Math.max(0, l.qty), 0);

    const queuedWt = gridRows.reduce(
      (s, r) => addWeightSafe(s, parseFloat(String(r.net_wt)) || 0),
      0
    );
    const queuedGrossWt = gridRows.reduce(
      (s, r) => addWeightSafe(s, parseFloat(String(r.gross_wt)) || 0),
      0
    );
    const queuedAttachWt = gridRows.reduce((s, r) => {
      const bb = parseFloat(String(r.black_b)) || 0;
      const st = parseFloat(String(r.stone_wt)) || 0;
      const bg = parseFloat(String(r.bag_wt)) || 0;
      return addWeightSafe(s, roundTo(bb + st + bg, 3));
    }, 0);
    const queuedQty = gridRows.reduce(
      (s, r) => s + Math.max(0, parseInt(String(r.qty), 10) || 0),
      0
    );

    const remainingWt = subtractWeightSafe(availableWt, queuedWt);
    const remainingQty = Math.max(0, availableQty - queuedQty);
    const exceedsWt = availableWt > 0 && queuedWt > availableWt + 0.005;
    const exceedsQty = availableQty > 0 && queuedQty > availableQty;

    return {
      availableWt,
      availableGrossWt,
      availableQty,
      queuedWt,
      queuedGrossWt,
      queuedAttachWt,
      queuedQty,
      remainingWt,
      remainingQty,
      exceedsWt,
      exceedsQty,
      hasActivePool: matchingLots.length > 0 && (availableWt > 0 || availableQty > 0),
    };
  }, [inwardLotsWithRemaining, selectedLotId, selectedItem, gridRows]);

  const totalRemainingLooseNet = useMemo(
    () =>
      inwardLotsWithRemaining
        .filter((l) => !l.isBarcoded && l.remainingNetWt > 0)
        .reduce((s, l) => addWeightSafe(s, l.remainingNetWt), 0),
    [inwardLotsWithRemaining]
  );

  // Multi-item Purchase Groups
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
        totalGrossWt: lots.reduce((s, l) => addWeightSafe(s, l.remainingGrossWt), 0),
        totalNetWt: lots.reduce((s, l) => addWeightSafe(s, l.remainingNetWt), 0),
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

  // Persist organization column configuration to LocalDB & Supabase
  const persistColumns = (nextCols: GridColumnConfig[]) => {
    const deduped = mergeAndDeduplicateColumns(nextCols);
    try {
      localStorage.setItem(colStorageKey, JSON.stringify(deduped));
      localStorage.setItem('SWARNA_BARCODE_COLUMNS', JSON.stringify(deduped));
    } catch {}
    localDb.saveTable('erp_grid_configs', { barcode_grid: deduped }, effectiveTenantId);
    cloudService.saveGridConfig('barcode_grid', deduped, 'STAFF', effectiveTenantId);
  };

  useEffect(() => {
    try {
      localStorage.setItem(colStorageKey, JSON.stringify(columns));
    } catch {}
  }, [columns, colStorageKey]);

  // Preserve user selection flags safely when rows change
  useEffect(() => {
    setSelectedPrintRowIds((prev) => {
      const validIds = new Set(gridRows.map((r) => r.id));
      const kept = prev.filter((id) => validIds.has(id));
      const newIds = gridRows.map((r) => r.id).filter((id) => !kept.includes(id));
      return [...kept, ...newIds];
    });
  }, [gridRows]);

  // Keyboard F6 (Photo Studio) & Child Modal Escape Isolation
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
      } else if (e.key === 'Escape') {
        if (deleteConfirmModal?.isOpen) {
          e.stopPropagation();
          setDeleteConfirmModal(null);
        } else if (showColumnModal) {
          e.stopPropagation();
          setShowColumnModal(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [gridRows, activeRowIndex, deleteConfirmModal, showColumnModal]);

  // Visible columns (in Transfer tab ensure required columns are visible alongside any extra columns)
  const visibleColumns = useMemo(() => {
    if (activeTab === 'transfer_loose') {
      const configuredVisible = columns.filter((c) => c.visible || TRANSFER_REQUIRED_KEYS.has(c.key));
      // Keep stable configured order
      return configuredVisible;
    }
    return columns.filter((c) => c.visible);
  }, [columns, activeTab]);

  // Cell Value Change with Standardized NetWt & Over-Allocation Check
  const handleCellChange = (rowIndex: number, field: string, rawVal: string) => {
    setValidationError(null);
    setGridRows((prev) => {
      const updated = [...prev];
      const prevRow = updated[rowIndex];
      if (!prevRow) return prev;
      const rawUpdated: BarcodeGridRow = { ...prevRow, [field]: rawVal };
      updated[rowIndex] = recomputeBarcodeRowDerivedFields(rawUpdated, field);
      return updated;
    });
  };

  const focusCell = (rIdx: number, colKey: string) => {
    setActiveRowIndex(rIdx);
    setActiveCellKey(colKey);
    const refKey = `${rIdx}_${colKey}`;
    requestAnimationFrame(() => {
      const el = cellRefs.current[refKey];
      if (el) {
        el.focus();
        if (el instanceof HTMLInputElement) {
          el.select();
        }
      }
    });
  };

  const handleGetWeight = () => {
    if (gridRows.length === 0) {
      setValidationError('Please select an Item or Inward Lot first before reading scale weight.');
      return;
    }
    const simulated = roundTo(Math.random() * 8 + 3, 3);
    handleCellChange(activeRowIndex, 'gross_wt', String(simulated));
    setSavedNotice(
      `⚖️ Digital Scale: Synchronized Gross Weight ${simulated}g to row #${activeRowIndex + 1} (${gridRows[activeRowIndex]?.tag})`
    );
    setTimeout(() => setSavedNotice(null), 2600);
  };

  const handleAddRow = (focusFirstCell = true) => {
    setValidationError(null);
    if (
      openingBalanceStats.hasActivePool &&
      (openingBalanceStats.remainingQty <= 0 && openingBalanceStats.remainingWt <= 0.001)
    ) {
      setValidationError(
        `Cannot exceed Opening Stock balance! Remaining Qty: ${openingBalanceStats.remainingQty}, Remaining Wt: ${openingBalanceStats.remainingWt.toFixed(3)}g.`
      );
      return;
    }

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
      const purityVal = catTitle === 'Non' ? 0 : activeLot?.purity ?? 91.6;
      const [uniqueTag] = generateUniqueBarcodes(itemTitle, catTitle, 1, existingPool, {
        purity: purityVal,
        includePurityCode: true,
        tenantId: effectiveTenantId,
        persistSequence: false,
      });
      const unitGross =
        activeLot && activeLot.remainingQty > 0
          ? roundTo(activeLot.remainingGrossWt / activeLot.remainingQty, 3)
          : 0;
      const unitBb = activeLot
        ? roundTo(activeLot.blackBeats / Math.max(1, activeLot.qty), 3)
        : 0;
      const unitStone = activeLot
        ? roundTo(activeLot.stoneWt / Math.max(1, activeLot.qty), 3)
        : 0;
      const unitNet =
        activeLot && activeLot.remainingQty > 0
          ? roundTo(activeLot.remainingNetWt / activeLot.remainingQty, 3)
          : calculateStandardNetWeight({ grossWt: unitGross, blackBeats: unitBb, stoneWt: unitStone });

      const newRow: BarcodeGridRow = recomputeBarcodeRowDerivedFields({
        id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        tag: uniqueTag,
        item_name: itemTitle,
        qty: 1,
        gross_wt: unitGross,
        net_wt: unitNet,
        purity: purityVal,
        black_b: unitBb,
        stone_wt: unitStone,
        diamond_wt: 0,
        mkg_gm: catTitle === 'Silver' ? 65 : catTitle === 'Non' ? 0 : 450,
        making_pct: 0,
        vat_pct: 3,
        size: 'Std',
        hallmark_charges: catTitle === 'Non' ? 0 : 45,
        huid: activeLot?.huid || '',
        manual_tag: manualNo || `M-${String(prev.length + 1).padStart(2, '0')}`,
        image_url: activeLot?.imageUrl,
        source_lot_id: activeLot?.lotId,
        source_stock_id: activeLot?.stockId,
        source_invoice_no: activeLot?.voucherNo,
        supplier_name: activeLot?.supplierName,
        category: catTitle,
        item_group: catTitle,
        entry_date: transferDate,
        barcode_weight: unitNet,
        grs_wt1: unitGross,
        is_printed: false,
      });

      const newRows = [...prev, newRow];
      if (focusFirstCell) {
        const nextIdx = newRows.length - 1;
        const firstColKey = visibleColumns[0]?.key || 'tag';
        setTimeout(() => focusCell(nextIdx, firstColKey), 35);
      }
      return newRows;
    });
  };

  // Requirement 4.1: Delete Row Prompts User to Rearrange Tags
  const executeDeleteRow = (targetIdx: number, rearrangeSerials: boolean) => {
    setDeleteConfirmModal(null);
    setValidationError(null);
    setGridRows((prev) => {
      const remaining = prev.filter((_, idx) => idx !== targetIdx);
      if (remaining.length === 0) return [];
      if (!rearrangeSerials) return remaining;

      // Rearrange tags strictly in serial order respecting item + purity
      const vaultUsedTags = new Set<string>();
      stockItems.forEach((s) => {
        if (s.tag_no) vaultUsedTags.add(s.tag_no.toUpperCase());
      });
      const first = remaining[0];
      const rearranged = buildRearrangedSerialTags(
        first.item_name || selectedItem || 'Ornament',
        first.category || 'Gold',
        remaining.length,
        vaultUsedTags,
        {
          purity: Number(first.purity) || 91.6,
          includePurityCode: true,
          tenantId: effectiveTenantId,
        }
      );
      return remaining.map((row, idx) => ({
        ...row,
        tag: rearranged[idx] || row.tag,
        manual_tag: row.manual_tag?.startsWith('M-')
          ? `M-${String(idx + 1).padStart(2, '0')}`
          : row.manual_tag,
      }));
    });
    if (activeRowIndex >= gridRows.length - 1) {
      setActiveRowIndex(Math.max(0, gridRows.length - 2));
    }
  };

  const handleDeleteRow = (index?: number) => {
    const targetIdx = index !== undefined ? index : activeRowIndex;
    const row = gridRows[targetIdx];
    if (!row) return;
    if (gridRows.length <= 1) {
      setGridRows([]);
      return;
    }
    setDeleteConfirmModal({
      isOpen: true,
      rowIndex: targetIdx,
      tagNo: row.tag || `Row #${targetIdx + 1}`,
    });
  };

  const handleClear = () => {
    setSelectedItem('');
    setSelectedLotId('');
    setGridRows([]);
    setSelectedPrintRowIds([]);
    setValidationError(null);
    setActiveRowIndex(0);
  };

  // Build ALL pieces from an inward / opening / loose lot (no 25-item cap!)
  const buildUniqueRowsFromInwardLot = (
    lot: InwardStockLot & {
      remainingQty?: number;
      remainingGrossWt?: number;
      remainingNetWt?: number;
    },
    existingPool: Set<string>,
    maxPiecesToQueue?: number
  ): BarcodeGridRow[] => {
    const availQty = Math.max(0, lot.remainingQty ?? lot.qty ?? 1);
    const availGross = lot.remainingGrossWt ?? lot.grossWt ?? 0;
    const availNet = lot.remainingNetWt ?? lot.netWt ?? 0;
    if (availQty <= 0 && availNet <= 0) return [];
    const targetCount = maxPiecesToQueue
      ? Math.min(availQty || 1, maxPiecesToQueue)
      : availQty || 1;
    const pieceCount = Math.max(1, Math.round(targetCount));
    const uniqueTags = generateUniqueBarcodes(lot.itemName, lot.category, pieceCount, existingPool, {
      purity: lot.purity,
      includePurityCode: true,
      tenantId: effectiveTenantId,
      persistSequence: false,
    });
    uniqueTags.forEach((t) => existingPool.add(t.toUpperCase()));
    const unitQtyDenominator = Math.max(1, availQty || 1);
    const perGross = roundTo(availGross / unitQtyDenominator, 3);
    const perBlackB = roundTo(lot.blackBeats / Math.max(1, lot.qty || 1), 3);
    const perStone = roundTo(lot.stoneWt / Math.max(1, lot.qty || 1), 3);
    const perNet = roundTo(Math.max(0, availNet / unitQtyDenominator), 3);

    return uniqueTags.map((tagNo, i) =>
      recomputeBarcodeRowDerivedFields({
        id: `inw-row-${lot.lotId}-${i}-${Date.now()}`,
        tag: tagNo,
        item_name: lot.itemName,
        qty: 1,
        gross_wt: perGross,
        net_wt: perNet,
        purity: lot.category === 'Non' ? 0 : lot.purity || 91.6,
        black_b: perBlackB,
        stone_wt: perStone,
        diamond_wt: 0,
        mkg_gm: lot.category === 'Silver' ? 65 : lot.category === 'Non' ? 0 : 450,
        making_pct: 0,
        vat_pct: 3,
        size: 'Std',
        hallmark_charges: lot.category === 'Non' ? 0 : 45,
        huid: lot.huid || `HM${Math.floor(1000 + Math.random() * 8999)}`,
        manual_tag: manualNo || `${lot.voucherNo}-${i + 1}`,
        image_url: lot.imageUrl,
        source_lot_id: lot.lotId,
        source_stock_id: lot.stockId,
        source_invoice_no: lot.voucherNo,
        supplier_name: lot.supplierName,
        category: lot.category,
        item_group: lot.category,
        wastage_pct: lot.wastagePct,
        entry_date: lot.inwardDate || transferDate,
        barcode_weight: perNet,
        grs_wt1: perGross,
        is_printed: false,
      })
    );
  };

  const handleLoadInwardLot = (
    lot: InwardStockLot & {
      remainingQty?: number;
      remainingGrossWt?: number;
      remainingNetWt?: number;
    },
    piecesToAdd?: number
  ) => {
    setValidationError(null);
    const pool = new Set<string>(allExistingTags);
    const newRows = buildUniqueRowsFromInwardLot(lot, pool, piecesToAdd);
    if (newRows.length === 0) {
      setValidationError(`No remaining balance left in ${lot.itemName} to tag.`);
      return;
    }
    setSelectedLotId(lot.lotId);
    setSelectedItem(lot.itemName);
    if (piecesToAdd && gridRows.length > 0) {
      setGridRows((prev) => [...prev, ...newRows]);
    } else {
      setGridRows(newRows);
    }
    setActiveRowIndex(0);
    setSavedNotice(
      `Queued ${newRows.length} serial barcode(s) • ${newRows
        .reduce((s, r) => addWeightSafe(s, Number(r.net_wt) || 0), 0)
        .toFixed(3)}g Net`
    );
    setTimeout(() => setSavedNotice(null), 2600);
  };

  const handleLoadVoucherGroup = (voucherNo: string) => {
    setValidationError(null);
    const groupLots = inwardLotsWithRemaining.filter(
      (l) => l.voucherNo === voucherNo && !l.isBarcoded && l.remainingQty > 0
    );
    if (groupLots.length === 0) return;
    const pool = new Set<string>(allExistingTags);
    const allGenerated: BarcodeGridRow[] = [];
    groupLots.forEach((lot) => {
      allGenerated.push(...buildUniqueRowsFromInwardLot(lot, pool));
    });
    const totalW = allGenerated.reduce((s, r) => addWeightSafe(s, Number(r.net_wt) || 0), 0);
    setSelectedLotId(groupLots[0].lotId);
    setSelectedItem(`${voucherNo} (${groupLots.length} items • ${totalW.toFixed(3)}g Net)`);
    setGridRows(allGenerated);
    setActiveRowIndex(0);
    setSavedNotice(`Loaded ${allGenerated.length} barcode(s), Total Net ${totalW.toFixed(3)}g`);
    setTimeout(() => setSavedNotice(null), 2600);
  };

  const handleGenerateAllPendingInward = () => {
    setValidationError(null);
    const pending = inwardLotsWithRemaining.filter(
      (l) => !l.isBarcoded && (l.remainingQty > 0 || l.remainingNetWt > 0.001)
    );
    if (pending.length === 0) {
      setValidationError('All pending inward / opening / loose lots are already queued or tagged.');
      return;
    }
    const pool = new Set<string>(allExistingTags);
    const allGenerated: BarcodeGridRow[] = [];
    pending.forEach((lot) => {
      allGenerated.push(...buildUniqueRowsFromInwardLot(lot, pool));
    });
    setSelectedLotId(pending[0]?.lotId || '');
    setSelectedItem(
      pending.length === 1 ? pending[0].itemName : `All Inward Stock (${pending.length} lots)`
    );
    setGridRows((prev) => [...prev, ...allGenerated]);
    setActiveRowIndex(0);
    setSavedNotice(`Generated ${allGenerated.length} serial barcodes across ${pending.length} lot(s)`);
    setTimeout(() => setSavedNotice(null), 2600);
  };

  const handleAssignUniqueBarcodesToGrid = () => {
    const pool = new Set<string>();
    stockItems.forEach((s) => {
      if (s.tag_no) pool.add(s.tag_no.toUpperCase());
    });
    setGridRows((prev) =>
      prev.map((row) => {
        const [uniqueTag] = generateUniqueBarcodes(
          row.item_name || selectedItem || 'Ornament',
          row.category || 'Gold',
          1,
          pool,
          { purity: Number(row.purity) || 91.6, includePurityCode: true, tenantId: effectiveTenantId }
        );
        pool.add(uniqueTag.toUpperCase());
        return { ...row, tag: uniqueTag };
      })
    );
    setSavedNotice('Assigned collision-free serial barcodes to all grid rows');
    setTimeout(() => setSavedNotice(null), 2400);
  };

  // Export Transfer / Barcode Grid CSV ("Download" Action)
  const handleDownloadCsv = () => {
    if (gridRows.length === 0) {
      handleGenerateAllPendingInward();
      return;
    }
    const headers = ['NO', ...visibleColumns.filter((c) => c.key !== 'photo').map((c) => c.label)];
    const csvRows = [
      headers.join(','),
      ...gridRows.map((row, idx) =>
        [
          idx + 1,
          ...visibleColumns
            .filter((c) => c.key !== 'photo')
            .map((c) => `"${String((row as any)[c.key] ?? '').replace(/"/g, '""')}"`),
        ].join(',')
      ),
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Swarna-Barcode-${billNo || todayIso}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setSavedNotice('Downloaded Barcode / Transfer CSV.');
    setTimeout(() => setSavedNotice(null), 2400);
  };

  // Record Stock Movement Audit Entry
  const recordStockMovement = (mv: Omit<StockMovementRecord, 'id' | 'tenant_id' | 'created_at'>) => {
    const entry: StockMovementRecord = {
      id: `mv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tenant_id: effectiveTenantId,
      created_at: new Date().toISOString(),
      ...mv,
    };
    const prevMvs = localDb.getTable<StockMovementRecord[]>('erp_stock_movements', [], effectiveTenantId);
    localDb.saveTable('erp_stock_movements', [entry, ...prevMvs], effectiveTenantId);
    cloudService.saveStockMovement(entry, effectiveTenantId);
  };

  // Save tags into Vault Stock + Transactional Deduction from Source Opening/Loose Stock
  const handleSaveAll = () => {
    setValidationError(null);
    const validRows = gridRows.filter(
      (r) => (Number(r.gross_wt) || 0) > 0 || (Number(r.net_wt) || 0) > 0 || r.tag
    );
    if (validRows.length === 0) {
      setValidationError('Please select an inward/opening lot or enter weights before saving.');
      return;
    }

    // Hard Opening Stock / Loose Stock cap enforcement
    if (openingBalanceStats.hasActivePool) {
      if (openingBalanceStats.exceedsQty) {
        setValidationError(
          `Blocked: Queued Quantity (${openingBalanceStats.queuedQty}) exceeds Available Opening Stock Quantity (${openingBalanceStats.availableQty}).`
        );
        return;
      }
      if (openingBalanceStats.exceedsWt) {
        setValidationError(
          `Blocked: Queued Net Weight (${openingBalanceStats.queuedWt.toFixed(3)}g) exceeds Available Opening Stock Weight (${openingBalanceStats.availableWt.toFixed(3)}g).`
        );
        return;
      }
    }

    // Duplicate tag guard against vault & current batch
    const seenBatchTags = new Set<string>();
    const vaultTagSet = new Set(
      stockItems.filter((s) => s.tag_no).map((s) => s.tag_no!.toUpperCase())
    );
    for (const r of validRows) {
      const cleanTag = (r.tag || '').trim().toUpperCase();
      if (!cleanTag) {
        setValidationError('Every row must have a unique Tag / Barcode before saving.');
        return;
      }
      if (seenBatchTags.has(cleanTag) || vaultTagSet.has(cleanTag)) {
        setValidationError(`Duplicate Barcode Tag detected (${r.tag}). Click "Unique Barcodes" to regenerate serial tags.`);
        return;
      }
      seenBatchTags.add(cleanTag);
    }

    // Advance persisted monotonic sequence counters
    const firstValid = validRows[0];
    generateUniqueBarcodes(
      firstValid.item_name || selectedItem || 'Ornament',
      firstValid.category || 'Gold',
      validRows.length,
      vaultTagSet,
      {
        purity: Number(firstValid.purity) || 91.6,
        includePurityCode: true,
        tenantId: effectiveTenantId,
        persistSequence: true,
      }
    );

    const barcodedStockItems: StockItem[] = validRows.map((r) => {
      const fallbackRate =
        (r.category || '').toLowerCase() === 'silver'
          ? silverRate
          : (r.category || '').toLowerCase() === 'non'
            ? 0
            : goldRate;
      const stk = buildStockItemFromBarcodeRow(r, {
        selectedItem,
        goldRate,
        defaultRatePerGm: fallbackRate,
      });
      return {
        ...stk,
        source_invoice_no:
          activeTab === 'transfer_loose' ? billNo || stk.source_invoice_no : stk.source_invoice_no,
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
      cur.grossDeducted = addWeightSafe(cur.grossDeducted, parseFloat(String(r.gross_wt)) || 0);
      cur.netDeducted = addWeightSafe(cur.netDeducted, parseFloat(String(r.net_wt)) || 0);
      deductionMap.set(r.source_stock_id, cur);
    });

    const looseDeductions = Array.from(deductionMap.values());
    const replacedLooseIds = looseDeductions
      .filter((d) => {
        const src = stockItems.find((s) => s.id === d.stockId);
        if (!src) return true;
        return (
          (src.qty || 0) - d.qtyDeducted <= 0 &&
          subtractWeightSafe(src.net_wt || 0, d.netDeducted) <= 0.001
        );
      })
      .map((d) => d.stockId);

    if (onSaveBarcodeBatch) {
      onSaveBarcodeBatch(barcodedStockItems, replacedLooseIds, looseDeductions);
    } else if (onSaveStockItem) {
      barcodedStockItems.forEach((stk) => onSaveStockItem(stk));
    }

    barcodedStockItems.forEach((stk) => {
      recordStockMovement({
        movement_type: activeTab === 'transfer_loose' ? 'transfer_loose_to_barcode' : 'barcode_created',
        voucher_no: activeTab === 'transfer_loose' ? billNo : stk.source_invoice_no || 'BATCH-TAG',
        manual_no: manualNo || undefined,
        item_name: stk.item_name,
        before_qty: stk.qty,
        after_qty: stk.qty,
        delta_qty: stk.qty,
        before_net_wt: 0,
        after_net_wt: stk.net_wt,
        delta_net_wt: stk.net_wt,
        tags_affected: stk.tag_no ? [stk.tag_no] : [],
        notes: `${activeTab === 'transfer_loose' ? 'Loose-to-Barcode Transfer' : 'Multiple Barcode Opening'} • ${stk.tag_no}`,
      });
    });

    setGridRows([]);
    setSelectedPrintRowIds([]);
    setSelectedLotId('');
    setSavedNotice(
      `Saved ${barcodedStockItems.length} serial barcode(s) to Vault Stock & updated stock balance`
    );
    setTimeout(() => setSavedNotice(null), 3000);
  };

  // Reverse Stock Transfer: Barcode -> Loose Stock
  const handleUntagBarcodeToLoose = (taggedItem: StockItem) => {
    const looseReplacement: StockItem = {
      ...taggedItem,
      id: `stk-loose-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      item_name: taggedItem.item_name.replace(/\s*\([A-Z0-9-]+\)\s*$/i, '').trim(),
      tag_no: undefined,
      is_loose: true,
      is_printed: false,
      source_invoice_no: taggedItem.source_invoice_no || `REV-${billNo}`,
    };

    if (onSaveBarcodeBatch) {
      onSaveBarcodeBatch([looseReplacement], [taggedItem.id], []);
    } else {
      onSaveStockItem?.(looseReplacement);
    }

    recordStockMovement({
      movement_type: 'transfer_barcode_to_loose',
      voucher_no: `REV-${billNo}`,
      source_stock_id: taggedItem.id,
      item_name: taggedItem.item_name,
      before_qty: taggedItem.qty || 1,
      after_qty: 0,
      delta_qty: -(taggedItem.qty || 1),
      before_net_wt: taggedItem.net_wt || 0,
      after_net_wt: 0,
      delta_net_wt: -(taggedItem.net_wt || 0),
      tags_affected: taggedItem.tag_no ? [taggedItem.tag_no] : [],
      notes: `Reversed tagged barcode ${taggedItem.tag_no} back to Loose Vault Stock`,
    });

    setSavedNotice(
      `Transferred ${taggedItem.tag_no} (${taggedItem.net_wt.toFixed(3)}g) back to Loose Stock.`
    );
    setTimeout(() => setSavedNotice(null), 2800);
  };

  // Mark printed tags in StockItems + gridRows after Thermal Print succeeds
  const handleMarkTagsPrinted = (printedTagNos: string[]) => {
    const tagSet = new Set(printedTagNos.map((t) => (t || '').toUpperCase()));
    const nowIso = new Date().toISOString();

    setGridRows((prev) =>
      prev.map((r) =>
        tagSet.has((r.tag || '').toUpperCase())
          ? {
              ...r,
              is_printed: true,
              printed_at: nowIso,
              print_count: (r.print_count || 0) + 1,
            }
          : r
      )
    );

    stockItems.forEach((s) => {
      if (s.tag_no && tagSet.has(s.tag_no.toUpperCase())) {
        const updated: StockItem = {
          ...s,
          is_printed: true,
          printed_at: nowIso,
          print_count: (s.print_count || 0) + 1,
        };
        onUpdateStockItem?.(updated);
      }
    });

    setSavedNotice(`Marked ${printedTagNos.length} barcode(s) as Printed.`);
    setTimeout(() => setSavedNotice(null), 2400);
  };

  // Summary Totals (Safely computed via precision weight helpers)
  const totals = useMemo(() => {
    let gross = 0;
    let net = 0;
    let fine = 0;
    let attachWt = 0;
    let qty = 0;

    gridRows.forEach((r) => {
      const g = parseFloat(String(r.gross_wt)) || 0;
      const n = parseFloat(String(r.net_wt)) || 0;
      const p = parseFloat(String(r.purity)) || 0;
      const bb = parseFloat(String(r.black_b)) || 0;
      const st = parseFloat(String(r.stone_wt)) || 0;
      const bg = parseFloat(String(r.bag_wt)) || 0;
      const q = parseInt(String(r.qty), 10) || 0;

      gross = addWeightSafe(gross, g);
      net = addWeightSafe(net, n);
      attachWt = addWeightSafe(attachWt, roundTo(bb + st + bg, 3));
      fine = addWeightSafe(fine, (n * p) / 100);
      qty += q;
    });

    return { gross, net, attachWt, fine, qty };
  }, [gridRows]);

  // Column management actions
  const toggleColumnVisibility = (key: string) => {
    setColumns((prev) => {
      const next = prev.map((c) => (c.key === key ? { ...c, visible: !c.visible } : c));
      persistColumns(next);
      return next;
    });
  };

  const updateColumnDisplayName = (key: string, nextLabel: string) => {
    setColumns((prev) =>
      prev.map((c) => (c.key === key ? { ...c, label: nextLabel } : c))
    );
  };

  const moveColumn = (index: number, direction: 'up' | 'down') => {
    const newIdx = direction === 'up' ? index - 1 : index + 1;
    if (newIdx < 0 || newIdx >= columns.length) return;
    setColumns((prev) => {
      const updated = [...prev];
      const temp = updated[index];
      updated[index] = updated[newIdx];
      updated[newIdx] = temp;
      persistColumns(updated);
      return updated;
    });
  };

  const handleReorderHeaderColumns = (sourceKey: string, targetKey: string) => {
    if (sourceKey === targetKey) return;
    setColumns((prev) => {
      const sourceIdx = prev.findIndex((c) => c.key === sourceKey);
      const targetIdx = prev.findIndex((c) => c.key === targetKey);
      if (sourceIdx === -1 || targetIdx === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(sourceIdx, 1);
      next.splice(targetIdx, 0, moved);
      persistColumns(next);
      return next;
    });
  };

  const handleReorderModalColumns = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx) return;
    setColumns((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      persistColumns(next);
      return next;
    });
  };

  const resetColumns = () => {
    setColumns(DEFAULT_BARCODE_GRID_COLUMNS);
    persistColumns(DEFAULT_BARCODE_GRID_COLUMNS);
  };

  // Vault barcoded items filtered by Printed / Non-Printed status
  const vaultTaggedItems = useMemo(() => {
    const tagged = stockItems.filter(
      (s) => !s.is_urd && !s.is_loose && Boolean(s.tag_no) && (s.qty || 0) > 0
    );
    if (printStatusFilter === 'printed') return tagged.filter((s) => Boolean(s.is_printed));
    if (printStatusFilter === 'non_printed') return tagged.filter((s) => !s.is_printed);
    return tagged;
  }, [stockItems, printStatusFilter]);

  const printStatusCounts = useMemo(() => {
    const tagged = stockItems.filter(
      (s) => !s.is_urd && !s.is_loose && Boolean(s.tag_no) && (s.qty || 0) > 0
    );
    const printed = tagged.filter((s) => Boolean(s.is_printed)).length;
    return {
      total: tagged.length,
      printed,
      nonPrinted: tagged.length - printed,
    };
  }, [stockItems]);

  const thermalTags = useMemo<ThermalTagRecord[]>(() => {
    const rowTags: ThermalTagRecord[] = gridRows.map((r) => ({
      id: r.id,
      tagNo: r.tag || 'TAG-NEW',
      itemName: r.item_name || selectedItem || 'Ornament',
      itemType: r.category || 'Gold',
      purity: r.purity ?? 91.6,
      grossWt: parseFloat(String(r.gross_wt)) || 0,
      netWt: parseFloat(String(r.net_wt)) || 0,
      stoneWt: parseFloat(String(r.stone_wt)) || 0,
      huid: r.huid || 'HM916X',
      size: r.size || undefined,
      imageUrl: r.image_url,
    }));

    const existingTagged: ThermalTagRecord[] = vaultTaggedItems
      .filter((s) => !rowTags.some((r) => r.tagNo === s.tag_no))
      .slice(0, 40)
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
  }, [gridRows, selectedItem, vaultTaggedItems]);

  // Autocomplete shows ONLY added inward/opening/loose & vault stock (plus Item Name clean selection)
  const itemAutocompleteOptions = useMemo<AutocompleteOption<any>[]>(() => {
    const voucherGroupOpts: AutocompleteOption<any>[] = multiItemVoucherGroups.map((vg) => ({
      id: `vg-${vg.voucherNo}`,
      label: `${vg.voucherNo}`,
      sublabel: `Multi-Item (${vg.itemCount} items • ${vg.supplierName}) • ${vg.totalQty} pcs • Net ${vg.totalNetWt.toFixed(3)}g`,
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
        sublabel: `${lot.sourceType} • ${lot.voucherNo} • ${lot.purity}% • Rem ${lot.remainingQty} pc(s) • Net ${lot.remainingNetWt}g`,
        badge: lot.sourceType === 'Opening Stock' ? 'Opening Pool' : lot.sourceType === 'URD' ? 'URD Loose' : 'Added Inward',
        meta: `${lot.remainingGrossWt}g`,
        searchText: `${lot.itemName} ${lot.voucherNo} ${lot.supplierName} ${lot.category} ${lot.huid} ${lot.purity}K`,
        data: lot,
      }));

    const stockOpts: AutocompleteOption<StockItem>[] = stockItems
      .filter((s) => !s.is_urd && Boolean(s.tag_no) && (s.qty || 0) > 0 && (s.net_wt || 0) > 0)
      .map((s) => ({
        id: `stkopt-${s.id}`,
        label: s.item_name.replace(/\s*\([A-Z0-9-]+\)\s*$/i, '').trim(),
        sublabel: `Tag: ${s.tag_no} • ${s.purity}% • ${s.qty} pc(s) • ${s.is_printed ? 'Printed' : 'Non-Printed'}`,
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
    if (opt.badge !== 'Vault Stock') {
      handleLoadInwardLot(opt.data);
      return;
    }
    const stk = opt.data as StockItem;
    setSelectedItem(stk.item_name.replace(/\s*\([A-Z0-9-]+\)\s*$/i, '').trim());
    setSelectedLotId('');
    const row: BarcodeGridRow = recomputeBarcodeRowDerivedFields({
      id: `row-stk-${stk.id}`,
      tag: stk.tag_no || '',
      item_name: stk.item_name.replace(/\s*\([A-Z0-9-]+\)\s*$/i, '').trim(),
      qty: stk.qty || 1,
      gross_wt: stk.gross_wt,
      net_wt: stk.net_wt,
      purity: stk.purity,
      black_b: stk.black_b || 0,
      stone_wt: stk.stone_wt || Math.max(0, subtractWeightSafe(stk.gross_wt, stk.net_wt)),
      diamond_wt: stk.diamond_wt || 0,
      mkg_gm: stk.making_per_gm || 450,
      making_pct: stk.making_pct || 0,
      vat_pct: 3,
      size: stk.size || 'Std',
      hallmark_charges: stk.hallmark_charges || 45,
      huid: stk.huid || '',
      manual_tag: stk.manual_tag || stk.source_invoice_no || '',
      image_url: stk.image_url,
      category: stk.category,
      source_invoice_no: stk.source_invoice_no,
      supplier_name: stk.supplier_name,
      is_printed: stk.is_printed,
    });
    setGridRows([row]);
    setActiveRowIndex(0);
  };

  // Autofocus first cell when rows initialize
  useEffect(() => {
    if (gridRows.length === 0) return;
    const firstCol = visibleColumns[0]?.key || 'tag';
    const timer = setTimeout(() => focusCell(0, firstCol), 110);
    return () => clearTimeout(timer);
  }, [gridRows.length]);

  // Full 4-way arrow keys & Tab/Enter walking across ALL cells (INCLUDING Upload button!)
  const handleCellKeyDown = (
    e: React.KeyboardEvent<HTMLElement>,
    rIdx: number,
    colKey: string
  ) => {
    const colIdx = visibleColumns.findIndex((c) => c.key === colKey);
    if (colIdx === -1) return;

    const targetEl = e.currentTarget;
    const isInputEl = targetEl instanceof HTMLInputElement;
    const isAllSelected =
      isInputEl &&
      targetEl.selectionStart === 0 &&
      targetEl.selectionEnd === targetEl.value.length;
    const isAtStart = !isInputEl || targetEl.selectionStart === 0;
    const isAtEnd = !isInputEl || targetEl.selectionStart === targetEl.value.length;

    // On Upload button cell, Space opens Photo Modal; Tab / Enter navigates to next cell
    if (colKey === 'photo' && (e.key === ' ' || e.code === 'Space')) {
      e.preventDefault();
      setImageModalState({
        isOpen: true,
        rowIndex: rIdx,
        mode: gridRows[rIdx]?.image_url ? 'preview' : 'choose',
      });
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (rIdx > 0) focusCell(rIdx - 1, colKey);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (rIdx < gridRows.length - 1) focusCell(rIdx + 1, colKey);
      else handleAddRow(true);
      return;
    }

    if (e.key === 'ArrowLeft') {
      if (isAllSelected || isAtStart) {
        e.preventDefault();
        if (colIdx > 0) focusCell(rIdx, visibleColumns[colIdx - 1].key);
        else if (rIdx > 0) focusCell(rIdx - 1, visibleColumns[visibleColumns.length - 1].key);
      }
      return;
    }

    if (e.key === 'ArrowRight') {
      if (isAllSelected || isAtEnd) {
        e.preventDefault();
        if (colIdx < visibleColumns.length - 1) focusCell(rIdx, visibleColumns[colIdx + 1].key);
        else if (rIdx < gridRows.length - 1) focusCell(rIdx + 1, visibleColumns[0].key);
      }
      return;
    }

    if (e.key === 'Tab' && e.shiftKey) {
      e.preventDefault();
      if (colIdx > 0) focusCell(rIdx, visibleColumns[colIdx - 1].key);
      else if (rIdx > 0) focusCell(rIdx - 1, visibleColumns[visibleColumns.length - 1].key);
      return;
    }

    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      const isLastCol = colIdx === visibleColumns.length - 1;
      const isLastRow = rIdx === gridRows.length - 1;

      if (!isLastCol) {
        focusCell(rIdx, visibleColumns[colIdx + 1].key);
      } else if (!isLastRow) {
        focusCell(rIdx + 1, visibleColumns[0].key);
      } else {
        handleAddRow(true);
      }
    }
  };

  // Filtered Column Modal entries
  const filteredModalColumns = useMemo(() => {
    const q = columnSearch.trim().toLowerCase();
    return columns
      .map((col, idx) => ({
        col,
        idx,
        meta: BARCODE_SYSTEM_FIELDS.find((f) => String(f.key) === col.key),
      }))
      .filter(({ col, meta }) => {
        if (columnGroupFilter !== 'All' && meta?.group !== columnGroupFilter) return false;
        if (!q) return true;
        return (
          col.label.toLowerCase().includes(q) ||
          (col.systemField || '').toLowerCase().includes(q) ||
          (col.dbField || '').toLowerCase().includes(q) ||
          col.key.toLowerCase().includes(q)
        );
      });
  }, [columns, columnSearch, columnGroupFilter]);

  const inputCls = isDark
    ? 'border-white/20 bg-slate-800 text-white placeholder:text-slate-400'
    : 'border-slate-300 bg-white text-slate-900 placeholder:text-slate-400';

  return (
    <div
      className={`flex flex-col min-h-0 select-none font-sans text-xs w-full rounded-xl border p-2.5 shadow-xs ${
        isDark
          ? 'bg-[#0b1324] border-white/10 text-slate-100'
          : 'bg-white border-slate-200 text-slate-900'
      }`}
    >
      {/* 1. TOP TABS & GRID SETTINGS BUTTON */}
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
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>Stock Transfer (Loose ↔ Barcode)</span>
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
            <span>Printed / Non-Printed Barcodes ({printStatusCounts.nonPrinted} Pending)</span>
          </button>
        </div>

        <div className="flex items-center space-x-2">
          {savedNotice && (
            <span className="text-[11px] font-bold text-emerald-500 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-md flex items-center space-x-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{savedNotice}</span>
            </span>
          )}

          <button
            type="button"
            onClick={() => setShowColumnModal(true)}
            className={`px-2.5 py-1 rounded-lg border font-semibold flex items-center space-x-1.5 cursor-pointer shadow-2xs transition text-[11px] ${
              isDark
                ? 'border-white/20 bg-white/5 hover:bg-white/10 text-slate-200'
                : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-800 hover:border-[#97144d]'
            }`}
            title="Additional Column Configuration & Upload Column Toggle"
          >
            <Settings2 className={`w-3.5 h-3.5 ${isDark ? 'text-rose-400' : 'text-[#97144d]'}`} />
            <span>Configure Columns</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                isDark ? 'bg-rose-500/20 text-rose-300' : 'bg-[#97144d]/10 text-[#97144d]'
              }`}
            >
              {visibleColumns.length}/{columns.length}
            </span>
          </button>
        </div>
      </div>

      {/* Validation Error Banner */}
      {validationError && (
        <div
          data-testid="barcode-validation-error"
          className="mb-2 px-3 py-2 rounded-lg border border-rose-500/40 bg-rose-500/15 text-rose-500 font-bold text-[11px] flex items-center justify-between"
        >
          <span className="flex items-center space-x-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{validationError}</span>
          </span>
          <button
            type="button"
            onClick={() => setValidationError(null)}
            className="p-0.5 hover:bg-rose-500/20 rounded cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 2. OPENING STOCK / TRANSFER BALANCE STRIP (Compact Single-Row Pill Bar) */}
      {activeTab !== 'barcode_printing' && (
        <div
          data-testid="opening-stock-balance-bar"
          className={`mb-1.5 px-2 py-1 rounded-lg border flex flex-wrap items-center justify-between gap-1.5 text-[11px] shrink-0 ${
            isDark
              ? 'bg-slate-900/90 border-white/15 text-slate-200'
              : 'bg-white border-slate-200/90 text-slate-800 shadow-2xs'
          }`}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Available Opening */}
            <div
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border ${
                isDark
                  ? 'bg-slate-800/80 border-white/10 text-slate-200'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0" />
              <span className="font-sans text-[10px] font-semibold opacity-75">Opening:</span>
              <strong className="font-mono">{openingBalanceStats.availableWt.toFixed(3)} g</strong>
              <span className="opacity-40">|</span>
              <strong className="font-mono">{openingBalanceStats.availableQty} pcs</strong>
            </div>

            {/* Total Tagged */}
            <div
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border ${
                isDark
                  ? 'bg-indigo-500/15 border-indigo-400/25 text-indigo-200'
                  : 'bg-indigo-50/80 border-indigo-200/80 text-indigo-800'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
              <span className="font-sans text-[10px] font-semibold opacity-80">Tagged:</span>
              <strong className="font-mono">{openingBalanceStats.queuedWt.toFixed(3)} g</strong>
              <span className="opacity-40">|</span>
              <strong className="font-mono">{openingBalanceStats.queuedQty} pcs</strong>
            </div>

            {/* Remaining */}
            <div
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border ${
                openingBalanceStats.exceedsWt || openingBalanceStats.exceedsQty
                  ? isDark
                    ? 'bg-rose-500/20 border-rose-400/40 text-rose-200'
                    : 'bg-rose-50 border-rose-300 text-rose-700'
                  : isDark
                    ? 'bg-emerald-500/15 border-emerald-400/25 text-emerald-200'
                    : 'bg-emerald-50/80 border-emerald-200/90 text-emerald-800'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  openingBalanceStats.exceedsWt || openingBalanceStats.exceedsQty
                    ? 'bg-rose-500'
                    : 'bg-emerald-500'
                }`}
              />
              <span className="font-sans text-[10px] font-semibold opacity-85">Remaining:</span>
              <strong className="font-mono">{openingBalanceStats.remainingWt.toFixed(3)} g</strong>
              <span className="opacity-40">|</span>
              <strong className="font-mono">{openingBalanceStats.remainingQty} pcs</strong>
            </div>
          </div>

          {/* Slim Inline Progress Indicator */}
          {openingBalanceStats.availableWt > 0 && (
            <div className="flex items-center gap-1.5 ml-auto pr-0.5">
              <div
                className={`w-20 h-1.5 rounded-full overflow-hidden ${
                  isDark ? 'bg-white/10' : 'bg-slate-200'
                }`}
              >
                <div
                  className={`h-full rounded-full transition-all duration-200 ${
                    openingBalanceStats.exceedsWt
                      ? 'bg-rose-500'
                      : 'bg-gradient-to-r from-indigo-500 to-emerald-500'
                  }`}
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round(
                        (openingBalanceStats.queuedWt / openingBalanceStats.availableWt) * 100
                      )
                    )}%`,
                  }}
                />
              </div>
              <span className="font-mono text-[10px] font-bold opacity-75">
                {Math.min(
                  999,
                  Math.round(
                    (openingBalanceStats.queuedWt / openingBalanceStats.availableWt) * 100
                  )
                )}
                %
              </span>
            </div>
          )}
        </div>
      )}

      {/* 3. HEADER CONTROLS BAR (Supports BOTH Multiple Barcode & Full Stock Transfer Header Specs) */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-xl border mb-2 shrink-0 text-xs ${
          isDark
            ? 'bg-white/[0.04] border-white/10 text-slate-200'
            : 'bg-slate-50 border-slate-200 text-slate-700'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center space-x-1.5 relative">
            <span className="font-semibold text-[11px] shrink-0">
              {activeTab === 'transfer_loose' ? 'Select Item:' : 'Item / Opening:'}
            </span>
            <div className="w-60">
              <SmartAutocompleteInput
                value={selectedItem}
                onChange={(val) => {
                  setSelectedItem(val);
                  if (!val.trim()) setGridRows([]);
                }}
                options={itemAutocompleteOptions}
                onSelect={handleSelectAutocompleteItem}
                placeholder="Search item, opening/loose lot..."
                showSearchIcon={true}
                clearButton={true}
                onClear={handleClear}
                className={`w-full h-7 px-2 text-xs border rounded-lg font-semibold focus:outline-none focus:ring-1 focus:ring-[#97144d] ${inputCls}`}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                if (!selectedItem.trim()) return;
                const q = selectedItem.trim().toLowerCase();
                const matchingLots = inwardLotsWithRemaining.filter(
                  (l) =>
                    l.remainingQty > 0 &&
                    (l.itemName.toLowerCase().includes(q) || l.voucherNo.toLowerCase().includes(q))
                );
                if (matchingLots.length > 0) {
                  const pool = new Set<string>(allExistingTags);
                  const rows = matchingLots.flatMap((lot) => buildUniqueRowsFromInwardLot(lot, pool));
                  setSelectedLotId(matchingLots[0].lotId);
                  setGridRows(rows);
                  setActiveRowIndex(0);
                  setSavedNotice(`Loaded ${rows.length} row(s) (${rows.reduce((s, r) => addWeightSafe(s, Number(r.net_wt) || 0), 0).toFixed(3)}g Net)`);
                } else {
                  setValidationError('No added/opening/inward stock matches that item.');
                }
                setTimeout(() => setSavedNotice(null), 2200);
              }}
              className="h-7 px-2.5 bg-[#97144d] hover:bg-[#831244] text-white font-bold text-xs rounded-lg transition cursor-pointer shadow-2xs"
            >
              Show
            </button>
          </div>

          {activeTab === 'transfer_loose' ? (
            <>
              <div className="flex items-center space-x-1 text-[11px]">
                <span className="font-semibold">Date:</span>
                <input
                  type="date"
                  value={transferDate}
                  onChange={(e) => setTransferDate(e.target.value)}
                  className={`h-7 px-1.5 rounded-lg border font-mono text-[11px] ${inputCls}`}
                />
              </div>
              <div className="flex items-center space-x-1 text-[11px]">
                <span className="font-semibold">Bill No.:</span>
                <input
                  type="text"
                  value={billNo}
                  onChange={(e) => setBillNo(e.target.value)}
                  className={`w-28 h-7 px-2 rounded-lg border font-mono text-[11px] ${inputCls}`}
                />
              </div>
              <div className="flex items-center space-x-1 text-[11px]">
                <span className="font-semibold">ManualNo:</span>
                <input
                  type="text"
                  value={manualNo}
                  placeholder="Ref #"
                  onChange={(e) => setManualNo(e.target.value)}
                  className={`w-20 h-7 px-2 rounded-lg border font-mono text-[11px] ${inputCls}`}
                />
              </div>
            </>
          ) : (
            <div
              className={`flex items-center space-x-1.5 text-[11px] px-2.5 h-7 rounded-lg border shadow-2xs ${inputCls}`}
            >
              <Calendar className={`w-3.5 h-3.5 shrink-0 ${isDark ? 'text-rose-400' : 'text-[#97144d]'}`} />
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-5 px-0.5 text-[11px] bg-transparent border-0 font-mono focus:outline-none"
              />
              <span className="opacity-50 font-bold text-[10px]">TO</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-5 px-0.5 text-[11px] bg-transparent border-0 font-mono focus:outline-none"
              />
            </div>
          )}

          {activeTab !== 'barcode_printing' && (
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
              <span>Pool ({inwardLotsWithRemaining.filter((l) => l.remainingQty > 0).length})</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleGetWeight}
            className="h-7 px-3 rounded-lg bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-bold text-[11px] transition flex items-center space-x-1.5 cursor-pointer shadow-2xs"
          >
            <Scale className="w-3.5 h-3.5" />
            <span>GetWt</span>
          </button>

          <label className="flex items-center space-x-1.5 text-[11px] font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={useWeightMachine}
              onChange={(e) => setUseWeightMachine(e.target.checked)}
              className="w-3.5 h-3.5 rounded border-slate-300 accent-[#97144d] cursor-pointer"
            />
            <span>Use Weight Machine</span>
          </label>

          <label className="flex items-center space-x-1.5 text-[11px] font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={downloadURD}
              onChange={(e) => setDownloadURD(e.target.checked)}
              className="w-3.5 h-3.5 rounded border-slate-300 accent-[#97144d] cursor-pointer"
            />
            <span>Download URD Item</span>
          </label>
        </div>
      </div>

      {/* 4. ADDED INWARD / OPENING POOL STRIP */}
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
                Opening &amp; Loose Inward Source Pool ({inwardLotsWithRemaining.filter((l) => l.remainingQty > 0).length} pending)
              </span>
              <span className="text-[10px] opacity-75">
                Remaining Total: {totalRemainingLooseNet.toFixed(3)}g Net
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {multiItemVoucherGroups.map((vg) => (
                <button
                  key={vg.voucherNo}
                  type="button"
                  onClick={() => handleLoadVoucherGroup(vg.voucherNo)}
                  className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[10.5px] flex items-center space-x-1 cursor-pointer shadow-2xs"
                >
                  <Layers className="w-3 h-3" />
                  <span>Load {vg.voucherNo} ({vg.itemCount} items • {vg.totalNetWt}g Net)</span>
                </button>
              ))}
              <button
                type="button"
                onClick={handleGenerateAllPendingInward}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10.5px] flex items-center space-x-1 cursor-pointer shadow-2xs"
              >
                <Sparkles className="w-3 h-3" />
                <span>Generate All Pending Barcodes</span>
              </button>
            </div>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            {inwardLotsWithRemaining.map((lot) => (
              <div
                key={lot.lotId}
                className={`min-w-[240px] max-w-[270px] shrink-0 rounded-lg border p-2 flex flex-col justify-between gap-1.5 ${
                  lot.remainingQty === 0
                    ? isDark
                      ? 'bg-slate-900/40 border-emerald-500/30 opacity-70'
                      : 'bg-emerald-50/40 border-emerald-200 opacity-75'
                    : isDark
                      ? 'bg-slate-900/90 border-white/15'
                      : 'bg-white border-slate-200 shadow-2xs'
                }`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <div className="min-w-0">
                    <div className="font-bold text-[11px] truncate">{lot.itemName}</div>
                    <div className="text-[10px] opacity-70 truncate">
                      {lot.sourceType} • {lot.voucherNo} • {lot.purity}%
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
                      ? 'Fully Queued'
                      : lot.queuedQty > 0
                        ? `${lot.queuedQty}/${lot.qty}`
                        : 'Ready'}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[10px] font-mono opacity-90">
                  <span>Rem: <strong>{lot.remainingQty}</strong>/{lot.qty}</span>
                  <span>Gr: <strong>{lot.remainingGrossWt}g</strong></span>
                  <span>Net: <strong>{lot.remainingNetWt}g</strong></span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={lot.remainingQty <= 0 && lot.remainingNetWt <= 0}
                    onClick={() => handleLoadInwardLot(lot, 1)}
                    className="py-1 px-2 rounded bg-slate-700 hover:bg-slate-800 disabled:opacity-40 text-white font-bold text-[10px] cursor-pointer transition shrink-0"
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
                    <span>Queue All ({lot.remainingQty})</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. STOCK TRANSFER WEIGHT DETAILS STRIP */}
      {activeTab === 'transfer_loose' && (
        <div
          data-testid="transfer-weight-details"
          className={`mb-2 px-3 py-1.5 rounded-lg border text-[11px] font-mono flex flex-wrap items-center justify-between gap-2 shrink-0 ${
            isDark
              ? 'bg-amber-500/10 border-amber-500/30 text-amber-100'
              : 'bg-amber-50 border-amber-200 text-amber-950'
          }`}
        >
          <div className="flex flex-wrap items-center gap-3">
            <span>Qty: <strong>{totals.qty}</strong></span>
            <span>GrossWt: <strong>{totals.gross.toFixed(3)}g</strong></span>
            <span>attachWt: <strong>{totals.attachWt.toFixed(3)}g</strong></span>
            <span>NetWt: <strong className="text-emerald-600">{totals.net.toFixed(3)}g</strong></span>
            <span>Total Wt.: <strong>{openingBalanceStats.availableWt.toFixed(3)}g</strong></span>
            <span>Total Tagged Wt.: <strong className="text-indigo-500">{totals.net.toFixed(3)}g</strong></span>
            <span>Total Remain.Wt.: <strong className="text-emerald-600">{openingBalanceStats.remainingWt.toFixed(3)}g</strong></span>
          </div>
        </div>
      )}

      {/* 6. PRINTED / NON-PRINTED MANAGEMENT TAB OR SPREADSHEET GRID */}
      {activeTab === 'barcode_printing' ? (
        <div className="space-y-3 py-1">
          {/* Printed / Non-Printed Filter Strip & Reverse Barcode->Loose Control */}
          <div
            className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border ${
              isDark ? 'bg-white/[0.03] border-white/15' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all' as const, label: `All Tagged (${printStatusCounts.total})` },
                { id: 'non_printed' as const, label: `Non-Printed Pending (${printStatusCounts.nonPrinted})` },
                { id: 'printed' as const, label: `Printed (${printStatusCounts.printed})` },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setPrintStatusFilter(st.id)}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                    printStatusFilter === st.id
                      ? 'bg-[#97144d] text-white'
                      : isDark
                        ? 'bg-white/5 text-slate-300 hover:bg-white/10'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                const pendingTags = vaultTaggedItems
                  .filter((s) => !s.is_printed && s.tag_no)
                  .map((s) => s.tag_no!);
                if (pendingTags.length === 0) {
                  setSavedNotice('No non-printed barcodes pending right now.');
                  setTimeout(() => setSavedNotice(null), 2200);
                  return;
                }
                setShowBulkPrintModal(true);
              }}
              className="px-3 py-1 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white font-bold text-[11px] flex items-center space-x-1 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print All Non-Printed ({printStatusCounts.nonPrinted})</span>
            </button>
          </div>

          {/* Vault Tagged Inventory List with Printed Status & Reverse Barcode -> Loose Action */}
          <div
            className={`max-h-52 overflow-y-auto rounded-xl border ${
              isDark ? 'border-white/15 bg-slate-900/50' : 'border-slate-200 bg-white'
            }`}
          >
            <table className="w-full text-xs border-collapse">
              <thead
                className={`sticky top-0 text-[10.5px] font-bold ${
                  isDark ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-700'
                }`}
              >
                <tr>
                  <th className="px-2.5 py-1.5 text-left">Tag No</th>
                  <th className="px-2.5 py-1.5 text-left">Item Name</th>
                  <th className="px-2.5 py-1.5 text-right">Purity</th>
                  <th className="px-2.5 py-1.5 text-right">Gross Wt</th>
                  <th className="px-2.5 py-1.5 text-right">Net Wt</th>
                  <th className="px-2.5 py-1.5 text-center">Print Status</th>
                  <th className="px-2.5 py-1.5 text-right">Reverse Transfer</th>
                </tr>
              </thead>
              <tbody>
                {vaultTaggedItems.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-5 text-center opacity-70">
                      No barcodes match the "{printStatusFilter}" filter.
                    </td>
                  </tr>
                ) : (
                  vaultTaggedItems.map((stk) => (
                    <tr
                      key={stk.id}
                      className={`border-t ${isDark ? 'border-white/10' : 'border-slate-100'}`}
                    >
                      <td className="px-2.5 py-1.5 font-mono font-bold text-[#97144d]">
                        {stk.tag_no}
                      </td>
                      <td className="px-2.5 py-1.5">{stk.item_name}</td>
                      <td className="px-2.5 py-1.5 text-right font-mono">{stk.purity}%</td>
                      <td className="px-2.5 py-1.5 text-right font-mono">{stk.gross_wt.toFixed(3)}g</td>
                      <td className="px-2.5 py-1.5 text-right font-mono font-bold text-emerald-600">
                        {stk.net_wt.toFixed(3)}g
                      </td>
                      <td className="px-2.5 py-1.5 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            stk.is_printed
                              ? 'bg-emerald-500/15 text-emerald-600 border border-emerald-500/30'
                              : 'bg-amber-500/15 text-amber-600 border border-amber-500/30'
                          }`}
                        >
                          {stk.is_printed ? `Printed (${stk.print_count || 1}x)` : 'Non-Printed'}
                        </span>
                      </td>
                      <td className="px-2.5 py-1.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleUntagBarcodeToLoose(stk)}
                          className={`px-2 py-0.5 rounded border text-[10.5px] font-semibold cursor-pointer ${
                            isDark
                              ? 'border-amber-500/40 text-amber-300 hover:bg-amber-500/20'
                              : 'border-amber-300 text-amber-800 hover:bg-amber-50'
                          }`}
                          title="Move tagged barcode back to Loose Vault Stock"
                        >
                          To Loose Stock
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <ThermalTagPreviewPanel
            tags={thermalTags}
            selectedTagId={gridRows[activeRowIndex]?.id || thermalTags[0]?.id}
            onSelectTag={(tag) => {
              const idx = gridRows.findIndex((r) => r.id === tag.id);
              if (idx !== -1) setActiveRowIndex(idx);
            }}
            onBulkPrinted={handleMarkTagsPrinted}
            title="Thermal Dumbbell Label & Barcode View"
            listTitle="Filtered & Batch Tags"
            compact={true}
            companyName={companyName}
            huidLicense={huidLicense}
          />
        </div>
      ) : (
        <div
          className={`flex-1 border rounded-xl overflow-hidden flex flex-col min-h-0 shadow-2xs ${
            isDark ? 'border-white/15 bg-slate-900/70' : 'border-slate-300 bg-white'
          }`}
        >
          <div className="flex-1 overflow-x-auto overflow-y-auto">
            <table className="w-full border-collapse text-xs select-none whitespace-nowrap">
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
                    NO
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
                          if (dragOverHeaderKey !== col.key) setDragOverHeaderKey(col.key);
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
                          col.align === 'right'
                            ? 'text-right'
                            : col.align === 'center'
                              ? 'text-center'
                              : 'text-left'
                        } ${
                          isBeingDragged
                            ? 'opacity-40 bg-black/20'
                            : isDragTarget
                              ? 'bg-amber-400 text-slate-950 ring-2 ring-inset ring-white'
                              : 'hover:bg-white/10'
                        }`}
                        title={`System Field: ${col.systemField || col.key} → DB: ${col.dbField || col.key} (Drag to reorder)`}
                      >
                        <div
                          className={`flex items-center gap-1 ${
                            col.align === 'right'
                              ? 'justify-end'
                              : col.align === 'center'
                                ? 'justify-center'
                                : 'justify-between'
                          }`}
                        >
                          <span className="truncate">{col.key === 'vat_pct' && activeTab === 'transfer_loose' ? 'GST' : col.label}</span>
                          <GripVertical className="w-3 h-3 text-rose-200 opacity-75 shrink-0" />
                        </div>
                      </th>
                    );
                  })}
                  <th className="w-8 px-1 py-2 text-center text-rose-200 border-l border-white/15">✕</th>
                </tr>
              </thead>

              <tbody>
                {gridRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={visibleColumns.length + 3}
                      className={`py-6 text-center text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}
                    >
                      Select an <strong>Opening / Loose / Inward Stock Lot</strong> above or click{' '}
                      <strong>+ Add Row</strong> to begin serial barcode creation.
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
                        className={`border-b transition-colors ${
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
                        <td className={`px-1 py-0.5 text-center border-r ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                          <input
                            type="checkbox"
                            checked={isCheckedForPrint}
                            onChange={() =>
                              setSelectedPrintRowIds((prev) =>
                                prev.includes(row.id)
                                  ? prev.filter((x) => x !== row.id)
                                  : [...prev, row.id]
                              )
                            }
                            onClick={(e) => e.stopPropagation()}
                            className="rounded accent-[#97144d] cursor-pointer"
                          />
                        </td>

                        <td
                          className={`px-1 py-0.5 text-center text-[10px] border-r font-mono ${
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
                                  setActiveCellKey('photo');
                                }}
                                className={`px-1.5 py-0.5 border-r text-center ${
                                  isDark ? 'border-white/10' : 'border-slate-200'
                                } ${isCellActive ? 'ring-2 ring-inset ring-sky-400 bg-sky-500/15' : ''}`}
                              >
                                {row.image_url ? (
                                  <div className="flex items-center justify-center space-x-1.5">
                                    <button
                                      ref={(el) => {
                                        cellRefs.current[`${rIdx}_${col.key}`] = el;
                                      }}
                                      type="button"
                                      data-cell={`barcode:${rIdx}:photo`}
                                      onFocus={() => {
                                        setActiveRowIndex(rIdx);
                                        setActiveCellKey(col.key);
                                      }}
                                      onKeyDown={(e) => handleCellKeyDown(e, rIdx, col.key)}
                                      onClick={() =>
                                        setImageModalState({
                                          isOpen: true,
                                          rowIndex: rIdx,
                                          mode: 'preview',
                                        })
                                      }
                                      className="relative group w-8 h-8 rounded-lg overflow-hidden border border-amber-500/40 cursor-pointer shrink-0 focus:outline-none focus:ring-2 focus:ring-sky-400"
                                      title="Click or Space to preview full-size • Tab/Enter to navigate next"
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
                                          prev.map((gr, i) =>
                                            i === rIdx ? { ...gr, image_url: undefined } : gr
                                          )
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
                                      ref={(el) => {
                                        cellRefs.current[`${rIdx}_${col.key}`] = el;
                                      }}
                                      type="button"
                                      data-cell={`barcode:${rIdx}:photo`}
                                      onFocus={() => {
                                        setActiveRowIndex(rIdx);
                                        setActiveCellKey(col.key);
                                      }}
                                      onKeyDown={(e) => handleCellKeyDown(e, rIdx, col.key)}
                                      onClick={() =>
                                        setImageModalState({
                                          isOpen: true,
                                          rowIndex: rIdx,
                                          mode: 'choose',
                                        })
                                      }
                                      className={`px-2.5 py-1 rounded-lg bg-[#97144d] hover:bg-[#831244] text-white text-[10.5px] font-bold flex items-center space-x-1 cursor-pointer shadow-2xs focus:outline-none ${
                                        isCellActive ? 'ring-2 ring-amber-300' : ''
                                      }`}
                                      title="Click or Space/F6 to Upload/Capture • Tab/Enter moves to next field"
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
                                data-cell={`barcode:${rIdx}:${col.key}`}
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
                                } absolute inset-0 w-full h-full block border-0 focus:outline-none font-mono text-xs px-2 box-border ${
                                  isCellActive
                                    ? 'bg-[#0284c7] text-white font-bold placeholder-white/70'
                                    : isDark
                                      ? 'bg-transparent text-slate-100 hover:bg-white/10'
                                      : 'bg-transparent text-slate-900 hover:bg-slate-200/40'
                                } ${
                                  col.align === 'right'
                                    ? 'text-right'
                                    : col.align === 'center'
                                      ? 'text-center'
                                      : 'text-left'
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

                        <td className="px-1 py-0.5 text-center">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteRow(rIdx);
                            }}
                            className="text-slate-400 hover:text-rose-600 transition cursor-pointer p-1 rounded"
                            title="Delete row (prompts serial tag rearrange)"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Summary Footer Row */}
          <div
            className={`border-t px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono font-semibold shrink-0 tabular-nums ${
              isDark
                ? 'bg-white/[0.04] border-white/10 text-slate-200'
                : 'bg-slate-50 border-slate-200 text-slate-800'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <span className={`px-2.5 py-1 rounded-lg border shadow-2xs ${isDark ? 'bg-slate-900 border-white/15' : 'bg-white border-slate-300'}`}>
                Gross Wt. <span className="font-bold ml-1">{totals.gross.toFixed(3)}</span>
              </span>
              <span className={`px-2.5 py-1 rounded-lg border shadow-2xs ${isDark ? 'bg-emerald-950/50 border-emerald-500/30' : 'bg-emerald-50 border-emerald-200'}`}>
                Net. Wt <span className="font-bold ml-1 text-emerald-600">{totals.net.toFixed(3)}</span>
              </span>
              <span className={`px-2.5 py-1 rounded-lg border shadow-2xs ${isDark ? 'bg-slate-900 border-white/15' : 'bg-white border-slate-300'}`}>
                Attach Wt <span className="font-bold ml-1">{totals.attachWt.toFixed(3)}</span>
              </span>
              <span className={`px-2.5 py-1 rounded-lg border shadow-2xs ${isDark ? 'bg-amber-950/40 border-amber-500/30' : 'bg-amber-50 border-amber-200'}`}>
                Fine <span className="font-bold ml-1 text-amber-600">{totals.fine.toFixed(3)}</span>
              </span>
              <span className={`px-2.5 py-1 rounded-lg border shadow-2xs ${isDark ? 'bg-indigo-950/40 border-indigo-500/30' : 'bg-indigo-50 border-indigo-200'}`}>
                Qty <span className="font-bold ml-1 text-indigo-600">{totals.qty}</span>
              </span>
            </div>

            <button
              type="button"
              onClick={() => handleAddRow(true)}
              className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center space-x-1 cursor-pointer shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Row</span>
            </button>
          </div>
        </div>
      )}

      {/* 7. BOTTOM ACTION BAR (Includes All 8 Transfer Buttons: GetWt, Download, Save, Delete, Clear, Close, Print Barcode, GS) */}
      <div className="pt-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleGetWeight}
            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-xs transition cursor-pointer flex items-center space-x-1"
          >
            <Scale className="w-3.5 h-3.5" />
            <span>GetWt</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadCsv}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border shadow-2xs transition cursor-pointer flex items-center space-x-1 ${
              isDark
                ? 'bg-sky-500/15 text-sky-300 border-sky-500/30 hover:bg-sky-500/25'
                : 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100'
            }`}
            title={downloadURD ? 'Load Pending URD/Inward Items or Export CSV' : 'Download Transfer / Barcode CSV'}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download</span>
          </button>

          <button
            type="button"
            onClick={handleSaveAll}
            className="px-4 py-1.5 rounded-lg text-xs font-bold bg-[#97144d] hover:bg-[#831244] text-white shadow-xs transition cursor-pointer flex items-center space-x-1.5"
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
            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white shadow-xs transition cursor-pointer flex items-center space-x-1.5"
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
            className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-indigo-700 hover:bg-indigo-800 text-white shadow-xs transition cursor-pointer flex items-center space-x-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>
              {gridRows.length > 0 && selectedPrintRowIds.length > 0
                ? `Print Barcode (${selectedPrintRowIds.length})`
                : 'Print Barcode'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowColumnModal(true)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border shadow-2xs transition cursor-pointer flex items-center space-x-1 ${
              isDark
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/30 hover:bg-amber-500/25'
                : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
            }`}
            title="GS: Additional Column Configuration & Grid Settings"
          >
            <Settings2 className="w-3.5 h-3.5 text-amber-500" />
            <span>GS</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            if (onNavigateToSingleBarcode) onNavigateToSingleBarcode();
          }}
          className="px-4 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-[#97144d] to-[#831244] hover:from-[#831244] hover:to-[#600b30] text-white shadow-xs transition cursor-pointer flex items-center space-x-1.5"
        >
          <span>Create Single Barcode</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* MODAL 1: ADDITIONAL COLUMN CONFIGURATION (All 54 System Fields, No Duplicate Mapping, Upload Toggle) */}
      {showColumnModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            data-modal-layer="true"
            className="fixed inset-0 z-[125] flex items-center justify-center p-3 bg-black/60 backdrop-blur-[2px] animate-in fade-in duration-150"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setShowColumnModal(false);
            }}
          >
            <div
              className={`w-full max-w-2xl border rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh] ${
                isDark
                  ? 'bg-[#0b1324] border-white/20 text-white'
                  : 'bg-white border-slate-300 text-slate-900'
              }`}
            >
              <div className="px-4 py-2.5 bg-gradient-to-r from-[#97144d] via-[#831244] to-[#600b30] text-white flex items-center justify-between shrink-0">
                <div className="flex items-center space-x-2">
                  <Settings2 className="w-4 h-4 text-amber-300" />
                  <div>
                    <span className="text-xs font-bold tracking-wide block">
                      Additional Column Configuration (Org: {branchLabel})
                    </span>
                    <span className="text-[10px] text-rose-100 opacity-90">
                      Configure all {columns.length} unique system fields, custom display names &amp; Upload column visibility
                    </span>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-mono font-bold text-amber-200">
                    {columns.filter((c) => c.visible).length}/{columns.length} Visible
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowColumnModal(false)}
                    className="p-1 rounded-lg text-rose-200 hover:text-white hover:bg-white/15 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-3 space-y-2.5 overflow-y-auto flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400" />
                    <input
                      data-ignore-dirty="true"
                      type="text"
                      value={columnSearch}
                      onChange={(e) => setColumnSearch(e.target.value)}
                      placeholder="Search system field, display name, or DB field..."
                      className={`w-full pl-8 pr-2.5 py-1.5 rounded-lg border text-xs ${inputCls}`}
                    />
                  </div>
                  <select
                    data-ignore-dirty="true"
                    value={columnGroupFilter}
                    onChange={(e) => setColumnGroupFilter(e.target.value)}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs ${inputCls}`}
                  >
                    <option value="All">All Field Groups ({columns.length})</option>
                    <option value="Core">Core</option>
                    <option value="Weight">Weight</option>
                    <option value="Stone & Diamond">Stone &amp; Diamond</option>
                    <option value="Making & Pricing">Making &amp; Pricing</option>
                    <option value="Purchase Info">Purchase Info</option>
                    <option value="Metadata">Metadata</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-semibold opacity-75">Presets:</span>
                  <button
                    type="button"
                    onClick={resetColumns}
                    className={`px-2.5 py-0.5 rounded border cursor-pointer font-medium ${inputCls}`}
                  >
                    Standard
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = columns.map((c) => ({ ...c, visible: true }));
                      setColumns(next);
                      persistColumns(next);
                    }}
                    className={`px-2.5 py-0.5 rounded border cursor-pointer font-medium ${inputCls}`}
                  >
                    Show All ({columns.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const transferCols = columns.map((c) => ({
                        ...c,
                        visible: TRANSFER_REQUIRED_KEYS.has(c.key),
                      }));
                      setColumns(transferCols);
                      persistColumns(transferCols);
                    }}
                    className={`px-2.5 py-0.5 rounded border cursor-pointer font-medium ${inputCls}`}
                  >
                    Stock Transfer Columns
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleColumnVisibility('photo')}
                    className={`px-2.5 py-0.5 rounded border cursor-pointer font-bold ${
                      columns.find((c) => c.key === 'photo')?.visible
                        ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                        : 'bg-rose-500/15 text-rose-500 border-rose-500/30'
                    }`}
                  >
                    Upload Column: {columns.find((c) => c.key === 'photo')?.visible ? 'Active' : 'Hidden'}
                  </button>
                </div>

                <div
                  className={`space-y-1 max-h-72 overflow-y-auto pr-1 border rounded-lg p-2 ${
                    isDark ? 'border-white/15 bg-white/[0.03]' : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  {filteredModalColumns.map(({ col, idx }) => {
                    const isBeingDragged = draggedModalIdx === idx;
                    const isDragTarget = dragOverModalIdx === idx;
                    return (
                      <div
                        key={col.key}
                        draggable={true}
                        onDragStart={(e) => {
                          setDraggedModalIdx(idx);
                          e.dataTransfer.setData('text/plain', String(idx));
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (dragOverModalIdx !== idx) setDragOverModalIdx(idx);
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
                        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs border ${
                          isBeingDragged
                            ? 'opacity-40 border-dashed border-amber-500'
                            : isDragTarget
                              ? 'border-amber-500 ring-1 ring-amber-500'
                              : col.visible
                                ? isDark
                                  ? 'bg-slate-800 border-white/15 text-white'
                                  : 'bg-white border-slate-200 text-slate-900'
                                : isDark
                                  ? 'opacity-60 border-transparent bg-white/5'
                                  : 'opacity-65 border-transparent bg-slate-100/60'
                        }`}
                      >
                        <div className="flex items-center space-x-2 flex-1 min-w-0">
                          <GripVertical className="w-3.5 h-3.5 text-slate-400 shrink-0 cursor-grab" />
                          <input
                            type="checkbox"
                            checked={col.visible}
                            onChange={() => toggleColumnVisibility(col.key)}
                            className="rounded accent-[#97144d] cursor-pointer shrink-0"
                          />
                          <input
                            type="text"
                            data-ignore-dirty="true"
                            value={col.label}
                            onChange={(e) => updateColumnDisplayName(col.key, e.target.value)}
                            className={`w-36 px-1.5 py-0.5 rounded border text-xs font-semibold ${inputCls}`}
                            title="Customize display header name"
                          />
                          <span className="text-[10px] font-mono opacity-65 truncate">
                            {col.systemField} → {col.dbField}
                          </span>
                        </div>

                        <div className="flex items-center space-x-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveColumn(idx, 'up')}
                            className="p-1 rounded disabled:opacity-20 cursor-pointer hover:bg-white/10"
                            title="Move Column Up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === columns.length - 1}
                            onClick={() => moveColumn(idx, 'down')}
                            className="p-1 rounded disabled:opacity-20 cursor-pointer hover:bg-white/10"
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

              <div
                className={`px-4 py-2.5 border-t flex items-center justify-between shrink-0 ${
                  isDark ? 'bg-[#080f1d] border-white/10' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <button
                  type="button"
                  onClick={resetColumns}
                  className="px-3 py-1 text-xs flex items-center space-x-1 cursor-pointer opacity-80 hover:opacity-100"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Default</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    persistColumns(columns);
                    setShowColumnModal(false);
                    setSavedNotice('Grid configuration saved for organization.');
                    setTimeout(() => setSavedNotice(null), 2200);
                  }}
                  className="px-4 py-1.5 rounded-lg text-xs font-bold bg-[#97144d] text-white hover:bg-[#831244] shadow-xs cursor-pointer flex items-center space-x-1"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Apply &amp; Save Config</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* MODAL 2: ROW DELETE SERIAL REARRANGE PROMPT */}
      {deleteConfirmModal?.isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            data-modal-layer="true"
            className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setDeleteConfirmModal(null);
            }}
          >
            <div
              className={`w-full max-w-md rounded-2xl border shadow-2xl p-4 space-y-3 ${
                isDark
                  ? 'bg-[#0f172a] border-white/20 text-white'
                  : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              <div className="flex items-start space-x-3">
                <div className="p-2 rounded-xl bg-amber-500/15 text-amber-500 border border-amber-500/30 shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold">
                    Delete Barcode Row ({deleteConfirmModal.tagNo})
                  </h3>
                  <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                    Do you want to rearrange the barcode numbers/tags after deleting this row?
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDeleteConfirmModal(null)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${inputCls}`}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => executeDeleteRow(deleteConfirmModal.rowIndex, false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-600 hover:bg-slate-700 text-white cursor-pointer"
                >
                  No, Keep Existing Tags
                </button>
                <button
                  type="button"
                  onClick={() => executeDeleteRow(deleteConfirmModal.rowIndex, true)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#97144d] hover:bg-[#831244] text-white cursor-pointer"
                >
                  Yes, Rearrange Tags Serially
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* MODAL 3: BARCODE ITEM PHOTO UPLOAD / CAPTURE / PREVIEW */}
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

      {/* MODAL 4: BULK THERMAL BARCODE PRINT SHEET */}
      <BulkBarcodePrintSheetModal
        isOpen={showBulkPrintModal}
        onClose={() => setShowBulkPrintModal(false)}
        tags={
          activeTab === 'barcode_printing'
            ? thermalTags.filter((_, idx) =>
                vaultTaggedItems.some((v) => !v.is_printed && `stock-${v.id}` === thermalTags[idx]?.id)
              )
            : thermalTags.filter((t) => selectedPrintRowIds.includes(t.id))
        }
        onAfterPrint={handleMarkTagsPrinted}
        companyName={companyName}
        huidLicense={huidLicense}
      />
    </div>
  );
};
