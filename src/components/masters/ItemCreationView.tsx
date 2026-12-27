import React, { useState, useMemo, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Scale,
  X,
  ImagePlus,
  Flame,
} from 'lucide-react';
import { StockItem, BarcodeTagItem } from '../../types/erp';
import { useTheme } from '../../context/ThemeContext';
import { FocusedInputPopup } from '../common/FocusedInputPopup';
import { ThermalTagPreviewPanel, ThermalTagRecord } from '../common/ThermalTagCard';
import { FieldHelpModal } from '../common/FieldHelpModal';
import {
  calculateOpeningStockMetrics,
  formatCurrency,
  resolveMetalRate,
  roundTo,
} from '../../utils/calculations';
import { localDb } from '../../db/database';
import { cloudService } from '../../lib/supabase';
import { resolveActiveTenantId } from '../../utils/tenantEngine';

interface ItemCreationViewProps {
  onAddItem: (item: StockItem) => void;
  onUpdateItem?: (item: StockItem) => void;
  onDeleteItem?: (id: string) => void;
  onClose: () => void;
  onMinimize?: () => void;
  isMinimized?: boolean;
  goldRate?: number;
  gold22kRate?: number;
  silverRate?: number;
  branchLabel?: string;
  initialTab?: 'item_definition' | 'opening_stock' | 'print_preview';
  companyName?: string;
  huidLicense?: string;
  stockItems?: StockItem[];
  tenantId?: string;
}

interface PresetCatalogItem {
  group: string;
  category: 'Gold' | 'Silver' | 'Diamond' | 'Platinum' | 'Non';
  type: string;
  itemType: string;
  design: string;
  name: string;
  code: string;
  purity: number;
  defaultWt: number;
  blackB: number;
  stoneWt: number;
  diamondWt?: number;
  bagWt?: number;
  lossWt?: number;
  lossPct?: number;
  salesWastagePct?: number;
  size: string;
  mkgGm: number;
  discPct: number;
  stoneRate: number;
  diamondRate?: number;
  fixRate?: number;
  purRate: number;
  purWast: number;
  purMkg: number;
  reorderType?: 'Q' | 'W';
  reorderVal: number;
  huid: string;
  hallChg: number;
  hsn: string;
  uom: string;
  weightOrQty?: 'WeightWise' | 'QtyWise' | 'Both';
  description?: string;
  salesman?: string;
  location?: string;
  shelfTray?: string;
  isUrd?: boolean;
  sourceTag?: string;
  sourceStockId?: string;
  imageUrl?: string;
  total_stock_wt?: number;
  remaining_stock_wt?: number;
  total_stock_qty?: number;
  remaining_stock_qty?: number;
}

const PRESET_CATALOG_ITEMS: PresetCatalogItem[] = [
  { group: 'Gold', category: 'Gold', type: '22K Gold', itemType: 'Ring', design: 'Rajkot Plain', name: 'A-ring Jod', code: 'LO0001', purity: 91.6, defaultWt: 6.5, blackB: 0, stoneWt: 0.25, size: '18', mkgGm: 420, discPct: 0, stoneRate: 450, purRate: 10450, purWast: 0.8, purMkg: 310, reorderVal: 4, huid: 'A1R001', hallChg: 45, hsn: '71131910', uom: 'GRAM' },
  { group: 'Gold', category: 'Gold', type: '22K Gold', itemType: 'Ring', design: 'Men Ring', name: 'Jents Angathi', code: 'LO0002', purity: 91.6, defaultWt: 8.2, blackB: 0, stoneWt: 0, size: '22', mkgGm: 410, discPct: 0, stoneRate: 0, purRate: 10450, purWast: 0.8, purMkg: 300, reorderVal: 5, huid: 'B2J002', hallChg: 45, hsn: '71131910', uom: 'GRAM' },
  { group: 'Gold', category: 'Gold', type: '22K Gold', itemType: 'Ring', design: 'Kolkata Filigree', name: 'Ledies Angathi', code: 'LO0003', purity: 91.6, defaultWt: 4.8, blackB: 0, stoneWt: 0.35, size: '14', mkgGm: 460, discPct: 2, stoneRate: 600, purRate: 10450, purWast: 0.9, purMkg: 340, reorderVal: 6, huid: 'C3L003', hallChg: 45, hsn: '71131910', uom: 'GRAM' },
  { group: 'Gold', category: 'Gold', type: '22K Gold', itemType: 'Ring', design: 'Rajkot Plain', name: 'Bebi Angathi', code: 'LO0004', purity: 91.6, defaultWt: 2.5, blackB: 0, stoneWt: 0, size: '10', mkgGm: 390, discPct: 0, stoneRate: 0, purRate: 10450, purWast: 0.7, purMkg: 290, reorderVal: 8, huid: 'D4B004', hallChg: 45, hsn: '71131910', uom: 'GRAM' },
  { group: 'Gold', category: 'Gold', type: '22K Gold', itemType: 'Earring', design: 'Kolkata Filigree', name: 'Chain Tops', code: 'LO0005', purity: 91.6, defaultWt: 5.4, blackB: 0, stoneWt: 0.2, size: 'Std', mkgGm: 490, discPct: 3, stoneRate: 500, purRate: 10450, purWast: 1.0, purMkg: 350, reorderVal: 5, huid: 'E5C005', hallChg: 45, hsn: '71131910', uom: 'GRAM' },
  { group: 'Gold', category: 'Gold', type: '22K Gold', itemType: 'Pendant', design: 'Temple', name: 'Ledies Pendant', code: 'LO0006', purity: 91.6, defaultWt: 7.0, blackB: 0, stoneWt: 0.4, size: 'Std', mkgGm: 470, discPct: 2, stoneRate: 800, purRate: 10450, purWast: 1.0, purMkg: 360, reorderVal: 4, huid: 'F6P006', hallChg: 45, hsn: '71131910', uom: 'GRAM' },
  { group: 'Gold', category: 'Gold', type: '22K Gold', itemType: 'Mangalsutra', design: 'Antique', name: 'Chandrakor', code: 'LO0008', purity: 91.6, defaultWt: 14.5, blackB: 0.3, stoneWt: 0.4, size: '18"', mkgGm: 500, discPct: 5, stoneRate: 900, purRate: 10450, purWast: 1.0, purMkg: 375, reorderVal: 2, huid: 'G7M008', hallChg: 45, hsn: '71131910', uom: 'GRAM' },
  { group: 'Gold', category: 'Gold', type: '22K Gold', itemType: 'Mangalsutra', design: 'Temple', name: 'Akkasaheb Doral', code: 'LO0009', purity: 91.6, defaultWt: 18.2, blackB: 0.5, stoneWt: 0.3, size: '20"', mkgGm: 490, discPct: 4, stoneRate: 700, purRate: 10450, purWast: 1.1, purMkg: 370, reorderVal: 2, huid: 'H8D009', hallChg: 45, hsn: '71131910', uom: 'GRAM' },
  { group: 'Gold', category: 'Gold', type: '22K Gold', itemType: 'Mangalsutra', design: 'Antique', name: 'Dorale Vati', code: 'LO0010', purity: 91.6, defaultWt: 9.8, blackB: 0.2, stoneWt: 0, size: 'Std', mkgGm: 450, discPct: 2, stoneRate: 0, purRate: 10450, purWast: 0.9, purMkg: 340, reorderVal: 3, huid: 'J9V010', hallChg: 45, hsn: '71131910', uom: 'GRAM' },
  { group: 'Gold', category: 'Gold', type: '22K Gold', itemType: 'Mangalsutra', design: 'Kolkata Filigree', name: 'Disine Vati Jod', code: 'LO0011', purity: 91.6, defaultWt: 11.2, blackB: 0.25, stoneWt: 0.15, size: 'Std', mkgGm: 470, discPct: 3, stoneRate: 400, purRate: 10450, purWast: 0.9, purMkg: 350, reorderVal: 3, huid: 'K0V011', hallChg: 45, hsn: '71131910', uom: 'GRAM' },
  { group: 'Gold', category: 'Gold', type: '22K Gold', itemType: 'Mangalsutra', design: 'Antique', name: 'Shimpla Vati Jod', code: 'LO0012', purity: 91.6, defaultWt: 10.5, blackB: 0.2, stoneWt: 0, size: 'Std', mkgGm: 460, discPct: 3, stoneRate: 0, purRate: 10450, purWast: 0.9, purMkg: 345, reorderVal: 3, huid: 'L1S012', hallChg: 45, hsn: '71131910', uom: 'GRAM' },
  { group: 'Gold', category: 'Gold', type: '22K Gold', itemType: 'Necklace', design: 'Antique', name: 'Badam Peti', code: 'LO0013', purity: 91.6, defaultWt: 24.65, blackB: 0.2, stoneWt: 0.6, size: '16"', mkgGm: 480, discPct: 5, stoneRate: 1200, purRate: 10450, purWast: 1.0, purMkg: 380, reorderVal: 2, huid: 'B8K2M1', hallChg: 45, hsn: '71131910', uom: 'GRAM' },
  { group: 'Gold', category: 'Gold', type: '22K Gold', itemType: 'Earring', design: 'Rajkot Plain', name: 'Gents Bali', code: 'LO0014', purity: 91.6, defaultWt: 3.8, blackB: 0, stoneWt: 0, size: '14mm', mkgGm: 400, discPct: 0, stoneRate: 0, purRate: 10450, purWast: 0.8, purMkg: 300, reorderVal: 6, huid: 'M2B014', hallChg: 45, hsn: '71131910', uom: 'GRAM' },
  { group: 'Gold', category: 'Gold', type: '22K Gold', itemType: 'Ring', design: 'Italian Hollow', name: 'Fancy Ring Jod', code: 'LO0015', purity: 91.6, defaultWt: 7.6, blackB: 0, stoneWt: 0.45, size: '17', mkgGm: 510, discPct: 4, stoneRate: 950, purRate: 10450, purWast: 1.0, purMkg: 380, reorderVal: 4, huid: 'N3R015', hallChg: 45, hsn: '71131910', uom: 'GRAM' },
  { group: 'Gold', category: 'Gold', type: '22K Gold', itemType: 'Earring', design: 'Temple', name: 'Kudak Jod', code: 'LO0016', purity: 91.6, defaultWt: 4.2, blackB: 0, stoneWt: 0.2, size: 'Std', mkgGm: 440, discPct: 0, stoneRate: 500, purRate: 10450, purWast: 0.8, purMkg: 330, reorderVal: 5, huid: 'P4K016', hallChg: 45, hsn: '71131910', uom: 'GRAM' },
  { group: 'Gold', category: 'Gold', type: '22K Gold', itemType: 'Earring', design: 'Italian Hollow', name: 'Springbali Jod', code: 'LO0017', purity: 91.6, defaultWt: 5.8, blackB: 0, stoneWt: 0, size: '20mm', mkgGm: 450, discPct: 2, stoneRate: 0, purRate: 10450, purWast: 0.9, purMkg: 340, reorderVal: 5, huid: 'Q5S017', hallChg: 45, hsn: '71131910', uom: 'GRAM' },
];

