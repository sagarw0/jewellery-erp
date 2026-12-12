import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Check,
  CheckCheck,
  Hammer,
  Hash,
  Image as ImageIcon,
  MessageSquare,
  Paperclip,
  Search,
  Send,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import {
  BranchInfo,
  Karagir,
  NewOrderBookingRecord,
  PartnerChatMessage,
  PartnerChatRole,
  Vendor,
  VendorOrderRecord,
} from '../../types/erp';
import {
  buildPartnerChatChannels,
  countUnreadChatsForChannel,
  createPartnerChatMessage,
  filterChannelsForViewer,
  PartnerChatChannel,
} from '../../utils/partnerChatEngine';
import { compressImageFileToDataUrl } from '../../utils/imageUtils';

export interface PartnerTeamsChatPanelProps {
  tenantId: string;
  shopName: string;
  viewerRole: PartnerChatRole;
  viewerId: string;
  viewerName: string;
  currentVendor?: Vendor | null;
  currentKaragir?: Karagir | null;
  vendors: Vendor[];
  karagirs: Karagir[];
  branches: BranchInfo[];
  orders?: NewOrderBookingRecord[];
  vendorOrders?: VendorOrderRecord[];
  messages: PartnerChatMessage[];
  onSendMessage: (msg: PartnerChatMessage) => void;
  onMarkChannelRead?: (channelId: string, viewerRole: PartnerChatRole) => void;
  initialChannelId?: string | null;
  compactMobile?: boolean;
}

const QUICK_CHIPS_BY_ROLE: Record<PartnerChatRole, string[]> = {
  Shop: [
    'Please share gross/net weight & HUID status',
    'Rate & casting approved — please proceed',
    'Dispatch to showroom today before 6 PM',
    'Please confirm raw gold & wastage balance',
  ],
  Vendor: [
    'Stock is ready — weight sheet & HUID attached',
    'Dispatch challan & AWB updated in Portal',
    'Today bullion rate confirmed',
    'Need target quantity confirmation from showroom',
  ],
  Karagir: [
    'Design received — wax / casting started',
    'Ornament ready for BIS 916 hallmarking',
    'Finished jewellery ready for showroom pickup',
    'Checking design size & stone setting details',
  ],
};

