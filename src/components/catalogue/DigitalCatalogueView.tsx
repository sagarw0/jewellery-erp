import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  MessageCircle,
  Send,
  Gem,
  ShieldCheck,
  MapPin,
  Phone,
  Sparkles,
  X,
  ArrowLeft,
  Check,
  Copy,
  Sun,
  Moon,
  Tag,
  Lock,
  ExternalLink,
  SlidersHorizontal,
} from 'lucide-react';
import { CatalogueEnquiry, ShopCatalogueConfig, StockItem } from '../../types/erp';
import { useTheme } from '../../context/ThemeContext';
import { formatCurrency } from '../../utils/calculations';
import {
  buildCatalogueEnquiryPayload,
  buildCatalogueProducts,
  CatalogueProductView,
} from '../../utils/catalogueEngine';
import { formatWhatsAppDigits } from '../../utils/partnerLinks';

export interface DigitalCatalogueViewProps {
  shop: ShopCatalogueConfig;
  allShops?: ShopCatalogueConfig[];
  stockItems: StockItem[];
  gold24kRate: number;
  gold22kRate: number;
  silverRate: number;
  highlightedItemId?: string;
  onSelectShopSlug?: (slug: string) => void;
  onSubmitEnquiry: (enquiry: CatalogueEnquiry) => void;
  onOpenNamabhItem?: (itemId: string) => void;
  onExitStorefront?: () => void;
}

