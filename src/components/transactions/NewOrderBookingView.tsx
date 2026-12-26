import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Plus,
  Search,
  Hammer,
  PackageCheck,
  ShoppingBag,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  UserPlus,
  Building2,
  Send,
  Upload,
  Image as ImageIcon,
  Eye,
  Trash2,
  ZoomIn,
} from 'lucide-react';
import { compressImageFileToDataUrl } from '../../utils/imageUtils';
import {
  CustomerRecord,
  Karagir,
  KaragirAssignment,
  NewOrderBookingRecord,
  StockItem,
  Vendor,
} from '../../types/erp';
import { useTheme } from '../../context/ThemeContext';
import {
  SHOWROOM_STATE,
  calculateTaxes,
  formatCurrency,
  formatWeight,
  isInterStateSupply,
  resolveMetalRate,
  roundTo,
} from '../../utils/calculations';
import {
  buildKaragirOrderWhatsAppUrl,
  buildPartnerPortalLink,
} from '../../utils/partnerLinks';
import { AssignKaragirModal } from '../common/AssignKaragirModal';
import { ReceiveKaragirModal } from '../common/ReceiveKaragirModal';
import { QuickAddCustomerModal } from '../common/QuickAddCustomerModal';
import { SmartAutocompleteInput } from '../common/SmartAutocompleteInput';
import { buildCustomerOptions, buildGlobalItemOptions } from '../../utils/autocompleteHelpers';
import { allocateNextDocNumber } from '../../utils/sequenceEngine';
import { resolveActiveTenantId } from '../../utils/tenantEngine';
import { BranchInfo } from '../../types/erp';

export interface NewOrderBookingViewProps {
  orders: NewOrderBookingRecord[];
  onSaveOrder: (order: NewOrderBookingRecord) => void;
  onDeleteOrder?: (id: string) => void;
  karagirs: Karagir[];
  onSaveKaragir: (k: Karagir) => void;
  vendors?: Vendor[];
  customers?: CustomerRecord[];
  stockItems?: StockItem[];
  onSaveCustomer?: (c: CustomerRecord) => void;
  preselectedCustomer?: CustomerRecord | null;
  onReceiveFinishedOrder?: (order: NewOrderBookingRecord, addToStock: boolean) => void;
  onConvertOrderToSale?: (order: NewOrderBookingRecord) => void;
  onClose: () => void;
  goldRate: number;
  gold24kRate?: number;
  silverRate?: number;
  branches?: BranchInfo[];
  activeBranchId?: string;
  tenantId?: string;
  companyName?: string;
}

const INDIAN_STATES = [
  'Maharashtra (27)',
  'Gujarat (24)',
  'Karnataka (29)',
  'Delhi (07)',
  'Rajasthan (08)',
  'Tamil Nadu (33)',
  'Telangana (36)',
  'West Bengal (19)',
];

const METAL_PRESETS = [
  { label: '22K Gold (916)', category: 'Gold', purity: 91.6 },
  { label: '18K Gold (750)', category: 'Gold', purity: 75.0 },
  { label: '24K Pure Gold', category: 'Bullion', purity: 99.9 },
  { label: '999 Silver', category: 'Silver', purity: 99.9 },
];