export const PartnerTeamsChatPanel: React.FC<PartnerTeamsChatPanelProps> = ({
  tenantId,
  shopName,
  viewerRole,
  viewerId,
  viewerName,
  currentVendor,
  currentKaragir,
  vendors,
  karagirs,
  branches,
  orders = [],
  vendorOrders = [],
  messages,
  onSendMessage,
  onMarkChannelRead,
  initialChannelId,
}) => {
  const { isDark } = useTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterKind, setFilterKind] = useState<'all' | 'vendors' | 'karagirs' | 'rooms'>('all');
  const [draft, setDraft] = useState('');
  const [selectedRefNo, setSelectedRefNo] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<{ url: string; name: string } | null>(null);
  const [enlargedImage, setEnlargedImage] = useState<string | null>(null);
  const [mobileShowThread, setMobileShowThread] = useState(Boolean(initialChannelId));
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const allChannels = useMemo(
    () =>
      buildPartnerChatChannels({
        vendors,
        karagirs,
        branches,
        orders,
        vendorOrders,
        messages,
        shopName,
      }),
    [vendors, karagirs, branches, orders, vendorOrders, messages, shopName]
  );

  const visibleChannels = useMemo(
    () =>
      filterChannelsForViewer(allChannels, {
        viewerRole,
        vendor: currentVendor,
        karagir: currentKaragir,
      }),
    [allChannels, viewerRole, currentVendor, currentKaragir]
  );

  const [activeChannelId, setActiveChannelId] = useState<string>(
    () => initialChannelId || visibleChannels[0]?.channel_id || 'general::shop_partners'
  );

  useEffect(() => {
    if (initialChannelId && visibleChannels.some((c) => c.channel_id === initialChannelId)) {
      setActiveChannelId(initialChannelId);
      setMobileShowThread(true);
    }
  }, [initialChannelId, visibleChannels]);

  useEffect(() => {
    if (!visibleChannels.some((c) => c.channel_id === activeChannelId) && visibleChannels[0]) {
      setActiveChannelId(visibleChannels[0].channel_id);
    }
  }, [visibleChannels, activeChannelId]);

  const filteredChannels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleChannels.filter((ch) => {
      if (filterKind === 'vendors' && ch.channel_type !== 'shop_vendor') return false;
      if (filterKind === 'karagirs' && ch.channel_type !== 'shop_karagir' && ch.channel_type !== 'vendor_karagir') return false;
      if (filterKind === 'rooms' && ch.channel_type !== 'order_team') return false;
      if (!q) return true;
      return (
        ch.title.toLowerCase().includes(q) ||
        ch.subtitle.toLowerCase().includes(q) ||
        (ch.ref_no || '').toLowerCase().includes(q) ||
        (ch.branch_name || '').toLowerCase().includes(q)
      );
    });
  }, [visibleChannels, filterKind, searchQuery]);

  const activeChannel: PartnerChatChannel | undefined =
    visibleChannels.find((c) => c.channel_id === activeChannelId) || visibleChannels[0];

  const threadMessages = useMemo(
    () =>
      messages
        .filter((m) => m.channel_id === activeChannel?.channel_id)
        .sort((a, b) => a.created_at.localeCompare(b.created_at)),
    [messages, activeChannel?.channel_id]
  );

  useEffect(() => {
    if (activeChannel?.channel_id && onMarkChannelRead) {
      const unread = countUnreadChatsForChannel(messages, activeChannel.channel_id, viewerRole);
      if (unread > 0) {
        onMarkChannelRead(activeChannel.channel_id, viewerRole);
      }
    }
  }, [activeChannel?.channel_id, messages.length, viewerRole]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [threadMessages.length, activeChannel?.channel_id]);

  const availableRefTags = useMemo(() => {
    const refs: string[] = [];
    vendorOrders.forEach((po) => {
      if (po.po_no && !refs.includes(po.po_no)) refs.push(po.po_no);
    });
    orders.forEach((o) => {
      if (o.order_no && !refs.includes(o.order_no)) refs.push(o.order_no);
    });
    return refs.slice(0, 20);
  }, [vendorOrders, orders]);

  const handleSend = (e?: React.FormEvent, overrideText?: string) => {
    e?.preventDefault();
    if (!activeChannel) return;
    const text = (overrideText ?? draft).trim();
    if (!text && !pendingAttachment) return;

    const msg = createPartnerChatMessage({
      tenantId,
      channel: activeChannel,
      senderRole: viewerRole,
      senderId: viewerId,
      senderName: viewerName,
      message: text || (pendingAttachment ? `Shared attachment: ${pendingAttachment.name}` : ''),
      refNo: selectedRefNo || activeChannel.ref_no,
      attachmentUrl: pendingAttachment?.url,
      attachmentName: pendingAttachment?.name,
    });
    onSendMessage(msg);
    if (!overrideText) setDraft('');
    setPendingAttachment(null);
  };

  const handleAttachImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 900, 0.8);
      setPendingAttachment({ url: dataUrl, name: file.name });
    } catch {
      // Ignore unreadable file
    }
    e.target.value = '';
  };

  const surfaceCls = isDark
    ? 'bg-[#121a2d] border-white/15 text-slate-100'
    : 'bg-white border-slate-300 text-slate-900 shadow-xs';
  const sidebarBg = isDark ? 'bg-[#0b1222] border-white/10' : 'bg-slate-50 border-slate-200';
  const inputCls = isDark
    ? 'bg-[#081020] border-white/20 text-white placeholder-slate-400'
    : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400';

  const getRolePillCls = (role: PartnerChatRole) => {
    if (role === 'Shop') {
      return isDark
        ? 'bg-[#97144d]/30 text-rose-200 border-rose-400/30'
        : 'bg-rose-100 text-[#97144d] border-rose-200';
    }
    if (role === 'Vendor') {
      return isDark
        ? 'bg-amber-500/20 text-amber-300 border-amber-400/30'
        : 'bg-amber-100 text-amber-900 border-amber-300';
    }
    return isDark
      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
      : 'bg-emerald-100 text-emerald-800 border-emerald-200';
  };

  const formatShortTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  return (
    <div className={`rounded-2xl border overflow-hidden flex flex-col md:flex-row min-h-[540px] max-h-[75vh] ${surfaceCls}`}>
      {/* LEFT PANE: TEAMS CHANNELS & DIRECT CHATS */}
      <aside
        className={`w-full md:w-80 shrink-0 border-b md:border-b-0 md:border-r flex flex-col ${sidebarBg} ${
          mobileShowThread ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="p-3 border-b border-slate-500/15 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className="p-1.5 rounded-lg bg-[#97144d] text-white">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-xs font-extrabold tracking-wide uppercase">Swarna Teams Hub</h2>
                <p className="text-[10px] opacity-70">{shopName} • Shop, Vendors &amp; Karagirs</p>
              </div>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 font-bold">
              {visibleChannels.length} Active
            </span>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 opacity-50 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search vendors, karagirs, PO#, order#..."
              className={`w-full pl-8 pr-3 py-2 md:py-1.5 rounded-xl border text-xs outline-none ${inputCls}`}
            />
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'vendors', label: 'Vendors' },
                { id: 'karagirs', label: 'Karagirs' },
                { id: 'rooms', label: 'Rooms' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterKind(tab.id)}
                className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold shrink-0 cursor-pointer border ${
                  filterKind === tab.id
                    ? 'bg-[#97144d] border-[#97144d] text-white'
                    : isDark
                      ? 'border-white/10 text-slate-300 hover:bg-white/5'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-500/10">
          {filteredChannels.map((ch) => {
            const isSelected = activeChannel?.channel_id === ch.channel_id;
            const unreadCount = countUnreadChatsForChannel(messages, ch.channel_id, viewerRole);
            const lastMsg = [...messages]
              .filter((m) => m.channel_id === ch.channel_id)
              .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];

            return (
              <button
                key={ch.channel_id}
                type="button"
                onClick={() => {
                  setActiveChannelId(ch.channel_id);
                  setMobileShowThread(true);
                  onMarkChannelRead?.(ch.channel_id, viewerRole);
                }}
                className={`w-full text-left p-3 flex items-start gap-2.5 transition cursor-pointer ${
                  isSelected
                    ? isDark
                      ? 'bg-[#97144d]/25 border-l-4 border-l-[#d9467e]'
                      : 'bg-rose-50/90 border-l-4 border-l-[#97144d]'
                    : isDark
                      ? 'hover:bg-white/[0.04]'
                      : 'hover:bg-white'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
                    ch.channel_type === 'shop_vendor'
                      ? 'bg-amber-500 text-slate-950'
                      : ch.channel_type === 'shop_karagir'
                        ? 'bg-emerald-600 text-white'
                        : ch.channel_type === 'vendor_karagir'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-[#97144d] text-white'
                  }`}
                >
                  {ch.channel_type === 'shop_vendor' ? (
                    <Building2 className="w-4 h-4" />
                  ) : ch.channel_type === 'shop_karagir' ? (
                    <Hammer className="w-4 h-4" />
                  ) : ch.channel_type === 'vendor_karagir' ? (
                    <Users className="w-4 h-4" />
                  ) : (
                    <Hash className="w-4 h-4" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-xs truncate">{ch.title}</span>
                    {unreadCount > 0 ? (
                      <span className="px-1.5 py-0.2 rounded-full bg-[#97144d] text-white font-mono text-[9.5px] font-bold shrink-0">
                        {unreadCount}
                      </span>
                    ) : lastMsg ? (
                      <span className="text-[9.5px] opacity-55 font-mono shrink-0">
                        {formatShortTime(lastMsg.created_at)}
                      </span>
                    ) : null}
                  </div>
                  <div className="text-[10.5px] opacity-70 truncate">{ch.subtitle}</div>
                  {lastMsg && (
                    <div className="text-[10.5px] opacity-85 truncate mt-0.5 font-medium">
                      <span className="font-bold">{lastMsg.sender_name.split(' ')[0]}:</span> {lastMsg.message}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
          {filteredChannels.length === 0 && (
            <div className="p-8 text-center text-xs opacity-60">
              No Teams channels match your filter.
            </div>
          )}
        </div>
      </aside>

      {/* RIGHT PANE: ACTIVE CONVERSATION THREAD */}
      <section
        className={`flex-1 flex flex-col min-w-0 ${
          mobileShowThread ? 'flex' : 'hidden md:flex'
        }`}
      >
        {activeChannel ? (
          <>
            {/* Thread Header */}
            <div
              className={`px-3.5 py-3 border-b flex items-center justify-between gap-2 ${
                isDark ? 'bg-[#0e1629] border-white/10' : 'bg-slate-50/70 border-slate-200'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileShowThread(false)}
                  className="md:hidden p-1.5 rounded-lg border border-slate-500/30 cursor-pointer"
                  title="Back to Channels"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-sm font-bold truncate">{activeChannel.title}</h3>
                    {activeChannel.branch_name && (
                      <span className="px-2 py-0.2 rounded-full text-[10px] font-bold bg-amber-500/15 border border-amber-500/30 text-amber-600">
                        {activeChannel.branch_name}
                      </span>
                    )}
                    {activeChannel.ref_no && (
                      <span className="px-2 py-0.2 rounded-full text-[10px] font-mono font-bold bg-[#97144d]/15 text-[#97144d] border border-[#97144d]/30">
                        {activeChannel.ref_no}
                      </span>
                    )}
                  </div>
                  <p className="text-[10.5px] opacity-70 truncate">
                    Participants: {activeChannel.participants.join(' • ')}
                  </p>
                </div>
              </div>
              <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 shrink-0">
                <Sparkles className="w-3 h-3" />
                <span>Synced Live Across Portals</span>
              </span>
            </div>

            {/* Thread Feed */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3">
              {threadMessages.length === 0 ? (
                <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center opacity-70 px-4">
                  <MessageSquare className="w-9 h-9 mb-2 text-[#97144d] opacity-60" />
                  <p className="text-xs font-bold">Start collaborating in {activeChannel.title}</p>
                  <p className="text-[11px] max-w-md mt-1">
                    Messages sent here appear instantly for Jewellery Shop, Vendors, and Karagirs inside this channel with PO#/Order# context and photo sharing.
                  </p>
                </div>
              ) : (
                threadMessages.map((msg) => {
                  const isMine = msg.sender_role === viewerRole && msg.sender_id === viewerId;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div className="flex items-center gap-1.5 mb-1 text-[10px]">
                        <span className="font-bold">{msg.sender_name}</span>
                        <span
                          className={`px-1.5 py-0.2 rounded border text-[9px] font-bold uppercase ${getRolePillCls(
                            msg.sender_role
                          )}`}
                        >
                          {msg.sender_role === 'Shop' ? 'Showroom' : msg.sender_role}
                        </span>
                        {msg.ref_no && (
                          <span className="font-mono text-[9.5px] px-1.5 py-0.2 rounded bg-slate-500/15 font-bold">
                            #{msg.ref_no}
                          </span>
                        )}
                        <span className="font-mono opacity-55">{formatShortTime(msg.created_at)}</span>
                      </div>

                      <div
                        className={`max-w-[88%] sm:max-w-[75%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed border shadow-2xs ${
                          isMine
                            ? 'bg-[#97144d] border-[#97144d] text-white rounded-tr-xs'
                            : isDark
                              ? 'bg-[#1a243d] border-white/10 text-slate-100 rounded-tl-xs'
                              : 'bg-slate-100 border-slate-200 text-slate-900 rounded-tl-xs'
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{msg.message}</p>
                        {msg.attachment_url && (
                          <button
                            type="button"
                            onClick={() => setEnlargedImage(msg.attachment_url || null)}
                            className="mt-2 block rounded-xl overflow-hidden border border-white/20 cursor-pointer"
                            title="Click to enlarge photo"
                          >
                            <img
                              src={msg.attachment_url}
                              alt={msg.attachment_name || 'Attachment'}
                              className="max-h-48 w-auto object-cover"
                            />
                          </button>
                        )}
                        <div className="mt-1 flex items-center justify-end gap-1 text-[9.5px] opacity-75 font-mono">
                          {msg.read_by_shop && msg.read_by_vendor ? (
                            <CheckCheck className="w-3 h-3 text-emerald-300" />
                          ) : (
                            <Check className="w-3 h-3" />
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Quick Reply Chips + Teams Composer */}
            <form
              onSubmit={(e) => handleSend(e)}
              className={`p-3 border-t space-y-2 ${
                isDark ? 'bg-[#0b1222] border-white/10' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {QUICK_CHIPS_BY_ROLE[viewerRole].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => handleSend(undefined, chip)}
                    className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold border shrink-0 cursor-pointer transition ${
                      isDark
                        ? 'border-white/15 bg-white/5 hover:bg-white/15 text-slate-200'
                        : 'border-slate-300 bg-white hover:bg-rose-50 text-slate-700'
                    }`}
                  >
                    + {chip}
                  </button>
                ))}
              </div>

              {pendingAttachment && (
                <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs">
                  <span className="flex items-center gap-2 font-semibold truncate">
                    <ImageIcon className="w-4 h-4 text-amber-500 shrink-0" />
                    <span className="truncate">{pendingAttachment.name}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setPendingAttachment(null)}
                    className="p-0.5 text-rose-500 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                <label
                  className={`p-2.5 rounded-xl border cursor-pointer shrink-0 flex items-center justify-center ${
                    isDark ? 'border-white/20 hover:bg-white/10' : 'border-slate-300 bg-white hover:bg-slate-100'
                  }`}
                  title="Attach photo / challan / design"
                >
                  <Paperclip className="w-4 h-4 text-[#97144d]" />
                  <input type="file" accept="image/*" className="hidden" onChange={handleAttachImage} />
                </label>

                {availableRefTags.length > 0 && (
                  <select
                    value={selectedRefNo}
                    onChange={(e) => setSelectedRefNo(e.target.value)}
                    className={`px-2.5 py-2.5 rounded-xl border text-xs font-mono shrink-0 max-w-[140px] ${inputCls}`}
                    title="Optional PO# or Order# tag"
                  >
                    <option value="">Tag PO / Order</option>
                    {availableRefTags.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                )}

                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={`Message ${activeChannel.title}...`}
                  className={`flex-1 min-w-[160px] px-3.5 py-2.5 rounded-xl border text-sm md:text-xs outline-none ${inputCls}`}
                />

                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-[#97144d] hover:bg-[#800f40] text-white text-xs font-bold flex items-center gap-1.5 shadow cursor-pointer shrink-0 min-h-[42px]"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-xs opacity-60">
            Select a Teams channel to start messaging.
          </div>
        )}
      </section>

      {enlargedImage && (
        <div
          className="fixed inset-0 z-[130] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setEnlargedImage(null)}
        >
          <div onClick={(e) => e.stopPropagation()} className="relative max-w-2xl">
            <button
              type="button"
              onClick={() => setEnlargedImage(null)}
              className="absolute -top-3 -right-3 px-2.5 py-1 rounded-full bg-[#97144d] text-white text-xs font-bold shadow cursor-pointer"
            >
              ✕ Close
            </button>
            <img src={enlargedImage} alt="Enlarged chat attachment" className="max-h-[82vh] rounded-xl border border-white/20" />
          </div>
        </div>
      )}
    </div>
  );
};
