import React, { useMemo, useState } from 'react';
import {
  Building2,
  Hammer,
  CheckCircle2,
  ClipboardList,
  Plus,
  Send,
  Copy,
  Check,
  LogOut,
  PackageCheck,
  Palette,
  Phone,
  ShieldCheck,
  Gem,
  Bell,
  Image as ImageIcon,
  ZoomIn,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  ChevronDown,
  ChevronUp,
  Package,
} from 'lucide-react';
import { VendorProductsPanel } from './VendorProductsPanel';
import {
  AuthUser,
  BranchInfo,
  Karagir,
  NewOrderBookingRecord,
  PartnerChatMessage,
  PartnerChatRole,
  TenantConfig,
  Vendor,
  VendorLowStockNotification,
  VendorOrderRecord,
} from '../../types/erp';
import { useTheme } from '../../context/ThemeContext';
import { formatCurrency, formatWeight, roundTo } from '../../utils/calculations';
import {
  buildPartnerPortalLink,
  buildVendorPoWhatsAppUrl,
  getOrderImagesForKaragir,
  normalizeMobile10,
} from '../../utils/partnerLinks';
import {
  filterNotificationsForVendor,
  filterVendorOrdersForVendor,
  getVendorRegisteredBranches,
} from '../../utils/vendorStockMonitor';
import { INITIAL_BRANCHES } from '../../utils/branchEngine';
import { DEFAULT_TENANT_ID, resolveActiveTenantProfile } from '../../utils/tenantEngine';
import { allocateNextDocNumber } from '../../utils/sequenceEngine';
import {
  buildPartnerChatChannels,
  countUnreadChatsForChannel,
  filterChannelsForViewer,
} from '../../utils/partnerChatEngine';
import { PartnerTeamsChatPanel } from '../common/PartnerTeamsChatPanel';

export interface KaragirPortalSubmitPayload {
  received_gross_wt: number;
  received_net_wt: number;
  return_scrap_wt: number;
  making_charges_claimed: number;
  hallmark_verified: boolean;
  notes?: string;
}

export interface PartnerPortalViewProps {
  currentUser: AuthUser;
  partnerType: 'vendor' | 'karagir';
  vendor?: Vendor | null;
  karagir?: Karagir | null;
  tenant?: TenantConfig;
  branches?: BranchInfo[];
  vendorOrders: VendorOrderRecord[];
  orders: NewOrderBookingRecord[];
  lowStockNotifications?: VendorLowStockNotification[];
  allVendors?: Vendor[];
  karagirs?: Karagir[];
  partnerMessages?: PartnerChatMessage[];
  gold24kRate: number;
  gold22kRate: number;
  silverRate: number;
  highlightedRef?: string;
  onSaveVendorOrder: (po: VendorOrderRecord) => void;
  onAcknowledgeLowStock?: (notifId: string) => void;
  onKaragirReceiveOrder: (orderId: string) => void;
  onKaragirSubmitOrder: (orderId: string, payload: KaragirPortalSubmitPayload) => void;
  onSendPartnerMessage?: (msg: PartnerChatMessage) => void;
  onMarkChannelRead?: (channelId: string, viewerRole: PartnerChatRole) => void;
  onLogout: () => void;
}