export const ItemCreationView: React.FC<ItemCreationViewProps> = ({
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  onClose,
  onMinimize,
  isMinimized,
  goldRate = 11560,
  gold22kRate: gold22kProp,
  silverRate = 135,
  branchLabel = 'All Branches',
  initialTab = 'item_definition',
  companyName,
  huidLicense,
  stockItems = [],
  tenantId,
}) => {
  const { isDark } = useTheme();
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const effectiveTenantId = tenantId || resolveActiveTenantId();
  const live24k = goldRate > 0 ? goldRate : 11560;
  const live22k = gold22kProp && gold22kProp > 0 ? gold22kProp : Math.round(live24k * 0.916);

  const [activeTab, setActiveTab] = useState<'item_definition' | 'opening_stock' | 'print_preview'>(initialTab);
  const [editingStockId, setEditingStockId] = useState<string | null>(null);
  const [addAsLoosePool, setAddAsLoosePool] = useState<boolean>(true);

  // Persisted Master Items created via Item Master ("Create Item") so they always appear in Opening Stock
  const [masterItems, setMasterItems] = useState<PresetCatalogItem[]>(() =>
    localDb.getTable<PresetCatalogItem[]>('erp_master_items', [], effectiveTenantId)
  );

  // Session-added real tags (only items with actual added stock weight/tag — never hardcoded non-added stock)
  const [sessionTags, setSessionTags] = useState<BarcodeTagItem[]>([]);
  const [deletedTagIds, setDeletedTagIds] = useState<string[]>([]);

  const tags = useMemo<BarcodeTagItem[]>(() => {
    const vaultTags: BarcodeTagItem[] = stockItems
      .filter((s) => !s.is_urd && !s.is_loose && Boolean(s.tag_no) && (s.qty || 0) > 0 && (s.net_wt || 0) > 0)
      .map((s, idx) => ({
        id: s.id,
        sr_no: idx + 1,
        tag_no: s.tag_no!,
        item_name: s.item_name,
        item_type: s.category || 'Gold',
        category: (s.category as 'Gold' | 'Silver' | 'Diamond' | 'Platinum') || 'Gold',
        tray: 'Vault Display',
        section: 'Showroom Vault',
        qty: s.qty || 1,
        gross_wt: s.gross_wt,
        net_wt: s.net_wt,
        purity: s.purity || 91.6,
        black_b: 0,
        stone_wt: Math.max(0, roundTo((s.gross_wt || 0) - (s.net_wt || 0), 3)),
        making_per_gm: 450,
        making_pct: 0,
        size: 'Std',
        hallmark_charges: 45,
        huid: s.huid || '',
        manual_tag: s.source_invoice_no || '',
        is_printed: true,
        is_loose: false,
        image_url: s.image_url,
        created_at: s.inward_date || new Date().toISOString().split('T')[0],
      }));

    const seen = new Set<string>(vaultTags.map((v) => v.tag_no));
    const merged = [
      ...sessionTags.filter((st) => !seen.has(st.tag_no)),
      ...vaultTags,
    ].filter((t) => !deletedTagIds.includes(t.id));

    return merged;
  }, [stockItems, sessionTags, deletedTagIds]);

  const [selectedTagId, setSelectedTagId] = useState<string>('');
  useEffect(() => {
    if (tags.length > 0 && (!selectedTagId || !tags.some((t) => t.id === selectedTagId))) {
      setSelectedTagId(tags[0].id);
    }
  }, [tags, selectedTagId]);

  // Form State - Unselected initially until user selects an item
  const [itemCode, setItemCode] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemType, setItemType] = useState('');
  const [itemGroup, setItemGroup] = useState('');
  const [category, setCategory] = useState<'Gold' | 'Silver' | 'Diamond' | 'Platinum' | 'Non' | ''>('');
  const [design, setDesign] = useState('');
  const [weightOrQty, setWeightOrQty] = useState<'WeightWise' | 'QtyWise' | 'Both' | ''>('');
  const [uom, setUom] = useState('');
  const [hasSelectedItem, setHasSelectedItem] = useState(false);
  const [dontViewList, setDontViewList] = useState(false);
  const [isItemDropdownOpen, setIsItemDropdownOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const createItemInputRef = useRef<HTMLInputElement | null>(null);
  const openingItemInputRef = useRef<HTMLInputElement | null>(null);
  const [dropdownRect, setDropdownRect] = useState<{
    top: number;
    bottom: number;
    left: number;
    width: number;
  } | null>(null);

  const syncItemDropdownPosition = () => {
    const activeInputEl =
      activeTab === 'opening_stock' ? openingItemInputRef.current : createItemInputRef.current;
    if (!activeInputEl) return;
    const r = activeInputEl.getBoundingClientRect();
    setDropdownRect({
      top: r.top,
      bottom: r.bottom + 4,
      left: r.left,
      width: Math.max(r.width, 440),
    });
  };

  useEffect(() => {
    if (!isItemDropdownOpen) return;
    syncItemDropdownPosition();
    const handleReposition = () => syncItemDropdownPosition();
    window.addEventListener('scroll', handleReposition, true);
    window.addEventListener('resize', handleReposition);
    return () => {
      window.removeEventListener('scroll', handleReposition, true);
      window.removeEventListener('resize', handleReposition);
    };
  }, [isItemDropdownOpen, activeTab]);

  const deriveKaratGroupLabel = (cat: string, pur: number, explicitGroup?: string): string => {
    if (explicitGroup && explicitGroup.trim()) return explicitGroup.trim();
    const cLower = (cat || '').toLowerCase();
    if (cLower === 'non') return 'Non';
    if (cLower === 'silver') return pur >= 99 ? 'Silver 999' : 'Silver 925';
    if (cLower === 'platinum') return 'Platinum 950';
    if (cLower === 'diamond') return pur <= 76 ? '18K Diamond' : 'Diamond Jewellery';
    if (pur >= 99) return '24K Bullion';
    if (pur >= 89) return '22K Gold';
    if (pur >= 81) return '20K Gold';
    if (pur >= 70) return '18K Gold';
    return `${pur || 91.6}% ${cat || 'Gold'}`;
  };

  // Combined Master Catalog: User-Created Master Items first, then Added Stock Items, then Reference Presets
  const allCatalogItems = useMemo<PresetCatalogItem[]>(() => {
    const createdList: PresetCatalogItem[] = masterItems.map((m) => ({
      ...m,
      sourceTag: m.sourceTag || 'Created',
    }));
    const knownNames = new Set(createdList.map((m) => m.name.trim().toLowerCase()));

    const stockCatalog: PresetCatalogItem[] = stockItems
      .filter((s) => !s.is_urd && (s.qty || 0) > 0)
      .filter((s) => {
        const key = s.item_name.trim().toLowerCase();
        if (knownNames.has(key)) return false;
        knownNames.add(key);
        return true;
      })
      .map((s) => {
        const derivedCat = (['Gold', 'Silver', 'Diamond', 'Platinum', 'Non'].includes(s.category)
          ? s.category
          : 'Gold') as PresetCatalogItem['category'];
        const derivedPurity = derivedCat === 'Non' ? 0 : s.purity ?? 91.6;
        const derivedLabel = deriveKaratGroupLabel(derivedCat, derivedPurity, s.item_group);
        return {
          group: s.item_group || derivedCat,
          category: derivedCat,
          type: derivedLabel,
          itemType: s.item_name.split(' ').slice(-1)[0] || 'Ornament',
          design: 'In Stock',
          name: s.item_name,
          code: s.item_code || s.tag_no || s.id.slice(-6).toUpperCase(),
          purity: derivedPurity,
          defaultWt: s.gross_wt || s.net_wt || 0,
          blackB: s.black_b || 0,
          stoneWt: s.stone_wt || Math.max(0, roundTo((s.gross_wt || 0) - (s.net_wt || 0), 3)),
          diamondWt: s.diamond_wt || 0,
          bagWt: s.bag_wt || 0,
          lossWt: s.loss_wt || 0,
          lossPct: s.wastage_pct || 0,
          size: s.size || 'Std',
          mkgGm: s.making_per_gm || (derivedCat === 'Silver' ? 65 : 450),
          discPct: 0,
          stoneRate: s.stone_rate || 0,
          diamondRate: s.diamond_rate || 0,
          fixRate: s.fix_rate || 0,
          purRate: s.rate_per_gm || live22k,
          purWast: s.pur_wastage_pct || 0.8,
          purMkg: s.pur_making_per_gm || 310,
          reorderVal: s.reorder_val || 2,
          huid: s.huid || '',
          hallChg: s.hallmark_charges ?? 45,
          hsn: s.hsn_code || (derivedCat === 'Silver' ? '71141110' : '71131910'),
          uom: 'GRAM',
          salesman: s.salesman,
          location: s.location,
          shelfTray: s.shelf_tray,
          description: s.description,
          isUrd: Boolean(s.is_urd),
          sourceTag: s.tag_no || (s.is_loose ? 'Opening Pool' : 'In Stock'),
          sourceStockId: s.id,
          imageUrl: s.image_url,
        };
      });

    const presetList = PRESET_CATALOG_ITEMS.filter(
      (p) => !knownNames.has(p.name.trim().toLowerCase())
    );
    return [...createdList, ...stockCatalog, ...presetList];
  }, [masterItems, stockItems, silverRate, live24k, live22k]);

  // Filter catalog items dynamically as user types
  const filteredCatalogItems = useMemo(() => {
    if (!itemName || itemName.trim() === '') return allCatalogItems;
    const q = itemName.toLowerCase().trim();
    return allCatalogItems.filter((item) => {
      return (
        item.name.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.type.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.sourceTag || '').toLowerCase().includes(q)
      );
    });
  }, [itemName, allCatalogItems]);

  const resetItemDetails = () => {
    setHasSelectedItem(false);
    setEditingStockId(null);
    setItemCode('');
    setItemName('');
    setItemType('');
    setItemGroup('');
    setDesign('');
    setWeightOrQty('');
    setUom('');
    setGrossWt(0);
    setBlackBeeds(0);
    setStoneWt(0);
    setDiamondWt(0);
    setBagWt(0);
    setPurity(0);
    setFinalWt(0);
    setQty(0);
    setSize('');
    setMakingRate(0);
    setMakingDiscountPct(0);
    setTotalBagWt(0);
    setSalesWastagePct(0);
    setStoneRate(0);
    setDiamondRate(0);
    setFixRate(0);
    setPurchaseRate(0);
    setPurWastagePct(0);
    setPurMkgGm(0);
    setLossWt(0);
    setLossPct(0);
    setReorderVal(0);
    setHuid('');
    setHallmarkCharges(0);
    setHSNCode('');
    setDescription('');
    setCategory('');
    setSalesman('');
    setLocation('');
    setShelfTray('');
    setItemImagePreview(null);
  };

  const resolveAutoRate = (cat: string, pur: number) => {
    return resolveMetalRate(live22k, live24k, silverRate, pur, cat);
  };

  const isNonGroup =
    itemGroup.trim().toLowerCase() === 'non' ||
    String(category).trim().toLowerCase() === 'non';

  const applyItemGroupChange = (grp: string) => {
    setItemGroup(grp);
    const grpLower = grp.toLowerCase().trim();
    if (grpLower === 'non') {
      setPurity(0);
      setCategory('Non');
      setPurchaseRate(0);
      return;
    }
    let nextPur = purity || 91.6;
    let nextCat: PresetCatalogItem['category'] = (category as PresetCatalogItem['category']) || 'Gold';
    if (grpLower.includes('22k')) { nextPur = 91.6; nextCat = 'Gold'; }
    else if (grpLower.includes('20k')) { nextPur = 83.3; nextCat = 'Gold'; }
    else if (grpLower.includes('18k')) { nextPur = 75.0; nextCat = 'Gold'; }
    else if (grpLower.includes('24k') || grpLower.includes('bullion')) { nextPur = 99.9; nextCat = 'Gold'; }
    else if (grpLower.includes('silver')) { nextPur = 92.5; nextCat = 'Silver'; }
    else if (grpLower.includes('platinum')) { nextPur = 95.0; nextCat = 'Platinum'; }
    else if (grpLower.includes('diamond')) { nextPur = 75.0; nextCat = 'Diamond'; }
    setPurity(nextPur);
    setCategory(nextCat);
    setPurchaseRate(resolveAutoRate(nextCat || grp, nextPur));
  };

  const handleSelectItem = (item: PresetCatalogItem) => {
    const qtyCount = item.total_stock_qty || 1;
    const isNon = item.category === 'Non' || item.group.toLowerCase().trim() === 'non' || item.type.toLowerCase().trim() === 'non';
    const isSilver = !isNon && (item.category === 'Silver' || item.group.toLowerCase().includes('silver'));
    const effPur = isNon ? 0 : item.purity || (isSilver ? 92.5 : 91.6);
    const autoMetalRate = isNon ? 0 : item.purRate > 0 ? item.purRate : resolveAutoRate(item.category, effPur);
    const metrics = calculateOpeningStockMetrics({
      grossWt: item.defaultWt || 0,
      blackBeeds: item.blackB || 0,
      stoneWt: item.stoneWt || 0,
      diamondWt: item.diamondWt || 0,
      bagWt: item.bagWt || 0,
      qty: qtyCount,
      purity: effPur,
      lossWt: item.lossWt || 0,
      lossPct: item.lossPct || 0,
      salesWastagePct: item.salesWastagePct || 0,
      makingType: 'Making Gram',
      makingRate: item.mkgGm || 0,
      makingDiscountPct: item.discPct || 0,
      stoneRate: item.stoneRate || 0,
      diamondRate: item.diamondRate || 0,
      metalRatePerGm: autoMetalRate,
      hallmarkCharges: item.hallChg ?? 45,
      fixRate: item.fixRate || 0,
    });
    // Populate ONLY the clean Item Name in the input field while showing carat/details in the dropdown
    setHasSelectedItem(true);
    setEditingStockId(item.sourceStockId || null);
    setItemName(item.name);
    setItemCode(item.code);
    setItemType(item.itemType);
    setItemGroup(isNon ? 'Non' : item.type || item.group);
    setDesign(item.design);
    setWeightOrQty(item.weightOrQty || 'WeightWise');
    setUom(item.uom || 'GRAM');
    setPurity(effPur);
    setGrossWt(item.defaultWt || 0);
    setBlackBeeds(item.blackB || 0);
    setStoneWt(item.stoneWt || 0);
    setDiamondWt(item.diamondWt || 0);
    setBagWt(item.bagWt || 0);
    setTotalBagWt(metrics.totalBagWt);
    setLossWt(item.lossWt || 0);
    setLossPct(item.lossPct || 0);
    setFinalWt(metrics.finalWt);
    setQty(qtyCount);
    setSize(item.size || 'Std');
    setMakingRate(item.mkgGm || 0);
    setMakingDiscountPct(item.discPct || 0);
    setSalesWastagePct(item.salesWastagePct || 0);
    setStoneRate(item.stoneRate || 0);
    setDiamondRate(item.diamondRate || 0);
    setFixRate(item.fixRate || 0);
    setPurchaseRate(autoMetalRate);
    setPurWastagePct(item.purWast || 0);
    setPurMkgGm(item.purMkg || 0);
    setReorderType(item.reorderType || 'Q');
    setReorderVal(item.reorderVal || 0);
    setHuid(item.huid || '');
    setHallmarkCharges(item.hallChg ?? 45);
    setHSNCode(item.hsn || (isSilver ? '71141110' : '71131910'));
    setDescription(item.description || `${item.type} ${item.name}${item.design ? ` — ${item.design}` : ''}`);
    setCategory(isNon ? 'Non' : item.category || 'Gold');
    setSalesman(item.salesman || 'Counter 1 (Senior Sales)');
    setLocation(item.location || 'Shop Floor Display');
    setShelfTray(item.shelfTray || 'Tray A-01 (Rings)');
    if (item.imageUrl) setItemImagePreview(item.imageUrl);
    if (typeof item.isUrd === 'boolean') setIsUrdMaster(item.isUrd);
    setIsItemDropdownOpen(false);
  };

  const handleItemNameChange = (val: string) => {
    setItemName(val);
    if (!val.trim()) {
      resetItemDetails();
    }
    if (!dontViewList) {
      setIsItemDropdownOpen(true);
      setHighlightedIndex(0);
      syncItemDropdownPosition();
    } else {
      setIsItemDropdownOpen(false);
    }
  };

  const handleItemNameFocus = () => {
    if (!dontViewList) {
      setIsItemDropdownOpen(true);
      syncItemDropdownPosition();
    }
  };

  const handleItemNameKeyDown = (e: React.KeyboardEvent) => {
    if (!isItemDropdownOpen || filteredCatalogItems.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % filteredCatalogItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + filteredCatalogItems.length) % filteredCatalogItems.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredCatalogItems[highlightedIndex]) {
        handleSelectItem(filteredCatalogItems[highlightedIndex]);
      }
    } else if (e.key === 'Escape') {
      setIsItemDropdownOpen(false);
    }
  };

  // Weights & Deductions (start empty until an item is selected)
  const [grossWt, setGrossWt] = useState(0);
  const [blackBeeds, setBlackBeeds] = useState(0);
  const [stoneWt, setStoneWt] = useState(0);
  const [diamondWt, setDiamondWt] = useState(0);
  const [bagWt, setBagWt] = useState(0);
  const [lossWt, setLossWt] = useState(0);
  const [lossPct, setLossPct] = useState(0);
  const [purity, setPurity] = useState(0);
  const [finalWt, setFinalWt] = useState(0);
  const [qty, setQty] = useState(0);
  const [size, setSize] = useState('');

  // Making & Wastage
  const [makingType, setMakingType] = useState<'Making Gram' | 'Making %'>('Making Gram');
  const [makingRate, setMakingRate] = useState(0);
  const [makingDiscountPct, setMakingDiscountPct] = useState(0);
  const [totalBagWt, setTotalBagWt] = useState(0);
  const [salesWastagePct, setSalesWastagePct] = useState(0);

  // Rates & Commercials
  const [stoneRate, setStoneRate] = useState(0);
  const [diamondRate, setDiamondRate] = useState(0);
  const [fixRate, setFixRate] = useState(0);
  const [purchaseRate, setPurchaseRate] = useState(0);
  const [purWastagePct, setPurWastagePct] = useState(0);
  const [purMkgType, setPurMkgType] = useState<'Pur.MKG/GM' | 'Pur.MKG %'>('Pur.MKG/GM');
  const [purMkgGm, setPurMkgGm] = useState(0);

  // Reorder & Identity
  const [reorderType, setReorderType] = useState<'Q' | 'W'>('Q');
  const [reorderVal, setReorderVal] = useState(0);
  const [huid, setHuid] = useState('');
  const [hallmarkCharges, setHallmarkCharges] = useState(0);
  const [hsnCode, setHSNCode] = useState('');
  const [description, setDescription] = useState('');
  const [salesman, setSalesman] = useState('');
  const [location, setLocation] = useState('');
  const [shelfTray, setShelfTray] = useState('');
  const [useWeightMachine, setUseWeightMachine] = useState(false);
  const [isUrdMaster, setIsUrdMaster] = useState(false);
  const [itemImagePreview, setItemImagePreview] = useState<string | null>(null);

  // Sub-master Lists (persisted per tenant)
  const [itemTypes, setItemTypes] = useState<string[]>(() =>
    localDb.getTable<string[]>('erp_item_types', [
      'Necklace', 'Ring', 'Bangle', 'Earring', 'Chain', 'Mangalsutra',
      'Bracelet', 'Pendant', 'Coin', 'Anklet', 'Emitation / Casted',
    ], effectiveTenantId)
  );
  const [itemGroups, setItemGroups] = useState<string[]>(() => {
    const saved = localDb.getTable<string[]>('erp_item_groups', [
      '22K Gold', '20K Gold', '18K Gold', '24K Bullion', 'Silver 925', 'Platinum 950', 'Diamond Jewellery', 'Non',
    ], effectiveTenantId);
    return saved.some((g) => g.toLowerCase().trim() === 'non') ? saved : [...saved, 'Non'];
  });
  const [designs, setDesigns] = useState<string[]>(() =>
    localDb.getTable<string[]>('erp_item_designs', [
      'Antique', 'Temple', 'Kolkata Filigree', 'Rajkot Plain', 'Italian Hollow', 'Jadau / Polki', 'Men Ring',
    ], effectiveTenantId)
  );
  const [locations, setLocations] = useState<string[]>(() =>
    localDb.getTable<string[]>('erp_item_locations', [
      'Shop Floor Display', 'Main Safe Vault', 'Counter 1 Bridal Showcase', 'Counter 2 Daily Wear', 'Workshop Inward',
    ], effectiveTenantId)
  );
  const [shelfTrays, setShelfTrays] = useState<string[]>(() =>
    localDb.getTable<string[]>('erp_item_trays', [
      'Tray A-01 (Rings)', 'Tray N-04 (Necklaces)', 'Tray B-12 (Bangles)', 'Tray E-02 (Earrings)',
    ], effectiveTenantId)
  );

  // Sub-modals for [V], [N], [H]
  const [showItemLookupModal, setShowItemLookupModal] = useState(false);
  const [showItemTypeModal, setShowItemTypeModal] = useState(false);
  const [showItemGroupModal, setShowItemGroupModal] = useState(false);
  const [showDesignModal, setShowDesignModal] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [showTrayModal, setShowTrayModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);

  // Temp state inside [N] modals
  const [newTypeName, setNewTypeName] = useState('');
  const [newTypeCode] = useState('IT0005');
  const [newTypeUom, setNewTypeUom] = useState('GRAM');
  const [newTypeHsn, setNewTypeHsn] = useState('71131910');

  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupCode] = useState('IG0010');
  const [newGroupPurity, setNewGroupPurity] = useState(91.6);

  const [newDesignName, setNewDesignName] = useState('');
  const [newLocationName, setNewLocationName] = useState('');
  const [newTrayName, setNewTrayName] = useState('');

  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const effectiveMetalRate = useMemo(() => {
    if (purchaseRate > 0) return purchaseRate;
    return resolveAutoRate(category || itemGroup, purity || 91.6);
  }, [purchaseRate, category, itemGroup, purity, live24k, live22k, silverRate]);

  // Automatically compute Net Weight, Loss Deduction, Purity-Based Final Weight, Fine Weight & Stock Valuation
  const openingMetrics = useMemo(
    () =>
      calculateOpeningStockMetrics({
        grossWt,
        blackBeeds,
        stoneWt,
        diamondWt,
        bagWt,
        qty,
        purity,
        isNonPurityGroup: isNonGroup,
        lossWt,
        lossPct,
        salesWastagePct,
        makingType,
        makingRate,
        makingDiscountPct,
        stoneRate,
        diamondRate,
        metalRatePerGm: effectiveMetalRate,
        hallmarkCharges,
        fixRate,
      }),
    [
      grossWt,
      blackBeeds,
      stoneWt,
      diamondWt,
      bagWt,
      qty,
      purity,
      isNonGroup,
      lossWt,
      lossPct,
      salesWastagePct,
      makingType,
      makingRate,
      makingDiscountPct,
      stoneRate,
      diamondRate,
      effectiveMetalRate,
      hallmarkCharges,
      fixRate,
    ]
  );

  const netWt = openingMetrics.netWt;

  useEffect(() => {
    setFinalWt(openingMetrics.finalWt);
  }, [openingMetrics.finalWt]);

  useEffect(() => {
    setTotalBagWt(openingMetrics.totalBagWt);
  }, [openingMetrics.totalBagWt]);

  const thermalTags = useMemo<ThermalTagRecord[]>(
    () =>
      tags.map((t) => ({
        id: t.id,
        tagNo: t.tag_no,
        itemName: t.item_name,
        itemType: t.item_type,
        purity: t.purity,
        grossWt: t.gross_wt,
        netWt: t.net_wt,
        stoneWt: t.stone_wt,
        huid: t.huid,
        size: t.size,
        imageUrl: t.image_url,
      })),
    [tags]
  );

  // Dynamic adaptive width per tab & fields!
  const dynamicPopupWidth = useMemo(() => {
    if (activeTab === 'item_definition') return 'max-w-[540px]';
    if (activeTab === 'opening_stock') return 'max-w-[820px]';
    return 'max-w-[690px]';
  }, [activeTab]);

  // Read Weight from digital machine
  const handleReadScale = () => {
    const simulated = parseFloat((Math.random() * 20 + 5).toFixed(3));
    setGrossWt(simulated);
  };

  const extractCleanItemDisplayName = (raw: string): string => {
    const parts = raw.split(' : ').map((s) => s.trim());
    if (parts.length >= 3 && parts[2]) return parts[2];
    return raw.trim();
  };

  const persistItemRecord = (mode: 'save' | 'modify', switchToOpeningAfterCreate = false) => {
    if (!itemName.trim()) {
      setSavedNotice('Please enter an Item Name');
      setTimeout(() => setSavedNotice(null), 2200);
      return;
    }

    const cleanDisplayName = extractCleanItemDisplayName(itemName);
    const derivedIsNon = isNonGroup;
    const derivedCat = (derivedIsNon
      ? 'Non'
      : category ||
        (itemGroup.toLowerCase().includes('silver')
          ? 'Silver'
          : itemGroup.toLowerCase().includes('diamond')
            ? 'Diamond'
            : itemGroup.toLowerCase().includes('platinum')
              ? 'Platinum'
              : 'Gold')) as PresetCatalogItem['category'];
    const effectivePurity = derivedIsNon ? 0 : purity || (derivedCat === 'Silver' ? 92.5 : 91.6);
    const effectiveCode =
      itemCode.trim() || `IT${String(masterItems.length + 18).padStart(4, '0')}`;
    const effGroup =
      itemGroup || (derivedIsNon ? 'Non' : derivedCat === 'Silver' ? 'Silver 925' : effectivePurity >= 99 ? '24K Bullion' : '22K Gold');
    const effUom = uom || 'GRAM';
    const effRate = derivedIsNon ? 0 : purchaseRate > 0 ? purchaseRate : resolveAutoRate(derivedCat, effectivePurity);
    const safeQty = Math.max(1, qty || 1);

    const createdDef: PresetCatalogItem = {
      group: effGroup,
      category: derivedCat,
      type: effGroup,
      itemType: itemType || 'Ornament',
      design: design || 'Standard',
      name: cleanDisplayName,
      code: effectiveCode,
      purity: effectivePurity,
      defaultWt: grossWt,
      blackB: blackBeeds,
      stoneWt,
      diamondWt,
      bagWt,
      lossWt,
      lossPct,
      salesWastagePct,
      size: size || 'Std',
      mkgGm: makingRate,
      discPct: makingDiscountPct,
      stoneRate,
      diamondRate,
      fixRate,
      purRate: effRate,
      purWast: purWastagePct,
      purMkg: purMkgGm,
      reorderType,
      reorderVal,
      huid: huid.toUpperCase(),
      hallChg: hallmarkCharges || 45,
      hsn: hsnCode || (derivedCat === 'Silver' ? '71141110' : '71131910'),
      uom: effUom,
      weightOrQty: weightOrQty || 'WeightWise',
      description: description || `${effGroup} ${cleanDisplayName}`,
      salesman: salesman || 'Counter 1 (Senior Sales)',
      location: location || 'Shop Floor Display',
      shelfTray: shelfTray || 'Tray A-01 (Rings)',
      isUrd: isUrdMaster,
      sourceTag: addAsLoosePool ? 'Opening Pool' : 'Created',
      sourceStockId: editingStockId || undefined,
      imageUrl: itemImagePreview || undefined,
      total_stock_wt: openingMetrics.netWtAfterLoss,
      remaining_stock_wt: openingMetrics.netWtAfterLoss,
      total_stock_qty: safeQty,
      remaining_stock_qty: safeQty,
    };

    setMasterItems((prev) => {
      const idx = prev.findIndex(
        (m) =>
          m.code.toLowerCase() === effectiveCode.toLowerCase() ||
          m.name.trim().toLowerCase() === cleanDisplayName.toLowerCase()
      );
      const next = idx >= 0 ? prev.map((m, i) => (i === idx ? createdDef : m)) : [createdDef, ...prev];
      localDb.saveTable('erp_master_items', next, effectiveTenantId);
      return next;
    });
    cloudService.saveMasterItem(createdDef, effectiveTenantId);

    setItemCode(effectiveCode);
    setItemName(cleanDisplayName);
    setHasSelectedItem(true);

    if (mode === 'modify' && !editingStockId && grossWt <= 0) {
      setSavedNotice(`Modified Master Item "${cleanDisplayName}" (${effectiveCode})`);
      setTimeout(() => setSavedNotice(null), 2600);
      return;
    }

    if (activeTab === 'item_definition' && grossWt <= 0 && openingMetrics.finalWt <= 0) {
      setCategory(derivedCat);
      setItemGroup(effGroup);
      setPurity(effectivePurity);
      setUom(effUom);
      setPurchaseRate(effRate);
      if (!hsnCode) setHSNCode(createdDef.hsn);
      if (switchToOpeningAfterCreate) {
        setActiveTab('opening_stock');
        setSavedNotice(`Saved "${cleanDisplayName}" (${effectiveCode}) — add weights below`);
      } else {
        setSavedNotice(`Created "${cleanDisplayName}" (${effectiveCode}) — available for Opening Stock & Barcoding!`);
      }
      setTimeout(() => setSavedNotice(null), 3200);
      return;
    }

    if (grossWt <= 0 && openingMetrics.finalWt <= 0) {
      setSavedNotice('Please enter Gross Weight > 0 to add Opening Stock.');
      setTimeout(() => setSavedNotice(null), 2600);
      return;
    }

    const existingStockMatch = editingStockId
      ? stockItems.find((s) => s.id === editingStockId)
      : undefined;
    const isPoolStock = mode === 'modify' && existingStockMatch ? Boolean(existingStockMatch.is_loose) : addAsLoosePool;
    const prefix = isUrdMaster ? 'URD' : 'TAG';
    const nextTagNo = isPoolStock
      ? existingStockMatch?.tag_no || ''
      : existingStockMatch?.tag_no || `${prefix}-${effectivePurity >= 90 ? '916' : '750'}-${Math.floor(1000 + Math.random() * 9000)}`;
    const stockId = existingStockMatch?.id || `stk-open-${Date.now()}`;

    const stockPayload: StockItem = {
      id: stockId,
      item_name: cleanDisplayName,
      item_code: effectiveCode,
      item_group: effGroup,
      qty: safeQty,
      gross_wt: grossWt,
      net_wt: openingMetrics.netWtAfterLoss,
      fine_wt: derivedIsNon ? 0 : openingMetrics.fineWt,
      purity: effectivePurity,
      category: derivedCat,
      tag_no: nextTagNo || undefined,
      huid: huid.toUpperCase(),
      is_urd: isUrdMaster,
      is_loose: isPoolStock,
      is_printed: !isPoolStock && Boolean(existingStockMatch?.is_printed),
      rate_per_gm: effRate,
      total_value: openingMetrics.computedTotalValue,
      image_url: itemImagePreview || existingStockMatch?.image_url,
      source_invoice_no: existingStockMatch?.source_invoice_no || `OPEN-${effectiveCode}`,
      inward_date: existingStockMatch?.inward_date || new Date().toISOString().split('T')[0],
      black_b: blackBeeds,
      stone_wt: stoneWt,
      stone_rate: stoneRate,
      stone_amt: openingMetrics.stoneAmt,
      diamond_wt: diamondWt,
      diamond_rate: diamondRate,
      diamond_amt: openingMetrics.diamondAmt,
      bag_wt: bagWt,
      total_bag_wt: openingMetrics.totalBagWt,
      loss_wt: openingMetrics.effectiveLossWt,
      wastage_pct: salesWastagePct,
      final_wt: openingMetrics.finalWt,
      making_per_gm: makingType === 'Making Gram' ? makingRate : 0,
      making_pct: makingType === 'Making %' ? makingRate : 0,
      fix_rate: fixRate,
      reorder_val: reorderVal,
      salesman: salesman || 'Counter 1 (Senior Sales)',
      location: location || 'Shop Floor Display',
      shelf_tray: shelfTray || 'Tray A-01 (Rings)',
      size: size || 'Std',
      hsn_code: hsnCode || createdDef.hsn,
      description: description || `${effGroup} ${cleanDisplayName}`,
      pur_rate: effRate,
      pur_wastage_pct: purWastagePct,
      pur_making_per_gm: purMkgGm,
      hallmark_charges: hallmarkCharges || 45,
    };

    if (!isPoolStock && nextTagNo) {
      const newTag: BarcodeTagItem = {
        id: stockId,
        sr_no: tags.length + 1,
        tag_no: nextTagNo,
        item_name: cleanDisplayName,
        item_type: itemType || 'Ornament',
        category: derivedCat === 'Non' ? 'Gold' : derivedCat,
        tray: shelfTray,
        section: location,
        qty: safeQty,
        gross_wt: grossWt,
        net_wt: openingMetrics.netWtAfterLoss,
        purity: effectivePurity,
        black_b: blackBeeds,
        stone_wt: stoneWt,
        making_per_gm: makingRate,
        making_pct: makingType === 'Making %' ? makingRate : 0,
        size,
        hallmark_charges: hallmarkCharges,
        huid: huid.toUpperCase(),
        manual_tag: `M-${tags.length + 1}`,
        is_printed: Boolean(stockPayload.is_printed),
        is_loose: false,
        image_url: itemImagePreview || undefined,
        created_at: stockPayload.inward_date,
      };
      setSessionTags((prev) => [newTag, ...prev.filter((t) => t.id !== stockId)]);
      setSelectedTagId(newTag.id);
    }

    setEditingStockId(stockId);
    if (mode === 'modify' && existingStockMatch && onUpdateItem) {
      onUpdateItem(stockPayload);
      setSavedNotice(`Modified Opening Stock "${cleanDisplayName}" (${openingMetrics.finalWt.toFixed(3)}g)`);
    } else {
      onAddItem(stockPayload);
      setSavedNotice(
        `Saved ${isPoolStock ? 'Opening Pool (for Barcoding)' : `Tag ${nextTagNo}`} (${openingMetrics.finalWt.toFixed(3)}g • ${safeQty} pcs)`
      );
    }
    setTimeout(() => setSavedNotice(null), 3000);
  };

  const handleSaveAndGenerateTag = (switchToOpeningAfterCreate = false) => {
    persistItemRecord('save', switchToOpeningAfterCreate);
  };

  const handleModifyExistingItem = () => {
    if (!hasSelectedItem && !itemCode.trim() && !editingStockId) {
      setSavedNotice('Select an existing Item first using [V] or search dropdown before Modify');
      setTimeout(() => setSavedNotice(null), 2600);
      return;
    }
    persistItemRecord('modify', false);
  };

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setItemImagePreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  // Explicit two-theme styles (White Theme & Dark Theme only, zero OS dark: bleed)
  const inputCls = isDark
    ? 'bg-slate-800/90 border-white/20 text-white placeholder:text-slate-400 focus:border-rose-400'
    : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-[#97144d]';

  const labelCls = isDark ? 'text-slate-300' : 'text-slate-700';

  const subBtnCls = isDark
    ? 'border-white/20 bg-white/5 hover:bg-white/10 text-slate-200'
    : 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700';

  const modalOverlayCls = 'fixed inset-0 z-[115] flex items-center justify-center p-3 bg-black/45 animate-in fade-in';
  const modalBoxCls = isDark
    ? 'bg-[#0b1324] border border-white/20 text-white'
    : 'bg-white border border-slate-300 text-slate-900';

  const renderChildSubModal = (node: React.ReactNode) =>
    typeof document !== 'undefined' ? createPortal(node, document.body) : node;

  const catalogDropdownPortal =
    !dontViewList &&
    isItemDropdownOpen &&
    filteredCatalogItems.length > 0 &&
    dropdownRect &&
    typeof document !== 'undefined' &&
    createPortal(
      <div
        style={{
          position: 'fixed',
          ...(dropdownRect.bottom + 245 > window.innerHeight && dropdownRect.top > 245
            ? { bottom: Math.max(8, window.innerHeight - dropdownRect.top + 4) }
            : { top: Math.max(8, Math.min(dropdownRect.bottom, window.innerHeight - 250)) }),
          left: Math.max(
            10,
            Math.min(
              dropdownRect.left,
              window.innerWidth - Math.min(dropdownRect.width, window.innerWidth - 20) - 10
            )
          ),
          width: Math.min(dropdownRect.width, window.innerWidth - 20),
          zIndex: 9999,
        }}
        className={`max-h-60 overflow-y-auto border rounded-xl shadow-2xl py-1 divide-y divide-slate-500/10 text-xs ${isDark
          ? 'bg-[#0b1324] border-white/20 text-slate-100'
          : 'bg-white border-slate-300 text-slate-800'
          }`}
      >
        {filteredCatalogItems.map((item, idx) => {
          const isHighlighted = idx === highlightedIndex;
          const isItemNon = item.category === 'Non' || item.group.toLowerCase().trim() === 'non';
          const caretSummary = isItemNon
            ? 'Non • No Purity'
            : `${item.type || item.group} • ${item.purity}%`;
          const distinctCode =
            item.code && item.sourceTag && item.code.toLowerCase() === item.sourceTag.toLowerCase()
              ? ''
              : item.code;
          return (
            <div
              key={`${item.code}-${idx}`}
              onMouseDown={(e) => {
                e.preventDefault();
                handleSelectItem(item);
              }}
              onMouseEnter={() => setHighlightedIndex(idx)}
              className={`px-3 py-2 cursor-pointer flex flex-col gap-0.5 transition ${isHighlighted
                ? 'bg-[#97144d] text-white'
                : isDark
                  ? 'hover:bg-white/10 text-slate-100'
                  : 'hover:bg-rose-50 text-slate-800'
                }`}
            >
              <div className="flex items-start justify-between gap-2 w-full">
                <span className="font-semibold text-[12px] leading-snug break-words">
                  {item.name}
                </span>
                <span
                  className={`text-[10.5px] font-mono font-bold shrink-0 ${
                    isHighlighted ? 'text-amber-200' : 'text-emerald-500'
                  }`}
                >
                  {item.defaultWt}g
                </span>
              </div>
              <div className="flex items-center flex-wrap gap-1.5 w-full">
                {item.sourceTag && (
                  <span
                    className={`px-1.5 py-0.2 rounded text-[9.5px] font-bold shrink-0 ${
                      isHighlighted
                        ? 'bg-white/20 text-white'
                        : isDark
                          ? 'bg-amber-400/20 text-amber-300'
                          : 'bg-rose-100 text-[#97144d]'
                    }`}
                  >
                    {item.sourceTag}
                  </span>
                )}
                <span
                  className={`text-[10px] font-mono leading-snug ${
                    isHighlighted ? 'text-rose-100' : 'opacity-75'
                  }`}
                >
                  {caretSummary}{distinctCode ? ` • ${distinctCode}` : ''}
                </span>
              </div>
            </div>
          );
        })}
      </div>,
      document.body
    );

  useEffect(() => {
    const anySubOpen =
      showItemLookupModal ||
      showItemTypeModal ||
      showItemGroupModal ||
      showDesignModal ||
      showLocationModal ||
      showTrayModal;
    if (!anySubOpen) return;
    const onSubEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      if (showItemLookupModal) setShowItemLookupModal(false);
      else if (showItemTypeModal) setShowItemTypeModal(false);
      else if (showItemGroupModal) setShowItemGroupModal(false);
      else if (showDesignModal) setShowDesignModal(false);
      else if (showLocationModal) setShowLocationModal(false);
      else if (showTrayModal) setShowTrayModal(false);
    };
    window.addEventListener('keydown', onSubEsc, true);
    return () => window.removeEventListener('keydown', onSubEsc, true);
  }, [
    showItemLookupModal,
    showItemTypeModal,
    showItemGroupModal,
    showDesignModal,
    showLocationModal,
    showTrayModal,
  ]);

  return (
    <FocusedInputPopup
      title="Item Master"
      subtitle="Create Item, Opening Stock & Barcode RFID Tag Studio"
      hotkey="F2"
      popupId="masters:item_creation"
      branchLabel={branchLabel}
      onClose={onClose}
      onMinimize={onMinimize}
      isMinimized={isMinimized}
      maxWidth={dynamicPopupWidth}
      fitContent={true}
      noPadding={true}
    >
      <div className="flex flex-col max-h-[calc(100vh-56px)] select-none font-sans">
        {/* TOP TABS STRIP */}
        <div
          className={`flex items-center justify-between px-4 pt-1.5 border-b shrink-0 ${isDark ? 'border-white/10 bg-[#0b1324]' : 'border-slate-200 bg-slate-50/70'
            }`}
        >
          <div className="flex items-center space-x-1 text-xs">
            {[
              { id: 'item_definition' as const, label: 'Create Item' },
              { id: 'opening_stock' as const, label: 'Opening Stock' },
              { id: 'print_preview' as const, label: 'Thermal Tag Preview' },
            ].map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-1.5 font-semibold transition border-b-2 cursor-pointer ${isActive
                    ? isDark
                      ? 'border-[#e11d48] text-rose-300 font-bold bg-white/5 rounded-t-md'
                      : 'border-[#97144d] text-[#97144d] font-bold bg-white rounded-t-md'
                    : isDark
                      ? 'border-transparent text-slate-400 hover:text-white'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                    }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center space-x-2 pb-1">
            {isUrdMaster && (
              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/40 text-[10px] font-bold flex items-center space-x-1">
                <Flame className="w-3 h-3" />
                <span>URD Mode</span>
              </span>
            )}
            {savedNotice && (
              <span className="text-[11px] font-bold text-emerald-500 flex items-center space-x-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{savedNotice}</span>
              </span>
            )}
          </div>
        </div>

        {/* BODY CONTENT (Adaptive per tab, comfortable balanced height) */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-2">
          {/* TAB 1: CREATE ITEM (Minimal compact centered studio matching Reference Photo 2) */}
          {activeTab === 'item_definition' && (
            <div className="flex flex-col space-y-2.5 w-[470px] max-w-full mx-auto">
              <div className="flex justify-center">
                <label className={`flex items-center space-x-2 text-xs font-medium cursor-pointer ${labelCls}`}>
                  <input
                    type="checkbox"
                    checked={dontViewList}
                    onChange={(e) => {
                      setDontViewList(e.target.checked);
                      if (e.target.checked) setIsItemDropdownOpen(false);
                    }}
                    className="rounded border-slate-300 accent-[#97144d] cursor-pointer"
                  />
                  <span>Dont View List</span>
                </label>
              </div>

              <div className="space-y-2">
                {/* 1. * Item Name [ V ] */}
                <div className="flex items-center text-xs">
                  <label className={`w-28 text-right pr-2.5 font-semibold shrink-0 ${labelCls}`}>
                    * Item Name
                  </label>
                  <div className="flex-1 flex items-center space-x-1 relative">
                    <input
                      ref={createItemInputRef}
                      type="text"
                      value={itemName}
                      onChange={(e) => handleItemNameChange(e.target.value)}
                      onFocus={handleItemNameFocus}
                      onKeyDown={handleItemNameKeyDown}
                      onBlur={() => setTimeout(() => setIsItemDropdownOpen(false), 180)}
                      placeholder="-- Select or search Item --"
                      className={`flex-1 h-7 px-2 text-xs border rounded focus:outline-none ${inputCls}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowItemLookupModal(true)}
                      className="h-7 w-7 bg-[#97144d] hover:bg-[#831244] text-white font-bold text-xs rounded transition flex items-center justify-center cursor-pointer shrink-0"
                      title="Lookup Item List (V)"
                    >
                      V
                    </button>
                  </div>
                </div>

                {/* 2. * Item Type [ N ] */}
                <div className="flex items-center text-xs">
                  <label className={`w-28 text-right pr-2.5 font-semibold shrink-0 ${labelCls}`}>
                    * Item Type
                  </label>
                  <div className="flex-1 flex items-center space-x-1">
                    <select
                      value={itemType}
                      onChange={(e) => setItemType(e.target.value)}
                      className={`flex-1 h-7 px-2 text-xs border rounded focus:outline-none ${inputCls}`}
                    >
                      <option value="">-- Select Type --</option>
                      {itemTypes.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setShowItemTypeModal(true)}
                      className="h-7 w-7 bg-[#97144d] hover:bg-[#831244] text-white font-bold text-xs rounded transition flex items-center justify-center cursor-pointer shrink-0"
                      title="Add New Type (N)"
                    >
                      N
                    </button>
                  </div>
                </div>

                {/* 3. * Item Group [ N ] Purity */}
                <div className="flex items-center text-xs">
                  <label className={`w-28 text-right pr-2.5 font-semibold shrink-0 ${labelCls}`}>
                    * Item Group
                  </label>
                  <div className="flex-1 flex items-center space-x-1">
                    <select
                      value={itemGroup}
                      onChange={(e) => applyItemGroupChange(e.target.value)}
                      className={`flex-1 h-7 px-2 text-xs border rounded focus:outline-none ${inputCls}`}
                    >
                      <option value="">-- Select Group --</option>
                      {itemGroups.map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setShowItemGroupModal(true)}
                      className="h-7 w-7 bg-[#97144d] hover:bg-[#831244] text-white font-bold text-xs rounded transition flex items-center justify-center cursor-pointer shrink-0"
                      title="Add New Group (N)"
                    >
                      N
                    </button>
                    {!isNonGroup && (
                      <>
                        <span className={`text-xs font-semibold pl-1.5 pr-1 ${labelCls}`}>Purity</span>
                        <input
                          type="number"
                          step={0.1}
                          value={purity || ''}
                          placeholder="%"
                          onChange={(e) => setPurity(parseFloat(e.target.value) || 0)}
                          className={`w-16 h-7 px-1.5 text-xs font-mono text-right border rounded focus:outline-none ${inputCls}`}
                        />
                      </>
                    )}
                  </div>
                </div>

                {/* 4. Design [ N ] */}
                <div className="flex items-center text-xs">
                  <label className={`w-28 text-right pr-2.5 font-semibold shrink-0 ${labelCls}`}>
                    Design
                  </label>
                  <div className="flex-1 flex items-center space-x-1">
                    <select
                      value={design}
                      onChange={(e) => setDesign(e.target.value)}
                      className={`flex-1 h-7 px-2 text-xs border rounded focus:outline-none ${inputCls}`}
                    >
                      <option value="">-- Select Design --</option>
                      {designs.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setShowDesignModal(true)}
                      className="h-7 w-7 bg-[#97144d] hover:bg-[#831244] text-white font-bold text-xs rounded transition flex items-center justify-center cursor-pointer shrink-0"
                      title="Add New Design (N)"
                    >
                      N
                    </button>
                  </div>
                </div>

                {/* 5. * Weight / Qty */}
                <div className="flex items-center text-xs">
                  <label className={`w-28 text-right pr-2.5 font-semibold shrink-0 ${labelCls}`}>
                    * Weight / Qty
                  </label>
                  <select
                    value={weightOrQty}
                    onChange={(e) => setWeightOrQty(e.target.value as any)}
                    className={`flex-1 h-7 px-2 text-xs border rounded focus:outline-none ${inputCls}`}
                  >
                    <option value="">-- Select Mode --</option>
                    <option value="WeightWise">WeightWise</option>
                    <option value="QtyWise">QtyWise</option>
                    <option value="Both">Both</option>
                  </select>
                </div>

                {/* 6. * UOM */}
                <div className="flex items-center text-xs">
                  <label className={`w-28 text-right pr-2.5 font-semibold shrink-0 ${labelCls}`}>
                    * UOM
                  </label>
                  <select
                    value={uom}
                    onChange={(e) => setUom(e.target.value)}
                    className={`flex-1 h-7 px-2 text-xs border rounded font-mono focus:outline-none ${inputCls}`}
                  >
                    <option value="">-- Select UOM --</option>
                    <option value="GRAM">GRAM</option>
                    <option value="CARAT">CARAT</option>
                    <option value="QUANTITY">QUANTITY</option>
                    <option value="KG">KG</option>
                    <option value="DOZEN">DOZEN</option>
                  </select>
                </div>
              </div>

              <div className={`pt-1 text-center text-[11px] font-mono ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                {hasSelectedItem || itemName.trim() ? (
                  <>
                    Active Spec:{' '}
                    <span className={`font-bold ${isDark ? 'text-rose-400' : 'text-[#97144d]'}`}>
                      {itemGroup || '--'} • {itemType || '--'} • {design || '--'}{!isNonGroup ? ` • ${purity || 0}%` : ''}
                    </span>
                  </>
                ) : (
                  <span>Select an Item Name above to populate item details</span>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: OPENING STOCK (Exact 2-Column 16-Row Alignment, compact vertical sizing so action bar stays well above taskbar) */}
          {activeTab === 'opening_stock' && (
            <fieldset
              className={`border rounded-lg px-3.5 pb-2 pt-1 w-[780px] max-w-full ${isDark ? 'border-white/15 bg-white/[0.02]' : 'border-slate-300 bg-white'
                }`}
            >
              <legend className={`px-1.5 text-[11px] font-semibold flex items-center justify-between w-full ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                <span>Main</span>
                <label className="flex items-center space-x-1.5 text-[11px] font-medium cursor-pointer pr-1">
                  <input
                    type="checkbox"
                    checked={dontViewList}
                    onChange={(e) => {
                      setDontViewList(e.target.checked);
                      if (e.target.checked) setIsItemDropdownOpen(false);
                    }}
                    className="rounded border-slate-300 accent-[#97144d] cursor-pointer"
                  />
                  <span>Dont View List</span>
                </label>
              </legend>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-0.5 text-xs">
                {/* LEFT COLUMN (16 ROWS — exact original order) */}
                <div className="space-y-1">
                  <div className="flex items-center">
                    <span className="w-28 text-right pr-2 font-semibold shrink-0 text-[11px]" />
                    <input
                      type="text"
                      value={itemCode}
                      disabled
                      className={`w-36 h-6 px-2 text-xs rounded font-mono border ${isDark ? 'bg-white/5 border-white/10 text-slate-300' : 'bg-slate-100 border-slate-200 text-slate-600'
                        }`}
                    />
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      * Item Name
                    </label>
                    <div className="flex-1 flex items-center space-x-1 relative min-w-0">
                      <input
                        ref={openingItemInputRef}
                        type="text"
                        value={itemName}
                        onChange={(e) => handleItemNameChange(e.target.value)}
                        onFocus={handleItemNameFocus}
                        onKeyDown={handleItemNameKeyDown}
                        onBlur={() => setTimeout(() => setIsItemDropdownOpen(false), 180)}
                        placeholder="-- Select or search Item --"
                        className={`flex-1 min-w-0 h-6 px-1.5 text-xs border rounded focus:outline-none ${inputCls}`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowItemLookupModal(true)}
                        className="h-6 w-6 bg-[#97144d] hover:bg-[#831244] text-white font-bold text-xs rounded transition flex items-center justify-center cursor-pointer shrink-0"
                        title="Lookup list (V)"
                      >
                        V
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      Gross Weight
                    </label>
                    <input
                      type="number"
                      step={0.001}
                      value={grossWt || ''}
                      onChange={(e) => setGrossWt(parseFloat(e.target.value) || 0)}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs font-mono text-right border rounded focus:outline-none ${inputCls}`}
                    />
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      Net Weight
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={hasSelectedItem || grossWt > 0 ? `${netWt.toFixed(3)} g` : ''}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs font-mono font-bold text-right border rounded ${isDark
                        ? 'bg-emerald-950/40 border-emerald-700/50 text-emerald-300'
                        : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        }`}
                    />
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      Black Beets
                    </label>
                    <input
                      type="number"
                      step={0.001}
                      value={blackBeeds || ''}
                      onChange={(e) => setBlackBeeds(parseFloat(e.target.value) || 0)}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs font-mono text-right border rounded focus:outline-none ${inputCls}`}
                    />
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      Stone
                    </label>
                    <input
                      type="number"
                      step={0.001}
                      value={stoneWt || ''}
                      onChange={(e) => setStoneWt(parseFloat(e.target.value) || 0)}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs font-mono text-right border rounded focus:outline-none ${inputCls}`}
                    />
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      Diamond
                    </label>
                    <input
                      type="number"
                      step={0.01}
                      value={diamondWt || ''}
                      onChange={(e) => setDiamondWt(parseFloat(e.target.value) || 0)}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs font-mono text-right border rounded focus:outline-none ${inputCls}`}
                    />
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      Bag Wt
                    </label>
                    <input
                      type="number"
                      step={0.001}
                      value={bagWt || ''}
                      onChange={(e) => setBagWt(parseFloat(e.target.value) || 0)}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs font-mono text-right border rounded focus:outline-none ${inputCls}`}
                    />
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      Item Group
                    </label>
                    <select
                      value={itemGroup}
                      onChange={(e) => applyItemGroupChange(e.target.value)}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs border rounded focus:outline-none ${inputCls}`}
                    >
                      <option value="">-- Select Group --</option>
                      {itemGroups.map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>

                  {!isNonGroup && (
                    <div className="flex items-center">
                      <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                        Purity
                      </label>
                      <input
                        type="number"
                        step={0.1}
                        value={purity || ''}
                        onChange={(e) => {
                          const p = parseFloat(e.target.value) || 0;
                          setPurity(p);
                          if (p > 0) setPurchaseRate(resolveAutoRate(category || itemGroup, p));
                        }}
                        className={`flex-1 min-w-0 h-6 px-1.5 text-xs font-mono text-right border rounded focus:outline-none ${inputCls}`}
                      />
                    </div>
                  )}

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      Gold Loss (g / %)
                    </label>
                    <div className="flex-1 flex items-center space-x-1 min-w-0">
                      <input
                        type="number"
                        step={0.001}
                        min={0}
                        placeholder="Loss g"
                        value={lossWt || ''}
                        onChange={(e) => {
                          const v = Math.max(0, parseFloat(e.target.value) || 0);
                          setLossWt(v);
                          setLossPct(netWt > 0 ? roundTo((v / netWt) * 100, 2) : 0);
                        }}
                        className={`flex-1 min-w-0 h-6 px-1.5 text-xs font-mono text-right border rounded focus:outline-none ${inputCls}`}
                        title="Gold loss in grams (automatically deducts from Final Weight & Valuation)"
                      />
                      <input
                        type="number"
                        step={0.1}
                        min={0}
                        placeholder="%"
                        value={lossPct || ''}
                        onChange={(e) => {
                          const pct = Math.max(0, parseFloat(e.target.value) || 0);
                          setLossPct(pct);
                          setLossWt(0);
                        }}
                        className={`w-14 h-6 px-1 text-xs font-mono text-right border rounded focus:outline-none shrink-0 ${inputCls}`}
                        title="Gold loss % of Net Wt"
                      />
                    </div>
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      Final Wt (Purity)
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={hasSelectedItem || grossWt > 0 || finalWt > 0 ? `${finalWt.toFixed(3)} g` : ''}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs font-mono font-bold text-right border rounded ${isDark
                        ? 'bg-emerald-950/40 border-emerald-700/50 text-emerald-300'
                        : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        }`}
                      title={
                        isNonGroup
                          ? 'Auto-calculated (Non group): Net Wt - Gold Loss + Wastage'
                          : 'Auto-calculated on Purity basis: ((Net Wt - Gold Loss) × Purity%) + Wastage'
                      }
                    />
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      Qty
                    </label>
                    <input
                      type="number"
                      value={hasSelectedItem || qty > 0 ? qty : ''}
                      onChange={(e) => setQty(parseInt(e.target.value, 10) || 0)}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs font-mono text-right border rounded focus:outline-none ${inputCls}`}
                    />
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      Size
                    </label>
                    <input
                      type="text"
                      value={size}
                      onChange={(e) => setSize(e.target.value)}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs border rounded focus:outline-none ${inputCls}`}
                    />
                  </div>

                  <div className="flex items-center">
                    <select
                      value={makingType}
                      onChange={(e) => setMakingType(e.target.value as any)}
                      className={`w-28 h-6 text-right pr-1 font-semibold shrink-0 text-[11px] bg-transparent border-0 cursor-pointer focus:outline-none ${labelCls}`}
                    >
                      <option value="Making Gram">Making Gram</option>
                      <option value="Making %">Making %</option>
                    </select>
                    <input
                      type="number"
                      value={makingRate || ''}
                      onChange={(e) => setMakingRate(parseFloat(e.target.value) || 0)}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs font-mono text-right border rounded focus:outline-none ${inputCls}`}
                    />
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      Making Discount %
                    </label>
                    <input
                      type="number"
                      value={makingDiscountPct || ''}
                      onChange={(e) => setMakingDiscountPct(parseFloat(e.target.value) || 0)}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs font-mono text-right border rounded focus:outline-none ${inputCls}`}
                    />
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      Total Bag Wt
                    </label>
                    <input
                      type="number"
                      step={0.001}
                      value={totalBagWt || ''}
                      onChange={(e) => setTotalBagWt(parseFloat(e.target.value) || 0)}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs font-mono text-right border rounded focus:outline-none ${inputCls}`}
                    />
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      Sales Wastage %
                    </label>
                    <input
                      type="number"
                      step={0.1}
                      value={hasSelectedItem || salesWastagePct > 0 ? salesWastagePct : ''}
                      onChange={(e) => setSalesWastagePct(parseFloat(e.target.value) || 0)}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs font-mono text-right border rounded focus:outline-none ${inputCls}`}
                    />
                  </div>
                </div>

                {/* RIGHT COLUMN (16 ROWS — exact original order) */}
                <div className="space-y-1">
                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      Stone Rate
                    </label>
                    <input
                      type="number"
                      value={stoneRate || ''}
                      onChange={(e) => setStoneRate(parseFloat(e.target.value) || 0)}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs font-mono text-right border rounded focus:outline-none ${inputCls}`}
                    />
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      Diamond Rate
                    </label>
                    <input
                      type="number"
                      value={diamondRate || ''}
                      onChange={(e) => setDiamondRate(parseFloat(e.target.value) || 0)}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs font-mono text-right border rounded focus:outline-none ${inputCls}`}
                    />
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      Fix Rate
                    </label>
                    <input
                      type="number"
                      value={fixRate || ''}
                      onChange={(e) => setFixRate(parseFloat(e.target.value) || 0)}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs font-mono text-right border rounded focus:outline-none ${inputCls}`}
                    />
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      Purchase Rate
                    </label>
                    <input
                      type="number"
                      value={purchaseRate || ''}
                      onChange={(e) => setPurchaseRate(parseFloat(e.target.value) || 0)}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs font-mono text-right border rounded focus:outline-none ${inputCls}`}
                    />
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      Pur.Wastage %
                    </label>
                    <input
                      type="number"
                      step={0.1}
                      value={purWastagePct || ''}
                      onChange={(e) => setPurWastagePct(parseFloat(e.target.value) || 0)}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs font-mono text-right border rounded focus:outline-none ${inputCls}`}
                    />
                  </div>

                  <div className="flex items-center">
                    <select
                      value={purMkgType}
                      onChange={(e) => setPurMkgType(e.target.value as any)}
                      className={`w-28 h-6 text-right pr-1 font-semibold shrink-0 text-[11px] bg-transparent border-0 cursor-pointer focus:outline-none ${labelCls}`}
                    >
                      <option value="Pur.MKG/GM">Pur.MKG/GM</option>
                      <option value="Pur.MKG %">Pur.MKG %</option>
                    </select>
                    <input
                      type="number"
                      value={purMkgGm || ''}
                      onChange={(e) => setPurMkgGm(parseFloat(e.target.value) || 0)}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs font-mono text-right border rounded focus:outline-none ${inputCls}`}
                    />
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      Reorder
                    </label>
                    <div className="flex-1 flex items-center space-x-1 min-w-0">
                      <select
                        value={reorderType}
                        onChange={(e) => setReorderType(e.target.value as any)}
                        className={`w-12 h-6 px-1 text-xs border rounded focus:outline-none shrink-0 ${inputCls}`}
                      >
                        <option value="Q">Q</option>
                        <option value="W">W</option>
                      </select>
                      <input
                        type="number"
                        value={reorderVal || ''}
                        onChange={(e) => setReorderVal(parseFloat(e.target.value) || 0)}
                        className={`flex-1 min-w-0 h-6 px-1.5 text-xs font-mono text-right border rounded focus:outline-none ${inputCls}`}
                      />
                    </div>
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      HUID
                    </label>
                    <input
                      type="text"
                      maxLength={6}
                      value={huid}
                      onChange={(e) => setHuid(e.target.value.toUpperCase())}
                      placeholder="6-char Alphanumeric"
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs font-mono uppercase border rounded focus:outline-none ${inputCls}`}
                    />
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      HallM. Charges
                    </label>
                    <input
                      type="number"
                      value={hallmarkCharges || ''}
                      onChange={(e) => setHallmarkCharges(parseFloat(e.target.value) || 0)}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs font-mono text-right border rounded focus:outline-none ${inputCls}`}
                    />
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      HSN Code
                    </label>
                    <input
                      type="text"
                      value={hsnCode}
                      onChange={(e) => setHSNCode(e.target.value)}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs font-mono border rounded focus:outline-none ${inputCls}`}
                    />
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      Description
                    </label>
                    <input
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs border rounded focus:outline-none ${inputCls}`}
                    />
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as any)}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs border rounded focus:outline-none ${inputCls}`}
                    >
                      <option value="">-- Select --</option>
                      <option value="Gold">Gold</option>
                      <option value="Silver">Silver</option>
                      <option value="Diamond">Diamond</option>
                      <option value="Platinum">Platinum</option>
                    </select>
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      * Salesman
                    </label>
                    <select
                      value={salesman}
                      onChange={(e) => setSalesman(e.target.value)}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs border rounded focus:outline-none ${inputCls}`}
                    >
                      <option value="">-- Select --</option>
                      <option value="Counter 1 (Senior Sales)">Counter 1 (Senior Sales)</option>
                      <option value="Counter 2 (Jewellery Executive)">Counter 2 (Jewellery Executive)</option>
                      <option value="Showroom Floor Manager">Showroom Floor Manager</option>
                    </select>
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      Location
                    </label>
                    <div className="flex-1 flex items-center space-x-1 min-w-0">
                      <select
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        className={`flex-1 min-w-0 h-6 px-1.5 text-xs border rounded focus:outline-none ${inputCls}`}
                      >
                        <option value="">-- Select --</option>
                        {locations.map((loc) => (
                          <option key={loc} value={loc}>{loc}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setShowLocationModal(true)}
                        className="h-6 w-6 bg-[#97144d] hover:bg-[#831244] text-white font-bold text-xs rounded transition flex items-center justify-center cursor-pointer shrink-0"
                        title="Add Location (N)"
                      >
                        N
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      Shelf Tray
                    </label>
                    <div className="flex-1 flex items-center space-x-1 min-w-0">
                      <select
                        value={shelfTray}
                        onChange={(e) => setShelfTray(e.target.value)}
                        className={`flex-1 min-w-0 h-6 px-1.5 text-xs border rounded focus:outline-none ${inputCls}`}
                      >
                        <option value="">-- Select --</option>
                        {shelfTrays.map((tr) => (
                          <option key={tr} value={tr}>{tr}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setShowTrayModal(true)}
                        className="h-6 w-6 bg-[#97144d] hover:bg-[#831244] text-white font-bold text-xs rounded transition flex items-center justify-center cursor-pointer shrink-0"
                        title="Add Shelf Tray (N)"
                      >
                        N
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center pl-28 pt-0.5">
                    <label className={`flex items-center space-x-1.5 text-[11px] font-semibold cursor-pointer ${labelCls}`}>
                      <input
                        type="checkbox"
                        checked={useWeightMachine}
                        onChange={(e) => setUseWeightMachine(e.target.checked)}
                        className="rounded border-slate-300 accent-[#97144d] cursor-pointer"
                      />
                      <span>Use Weight Machine</span>
                    </label>
                    {useWeightMachine && (
                      <button
                        type="button"
                        onClick={handleReadScale}
                        className="ml-2 px-1.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-mono text-[10px] font-bold transition flex items-center space-x-1 cursor-pointer"
                        title="Read RS232 balance"
                      >
                        <Scale className="w-3 h-3" />
                        <span>Read</span>
                      </button>
                    )}
                    <label className={`flex items-center space-x-1.5 text-[11px] font-semibold cursor-pointer ${labelCls}`}>
                      <input
                        type="checkbox"
                        checked={addAsLoosePool}
                        onChange={(e) => setAddAsLoosePool(e.target.checked)}
                        className="rounded border-slate-300 accent-[#97144d] cursor-pointer"
                      />
                      <span>Barcode Source Pool</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* LIVE AUTO-CALCULATION & GOLD LOSS VALUATION STRIP */}
              <div
                className={`mt-2 px-3 py-1.5 rounded-lg border flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono ${isDark
                  ? 'bg-slate-900/80 border-white/10 text-slate-200'
                  : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
              >
                <span>
                  Deductions: <strong>-{openingMetrics.nonMetalDeductionWt.toFixed(3)}g</strong>
                </span>
                {openingMetrics.effectiveLossWt > 0 && (
                  <span className="text-rose-500 font-bold">
                    Gold Loss: -{openingMetrics.effectiveLossWt.toFixed(3)}g (-{formatCurrency(openingMetrics.lossValueReduction)})
                  </span>
                )}
                <span>
                  Final Wt ({isNonGroup ? 'Non' : `${purity}%`}): <strong className="text-emerald-600">{openingMetrics.finalWt.toFixed(3)}g</strong>
                </span>
                <span>
                  Metal Net: <strong>{openingMetrics.netWtAfterLoss.toFixed(3)}g</strong>
                </span>
                <span>
                  Net Making: <strong>{formatCurrency(openingMetrics.netMakingAmt)}</strong>
                </span>
                <span>
                  Valuation: <strong className="text-[#97144d]">{formatCurrency(openingMetrics.computedTotalValue)}</strong>
                </span>
              </div>
            </fieldset>
          )}

          {/* TAB 3: THERMAL TAG PREVIEW */}
          {activeTab === 'print_preview' && (
            <ThermalTagPreviewPanel
              tags={thermalTags}
              selectedTagId={selectedTagId}
              onSelectTag={(t) => setSelectedTagId(t.id)}
              title="Thermal Tag Preview & Barcode Studio"
              listTitle="Existing Tags"
              compact={true}
              companyName={companyName}
              huidLicense={huidLicense}
            />
          )}
        </div>

        {/* BOTTOM ACTION BAR (Balanced Executive Menu) */}
        <div
          className={`px-4 py-2 border-t flex items-center justify-between gap-2 shrink-0 ${isDark ? 'border-white/10 bg-[#080f1d]' : 'border-slate-200 bg-slate-50/90'
            }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleSaveAndGenerateTag(false)}
              className="px-4 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-[#db2777] to-[#be185d] hover:from-[#be185d] hover:to-[#9d174d] text-white shadow-sm transition cursor-pointer"
            >
              Save
            </button>
            <button
              type="button"
              onClick={handleModifyExistingItem}
              className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-sm transition cursor-pointer"
              title="Modify selected Master Item / Opening Stock record in place"
            >
              Modify
            </button>
            {activeTab === 'item_definition' && (
              <button
                type="button"
                onClick={() => handleSaveAndGenerateTag(true)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition cursor-pointer"
              >
                Save &amp; Add Opening Stock →
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (editingStockId && onDeleteItem) {
                  onDeleteItem(editingStockId);
                }
                if (itemCode.trim()) {
                  setMasterItems((prev) => {
                    const next = prev.filter((m) => m.code !== itemCode.trim());
                    localDb.saveTable('erp_master_items', next, effectiveTenantId);
                    return next;
                  });
                  cloudService.deleteMasterItem(itemCode.trim(), effectiveTenantId);
                }
                if (tags.length > 0 && selectedTagId) {
                  setDeletedTagIds((prev) => [...prev, selectedTagId]);
                  setSessionTags((prev) => prev.filter((t) => t.id !== selectedTagId));
                }
                resetItemDetails();
                setSavedNotice('Item deleted cleanly');
                setTimeout(() => setSavedNotice(null), 1800);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${subBtnCls}`}
            >
              Delete
            </button>

            <button
              type="button"
              onClick={resetItemDetails}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${subBtnCls}`}
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={onClose}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${subBtnCls}`}
            >
              Close
            </button>

            <button
              type="button"
              onClick={() => setShowHelpModal(true)}
              className={`h-7 w-7 rounded-lg text-xs font-bold transition cursor-pointer flex items-center justify-center border ${subBtnCls}`}
              title="Help (H)"
            >
              H
            </button>

            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              onChange={handleImagePick}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer flex items-center space-x-1.5 ${subBtnCls}`}
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>{itemImagePreview ? 'Image Added' : 'Add Image'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setIsUrdMaster((prev) => !prev);
              setPurity(isUrdMaster ? 91.6 : 75.0);
            }}
            className="px-4 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-sm transition cursor-pointer"
          >
            {isUrdMaster ? 'Standard Master' : 'URD Master'}
          </button>
        </div>
      </div>

      {catalogDropdownPortal}

      {/* [V] ITEM LOOKUP MODAL */}
      {showItemLookupModal && renderChildSubModal(
        <div
          data-modal-layer="true"
          className={modalOverlayCls}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowItemLookupModal(false);
          }}
        >
          <div className={`w-full max-w-lg rounded-xl shadow-2xl p-3 space-y-2 ${modalBoxCls}`}>
            <div className={`flex items-center justify-between border-b pb-1.5 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
              <span className={`text-xs font-bold ${isDark ? 'text-rose-400' : 'text-[#97144d]'}`}>
                Select Master Item (V)
              </span>
              <button type="button" onClick={() => setShowItemLookupModal(false)} className="p-1 text-slate-400 hover:text-rose-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1 max-h-72 overflow-y-auto pr-1">
              {allCatalogItems.map((item, idx) => {
                const isItemNon = item.category === 'Non' || item.group.toLowerCase().trim() === 'non';
                const caretSummary = isItemNon ? 'Non • No Purity' : `${item.type || item.group} • ${item.purity}%`;
                return (
                  <button
                    key={`${item.code}-${idx}`}
                    type="button"
                    onClick={() => {
                      handleSelectItem(item);
                      setShowItemLookupModal(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs border transition cursor-pointer flex flex-col gap-0.5 ${isDark
                      ? 'border-white/10 hover:bg-white/10 text-white'
                      : 'border-slate-200 hover:bg-rose-50 hover:border-[#97144d] text-slate-900'
                      }`}
                  >
                    <div className="flex items-start justify-between gap-2 w-full">
                      <span className="font-sans font-semibold text-[12px] leading-snug break-words">{item.name}</span>
                      <span className="text-[10.5px] font-mono text-emerald-500 font-bold shrink-0">{item.defaultWt}g</span>
                    </div>
                    <div className="flex items-center flex-wrap gap-1.5">
                      {item.sourceTag && (
                        <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-500 text-[9.5px] font-sans font-bold shrink-0">
                          {item.sourceTag}
                        </span>
                      )}
                      <span className="text-[10px] font-mono opacity-75">
                        {caretSummary} • {item.itemType}{item.code && item.code !== item.sourceTag ? ` • ${item.code}` : ''}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* [N] ITEM TYPE MODAL */}
      {showItemTypeModal && renderChildSubModal(
        <div
          data-modal-layer="true"
          className={modalOverlayCls}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowItemTypeModal(false);
          }}
        >
          <div className={`w-full max-w-sm rounded-xl shadow-2xl p-3 space-y-2 text-xs ${modalBoxCls}`}>
            <div className={`flex items-center justify-between border-b pb-1.5 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
              <span className={`font-bold ${isDark ? 'text-rose-400' : 'text-[#97144d]'}`}>Item Type Master [N]</span>
              <button type="button" onClick={() => setShowItemTypeModal(false)} className="p-1 text-slate-400"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className={labelCls}>Type Code:</span>
                <span className="font-mono font-bold">{newTypeCode}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className={labelCls}>* Type Name:</span>
                <input
                  type="text"
                  placeholder="e.g. Emitation / Casted"
                  value={newTypeName}
                  onChange={(e) => setNewTypeName(e.target.value)}
                  className={`w-44 px-2 py-1 rounded border text-xs ${inputCls}`}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className={labelCls}>* UOM:</span>
                <select
                  value={newTypeUom}
                  onChange={(e) => setNewTypeUom(e.target.value)}
                  className={`w-44 px-2 py-1 rounded border text-xs ${inputCls}`}
                >
                  <option value="GRAM">GRAM</option>
                  <option value="CARAT">CARAT</option>
                  <option value="QUANTITY">QUANTITY</option>
                </select>
              </div>
              <div className="flex items-center justify-between">
                <span className={labelCls}>HSN Code:</span>
                <input
                  type="text"
                  value={newTypeHsn}
                  onChange={(e) => setNewTypeHsn(e.target.value)}
                  className={`w-44 px-2 py-1 rounded border text-xs font-mono ${inputCls}`}
                />
              </div>
            </div>
            <div className={`pt-2 flex justify-end space-x-2 border-t ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
              <button type="button" onClick={() => setShowItemTypeModal(false)} className="px-3 py-1 text-xs">Cancel</button>
              <button
                type="button"
                onClick={() => {
                  if (newTypeName.trim()) {
                    setItemTypes([newTypeName.trim(), ...itemTypes]);
                    setItemType(newTypeName.trim());
                    setNewTypeName('');
                    setShowItemTypeModal(false);
                  }
                }}
                className="px-3 py-1 rounded text-xs font-bold bg-[#97144d] text-white"
              >
                Save Type
              </button>
            </div>
          </div>
        </div>
      )}

      {/* [N] ITEM GROUP MODAL */}
      {showItemGroupModal && renderChildSubModal(
        <div
          data-modal-layer="true"
          className={modalOverlayCls}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowItemGroupModal(false);
          }}
        >
          <div className={`w-full max-w-sm rounded-xl shadow-2xl p-3 space-y-2 text-xs ${modalBoxCls}`}>
            <div className={`flex items-center justify-between border-b pb-1.5 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
              <span className={`font-bold ${isDark ? 'text-rose-400' : 'text-[#97144d]'}`}>Item Group Master [N]</span>
              <button type="button" onClick={() => setShowItemGroupModal(false)} className="p-1 text-slate-400"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className={labelCls}>Code:</span>
                <span className="font-mono font-bold">{newGroupCode}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className={labelCls}>* Group Name:</span>
                <input
                  type="text"
                  placeholder="e.g. 22K Gold Antique"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  className={`w-44 px-2 py-1 rounded border text-xs ${inputCls}`}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className={labelCls}>Purity:</span>
                <input
                  type="number"
                  value={newGroupPurity}
                  onChange={(e) => setNewGroupPurity(parseFloat(e.target.value) || 91.6)}
                  className={`w-44 px-2 py-1 rounded border text-xs font-mono text-right ${inputCls}`}
                />
              </div>
            </div>
            <div className={`pt-2 flex justify-end space-x-2 border-t ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
              <button type="button" onClick={() => setShowItemGroupModal(false)} className="px-3 py-1 text-xs">Cancel</button>
              <button
                type="button"
                onClick={() => {
                  if (newGroupName.trim()) {
                    const nextGroups = [newGroupName.trim(), ...itemGroups];
                    setItemGroups(nextGroups);
                    localDb.saveTable('erp_item_groups', nextGroups, effectiveTenantId);
                    applyItemGroupChange(newGroupName.trim());
                    if (newGroupName.trim().toLowerCase() !== 'non') {
                      setPurity(newGroupPurity);
                    }
                    setNewGroupName('');
                    setShowItemGroupModal(false);
                  }
                }}
                className="px-3 py-1 rounded text-xs font-bold bg-[#97144d] text-white"
              >
                Save Group
              </button>
            </div>
          </div>
        </div>
      )}

      {/* [N] DESIGN MODAL */}
      {showDesignModal && renderChildSubModal(
        <div
          data-modal-layer="true"
          className={modalOverlayCls}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowDesignModal(false);
          }}
        >
          <div className={`w-full max-w-sm rounded-xl shadow-2xl p-3 space-y-2 text-xs ${modalBoxCls}`}>
            <div className={`flex items-center justify-between border-b pb-1.5 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
              <span className={`font-bold ${isDark ? 'text-rose-400' : 'text-[#97144d]'}`}>Design Category [N]</span>
              <button type="button" onClick={() => setShowDesignModal(false)} className="p-1 text-slate-400"><X className="w-4 h-4" /></button>
            </div>
            <input
              type="text"
              placeholder="e.g. Peacock Choker / Turkish Filigree"
              value={newDesignName}
              onChange={(e) => setNewDesignName(e.target.value)}
              className={`w-full px-2.5 py-1.5 rounded border text-xs ${inputCls}`}
            />
            <div className={`flex justify-end space-x-2 pt-2 border-t ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
              <button type="button" onClick={() => setShowDesignModal(false)} className="px-3 py-1 text-xs">Cancel</button>
              <button
                type="button"
                onClick={() => {
                  if (newDesignName.trim()) {
                    setDesigns([newDesignName.trim(), ...designs]);
                    setDesign(newDesignName.trim());
                    setNewDesignName('');
                    setShowDesignModal(false);
                  }
                }}
                className="px-3 py-1 bg-[#97144d] text-white text-xs font-bold rounded"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* [N] LOCATION MODAL */}
      {showLocationModal && renderChildSubModal(
        <div
          data-modal-layer="true"
          className={modalOverlayCls}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowLocationModal(false);
          }}
        >
          <div className={`w-full max-w-xs rounded-xl shadow-2xl p-3 space-y-2 text-xs ${modalBoxCls}`}>
            <div className={`flex items-center justify-between border-b pb-1 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
              <span className={`font-bold ${isDark ? 'text-rose-400' : 'text-[#97144d]'}`}>Add Stock Location</span>
              <button type="button" onClick={() => setShowLocationModal(false)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <input
              type="text"
              placeholder="Location name..."
              value={newLocationName}
              onChange={(e) => setNewLocationName(e.target.value)}
              className={`w-full px-2 py-1 rounded border text-xs ${inputCls}`}
            />
            <div className="flex justify-end space-x-2 pt-1">
              <button type="button" onClick={() => setShowLocationModal(false)} className="px-2 py-1 text-xs">Cancel</button>
              <button
                type="button"
                onClick={() => {
                  if (newLocationName.trim()) {
                    setLocations([newLocationName.trim(), ...locations]);
                    setLocation(newLocationName.trim());
                    setNewLocationName('');
                    setShowLocationModal(false);
                  }
                }}
                className="px-3 py-1 bg-[#97144d] text-white text-xs font-bold rounded"
              >
                Add
              </button>
            </div>
          </div>
        </div>
      )}

      {/* [N] SHELF TRAY MODAL */}
      {showTrayModal && renderChildSubModal(
        <div
          data-modal-layer="true"
          className={modalOverlayCls}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowTrayModal(false);
          }}
        >
          <div className={`w-full max-w-xs rounded-xl shadow-2xl p-3 space-y-2 text-xs ${modalBoxCls}`}>
            <div className={`flex items-center justify-between border-b pb-1 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
              <span className={`font-bold ${isDark ? 'text-rose-400' : 'text-[#97144d]'}`}>Add Shelf Tray</span>
              <button type="button" onClick={() => setShowTrayModal(false)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <input
              type="text"
              placeholder="Tray name..."
              value={newTrayName}
              onChange={(e) => setNewTrayName(e.target.value)}
              className={`w-full px-2 py-1 rounded border text-xs ${inputCls}`}
            />
            <div className="flex justify-end space-x-2 pt-1">
              <button type="button" onClick={() => setShowTrayModal(false)} className="px-2 py-1 text-xs">Cancel</button>
              <button
                type="button"
                onClick={() => {
                  if (newTrayName.trim()) {
                    setShelfTrays([newTrayName.trim(), ...shelfTrays]);
                    setShelfTray(newTrayName.trim());
                    setNewTrayName('');
                    setShowTrayModal(false);
                  }
                }}
                className="px-3 py-1 bg-[#97144d] text-white text-xs font-bold rounded"
              >
                Add
              </button>
            </div>
          </div>
        </div>
      )}

      {/* [H] FIELD HELP MODAL */}
      <FieldHelpModal
        isOpen={showHelpModal}
        onClose={() => setShowHelpModal(false)}
        screenName="Item Master & Opening Stock"
      />
    </FocusedInputPopup>
  );
};
