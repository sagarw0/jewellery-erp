import React, { useMemo, useState } from 'react';
import {
  Gem,
  QrCode,
  Link2,
  Copy,
  Check,
  ExternalLink,
  Send,
  Plus,
  Search,
  Eye,
  EyeOff,
  Power,
  Tag,
  Download,
  Printer,
  MessageCircle,
  Store,
  Sparkles,
  Save,
  X,
} from 'lucide-react';
import { CatalogueEnquiry, ShopCatalogueConfig, StockItem } from '../../types/erp';
import { useTheme } from '../../context/ThemeContext';
import { formatCurrency, formatWeight } from '../../utils/calculations';
import {
  buildCatalogueProducts,
  buildShopCatalogueUrl,
  isStockItemPublishedForShop,
  resolveStockItemImage,
  sanitizeShopSlug,
} from '../../utils/catalogueEngine';
import { buildQrSvgString } from '../../utils/qrCodeGenerator';

export interface CatalogueManagerViewProps {
  shops: ShopCatalogueConfig[];
  selectedShopId: string;
  onSelectShopId: (shopId: string) => void;
  onSaveShop: (shop: ShopCatalogueConfig) => void;
  onAddShop: (shop: ShopCatalogueConfig) => void;
  stockItems: StockItem[];
  onUpdateStockItem: (updated: StockItem) => void;
  onBulkSetPublish: (published: boolean) => void;
  enquiries: CatalogueEnquiry[];
  onUpdateEnquiryStatus: (enquiryId: string, status: CatalogueEnquiry['status']) => void;
  onOpenStorefrontPreview: (shopSlug: string) => void;
  onOpenNamabhItem: (itemId: string) => void;
  gold24kRate: number;
  gold22kRate: number;
  silverRate: number;
}

