import {
  BranchId,
  BranchInfo,
  Karagir,
  NewOrderBookingRecord,
  PartnerChatChannelType,
  PartnerChatMessage,
  PartnerChatRole,
  Vendor,
  VendorOrderRecord,
} from '../types/erp';
import { isVendorAuthorizedForBranch } from './vendorStockMonitor';
import { DEFAULT_TENANT_ID } from './tenantEngine';

export interface PartnerChatChannel {
  channel_id: string;
  channel_type: PartnerChatChannelType;
  title: string;
  subtitle: string;
  branch_id?: BranchId;
  branch_name?: string;
  vendor_id?: string;
  vendor_name?: string;
  karagir_id?: string;
  karagir_name?: string;
  ref_no?: string;
  participants: string[];
}

export function buildInitialDemoPartnerChats(tenantId: string): PartnerChatMessage[] {
  if (tenantId !== DEFAULT_TENANT_ID) return [];
  const now = new Date();
  const t1 = new Date(now.getTime() - 45 * 60000).toISOString();
  const t2 = new Date(now.getTime() - 25 * 60000).toISOString();
  return [
    {
      id: 'chat-demo-1',
      tenant_id: tenantId,
      channel_id: 'shop_vendor::ven-1',
      channel_type: 'shop_vendor',
      channel_title: 'MMTC-PAMP India Bullion Ltd',
      branch_id: 'mumbai',
      branch_name: 'Mumbai Flagship (Zaveri)',
      vendor_id: 'ven-1',
      vendor_name: 'MMTC-PAMP India Bullion Ltd',
      ref_no: 'PO-26-001',
      sender_role: 'Shop',
      sender_id: 'OWNER-01',
      sender_name: 'Sagar Wadkar (Owner)',
      message: 'Namaste team, please confirm dispatch weight & HUID status for PO-26-001 (22K Temple Antique Choker Set) for Zaveri Bazaar showroom.',
      read_by_shop: true,
      read_by_vendor: false,
      read_by_karagir: true,
      created_at: t1,
    },
    {
      id: 'chat-demo-2',
      tenant_id: tenantId,
      channel_id: 'general::shop_partners',
      channel_type: 'order_team',
      channel_title: '# Showroom, Vendors & Karagir Desk',
      branch_id: 'all',
      branch_name: 'All Showrooms',
      sender_role: 'Shop',
      sender_id: 'OWNER-01',
      sender_name: 'Sagar Wadkar (Owner)',
      message: 'Welcome to Swarna Teams Hub! Showroom, Vendors, and Karagirs can coordinate pure bullion issue, casting designs, HUID photos, and delivery timelines here.',
      read_by_shop: true,
      read_by_vendor: false,
      read_by_karagir: false,
      created_at: t2,
    },
  ];
}