export const NewOrderBookingView: React.FC<NewOrderBookingViewProps> = ({
  orders,
  onSaveOrder,
  karagirs,
  onSaveKaragir,
  vendors = [],
  customers = [],
  stockItems = [],
  onSaveCustomer,
  preselectedCustomer = null,
  onReceiveFinishedOrder,
  onConvertOrderToSale,
  goldRate,
  gold24kRate = 0,
  silverRate = 135.5,
  branches = [],
  activeBranchId,
  tenantId,
  companyName,
}) => {
  const { isDark } = useTheme();
  const effectiveTenantId = tenantId || resolveActiveTenantId();
  const effectiveBranchId =
    activeBranchId && activeBranchId !== 'all'
      ? activeBranchId
      : branches[0]?.id
        ? String(branches[0].id)
        : 'mumbai';
  const base22kRate = goldRate > 0 ? goldRate : 10736;

  const customerSearchOptions = useMemo(() => buildCustomerOptions(customers), [customers]);
  const itemSearchOptions = useMemo(
    () => buildGlobalItemOptions(stockItems, base22kRate, { gold24kRate, silverRate, tenantId: effectiveTenantId }),
    [stockItems, base22kRate, gold24kRate, silverRate, effectiveTenantId]
  );
  const [customerSearchText, setCustomerSearchText] = useState(
    preselectedCustomer ? `${preselectedCustomer.customer_name} (${preselectedCustomer.phone})` : ''
  );

  const [activeTab, setActiveTab] = useState<'book' | 'queue' | 'ready' | 'history'>('book');
  const [searchQuery, setSearchQuery] = useState('');

  // Required order booking fields
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(preselectedCustomer?.id || '');
  const [customerName, setCustomerName] = useState(preselectedCustomer?.customer_name || '');
  const [customerPhone, setCustomerPhone] = useState(preselectedCustomer?.phone || '');
  const [supplyState, setSupplyState] = useState(preselectedCustomer?.state || SHOWROOM_STATE);
  const [deliveryDate, setDeliveryDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().split('T')[0];
  });
  const [itemDescription, setItemDescription] = useState('');
  const [presetLabel, setPresetLabel] = useState('22K Gold (916)');
  const [orderQty, setOrderQty] = useState(1);
  const [estWeightG, setEstWeightG] = useState('');
  const [makingCharges, setMakingCharges] = useState('');
  const [advanceCash, setAdvanceCash] = useState('');
  const [advanceBank, setAdvanceBank] = useState('');

  // Optional collapsed block
  const [showOptional, setShowOptional] = useState(false);
  const [oldGoldWt, setOldGoldWt] = useState('');
  const [oldGoldVal, setOldGoldVal] = useState('');
  const [stoneCharges, setStoneCharges] = useState('');
  const [designNotes, setDesignNotes] = useState('');
  const [orderDesignPhotos, setOrderDesignPhotos] = useState<string[]>([]);
  const [isTaxExempt, setIsTaxExempt] = useState(false);

  // Modals
  const [assignModalOrder, setAssignModalOrder] = useState<NewOrderBookingRecord | null>(null);
  const [receiveModalOrder, setReceiveModalOrder] = useState<NewOrderBookingRecord | null>(null);
  const [detailsModalOrderId, setDetailsModalOrderId] = useState<string | null>(null);
  const [enlargedImageUrl, setEnlargedImageUrl] = useState<string | null>(null);
  const [showQuickCustomer, setShowQuickCustomer] = useState(false);

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (preselectedCustomer) {
      setSelectedCustomerId(preselectedCustomer.id);
      setCustomerName(preselectedCustomer.customer_name);
      setCustomerPhone(preselectedCustomer.phone);
      setSupplyState(preselectedCustomer.state || SHOWROOM_STATE);
      setCustomerSearchText(`${preselectedCustomer.customer_name} (${preselectedCustomer.phone})`);
      setActiveTab('book');
    }
  }, [preselectedCustomer]);

  const activePreset = useMemo(
    () => METAL_PRESETS.find((m) => m.label === presetLabel) || METAL_PRESETS[0],
    [presetLabel]
  );

  const activeRatePerGm = useMemo(
    () =>
      resolveMetalRate(
        base22kRate,
        gold24kRate,
        silverRate,
        activePreset.purity,
        `${activePreset.category} ${activePreset.label}`
      ),
    [activePreset, base22kRate, gold24kRate, silverRate]
  );

  const isInterState = useMemo(
    () => isInterStateSupply(supplyState, SHOWROOM_STATE),
    [supplyState]
  );

  const estimateSummary = useMemo(() => {
    const wt = Math.max(0, parseFloat(estWeightG) || 0);
    const making = Math.max(0, parseFloat(makingCharges) || 0);
    const stone = Math.max(0, parseFloat(stoneCharges) || 0);
    const metalVal = roundTo(wt * activeRatePerGm, 2);
    const taxable = roundTo(metalVal + making + stone, 2);
    const taxes = calculateTaxes(
      taxable,
      isTaxExempt,
      isTaxExempt ? 0 : 3.0,
      0,
      0,
      isInterState
    );
    const grandTotal = Math.round(taxable + taxes.gstAmt);
    const cashAdv = Math.max(0, parseFloat(advanceCash) || 0);
    const bankAdv = Math.max(0, parseFloat(advanceBank) || 0);
    const urdAdv = Math.max(0, parseFloat(oldGoldVal) || 0);
    const totalAdvance = roundTo(cashAdv + bankAdv + urdAdv, 2);
    const balanceDue = roundTo(Math.max(0, grandTotal - totalAdvance), 2);
    return {
      wt,
      metalVal,
      making,
      stone,
      taxable,
      taxes,
      grandTotal,
      cashAdv,
      bankAdv,
      urdAdv,
      totalAdvance,
      balanceDue,
    };
  }, [
    estWeightG,
    makingCharges,
    stoneCharges,
    activeRatePerGm,
    isTaxExempt,
    isInterState,
    advanceCash,
    advanceBank,
    oldGoldVal,
  ]);

  const handleQuickCustomerSaved = (cust: CustomerRecord) => {
    onSaveCustomer?.(cust);
    setSelectedCustomerId(cust.id);
    setCustomerName(cust.customer_name);
    setCustomerPhone(cust.phone);
    setSupplyState(cust.state || SHOWROOM_STATE);
    setCustomerSearchText(`${cust.customer_name} (${cust.phone})`);
    setFeedback({
      type: 'success',
      text: `Customer "${cust.customer_name}" (${cust.customer_code}) saved to Customer Master DB & selected.`,
    });
  };

  const handleBookOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !customerName.trim() ||
      !customerPhone.trim() ||
      !itemDescription.trim() ||
      estimateSummary.wt <= 0
    ) {
      setFeedback({
        type: 'error',
        text: 'Customer Name, Phone, Ornament Description & Est. Weight > 0 are required.',
      });
      return;
    }

    const today = new Date().toISOString().split('T')[0];
    const mkgPerGm = estimateSummary.wt > 0 ? roundTo(estimateSummary.making / estimateSummary.wt, 2) : 0;
    const allocatedOrder = allocateNextDocNumber({
      tenantId: effectiveTenantId,
      branchId: effectiveBranchId,
      branches,
      docType: 'ORDER',
      dateStr: today,
      existingNumbers: orders.map((o) => o.order_no),
    });

    const order: NewOrderBookingRecord = {
      id: `ord-${Date.now()}`,
      tenant_id: effectiveTenantId,
      order_no: allocatedOrder.formattedNo,
      branch_id: effectiveBranchId,
      header: {
        customer_n: customerName.trim(),
        address: '',
        ph_no: customerPhone.trim(),
        remark: designNotes.trim(),
        area: '',
        aadhar_no: '',
        pan_card: '',
        bill_type: isTaxExempt ? 'Estimate' : 'Order',
        n5: activePreset.category,
        bill_date: today,
        delivery_date: deliveryDate,
        manual_no: '',
        state: supplyState,
        salesman: 'Sagar Wadkar (Owner)',
        gst_not_required: isTaxExempt,
        close_order: false,
        design_photo: orderDesignPhotos[0] || undefined,
      },
      items: [
        {
          id: `ord-it-${Date.now()}`,
          trans_type: 'Custom Order',
          item_name: itemDescription.trim(),
          description: `${activePreset.label} custom order`,
          qty: Math.max(1, orderQty || 1),
          gross_wt: estimateSummary.wt,
          black_beats: 0,
          stone_wt: 0,
          stone_amt: estimateSummary.stone,
          net_wt: estimateSummary.wt,
          purity: activePreset.purity,
          mkg_per_gm: mkgPerGm,
          mkg_amt: estimateSummary.making,
          hallm_charges: 45,
          making_pct: 0,
          item_amt: estimateSummary.taxable,
          image_url: orderDesignPhotos[0] || undefined,
        },
      ],
      design_photo: orderDesignPhotos[0] || undefined,
      design_photos: orderDesignPhotos.length > 0 ? orderDesignPhotos : undefined,
      payment: {
        left_payment_type:
          estimateSummary.bankAdv > 0
            ? 'Bank / UPI'
            : estimateSummary.cashAdv > 0
              ? 'Cash'
              : 'None',
        left_amount: estimateSummary.cashAdv + estimateSummary.bankAdv,
        cash_received: estimateSummary.cashAdv,
        cash_amount: estimateSummary.cashAdv,
        bank_amt: estimateSummary.bankAdv,
        old_gold_net_wt: parseFloat(oldGoldWt) || 0,
        old_gold_amt: estimateSummary.urdAdv,
        total_amount: estimateSummary.grandTotal,
        discount: 0,
        balance_due: estimateSummary.balanceDue,
        gst_pct: isInterState ? 0 : estimateSummary.taxes.cgstPct,
        hgst_pct: isInterState ? 0 : estimateSummary.taxes.sgstPct,
        mgst_pct: isInterState ? estimateSummary.taxes.igstPct : 0,
        gst_amt: estimateSummary.taxes.gstAmt,
        hgst_amt: estimateSummary.taxes.sgstAmt,
        mgst_amt: estimateSummary.taxes.igstAmt,
        advance_amt: estimateSummary.cashAdv + estimateSummary.bankAdv,
        other_amt: 0,
        amount: estimateSummary.taxable,
        bill_discount: 0,
        purchase_amt: estimateSummary.urdAdv,
        balance_amount: estimateSummary.balanceDue,
      },
      status: 'Pending',
      created_at: new Date().toISOString(),
    };

    onSaveOrder(order);
    setFeedback({
      type: 'success',
      text: `Order ${order.order_no} booked (Est. ${formatCurrency(
        estimateSummary.grandTotal
      )}, Advance ${formatCurrency(estimateSummary.totalAdvance)}). Now assign it to a Vendor or Karagir!`,
    });
    setItemDescription('');
    setOrderQty(1);
    setEstWeightG('');
    setMakingCharges('');
    setAdvanceCash('');
    setAdvanceBank('');
    setOldGoldWt('');
    setOldGoldVal('');
    setStoneCharges('');
    setDesignNotes('');
    setOrderDesignPhotos([]);
    setActiveTab('queue');
  };

  const getOrderAllImages = (ord: NewOrderBookingRecord): string[] => {
    const raw: Array<string | undefined> = [
      ord.design_photo,
      ...(ord.design_photos || []),
      ord.karagir_assignment?.design_photo,
      ord.header?.design_photo,
      ...(ord.items || []).map((i) => i.image_url),
    ];
    const seen = new Set<string>();
    const out: string[] = [];
    raw.forEach((src) => {
      const clean = (src || '').trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        out.push(clean);
      }
    });
    return out;
  };

  const handleUploadImagesToOrder = async (
    orderId: string,
    fileList: FileList | null
  ) => {
    if (!fileList || fileList.length === 0) return;
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;
    const existing = getOrderAllImages(target);
    const added: string[] = [];
    for (let i = 0; i < fileList.length; i += 1) {
      try {
        const compressed = await compressImageFileToDataUrl(fileList[i], 900, 0.82);
        added.push(compressed);
      } catch {}
    }
    if (added.length === 0) return;
    const nextPhotos = Array.from(new Set([...existing, ...added]));
    const updated: NewOrderBookingRecord = {
      ...target,
      design_photo: nextPhotos[0],
      design_photos: nextPhotos,
      header: { ...target.header, design_photo: nextPhotos[0] },
      items: target.items.map((it, idx) =>
        idx === 0 ? { ...it, image_url: nextPhotos[0] } : it
      ),
      karagir_assignment: target.karagir_assignment
        ? { ...target.karagir_assignment, design_photo: nextPhotos[0] }
        : undefined,
    };
    onSaveOrder(updated);
    setFeedback({
      type: 'success',
      text: `Attached ${added.length} design photo(s) to Order ${target.order_no}${
        target.assigned_karagir ? ` — now visible to assigned Karagir (${target.assigned_karagir})` : ''
      }.`,
    });
  };

  const handleRemoveImageFromOrder = (orderId: string, photoToRemove: string) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;
    const nextPhotos = getOrderAllImages(target).filter((p) => p !== photoToRemove);
    const primary = nextPhotos[0];
    const updated: NewOrderBookingRecord = {
      ...target,
      design_photo: primary,
      design_photos: nextPhotos,
      header: { ...target.header, design_photo: primary },
      items: target.items.map((it) =>
        it.image_url === photoToRemove ? { ...it, image_url: primary } : it
      ),
      karagir_assignment: target.karagir_assignment
        ? { ...target.karagir_assignment, design_photo: primary }
        : undefined,
    };
    onSaveOrder(updated);
  };

  const handleAssignSubmit = (orderId: string, assignment: KaragirAssignment) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;
    const existingImages = getOrderAllImages(target);
    const mergedPhotos = assignment.design_photo
      ? Array.from(new Set([assignment.design_photo, ...existingImages]))
      : existingImages;
    const syncedAssignment: KaragirAssignment = {
      ...assignment,
      design_photo: assignment.design_photo || mergedPhotos[0],
    };
    const updated: NewOrderBookingRecord = {
      ...target,
      assigned_karagir: syncedAssignment.karagir_name,
      karagir_issue_date: syncedAssignment.assigned_date,
      karagir_delivery_date: syncedAssignment.promised_date,
      karagir_assignment: syncedAssignment,
      design_photo: mergedPhotos[0] || target.design_photo,
      design_photos: mergedPhotos.length > 0 ? mergedPhotos : target.design_photos,
      status: 'Assigned to Karagir',
    };
    onSaveOrder(updated);
    setAssignModalOrder(null);
    setFeedback({
      type: 'success',
      text: `Order ${updated.order_no} assigned to ${assignment.karagir_name} (${formatWeight(
        assignment.issued_gross_wt
      )} metal issued).`,
    });
  };

  const handleReceiveSubmit = (
    orderId: string,
    receivedData: {
      received_gross_wt: number;
      received_net_wt: number;
      return_scrap_wt: number;
      actual_wastage_wt: number;
      making_charges_paid: number;
      received_date: string;
      hallmark_verified: boolean;
      add_to_stock?: boolean;
    }
  ) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;
    const netReceived = roundTo(receivedData.received_net_wt, 3);
    const grossReceived = roundTo(receivedData.received_gross_wt, 3);
    const updatedItems = target.items.map((it, idx) =>
      idx === 0
        ? {
            ...it,
            gross_wt: grossReceived,
            net_wt: netReceived,
            mkg_amt: receivedData.making_charges_paid || it.mkg_amt,
            item_amt: roundTo(
              netReceived *
                resolveMetalRate(
                  base22kRate,
                  gold24kRate,
                  silverRate,
                  it.purity || 91.6,
                  `${target.header.n5 || ''} ${it.item_name}`
                ) +
                (receivedData.making_charges_paid || it.mkg_amt) +
                (it.stone_amt || 0) +
                (it.hallm_charges || 45),
              2
            ),
          }
        : it
    );

    const updated: NewOrderBookingRecord = {
      ...target,
      items: updatedItems,
      karagir_assignment: target.karagir_assignment
        ? {
            ...target.karagir_assignment,
            status: 'Received',
            received_gross_wt: grossReceived,
            received_net_wt: netReceived,
            received_date: receivedData.received_date,
            return_scrap_wt: receivedData.return_scrap_wt,
          }
        : undefined,
      status: 'Ready',
    };

    onSaveOrder(updated);
    onReceiveFinishedOrder?.(updated, receivedData.add_to_stock !== false);
    setReceiveModalOrder(null);
    setActiveTab('ready');
    setFeedback({
      type: 'success',
      text: `Order ${updated.order_no} received (${formatWeight(netReceived)} net)${
        receivedData.add_to_stock !== false ? ' & stocked in Vault' : ''
      } — ready for POS billing!`,
    });
  };

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter(
      (o) =>
        !q ||
        o.order_no.toLowerCase().includes(q) ||
        o.header.customer_n.toLowerCase().includes(q) ||
        o.header.ph_no.toLowerCase().includes(q) ||
        o.items.some((it) => it.item_name.toLowerCase().includes(q)) ||
        (o.assigned_karagir || '').toLowerCase().includes(q)
    );
  }, [orders, searchQuery]);

  const queueOrders = filteredOrders.filter(
    (o) => o.status !== 'Ready' && o.status !== 'Delivered' && o.status !== 'Cancelled'
  );
  const readyOrders = filteredOrders.filter((o) => o.status === 'Ready');
  const historyOrders = filteredOrders.filter(
    (o) => o.status === 'Delivered' || o.status === 'Cancelled'
  );

  // Theme tokens
  const subSurface = isDark ? 'bg-[#121a2d] border-white/10' : 'bg-slate-50 border-slate-200';
  const inputCls = isDark
    ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 focus:border-rose-500'
    : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-rose-600';
  const labelCls = `text-[11px] font-semibold uppercase tracking-wide ${
    isDark ? 'text-slate-300' : 'text-slate-600'
  }`;

  const renderOrderTable = (rows: NewOrderBookingRecord[], mode: 'queue' | 'ready' | 'history') => (
    <div className={`rounded-xl border overflow-hidden ${subSurface}`}>
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead
            className={`text-[10px] uppercase border-b ${
              isDark ? 'bg-[#0b1222] border-white/10 text-slate-400' : 'bg-slate-100 border-slate-200'
            }`}
          >
            <tr>
              <th className="px-3 py-2.5">Order #</th>
              <th className="px-3 py-2.5">Customer</th>
              <th className="px-3 py-2.5">Ornament &amp; Purity</th>
              <th className="px-3 py-2.5 text-right">Net Wt</th>
              <th className="px-3 py-2.5 text-center">Design Image</th>
              <th className="px-3 py-2.5">Assigned To</th>
              <th className="px-3 py-2.5 text-right">Est. Total</th>
              <th className="px-3 py-2.5 text-right">Advance</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-3 py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/15">
            {rows.map((ord) => {
              const primaryItem = ord.items[0];
              const totalWt = ord.items.reduce((s, i) => s + (i.net_wt || 0), 0);
              const totalAmt =
                ord.payment.total_amount ||
                ord.items.reduce((s, i) => s + (i.item_amt || 0), 0);
              const advPaid =
                (ord.payment.advance_amt || 0) + (ord.payment.purchase_amt || 0);
              const isVendorAssigned = vendors.some(
                (v) => v.vendor_name === ord.assigned_karagir
              );
              const orderImages = getOrderAllImages(ord);
              return (
                <tr key={ord.id}>
                  <td className="px-3 py-2 font-bold">
                    <button
                      type="button"
                      onClick={() => setDetailsModalOrderId(ord.id)}
                      className="text-left hover:text-[#d9467e] hover:underline cursor-pointer"
                      title="Open Order Details & Reference Images"
                    >
                      {ord.order_no}
                    </button>
                    <div className="text-[10px] opacity-65">Due {ord.header.delivery_date}</div>
                  </td>
                  <td className="px-3 py-2">
                    <div className="font-semibold">{ord.header.customer_n}</div>
                    <div className="text-[10px] opacity-65">{ord.header.ph_no}</div>
                  </td>
                  <td className="px-3 py-2">
                    <div className="font-medium">{primaryItem?.item_name || 'Custom Ornament'}</div>
                    <div className="text-[10px] opacity-65">
                      {ord.header.n5 || 'Gold'} ({primaryItem?.purity || 91.6}%)
                    </div>
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums">
                    {formatWeight(totalWt)}
                  </td>
                  <td className="px-3 py-2 text-center">
                    <div className="inline-flex items-center justify-center gap-1.5">
                      {orderImages.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setDetailsModalOrderId(ord.id)}
                          className="relative group inline-flex items-center gap-1 p-0.5 rounded-lg border border-amber-500/40 bg-amber-500/10 cursor-pointer"
                          title="View / manage Order Details design images"
                        >
                          <img
                            src={orderImages[0]}
                            alt={`Order ${ord.order_no} design`}
                            className="w-8 h-8 rounded object-cover"
                          />
                          {orderImages.length > 1 && (
                            <span className="px-1 text-[9.5px] font-bold text-amber-500">
                              +{orderImages.length - 1}
                            </span>
                          )}
                        </button>
                      ) : (
                        <label
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-dashed border-amber-500/40 text-amber-500 hover:bg-amber-500/10 text-[10px] font-semibold cursor-pointer"
                          title="Upload design image for this order"
                        >
                          <Upload className="w-3 h-3" />
                          <span>Upload</span>
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                              handleUploadImagesToOrder(ord.id, e.target.files);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    {ord.assigned_karagir ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-400">
                        {isVendorAssigned ? (
                          <Building2 className="w-3 h-3" />
                        ) : (
                          <Hammer className="w-3 h-3" />
                        )}
                        {ord.assigned_karagir}
                      </span>
                    ) : (
                      <span className="opacity-50 text-[11px]">Unassigned</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums">
                    {formatCurrency(totalAmt)}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold text-emerald-500 tabular-nums">
                    {formatCurrency(advPaid)}
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        ord.status === 'Ready'
                          ? 'bg-emerald-500/15 text-emerald-500'
                          : ord.status === 'Delivered'
                            ? 'bg-sky-500/15 text-sky-400'
                            : ord.assigned_karagir
                              ? 'bg-amber-500/15 text-amber-500'
                              : 'bg-slate-500/15 text-slate-400'
                      }`}
                    >
                      {ord.status}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right space-x-1.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setDetailsModalOrderId(ord.id)}
                      className={`px-2 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                        isDark ? 'border-white/15 hover:bg-white/10 text-slate-200' : 'border-slate-300 hover:bg-slate-100 text-slate-700'
                      }`}
                      title="Order Details & Upload Design Image for Karagir"
                    >
                      <Eye className="w-3 h-3" /> Details
                    </button>
                    {mode === 'queue' && (
                      <>
                        {!ord.assigned_karagir && (
                          <button
                            type="button"
                            onClick={() => setAssignModalOrder(ord)}
                            className="px-2.5 py-1 rounded-lg bg-[#871246] hover:bg-[#6e0e39] text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Assign Vendor/Karagir
                          </button>
                        )}
                        {ord.assigned_karagir && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                const kMatch = karagirs.find(
                                  (k) =>
                                    k.id === ord.karagir_assignment?.karagir_id ||
                                    k.karagir_name === ord.assigned_karagir
                                );
                                const vMatch = vendors.find((v) => v.vendor_name === ord.assigned_karagir);
                                const phone =
                                  ord.karagir_assignment?.karagir_phone || kMatch?.phone || vMatch?.phone || '';
                                const role: 'vendor' | 'karagir' = vMatch && !kMatch ? 'vendor' : 'karagir';
                                const link =
                                  ord.karagir_assignment?.portal_link ||
                                  buildPartnerPortalLink({ role, phone, refNo: ord.order_no });
                                navigator.clipboard?.writeText(link);
                                if (ord.karagir_assignment) {
                                  window.open(
                                    buildKaragirOrderWhatsAppUrl(phone, ord, ord.karagir_assignment, link, companyName),
                                    '_blank'
                                  );
                                }
                                setFeedback({
                                  type: 'success',
                                  text: `Portal link copied & WhatsApp opened for ${ord.assigned_karagir} (${phone || 'partner'})`,
                                });
                              }}
                              className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              title="Send Karagir Portal Link via WhatsApp & copy URL"
                            >
                              <Send className="w-3 h-3" /> Link
                            </button>
                            <button
                              type="button"
                              onClick={() => setReceiveModalOrder(ord)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <PackageCheck className="w-3 h-3" /> Receive Finished
                            </button>
                          </>
                        )}
                      </>
                    )}
                    {mode === 'ready' && (
                      <button
                        type="button"
                        onClick={() => onConvertOrderToSale?.(ord)}
                        className="px-3 py-1 rounded-lg bg-[#871246] hover:bg-[#6e0e39] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ShoppingBag className="w-3 h-3" /> Sell in POS (F4)
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={10} className="px-4 py-8 text-center opacity-60">
                  No orders in this stage.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="space-y-3.5 text-xs">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-500/20">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'book', label: '+ Book New Order' },
            { id: 'queue', label: `Production Queue (${queueOrders.length})` },
            { id: 'ready', label: `Ready to Sell (${readyOrders.length})` },
            { id: 'history', label: `Delivered (${historyOrders.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as typeof activeTab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                activeTab === t.id
                  ? 'bg-[#871246] text-white shadow'
                  : isDark
                    ? 'bg-white/5 text-slate-300 hover:bg-white/10'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <span className="text-[11px] font-semibold opacity-75">
          22K Ref Rate: ₹{base22kRate.toLocaleString('en-IN')}/g •{' '}
          {isInterState ? 'IGST 3%' : 'CGST 1.5% + SGST 1.5%'}
        </span>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`px-3.5 py-2 rounded-lg text-xs font-medium flex items-center justify-between border ${
            feedback.type === 'success'
              ? isDark
                ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-300'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : isDark
                ? 'bg-rose-950/60 border-rose-700/60 text-rose-300'
                : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            {feedback.text}
          </span>
          <button type="button" onClick={() => setFeedback(null)}>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* TAB 1: MINIMAL BOOKING FORM */}
      {activeTab === 'book' && (
        <form onSubmit={handleBookOrder} className="space-y-3.5">
          {/* Customer Selection & Required Header */}
          <div className={`p-3.5 rounded-xl border grid grid-cols-1 sm:grid-cols-12 gap-3 ${subSurface}`}>
            <div className="sm:col-span-4">
              <div className="flex items-center justify-between mb-1">
                <label className={labelCls}>* Search Customer (Name / Mobile)</label>
                <button
                  type="button"
                  onClick={() => setShowQuickCustomer(true)}
                  className="text-[11px] font-bold text-rose-500 hover:underline flex items-center gap-0.5 cursor-pointer"
                >
                  <UserPlus className="w-3 h-3" /> Quick Customer
                </button>
              </div>
              <SmartAutocompleteInput
                value={customerSearchText}
                onChange={setCustomerSearchText}
                options={customerSearchOptions}
                onSelect={(opt) => {
                  const found = opt.data;
                  setSelectedCustomerId(found.id);
                  setCustomerName(found.customer_name);
                  setCustomerPhone(found.phone);
                  if (found.state) setSupplyState(found.state);
                  setCustomerSearchText(`${found.customer_name} (${found.phone})`);
                }}
                placeholder="Type customer name, mobile or code & Enter..."
                showSearchIcon={true}
                clearButton={true}
                onClear={() => {
                  setSelectedCustomerId('');
                  setCustomerName('');
                  setCustomerPhone('');
                }}
                className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${inputCls}`}
              />
            </div>

            <div className="sm:col-span-3">
              <label className={`block mb-1 ${labelCls}`}>* Customer Name</label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Customer Full Name"
                className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${inputCls}`}
              />
            </div>

            <div className="sm:col-span-2">
              <label className={`block mb-1 ${labelCls}`}>* Mobile</label>
              <input
                type="text"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="98XXXXXXXX"
                className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${inputCls}`}
              />
            </div>

            <div className="sm:col-span-3">
              <label className={`block mb-1 ${labelCls}`}>* Delivery Date &amp; State</label>
              <div className="flex gap-1.5">
                <input
                  type="date"
                  required
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                  className={`w-1/2 rounded-lg border px-2 py-1.5 text-xs outline-none ${inputCls}`}
                />
                <select
                  value={supplyState}
                  onChange={(e) => setSupplyState(e.target.value)}
                  className={`w-1/2 rounded-lg border px-1.5 py-1.5 text-xs outline-none ${inputCls}`}
                >
                  {INDIAN_STATES.map((s) => (
                    <option key={s} value={s}>
                      {s.split(' ')[0]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Ornament & Advance Section */}
          <div className={`p-3.5 rounded-xl border grid grid-cols-1 sm:grid-cols-12 gap-3 ${subSurface}`}>
            <div className="sm:col-span-3">
              <label className={`block mb-1 ${labelCls}`}>* Ornament Design / Description</label>
              <SmartAutocompleteInput
                value={itemDescription}
                onChange={setItemDescription}
                options={itemSearchOptions}
                onSelect={(opt) => {
                  const p = opt.data;
                  setItemDescription(p.name);
                  const matchedPreset =
                    p.category === 'Silver'
                      ? '999 Silver'
                      : p.purity >= 99
                      ? '24K Pure Gold'
                      : p.purity <= 76
                      ? '18K Gold (750)'
                      : '22K Gold (916)';
                  setPresetLabel(matchedPreset);
                  const uWt = (p.grossWt || 0) * Math.max(1, orderQty);
                  const uMkg = Math.round(((p.netWt || p.grossWt) * Math.max(1, orderQty)) * (p.makingPerGm || 450));
                  setEstWeightG(uWt ? String(roundTo(uWt, 3)) : '');
                  setMakingCharges(uMkg ? String(uMkg) : '');
                }}
                placeholder="Search ornament or type & press Enter..."
                required={true}
                className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${inputCls}`}
              />
            </div>

            <div className="sm:col-span-2">
              <label className={`block mb-1 ${labelCls}`}>Metal &amp; Purity</label>
              <select
                value={presetLabel}
                onChange={(e) => setPresetLabel(e.target.value)}
                className={`w-full rounded-lg border px-2 py-1.5 text-xs outline-none ${inputCls}`}
              >
                {METAL_PRESETS.map((p) => (
                  <option key={p.label} value={p.label}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-1">
              <label className={`block mb-1 ${labelCls}`}>Qty</label>
              <input
                type="number"
                min={1}
                value={orderQty}
                onChange={(e) => {
                  const prevQty = Math.max(1, orderQty || 1);
                  const nextQty = Math.max(1, parseInt(e.target.value, 10) || 1);
                  const ratio = nextQty / prevQty;
                  setOrderQty(nextQty);
                  const wtVal = parseFloat(estWeightG) || 0;
                  const mkgVal = parseFloat(makingCharges) || 0;
                  const stnVal = parseFloat(stoneCharges) || 0;
                  if (wtVal > 0) setEstWeightG(String(roundTo(wtVal * ratio, 3)));
                  if (mkgVal > 0) setMakingCharges(String(roundTo(mkgVal * ratio, 2)));
                  if (stnVal > 0) setStoneCharges(String(roundTo(stnVal * ratio, 2)));
                }}
                className={`w-full rounded-lg border px-2 py-1.5 text-xs text-center font-bold outline-none ${inputCls}`}
              />
            </div>

            <div className="sm:col-span-2">
              <label className={`block mb-1 ${labelCls}`}>* Est. Weight (g)</label>
              <input
                type="number"
                step="0.001"
                required
                value={estWeightG}
                onChange={(e) => setEstWeightG(e.target.value)}
                placeholder="0.000"
                className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-semibold outline-none ${inputCls}`}
              />
            </div>

            <div className="sm:col-span-2">
              <label className={`block mb-1 ${labelCls}`}>Making (₹)</label>
              <input
                type="number"
                value={makingCharges}
                onChange={(e) => setMakingCharges(e.target.value)}
                placeholder="0"
                className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${inputCls}`}
              />
            </div>

            <div className="sm:col-span-2 flex items-end">
              <button
                type="button"
                onClick={() => setShowOptional((s) => !s)}
                className={`w-full py-1.5 px-2 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                  isDark
                    ? 'border-white/15 text-amber-300 hover:bg-white/10'
                    : 'border-slate-300 text-rose-700 hover:bg-white'
                }`}
              >
                {showOptional ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                URD / Notes
              </button>
            </div>

            <div className="sm:col-span-3">
              <label className={`block mb-1 ${labelCls}`}>Cash Advance (₹)</label>
              <input
                type="number"
                value={advanceCash}
                onChange={(e) => setAdvanceCash(e.target.value)}
                placeholder="0"
                className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-semibold outline-none ${inputCls}`}
              />
            </div>

            <div className="sm:col-span-3">
              <label className={`block mb-1 ${labelCls}`}>Bank / UPI Advance (₹)</label>
              <input
                type="number"
                value={advanceBank}
                onChange={(e) => setAdvanceBank(e.target.value)}
                placeholder="0"
                className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-semibold outline-none ${inputCls}`}
              />
            </div>

            <div className="sm:col-span-6 flex items-end justify-between gap-3">
              <label className="flex items-center gap-1.5 text-xs font-medium cursor-pointer pb-1.5">
                <input
                  type="checkbox"
                  checked={isTaxExempt}
                  onChange={(e) => setIsTaxExempt(e.target.checked)}
                  className="rounded accent-rose-600"
                />
                Estimate Only (Skip GST)
              </label>
              <div className="text-right text-xs">
                <span className="opacity-70">Rate: </span>
                <strong>₹{activeRatePerGm.toLocaleString('en-IN')}/g</strong>
              </div>
            </div>

            {showOptional && (
              <div className="sm:col-span-12 pt-3 border-t border-slate-500/20 grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className={`block mb-1 ${labelCls}`}>Old Gold Weight (g)</label>
                  <input
                    type="number"
                    step="0.001"
                    value={oldGoldWt}
                    onChange={(e) => setOldGoldWt(e.target.value)}
                    placeholder="0.000"
                    className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${inputCls}`}
                  />
                </div>
                <div>
                  <label className={`block mb-1 ${labelCls}`}>Old Gold Value (₹)</label>
                  <input
                    type="number"
                    value={oldGoldVal}
                    onChange={(e) => setOldGoldVal(e.target.value)}
                    placeholder="0"
                    className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${inputCls}`}
                  />
                </div>
                <div>
                  <label className={`block mb-1 ${labelCls}`}>Stone Charges (₹)</label>
                  <input
                    type="number"
                    value={stoneCharges}
                    onChange={(e) => setStoneCharges(e.target.value)}
                    placeholder="0"
                    className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${inputCls}`}
                  />
                </div>
                <div>
                  <label className={`block mb-1 ${labelCls}`}>Design Size / Notes</label>
                  <input
                    type="text"
                    value={designNotes}
                    onChange={(e) => setDesignNotes(e.target.value)}
                    placeholder="e.g. 18 inch antique finish"
                    className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${inputCls}`}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Reference / Design Images Upload for Karigar */}
          <div className={`p-3 rounded-xl border space-y-2 ${subSurface}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-amber-500" />
                <div>
                  <span className="font-bold text-xs block">
                    Order Design / Reference Images (Optional for Karagir)
                  </span>
                  <span className="text-[10.5px] opacity-70">
                    Attached securely to this order and shared exclusively with the assigned karagir
                  </span>
                </div>
              </div>
              <label className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Design Image(s)</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={async (e) => {
                    const files = e.target.files;
                    if (!files || files.length === 0) return;
                    const next: string[] = [];
                    for (let i = 0; i < files.length; i += 1) {
                      try {
                        next.push(await compressImageFileToDataUrl(files[i], 900, 0.82));
                      } catch {}
                    }
                    if (next.length > 0) {
                      setOrderDesignPhotos((prev) => Array.from(new Set([...prev, ...next])));
                    }
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            {orderDesignPhotos.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {orderDesignPhotos.map((src, idx) => (
                  <div
                    key={idx}
                    className="relative group w-16 h-16 rounded-lg overflow-hidden border border-amber-500/40"
                  >
                    <button
                      type="button"
                      onClick={() => setEnlargedImageUrl(src)}
                      className="w-full h-full cursor-pointer"
                      title="Click to enlarge"
                    >
                      <img src={src} alt={`Order ref ${idx + 1}`} className="w-full h-full object-cover" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setOrderDesignPhotos((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="absolute top-0.5 right-0.5 p-0.5 rounded bg-rose-600 text-white opacity-90 hover:opacity-100 cursor-pointer"
                      title="Remove image"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Summary Strip */}
          <div className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-4 ${subSurface}`}>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-1 text-xs">
              <div>
                <span className="opacity-70 block text-[10px] uppercase">Taxable Value</span>
                <strong>{formatCurrency(estimateSummary.taxable)}</strong>
              </div>
              <div>
                <span className="opacity-70 block text-[10px] uppercase">
                  {isTaxExempt
                    ? 'GST'
                    : isInterState
                      ? 'IGST (3%)'
                      : 'CGST 1.5% + SGST 1.5%'}
                </span>
                <strong className="text-emerald-500">
                  {isTaxExempt ? '₹0' : formatCurrency(estimateSummary.taxes.gstAmt)}
                </strong>
              </div>
              <div>
                <span className="opacity-70 block text-[10px] uppercase">Advance Paid</span>
                <strong className="text-sky-500">{formatCurrency(estimateSummary.totalAdvance)}</strong>
              </div>
              <div>
                <span className="opacity-70 block text-[10px] uppercase">Est. Grand Total</span>
                <strong className="text-[#d9467e] text-sm">
                  {formatCurrency(estimateSummary.grandTotal)}
                </strong>
              </div>
            </div>

            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-[#871246] hover:bg-[#6e0e39] text-white text-xs font-bold shadow flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Save Order Booking
            </button>
          </div>
        </form>
      )}

      {/* TAB 2 / 3 / 4: QUEUE, READY, DELIVERED */}
      {activeTab !== 'book' && (
        <div className="space-y-3">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 opacity-50 absolute left-3 top-2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Order #, Customer, Phone, Karagir or Vendor..."
              className={`w-full rounded-lg border pl-9 pr-3 py-1.5 text-xs outline-none ${inputCls}`}
            />
          </div>
          {activeTab === 'queue' && renderOrderTable(queueOrders, 'queue')}
          {activeTab === 'ready' && renderOrderTable(readyOrders, 'ready')}
          {activeTab === 'history' && renderOrderTable(historyOrders, 'history')}
        </div>
      )}

      {/* Assign to Karagir OR Vendor Modal */}
      {assignModalOrder && (
        <AssignKaragirModal
          isOpen={!!assignModalOrder}
          order={assignModalOrder}
          karagirs={karagirs}
          vendors={vendors}
          companyName={companyName}
          onSaveKaragir={onSaveKaragir}
          onAssign={handleAssignSubmit}
          onClose={() => setAssignModalOrder(null)}
        />
      )}

      {/* Receive Finished Ornament Modal */}
      {receiveModalOrder && (
        <ReceiveKaragirModal
          isOpen={!!receiveModalOrder}
          order={receiveModalOrder}
          onReceive={handleReceiveSubmit}
          onClose={() => setReceiveModalOrder(null)}
        />
      )}

      {/* Shared Quick Add Customer Modal (Same validated popup as Sales POS) */}
      <QuickAddCustomerModal
        isOpen={showQuickCustomer}
        onClose={() => setShowQuickCustomer(false)}
        existingCustomers={customers}
        defaultState={supplyState}
        tenantId={effectiveTenantId}
        branchId={effectiveBranchId}
        onSaveCustomer={handleQuickCustomerSaved}
      />

      {/* Order Details & Design Image Upload Modal */}
      {(() => {
        const detailsOrder = detailsModalOrderId
          ? orders.find((o) => o.id === detailsModalOrderId) || null
          : null;
        if (!detailsOrder || typeof document === 'undefined') return null;
        const orderImages = getOrderAllImages(detailsOrder);
        const primary = detailsOrder.items[0];
        return createPortal(
          <div
            style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
            className="fixed inset-0 z-[120] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setDetailsModalOrderId(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden text-xs ${
                isDark ? 'bg-[#0b1324] border-white/20 text-slate-100' : 'bg-white border-slate-300 text-slate-900'
              }`}
            >
              <div className="px-4 py-3 bg-[#871246] text-white flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-amber-300" />
                    <span>Order Details — {detailsOrder.order_no}</span>
                  </h3>
                  <p className="text-[11px] opacity-85">
                    Order ID: <span className="font-mono">{detailsOrder.id}</span> • Status: {detailsOrder.status}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailsModalOrderId(null)}
                  className="p-1 rounded hover:bg-white/15 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 space-y-4">
                {/* Summary details */}
                <div className={`p-3 rounded-xl border grid grid-cols-2 sm:grid-cols-4 gap-3 ${subSurface}`}>
                  <div>
                    <span className="text-[10px] uppercase opacity-65 block">Customer</span>
                    <strong>{detailsOrder.header.customer_n}</strong>
                    <span className="block text-[10.5px] opacity-70">{detailsOrder.header.ph_no}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase opacity-65 block">Ornament</span>
                    <strong>{primary?.item_name || 'Custom Ornament'}</strong>
                    <span className="block text-[10.5px] opacity-70">
                      {detailsOrder.header.n5 || 'Gold'} ({primary?.purity || 91.6}%)
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase opacity-65 block">Est. Weight / Due</span>
                    <strong>{formatWeight(primary?.net_wt || 0)}</strong>
                    <span className="block text-[10.5px] opacity-70">Due {detailsOrder.header.delivery_date}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase opacity-65 block">Assigned Karagir</span>
                    <strong>{detailsOrder.assigned_karagir || 'Not Yet Assigned'}</strong>
                    {detailsOrder.header.remark && (
                      <span className="block text-[10.5px] opacity-70 truncate">{detailsOrder.header.remark}</span>
                    )}
                  </div>
                </div>

                {/* Design Images Association & Upload */}
                <div className={`p-3.5 rounded-xl border space-y-3 ${subSurface}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-xs flex items-center gap-1.5">
                        <ImageIcon className="w-4 h-4 text-amber-500" />
                        <span>Reference / Design Images ({orderImages.length})</span>
                      </h4>
                      <p className="text-[10.5px] opacity-70">
                        {detailsOrder.assigned_karagir
                          ? `Securely shared with assigned karagir: ${detailsOrder.assigned_karagir}`
                          : 'Saved against this Order ID and automatically shared when a karagir is assigned.'}
                      </p>
                    </div>
                    <label className="px-3 py-1.5 rounded-lg bg-[#871246] hover:bg-[#6e0e39] text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Design Image(s)</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          handleUploadImagesToOrder(detailsOrder.id, e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>

                  {orderImages.length === 0 ? (
                    <div className="py-6 rounded-xl border border-dashed border-slate-500/30 text-center opacity-70">
                      No reference images uploaded for this order yet. Click &quot;Upload Design Image(s)&quot; above.
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                      {orderImages.map((src, idx) => (
                        <div
                          key={idx}
                          className={`relative group rounded-xl overflow-hidden border ${
                            isDark ? 'border-white/15 bg-black/30' : 'border-slate-300 bg-slate-50'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setEnlargedImageUrl(src)}
                            className="w-full h-28 block relative cursor-pointer"
                            title="Click to enlarge"
                          >
                            <img
                              src={src}
                              alt={`Design ${idx + 1} for ${detailsOrder.order_no}`}
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                              <ZoomIn className="w-5 h-5 text-white" />
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveImageFromOrder(detailsOrder.id, src)}
                            className="absolute top-1.5 right-1.5 p-1 rounded-lg bg-rose-600 text-white opacity-90 hover:opacity-100 cursor-pointer"
                            title="Remove design photo"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div
                className={`px-4 py-2.5 border-t flex items-center justify-between ${
                  isDark ? 'border-white/10 bg-[#121a2d]' : 'border-slate-200 bg-slate-50'
                }`}
              >
                {!detailsOrder.assigned_karagir ? (
                  <button
                    type="button"
                    onClick={() => {
                      setDetailsModalOrderId(null);
                      setAssignModalOrder(detailsOrder);
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Hammer className="w-3.5 h-3.5" /> Assign Karagir Now
                  </button>
                ) : (
                  <span className="text-[11px] opacity-70">
                    Assigned to <strong>{detailsOrder.assigned_karagir}</strong>
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setDetailsModalOrderId(null)}
                  className="px-4 py-1.5 rounded-lg bg-[#871246] hover:bg-[#6e0e39] text-white text-xs font-bold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>,
          document.body
        );
      })()}

      {/* Full-Size Design Image Lightbox Modal */}
      {enlargedImageUrl &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
            className="fixed inset-0 z-[140] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setEnlargedImageUrl(null)}
          >
            <div onClick={(e) => e.stopPropagation()} className="relative max-w-3xl max-h-[85vh]">
              <button
                type="button"
                onClick={() => setEnlargedImageUrl(null)}
                className="absolute -top-3 -right-3 px-2.5 py-1 rounded-full bg-[#871246] text-white text-xs font-bold shadow cursor-pointer"
              >
                ✕ Close
              </button>
              <img
                src={enlargedImageUrl}
                alt="Full-size order reference"
                className="max-h-[80vh] max-w-full rounded-xl object-contain border border-white/20 shadow-2xl"
              />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
