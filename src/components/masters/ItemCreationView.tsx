import React, { useState, useMemo, useRef } from 'react';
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

interface ItemCreationViewProps {
  onAddItem: (item: StockItem) => void;
  onClose: () => void;
  goldRate?: number;
  branchLabel?: string;
  initialTab?: 'item_definition' | 'opening_stock' | 'print_preview';
  companyName?: string;
  huidLicense?: string;
}

interface PresetCatalogItem {
  group: string;
  category: 'Gold' | 'Silver' | 'Diamond' | 'Platinum';
  type: string;
  itemType: string;
  design: string;
  name: string;
  code: string;
  purity: number;
  defaultWt: number;
  blackB: number;
  stoneWt: number;
  size: string;
  mkgGm: number;
  discPct: number;
  stoneRate: number;
  purRate: number;
  purWast: number;
  purMkg: number;
  reorderVal: number;
  huid: string;
  hallChg: number;
  hsn: string;
  uom: string;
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
  onClose,
  goldRate = 11120,
  branchLabel = 'All Branches',
  initialTab = 'item_definition',
  companyName,
  huidLicense,
}) => {
  const { isDark } = useTheme();
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<'item_definition' | 'opening_stock' | 'print_preview'>(initialTab);

  // Existing Tags Store
  const [tags, setTags] = useState<BarcodeTagItem[]>([
    {
      id: 'tag-1',
      sr_no: 1,
      tag_no: 'TAG-916-8821',
      item_name: '22K 916 Badam Peti Antique Choker',
      item_type: 'Necklace',
      category: 'Gold',
      tray: 'Tray A-01',
      section: 'Shop Floor Display',
      qty: 1,
      gross_wt: 24.65,
      net_wt: 23.85,
      purity: 91.6,
      black_b: 0.2,
      stone_wt: 0.6,
      making_per_gm: 480,
      making_pct: 0,
      size: '16"',
      hallmark_charges: 45,
      huid: 'B8K2M1',
      manual_tag: 'M-01',
      is_printed: true,
      is_loose: false,
      created_at: '2026-11-25',
    },
    {
      id: 'tag-2',
      sr_no: 2,
      tag_no: 'TAG-916-8822',
      item_name: '22K 916 Jents Angathi Royal Ring',
      item_type: 'Ring',
      category: 'Gold',
      tray: 'Tray R-03',
      section: 'Counter 1 Case',
      qty: 1,
      gross_wt: 8.25,
      net_wt: 8.25,
      purity: 91.6,
      black_b: 0,
      stone_wt: 0,
      making_per_gm: 420,
      making_pct: 0,
      size: '22',
      hallmark_charges: 45,
      huid: 'B9K3N4',
      manual_tag: 'M-02',
      is_printed: true,
      is_loose: false,
      created_at: '2026-11-25',
    },
  ]);

  const [selectedTagId, setSelectedTagId] = useState<string>(tags[0].id);

  // Form State - Unselected initially until user selects an item
  const [itemCode, setItemCode] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemType, setItemType] = useState('');
  const [itemGroup, setItemGroup] = useState('');
  const [design, setDesign] = useState('');
  const [weightOrQty, setWeightOrQty] = useState<'WeightWise' | 'QtyWise' | 'Both' | ''>('');
  const [uom, setUom] = useState('');
  const [hasSelectedItem, setHasSelectedItem] = useState(false);
  const [dontViewList, setDontViewList] = useState(false);
  const [isItemDropdownOpen, setIsItemDropdownOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  // Master Catalog Definitions (Inwarded stock is handled exclusively on the Barcode Management screen)
  const allCatalogItems = useMemo<(PresetCatalogItem & { sourceTag?: string })[]>(() => {
    return PRESET_CATALOG_ITEMS;
  }, []);

  // Filter catalog items dynamically as user types
  const filteredCatalogItems = useMemo(() => {
    if (!itemName || itemName.trim() === '') return allCatalogItems;
    const q = itemName.toLowerCase().trim();
    return allCatalogItems.filter((item) => {
      const fullLabel = `${item.group} : ${item.type} : ${item.name} : 0 : ${item.code}`.toLowerCase();
      return (
        fullLabel.includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.type.toLowerCase().includes(q) ||
        (item.sourceTag || '').toLowerCase().includes(q)
      );
    });
  }, [itemName, allCatalogItems]);

  const resetItemDetails = () => {
    setHasSelectedItem(false);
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
    setReorderVal(0);
    setHuid('');
    setHallmarkCharges(0);
    setHSNCode('');
    setDescription('');
    setCategory('');
    setSalesman('');
    setLocation('');
    setShelfTray('');
  };

  const handleSelectItem = (item: PresetCatalogItem) => {
    const fullLabel = `${item.group} : ${item.type} : ${item.name} : 0 : ${item.code}`;
    const computedFinal = parseFloat(Math.max(0, item.defaultWt - item.blackB - item.stoneWt).toFixed(3));
    setHasSelectedItem(true);
    setItemName(fullLabel);
    setItemCode(item.code);
    setItemType(item.itemType);
    setItemGroup(item.type);
    setDesign(item.design);
    setWeightOrQty('WeightWise');
    setUom(item.uom);
    setPurity(item.purity);
    setGrossWt(item.defaultWt);
    setBlackBeeds(item.blackB);
    setStoneWt(item.stoneWt);
    setDiamondWt(0);
    setBagWt(0);
    setFinalWt(computedFinal);
    setQty(1);
    setSize(item.size);
    setMakingRate(item.mkgGm);
    setMakingDiscountPct(item.discPct);
    setSalesWastagePct(0);
    setStoneRate(item.stoneRate);
    setPurchaseRate(item.purRate);
    setPurWastagePct(item.purWast);
    setPurMkgGm(item.purMkg);
    setReorderVal(item.reorderVal);
    setHuid(item.huid);
    setHallmarkCharges(item.hallChg);
    setHSNCode(item.hsn);
    setDescription(`${item.type} ${item.name} — ${item.design}`);
    setCategory(item.category);
    setSalesman('Sagar Wadkar (Counter 1)');
    setLocation('Shop Floor Display');
    setShelfTray('Tray A-01 (Rings)');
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
    } else {
      setIsItemDropdownOpen(false);
    }
  };

  const handleItemNameFocus = () => {
    if (!dontViewList) {
      setIsItemDropdownOpen(true);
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
  const [category, setCategory] = useState<'Gold' | 'Silver' | 'Diamond' | 'Platinum' | ''>('');
  const [salesman, setSalesman] = useState('');
  const [location, setLocation] = useState('');
  const [shelfTray, setShelfTray] = useState('');
  const [useWeightMachine, setUseWeightMachine] = useState(false);
  const [isUrdMaster, setIsUrdMaster] = useState(false);
  const [itemImagePreview, setItemImagePreview] = useState<string | null>(null);

  // Sub-master Lists
  const [itemTypes, setItemTypes] = useState([
    'Necklace', 'Ring', 'Bangle', 'Earring', 'Chain', 'Mangalsutra',
    'Bracelet', 'Pendant', 'Coin', 'Anklet', 'Emitation / Casted',
  ]);
  const [itemGroups, setItemGroups] = useState([
    '22K Gold', '18K Gold', '24K Bullion', 'Silver 925', 'Platinum 950', 'Diamond Jewellery',
  ]);
  const [designs, setDesigns] = useState([
    'Antique', 'Temple', 'Kolkata Filigree', 'Rajkot Plain', 'Italian Hollow', 'Jadau / Polki', 'Men Ring',
  ]);
  const [locations, setLocations] = useState([
    'Shop Floor Display', 'Main Safe Vault', 'Counter 1 Bridal Showcase', 'Counter 2 Daily Wear', 'Workshop Inward',
  ]);
  const [shelfTrays, setShelfTrays] = useState([
    'Tray A-01 (Rings)', 'Tray N-04 (Necklaces)', 'Tray B-12 (Bangles)', 'Tray E-02 (Earrings)',
  ]);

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

  // Automatically compute Net Weight = Gross - BlackBeeds - StoneWt - (Diamond*0.2) - BagWt
  const netWt = useMemo(() => {
    const calculated = grossWt - blackBeeds - stoneWt - (diamondWt * 0.2) - bagWt;
    return calculated > 0 ? parseFloat(calculated.toFixed(3)) : 0;
  }, [grossWt, blackBeeds, stoneWt, diamondWt, bagWt]);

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
    setFinalWt(simulated);
  };

  const handleSaveAndGenerateTag = () => {
    if (!itemName.trim()) {
      setSavedNotice('Please enter an Item Name');
      setTimeout(() => setSavedNotice(null), 2200);
      return;
    }

    const prefix = isUrdMaster ? 'URD' : 'TAG';
    const effectivePurity = purity || 91.6;
    const effectiveCategory = (category || 'Gold') as 'Gold' | 'Silver' | 'Diamond' | 'Platinum';
    const newTagNo = `${prefix}-${effectivePurity >= 90 ? '916' : '750'}-${Math.floor(1000 + Math.random() * 9000)}`;
    const newTag: BarcodeTagItem = {
      id: `tag-${Date.now()}`,
      sr_no: tags.length + 1,
      tag_no: newTagNo,
      item_name: itemName,
      item_type: itemType || 'Ornament',
      category: effectiveCategory,
      tray: shelfTray,
      section: location,
      qty: Math.max(1, qty),
      gross_wt: grossWt,
      net_wt: netWt,
      purity: effectivePurity,
      black_b: blackBeeds,
      stone_wt: stoneWt,
      making_per_gm: makingRate,
      making_pct: makingType === 'Making %' ? makingRate : 0,
      size,
      hallmark_charges: hallmarkCharges,
      huid: huid.toUpperCase(),
      manual_tag: `M-${tags.length + 1}`,
      is_printed: true,
      is_loose: false,
      created_at: new Date().toISOString().split('T')[0],
    };

    setTags((prev) => [newTag, ...prev]);
    setSelectedTagId(newTag.id);

    const fineWt = parseFloat(((netWt * effectivePurity) / 100).toFixed(3));
    const unitRate = purchaseRate || goldRate;
    onAddItem({
      id: newTag.id,
      item_name: itemName,
      qty: Math.max(1, qty),
      gross_wt: grossWt,
      net_wt: netWt,
      fine_wt: fineWt,
      purity: effectivePurity,
      category: effectiveCategory,
      tag_no: newTagNo,
      huid: huid.toUpperCase(),
      is_urd: isUrdMaster,
      is_loose: false,
      rate_per_gm: unitRate,
      total_value: Math.round(netWt * unitRate),
    });

    setSavedNotice(`Saved ${newTagNo}`);
    setTimeout(() => setSavedNotice(null), 2600);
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

  const modalOverlayCls = 'fixed inset-0 z-[100] flex items-center justify-center p-3 bg-black/45 animate-in fade-in';
  const modalBoxCls = isDark
    ? 'bg-[#0b1324] border border-white/20 text-white'
    : 'bg-white border border-slate-300 text-slate-900';

  return (
    <FocusedInputPopup
      title="Item Master"
      subtitle="Create Item, Opening Stock & Barcode RFID Tag Studio"
      branchLabel={branchLabel}
      onClose={onClose}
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

                    {!dontViewList && isItemDropdownOpen && filteredCatalogItems.length > 0 && (
                      <div
                        className={`absolute left-0 top-full mt-1 z-50 w-full max-h-44 overflow-y-auto border rounded-lg shadow-xl py-1 text-xs font-mono ${isDark
                          ? 'bg-slate-900 border-white/20 text-slate-100'
                          : 'bg-white border-slate-300 text-slate-800'
                          }`}
                      >
                        {filteredCatalogItems.map((item, idx) => {
                          const fullLabel = `${item.group} : ${item.type} : ${item.name} : 0 : ${item.code}`;
                          const isHighlighted = idx === highlightedIndex;
                          return (
                            <div
                              key={item.code}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                handleSelectItem(item);
                              }}
                              onMouseEnter={() => setHighlightedIndex(idx)}
                              className={`px-2.5 py-1 cursor-pointer flex items-center justify-between transition ${isHighlighted
                                ? 'bg-[#97144d] text-white font-bold'
                                : isDark
                                  ? 'hover:bg-white/10'
                                  : 'hover:bg-rose-50'
                                }`}
                            >
                              <span className="truncate flex items-center gap-1.5">
                                {item.sourceTag && (
                                  <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-500 text-[9.5px] font-sans font-bold shrink-0">
                                    {item.sourceTag}
                                  </span>
                                )}
                                <span className="truncate">{fullLabel}</span>
                              </span>
                              <span className="text-[10px] opacity-75 shrink-0 ml-2">{item.defaultWt}g</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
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
                      onChange={(e) => setItemGroup(e.target.value)}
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
                    <span className={`text-xs font-semibold pl-1.5 pr-1 ${labelCls}`}>Purity</span>
                    <input
                      type="number"
                      step={0.1}
                      value={purity || ''}
                      placeholder="%"
                      onChange={(e) => setPurity(parseFloat(e.target.value) || 0)}
                      className={`w-16 h-7 px-1.5 text-xs font-mono text-right border rounded focus:outline-none ${inputCls}`}
                    />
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
                      {itemGroup || '--'} • {itemType || '--'} • {design || '--'} • {purity || 0}%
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

                      {!dontViewList && isItemDropdownOpen && filteredCatalogItems.length > 0 && (
                        <div
                          className={`absolute left-0 top-full mt-1 z-50 w-full sm:w-[340px] max-h-44 overflow-y-auto border rounded-lg shadow-xl py-1 text-xs font-mono ${isDark
                            ? 'bg-slate-900 border-white/20 text-slate-100'
                            : 'bg-white border-slate-300 text-slate-800'
                            }`}
                        >
                          {filteredCatalogItems.map((item, idx) => {
                            const fullLabel = `${item.group} : ${item.type} : ${item.name} : 0 : ${item.code}`;
                            const isHighlighted = idx === highlightedIndex;
                            return (
                              <div
                                key={item.code}
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  handleSelectItem(item);
                                }}
                                onMouseEnter={() => setHighlightedIndex(idx)}
                                className={`px-2 py-1 cursor-pointer flex items-center justify-between transition ${isHighlighted
                                  ? 'bg-[#97144d] text-white font-bold'
                                  : isDark
                                    ? 'hover:bg-white/10'
                                    : 'hover:bg-rose-50'
                                  }`}
                              >
                                <span className="truncate">{fullLabel}</span>
                                <span className="text-[10px] opacity-75 shrink-0 ml-2">{item.defaultWt}g</span>
                              </div>
                            );
                          })}
                        </div>
                      )}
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
                      Purity
                    </label>
                    <input
                      type="number"
                      step={0.1}
                      value={purity || ''}
                      onChange={(e) => setPurity(parseFloat(e.target.value) || 91.6)}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs font-mono text-right border rounded focus:outline-none ${inputCls}`}
                    />
                  </div>

                  <div className="flex items-center">
                    <label className={`w-28 text-right pr-2 font-semibold shrink-0 text-[11px] ${labelCls}`}>
                      Final Weight
                    </label>
                    <input
                      type="number"
                      step={0.001}
                      value={finalWt || ''}
                      onChange={(e) => setFinalWt(parseFloat(e.target.value) || 0)}
                      className={`flex-1 min-w-0 h-6 px-1.5 text-xs font-mono text-right border rounded focus:outline-none ${inputCls}`}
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
                  </div>
                </div>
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
              onClick={handleSaveAndGenerateTag}
              className="px-4 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-[#db2777] to-[#be185d] hover:from-[#be185d] hover:to-[#9d174d] text-white shadow-sm transition cursor-pointer"
            >
              Save
            </button>

            <button
              type="button"
              onClick={() => {
                if (tags.length > 1) {
                  const next = tags.filter((t) => t.id !== selectedTagId);
                  setTags(next);
                  setSelectedTagId(next[0].id);
                  setSavedNotice('Deleted tag');
                  setTimeout(() => setSavedNotice(null), 1800);
                }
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

      {/* [V] ITEM LOOKUP MODAL */}
      {showItemLookupModal && (
        <div className={modalOverlayCls}>
          <div className={`w-full max-w-md rounded-xl shadow-2xl p-3 space-y-2 ${modalBoxCls}`}>
            <div className={`flex items-center justify-between border-b pb-1.5 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
              <span className={`text-xs font-bold ${isDark ? 'text-rose-400' : 'text-[#97144d]'}`}>
                Select Master Item (V)
              </span>
              <button type="button" onClick={() => setShowItemLookupModal(false)} className="p-1 text-slate-400 hover:text-rose-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1 max-h-60 overflow-y-auto pr-1">
              {allCatalogItems.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => {
                    handleSelectItem(item);
                    setShowItemLookupModal(false);
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded text-xs font-mono border transition cursor-pointer flex items-center justify-between ${isDark
                    ? 'border-white/10 hover:bg-white/10 text-white'
                    : 'border-slate-200 hover:bg-rose-50 hover:border-[#97144d] text-slate-900'
                    }`}
                >
                  <span className="font-semibold flex items-center gap-1.5 truncate">
                    {item.sourceTag && (
                      <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-500 text-[9.5px] font-sans font-bold shrink-0">
                        {item.sourceTag}
                      </span>
                    )}
                    <span className="truncate">{item.group} : {item.type} : {item.name} : 0 : {item.code}</span>
                  </span>
                  <span className="text-[10px] opacity-65 font-bold shrink-0 ml-2">{item.defaultWt}g</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* [N] ITEM TYPE MODAL */}
      {showItemTypeModal && (
        <div className={modalOverlayCls}>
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
      {showItemGroupModal && (
        <div className={modalOverlayCls}>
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
                    setItemGroups([newGroupName.trim(), ...itemGroups]);
                    setItemGroup(newGroupName.trim());
                    setPurity(newGroupPurity);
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
      {showDesignModal && (
        <div className={modalOverlayCls}>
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
      {showLocationModal && (
        <div className={modalOverlayCls}>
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
      {showTrayModal && (
        <div className={modalOverlayCls}>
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