export function buildPartnerChatChannels(params: {
  vendors: Vendor[];
  karagirs: Karagir[];
  branches: BranchInfo[];
  orders?: NewOrderBookingRecord[];
  vendorOrders?: VendorOrderRecord[];
  messages?: PartnerChatMessage[];
  shopName?: string;
}): PartnerChatChannel[] {
  const {
    vendors,
    karagirs,
    branches,
    orders = [],
    vendorOrders = [],
    messages = [],
    shopName = 'Showroom',
  } = params;

  const channels: PartnerChatChannel[] = [
    {
      channel_id: 'general::shop_partners',
      channel_type: 'order_team',
      title: `# ${shopName} • Partners Hub`,
      subtitle: 'Jewellery Shop, Vendors & Karagirs Group Channel',
      branch_id: 'all',
      branch_name: 'All Showrooms',
      participants: ['Showroom Team', 'All Vendors', 'All Karagirs'],
    },
  ];

  // Vendor <-> Shop direct channels (scoped by vendor branches)
  vendors.forEach((v) => {
    const primaryBr =
      branches.find((b) => String(b.id) === String(v.onboarded_branch_id)) || branches[0];
    channels.push({
      channel_id: `shop_vendor::${v.id}`,
      channel_type: 'shop_vendor',
      title: v.vendor_name,
      subtitle: `Vendor (${v.vendor_code}) • ${primaryBr?.shortName || v.onboarded_branch_name || 'Showroom'}`,
      branch_id: v.onboarded_branch_id || primaryBr?.id || 'mumbai',
      branch_name: primaryBr?.shortName || v.onboarded_branch_name || 'Main Showroom',
      vendor_id: v.id,
      vendor_name: v.vendor_name,
      participants: [shopName, v.vendor_name],
    });
  });

  // Karagir <-> Shop direct channels
  karagirs.forEach((k) => {
    channels.push({
      channel_id: `shop_karagir::${k.id}`,
      channel_type: 'shop_karagir',
      title: k.karagir_name,
      subtitle: `Karagir (${k.karagir_code}) • ${k.specialty}`,
      branch_id: 'all',
      karagir_id: k.id,
      karagir_name: k.karagir_name,
      participants: [shopName, k.karagir_name],
    });
  });

  // Vendor + Karagir + Shop Direct Collaboration Channels for Casting/Jobwork Orders
  if (vendors.length > 0 && karagirs.length > 0) {
    vendors.slice(0, 6).forEach((v) => {
      const firstKar = karagirs[0];
      if (!firstKar) return;
      const br = branches.find((b) => String(b.id) === String(v.onboarded_branch_id)) || branches[0];
      channels.push({
        channel_id: `vendor_karagir::${v.id}::${firstKar.id}`,
        channel_type: 'vendor_karagir',
        title: `${v.vendor_name.split(' ')[0]} ↔ ${firstKar.karagir_name.split(' ')[0]}`,
        subtitle: `Vendor & Karagir Coordination • ${br?.code || 'HO'}`,
        branch_id: v.onboarded_branch_id || br?.id || 'mumbai',
        branch_name: br?.shortName || v.onboarded_branch_name || 'Main Showroom',
        vendor_id: v.id,
        vendor_name: v.vendor_name,
        karagir_id: firstKar.id,
        karagir_name: firstKar.karagir_name,
        participants: [v.vendor_name, firstKar.karagir_name, shopName],
      });
    });
  }

  // Active Order Team Rooms (Order + Karagir + Shop)
  orders
    .filter((o) => o.assigned_karagir && o.status !== 'Delivered')
    .slice(0, 8)
    .forEach((o) => {
      const k = karagirs.find(
        (item) =>
          item.id === o.karagir_assignment?.karagir_id ||
          item.karagir_name.toLowerCase() === (o.assigned_karagir || '').toLowerCase()
      );
      const br = branches.find((b) => String(b.id) === String(o.branch_id));
      channels.push({
        channel_id: `order_team::${o.order_no}`,
        channel_type: 'order_team',
        title: `Order Room: ${o.order_no}`,
        subtitle: `${o.items[0]?.item_name || 'Custom Jewellery'} • ${o.assigned_karagir}`,
        branch_id: o.branch_id || 'mumbai',
        branch_name: br?.shortName || 'Showroom',
        karagir_id: k?.id || o.karagir_assignment?.karagir_id,
        karagir_name: o.assigned_karagir,
        ref_no: o.order_no,
        participants: [shopName, o.assigned_karagir || 'Karagir', ...vendors.slice(0, 1).map((v) => v.vendor_name)],
      });
    });

  // Active PO Teams Channels
  vendorOrders
    .filter((po) => po.status !== 'Cancelled')
    .slice(0, 8)
    .forEach((po) => {
      channels.push({
        channel_id: `po_team::${po.po_no}`,
        channel_type: 'order_team',
        title: `PO Channel: ${po.po_no}`,
        subtitle: `${po.item_name} • ${po.vendor_name} (${po.branch_name || 'Showroom'})`,
        branch_id: po.branch_id || 'mumbai',
        branch_name: po.branch_name || 'Showroom',
        vendor_id: po.vendor_id,
        vendor_name: po.vendor_name,
        ref_no: po.po_no,
        participants: [shopName, po.vendor_name],
      });
    });

  // Ensure any ad-hoc channel present inside stored messages appears cleanly
  const seen = new Set(channels.map((c) => c.channel_id));
  messages.forEach((m) => {
    if (!seen.has(m.channel_id)) {
      seen.add(m.channel_id);
      channels.push({
        channel_id: m.channel_id,
        channel_type: m.channel_type,
        title: m.channel_title || m.channel_id,
        subtitle: m.branch_name || m.ref_no || 'Direct Collaboration',
        branch_id: m.branch_id,
        branch_name: m.branch_name,
        vendor_id: m.vendor_id,
        vendor_name: m.vendor_name,
        karagir_id: m.karagir_id,
        karagir_name: m.karagir_name,
        ref_no: m.ref_no,
        participants: [shopName, m.vendor_name, m.karagir_name].filter(Boolean) as string[],
      });
    }
  });

  return channels;
}