export const PartnerPortalView: React.FC<PartnerPortalViewProps> = ({
  currentUser,
  partnerType,
  vendor,
  karagir,
  tenant,
  branches = INITIAL_BRANCHES,
  vendorOrders,
  orders,
  lowStockNotifications = [],
  allVendors = [],
  karagirs = [],
  partnerMessages = [],
  gold24kRate,
  gold22kRate,
  silverRate,
  highlightedRef,
  onSaveVendorOrder,
  onAcknowledgeLowStock,
  onKaragirReceiveOrder,
  onKaragirSubmitOrder,
  onSendPartnerMessage,
  onMarkChannelRead,
  onLogout,
}) => {
  const { isDark, setTheme } = useTheme();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const shopDisplayName =
    tenant?.company_name || currentUser.companyName || resolveActiveTenantProfile().company_name || 'Showroom';
  const tenantSlug = tenant?.slug;

  // --------------------------
  // VENDOR PORTAL STATE
  // --------------------------
  const registeredBranchInfo = useMemo(
    () => getVendorRegisteredBranches(vendor, branches),
    [vendor, branches]
  );
  const [selectedPortalBranch, setSelectedPortalBranch] = useState<string>('all');
  const [raisePoBranchId, setRaisePoBranchId] = useState<string>(() =>
    String(registeredBranchInfo.allowedBranches[0]?.id || branches[0]?.id || 'mumbai')
  );
  const [vendorTab, setVendorTab] = useState<'assigned' | 'raise' | 'products' | 'chat'>('assigned');
  const [karagirTab, setKaragirTab] = useState<'orders' | 'chat'>('orders');
  const [activeChatChannelId, setActiveChatChannelId] = useState<string | null>(null);
  const [profileExpandedMobile, setProfileExpandedMobile] = useState<boolean>(false);
  const defaultRate =
    vendor?.vendor_type === 'Bullion Dealer'
      ? gold24kRate
      : vendor?.vendor_type === 'Silver Artisan'
        ? silverRate
        : gold22kRate;
  const defaultPurity =
    vendor?.vendor_type === 'Bullion Dealer' || vendor?.vendor_type === 'Silver Artisan'
      ? 99.9
      : vendor?.vendor_type === 'Diamond Merchant'
        ? 75.0
        : 91.6;
  const defaultCategory =
    vendor?.vendor_type === 'Bullion Dealer'
      ? 'Bullion'
      : vendor?.vendor_type === 'Silver Artisan'
        ? 'Silver'
        : vendor?.vendor_type === 'Diamond Merchant'
          ? 'Diamond'
          : 'Gold';

  const [newPoItem, setNewPoItem] = useState('');
  const [newPoCategory, setNewPoCategory] = useState(defaultCategory);
  const [newPoQty, setNewPoQty] = useState(1);
  const [newPoGrossWt, setNewPoGrossWt] = useState(25);
  const [newPoPurity, setNewPoPurity] = useState(defaultPurity);
  const [newPoRate, setNewPoRate] = useState(defaultRate);
  const [newPoDate, setNewPoDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().split('T')[0];
  });
  const [newPoNotes, setNewPoNotes] = useState('');
  const [shopWhatsAppNo, setShopWhatsAppNo] = useState('9820123456');

  // Dispatch Modal State for existing PO
  const [dispatchingPo, setDispatchingPo] = useState<VendorOrderRecord | null>(null);
  const [dispatchWt, setDispatchWt] = useState<number>(0);
  const [dispatchNetWt, setDispatchNetWt] = useState<number>(0);
  const [dispatchInvoiceNo, setDispatchInvoiceNo] = useState<string>('');
  const [dispatchCourierAwb, setDispatchCourierAwb] = useState<string>('');
  const [dispatchNotes, setDispatchNotes] = useState<string>('');

  // --------------------------
  // KARAGIR PORTAL STATE
  // --------------------------
  const [submittingOrder, setSubmittingOrder] = useState<NewOrderBookingRecord | null>(null);
  const [finGrossWt, setFinGrossWt] = useState<number>(0);
  const [finNetWt, setFinNetWt] = useState<number>(0);
  const [scrapReturnWt, setScrapReturnWt] = useState<number>(0);
  const [makingClaimed, setMakingClaimed] = useState<number>(0);
  const [hallmarkDone, setHallmarkDone] = useState<boolean>(true);
  const [karagirNotes, setKaragirNotes] = useState<string>('');
  const [designViewer, setDesignViewer] = useState<{
    orderNo: string;
    orderId: string;
    itemName: string;
    images: string[];
    index: number;
  } | null>(null);

  const myVendorPOs = useMemo(
    () => filterVendorOrdersForVendor(vendorOrders, vendor, selectedPortalBranch),
    [vendorOrders, vendor, selectedPortalBranch]
  );

  const myLowStockAlerts = useMemo(
    () => filterNotificationsForVendor(lowStockNotifications, vendor, selectedPortalBranch),
    [lowStockNotifications, vendor, selectedPortalBranch]
  );

  const effectiveVendors = useMemo(
    () => (allVendors.length > 0 ? allVendors : vendor ? [vendor] : []),
    [allVendors, vendor]
  );

  const unreadChatCount = useMemo(() => {
    const role: PartnerChatRole = partnerType === 'vendor' ? 'Vendor' : 'Karagir';
    const allChannels = buildPartnerChatChannels({
      vendors: effectiveVendors,
      karagirs,
      branches,
      orders,
      vendorOrders,
      messages: partnerMessages,
      shopName: shopDisplayName,
    });
    const visible = filterChannelsForViewer(allChannels, {
      viewerRole: role,
      vendor,
      karagir,
    });
    return visible.reduce(
      (sum, ch) => sum + countUnreadChatsForChannel(partnerMessages, ch.channel_id, role),
      0
    );
  }, [
    partnerType,
    effectiveVendors,
    karagirs,
    branches,
    orders,
    vendorOrders,
    partnerMessages,
    shopDisplayName,
    vendor,
    karagir,
  ]);

  const openPartnerTeamsChannel = (channelId: string) => {
    setActiveChatChannelId(channelId);
    if (partnerType === 'vendor') setVendorTab('chat');
    else setKaragirTab('chat');
  };

  const myKaragirOrders = useMemo(() => {
    if (!karagir) return [];
    const phone10 = normalizeMobile10(karagir.phone);
    return orders.filter((o) => {
      const a = o.karagir_assignment;
      return (
        a?.karagir_id === karagir.id ||
        (a?.karagir_name || o.assigned_karagir || '').toLowerCase() ===
          karagir.karagir_name.toLowerCase() ||
        (phone10 && normalizeMobile10(a?.karagir_phone) === phone10)
      );
    });
  }, [orders, karagir]);

  const handleRaiseVendorPo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendor || !newPoItem.trim()) return;
    const nowIso = new Date().toISOString();
    const targetBranch =
      registeredBranchInfo.allowedBranches.find((b) => String(b.id) === raisePoBranchId) ||
      registeredBranchInfo.allowedBranches[0] ||
      branches[0];
    const poNo = allocateNextDocNumber({
      tenantId: tenant?.id || vendor.tenant_id,
      branchId: String(targetBranch?.id || raisePoBranchId),
      branches,
      docType: 'VENDOR_PO',
      dateStr: nowIso.slice(0, 10),
      existingNumbers: vendorOrders.map((p) => p.po_no),
    }).formattedNo;
    const link = buildPartnerPortalLink({
      role: 'vendor',
      phone: vendor.phone,
      refNo: poNo,
      tenantSlug,
    });
    const po: VendorOrderRecord = {
      id: `po-v-${Date.now()}`,
      tenant_id: tenant?.id || vendor.tenant_id,
      branch_id: String(targetBranch?.id || raisePoBranchId),
      branch_name: targetBranch?.shortName || targetBranch?.name || 'Main Showroom',
      branch_gstin: targetBranch?.gstin,
      branch_address: targetBranch?.address,
      po_no: poNo,
      po_date: nowIso.slice(0, 10),
      expected_date: newPoDate,
      vendor_id: vendor.id,
      vendor_code: vendor.vendor_code,
      vendor_name: vendor.vendor_name,
      vendor_phone: vendor.phone,
      vendor_state: vendor.state,
      vendor_gstin: vendor.gstin,
      item_name: newPoItem.trim(),
      category: newPoCategory,
      qty: Math.max(1, Number(newPoQty) || 1),
      gross_wt: Math.max(0.1, Number(newPoGrossWt) || 0),
      purity: Number(newPoPurity) || 91.6,
      expected_rate: Number(newPoRate) || gold22kRate,
      estimated_amount: roundTo((Number(newPoGrossWt) || 0) * (Number(newPoRate) || 0), 2),
      notes: newPoNotes.trim() || undefined,
      status: 'Submitted by Vendor',
      raised_by: 'Vendor',
      vendor_dispatched_wt: Number(newPoGrossWt) || 0,
      portal_link: link,
      portal_updated_at: nowIso,
      created_at: nowIso,
    };
    onSaveVendorOrder(po);
    setNewPoItem('');
    setNewPoNotes('');
    setVendorTab('assigned');
    setFeedback(
      `PO ${po.po_no} submitted to ${shopDisplayName} (${po.branch_name})! Live in that showroom branch's Open Vendor POs queue.`
    );
  };

  const handleAcceptVendorPo = (po: VendorOrderRecord) => {
    onSaveVendorOrder({
      ...po,
      status: 'Accepted by Vendor',
      portal_updated_at: new Date().toISOString(),
    });
    setFeedback(`Accepted Purchase Order ${po.po_no} for ${po.branch_name || shopDisplayName}.`);
  };

  const handleSubmitVendorDispatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispatchingPo) return;
    onSaveVendorOrder({
      ...dispatchingPo,
      status: 'Submitted by Vendor',
      vendor_dispatched_wt: dispatchWt || dispatchingPo.gross_wt,
      dispatched_net_wt: dispatchNetWt || dispatchWt || dispatchingPo.gross_wt,
      vendor_invoice_no: dispatchInvoiceNo.trim() || undefined,
      courier_awb: dispatchCourierAwb.trim() || undefined,
      vendor_notes: dispatchNotes.trim() || undefined,
      portal_updated_at: new Date().toISOString(),
    });
    setFeedback(
      `Dispatch submitted for ${dispatchingPo.po_no} to ${dispatchingPo.branch_name || shopDisplayName} (${formatWeight(
        dispatchWt || dispatchingPo.gross_wt
      )} gross). Counter staff can now weigh, verify HUID & book purchase bill.`
    );
    setDispatchingPo(null);
  };

  const openKaragirSubmitForm = (ord: NewOrderBookingRecord) => {
    const a = ord.karagir_assignment;
    const netEst = ord.items.reduce((s, it) => s + (it.net_wt || 0), 0) || 10;
    const issued = a?.issued_gross_wt || netEst + 1.2;
    const wastageAllowed = roundTo((issued * (a?.wastage_pct || karagir?.default_wastage_pct || 1.5)) / 100, 3);
    setSubmittingOrder(ord);
    setFinGrossWt(netEst);
    setFinNetWt(netEst);
    setScrapReturnWt(Math.max(0, roundTo(issued - netEst - wastageAllowed, 3)));
    setMakingClaimed(
      a?.agreed_making_charges ||
        roundTo(netEst * (a?.karagir_rate_per_gm || karagir?.default_making_rate_per_gm || 380), 2)
    );
    setHallmarkDone(true);
    setKaragirNotes('');
  };

  const handleConfirmKaragirSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!submittingOrder) return;
    onKaragirSubmitOrder(submittingOrder.id, {
      received_gross_wt: finGrossWt,
      received_net_wt: finNetWt,
      return_scrap_wt: scrapReturnWt,
      making_charges_claimed: makingClaimed,
      hallmark_verified: hallmarkDone,
      notes: karagirNotes.trim() || undefined,
    });
    setFeedback(
      `Finished ornament submitted to ${shopDisplayName} for Order ${submittingOrder.order_no} (${formatWeight(
        finNetWt
      )} net). Shop can now bill customer in POS!`
    );
    setSubmittingOrder(null);
  };

  const cardCls = isDark
    ? 'bg-[#121a2d] border-white/10 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900 shadow-xs';
  const inputCls = isDark
    ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500'
    : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400';

  return (
    <div
      className={`min-h-screen flex flex-col font-sans ${
        isDark ? 'bg-[#0D1013] text-white' : 'bg-slate-50 text-slate-900'
      }`}
    >
      {/* Portal Top Navbar */}
      <header className="bg-gradient-to-r from-[#880d43] via-[#97144d] to-[#6a0a34] text-white px-3 sm:px-6 py-2.5 sm:py-3 shadow-md flex flex-wrap items-center justify-between gap-2 sm:gap-3 sticky top-0 z-40">
        <div className="flex items-center space-x-2.5 min-w-0">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
            <Gem className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center space-x-2">
              <h1 className="text-xs sm:text-base font-black tracking-wide truncate">
                {shopDisplayName.toUpperCase()} • {partnerType === 'vendor' ? 'VENDOR PORTAL' : 'KARAGIR PORTAL'}
              </h1>
            </div>
            <p className="text-[10.5px] sm:text-[11px] text-rose-100/85 truncate">
              <strong className="font-bold">{currentUser.name}</strong> ({currentUser.phone || currentUser.code})
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-1.5 sm:space-x-2 text-xs">
          <div className="flex items-center space-x-1.5 px-2 sm:px-3 py-1 rounded-full bg-black/25 border border-white/15 font-mono text-[10px] sm:text-[11px]">
            <span>24K: ₹{gold24kRate.toLocaleString('en-IN')}</span>
            <span className="opacity-40 hidden sm:inline">•</span>
            <span className="hidden sm:inline">22K: ₹{gold22kRate.toLocaleString('en-IN')}</span>
          </div>

          <button
            type="button"
            onClick={() => openPartnerTeamsChannel('general::shop_partners')}
            className="relative px-2 sm:px-2.5 py-1.5 rounded-lg bg-indigo-600/85 hover:bg-indigo-600 border border-white/20 font-bold flex items-center space-x-1 cursor-pointer"
            title="Open Teams Chat with Shop & Partners"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Teams</span>
            {unreadChatCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black">
                {unreadChatCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setTheme(isDark ? 'apple-glass' : 'modern-dark')}
            className="px-2 sm:px-2.5 py-1.5 rounded-lg bg-black/25 hover:bg-black/40 border border-white/15 font-semibold flex items-center space-x-1 cursor-pointer"
          >
            <Palette className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden sm:inline">{isDark ? 'White' : 'Dark'}</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-white text-[#871246] hover:bg-rose-50 font-bold flex items-center space-x-1 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </header>

      <main className="max-w-6xl w-full mx-auto px-3 pt-3 pb-24 sm:p-6 space-y-4 sm:space-y-5 flex-1">
        {feedback && (
          <div
            className={`px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between ${
              isDark
                ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-300'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {feedback}
            </span>
            <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
              ✕
            </button>
          </div>
        )}

        {/* ============================== VENDOR PORTAL ============================== */}
        {partnerType === 'vendor' && vendor && (
          <div className="space-y-4">
            {/* Pre-filled Vendor Master + Branch Registration Card */}
            <div
              className={`rounded-2xl border p-3.5 sm:p-4 space-y-3 ${cardCls} ${
                vendorTab === 'chat' ? 'hidden' : vendorTab === 'raise' ? 'hidden md:block' : ''
              }`}
            >
              {/* Mobile Quick Profile Bar */}
              <div className="flex md:hidden items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-extrabold truncate">{vendor.vendor_name}</div>
                  <div className="text-[10.5px] font-mono opacity-75 flex items-center gap-1.5">
                    <span className="text-amber-500 font-bold">{vendor.vendor_code}</span>
                    <span>•</span>
                    <span>Bal: {formatCurrency(vendor.opening_balance_cash)}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setProfileExpandedMobile((v) => !v)}
                  className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0 ${
                    isDark ? 'border-white/15 bg-white/5 text-slate-200' : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  <span>{profileExpandedMobile ? 'Less' : 'Profile & Link'}</span>
                  {profileExpandedMobile ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>

              <div className={`${profileExpandedMobile ? 'grid' : 'hidden md:grid'} grid-cols-1 md:grid-cols-12 gap-4`}>
                <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="text-[10px] uppercase opacity-65 block">Vendor Name</span>
                    <strong className="text-sm">{vendor.vendor_name}</strong>
                    <div className="text-[10.5px] font-mono text-amber-500">{vendor.vendor_code}</div>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase opacity-65 block">Registered Mobile</span>
                    <strong className="font-mono flex items-center gap-1">
                      <Phone className="w-3 h-3 text-emerald-500" />
                      {vendor.phone}
                    </strong>
                    <span className="text-[10.5px] opacity-70">{vendor.vendor_type}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase opacity-65 block">GSTIN &amp; State</span>
                    <strong className="font-mono">{vendor.gstin || 'URD'}</strong>
                    <div className="text-[10.5px] opacity-70">{vendor.state}</div>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase opacity-65 block">Account Balance</span>
                    <strong className="text-amber-500 font-mono text-sm">
                      {formatCurrency(vendor.opening_balance_cash)} {vendor.balance_type}
                    </strong>
                  </div>
                </div>

                <div className="md:col-span-4 flex flex-col justify-center gap-2 border-t md:border-t-0 md:border-l border-slate-500/20 pt-3 md:pt-0 md:pl-4">
                  <span className="text-[10px] uppercase font-bold opacity-70">Your Direct Portal Link</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      readOnly
                      value={buildPartnerPortalLink({ role: 'vendor', phone: vendor.phone, tenantSlug })}
                      className={`w-full rounded-lg border px-2 py-1 text-[10.5px] font-mono ${inputCls}`}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard
                          ?.writeText(
                            buildPartnerPortalLink({ role: 'vendor', phone: vendor.phone, tenantSlug })
                          )
                          ?.catch(() => {});
                        setCopiedId('vendor-self');
                        setTimeout(() => setCopiedId(null), 1800);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#97144d] text-white text-[11px] font-bold shrink-0 cursor-pointer"
                    >
                      {copiedId === 'vendor-self' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Explicit Registered Showroom Branches Visibility & Filter Strip */}
              <div className="pt-3 border-t border-slate-500/20 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider opacity-75 mr-1">
                    Registered in Showroom Branch{registeredBranchInfo.allowedBranches.length === 1 ? '' : 'es'}:
                  </span>
                  {registeredBranchInfo.allowedBranches.map((br) => (
                    <span
                      key={String(br.id)}
                      className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 border border-emerald-500/35 text-emerald-500"
                    >
                      {br.code} • {br.shortName || br.name}
                      {vendor.onboarded_branch_id === br.id ? ' (Onboarded)' : ''}
                    </span>
                  ))}
                  {!registeredBranchInfo.isAllBranches && (
                    <span className="text-[10.5px] opacity-75 italic">
                      (Branch-restricted access — unassigned branches are hidden)
                    </span>
                  )}
                </div>

                {registeredBranchInfo.allowedBranches.length > 1 && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setSelectedPortalBranch('all')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ${
                        selectedPortalBranch === 'all'
                          ? 'bg-[#97144d] border-[#97144d] text-white'
                          : isDark
                            ? 'border-white/15 text-slate-300'
                            : 'border-slate-300 text-slate-700'
                      }`}
                    >
                      All Authorized ({registeredBranchInfo.allowedBranches.length})
                    </button>
                    {registeredBranchInfo.allowedBranches.map((br) => (
                      <button
                        key={String(br.id)}
                        type="button"
                        onClick={() => setSelectedPortalBranch(String(br.id))}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ${
                          selectedPortalBranch === String(br.id)
                            ? 'bg-[#97144d] border-[#97144d] text-white'
                            : isDark
                              ? 'border-white/15 text-slate-300'
                              : 'border-slate-300 text-slate-700'
                        }`}
                      >
                        {br.city}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Mapped Vendor Low-Stock Notifications */}
            {myLowStockAlerts.length > 0 && vendorTab === 'assigned' && (
              <div
                className={`rounded-2xl border p-4 space-y-3 ${
                  isDark
                    ? 'bg-rose-500/10 border-rose-500/30 text-slate-100'
                    : 'bg-rose-50 border-rose-200 text-slate-900'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="p-2 rounded-xl bg-rose-600 text-white">
                      <Bell className="w-4 h-4" />
                    </span>
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                        <span>Low Stock Notifications For Your Catalogue</span>
                        <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px]">
                          {myLowStockAlerts.length}
                        </span>
                      </h3>
                      <p className="text-[11px] opacity-75">
                        Items below showroom minimum limit mapped exclusively to {vendor.vendor_name}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {myLowStockAlerts.map((notif) => (
                    <div
                      key={notif.id}
                      className={`rounded-xl border p-3 flex flex-col justify-between gap-2 ${
                        isDark ? 'bg-[#0b1324] border-white/10' : 'bg-white border-rose-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-xs flex flex-wrap items-center gap-1.5">
                            <span>{notif.item_name}</span>
                            {notif.branch_name && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-600 text-[9.5px] font-bold">
                                {notif.branch_name}
                              </span>
                            )}
                          </div>
                          <div className="text-[10.5px] opacity-70">
                            {notif.category} • {notif.purity}% Purity
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            notif.status === 'Unread'
                              ? 'bg-rose-500/20 text-rose-500 border border-rose-500/30'
                              : 'bg-amber-500/20 text-amber-500 border border-amber-500/30'
                          }`}
                        >
                          {notif.status}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-center text-[11px] py-1.5 px-2 rounded-lg bg-slate-500/10 font-mono">
                        <div>
                          <span className="block text-[9.5px] uppercase opacity-65">Available</span>
                          <strong className="text-rose-500">{notif.current_qty} pcs</strong>
                        </div>
                        <div>
                          <span className="block text-[9.5px] uppercase opacity-65">Min Limit</span>
                          <strong>{notif.min_limit_qty} pcs</strong>
                        </div>
                        <div>
                          <span className="block text-[9.5px] uppercase opacity-65">Required</span>
                          <strong className="text-emerald-500">+{notif.required_qty} pcs</strong>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        {notif.status === 'Unread' && onAcknowledgeLowStock && (
                          <button
                            type="button"
                            onClick={() => {
                              onAcknowledgeLowStock(notif.id);
                              setFeedback(`Acknowledged low stock alert for ${notif.item_name}.`);
                            }}
                            className="px-2.5 py-1 rounded-lg border border-slate-500/30 text-[11px] font-semibold hover:bg-slate-500/10 cursor-pointer"
                          >
                            Acknowledge
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (notif.branch_id) setRaisePoBranchId(String(notif.branch_id));
                            setNewPoItem(notif.item_name);
                            setNewPoCategory(notif.category || 'Gold');
                            setNewPoPurity(notif.purity || 91.6);
                            setNewPoQty(notif.required_qty);
                            setNewPoGrossWt(notif.est_total_wt_gm);
                            setNewPoNotes(`Refill for ${notif.branch_name || 'showroom'} low-stock alert (Available: ${notif.current_qty}, Min Limit: ${notif.min_limit_qty})`);
                            setVendorTab('raise');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#97144d] hover:bg-[#831244] text-white text-[11px] font-bold cursor-pointer"
                        >
                          Create PO (+{notif.required_qty})
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Sub-Tabs (hidden on mobile since sticky bottom nav provides direct 1-tap switching) */}
            <div id="vendor-low-stock-section" className="hidden" />
            <div className="hidden md:flex flex-wrap items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setVendorTab('assigned')}
                className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 ${
                  vendorTab === 'assigned'
                    ? 'bg-[#97144d] text-white shadow'
                    : isDark
                      ? 'bg-[#121a2d] border border-white/10 text-slate-300'
                      : 'bg-white border border-slate-300 text-slate-700'
                }`}
              >
                <ClipboardList className="w-4 h-4" />
                <span>Shop POs Assigned ({myVendorPOs.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setVendorTab('raise')}
                className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 ${
                  vendorTab === 'raise'
                    ? 'bg-[#97144d] text-white shadow'
                    : isDark
                      ? 'bg-[#121a2d] border border-white/10 text-slate-300'
                      : 'bg-white border border-slate-300 text-slate-700'
                }`}
              >
                <Plus className="w-4 h-4" />
                <span>Raise New PO / Supply Lot</span>
              </button>
              <button
                type="button"
                onClick={() => setVendorTab('products')}
                className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 ${
                  vendorTab === 'products'
                    ? 'bg-[#97144d] text-white shadow'
                    : isDark
                      ? 'bg-[#121a2d] border border-white/10 text-slate-300'
                      : 'bg-white border border-slate-300 text-slate-700'
                }`}
              >
                <Package className="w-4 h-4" />
                <span>My Products</span>
              </button>
              <button
                type="button"
                onClick={() => setVendorTab('chat')}
                className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 ${
                  vendorTab === 'chat'
                    ? 'bg-indigo-600 text-white shadow'
                    : isDark
                      ? 'bg-[#121a2d] border border-white/10 text-slate-300'
                      : 'bg-white border border-slate-300 text-slate-700'
                }`}
              >
                <MessageSquare className="w-4 h-4" />
                <span>Teams Chat (Shop &amp; Karagirs)</span>
                {unreadChatCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">
                    {unreadChatCount}
                  </span>
                )}
              </button>
            </div>

            {/* Vendor Tab 1: Shop POs (Mobile Card Stack + Desktop Table) */}
            {vendorTab === 'assigned' && (
              <div className={`rounded-2xl border overflow-hidden ${cardCls}`}>
                {/* Phone-Friendly Card List */}
                <div className="md:hidden divide-y divide-slate-500/15">
                  {myVendorPOs.map((po) => (
                    <div key={`m-${po.id}`} className="p-3.5 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono font-extrabold text-sm text-[#d9467e]">{po.po_no}</span>
                            {po.raised_by === 'Vendor' && (
                              <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-400 text-[9.5px] font-bold">
                                Raised by You
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-semibold mt-0.5">{po.item_name}</div>
                          <div className="text-[10px] opacity-70">
                            {po.branch_name || shopDisplayName} • {po.category} ({po.purity}%)
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            po.status === 'Received (Billed)'
                              ? 'bg-emerald-500/15 text-emerald-500'
                              : po.status === 'Submitted by Vendor'
                                ? 'bg-sky-500/15 text-sky-400'
                                : 'bg-amber-500/15 text-amber-500'
                          }`}
                        >
                          {po.status}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-500/10 p-2 text-center font-mono text-[11px]">
                        <div>
                          <span className="block text-[9.5px] font-sans uppercase opacity-65">Qty / Wt</span>
                          <strong>{po.qty}pc / {formatWeight(po.vendor_dispatched_wt || po.gross_wt)}</strong>
                        </div>
                        <div>
                          <span className="block text-[9.5px] font-sans uppercase opacity-65">Est. Value</span>
                          <strong className="text-[#d9467e]">{formatCurrency(po.estimated_amount)}</strong>
                        </div>
                        <div>
                          <span className="block text-[9.5px] font-sans uppercase opacity-65">Due Date</span>
                          <strong>{po.expected_date}</strong>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        {po.status === 'Assigned to Vendor' && (
                          <button
                            type="button"
                            onClick={() => handleAcceptVendorPo(po)}
                            className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                          >
                            Accept PO
                          </button>
                        )}
                        {po.status !== 'Received (Billed)' && po.status !== 'Cancelled' && (
                          <button
                            type="button"
                            onClick={() => {
                              setDispatchingPo(po);
                              setDispatchWt(po.vendor_dispatched_wt || po.gross_wt);
                              setDispatchNetWt(po.dispatched_net_wt || po.vendor_dispatched_wt || po.gross_wt);
                              setDispatchInvoiceNo(po.vendor_invoice_no || '');
                              setDispatchCourierAwb(po.courier_awb || '');
                              setDispatchNotes(po.vendor_notes || '');
                            }}
                            className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-[#97144d] hover:bg-[#831244] text-white text-xs font-bold cursor-pointer"
                          >
                            Submit Dispatch
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openPartnerTeamsChannel(`po_team::${po.po_no}`)}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Chat</span>
                        </button>
                      </div>
                    </div>
                  ))}
                  {myVendorPOs.length === 0 && (
                    <div className="p-6 text-center text-xs opacity-70">
                      No active POs in your authorized branches yet — tap &quot;+ New Lot&quot; below to submit one.
                    </div>
                  )}
                </div>

                {/* Desktop PO Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead
                      className={`text-[10.5px] uppercase border-b ${
                        isDark ? 'bg-[#0b1222] border-white/10 text-slate-400' : 'bg-slate-100 border-slate-200'
                      }`}
                    >
                      <tr>
                        <th className="p-3">PO #</th>
                        <th className="p-3">Showroom Branch &amp; Delivery</th>
                        <th className="p-3">Item Description</th>
                        <th className="p-3 text-right">Qty / Wt</th>
                        <th className="p-3 text-right">Rate / Est.</th>
                        <th className="p-3">Due Date</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-500/15">
                      {myVendorPOs.map((po) => (
                        <tr key={po.id}>
                          <td className="p-3 font-mono font-bold text-[#d9467e]">
                            {po.po_no}
                            {po.raised_by === 'Vendor' && (
                              <span className="block text-[9.5px] text-sky-400 font-sans">Raised by You</span>
                            )}
                          </td>
                          <td className="p-3 text-[11px]">
                            <div className="font-bold">{po.branch_name || shopDisplayName}</div>
                            {po.branch_gstin && (
                              <div className="font-mono text-[10px] opacity-65">GSTIN: {po.branch_gstin}</div>
                            )}
                          </td>
                          <td className="p-3 font-semibold">
                            {po.item_name}
                            <div className="text-[10px] opacity-65">
                              {po.category} ({po.purity}%) {po.vendor_invoice_no ? `• Inv: ${po.vendor_invoice_no}` : ''}
                            </div>
                          </td>
                          <td className="p-3 text-right font-mono">
                            {po.qty} pc / {formatWeight(po.vendor_dispatched_wt || po.gross_wt)}
                          </td>
                          <td className="p-3 text-right font-mono">
                            ₹{po.expected_rate.toLocaleString('en-IN')}/g
                            <div className="text-[10px] font-bold">{formatCurrency(po.estimated_amount)}</div>
                          </td>
                          <td className="p-3 font-mono">{po.expected_date}</td>
                          <td className="p-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                po.status === 'Received (Billed)'
                                  ? 'bg-emerald-500/15 text-emerald-500'
                                  : po.status === 'Submitted by Vendor'
                                    ? 'bg-sky-500/15 text-sky-400'
                                    : 'bg-amber-500/15 text-amber-500'
                              }`}
                            >
                              {po.status}
                            </span>
                          </td>
                          <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                            {po.status === 'Assigned to Vendor' && (
                              <button
                                type="button"
                                onClick={() => handleAcceptVendorPo(po)}
                                className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold cursor-pointer"
                              >
                                Accept PO
                              </button>
                            )}
                            {po.status !== 'Received (Billed)' && po.status !== 'Cancelled' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDispatchingPo(po);
                                  setDispatchWt(po.vendor_dispatched_wt || po.gross_wt);
                                  setDispatchNetWt(po.dispatched_net_wt || po.vendor_dispatched_wt || po.gross_wt);
                                  setDispatchInvoiceNo(po.vendor_invoice_no || '');
                                  setDispatchCourierAwb(po.courier_awb || '');
                                  setDispatchNotes(po.vendor_notes || '');
                                }}
                                className="px-2.5 py-1 rounded-lg bg-[#97144d] hover:bg-[#831244] text-white text-[11px] font-bold cursor-pointer"
                              >
                                Submit Dispatch
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openPartnerTeamsChannel(`po_team::${po.po_no}`)}
                              className="px-2 py-1 rounded-lg bg-indigo-600/90 hover:bg-indigo-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              title={`Discuss ${po.po_no} in Teams Chat`}
                            >
                              <MessageSquare className="w-3 h-3" />
                              <span>Chat</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                      {myVendorPOs.length === 0 && (
                        <tr>
                          <td colSpan={8} className="p-6 text-center opacity-65">
                            No active POs in your authorized branches yet — click &quot;Raise New PO&quot; above to submit one.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Vendor Tab 2: Raise PO with Pre-filled Vendor Info */}
            {vendorTab === 'raise' && (
              <form onSubmit={handleRaiseVendorPo} className={`rounded-2xl border p-5 space-y-4 ${cardCls}`}>
                <div className="flex items-center justify-between border-b border-slate-500/20 pb-2.5">
                    <div>
                      <h3 className="text-sm font-bold flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-[#97144d]" />
                        Raise Purchase Order to {shopDisplayName}
                      </h3>
                      <p className="text-[11px] opacity-70">
                        Choose target showroom branch from your registered branches below
                      </p>
                    </div>
                  </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="text-[10px] font-bold uppercase opacity-75 block mb-1">* Receiving Showroom Branch</label>
                    <select
                      value={raisePoBranchId}
                      onChange={(e) => setRaisePoBranchId(e.target.value)}
                      className={`w-full rounded-lg border px-2.5 py-1.5 font-semibold ${inputCls}`}
                    >
                      {registeredBranchInfo.allowedBranches.map((br) => (
                        <option key={String(br.id)} value={String(br.id)}>
                          {br.shortName || br.name} ({br.code} — GSTIN: {br.gstin || 'HO'})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Read-only Pre-filled Vendor Details */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs opacity-90">
                  <div>
                    <label className="text-[10px] font-bold uppercase opacity-65 block mb-1">Vendor Name</label>
                    <input readOnly value={vendor.vendor_name} className={`w-full rounded-lg border px-2.5 py-1.5 opacity-80 ${inputCls}`} />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase opacity-65 block mb-1">Vendor Code / Mobile</label>
                    <input readOnly value={`${vendor.vendor_code} • ${vendor.phone}`} className={`w-full rounded-lg border px-2.5 py-1.5 font-mono opacity-80 ${inputCls}`} />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase opacity-65 block mb-1">GSTIN</label>
                    <input readOnly value={vendor.gstin || 'Unregistered'} className={`w-full rounded-lg border px-2.5 py-1.5 font-mono opacity-80 ${inputCls}`} />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase opacity-65 block mb-1">Supply State</label>
                    <input readOnly value={vendor.state} className={`w-full rounded-lg border px-2.5 py-1.5 opacity-80 ${inputCls}`} />
                  </div>
                </div>

                {/* Required Item Details */}
                <div className="grid grid-cols-12 gap-3 text-xs pt-2 border-t border-slate-500/20">
                  <div className="col-span-12 sm:col-span-6">
                    <label className="text-[10.5px] font-bold uppercase block mb-1">* Item / Ornament Description</label>
                    <input
                      type="text"
                      required
                      value={newPoItem}
                      onChange={(e) => setNewPoItem(e.target.value)}
                      placeholder="e.g. 22K Hallmarked Antique Necklace Set"
                      className={`w-full rounded-lg border px-3 py-1.5 font-semibold ${inputCls}`}
                    />
                  </div>
                  <div className="col-span-6 sm:col-span-3">
                    <label className="text-[10.5px] font-bold uppercase block mb-1">Category</label>
                    <select value={newPoCategory} onChange={(e) => setNewPoCategory(e.target.value)} className={`w-full rounded-lg border px-2 py-1.5 ${inputCls}`}>
                      <option value="Gold">Gold</option>
                      <option value="Bullion">Bullion</option>
                      <option value="Silver">Silver</option>
                      <option value="Diamond">Diamond</option>
                    </select>
                  </div>
                  <div className="col-span-6 sm:col-span-3">
                    <label className="text-[10.5px] font-bold uppercase block mb-1">* Target Date</label>
                    <input type="date" required value={newPoDate} onChange={(e) => setNewPoDate(e.target.value)} className={`w-full rounded-lg border px-2.5 py-1.5 font-mono ${inputCls}`} />
                  </div>

                  <div className="col-span-4 sm:col-span-2">
                    <label className="text-[10.5px] font-bold uppercase block mb-1">Qty</label>
                    <input
                      type="number"
                      min={1}
                      value={newPoQty}
                      onChange={(e) => {
                        const nextQty = Math.max(1, parseInt(e.target.value, 10) || 1);
                        const ratio = nextQty / Math.max(1, newPoQty);
                        setNewPoQty(nextQty);
                        setNewPoGrossWt((prev) => roundTo(prev * ratio, 3));
                      }}
                      className={`w-full rounded-lg border px-2 py-1.5 font-mono text-center min-h-[38px] sm:min-h-0 ${inputCls}`}
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-3">
                    <label className="text-[10.5px] font-bold uppercase block mb-1">* Gross Wt (g)</label>
                    <input type="number" step="0.001" required value={newPoGrossWt} onChange={(e) => setNewPoGrossWt(parseFloat(e.target.value) || 0)} className={`w-full rounded-lg border px-2.5 py-1.5 font-mono text-right font-bold ${inputCls}`} />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <label className="text-[10.5px] font-bold uppercase block mb-1">Purity %</label>
                    <input type="number" step="0.1" value={newPoPurity} onChange={(e) => setNewPoPurity(parseFloat(e.target.value) || 91.6)} className={`w-full rounded-lg border px-2 py-1.5 font-mono text-center ${inputCls}`} />
                  </div>
                  <div className="col-span-6 sm:col-span-2">
                    <label className="text-[10.5px] font-bold uppercase block mb-1">Rate (₹/g)</label>
                    <input type="number" value={newPoRate} onChange={(e) => setNewPoRate(parseFloat(e.target.value) || 0)} className={`w-full rounded-lg border px-2 py-1.5 font-mono text-right ${inputCls}`} />
                  </div>
                  <div className="col-span-6 sm:col-span-3">
                    <label className="text-[10.5px] font-bold uppercase block mb-1">Shop WhatsApp No</label>
                    <input type="text" value={shopWhatsAppNo} onChange={(e) => setShopWhatsAppNo(e.target.value)} className={`w-full rounded-lg border px-2.5 py-1.5 font-mono ${inputCls}`} />
                  </div>
                  <div className="col-span-12">
                    <label className="text-[10.5px] font-bold uppercase block mb-1">Dispatch Remarks</label>
                    <input type="text" value={newPoNotes} onChange={(e) => setNewPoNotes(e.target.value)} placeholder="Hallmark certificate / courier note..." className={`w-full rounded-lg border px-3 py-1.5 ${inputCls}`} />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-500/20 text-xs">
                  <span>
                    Estimated Value: <strong className="text-base text-[#d9467e]">{formatCurrency(newPoGrossWt * newPoRate)}</strong>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const dummyPo: VendorOrderRecord = {
                          id: 'preview',
                          po_no: `PO-${vendorOrders.length + 101}`,
                          po_date: new Date().toISOString().slice(0, 10),
                          expected_date: newPoDate,
                          vendor_id: vendor.id,
                          vendor_code: vendor.vendor_code,
                          vendor_name: vendor.vendor_name,
                          vendor_phone: vendor.phone,
                          item_name: newPoItem || 'Supply Order Offer',
                          category: newPoCategory,
                          qty: newPoQty,
                          gross_wt: newPoGrossWt,
                          purity: newPoPurity,
                          expected_rate: newPoRate,
                          estimated_amount: roundTo(newPoGrossWt * newPoRate, 2),
                          status: 'Submitted by Vendor',
                          created_at: new Date().toISOString(),
                        };
                        const link = buildPartnerPortalLink({ role: 'vendor', phone: vendor.phone, refNo: dummyPo.po_no, tenantSlug });
                        window.open(buildVendorPoWhatsAppUrl(shopWhatsAppNo, dummyPo, link, shopDisplayName), '_blank');
                      }}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send via WhatsApp</span>
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-[#97144d] hover:bg-[#831244] text-white font-bold flex items-center gap-1.5 cursor-pointer shadow"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Raise PO to Shop</span>
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* Vendor Tab: My Products with Pictures */}
            {vendorTab === 'products' && (
              <VendorProductsPanel
                mode="vendor"
                tenantId={tenant?.id || currentUser.tenantId || DEFAULT_TENANT_ID}
                currentVendor={vendor}
                gold22kRate={gold22kRate}
              />
            )}

            {/* Vendor Tab 3: Microsoft Teams-Style Collaboration Chat */}
            {vendorTab === 'chat' && (
              <PartnerTeamsChatPanel
                tenantId={tenant?.id || currentUser.tenantId || DEFAULT_TENANT_ID}
                shopName={shopDisplayName}
                viewerRole="Vendor"
                viewerId={vendor.id}
                viewerName={vendor.vendor_name}
                currentVendor={vendor}
                vendors={effectiveVendors}
                karagirs={karagirs}
                branches={branches}
                orders={orders}
                vendorOrders={vendorOrders}
                messages={partnerMessages}
                onSendMessage={onSendPartnerMessage || (() => {})}
                onMarkChannelRead={onMarkChannelRead}
                initialChannelId={activeChatChannelId}
                compactMobile={true}
              />
            )}
          </div>
        )}

        {/* ============================== KARAGIR PORTAL ============================== */}
        {partnerType === 'karagir' && (
          <div className="space-y-4">
            {/* Pre-filled Karagir Profile Card */}
            {karagir && karagirTab === 'orders' && (
              <div className={`rounded-2xl border p-4 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs ${cardCls}`}>
                <div>
                  <span className="text-[10px] uppercase opacity-65 block">Artisan / Workshop</span>
                  <strong className="text-sm">{karagir.karagir_name}</strong>
                  <div className="text-[10.5px] font-mono text-amber-500">{karagir.karagir_code}</div>
                </div>
                <div>
                  <span className="text-[10px] uppercase opacity-65 block">Registered Mobile</span>
                  <strong className="font-mono flex items-center gap-1">
                    <Phone className="w-3 h-3 text-emerald-500" />
                    {karagir.phone}
                  </strong>
                  <span className="text-[10.5px] opacity-70">{karagir.city}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase opacity-65 block">Craft Specialty</span>
                  <strong>{karagir.specialty}</strong>
                </div>
                <div>
                  <span className="text-[10px] uppercase opacity-65 block">Rate &amp; Wastage</span>
                  <strong className="font-mono">₹{karagir.default_making_rate_per_gm}/g • {karagir.default_wastage_pct}%</strong>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <span className="text-[10px] uppercase opacity-65 block">Direct Order Link</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard
                        ?.writeText(
                          buildPartnerPortalLink({ role: 'karagir', phone: karagir.phone, tenantSlug })
                        )
                        ?.catch(() => {});
                      setCopiedId('kara-self');
                      setTimeout(() => setCopiedId(null), 1800);
                    }}
                    className="mt-1 px-2.5 py-1 rounded-lg bg-[#97144d] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedId === 'kara-self' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedId === 'kara-self' ? 'Copied Link' : 'Copy My Portal Link'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Karagir Tabs: Job Orders vs Teams Chat */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setKaragirTab('orders')}
                className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  karagirTab === 'orders'
                    ? 'bg-[#97144d] text-white shadow'
                    : isDark
                      ? 'bg-[#121a2d] border border-white/10 text-slate-300'
                      : 'bg-white border border-slate-300 text-slate-700'
                }`}
              >
                <Hammer className="w-4 h-4" />
                <span>Assigned Job Orders ({myKaragirOrders.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setKaragirTab('chat')}
                className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  karagirTab === 'chat'
                    ? 'bg-indigo-600 text-white shadow'
                    : isDark
                      ? 'bg-[#121a2d] border border-white/10 text-slate-300'
                      : 'bg-white border border-slate-300 text-slate-700'
                }`}
              >
                <MessageSquare className="w-4 h-4" />
                <span>Teams Chat (Shop &amp; Vendors)</span>
                {unreadChatCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">
                    {unreadChatCount}
                  </span>
                )}
              </button>
            </div>

            {karagirTab === 'orders' && (
            /* Assigned Shop Orders Table / Mobile Cards */
            <div className={`rounded-2xl border overflow-hidden ${cardCls}`}>
              <div className="px-4 py-3 border-b border-slate-500/20 flex items-center justify-between">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Hammer className="w-4 h-4 text-amber-500" />
                  <span>Shop Job Orders Assigned to You ({myKaragirOrders.length})</span>
                </h3>
              </div>

              {/* Mobile Karagir Cards */}
              <div className="md:hidden divide-y divide-slate-500/15">
                {myKaragirOrders.map((ord) => {
                  const a = ord.karagir_assignment;
                  const primary = ord.items[0];
                  const orderImages = getOrderImagesForKaragir(ord, karagir);
                  const receivedAlready = Boolean(a?.karagir_received_at) || a?.status === 'In Progress' || ord.status === 'Ready';
                  return (
                    <div key={`km-${ord.id}`} className="p-3.5 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          {orderImages.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setDesignViewer({
                                  orderNo: ord.order_no,
                                  orderId: ord.id,
                                  itemName: primary?.item_name || 'Custom Ornament',
                                  images: orderImages,
                                  index: 0,
                                })
                              }
                              className="shrink-0 rounded-xl border border-amber-500/40 overflow-hidden"
                            >
                              <img src={orderImages[0]} alt={ord.order_no} className="w-12 h-12 object-cover" />
                            </button>
                          )}
                          <div className="min-w-0">
                            <div className="font-mono font-extrabold text-sm text-[#d9467e]">{ord.order_no}</div>
                            <div className="text-xs font-bold truncate">{primary?.item_name || 'Custom Ornament'}</div>
                            <div className="text-[10.5px] opacity-70">
                              Issued: {formatWeight(a?.issued_gross_wt || primary?.gross_wt || 0)} • Due: {a?.promised_date || ord.header.delivery_date}
                            </div>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-500 shrink-0">
                          {ord.status}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {!receivedAlready && ord.status !== 'Ready' && ord.status !== 'Delivered' && (
                          <button
                            type="button"
                            onClick={() => {
                              onKaragirReceiveOrder(ord.id);
                              setFeedback(`Order ${ord.order_no} & raw gold metal marked as Received by Workshop!`);
                            }}
                            className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-bold cursor-pointer"
                          >
                            Receive Order
                          </button>
                        )}
                        {ord.status !== 'Ready' && ord.status !== 'Delivered' && (
                          <button
                            type="button"
                            onClick={() => openKaragirSubmitForm(ord)}
                            className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                          >
                            Submit Finished
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openPartnerTeamsChannel(`order_team::${ord.order_no}`)}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Chat</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
                {myKaragirOrders.length === 0 && (
                  <div className="p-6 text-center text-xs opacity-65">
                    No orders currently assigned to this workshop.
                  </div>
                )}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead
                    className={`text-[10.5px] uppercase border-b ${
                      isDark ? 'bg-[#0b1222] border-white/10 text-slate-400' : 'bg-slate-100 border-slate-200'
                    }`}
                  >
                    <tr>
                      <th className="p-3">Order / Voucher</th>
                      <th className="p-3">Design Ref</th>
                      <th className="p-3">Ornament Specification</th>
                      <th className="p-3 text-right">Raw Metal Issued</th>
                      <th className="p-3 text-right">Target Delivery</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Workshop Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-500/15">
                    {myKaragirOrders.map((ord) => {
                      const a = ord.karagir_assignment;
                      const primary = ord.items[0];
                      const orderImages = getOrderImagesForKaragir(ord, karagir);
                      const receivedAlready = Boolean(a?.karagir_received_at) || a?.status === 'In Progress' || ord.status === 'Ready';
                      return (
                        <tr key={ord.id}>
                          <td className="p-3 font-mono font-bold text-[#d9467e]">
                            {ord.order_no}
                            <div className="text-[10px] opacity-65 font-sans">Ref: {ord.header.customer_n}</div>
                          </td>
                          <td className="p-3">
                            {orderImages.length > 0 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setDesignViewer({
                                    orderNo: ord.order_no,
                                    orderId: ord.id,
                                    itemName: primary?.item_name || 'Custom Ornament',
                                    images: orderImages,
                                    index: 0,
                                  })
                                }
                                className="relative group inline-flex items-center gap-1.5 p-1 rounded-xl border border-amber-500/30 bg-amber-500/5 hover:border-amber-500 transition-all cursor-pointer"
                                title="Click to enlarge design reference image"
                              >
                                <img
                                  src={orderImages[0]}
                                  alt={`Design for ${ord.order_no}`}
                                  className="w-11 h-11 rounded-lg object-cover"
                                />
                                <ZoomIn className="w-3.5 h-3.5 text-amber-500 mr-1" />
                                {orderImages.length > 1 && (
                                  <span className="absolute -top-1.5 -right-1.5 px-1.5 py-0.2 rounded-full bg-[#97144d] text-white text-[9px] font-bold">
                                    +{orderImages.length - 1}
                                  </span>
                                )}
                              </button>
                            ) : (
                              <span className="text-[10px] opacity-45 italic inline-flex items-center gap-1">
                                <ImageIcon className="w-3.5 h-3.5" /> No image
                              </span>
                            )}
                          </td>
                          <td className="p-3">
                            <div className="font-semibold">{primary?.item_name || 'Custom Ornament'}</div>
                            <div className="text-[10.5px] opacity-70">
                              Target Net: {formatWeight(primary?.net_wt || 0)} ({primary?.purity || 91.6}%)
                              {a?.special_instructions ? ` • ${a.special_instructions}` : ''}
                            </div>
                          </td>
                          <td className="p-3 text-right font-mono">
                            <div>{formatWeight(a?.issued_gross_wt || primary?.gross_wt || 0)}</div>
                            <div className="text-[10px] text-amber-500">
                              Fine: {formatWeight(a?.issued_fine_wt || 0)}
                            </div>
                          </td>
                          <td className="p-3 text-right font-mono">
                            {a?.promised_date || ord.header.delivery_date}
                          </td>
                          <td className="p-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                ord.status === 'Ready' || ord.status === 'Delivered'
                                  ? 'bg-emerald-500/15 text-emerald-500'
                                  : receivedAlready
                                    ? 'bg-sky-500/15 text-sky-400'
                                    : 'bg-amber-500/15 text-amber-500'
                              }`}
                            >
                              {ord.status}
                            </span>
                          </td>
                          <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                            {!receivedAlready && ord.status !== 'Ready' && ord.status !== 'Delivered' && (
                              <button
                                type="button"
                                onClick={() => {
                                  onKaragirReceiveOrder(ord.id);
                                  setFeedback(`Order ${ord.order_no} & raw gold metal marked as Received by Workshop!`);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold cursor-pointer"
                              >
                                Receive Order &amp; Metal
                              </button>
                            )}
                            {ord.status !== 'Ready' && ord.status !== 'Delivered' && (
                              <button
                                type="button"
                                onClick={() => openKaragirSubmitForm(ord)}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <PackageCheck className="w-3.5 h-3.5" />
                                <span>Submit Finished to Shop</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openPartnerTeamsChannel(`order_team::${ord.order_no}`)}
                              className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>Chat</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {myKaragirOrders.length === 0 && (
                      <tr>
                        <td colSpan={7} className="p-6 text-center opacity-65">
                          No orders currently assigned to this workshop.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            )}

            {karagirTab === 'chat' && karagir && (
              <PartnerTeamsChatPanel
                tenantId={tenant?.id || currentUser.tenantId || DEFAULT_TENANT_ID}
                shopName={shopDisplayName}
                viewerRole="Karagir"
                viewerId={karagir.id}
                viewerName={karagir.karagir_name}
                currentKaragir={karagir}
                vendors={effectiveVendors}
                karagirs={karagirs}
                branches={branches}
                orders={orders}
                vendorOrders={vendorOrders}
                messages={partnerMessages}
                onSendMessage={onSendPartnerMessage || (() => {})}
                onMarkChannelRead={onMarkChannelRead}
                initialChannelId={activeChatChannelId}
                compactMobile={true}
              />
            )}
          </div>
        )}
      </main>

      {/* Mobile Sticky Bottom Navigation Bar */}
      <nav
        className={`md:hidden fixed bottom-0 left-0 right-0 z-50 border-t px-2 py-1.5 flex items-center justify-around shadow-2xl ${
          isDark
            ? 'bg-[#0b1222]/95 border-white/15 text-slate-200 backdrop-blur-md'
            : 'bg-white/95 border-slate-200 text-slate-700 backdrop-blur-md'
        }`}
      >
        {partnerType === 'vendor' ? (
          <>
            <button
              type="button"
              onClick={() => {
                setVendorTab('assigned');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`flex flex-col items-center justify-center px-3 py-1 rounded-xl text-[10px] font-bold cursor-pointer ${
                vendorTab === 'assigned' ? 'text-[#97144d] bg-rose-500/10' : 'opacity-75'
              }`}
            >
              <ClipboardList className="w-4 h-4 mb-0.5" />
              <span>Orders ({myVendorPOs.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setVendorTab('assigned');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="relative flex flex-col items-center justify-center px-3 py-1 rounded-xl text-[10px] font-bold opacity-80 cursor-pointer"
            >
              <Bell className="w-4 h-4 mb-0.5 text-rose-500" />
              <span>Alerts ({myLowStockAlerts.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setVendorTab('raise');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`flex flex-col items-center justify-center px-3 py-1 rounded-xl text-[10px] font-bold cursor-pointer ${
                vendorTab === 'raise' ? 'text-[#97144d] bg-rose-500/10' : 'opacity-75'
              }`}
            >
              <Plus className="w-4 h-4 mb-0.5" />
              <span>+ New Lot</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setVendorTab('products');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`flex flex-col items-center justify-center px-3 py-1 rounded-xl text-[10px] font-bold cursor-pointer ${
                vendorTab === 'products' ? 'text-[#97144d] bg-rose-500/10' : 'opacity-75'
              }`}
            >
              <Package className="w-4 h-4 mb-0.5" />
              <span>Products</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setVendorTab('chat');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`relative flex flex-col items-center justify-center px-3 py-1 rounded-xl text-[10px] font-bold cursor-pointer ${
                vendorTab === 'chat' ? 'text-indigo-500 bg-indigo-500/15' : 'opacity-75'
              }`}
            >
              <MessageSquare className="w-4 h-4 mb-0.5" />
              <span>Teams Chat</span>
              {unreadChatCount > 0 && (
                <span className="absolute top-0.5 right-1 px-1 rounded-full bg-rose-600 text-white text-[9px] font-black">
                  {unreadChatCount}
                </span>
              )}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                setKaragirTab('orders');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`flex-1 flex flex-col items-center justify-center px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
                karagirTab === 'orders' ? 'text-[#97144d] bg-rose-500/10' : 'opacity-75'
              }`}
            >
              <Hammer className="w-4 h-4 mb-0.5" />
              <span>Job Orders ({myKaragirOrders.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setKaragirTab('chat');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`relative flex-1 flex flex-col items-center justify-center px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
                karagirTab === 'chat' ? 'text-indigo-500 bg-indigo-500/15' : 'opacity-75'
              }`}
            >
              <MessageSquare className="w-4 h-4 mb-0.5" />
              <span>Teams Chat {unreadChatCount > 0 ? `(${unreadChatCount})` : ''}</span>
            </button>
          </>
        )}
      </nav>

      {/* Vendor Dispatch Submit Modal */}
      {dispatchingPo && (
        <div
          style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
          className="fixed inset-0 z-[105] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDispatchingPo(null)}
        >
          <form
            onSubmit={handleSubmitVendorDispatch}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden ${cardCls}`}
          >
            <div className="px-4 py-3 bg-[#97144d] text-white flex items-center justify-between">
              <h3 className="text-xs font-bold">Submit PO Dispatch ({dispatchingPo.po_no})</h3>
              <button type="button" onClick={() => setDispatchingPo(null)} className="cursor-pointer">
                ✕
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[10.5px] font-bold block mb-1">* Dispatched Gross Wt (g)</label>
                  <input
                    type="number"
                    step="0.001"
                    required
                    value={dispatchWt}
                    onChange={(e) => setDispatchWt(parseFloat(e.target.value) || 0)}
                    className={`w-full rounded-lg border px-2.5 py-1.5 font-mono font-bold ${inputCls}`}
                  />
                </div>
                <div>
                  <label className="text-[10.5px] font-bold block mb-1">Dispatched Net Wt (g)</label>
                  <input
                    type="number"
                    step="0.001"
                    value={dispatchNetWt}
                    onChange={(e) => setDispatchNetWt(parseFloat(e.target.value) || 0)}
                    className={`w-full rounded-lg border px-2.5 py-1.5 font-mono ${inputCls}`}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[10.5px] font-bold block mb-1">Vendor Invoice / Challan No</label>
                  <input
                    type="text"
                    value={dispatchInvoiceNo}
                    onChange={(e) => setDispatchInvoiceNo(e.target.value)}
                    placeholder="e.g. SUP-INV-8821"
                    className={`w-full rounded-lg border px-2.5 py-1.5 font-mono ${inputCls}`}
                  />
                </div>
                <div>
                  <label className="text-[10.5px] font-bold block mb-1">Courier / AWB Tracking</label>
                  <input
                    type="text"
                    value={dispatchCourierAwb}
                    onChange={(e) => setDispatchCourierAwb(e.target.value)}
                    placeholder="e.g. BVC-88129"
                    className={`w-full rounded-lg border px-2.5 py-1.5 font-mono ${inputCls}`}
                  />
                </div>
              </div>
              <div>
                <label className="text-[10.5px] font-bold block mb-1">Dispatch Note</label>
                <input
                  type="text"
                  value={dispatchNotes}
                  onChange={(e) => setDispatchNotes(e.target.value)}
                  placeholder="Optional HUID / Assay details..."
                  className={`w-full rounded-lg border px-2.5 py-1.5 ${inputCls}`}
                />
              </div>
            </div>
            <div className="px-4 py-2.5 border-t border-slate-500/20 flex justify-end gap-2">
              <button type="button" onClick={() => setDispatchingPo(null)} className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#97144d] text-white text-xs font-bold cursor-pointer">
                Submit to Shop
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Karagir Finished Order Submission Modal */}
      {submittingOrder && (
        <div
          style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
          className="fixed inset-0 z-[105] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSubmittingOrder(null)}
        >
          <form
            onSubmit={handleConfirmKaragirSubmit}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden ${cardCls}`}
          >
            <div className="px-4 py-3 bg-[#97144d] text-white flex items-center justify-between">
              <h3 className="text-xs font-bold">
                Submit Finished Jewellery ({submittingOrder.order_no})
              </h3>
              <button type="button" onClick={() => setSubmittingOrder(null)} className="cursor-pointer">
                ✕
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs">
              {(() => {
                const imgs = getOrderImagesForKaragir(submittingOrder, karagir);
                if (imgs.length === 0) return null;
                return (
                  <div className="p-2.5 rounded-xl border border-amber-500/25 bg-amber-500/5 space-y-1.5">
                    <div className="text-[10.5px] font-bold uppercase tracking-wider text-amber-500 flex items-center justify-between">
                      <span>Order Design Reference ({imgs.length})</span>
                      <span className="font-mono text-[10px] opacity-75">Click to enlarge</span>
                    </div>
                    <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                      {imgs.map((src, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() =>
                            setDesignViewer({
                              orderNo: submittingOrder.order_no,
                              orderId: submittingOrder.id,
                              itemName: submittingOrder.items[0]?.item_name || 'Custom Ornament',
                              images: imgs,
                              index: idx,
                            })
                          }
                          className="relative group shrink-0 rounded-lg overflow-hidden border border-white/15 hover:border-amber-500 cursor-pointer"
                        >
                          <img src={src} alt={`Design ${idx + 1}`} className="w-16 h-16 object-cover" />
                          <span className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                            <ZoomIn className="w-4 h-4 text-white" />
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10.5px] font-bold block mb-1">* Finished Gross Wt (g)</label>
                  <input
                    type="number"
                    step="0.001"
                    required
                    value={finGrossWt}
                    onChange={(e) => setFinGrossWt(parseFloat(e.target.value) || 0)}
                    className={`w-full rounded-lg border px-2.5 py-1.5 font-mono font-bold ${inputCls}`}
                  />
                </div>
                <div>
                  <label className="text-[10.5px] font-bold block mb-1">* Finished Net Wt (g)</label>
                  <input
                    type="number"
                    step="0.001"
                    required
                    value={finNetWt}
                    onChange={(e) => setFinNetWt(parseFloat(e.target.value) || 0)}
                    className={`w-full rounded-lg border px-2.5 py-1.5 font-mono font-bold ${inputCls}`}
                  />
                </div>
                <div>
                  <label className="text-[10.5px] font-bold block mb-1">Return Scrap / Dust (g)</label>
                  <input
                    type="number"
                    step="0.001"
                    value={scrapReturnWt}
                    onChange={(e) => setScrapReturnWt(parseFloat(e.target.value) || 0)}
                    className={`w-full rounded-lg border px-2.5 py-1.5 font-mono ${inputCls}`}
                  />
                </div>
                <div>
                  <label className="text-[10.5px] font-bold block mb-1">Claimed Making (₹)</label>
                  <input
                    type="number"
                    value={makingClaimed}
                    onChange={(e) => setMakingClaimed(parseFloat(e.target.value) || 0)}
                    className={`w-full rounded-lg border px-2.5 py-1.5 font-mono font-bold ${inputCls}`}
                  />
                </div>
              </div>

              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hallmarkDone}
                  onChange={(e) => setHallmarkDone(e.target.checked)}
                  className="rounded accent-emerald-600"
                />
                <ShieldCheck className="w-4 h-4 text-amber-500" />
                <span className="font-semibold">BIS 916 Hallmark &amp; Polish Verified</span>
              </label>

              <div>
                <label className="text-[10.5px] font-bold block mb-1">Workshop Submission Note</label>
                <input
                  type="text"
                  value={karagirNotes}
                  onChange={(e) => setKaragirNotes(e.target.value)}
                  placeholder="Optional HUID / clasp / finish notes..."
                  className={`w-full rounded-lg border px-2.5 py-1.5 ${inputCls}`}
                />
              </div>
            </div>
            <div className="px-4 py-2.5 border-t border-slate-500/20 flex justify-end gap-2">
              <button type="button" onClick={() => setSubmittingOrder(null)} className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">
                Submit Order to Shop
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Full-Size Karagir Order Reference Image Lightbox Modal */}
      {designViewer && (
        <div
          className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDesignViewer(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden ${cardCls}`}
          >
            <div className="px-4 py-3 bg-[#97144d] text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <ImageIcon className="w-4 h-4" />
                  <span>Design Reference — {designViewer.orderNo}</span>
                </h3>
                <p className="text-[11px] opacity-85">
                  {designViewer.itemName} (Order ID: {designViewer.orderId}) • Photo {designViewer.index + 1} of{' '}
                  {designViewer.images.length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDesignViewer(null)}
                className="px-2 py-1 rounded-lg hover:bg-white/15 text-xs font-bold cursor-pointer"
              >
                ✕ Close
              </button>
            </div>
            <div className="p-4 flex flex-col items-center gap-3 bg-black/30">
              <div className="relative w-full flex items-center justify-center">
                {designViewer.images.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setDesignViewer((prev) =>
                        prev
                          ? {
                              ...prev,
                              index: (prev.index - 1 + prev.images.length) % prev.images.length,
                            }
                          : null
                      )
                    }
                    className="p-2 rounded-full bg-black/60 text-white hover:bg-black/80 mr-2 cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                )}
                <img
                  src={designViewer.images[designViewer.index]}
                  alt={`Enlarged reference for ${designViewer.orderNo}`}
                  className="max-h-[70vh] w-auto max-w-full rounded-xl object-contain border border-white/10 shadow-xl"
                />
                {designViewer.images.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setDesignViewer((prev) =>
                        prev ? { ...prev, index: (prev.index + 1) % prev.images.length } : null
                      )
                    }
                    className="p-2 rounded-full bg-black/60 text-white hover:bg-black/80 ml-2 cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                )}
              </div>
              {designViewer.images.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pt-1">
                  {designViewer.images.map((src, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        setDesignViewer((prev) => (prev ? { ...prev, index: idx } : null))
                      }
                      className={`rounded-lg overflow-hidden border-2 cursor-pointer ${
                        idx === designViewer.index ? 'border-[#d9467e]' : 'border-transparent opacity-65'
                      }`}
                    >
                      <img src={src} alt={`Thumb ${idx + 1}`} className="w-12 h-12 object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
