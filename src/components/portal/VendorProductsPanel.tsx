import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ImagePlus,
  Package,
  Phone,
  Plus,
  Search,
  Trash2,
  X,
  CheckCircle2,
  XCircle,
  Send,
  ChevronUp,
} from 'lucide-react';
import { Vendor, VendorProduct } from '../../types/erp';
import { useTheme } from '../../context/ThemeContext';
import { localDb } from '../../db/database';
import { cloudService } from '../../lib/supabase';
import { formatCurrency, formatWeight } from '../../utils/calculations';

interface VendorProductsPanelProps {
  mode: 'vendor' | 'jeweller';
  tenantId: string;
  currentVendor?: Vendor | null;
  vendors?: Vendor[];
  gold22kRate?: number;
  onOrderProduct?: (product: VendorProduct) => void;
}

const STORAGE_TABLE = 'erp_vendor_products';

export const VendorProductsPanel: React.FC<VendorProductsPanelProps> = ({
  mode,
  tenantId,
  currentVendor,
  vendors = [],
  gold22kRate = 10500,
  onOrderProduct,
}) => {
  const { isDark } = useTheme();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [products, setProducts] = useState<VendorProduct[]>(() =>
    localDb.getTable<VendorProduct[]>(STORAGE_TABLE, [], tenantId)
  );
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [vendorFilter, setVendorFilter] = useState('all');
  const [showAddForm, setShowAddForm] = useState(mode === 'vendor');
  const [lightboxProduct, setLightboxProduct] = useState<VendorProduct | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Sync live with Supabase across Vendor phone and Jeweller PC
  useEffect(() => {
    let cancelled = false;
    cloudService.getVendorProducts(tenantId).then((remote) => {
      if (cancelled || !remote) return;
      setProducts((prev) => {
        const byId = new Map(prev.map((p) => [p.id, p]));
        remote.forEach((r) => byId.set(r.id, r));
        const merged = Array.from(byId.values()).sort((a, b) =>
          (b.created_at || '').localeCompare(a.created_at || '')
        );
        localDb.saveTable(STORAGE_TABLE, merged, tenantId);
        return merged;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [tenantId]);

  // Add Product Form State (Vendor Mode)
  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState<VendorProduct['category']>('Gold');
  const [purity, setPurity] = useState(91.6);
  const [grossWt, setGrossWt] = useState<string>('');
  const [netWt, setNetWt] = useState<string>('');
  const [ratePerGm, setRatePerGm] = useState<string>(String(gold22kRate || 10500));
  const [makingPerGm, setMakingPerGm] = useState<string>('420');
  const [availableQty, setAvailableQty] = useState<string>('1');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState<string>('');

  const persist = (next: VendorProduct[]) => {
    setProducts(next);
    localDb.saveTable(STORAGE_TABLE, next, tenantId);
  };

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImageUrl(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAddProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentVendor || !productName.trim()) return;
    const gWt = Math.max(0, parseFloat(grossWt) || 0);
    const nWt = Math.max(0, parseFloat(netWt) || gWt);
    const qty = Math.max(0, parseInt(availableQty, 10) || 1);
    const newItem: VendorProduct = {
      id: `vprod-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      tenant_id: tenantId,
      vendor_id: currentVendor.id,
      vendor_name: currentVendor.vendor_name,
      vendor_phone: currentVendor.phone,
      product_name: productName.trim(),
      category,
      purity: Math.max(0, Math.min(100, Number(purity) || 0)),
      gross_wt: gWt,
      net_wt: nWt,
      rate_per_gm: Math.max(0, parseFloat(ratePerGm) || 0),
      making_per_gm: Math.max(0, parseFloat(makingPerGm) || 0),
      available_qty: qty,
      description: description.trim() || undefined,
      image_url: imageUrl || undefined,
      status: qty > 0 ? 'Available' : 'Out of Stock',
      created_at: new Date().toISOString(),
    };
    persist([newItem, ...products]);
    cloudService.saveVendorProduct(newItem, tenantId);
    setProductName('');
    setGrossWt('');
    setNetWt('');
    setAvailableQty('1');
    setDescription('');
    setImageUrl('');
    setNotice(`Added "${newItem.product_name}" to your available catalog.`);
    setTimeout(() => setNotice(null), 2600);
  };

  const handleToggleStatus = (prod: VendorProduct) => {
    const nextStatus: VendorProduct['status'] =
      prod.status === 'Available' ? 'Out of Stock' : 'Available';
    const updated: VendorProduct = { ...prod, status: nextStatus };
    persist(
      products.map((p) => (p.id === prod.id ? updated : p))
    );
    cloudService.saveVendorProduct(updated, tenantId);
  };

  const handleDelete = (id: string) => {
    persist(products.filter((p) => p.id !== id));
    cloudService.deleteVendorProduct(id, tenantId);
  };

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (mode === 'vendor' && currentVendor && p.vendor_id !== currentVendor.id) {
        return false;
      }
      if (mode === 'jeweller' && vendorFilter !== 'all' && p.vendor_id !== vendorFilter) {
        return false;
      }
      if (categoryFilter !== 'all' && p.category !== categoryFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hit =
          p.product_name.toLowerCase().includes(q) ||
          p.vendor_name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [products, mode, currentVendor, vendorFilter, categoryFilter, search]);

  const cardCls = isDark
    ? 'bg-[#121a2d] border-white/10 text-slate-100'
    : 'bg-white border-slate-200 text-slate-800';
  const inputCls = isDark
    ? 'bg-[#081020] border-white/20 text-white placeholder-slate-400'
    : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400';

  return (
    <div className="space-y-3">
      {/* Header / Filter Bar */}
      <div className={`p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-2 ${cardCls}`}>
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[200px]">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 opacity-50" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                mode === 'vendor'
                  ? 'Search your products...'
                  : 'Search vendor products by name or vendor...'
              }
              className={`w-full pl-8 pr-3 py-1.5 rounded-xl border text-xs outline-none ${inputCls}`}
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold outline-none ${inputCls}`}
          >
            <option value="all">All Categories</option>
            {['Gold', 'Silver', 'Diamond', 'Platinum', 'Bullion', 'Other'].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          {mode === 'jeweller' && vendors.length > 0 && (
            <select
              value={vendorFilter}
              onChange={(e) => setVendorFilter(e.target.value)}
              className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold outline-none ${inputCls}`}
            >
              <option value="all">All Vendors</option>
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>{v.vendor_name}</option>
              ))}
            </select>
          )}
        </div>

        {mode === 'vendor' && (
          <button
            type="button"
            onClick={() => setShowAddForm((s) => !s)}
            className="px-3.5 py-1.5 rounded-xl bg-[#97144d] hover:bg-[#800f40] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            {showAddForm ? <ChevronUp className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{showAddForm ? 'Hide Form' : 'Add Product'}</span>
          </button>
        )}
      </div>

      {notice && (
        <div className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 text-xs font-bold">
          {notice}
        </div>
      )}

      {/* Vendor Add Product Form */}
      {mode === 'vendor' && showAddForm && currentVendor && (
        <form
          onSubmit={handleAddProduct}
          className={`p-4 rounded-2xl border space-y-3 text-xs ${cardCls}`}
        >
          <div className="font-bold text-sm flex items-center gap-2">
            <Package className="w-4 h-4 text-[#97144d]" />
            <span>Add Available Product (Visible to Jeweller)</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
            <div className="sm:col-span-2">
              <label className="block text-[10.5px] font-bold mb-1">Product Name *</label>
              <input
                type="text"
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="e.g. 22K Casted Antique Bangle Set"
                className={`w-full px-2.5 py-1.5 rounded-lg border ${inputCls}`}
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-bold mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as VendorProduct['category'])}
                className={`w-full px-2.5 py-1.5 rounded-lg border ${inputCls}`}
              >
                {['Gold', 'Silver', 'Diamond', 'Platinum', 'Bullion', 'Other'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10.5px] font-bold mb-1">Purity (%)</label>
              <input
                type="number"
                step="0.1"
                value={purity}
                onChange={(e) => setPurity(parseFloat(e.target.value) || 0)}
                className={`w-full px-2.5 py-1.5 rounded-lg border font-mono ${inputCls}`}
              />
            </div>

            <div>
              <label className="block text-[10.5px] font-bold mb-1">Gross Wt (g) *</label>
              <input
                type="number"
                step="0.001"
                required
                value={grossWt}
                onChange={(e) => {
                  setGrossWt(e.target.value);
                  if (!netWt) setNetWt(e.target.value);
                }}
                placeholder="0.000"
                className={`w-full px-2.5 py-1.5 rounded-lg border font-mono ${inputCls}`}
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-bold mb-1">Net Wt (g)</label>
              <input
                type="number"
                step="0.001"
                value={netWt}
                onChange={(e) => setNetWt(e.target.value)}
                placeholder="0.000"
                className={`w-full px-2.5 py-1.5 rounded-lg border font-mono ${inputCls}`}
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-bold mb-1">Rate/g (₹)</label>
              <input
                type="number"
                step="1"
                value={ratePerGm}
                onChange={(e) => setRatePerGm(e.target.value)}
                className={`w-full px-2.5 py-1.5 rounded-lg border font-mono ${inputCls}`}
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-bold mb-1">Available Qty *</label>
              <input
                type="number"
                min="1"
                required
                value={availableQty}
                onChange={(e) => setAvailableQty(e.target.value)}
                className={`w-full px-2.5 py-1.5 rounded-lg border font-mono ${inputCls}`}
              />
            </div>

            <div>
              <label className="block text-[10.5px] font-bold mb-1">Making/g (₹)</label>
              <input
                type="number"
                step="1"
                value={makingPerGm}
                onChange={(e) => setMakingPerGm(e.target.value)}
                className={`w-full px-2.5 py-1.5 rounded-lg border font-mono ${inputCls}`}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[10.5px] font-bold mb-1">Description / Finish</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Sizes, polish, hallmark status, dispatch lead time..."
                className={`w-full px-2.5 py-1.5 rounded-lg border ${inputCls}`}
              />
            </div>
            <div className="flex items-end gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleImagePick}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className={`flex-1 py-1.5 px-2.5 rounded-lg border font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  isDark
                    ? 'bg-white/5 border-white/20 hover:bg-white/10'
                    : 'bg-slate-50 border-slate-300 hover:bg-slate-100'
                }`}
              >
                <ImagePlus className="w-3.5 h-3.5 text-[#97144d]" />
                <span>{imageUrl ? 'Change Photo' : 'Upload Photo'}</span>
              </button>
              {imageUrl && (
                <img
                  src={imageUrl}
                  alt="Preview"
                  className="w-9 h-9 rounded-lg object-cover border border-amber-400/50 shrink-0"
                />
              )}
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
            >
              Publish Product
            </button>
          </div>
        </form>
      )}

      {/* Product Cards Grid */}
      {filteredProducts.length === 0 ? (
        <div className={`p-8 rounded-2xl border text-center text-xs opacity-75 ${cardCls}`}>
          <Package className="w-8 h-8 mx-auto mb-2 opacity-50" />
          <p className="font-semibold">
            {mode === 'vendor'
              ? 'No products published yet. Add your first product with a photo above.'
              : 'No vendor products available yet. Ask vendors to publish items from their Vendor Portal.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {filteredProducts.map((p) => (
            <div
              key={p.id}
              className={`rounded-2xl border overflow-hidden flex flex-col ${cardCls}`}
            >
              <button
                type="button"
                onClick={() => p.image_url && setLightboxProduct(p)}
                className={`h-32 w-full relative overflow-hidden flex items-center justify-center ${
                  isDark ? 'bg-slate-900' : 'bg-slate-100'
                } ${p.image_url ? 'cursor-pointer' : 'cursor-default'}`}
              >
                {p.image_url ? (
                  <img
                    src={p.image_url}
                    alt={p.product_name}
                    className="w-full h-full object-cover hover:scale-105 transition"
                  />
                ) : (
                  <Package className="w-9 h-9 opacity-30" />
                )}
                <span
                  className={`absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    p.status === 'Available'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-600 text-white'
                  }`}
                >
                  {p.status}
                </span>
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-bold">
                  {p.category} • {p.purity}%
                </span>
              </button>

              <div className="p-3 flex-1 flex flex-col gap-1.5 text-xs">
                <div className="font-bold leading-snug">{p.product_name}</div>
                {mode === 'jeweller' && (
                  <div className="text-[10.5px] opacity-80 flex items-center justify-between gap-1">
                    <span className="font-semibold truncate">{p.vendor_name}</span>
                    <span className="font-mono flex items-center gap-0.5 shrink-0">
                      <Phone className="w-2.5 h-2.5 text-emerald-500" />
                      {p.vendor_phone}
                    </span>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-1 text-[10.5px] font-mono pt-1 border-t border-slate-500/15">
                  <span>Gr: <strong>{formatWeight(p.gross_wt)}</strong></span>
                  <span>Net: <strong>{formatWeight(p.net_wt)}</strong></span>
                  <span>Rate: <strong>{formatCurrency(p.rate_per_gm)}/g</strong></span>
                  <span>Qty: <strong className="text-emerald-500">{p.available_qty} pcs</strong></span>
                </div>
                {p.description && (
                  <p className="text-[10.5px] opacity-70 line-clamp-2">{p.description}</p>
                )}

                {mode === 'jeweller' && onOrderProduct && p.status === 'Available' && (
                  <div className="mt-auto pt-2">
                    <button
                      type="button"
                      onClick={() => onOrderProduct(p)}
                      className="w-full py-1.5 rounded-lg bg-[#97144d] hover:bg-[#800f40] text-white text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                      <span>Raise PO for Item</span>
                    </button>
                  </div>
                )}

                {mode === 'vendor' && (
                  <div className="mt-auto pt-2 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(p)}
                      className={`flex-1 py-1 rounded-lg text-[10.5px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                        p.status === 'Available'
                          ? 'bg-amber-500/15 text-amber-600 hover:bg-amber-500/25'
                          : 'bg-emerald-500/15 text-emerald-600 hover:bg-emerald-500/25'
                      }`}
                    >
                      {p.status === 'Available' ? (
                        <>
                          <XCircle className="w-3 h-3" />
                          <span>Mark Out</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Mark Available</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(p.id)}
                      className="p-1.5 rounded-lg bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 cursor-pointer"
                      title="Delete Product"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Full-Size Image Lightbox */}
      {lightboxProduct &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            data-modal-layer="true"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setLightboxProduct(null);
            }}
            className="fixed inset-0 z-[150] bg-black/80 flex items-center justify-center p-4"
          >
            <div className="relative max-w-2xl w-full bg-slate-950 rounded-2xl overflow-hidden border border-white/20">
              <button
                type="button"
                onClick={() => setLightboxProduct(null)}
                className="absolute top-3 right-3 p-1.5 rounded-full bg-black/60 text-white hover:bg-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <img
                src={lightboxProduct.image_url}
                alt={lightboxProduct.product_name}
                className="w-full max-h-[75vh] object-contain"
              />
              <div className="p-3 text-white text-xs flex flex-wrap items-center justify-between gap-2 bg-slate-900">
                <div>
                  <div className="font-bold">{lightboxProduct.product_name}</div>
                  <div className="opacity-75">
                    {lightboxProduct.vendor_name} • {lightboxProduct.category} {lightboxProduct.purity}% • {formatWeight(lightboxProduct.net_wt)}
                  </div>
                </div>
                <span className="font-mono font-bold text-amber-300">
                  {formatCurrency(lightboxProduct.rate_per_gm)}/g • {lightboxProduct.available_qty} pcs
                </span>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