/**
 * Strictly scopes Teams chat channels by participant identity and Vendor branch permissions.
 */
export function filterChannelsForViewer(
  channels: PartnerChatChannel[],
  params: {
    viewerRole: PartnerChatRole;
    vendor?: Vendor | null;
    karagir?: Karagir | null;
  }
): PartnerChatChannel[] {
  const { viewerRole, vendor, karagir } = params;
  if (viewerRole === 'Shop') return channels;

  if (viewerRole === 'Vendor') {
    if (!vendor) return [];
    return channels.filter((ch) => {
      if (ch.channel_id === 'general::shop_partners') return true;
      if (ch.channel_type === 'shop_vendor') {
        return ch.vendor_id === vendor.id;
      }
      if (ch.channel_type === 'vendor_karagir') {
        return (
          ch.vendor_id === vendor.id ||
          (!ch.vendor_id && isVendorAuthorizedForBranch(vendor, ch.branch_id))
        );
      }
      if (ch.channel_type === 'order_team') {
        if (ch.vendor_id && ch.vendor_id !== vendor.id) return false;
        if (ch.vendor_id === vendor.id) {
          return !ch.branch_id || isVendorAuthorizedForBranch(vendor, ch.branch_id);
        }
        return !ch.branch_id || ch.branch_id === 'all' || isVendorAuthorizedForBranch(vendor, ch.branch_id);
      }
      return false;
    });
  }

  if (viewerRole === 'Karagir') {
    if (!karagir) return [];
    return channels.filter((ch) => {
      if (ch.channel_id === 'general::shop_partners') return true;
      if (ch.channel_type === 'shop_karagir') {
        return (
          ch.karagir_id === karagir.id ||
          (ch.karagir_name || '').toLowerCase() === karagir.karagir_name.toLowerCase()
        );
      }
      if (ch.channel_type === 'vendor_karagir') {
        return true;
      }
      if (ch.channel_type === 'order_team') {
        if (!ch.karagir_id && !ch.karagir_name) return true;
        return (
          ch.karagir_id === karagir.id ||
          (ch.karagir_name || '').toLowerCase() === karagir.karagir_name.toLowerCase()
        );
      }
      return false;
    });
  }

  return channels;
}

export function createPartnerChatMessage(params: {
  tenantId: string;
  channel: PartnerChatChannel;
  senderRole: PartnerChatRole;
  senderId: string;
  senderName: string;
  message: string;
  refNo?: string;
  attachmentUrl?: string;
  attachmentName?: string;
}): PartnerChatMessage {
  return {
    id: `pchat-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
    tenant_id: params.tenantId,
    channel_id: params.channel.channel_id,
    channel_type: params.channel.channel_type,
    channel_title: params.channel.title,
    branch_id: params.channel.branch_id,
    branch_name: params.channel.branch_name,
    vendor_id: params.channel.vendor_id,
    vendor_name: params.channel.vendor_name,
    karagir_id: params.channel.karagir_id,
    karagir_name: params.channel.karagir_name,
    ref_no: params.refNo || params.channel.ref_no,
    sender_role: params.senderRole,
    sender_id: params.senderId,
    sender_name: params.senderName,
    message: params.message.trim(),
    attachment_url: params.attachmentUrl,
    attachment_name: params.attachmentName,
    read_by_shop: params.senderRole === 'Shop',
    read_by_vendor: params.senderRole === 'Vendor',
    read_by_karagir: params.senderRole === 'Karagir',
    created_at: new Date().toISOString(),
  };
}

export function countUnreadChatsForChannel(
  messages: PartnerChatMessage[],
  channelId: string,
  viewerRole: PartnerChatRole
): number {
  return messages.filter((m) => {
    if (m.channel_id !== channelId) return false;
    if (viewerRole === 'Shop') return !m.read_by_shop && m.sender_role !== 'Shop';
    if (viewerRole === 'Vendor') return !m.read_by_vendor && m.sender_role !== 'Vendor';
    return !m.read_by_karagir && m.sender_role !== 'Karagir';
  }).length;
}
