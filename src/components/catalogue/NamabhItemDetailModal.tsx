import React from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Tag,
  Gem,
  CheckCircle2,
  EyeOff,
  ShoppingBag,
  Boxes,
  ExternalLink,
  Copy,
  Check,
  ShieldCheck,
} from 'lucide-react';
import { ShopCatalogueConfig, StockItem } from '../../types/erp';
import { useTheme } from '../../context/ThemeContext';
import { formatCurrency, formatWeight } from '../../utils/calculations';
import {
  buildCatalogueProducts,
  buildShopCatalogueUrl,
  isStockItemPublishedForShop,
  resolveStockItemImage,
} from '../../utils/catalogueEngine';

export interface NamabhItemDetailModalProps {
  item: StockItem | null;
  shop: ShopCatalogueConfig;
  gold24kRate: number;
  gold22kRate: number;
  silverRate: number;
  onClose: () => void;
  onTogglePublish?: (itemId: string) => void;
  onSellInPos?: (item: StockItem) => void;
  onOpenVaultInventory?: () => void;
  onOpenPublicItem?: (shopSlug: string, itemId: string) => void;
}

export const NamabhItemDetailModal: React.FC<NamabhItemDetailModalProps> = ({
  item,
  shop,
  gold24kRate,
  gold22kRate,
  silverRate,
  onClose,
  onTogglePublish,
  onSellInPos,
  onOpenVaultInventory,
  onOpenPublicItem,
}) => {
  const { isDark } = useTheme();
  const [copied, setCopied] = React.useState(false);

  if (!item || typeof document === 'undefined') return null;

  const isPublished = isStockItemPublishedForShop(item, shop.shopId);
  const img = resolveStockItemImage(item);
  const catalogueView = buildCatalogueProducts([item], { ...shop, showPrices: true }, {
    gold24kRate,
    gold22kRate,
    silverRate,
  })[0];
  const publicUrl = buildShopCatalogueUrl(shop.shopSlug, undefined, item.id);

  return createPortal(
    <div
      style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
      className="fixed inset-0 z-[130] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden text-xs ${
          isDark ? 'bg-[#0b1324] border-white/20 text-slate-100' : 'bg-white border-slate-300 text-slate-900'
        }`}
      >
        <div className="px-4 py-3 bg-gradient-to-r from-[#880d43] to-[#6a0a34] text-white flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Gem className="w-4 h-4 text-amber-300" />
              <span>Exact Item in Namabh — Enquiry Deep Link</span>
            </h3>
            <p className="text-[11px] opacity-85 font-mono">
              Item ID: {item.id} &bull; Tag: {item.tag_no || 'UNTAGGED'} &bull; {shop.shopName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-12 gap-4">
          <div className="sm:col-span-5">
            <div className="rounded-xl overflow-hidden border border-amber-500/30 bg-[#1a040e] aspect-square">
              <img src={img} alt={item.item_name} className="w-full h-full object-cover" />
            </div>
          </div>

          <div className="sm:col-span-7 flex flex-col justify-between gap-3">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                    isPublished
                      ? 'bg-emerald-500/15 text-emerald-600 border border-emerald-500/30'
                      : 'bg-slate-500/15 text-slate-500 border border-slate-500/25'
                  }`}
                >
                  {isPublished ? <CheckCircle2 className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                  <span>{isPublished ? 'Published on Catalogue' : 'Hidden from Catalogue'}</span>
                </span>
                {item.huid && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 border border-amber-500/30 text-[10px] font-mono font-bold">
                    <ShieldCheck className="w-3 h-3" /> HUID: {item.huid}
                  </span>
                )}
              </div>

              <h4 className="text-base font-bold leading-snug">{item.item_name}</h4>

              <div className="grid grid-cols-2 gap-2 p-3 rounded-xl border border-slate-500/20 bg-slate-500/5 text-xs">
                <div>
                  <span className="text-[10px] uppercase opacity-65 block">Unique Item ID</span>
                  <strong className="font-mono flex items-center gap-1">
                    <Tag className="w-3 h-3 text-[#97144d]" /> {item.id}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] uppercase opacity-65 block">Category &amp; Purity</span>
                  <strong>{item.category} &bull; {item.purity}%</strong>
                </div>
                <div>
                  <span className="text-[10px] uppercase opacity-65 block">Vault Stock Qty</span>
                  <strong className={item.qty > 0 ? 'text-emerald-600' : 'text-rose-500'}>
                    {item.qty} pcs ({formatWeight(item.net_wt)} Net)
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] uppercase opacity-65 block">Catalogue Estimate</span>
                  <strong className="text-[#97144d] font-mono">
                    {catalogueView ? formatCurrency(catalogueView.unitPriceInr) : formatCurrency(item.total_value)}
                  </strong>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 p-2 rounded-lg border border-slate-500/20 text-[10.5px] font-mono">
                <span className="truncate opacity-80">{publicUrl}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(publicUrl).catch(() => {});
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                  className="inline-flex items-center gap-1 text-[#97144d] font-bold shrink-0 cursor-pointer"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-500/20">
              {onTogglePublish && (
                <button
                  type="button"
                  onClick={() => onTogglePublish(item.id)}
                  className="px-3 py-1.5 rounded-xl border border-slate-500/25 font-bold hover:bg-slate-500/10 cursor-pointer"
                >
                  {isPublished ? 'Unpublish Item' : 'Publish Item'}
                </button>
              )}
              {onOpenPublicItem && (
                <button
                  type="button"
                  onClick={() => onOpenPublicItem(shop.shopSlug, item.id)}
                  className="px-3 py-1.5 rounded-xl border border-amber-500/30 text-amber-600 font-bold inline-flex items-center gap-1 hover:bg-amber-500/10 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>View in Storefront</span>
                </button>
              )}
              {onOpenVaultInventory && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenVaultInventory();
                  }}
                  className="px-3 py-1.5 rounded-xl border border-sky-500/30 text-sky-600 font-bold inline-flex items-center gap-1 hover:bg-sky-500/10 cursor-pointer"
                >
                  <Boxes className="w-3.5 h-3.5" />
                  <span>Vault Stock (F9)</span>
                </button>
              )}
              {onSellInPos && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSellInPos(item);
                  }}
                  className="ml-auto px-4 py-1.5 rounded-xl bg-[#97144d] hover:bg-[#7d103f] text-white font-bold inline-flex items-center gap-1.5 shadow cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Bill in POS (F4)</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