export const CatalogueManagerView: React.FC<CatalogueManagerViewProps> = ({
  shops,
  selectedShopId,
  onSelectShopId,
  onSaveShop,
  onAddShop,
  stockItems,
  onUpdateStockItem,
  onBulkSetPublish,
  enquiries,
  onUpdateEnquiryStatus,
  onOpenStorefrontPreview,
  onOpenNamabhItem,
  gold24kRate,
  gold22kRate,
  silverRate,
}) => {
  const { isDark } = useTheme();
  const activeShop =
    shops.find((s) => s.shopId === selectedShopId) || shops[0];

  const [tab, setTab] = useState<'products' | 'enquiries'>('products');
  const [searchTerm, setSearchTerm] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [showAddShopModal, setShowAddShopModal] = useState(false);

  const [newShopName, setNewShopName] = useState('');
  const [newShopCity, setNewShopCity] = useState('');
  const [newShopAddress, setNewShopAddress] = useState('');
  const [newShopSalesman, setNewShopSalesman] = useState('');
  const [newShopPhone, setNewShopPhone] = useState('');

  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [priceOverrideDraft, setPriceOverrideDraft] = useState<string>('');
  const [descOverrideDraft, setDescOverrideDraft] = useState<string>('');

  const shopUrl = activeShop ? buildShopCatalogueUrl(activeShop.shopSlug) : '';
  const qrSvgString = useMemo(
    () => (shopUrl ? buildQrSvgString(shopUrl, '#1e0612', '#ffffff') : ''),
    [shopUrl]
  );
  const qrDataUrl = useMemo(
    () => (qrSvgString ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvgString)}` : ''),
    [qrSvgString]
  );

  const syncedViews = useMemo(() => {
    const map = new Map<string, number>();
    if (!activeShop) return map;
    const views = buildCatalogueProducts(stockItems, { ...activeShop, showPrices: true }, {
      gold24kRate,
      gold22kRate,
      silverRate,
    });
    views.forEach((v) => map.set(v.id, v.unitPriceInr));
    return map;
  }, [stockItems, activeShop, gold24kRate, gold22kRate, silverRate]);

  const filteredStock = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return stockItems.filter((item) => {
      if (catFilter !== 'All' && item.category.toLowerCase() !== catFilter.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        item.item_name.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        (item.tag_no && item.tag_no.toLowerCase().includes(q)) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [stockItems, searchTerm, catFilter]);

  const publishedCount = useMemo(
    () =>
      activeShop
        ? stockItems.filter((i) => isStockItemPublishedForShop(i, activeShop.shopId)).length
        : 0,
    [stockItems, activeShop]
  );

  const handleDownloadQrSvg = () => {
    if (!qrSvgString || !activeShop) return;
    const blob = new Blob([qrSvgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeShop.shopSlug}-catalogue-qr.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadQrPng = () => {
    if (!qrDataUrl || !activeShop) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, 512, 512);
        const a = document.createElement('a');
        a.href = canvas.toDataURL('image/png');
        a.download = `${activeShop.shopSlug}-catalogue-qr.png`;
        a.click();
      }
    };
    img.src = qrDataUrl;
  };

  const handleCreateShop = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShopName.trim() || !newShopPhone.trim()) return;
    const id = `shop-${Date.now().toString().slice(-5)}`;
    const slug = sanitizeShopSlug(`${newShopName}-${newShopCity || id}`);
    const created: ShopCatalogueConfig = {
      shopId: id,
      shopSlug: slug,
      shopName: newShopName.trim(),
      city: newShopCity.trim() || 'Mumbai',
      address: newShopAddress.trim() || 'Main Jewellery Arcade',
      tagline: 'BIS 916 Hallmarked Fine Jewellery • Live Showroom Stock',
      salesmanName: newShopSalesman.trim() || 'Showroom Concierge',
      salesmanPhone: newShopPhone.trim(),
      enabled: true,
      showPrices: true,
      showWeights: true,
      makingChargePct: 10,
      updatedAt: new Date().toISOString(),
    };
    onAddShop(created);
    onSelectShopId(created.shopId);
    setShowAddShopModal(false);
    setNewShopName('');
    setNewShopCity('');
    setNewShopAddress('');
    setNewShopSalesman('');
    setNewShopPhone('');
  };

  const cardCls = isDark
    ? 'bg-[#121a2d] border-white/10 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const inputCls = isDark
    ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500'
    : 'bg-white border-slate-300 text-slate-900';

  if (!activeShop) return null;

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* Header Toolbar */}
      <div className={`rounded-2xl border p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-xs ${cardCls}`}>
        <div className="flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-[#97144d] text-white shadow-xs shrink-0">
            <Store className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base font-bold">Digital Jewellery Catalogue &amp; QR Storefront</h1>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                  activeShop.enabled
                    ? 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30'
                    : 'bg-rose-500/15 text-rose-500 border-rose-500/30'
                }`}
              >
                {activeShop.enabled ? 'Catalogue Live' : 'Catalogue Disabled'}
              </span>
            </div>
            <p className="text-xs opacity-70">
              Share unique showroom links &amp; QR codes, toggle item publishing synced live with inventory, and track customer enquiries.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {shops.map((s) => (
            <button
              key={s.shopId}
              type="button"
              onClick={() => onSelectShopId(s.shopId)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                s.shopId === activeShop.shopId
                  ? 'bg-[#97144d] text-white shadow'
                  : isDark
                    ? 'bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300'
                    : 'bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700'
              }`}
            >
              {s.city} Showroom
            </button>
          ))}

          <button
            type="button"
            onClick={() => setShowAddShopModal(true)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Shop</span>
          </button>
        </div>
      </div>

      {/* Shop Settings, Shareable Link & QR Code Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Controls & Shop Configuration */}
        <div className={`lg:col-span-8 rounded-2xl border p-4 space-y-4 shadow-xs ${cardCls}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-500/15">
            <div>
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>{activeShop.shopName}</span>
              </h2>
              <p className="text-[11px] opacity-70">{activeShop.address}</p>
            </div>

            {/* Master Enable/Disable & Price Visibility Toggles */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() =>
                  onSaveShop({
                    ...activeShop,
                    enabled: !activeShop.enabled,
                    updatedAt: new Date().toISOString(),
                  })
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition ${
                  activeShop.enabled
                    ? 'bg-emerald-500/15 text-emerald-600 border-emerald-500/35'
                    : 'bg-rose-500/15 text-rose-500 border-rose-500/35'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                <span>{activeShop.enabled ? 'Catalogue Enabled' : 'Catalogue Disabled'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onSaveShop({
                    ...activeShop,
                    showPrices: !activeShop.showPrices,
                    updatedAt: new Date().toISOString(),
                  })
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition ${
                  activeShop.showPrices
                    ? 'bg-sky-500/15 text-sky-600 border-sky-500/35'
                    : 'bg-amber-500/15 text-amber-600 border-amber-500/35'
                }`}
              >
                {activeShop.showPrices ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>{activeShop.showPrices ? 'Prices Visible' : 'Prices Hidden'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block text-[10.5px] font-bold uppercase opacity-70 mb-1">
                Unique Shop URL Slug
              </label>
              <input
                type="text"
                value={activeShop.shopSlug}
                onChange={(e) =>
                  onSaveShop({
                    ...activeShop,
                    shopSlug: sanitizeShopSlug(e.target.value),
                    updatedAt: new Date().toISOString(),
                  })
                }
                className={`w-full rounded-xl border px-3 py-1.5 font-mono font-semibold ${inputCls}`}
              />
            </div>

            <div>
              <label className="block text-[10.5px] font-bold uppercase opacity-70 mb-1">
                Salesman Name (Enquiries)
              </label>
              <input
                type="text"
                value={activeShop.salesmanName}
                onChange={(e) =>
                  onSaveShop({
                    ...activeShop,
                    salesmanName: e.target.value,
                    updatedAt: new Date().toISOString(),
                  })
                }
                className={`w-full rounded-xl border px-3 py-1.5 font-semibold ${inputCls}`}
              />
            </div>

            <div>
              <label className="block text-[10.5px] font-bold uppercase opacity-70 mb-1">
                Salesman WhatsApp Mobile
              </label>
              <input
                type="text"
                value={activeShop.salesmanPhone}
                onChange={(e) =>
                  onSaveShop({
                    ...activeShop,
                    salesmanPhone: e.target.value,
                    updatedAt: new Date().toISOString(),
                  })
                }
                className={`w-full rounded-xl border px-3 py-1.5 font-mono font-semibold ${inputCls}`}
              />
            </div>
          </div>

          {/* Shareable Shop Link Bar */}
          <div className={`p-3 rounded-xl border space-y-2 ${isDark ? 'bg-[#081020] border-white/15' : 'bg-slate-50 border-slate-200'}`}>
            <div className="flex items-center justify-between text-[11px] font-bold uppercase opacity-75">
              <span className="inline-flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-[#97144d]" />
                Shareable Shop Catalogue URL ({publishedCount} Published Items)
              </span>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                readOnly
                value={shopUrl}
                className={`flex-1 rounded-xl border px-3 py-2 font-mono text-xs font-semibold ${inputCls}`}
              />
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(shopUrl).catch(() => {});
                    setCopiedUrl(true);
                    setTimeout(() => setCopiedUrl(false), 1600);
                  }}
                  className="px-3 py-2 rounded-xl border border-slate-500/25 font-bold text-xs inline-flex items-center gap-1.5 hover:bg-slate-500/10 cursor-pointer whitespace-nowrap"
                >
                  {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedUrl ? 'Copied Link' : 'Copy Link'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenStorefrontPreview(activeShop.shopSlug)}
                  className="px-3.5 py-2 rounded-xl bg-[#97144d] hover:bg-[#7d103f] text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-xs cursor-pointer whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Storefront</span>
                </button>

                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    `Browse our latest BIS 916 Jewellery Collection at *${activeShop.shopName}*:\n${shopUrl}`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-xs cursor-pointer whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Scannable Shop QR Code Card */}
        <div className={`lg:col-span-4 rounded-2xl border p-4 flex flex-col items-center justify-between gap-3 shadow-xs ${cardCls}`}>
          <div className="w-full flex items-center justify-between">
            <span className="text-xs font-bold inline-flex items-center gap-1.5">
              <QrCode className="w-4 h-4 text-[#97144d]" />
              Shop QR Standee Code
            </span>
            <span className="text-[10px] font-mono opacity-65">{activeShop.city}</span>
          </div>

          <div className="p-3 rounded-2xl bg-white border border-slate-200 shadow-inner flex flex-col items-center gap-1.5">
            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt={`QR Code for ${activeShop.shopName}`}
                className="w-36 h-36 object-contain"
              />
            )}
            <span className="text-[10px] font-bold tracking-wide text-slate-700 uppercase">
              Scan to Explore {activeShop.city} Catalogue
            </span>
          </div>

          <div className="w-full grid grid-cols-3 gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={handleDownloadQrPng}
              className="py-1.5 px-2 rounded-xl border border-slate-500/25 font-semibold inline-flex items-center justify-center gap-1 hover:bg-slate-500/10 cursor-pointer"
            >
              <Download className="w-3 h-3" /> PNG
            </button>
            <button
              type="button"
              onClick={handleDownloadQrSvg}
              className="py-1.5 px-2 rounded-xl border border-slate-500/25 font-semibold inline-flex items-center justify-center gap-1 hover:bg-slate-500/10 cursor-pointer"
            >
              <Download className="w-3 h-3" /> SVG
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="py-1.5 px-2 rounded-xl border border-slate-500/25 font-semibold inline-flex items-center justify-center gap-1 hover:bg-slate-500/10 cursor-pointer"
            >
              <Printer className="w-3 h-3" /> Print
            </button>
          </div>
        </div>
      </div>

      {/* Tabs: Inventory Publishing Sync vs Incoming Enquiries */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('products')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
              tab === 'products'
                ? 'bg-[#97144d] text-white shadow'
                : `${cardCls} border`
            }`}
          >
            <Gem className="w-3.5 h-3.5" />
            <span>Inventory Catalogue Sync ({stockItems.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('enquiries')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
              tab === 'enquiries'
                ? 'bg-[#97144d] text-white shadow'
                : `${cardCls} border`
            }`}
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>Customer Enquiries ({enquiries.length})</span>
          </button>
        </div>

        {tab === 'products' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onBulkSetPublish(true)}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
            >
              Publish All Retail Stock
            </button>
            <button
              type="button"
              onClick={() => onBulkSetPublish(false)}
              className="px-3 py-1.5 rounded-xl border border-slate-500/25 text-xs font-bold hover:bg-slate-500/10 cursor-pointer"
            >
              Unpublish All
            </button>
          </div>
        )}
      </div>

      {/* Tab 1: Inventory Publishing & Pricing Sync */}
      {tab === 'products' && (
        <div className={`rounded-2xl border overflow-hidden shadow-xs ${cardCls}`}>
          <div className="p-3 border-b border-slate-500/15 flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 opacity-50 absolute left-3 top-2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search item name, Item ID, tag or category..."
                className={`w-full rounded-xl border pl-9 pr-3 py-1.5 text-xs ${inputCls}`}
              />
            </div>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${inputCls}`}
            >
              <option value="All">All Categories</option>
              <option value="Gold">Gold</option>
              <option value="Diamond">Diamond</option>
              <option value="Silver">Silver</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr
                  className={`border-b text-[10.5px] uppercase font-bold ${
                    isDark ? 'bg-[#081020] text-slate-300 border-white/10' : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}
                >
                  <th className="py-2.5 pl-4 pr-2">Image &amp; Product</th>
                  <th className="py-2.5 px-2">Unique ID / Tag</th>
                  <th className="py-2.5 px-2 text-center">Category</th>
                  <th className="py-2.5 px-2 text-right">Stock / Net Wt</th>
                  <th className="py-2.5 px-2 text-right">Synced Price</th>
                  <th className="py-2.5 px-2 text-center">Catalogue Visibility</th>
                  <th className="py-2.5 pl-2 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-white/10' : 'divide-slate-200/80'}`}>
                {filteredStock.map((item) => {
                  const published = isStockItemPublishedForShop(item, activeShop.shopId);
                  const img = resolveStockItemImage(item);
                  const livePrice = syncedViews.get(item.id) || item.total_value;
                  const isEditing = editingPriceId === item.id;

                  return (
                    <tr key={item.id} className={isDark ? 'hover:bg-white/[0.03]' : 'hover:bg-slate-50/70'}>
                      <td className="py-2.5 pl-4 pr-2">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={img}
                            alt={item.item_name}
                            className="w-10 h-10 rounded-lg object-cover border border-amber-500/30 shrink-0"
                          />
                          <div>
                            <div className="font-bold text-xs">{item.item_name}</div>
                            {item.catalogue_description && (
                              <div className="text-[10px] opacity-70 truncate max-w-[240px]">
                                {item.catalogue_description}
                              </div>
                            )}
                            {item.is_urd && (
                              <span className="text-[9.5px] px-1.5 py-0.2 rounded bg-rose-500/15 text-rose-500 font-bold">
                                URD Scrap
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-2.5 px-2 font-mono text-[11px]">
                        <div className="font-bold text-[#d9467e]">{item.id}</div>
                        <div className="opacity-70">{item.tag_no || 'UNTAGGED'}</div>
                      </td>

                      <td className="py-2.5 px-2 text-center whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-md border border-slate-500/20 font-mono text-[10.5px] font-semibold">
                          {item.category} &bull; {item.purity}%
                        </span>
                      </td>

                      <td className="py-2.5 px-2 text-right font-mono whitespace-nowrap">
                        <div className={item.qty > 0 ? 'font-bold text-emerald-600' : 'font-bold text-rose-500'}>
                          {item.qty} pcs
                        </div>
                        <div className="text-[10.5px] opacity-75">{formatWeight(item.net_wt)}</div>
                      </td>

                      <td className="py-2.5 px-2 text-right font-mono whitespace-nowrap">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="number"
                              value={priceOverrideDraft}
                              onChange={(e) => setPriceOverrideDraft(e.target.value)}
                              placeholder="Auto"
                              className={`w-24 rounded-lg border px-2 py-1 text-right text-xs ${inputCls}`}
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const parsed = parseFloat(priceOverrideDraft);
                                onUpdateStockItem({
                                  ...item,
                                  catalogue_price_override: !isNaN(parsed) && parsed > 0 ? parsed : undefined,
                                  catalogue_description: descOverrideDraft.trim() || undefined,
                                });
                                setEditingPriceId(null);
                              }}
                              className="p-1.5 rounded-lg bg-emerald-600 text-white cursor-pointer"
                            >
                              <Save className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPriceId(null)}
                              className="p-1.5 rounded-lg bg-slate-500 text-white cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div>
                            <div className="font-bold">
                              {activeShop.showPrices ? formatCurrency(livePrice) : 'Hidden'}
                            </div>
                            {item.catalogue_price_override && (
                              <span className="text-[9.5px] text-amber-500 font-sans font-bold">
                                Fixed Override
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="py-2.5 px-2 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateStockItem({
                              ...item,
                              catalogue_published: !published,
                            })
                          }
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer border transition ${
                            published
                              ? 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30 hover:bg-emerald-500/25'
                              : 'bg-slate-500/15 text-slate-500 border-slate-500/25 hover:bg-slate-500/25'
                          }`}
                        >
                          {published ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                          <span>{published ? 'Published' : 'Unpublished'}</span>
                        </button>
                      </td>

                      <td className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap space-x-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPriceId(item.id);
                            setPriceOverrideDraft(
                              item.catalogue_price_override ? String(item.catalogue_price_override) : ''
                            );
                            setDescOverrideDraft(item.catalogue_description || '');
                          }}
                          className="px-2 py-1 rounded-lg border border-slate-500/25 text-[11px] font-semibold hover:bg-slate-500/10 cursor-pointer"
                        >
                          Edit Price
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenNamabhItem(item.id)}
                          className="px-2.5 py-1 rounded-lg bg-[#97144d]/10 text-[#97144d] hover:bg-[#97144d]/20 text-[11px] font-bold cursor-pointer"
                        >
                          Inspect ID
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Live Customer Enquiries with Direct Namabh Item Link */}
      {tab === 'enquiries' && (
        <div className={`rounded-2xl border overflow-hidden shadow-xs ${cardCls}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr
                  className={`border-b text-[10.5px] uppercase font-bold ${
                    isDark ? 'bg-[#081020] text-slate-300 border-white/10' : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}
                >
                  <th className="py-2.5 pl-4 pr-2">Enquired Item</th>
                  <th className="py-2.5 px-2">Unique Item ID</th>
                  <th className="py-2.5 px-2">Shop</th>
                  <th className="py-2.5 px-2">Customer Details</th>
                  <th className="py-2.5 px-2">Status</th>
                  <th className="py-2.5 pl-2 pr-4 text-right">Namabh Direct Action</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-white/10' : 'divide-slate-200/80'}`}>
                {enquiries.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center opacity-65">
                      No customer catalogue enquiries logged yet. Click &quot;Open Storefront&quot; and test &quot;Enquire Now&quot; on any item!
                    </td>
                  </tr>
                ) : (
                  enquiries.map((enq) => (
                    <tr key={enq.id}>
                      <td className="py-2.5 pl-4 pr-2">
                        <div className="flex items-center gap-2.5">
                          {enq.itemImage && (
                            <img
                              src={enq.itemImage}
                              alt={enq.itemName}
                              className="w-10 h-10 rounded-lg object-cover border border-amber-500/30 shrink-0"
                            />
                          )}
                          <div>
                            <div className="font-bold">{enq.itemName}</div>
                            <div className="text-[10.5px] opacity-70">
                              {enq.category} &bull; {enq.purity}% &bull;{' '}
                              {enq.displayPrice ? formatCurrency(enq.displayPrice) : 'Price Hidden'}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-2.5 px-2 font-mono">
                        <span className="font-bold text-[#d9467e] inline-flex items-center gap-1">
                          <Tag className="w-3 h-3" /> {enq.itemId}
                        </span>
                        <div className="text-[10px] opacity-65">{enq.tagNo}</div>
                      </td>

                      <td className="py-2.5 px-2">{enq.shopName}</td>

                      <td className="py-2.5 px-2">
                        <div className="font-semibold">{enq.customerName || 'Walk-in / Online Guest'}</div>
                        {enq.customerPhone && <div className="font-mono text-[10.5px]">{enq.customerPhone}</div>}
                        {enq.customerNote && <div className="text-[10.5px] opacity-75 italic">&ldquo;{enq.customerNote}&rdquo;</div>}
                      </td>

                      <td className="py-2.5 px-2">
                        <select
                          value={enq.status}
                          onChange={(e) =>
                            onUpdateEnquiryStatus(enq.id, e.target.value as CatalogueEnquiry['status'])
                          }
                          className={`rounded-lg border px-2 py-1 text-[11px] font-bold ${inputCls}`}
                        >
                          <option value="New">New</option>
                          <option value="Contacted">Contacted</option>
                          <option value="Converted">Converted</option>
                        </select>
                      </td>

                      <td className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenNamabhItem(enq.itemId)}
                          className="px-3 py-1.5 rounded-xl bg-[#97144d] hover:bg-[#7d103f] text-white text-[11px] font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>Open Item in Namabh</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add New Shop Catalogue Modal */}
      {showAddShopModal && (
        <div
          className="fixed inset-0 z-[100] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowAddShopModal(false)}
        >
          <form
            onSubmit={handleCreateShop}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden text-xs ${cardCls}`}
          >
            <div className="px-4 py-3 bg-[#97144d] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">Create Unique Shop Catalogue Link</h3>
              <button type="button" onClick={() => setShowAddShopModal(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              <div>
                <label className="block text-[10.5px] font-bold uppercase opacity-75 mb-1">* Shop / Showroom Name</label>
                <input
                  required
                  type="text"
                  value={newShopName}
                  onChange={(e) => setNewShopName(e.target.value)}
                  placeholder="e.g. Royal Jewellers — Flagship Showroom"
                  className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10.5px] font-bold uppercase opacity-75 mb-1">City</label>
                  <input
                    type="text"
                    value={newShopCity}
                    onChange={(e) => setNewShopCity(e.target.value)}
                    placeholder="e.g. Bandra Mumbai"
                    className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-bold uppercase opacity-75 mb-1">* Salesman WhatsApp</label>
                  <input
                    required
                    type="text"
                    value={newShopPhone}
                    onChange={(e) => setNewShopPhone(e.target.value)}
                    placeholder="9820011223"
                    className={`w-full rounded-xl border px-3 py-2 font-mono ${inputCls}`}
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10.5px] font-bold uppercase opacity-75 mb-1">Assigned Salesman Name</label>
                <input
                  type="text"
                  value={newShopSalesman}
                  onChange={(e) => setNewShopSalesman(e.target.value)}
                  placeholder="e.g. Aarav Joshi"
                  className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
                />
              </div>
              <div>
                <label className="block text-[10.5px] font-bold uppercase opacity-75 mb-1">Showroom Address</label>
                <input
                  type="text"
                  value={newShopAddress}
                  onChange={(e) => setNewShopAddress(e.target.value)}
                  placeholder="Street, Landmark, Pincode"
                  className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
                />
              </div>
            </div>

            <div className="px-4 py-2.5 border-t border-slate-500/20 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddShopModal(false)}
                className="px-3 py-1.5 rounded-xl border border-slate-500/25 font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-[#97144d] hover:bg-[#7d103f] text-white font-bold cursor-pointer"
              >
                Generate Shop Link &amp; QR
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