export const DigitalCatalogueView: React.FC<DigitalCatalogueViewProps> = ({
  shop,
  allShops = [],
  stockItems,
  gold24kRate,
  gold22kRate,
  silverRate,
  highlightedItemId,
  onSelectShopSlug,
  onSubmitEnquiry,
  onOpenNamabhItem,
  onExitStorefront,
}) => {
  const { isDark, setTheme } = useTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedPurity, setSelectedPurity] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'wt_asc'>('featured');

  const [zoomedProduct, setZoomedProduct] = useState<CatalogueProductView | null>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [enquireProduct, setEnquireProduct] = useState<CatalogueProductView | null>(null);

  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custNote, setCustNote] = useState('');
  const [enquiryToast, setEnquiryToast] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const products = useMemo(
    () =>
      buildCatalogueProducts(stockItems, shop, {
        gold24kRate,
        gold22kRate,
        silverRate,
      }),
    [stockItems, shop, gold24kRate, gold22kRate, silverRate]
  );

  useEffect(() => {
    if (!highlightedItemId) return;
    const match = products.find(
      (p) => p.id === highlightedItemId || p.tagNo === highlightedItemId
    );
    if (match) {
      setZoomedProduct(match);
      setZoomLevel(1);
    }
  }, [highlightedItemId, products.length]);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    products.forEach((p) => {
      counts.set(p.category, (counts.get(p.category) || 0) + 1);
    });
    return [
      { label: 'All', count: products.length },
      ...Array.from(counts.entries()).map(([label, count]) => ({ label, count })),
    ];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategory !== 'All' && p.category.toLowerCase() !== selectedCategory.toLowerCase()) {
        return false;
      }
      if (selectedPurity === '24K' && p.purity < 99) return false;
      if (selectedPurity === '22K' && (p.purity < 90 || p.purity >= 99)) return false;
      if (selectedPurity === '18K' && (p.purity < 70 || p.purity >= 90)) return false;
      if (selectedPurity === 'Silver' && p.category.toLowerCase() !== 'silver') return false;
      if (q) {
        return (
          p.name.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q) ||
          p.tagNo.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
        );
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'price_asc') sorted.sort((a, b) => a.unitPriceInr - b.unitPriceInr);
    else if (sortBy === 'price_desc') sorted.sort((a, b) => b.unitPriceInr - a.unitPriceInr);
    else if (sortBy === 'wt_asc') sorted.sort((a, b) => a.unitNetWt - b.unitNetWt);
    else sorted.sort((a, b) => Number(b.inStock) - Number(a.inStock));
    return sorted;
  }, [products, selectedCategory, selectedPurity, searchQuery, sortBy]);

  const activeEnquiryPreview = useMemo(() => {
    if (!enquireProduct) return null;
    return buildCatalogueEnquiryPayload(enquireProduct, shop, {
      name: custName,
      phone: custPhone,
      note: custNote,
    });
  }, [enquireProduct, shop, custName, custPhone, custNote]);

  const handleOpenZoom = (p: CatalogueProductView) => {
    setZoomedProduct(p);
    setZoomLevel(1);
  };

  const handleOpenEnquire = (p: CatalogueProductView) => {
    setEnquireProduct(p);
    setCustNote('');
  };

  const handleSendWhatsAppEnquiry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEnquiryPreview || !enquireProduct) return;
    onSubmitEnquiry(activeEnquiryPreview.record);
    window.open(activeEnquiryPreview.whatsappUrl, '_blank');
    setEnquiryToast(
      `WhatsApp enquiry prepared for ${enquireProduct.name} (ID: ${enquireProduct.id}) and sent to ${shop.salesmanName}.`
    );
    setEnquireProduct(null);
    setTimeout(() => setEnquiryToast(null), 5000);
  };

  const surfaceCls = isDark
    ? 'bg-[#070b14] text-slate-100'
    : 'bg-[#fdfbf8] text-slate-900';
  const cardCls = isDark
    ? 'bg-[#121a2d] border-white/10 text-slate-100'
    : 'bg-white border-stone-200/90 text-slate-900';
  const inputCls = isDark
    ? 'bg-[#0b1324] border-white/15 text-white placeholder-slate-400'
    : 'bg-white border-stone-300 text-slate-900 placeholder-slate-400';

  return (
    <div className={`min-h-screen w-full ${surfaceCls} font-sans`}>
      {/* Luxury Showroom Header */}
      <header className="bg-gradient-to-r from-[#5c082d] via-[#871144] to-[#4a0623] text-white sticky top-0 z-30 shadow-lg border-b border-amber-400/20">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-300 via-amber-400 to-amber-600 text-[#4a0623] flex items-center justify-center shadow-md shrink-0">
              <Gem className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-sm sm:text-base font-bold tracking-wide truncate">
                  {shop.shopName}
                </h1>
                <span className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[10px] font-bold uppercase whitespace-nowrap">
                  BIS 916 Certified
                </span>
              </div>
              <p className="text-[11px] text-rose-100/85 truncate flex items-center gap-1.5">
                <MapPin className="w-3 h-3 shrink-0 text-amber-300" />
                <span>{shop.address}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Live Bullion Rate Pill */}
            <div className="hidden lg:flex items-center gap-2 px-3 py-1 rounded-full bg-black/25 border border-white/15 text-[11px] font-mono">
              <span className="text-amber-300 font-bold">24K: ₹{gold24kRate.toLocaleString('en-IN')}/g</span>
              <span className="opacity-40">&bull;</span>
              <span className="text-emerald-300 font-bold">22K: ₹{gold22kRate.toLocaleString('en-IN')}/g</span>
            </div>

            {onSelectShopSlug && allShops.length > 1 && (
              <select
                value={shop.shopSlug}
                onChange={(e) => onSelectShopSlug(e.target.value)}
                aria-label="Switch showroom branch catalogue"
                className="px-2.5 py-1.5 rounded-xl bg-black/30 border border-white/20 text-xs font-semibold text-white cursor-pointer"
              >
                {allShops.map((s) => (
                  <option key={s.shopId} value={s.shopSlug} className="bg-[#38061c] text-white">
                    {s.city} Showroom
                  </option>
                ))}
              </select>
            )}

            <a
              href={`https://wa.me/${formatWhatsAppDigits(shop.salesmanPhone)}?text=${encodeURIComponent(
                `Namaste ${shop.salesmanName}, I am browsing the ${shop.shopName} Digital Catalogue.`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold shadow cursor-pointer whitespace-nowrap"
            >
              <Phone className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Chat Salesman</span>
            </a>

            <button
              type="button"
              onClick={() => setTheme(isDark ? 'apple-glass' : 'modern-dark')}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              title="Toggle light or dark storefront view"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4" />}
            </button>

            {onExitStorefront && (
              <button
                type="button"
                onClick={onExitStorefront}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white text-[#6a0a34] hover:bg-rose-50 text-xs font-bold shadow cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Namabh ERP</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Hero Tagline Banner */}
      <section className="max-w-7xl mx-auto px-3.5 sm:px-6 pt-5 pb-2">
        <div
          className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs ${
            isDark
              ? 'bg-gradient-to-r from-[#171226] via-[#1c1324] to-[#121a2d] border-amber-400/20'
              : 'bg-gradient-to-r from-rose-50/90 via-amber-50/75 to-white border-amber-300/60'
          }`}
        >
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 text-[10.5px] font-bold uppercase tracking-wider">
              <Sparkles className="w-3 h-3" />
              <span>Digital Boutique Collection &bull; Live Showroom Stock</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold tracking-tight">{shop.tagline}</h2>
            <p className="text-xs opacity-75">
              Tap any jewellery image to zoom in high detail, or click <strong>Enquire Now</strong> to connect directly with{' '}
              <strong>{shop.salesmanName}</strong> on WhatsApp.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0 text-xs">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-600 border border-emerald-500/30 font-bold">
              <ShieldCheck className="w-4 h-4" />
              <span>{products.length} Curated Designs</span>
            </span>
          </div>
        </div>
      </section>

      {enquiryToast && (
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 pt-2">
          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-600 text-xs font-bold flex items-center justify-between">
            <span>{enquiryToast}</span>
            <button type="button" onClick={() => setEnquiryToast(null)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-3.5 sm:px-6 py-4 space-y-5">
        {!shop.enabled ? (
          <div className={`rounded-2xl border p-8 sm:p-12 text-center space-y-4 shadow-sm ${cardCls}`}>
            <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 text-amber-600 flex items-center justify-center">
              <Lock className="w-7 h-7" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h3 className="text-lg font-bold">Digital Catalogue Currently Paused</h3>
              <p className="text-xs opacity-75 leading-relaxed">
                <strong>{shop.shopName}</strong> has temporarily paused public browsing while updating showroom collections. Please contact our showroom concierge directly on WhatsApp for private video viewing.
              </p>
            </div>
            <a
              href={`https://wa.me/${formatWhatsAppDigits(shop.salesmanPhone)}?text=${encodeURIComponent(
                `Namaste ${shop.salesmanName}, please share your latest jewellery catalogue for ${shop.shopName}.`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Message {shop.salesmanName} on WhatsApp</span>
            </a>
          </div>
        ) : (
          <>
            {/* Search & Filter Controls */}
            <div className={`rounded-2xl border p-3.5 space-y-3 shadow-2xs ${cardCls}`}>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 opacity-50 absolute left-3.5 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search necklace, bangle, ring, unique Item ID or hallmark tag..."
                    className={`w-full rounded-xl border pl-10 pr-8 py-2 text-xs font-medium outline-none focus:ring-2 focus:ring-[#97144d]/30 ${inputCls}`}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2.5 top-2 text-xs opacity-60 hover:opacity-100 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 text-xs">
                    <SlidersHorizontal className="w-3.5 h-3.5 opacity-60" />
                    <select
                      value={selectedPurity}
                      onChange={(e) => setSelectedPurity(e.target.value)}
                      className={`rounded-xl border px-2.5 py-2 text-xs font-semibold ${inputCls}`}
                    >
                      <option value="All">All Purities</option>
                      <option value="22K">22K Gold (916)</option>
                      <option value="24K">24K Bullion (999)</option>
                      <option value="18K">18K Gold / Diamond</option>
                      <option value="Silver">92.5 Silver</option>
                    </select>
                  </div>

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    className={`rounded-xl border px-2.5 py-2 text-xs font-semibold ${inputCls}`}
                  >
                    <option value="featured">Featured First</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                    <option value="wt_asc">Weight: Light to Heavy</option>
                  </select>
                </div>
              </div>

              {/* Category Filter Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {categories.map((cat) => (
                  <button
                    key={cat.label}
                    type="button"
                    onClick={() => setSelectedCategory(cat.label)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                      selectedCategory === cat.label
                        ? 'bg-[#97144d] text-white shadow-xs'
                        : isDark
                          ? 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10'
                          : 'bg-stone-100 hover:bg-stone-200 text-stone-700 border border-stone-200'
                    }`}
                  >
                    {cat.label} ({cat.count})
                  </button>
                ))}
              </div>
            </div>

            {/* Product Grid */}
            {filteredProducts.length === 0 ? (
              <div className={`rounded-2xl border p-12 text-center space-y-2 ${cardCls}`}>
                <Gem className="w-8 h-8 mx-auto text-amber-500 opacity-75" />
                <p className="text-sm font-bold">No matching ornaments found</p>
                <p className="text-xs opacity-70">Try clearing search terms or switching category filter.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
                {filteredProducts.map((product) => (
                  <article
                    key={product.id}
                    className={`group rounded-2xl border overflow-hidden shadow-xs hover:shadow-xl transition-all duration-200 flex flex-col ${cardCls}`}
                  >
                    {/* Attractive Image Stage */}
                    <div className="relative aspect-square overflow-hidden bg-[#1a040e]">
                      <button
                        type="button"
                        onClick={() => handleOpenZoom(product)}
                        className="w-full h-full block cursor-zoom-in focus:outline-none"
                        title={`Zoom into ${product.name}`}
                      >
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </button>

                      {/* Badges */}
                      <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5 pointer-events-none">
                        <span className="px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-sm text-amber-300 border border-amber-300/30 text-[10px] font-bold">
                          {product.category} &bull; {product.purity}%
                        </span>
                      </div>

                      <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold backdrop-blur-sm ${
                            product.inStock
                              ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-400/30'
                              : 'bg-amber-950/80 text-amber-200 border border-amber-400/30'
                          }`}
                        >
                          {product.inStock ? `In Stock (${product.availableQty})` : 'Made to Order'}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleOpenZoom(product)}
                        className="absolute bottom-2.5 right-2.5 px-2.5 py-1.5 rounded-xl bg-black/70 hover:bg-black/90 text-white text-[10.5px] font-bold inline-flex items-center gap-1 backdrop-blur-sm cursor-pointer transition"
                        title="Zoom Image"
                      >
                        <ZoomIn className="w-3.5 h-3.5 text-amber-300" />
                        <span>Zoom</span>
                      </button>
                    </div>

                    {/* Product Details Body */}
                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[10px] font-mono opacity-75">
                          <span className="inline-flex items-center gap-1">
                            <Tag className="w-3 h-3 text-[#97144d]" />
                            ID: <strong>{product.id}</strong>
                          </span>
                          <span>{product.tagNo}</span>
                        </div>

                        <h3 className="text-sm font-bold leading-snug line-clamp-2 min-h-[2.5rem]">
                          {product.name}
                        </h3>

                        <p className="text-[11px] opacity-75 line-clamp-2">{product.description}</p>

                        <div className="pt-1 flex items-center justify-between gap-2 text-xs">
                          {shop.showWeights ? (
                            <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-600 font-semibold">
                              Net {product.unitNetWt.toFixed(2)}g
                            </span>
                          ) : (
                            <span className="text-[11px] opacity-65">BIS Hallmarked</span>
                          )}

                          {shop.showPrices ? (
                            <div className="text-right">
                              <span className="text-sm font-bold text-[#97144d] font-mono">
                                {formatCurrency(product.unitPriceInr)}
                              </span>
                              <span className="block text-[9.5px] opacity-60">Incl. 3% GST (Est.)</span>
                            </div>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-600 text-[10.5px] font-bold">
                              Price on Request
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Primary Customer CTA */}
                      <button
                        type="button"
                        onClick={() => handleOpenEnquire(product)}
                        className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#97144d] to-[#740d3a] hover:from-[#811041] hover:to-[#5e092e] text-white text-xs font-bold shadow-xs flex items-center justify-center gap-1.5 cursor-pointer transition"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>Enquire Now</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {/* Interactive Image Zoom Modal */}
      {zoomedProduct && (
        <div
          className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          onClick={() => setZoomedProduct(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-4xl rounded-2xl border overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-12 ${cardCls}`}
          >
            {/* Left Image Zoom Viewport */}
            <div className="md:col-span-7 bg-[#0d0208] relative flex flex-col justify-between p-4 min-h-[320px] sm:min-h-[420px]">
              <div className="flex items-center justify-between z-10">
                <span className="px-2.5 py-1 rounded-full bg-black/60 border border-white/15 text-amber-300 font-mono text-[10.5px] font-bold">
                  {zoomedProduct.id} &bull; {zoomedProduct.tagNo}
                </span>
                <div className="flex items-center gap-1.5 bg-black/65 border border-white/15 rounded-xl p-1">
                  <button
                    type="button"
                    onClick={() => setZoomLevel((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
                    className="p-1.5 rounded-lg text-white hover:bg-white/15 cursor-pointer"
                    title="Zoom Out"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <span className="px-1.5 text-[11px] font-mono text-white font-bold min-w-[40px] text-center">
                    {zoomLevel.toFixed(1)}x
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoomLevel((z) => Math.min(2.5, Number((z + 0.5).toFixed(1))))}
                    className="p-1.5 rounded-lg text-white hover:bg-white/15 cursor-pointer"
                    title="Zoom In"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoomLevel(1)}
                    className="p-1.5 rounded-lg text-amber-300 hover:bg-white/15 cursor-pointer"
                    title="Reset Zoom"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div
                onClick={() => setZoomLevel((z) => (z > 1 ? 1 : 2))}
                className="flex-1 overflow-auto flex items-center justify-center my-3 cursor-zoom-in"
              >
                <img
                  src={zoomedProduct.imageUrl}
                  alt={zoomedProduct.name}
                  style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'center center' }}
                  className="max-h-[55vh] w-auto max-w-full rounded-xl object-contain transition-transform duration-200"
                />
              </div>

              <div className="text-center text-[10.5px] text-white/65">
                Tap image or use controls above to inspect craftsmanship details up to 2.5x
              </div>
            </div>

            {/* Right Spec Panel */}
            <div className="md:col-span-5 p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10.5px] font-bold uppercase tracking-wider text-amber-600">
                      {zoomedProduct.category} &bull; {zoomedProduct.purity}% Purity
                    </span>
                    <h3 className="text-base font-bold leading-snug mt-0.5">{zoomedProduct.name}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setZoomedProduct(null)}
                    className="p-1.5 rounded-lg hover:bg-slate-500/15 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs opacity-80 leading-relaxed">{zoomedProduct.description}</p>

                <div className="rounded-xl border border-slate-500/20 p-3 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="opacity-70">Unique Item ID</span>
                    <strong className="font-mono">{zoomedProduct.id}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="opacity-70">Hallmark / Tag Ref</span>
                    <strong className="font-mono">{zoomedProduct.tagNo}</strong>
                  </div>
                  {shop.showWeights && (
                    <>
                      <div className="flex justify-between">
                        <span className="opacity-70">Approx. Gross Weight</span>
                        <strong className="font-mono">{zoomedProduct.unitGrossWt.toFixed(3)} g</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="opacity-70">Approx. Net Weight</span>
                        <strong className="font-mono">{zoomedProduct.unitNetWt.toFixed(3)} g</strong>
                      </div>
                    </>
                  )}
                  <div className="flex justify-between">
                    <span className="opacity-70">Availability</span>
                    <strong className={zoomedProduct.inStock ? 'text-emerald-600' : 'text-amber-600'}>
                      {zoomedProduct.inStock
                        ? `${zoomedProduct.availableQty} pcs Ready`
                        : 'Custom Order'}
                    </strong>
                  </div>
                  <div className="flex justify-between pt-1.5 border-t border-slate-500/15">
                    <span className="opacity-70">Showroom Estimate</span>
                    {shop.showPrices ? (
                      <strong className="text-base text-[#97144d] font-mono">
                        {formatCurrency(zoomedProduct.unitPriceInr)}
                      </strong>
                    ) : (
                      <strong className="text-amber-600">Price on Request</strong>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = zoomedProduct;
                    setZoomedProduct(null);
                    handleOpenEnquire(target);
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#97144d] to-[#740d3a] hover:from-[#811041] hover:to-[#5e092e] text-white text-xs font-bold flex items-center justify-center gap-2 shadow cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Enquire Now on WhatsApp</span>
                </button>
                {onOpenNamabhItem && (
                  <button
                    type="button"
                    onClick={() => onOpenNamabhItem(zoomedProduct.id)}
                    className="w-full py-2 px-3 rounded-xl border border-slate-500/25 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-slate-500/10 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Exact Item in Namabh</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Customer WhatsApp Enquiry Modal */}
      {enquireProduct && activeEnquiryPreview && (
        <div
          className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setEnquireProduct(null)}
        >
          <form
            onSubmit={handleSendWhatsAppEnquiry}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden text-xs ${cardCls}`}
          >
            <div className="px-4 py-3 bg-gradient-to-r from-[#97144d] to-[#740d3a] text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <MessageCircle className="w-4 h-4 text-emerald-300" />
                  <span>Enquire with Showroom Salesman</span>
                </h3>
                <p className="text-[11px] opacity-85">
                  Salesman: {shop.salesmanName} (+91 {shop.salesmanPhone})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEnquireProduct(null)}
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3.5">
              {/* Exact Item Snapshot Shared to Salesman */}
              <div className="p-3 rounded-xl border border-amber-500/25 bg-amber-500/5 flex items-center gap-3">
                <img
                  src={enquireProduct.imageUrl}
                  alt={enquireProduct.name}
                  className="w-16 h-16 rounded-xl object-cover border border-amber-400/30 shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="font-bold text-xs truncate">{enquireProduct.name}</div>
                  <div className="text-[10.5px] font-mono opacity-80">
                    Unique Item ID: <strong>{enquireProduct.id}</strong> &bull; Tag: {enquireProduct.tagNo}
                  </div>
                  <div className="text-[11px] font-semibold">
                    {enquireProduct.category} ({enquireProduct.purity}%) &bull;{' '}
                    {shop.showPrices ? formatCurrency(enquireProduct.unitPriceInr) : 'Price on Request'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10.5px] font-bold uppercase opacity-75 mb-1">
                    Your Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={custName}
                    onChange={(e) => setCustName(e.target.value)}
                    placeholder="e.g. Ananya Deshmukh"
                    className={`w-full rounded-xl border px-3 py-2 text-xs ${inputCls}`}
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-bold uppercase opacity-75 mb-1">
                    Your Mobile (Optional)
                  </label>
                  <input
                    type="text"
                    value={custPhone}
                    onChange={(e) => setCustPhone(e.target.value)}
                    placeholder="e.g. 9820199887"
                    className={`w-full rounded-xl border px-3 py-2 text-xs font-mono ${inputCls}`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10.5px] font-bold uppercase opacity-75 mb-1">
                  Enquiry Message / Size Request
                </label>
                <textarea
                  rows={2}
                  value={custNote}
                  onChange={(e) => setCustNote(e.target.value)}
                  placeholder="Ask about final making charges, customization, size or showroom appointment..."
                  className={`w-full rounded-xl border px-3 py-2 text-xs ${inputCls}`}
                />
              </div>

              {/* Direct Link to Exact Item in Namabh Preview */}
              <div className="p-2.5 rounded-xl border border-slate-500/20 bg-slate-500/5 space-y-1">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase opacity-75">
                  <span>Included Namabh Direct Item Link for Salesman</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(activeEnquiryPreview.messageText).catch(() => {});
                      setCopiedId(enquireProduct.id);
                      setTimeout(() => setCopiedId(null), 1500);
                    }}
                    className="inline-flex items-center gap-1 text-[#97144d] hover:underline cursor-pointer"
                  >
                    {copiedId === enquireProduct.id ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-500" /> Copied Message
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" /> Copy Full Message
                      </>
                    )}
                  </button>
                </div>
                <div className="font-mono text-[10.5px] text-sky-500 break-all">
                  {activeEnquiryPreview.namabhItemUrl}
                </div>
              </div>
            </div>

            <div className="px-4 py-3 border-t border-slate-500/20 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEnquireProduct(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-500/25 font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 shadow cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send WhatsApp Enquiry</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
