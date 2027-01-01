import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  NavSection,
  MasterSubView,
  TransactionSubView,
  AccountSubView,
  StockSubView,
  AccountMaster,
  Vendor,
  Karagir,
  NewOrderBookingRecord,
  RefineryRecord,
  PurchaseRecord,
  DayBookEntry,
  DayBookSummary,
  SundryDebtorRow,
  StockItem,
  StockRefillItem,
  DebitLedgerEntry,
  CreditLedgerEntry,
  BackupStatusInfo,
  BackupMediaOption,
  UserRole,
  BranchId,
  BranchInfo,
  AuthUser,
  TenantConfig,
  PartnerChatMessage,
  PartnerChatRole,
  DocumentSequenceConfig,
  RbacModuleKey,
  RolePermissionAction,
} from './types/erp';
import {
  hasModulePermission,
  hasNavSectionAccess,
  isSuperAdminUser,
  loadTenantRoleDefinitions,
  mapActionToModuleAndPerm,
} from './utils/rbacEngine';
import {
  buildCleanChartOfAccounts,
  buildDefaultBranchSequences,
  buildTenantCatalogues,
  DEFAULT_TENANT_ID,
  detectRequestedUnmatchedTenantIdentifier,
  ensureTenantSeeded,
  extractTenantSlugFromPath,
  findTenantByIdentifier,
  getRegisteredTenants,
  isSharedPortalHost,
  ProvisionedStaffSeed,
  purgeLegacySampleTenantsOnce,
  reconcileRegisteredTenantsWithCloud,
  resolveActiveTenantFromBrowser,
  saveRegisteredTenant,
  setActiveTenantPreference,
} from './utils/tenantEngine';
import { loadTenantSequences, updateSequenceConfig } from './utils/sequenceEngine';
import {
  buildInitialDemoPartnerChats,
  buildPartnerChatChannels,
  countUnreadChatsForChannel,
} from './utils/partnerChatEngine';
import { TenantOnboardingModal } from './components/common/TenantOnboardingModal';
import {
  INITIAL_BRANCHES,
  computeBranchDayBookSummary,
  filterRecordsByBranch,
  getBranchDisplayName,
  resolveWriteBranchId,
} from './utils/branchEngine';
import {
  INITIAL_ACCOUNTS,
  INITIAL_VENDORS,
  INITIAL_KARAGIRS,
  INITIAL_ORDERS,
  INITIAL_REFINERY,
  INITIAL_PURCHASES,
  INITIAL_DAYBOOK,
  INITIAL_DAYBOOK_SUMMARY,
  INITIAL_DEBTORS,
  INITIAL_SAMPLE_CUSTOMERS,
  INITIAL_SALES_INVOICES,
  INITIAL_STOCK,
  INITIAL_STOCK_REFILL_ITEMS,
  INITIAL_LEDGER_DEBIT,
  INITIAL_LEDGER_CREDIT,
  INITIAL_BACKUP_STATUS,
} from './utils/mockData';
import { cloudService, checkSupabaseConnection } from './lib/supabase';

import { LoginView } from './components/auth/LoginView';
import { PartnerPortalView, KaragirPortalSubmitPayload } from './components/portal/PartnerPortalView';
import { db, localDb, DatabaseExportPayload } from './db/database';
import { TABLE_NAMES } from './db/schema';
import { normalizeMobile10, parsePortalQueryParams } from './utils/partnerLinks';
import { Navbar, ROLE_NAV_PERMISSIONS } from './components/layout/Navbar';
import { FocusedInputPopup } from './components/common/FocusedInputPopup';
import { DashboardView } from './components/dashboard/DashboardView';
import { AccountMasterView } from './components/masters/AccountMasterView';
import { VendorMasterView } from './components/masters/VendorMasterView';
import { KaragirMasterView } from './components/masters/KaragirMasterView';
import { CustomerMasterView } from './components/masters/CustomerMasterView';
import {
  CustomerRecord,
  VendorOrderRecord,
  VendorLowStockNotification,
  SalesInvoiceRecord,
  GstTransactionEntry,
  ReturnRecord,
} from './types/erp';
import {
  evaluateVendorLowStockNotifications,
  reconcileRefillItemsWithPartners,
  syncRefillItemsWithVaultStock,
} from './utils/vendorStockMonitor';
import {
  debtorsToCustomers,
  upsertCustomerToDebtors,
  upsertAccountBalance,
  applyVendorBalanceDelta,
  seedInitialGstLedger,
  summarizeGstLedger,
  buildPurchaseAccountingEffects,
  buildSaleAccountingEffects,
  buildOrderAdvanceEffects,
  buildRefineryAccountingEffects,
  buildSalesReturnEffects,
  buildPurchaseReturnEffects,
  buildCustomerReceiptEffects,
  buildVendorPaymentEffects,
  buildSchemeInstallmentEffects,
  inferMetalCategory,
} from './utils/accountingEngine';
import { resolveMetalRate, roundTo } from './utils/calculations';
import { ItemCreationView } from './components/masters/ItemCreationView';
import { BarcodeView } from './components/masters/BarcodeView';
import { NewOrderBookingView } from './components/transactions/NewOrderBookingView';
import { PurchaseInvoiceView } from './components/transactions/PurchaseInvoiceView';
import { RefineryInView } from './components/transactions/RefineryInView';
import { SalesInvoiceView } from './components/transactions/SalesInvoiceView';
import { DayBookView } from './components/accounts/DayBookView';
import { BookDisplayView } from './components/accounts/BookDisplayView';
import { AccountDisplayView } from './components/accounts/AccountDisplayView';
import { StockReportView } from './components/stock/StockReportView';
import { StockRefillAlertModal } from './components/stock/StockRefillAlertModal';
import { StockRefillManagerView } from './components/stock/StockRefillManagerView';
import { CatalogueManagerView } from './components/catalogue/CatalogueManagerView';
import { DigitalCatalogueView } from './components/catalogue/DigitalCatalogueView';
import { NamabhItemDetailModal } from './components/catalogue/NamabhItemDetailModal';
import {
  ShopCatalogueConfig,
  CatalogueEnquiry,
} from './types/erp';
import {
  INITIAL_SHOP_CATALOGUES,
  parseCatalogueQueryParams,
} from './utils/catalogueEngine';
import { BackupManagerView } from './components/backup/BackupManagerView';
import { FieldDictionaryView } from './components/dictionary/FieldDictionaryView';
import { GoldSchemeView } from './components/common/GoldSchemeView';
import { MessengerView } from './components/common/MessengerView';
import { SettingsView } from './components/common/SettingsView';
import { AnalyticsModal } from './components/dashboard/AnalyticsModal';
import { BranchDetailsView } from './components/dashboard/BranchDetailsView';
import { BullionRateModal } from './components/common/BullionRateModal';
import { AiAssistantModal } from './components/common/AiAssistantModal';
import { bullionRatesService } from './services/bullionRatesService';
import { ThemeCustomizerModal } from './components/common/ThemeCustomizerModal';
import {
  UserRoleManagementModal,
  ManagedUser,
  INITIAL_STAFF_USERS,
} from './components/common/UserRoleManagementModal';
import { useTheme } from './context/ThemeContext';
import { Layers, Maximize2, Sparkles, X } from 'lucide-react';

export function App() {
  const { currentTheme, isCustomizerOpen, setIsCustomizerOpen, isDark } = useTheme();
  // Authentication State (Starts with Login Page)
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);

  // Multi-Tenant Registry & Domain/Subdomain Resolver (only shows sold stores once added)
  const [allTenants, setAllTenants] = useState<TenantConfig[]>(() => purgeLegacySampleTenantsOnce());
  const [tenantContext, setTenantContext] = useState<{ tenant: TenantConfig; lockedByDomain: boolean }>(() =>
    resolveActiveTenantFromBrowser()
  );
  const activeTenant = tenantContext.tenant;
  const lockedByDomain = tenantContext.lockedByDomain;
  const [stateTenantId, setStateTenantId] = useState<string>(activeTenant.id);
  const [remoteTenantStatus, setRemoteTenantStatus] = useState<{
    status: 'ready' | 'resolving' | 'not_found';
    requestedId?: string;
    diagMessage?: string;
  }>(() => {
    const missing = detectRequestedUnmatchedTenantIdentifier();
    return missing ? { status: 'resolving', requestedId: missing } : { status: 'ready' };
  });
  const [showTenantOnboarding, setShowTenantOnboarding] = useState(false);

  // Sync browser tab title dynamically to active buyer jewellery store
  useEffect(() => {
    if (typeof document !== 'undefined' && activeTenant?.company_name) {
      document.title = `${activeTenant.company_name} — Jewellery ERP`;
    }
  }, [activeTenant?.company_name]);

  // Staff Users & RBAC Management State (Persisted in Tenant-Scoped LocalDB)
  const [staffUsers, setStaffUsers] = useState<ManagedUser[]>(() => db.staffUsers.getAll());
  const [showUserRoleModal, setShowUserRoleModal] = useState(false);
  const [rbacAlert, setRbacAlert] = useState<string | null>(null);
  const [cloudStatus, setCloudStatus] = useState<{ connected: boolean; checked: boolean }>({
    connected: false,
    checked: false,
  });

  // Multi-Branch State ('all' = Consolidated View across all branches)
  const [branches, setBranches] = useState<BranchInfo[]>(() =>
    localDb.getTable<BranchInfo[]>('erp_branches', activeTenant.is_demo ? INITIAL_BRANCHES : [])
  );
  const [selectedBranch, setSelectedBranch] = useState<BranchId>('all');
  const selectedBranchLabel = getBranchDisplayName(branches, selectedBranch);
  const activeWriteBranchId = resolveWriteBranchId(
    selectedBranch,
    currentUser?.branchId,
    branches[0]?.id || 'mumbai'
  );

  // Executive Analytics Modal State
  const [showAnalytics, setShowAnalytics] = useState(false);

  // Bullion Rates Center Modal State
  const [showBullionRates, setShowBullionRates] = useState(false);

  // Swarna AI ERP Copilot Modal State
  const [showAiAssistant, setShowAiAssistant] = useState(false);

  // Navigation State
  const [currentSection, setCurrentSection] = useState<NavSection>('dashboard');
  const [masterSubView, setMasterSubView] = useState<MasterSubView | null>('account_master');
  const [transSubView, setTransSubView] = useState<TransactionSubView | null>('new_order');
  const [accSubView, setAccSubView] = useState<AccountSubView | null>('day_book');
  const [stockSubView, setStockSubView] = useState<StockSubView | null>('stock_report');

  type WorkspacePopupId =
    | 'item_creation'
    | 'barcode'
    | 'new_order'
    | 'purchase'
    | 'refinery_in'
    | 'sales_invoice';

  interface WorkspacePopupState {
    isOpen: boolean;
    minimized: boolean;
    isDirty: boolean;
    title: string;
    hotkey: string;
    section: 'masters' | 'transactions';
    subView: string;
  }

  const createDefaultPopupStates = (): Record<WorkspacePopupId, WorkspacePopupState> => ({
    item_creation: { isOpen: false, minimized: false, isDirty: false, title: 'Item Master', hotkey: 'F2', section: 'masters', subView: 'item_creation' },
    barcode: { isOpen: false, minimized: false, isDirty: false, title: 'Barcode Management', hotkey: 'F3', section: 'masters', subView: 'barcode' },
    sales_invoice: { isOpen: false, minimized: false, isDirty: false, title: 'Sales Invoice (POS)', hotkey: 'F4', section: 'transactions', subView: 'sales_invoice' },
    purchase: { isOpen: false, minimized: false, isDirty: false, title: 'Purchase Invoice', hotkey: 'F5', section: 'transactions', subView: 'purchase' },
    refinery_in: { isOpen: false, minimized: false, isDirty: false, title: 'Refinery / Melting Inward', hotkey: 'F6', section: 'transactions', subView: 'refinery_in' },
    new_order: { isOpen: false, minimized: false, isDirty: false, title: 'New Order Booking', hotkey: 'F7', section: 'transactions', subView: 'new_order' },
  });

  const [popupStates, setPopupStates] = useState<Record<WorkspacePopupId, WorkspacePopupState>>(
    createDefaultPopupStates
  );

  // Sync navigation popup routes with persistent multi-popup state (retains minimized drafts)
  useEffect(() => {
    const activeTarget: WorkspacePopupId | null =
      currentSection === 'masters' && masterSubView === 'item_creation'
        ? 'item_creation'
        : currentSection === 'masters' && masterSubView === 'barcode'
          ? 'barcode'
          : currentSection === 'transactions' && transSubView === 'new_order'
            ? 'new_order'
            : currentSection === 'transactions' && transSubView === 'purchase'
              ? 'purchase'
              : currentSection === 'transactions' && transSubView === 'refinery_in'
                ? 'refinery_in'
                : currentSection === 'transactions' && transSubView === 'sales_invoice'
                  ? 'sales_invoice'
                  : null;

    setPopupStates((prev) => {
      let changed = false;
      const next = { ...prev };
      (Object.keys(next) as WorkspacePopupId[]).forEach((key) => {
        const cur = next[key];
        if (key === activeTarget) {
          if (!cur.isOpen || cur.minimized) {
            next[key] = { ...cur, isOpen: true, minimized: false };
            changed = true;
          }
        } else if (cur.isOpen && !cur.minimized) {
          next[key] = { ...cur, minimized: true };
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [currentSection, masterSubView, transSubView]);

  const handleMinimizePopup = (id: WorkspacePopupId) => {
    setPopupStates((prev) => ({
      ...prev,
      [id]: { ...prev[id], isOpen: true, minimized: true },
    }));
    const meta = popupStates[id];
    if (meta.section === 'masters' && masterSubView === meta.subView) {
      setMasterSubView(null);
    } else if (meta.section === 'transactions' && transSubView === meta.subView) {
      setTransSubView(null);
    }
  };

  const handleRestorePopup = (id: WorkspacePopupId) => {
    const meta = popupStates[id];
    const mapped = mapActionToModuleAndPerm(meta.subView);
    if (!canPerformModuleAction(mapped.moduleKey, 'view', meta.title)) {
      return;
    }
    setCurrentSection(meta.section);
    if (meta.section === 'masters') {
      setMasterSubView(meta.subView as MasterSubView);
    } else {
      setTransSubView(meta.subView as TransactionSubView);
    }
    setPopupStates((prev) => {
      const next = { ...prev };
      (Object.keys(next) as WorkspacePopupId[]).forEach((k) => {
        if (k === id) {
          next[k] = { ...next[k], isOpen: true, minimized: false };
        } else if (next[k].isOpen && !next[k].minimized) {
          next[k] = { ...next[k], minimized: true };
        }
      });
      return next;
    });
  };

  const handleClosePopup = (id: WorkspacePopupId) => {
    const meta = popupStates[id];
    setPopupStates((prev) => ({
      ...prev,
      [id]: { ...prev[id], isOpen: false, minimized: false, isDirty: false },
    }));
    if (meta.section === 'masters' && masterSubView === meta.subView) {
      setMasterSubView(null);
    } else if (meta.section === 'transactions' && transSubView === meta.subView) {
      setTransSubView(null);
    }
  };

  const handleSetPopupDirty = (id: WorkspacePopupId, dirty: boolean) => {
    setPopupStates((prev) =>
      prev[id].isDirty === dirty ? prev : { ...prev, [id]: { ...prev[id], isDirty: dirty } }
    );
  };

  // Bullion Rates State (Synced with live bullion service)
  const initialRates = bullionRatesService.getRates();
  const [gold24kRate, setGold24kRate] = useState(initialRates.gold24k);
  const [gold22kRate, setGold22kRate] = useState(initialRates.gold22k);
  const [silverRate, setSilverRate] = useState(initialRates.silver999);
  const [bullionIsStale, setBullionIsStale] = useState(Boolean(initialRates.isStale));
  const [bullionIsLive, setBullionIsLive] = useState(Boolean(initialRates.isLive));

  // Subscribe to real-time bullion rate updates & initiate background auto-polling
  useEffect(() => {
    bullionRatesService.startPolling(60);
    const unsubscribe = bullionRatesService.subscribe((r) => {
      setGold24kRate(r.gold24k);
      setGold22kRate(r.gold22k);
      setSilverRate(r.silver999);
      setBullionIsStale(Boolean(r.isStale));
      setBullionIsLive(Boolean(r.isLive));
    });
    return () => {
      bullionRatesService.stopPolling();
      unsubscribe();
    };
  }, []);

  // Core Data Stores (Hydrated from Tenant-Scoped LocalDB & Synced with Supabase Cloud DB)
  const [accounts, setAccounts] = useState<AccountMaster[]>(() => db.accounts.getAll());
  const [vendors, setVendors] = useState<Vendor[]>(() => db.vendors.getAll());
  const [karagirs, setKaragirs] = useState<Karagir[]>(() => db.karagirs.getAll());
  const [orders, setOrders] = useState<NewOrderBookingRecord[]>(() => db.orders.getAll());
  const [refineries, setRefineries] = useState<RefineryRecord[]>(() => db.refineries.getAll());
  const [purchases, setPurchases] = useState<PurchaseRecord[]>(() => db.purchases.getAll());
  const [daybook, setDaybook] = useState<DayBookEntry[]>(() => db.daybook.getAll());
  const [daybookSummary, setDaybookSummary] = useState<DayBookSummary>(() =>
    localDb.getTable<DayBookSummary>(
      'erp_daybook_summary',
      activeTenant.is_demo
        ? INITIAL_DAYBOOK_SUMMARY
        : { total_cash_opening: 0, total_cash_closing: 0, bank_opening: 0, bank_closing: 0 }
    )
  );
  const [debtors, setDebtors] = useState<SundryDebtorRow[]>(() =>
    localDb.getTable<SundryDebtorRow[]>('erp_debtors', activeTenant.is_demo ? INITIAL_DEBTORS : [])
  );
  const [stockItems, setStockItems] = useState<StockItem[]>(() => {
    const saved = db.stock.getAll();
    return saved && saved.length > 0 ? saved : activeTenant.is_demo ? INITIAL_STOCK : [];
  });
  const [debitEntries, setDebitEntries] = useState<DebitLedgerEntry[]>(() =>
    localDb.getTable<DebitLedgerEntry[]>(
      'erp_debit_ledger',
      activeTenant.is_demo ? INITIAL_LEDGER_DEBIT : []
    )
  );
  const [creditEntries, setCreditEntries] = useState<CreditLedgerEntry[]>(() =>
    localDb.getTable<CreditLedgerEntry[]>(
      'erp_credit_ledger',
      activeTenant.is_demo ? INITIAL_LEDGER_CREDIT : []
    )
  );
  const [customers, setCustomers] = useState<CustomerRecord[]>(() => {
    const saved = db.customers.getAll();
    return saved && saved.length > 0
      ? saved
      : activeTenant.is_demo
        ? [...debtorsToCustomers(INITIAL_DEBTORS.slice(0, 4)), ...INITIAL_SAMPLE_CUSTOMERS]
        : [];
  });
  const [vendorOrders, setVendorOrders] = useState<VendorOrderRecord[]>(() =>
    localDb.getTable<VendorOrderRecord[]>(
      'erp_vendor_orders',
      activeTenant.is_demo
        ? [
          {
            id: 'po-init-1',
            tenant_id: DEFAULT_TENANT_ID,
            branch_id: 'mumbai',
            branch_name: 'Mumbai Flagship (Zaveri)',
            po_no: 'PO-26-001',
            po_date: '2026-11-25',
            expected_date: '2026-12-05',
            vendor_id: INITIAL_VENDORS[0]?.id || 'ven-1',
            vendor_code: INITIAL_VENDORS[0]?.vendor_code || 'SUP-101',
            vendor_name: INITIAL_VENDORS[0]?.vendor_name || 'MMTC-PAMP India Bullion Ltd',
            vendor_phone: INITIAL_VENDORS[0]?.phone,
            vendor_state: INITIAL_VENDORS[0]?.state || 'Maharashtra (27)',
            vendor_gstin: INITIAL_VENDORS[0]?.gstin,
            item_name: '22K Temple Antique Choker Set',
            category: 'Gold',
            qty: 1,
            gross_wt: 42.5,
            purity: 91.6,
            expected_rate: 10736,
            estimated_amount: 456280,
            status: 'Assigned to Vendor',
            raised_by: 'Shop',
            created_at: new Date().toISOString(),
          },
        ]
        : []
    )
  );
  const [previewPartner, setPreviewPartner] = useState<{
    partnerType: 'vendor' | 'karagir';
    vendor?: Vendor;
    karagir?: Karagir;
    refNo?: string;
  } | null>(null);
  const [salesInvoices, setSalesInvoices] = useState<SalesInvoiceRecord[]>(() =>
    localDb.getTable<SalesInvoiceRecord[]>(
      'erp_sales_invoices',
      activeTenant.is_demo ? INITIAL_SALES_INVOICES : []
    )
  );
  const [gstLedger, setGstLedger] = useState<GstTransactionEntry[]>(() =>
    localDb.getTable<GstTransactionEntry[]>(
      'erp_gst_ledger',
      activeTenant.is_demo ? seedInitialGstLedger() : []
    )
  );
  const [returns, setReturns] = useState<ReturnRecord[]>(() =>
    localDb.getTable<ReturnRecord[]>('erp_returns', [])
  );
  const [preselectedVendor, setPreselectedVendor] = useState<string | undefined>(undefined);
  const [preselectedPoForPurchase, setPreselectedPoForPurchase] =
    useState<VendorOrderRecord | null>(null);
  const [preselectedCustomerForOrder, setPreselectedCustomerForOrder] =
    useState<CustomerRecord | null>(null);
  const [preselectedCustomerForSale, setPreselectedCustomerForSale] =
    useState<CustomerRecord | null>(null);
  const [preselectedOrderForSale, setPreselectedOrderForSale] =
    useState<NewOrderBookingRecord | null>(null);
  const [backupStatus, setBackupStatus] = useState<BackupStatusInfo[]>(INITIAL_BACKUP_STATUS);

  // Digital Jewellery Catalogue State (Per-shop config + customer enquiries + deep-linking)
  const initialCatalogueQuery = parseCatalogueQueryParams();
  const [shopCatalogues, setShopCatalogues] = useState<ShopCatalogueConfig[]>(() =>
    localDb.getTable<ShopCatalogueConfig[]>(
      'erp_catalogue_shops',
      activeTenant.is_demo ? INITIAL_SHOP_CATALOGUES : buildTenantCatalogues(activeTenant, branches)
    )
  );
  const [selectedCatalogueShopId, setSelectedCatalogueShopId] = useState<string>(
    initialCatalogueQuery.shopId || String(branches[0]?.id || 'mumbai')
  );
  const [catalogueEnquiries, setCatalogueEnquiries] = useState<CatalogueEnquiry[]>(() =>
    localDb.getTable<CatalogueEnquiry[]>('erp_catalogue_enquiries', [])
  );
  const [previewCatalogueSlug, setPreviewCatalogueSlug] = useState<string | null>(
    initialCatalogueQuery.catalogueSlug || null
  );
  const [previewCatalogueItemId, setPreviewCatalogueItemId] = useState<string | undefined>(
    initialCatalogueQuery.itemId
  );
  const [inspectedNamabhItemId, setInspectedNamabhItemId] = useState<string | null>(
    initialCatalogueQuery.namabhItemId || null
  );
  const [bookDisplayFilter, setBookDisplayFilter] = useState<{
    bookType?: string;
    branchIds?: string[];
    branchLabel?: string;
  } | null>(null);

  // Stock Refill Target Store & Daily 1st-Login Popup Alert State
  const [refillItems, setRefillItems] = useState<StockRefillItem[]>(() => {
    const saved = localDb.getTable<StockRefillItem[]>(
      'swarna_stock_refill_items',
      activeTenant.is_demo ? INITIAL_STOCK_REFILL_ITEMS : []
    );
    return activeTenant.is_demo
      ? reconcileRefillItemsWithPartners(saved, INITIAL_VENDORS, INITIAL_KARAGIRS)
      : saved;
  });
  const [isStockRefillAlertOpen, setIsStockRefillAlertOpen] = useState(false);
  const [vendorLowStockNotifications, setVendorLowStockNotifications] = useState<VendorLowStockNotification[]>(() =>
    localDb.getTable<VendorLowStockNotification[]>('erp_vendor_low_stock_notifications', [])
  );
  const [partnerMessages, setPartnerMessages] = useState<PartnerChatMessage[]>(() =>
    localDb.getTable<PartnerChatMessage[]>(
      'erp_partner_chats',
      activeTenant.is_demo ? buildInitialDemoPartnerChats(activeTenant.id) : []
    )
  );
  const [messengerInitialChannelId, setMessengerInitialChannelId] = useState<string | null>(null);
  const [triggerOpenAddBranch, setTriggerOpenAddBranch] = useState(false);

  // Continuously monitor stock limits against vault items & notify mapped vendors (Branch-Scoped)
  useEffect(() => {
    const partnerSynced = reconcileRefillItemsWithPartners(refillItems, vendors, karagirs);
    const monitoredRefills = syncRefillItemsWithVaultStock(partnerSynced, stockItems);
    const hasChanges = monitoredRefills.some(
      (r, idx) =>
        r.current_stock !== refillItems[idx]?.current_stock ||
        r.status !== refillItems[idx]?.status ||
        r.vendor_id !== refillItems[idx]?.vendor_id ||
        r.vendor_name !== refillItems[idx]?.vendor_name ||
        r.vendor_phone !== refillItems[idx]?.vendor_phone
    );
    if (hasChanges) {
      setRefillItems(monitoredRefills);
      localDb.saveTable('swarna_stock_refill_items', monitoredRefills);
    }

    setVendorLowStockNotifications((prev) => {
      const next = evaluateVendorLowStockNotifications(
        monitoredRefills,
        vendors,
        prev,
        branches,
        activeTenant.id
      );
      const changed =
        next.length !== prev.length ||
        next.some(
          (n, i) =>
            n.id !== prev[i]?.id ||
            n.current_qty !== prev[i]?.current_qty ||
            n.min_limit_qty !== prev[i]?.min_limit_qty ||
            n.required_qty !== prev[i]?.required_qty ||
            n.status !== prev[i]?.status ||
            n.updated_at !== prev[i]?.updated_at
        );
      if (!changed) return prev;
      localDb.saveTable('erp_vendor_low_stock_notifications', next);
      next.forEach((n) => {
        const prevItem = prev.find((p) => p.id === n.id);
        if (!prevItem || prevItem.updated_at !== n.updated_at) {
          cloudService.saveVendorNotification(n, activeTenant.id);
        }
      });
      return next;
    });
  }, [stockItems, vendors, karagirs, refillItems, branches, activeTenant.id]);

  const handleAcknowledgeVendorNotification = (notifId: string) => {
    setVendorLowStockNotifications((prev) => {
      const next = prev.map((n) =>
        n.id === notifId
          ? { ...n, status: 'Acknowledged' as const, updated_at: new Date().toISOString() }
          : n
      );
      localDb.saveTable('erp_vendor_low_stock_notifications', next);
      const updated = next.find((n) => n.id === notifId);
      if (updated) cloudService.saveVendorNotification(updated, activeTenant.id);
      return next;
    });
  };

  const handleUpdateRefillItem = (updated: StockRefillItem) => {
    const tagged = {
      ...updated,
      tenant_id: updated.tenant_id || activeTenant.id,
      branch_id: updated.branch_id || activeWriteBranchId,
    };
    setRefillItems((prev) => {
      const idx = prev.findIndex((i) => i.id === tagged.id);
      let next: StockRefillItem[];
      if (idx >= 0) {
        next = [...prev];
        next[idx] = tagged;
      } else {
        next = [tagged, ...prev];
      }
      localDb.saveTable('swarna_stock_refill_items', next);
      return next;
    });
  };

  const handleAddRefillItem = (newItem: StockRefillItem) => {
    const tagged = {
      ...newItem,
      tenant_id: newItem.tenant_id || activeTenant.id,
      branch_id: newItem.branch_id || activeWriteBranchId,
    };
    setRefillItems((prev) => {
      const next = [tagged, ...prev];
      localDb.saveTable('swarna_stock_refill_items', next);
      return next;
    });
  };

  const handleDeleteRefillItem = (id: string) => {
    setRefillItems((prev) => {
      const next = prev.filter((i) => i.id !== id);
      localDb.saveTable('swarna_stock_refill_items', next);
      return next;
    });
  };

  // Reload all React state slices strictly from the newly selected Tenant's isolated store
  const reloadTenantWorkspace = (
    nextTenant: TenantConfig,
    options?: { lockedByDomain?: boolean }
  ) => {
    setActiveTenantPreference(nextTenant.id);
    setAllTenants(getRegisteredTenants());
    setTenantContext({
      tenant: nextTenant,
      lockedByDomain: Boolean(options?.lockedByDomain),
    });
    setStateTenantId(nextTenant.id);
    setRemoteTenantStatus({ status: 'ready' });
    setCurrentUser(null);
    setPreviewPartner(null);
    setRbacAlert(null);

    const tId = nextTenant.id;
    const nextBranches = localDb.getTable<BranchInfo[]>(
      'erp_branches',
      nextTenant.is_demo ? INITIAL_BRANCHES : [],
      tId
    );
    setBranches(nextBranches);
    setSelectedBranch('all');
    setSelectedCatalogueShopId(String(nextBranches[0]?.id || 'all'));
    setStaffUsers(db.staffUsers.getAll(tId));
    setAccounts(db.accounts.getAll(tId).length > 0 ? db.accounts.getAll(tId) : buildCleanChartOfAccounts());
    setVendors(db.vendors.getAll(tId));
    setKaragirs(db.karagirs.getAll(tId));
    setOrders(db.orders.getAll(tId));
    setRefineries(db.refineries.getAll(tId));
    setPurchases(db.purchases.getAll(tId));
    setDaybook(db.daybook.getAll(tId));
    setDaybookSummary(
      localDb.getTable<DayBookSummary>(
        'erp_daybook_summary',
        nextTenant.is_demo
          ? INITIAL_DAYBOOK_SUMMARY
          : { total_cash_opening: 0, total_cash_closing: 0, bank_opening: 0, bank_closing: 0 },
        tId
      )
    );
    setDebtors(
      localDb.getTable<SundryDebtorRow[]>('erp_debtors', nextTenant.is_demo ? INITIAL_DEBTORS : [], tId)
    );
    const nextStock = db.stock.getAll(tId);
    setStockItems(nextStock.length > 0 ? nextStock : nextTenant.is_demo ? INITIAL_STOCK : []);
    setDebitEntries(
      localDb.getTable<DebitLedgerEntry[]>(
        'erp_debit_ledger',
        nextTenant.is_demo ? INITIAL_LEDGER_DEBIT : [],
        tId
      )
    );
    setCreditEntries(
      localDb.getTable<CreditLedgerEntry[]>(
        'erp_credit_ledger',
        nextTenant.is_demo ? INITIAL_LEDGER_CREDIT : [],
        tId
      )
    );
    const nextCusts = db.customers.getAll(tId);
    setCustomers(
      nextCusts.length > 0
        ? nextCusts
        : nextTenant.is_demo
          ? [...debtorsToCustomers(INITIAL_DEBTORS.slice(0, 4)), ...INITIAL_SAMPLE_CUSTOMERS]
          : []
    );
    setVendorOrders(
      localDb.getTable<VendorOrderRecord[]>('erp_vendor_orders', [], tId)
    );
    setSalesInvoices(
      localDb.getTable<SalesInvoiceRecord[]>(
        'erp_sales_invoices',
        nextTenant.is_demo ? INITIAL_SALES_INVOICES : [],
        tId
      )
    );
    setGstLedger(
      localDb.getTable<GstTransactionEntry[]>(
        'erp_gst_ledger',
        nextTenant.is_demo ? seedInitialGstLedger() : [],
        tId
      )
    );
    setReturns(localDb.getTable<ReturnRecord[]>('erp_returns', [], tId));
    setShopCatalogues(
      localDb.getTable<ShopCatalogueConfig[]>(
        'erp_catalogue_shops',
        nextTenant.is_demo ? INITIAL_SHOP_CATALOGUES : buildTenantCatalogues(nextTenant, nextBranches),
        tId
      )
    );
    setCatalogueEnquiries(localDb.getTable<CatalogueEnquiry[]>('erp_catalogue_enquiries', [], tId));
    const nextRefills = localDb.getTable<StockRefillItem[]>(
      'swarna_stock_refill_items',
      nextTenant.is_demo ? INITIAL_STOCK_REFILL_ITEMS : [],
      tId
    );
    setRefillItems(
      nextTenant.is_demo
        ? reconcileRefillItemsWithPartners(nextRefills, INITIAL_VENDORS, INITIAL_KARAGIRS)
        : nextRefills
    );
    setVendorLowStockNotifications(
      localDb.getTable<VendorLowStockNotification[]>('erp_vendor_low_stock_notifications', [], tId)
    );
    setPartnerMessages(
      localDb.getTable<PartnerChatMessage[]>(
        'erp_partner_chats',
        nextTenant.is_demo ? buildInitialDemoPartnerChats(tId) : [],
        tId
      )
    );
  };

  const handleSwitchTenant = (targetTenantId: string) => {
    const registered = getRegisteredTenants();
    const target = registered.find((t) => t.id === targetTenantId);
    if (!target) return;
    reloadTenantWorkspace(target);
  };

  const handleTenantProvisioned = (
    result: {
      tenant: TenantConfig;
      branches: BranchInfo[];
      ownerUser: ProvisionedStaffSeed;
    },
    options?: { switchImmediately?: boolean }
  ) => {
    setAllTenants(getRegisteredTenants());
    if (options?.switchImmediately) {
      reloadTenantWorkspace(result.tenant);
    }
  };

  const handleSyncTenantBundleToCloud = async (result: {
    tenant: TenantConfig;
    branches: BranchInfo[];
    ownerUser: ProvisionedStaffSeed;
    initialSequences?: DocumentSequenceConfig[];
  }): Promise<{ ok: boolean; error?: string }> => {
    const seqs =
      result.initialSequences && result.initialSequences.length > 0
        ? result.initialSequences
        : buildDefaultBranchSequences(result.tenant.id, result.branches);
    return cloudService.syncTenantBundleToCloud({
      tenant: result.tenant,
      branches: result.branches,
      staffUsers: [result.ownerUser],
      accounts: buildCleanChartOfAccounts(),
      sequences: seqs,
    });
  };

  const handleSyncExistingTenantToCloud = async (
    targetTenant: TenantConfig
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const prefix = `swarna:${targetTenant.id}`;
      const rawBranches = localStorage.getItem(`${prefix}:erp_branches`);
      const rawStaff = localStorage.getItem(`${prefix}:erp_staff_users`);
      const tBranches: BranchInfo[] = rawBranches
        ? JSON.parse(rawBranches)
        : targetTenant.id === activeTenant.id
          ? branches
          : [];
      const tStaff: ManagedUser[] = rawStaff
        ? JSON.parse(rawStaff)
        : targetTenant.id === activeTenant.id
          ? staffUsers
          : [];
      const existingSeqs = loadTenantSequences(targetTenant.id);
      const tSeqs =
        existingSeqs.length > 0
          ? existingSeqs
          : buildDefaultBranchSequences(targetTenant.id, tBranches);
      return cloudService.syncTenantBundleToCloud({
        tenant: targetTenant,
        branches: tBranches,
        staffUsers: tStaff,
        accounts: targetTenant.is_demo ? accounts : buildCleanChartOfAccounts(),
        sequences: tSeqs,
      });
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Failed reading store data to sync' };
    }
  };

  const handleSaveTenantProfile = (updated: TenantConfig) => {
    const nextList = saveRegisteredTenant(updated);
    setAllTenants(nextList);
    setTenantContext((prev) => ({ ...prev, tenant: updated }));
    cloudService.saveTenant(updated);
  };

  // Load cloud data from Supabase on startup / tenant switch (+ hydrate remote ?tenant= buyer links)
  useEffect(() => {
    let cancelled = false;
    async function hydrateCloudTenantFromUrlIfNeeded(): Promise<'ok' | 'switched' | 'not_found'> {
      try {
        const searchParams = new URLSearchParams(window.location.search);
        const paramTenant = (searchParams.get('tenant') || searchParams.get('shop') || '').trim().toLowerCase();
        const pathTenant = (extractTenantSlugFromPath(window.location.pathname) || '').trim().toLowerCase();
        const requestedSlug = paramTenant || pathTenant;
        const host = window.location.hostname.toLowerCase();
        const localTenants = getRegisteredTenants();

        if (activeTenant.id === DEFAULT_TENANT_ID && !requestedSlug) {
          cloudService.listAllTenants().then((remoteList) => {
            if (cancelled || !remoteList || remoteList.length === 0) return;
            const reconciled = reconcileRegisteredTenantsWithCloud(remoteList);
            setAllTenants(reconciled);
          });
        }

        const matchedLocally = requestedSlug
          ? localTenants.find(
            (t) =>
              t.slug.toLowerCase() === requestedSlug ||
              t.shop_code.toLowerCase() === requestedSlug ||
              t.id === requestedSlug ||
              (t.custom_domain && t.custom_domain.split('.')[0].toLowerCase() === requestedSlug)
          )
          : undefined;

        const hydrateAndActivateRemoteTenant = async (remote: TenantConfig): Promise<'switched'> => {
          const [cBranches, cStaff, cSequences, cAccounts] = await Promise.all([
            cloudService.getBranches(remote.id),
            cloudService.getStaffUsers(remote.id),
            cloudService.getSequences(remote.id),
            cloudService.getAccounts(remote.id),
          ]);
          saveRegisteredTenant(remote);
          ensureTenantSeeded(
            remote,
            cBranches || [],
            (cStaff || []).map((s) => ({
              code: s.code,
              name: s.name,
              role: s.role === 'Vendor' ? 'Manager' : s.role,
              branch: s.branch,
              branchId: s.branchId || 'all',
              password: s.password || (s.isOwner ? 'admin123' : 'demo123'),
              email: s.email,
              phone: s.phone,
              status: s.status,
              isOwner: s.isOwner,
              tenant_id: remote.id,
            })),
            cSequences || undefined
          );
          if (cAccounts && cAccounts.length > 0) {
            db.accounts.saveAll(cAccounts, remote.id);
          }
          reloadTenantWorkspace(remote, { lockedByDomain: true });
          return 'switched';
        };

        if (requestedSlug && !matchedLocally) {
          const lookup = await cloudService.getTenantLookupWithDiag(requestedSlug);
          const remote = lookup.tenant;
          if (!cancelled && remote) {
            return await hydrateAndActivateRemoteTenant(remote);
          }
          if (!cancelled) {
            const diag = lookup.error
              ? lookup.error
              : `Supabase reachable (${lookup.count ?? 0} store(s): ${(lookup.knownCodes || []).join(', ') || 'none'}). "${requestedSlug}" not uploaded yet.`;
            setRemoteTenantStatus({ status: 'not_found', requestedId: requestedSlug, diagMessage: diag });
            return 'not_found';
          }
        }

        if (!requestedSlug && !isSharedPortalHost(host)) {
          const sub = host.split('.')[0];
          const domainMatchLocal = localTenants.find(
            (t) =>
              (t.custom_domain && t.custom_domain.toLowerCase() === host) ||
              t.slug.toLowerCase() === sub
          );
          if (!domainMatchLocal) {
            const lookup = await cloudService.getTenantLookupWithDiag(host);
            const remoteByDomain = lookup.tenant;
            if (!cancelled && remoteByDomain) {
              return await hydrateAndActivateRemoteTenant(remoteByDomain);
            }
            if (!cancelled) {
              const diag = lookup.error
                ? lookup.error
                : `Supabase reachable (${lookup.count ?? 0} store(s): ${(lookup.knownCodes || []).join(', ') || 'none'}). "${host}" not uploaded yet.`;
              setRemoteTenantStatus({ status: 'not_found', requestedId: host, diagMessage: diag });
              return 'not_found';
            }
          }
        }
        if (!cancelled) setRemoteTenantStatus({ status: 'ready' });
        return 'ok';
      } catch {
        return 'ok';
      }
    }

    async function loadCloudData() {
      try {
        const resolveOutcome = await hydrateCloudTenantFromUrlIfNeeded();
        if (cancelled || resolveOutcome !== 'ok') return;
        const tId = activeTenant.id;
        const [cBranches, cAccounts, cCustomers, cVendors, cKaragirs, cOrders, cPurchases, cStock, cDaybook, cStaff, cChats, cSeqs] = await Promise.all([
          cloudService.getBranches(tId),
          cloudService.getAccounts(tId),
          cloudService.getCustomers(tId),
          cloudService.getVendors(tId),
          cloudService.getKaragirs(tId),
          cloudService.getOrders(tId),
          cloudService.getPurchases(tId),
          cloudService.getStock(tId),
          cloudService.getDayBook(tId),
          cloudService.getStaffUsers(tId),
          cloudService.getPartnerChats(tId),
          cloudService.getSequences(tId),
        ]);
        if (cancelled) return;
        if (cBranches && cBranches.length > 0) {
          setBranches(cBranches);
          const builtCatalogues = buildTenantCatalogues(activeTenant, cBranches);
          if (builtCatalogues.length > 0) {
            setShopCatalogues((prev) => {
              const byId = new Map(prev.map((s) => [s.shopId, s]));
              let changed = false;
              builtCatalogues.forEach((cat) => {
                if (!byId.has(cat.shopId)) {
                  byId.set(cat.shopId, cat);
                  changed = true;
                }
              });
              return changed ? Array.from(byId.values()) : prev;
            });
          }
        }
        if (cSeqs && cSeqs.length > 0 && loadTenantSequences(tId).length === 0) {
          cSeqs.forEach((s) => updateSequenceConfig(s, tId));
        }
        // Self-heal platform demo store branches & staff into Supabase once if tables exist empty
        if (
          activeTenant.id === DEFAULT_TENANT_ID &&
          (!cBranches || cBranches.length === 0 || !cStaff || cStaff.length === 0) &&
          branches.length > 0
        ) {
          cloudService
            .syncTenantBundleToCloud({
              tenant: activeTenant,
              branches,
              staffUsers,
              accounts,
              sequences:
                loadTenantSequences(activeTenant.id).length > 0
                  ? loadTenantSequences(activeTenant.id)
                  : buildDefaultBranchSequences(activeTenant.id, branches),
            })
            .catch(() => { });
        }
        if (cStaff && cStaff.length > 0) {
          setStaffUsers((prev) => {
            const byCode = new Map(prev.map((u) => [u.code, u]));
            cStaff.forEach((su) => {
              byCode.set(su.code, {
                code: su.code,
                name: su.name,
                role: su.role,
                branch: su.branch,
                branchId: su.branchId,
                password: su.password,
                email: su.email,
                phone: su.phone,
                status: su.status === 'Suspended' ? 'Suspended' : 'Active',
                isOwner: Boolean(su.isOwner),
                tenant_id: su.tenant_id || tId,
              });
            });
            return Array.from(byCode.values());
          });
        }
        if (cChats && cChats.length > 0) {
          setPartnerMessages((prev) => {
            const byId = new Map(prev.map((m) => [m.id, m]));
            cChats.forEach((cm) => byId.set(cm.id, cm));
            return Array.from(byId.values()).sort((a, b) => a.created_at.localeCompare(b.created_at));
          });
        }
        if (cAccounts && cAccounts.length > 0) setAccounts(cAccounts);
        if (cCustomers && cCustomers.length > 0) setCustomers(cCustomers);
        if (cVendors && cVendors.length > 0) {
          setVendors((prev) => {
            const byId = new Map(prev.map((v) => [v.id, v]));
            cVendors.forEach((v) => byId.set(v.id, v));
            return Array.from(byId.values());
          });
        }
        if (cKaragirs && cKaragirs.length > 0) {
          setKaragirs((prev) => {
            const byId = new Map(prev.map((k) => [k.id, k]));
            cKaragirs.forEach((k) => byId.set(k.id, k));
            return Array.from(byId.values());
          });
        }
        if (cOrders && cOrders.length > 0) setOrders(cOrders);
        if (cPurchases && cPurchases.length > 0) setPurchases(cPurchases);
        if (cStock && cStock.length > 0) {
          setStockItems((prev) => {
            const prevById = new Map(prev.map((s) => [s.id, s]));
            const merged = cStock.map((cs) => {
              const existing = prevById.get(cs.id);
              return existing
                ? {
                  ...cs,
                  image_url: cs.image_url || existing.image_url,
                  catalogue_published:
                    cs.catalogue_published !== undefined
                      ? cs.catalogue_published
                      : existing.catalogue_published,
                  catalogue_price_override:
                    cs.catalogue_price_override || existing.catalogue_price_override,
                  catalogue_description:
                    cs.catalogue_description || existing.catalogue_description,
                  shop_id: cs.shop_id || existing.shop_id,
                  branch_id: cs.branch_id || existing.branch_id,
                }
                : cs;
            });
            const seenIds = new Set(cStock.map((s) => s.id));
            prev.forEach((s) => {
              if (!seenIds.has(s.id)) merged.push(s);
            });
            return merged;
          });
        }
        if (cDaybook && cDaybook.length > 0) setDaybook(cDaybook);
      } catch (e) {
        console.warn('Supabase offline or initial schema pending, using in-memory state.');
      }
    }
    loadCloudData();
    checkSupabaseConnection()
      .then((res) => {
        if (!cancelled) setCloudStatus({ connected: Boolean(res.connected), checked: true });
      })
      .catch(() => {
        if (!cancelled) setCloudStatus({ connected: false, checked: true });
      });
    return () => {
      cancelled = true;
    };
  }, [activeTenant.id]);

  // Persist all core ERP & accounting tables to LocalDB strictly under verified stateTenantId === activeTenant.id
  useEffect(() => {
    if (stateTenantId !== activeTenant.id) return;
    db.accounts.saveAll(accounts, activeTenant.id);
  }, [accounts, activeTenant.id, stateTenantId]);
  useEffect(() => {
    if (stateTenantId !== activeTenant.id) return;
    db.staffUsers.saveAll(staffUsers, activeTenant.id);
  }, [staffUsers, activeTenant.id, stateTenantId]);
  useEffect(() => {
    if (stateTenantId !== activeTenant.id) return;
    db.customers.saveAll(customers, activeTenant.id);
  }, [customers, activeTenant.id, stateTenantId]);
  useEffect(() => {
    if (stateTenantId !== activeTenant.id) return;
    db.vendors.saveAll(vendors, activeTenant.id);
  }, [vendors, activeTenant.id, stateTenantId]);
  useEffect(() => {
    if (stateTenantId !== activeTenant.id) return;
    db.karagirs.saveAll(karagirs, activeTenant.id);
  }, [karagirs, activeTenant.id, stateTenantId]);
  useEffect(() => {
    if (stateTenantId !== activeTenant.id) return;
    db.orders.saveAll(orders, activeTenant.id);
  }, [orders, activeTenant.id, stateTenantId]);
  useEffect(() => {
    if (stateTenantId !== activeTenant.id) return;
    db.purchases.saveAll(purchases, activeTenant.id);
  }, [purchases, activeTenant.id, stateTenantId]);
  useEffect(() => {
    if (stateTenantId !== activeTenant.id) return;
    db.refineries.saveAll(refineries, activeTenant.id);
  }, [refineries, activeTenant.id, stateTenantId]);
  useEffect(() => {
    if (stateTenantId !== activeTenant.id) return;
    db.daybook.saveAll(daybook, activeTenant.id);
  }, [daybook, activeTenant.id, stateTenantId]);
  useEffect(() => {
    if (stateTenantId !== activeTenant.id) return;
    localDb.saveTable('erp_daybook_summary', daybookSummary, activeTenant.id);
  }, [daybookSummary, activeTenant.id, stateTenantId]);
  useEffect(() => {
    if (stateTenantId !== activeTenant.id) return;
    localDb.saveTable('erp_debtors', debtors, activeTenant.id);
  }, [debtors, activeTenant.id, stateTenantId]);
  useEffect(() => {
    if (stateTenantId !== activeTenant.id) return;
    localDb.saveTable('erp_debit_ledger', debitEntries, activeTenant.id);
  }, [debitEntries, activeTenant.id, stateTenantId]);
  useEffect(() => {
    if (stateTenantId !== activeTenant.id) return;
    localDb.saveTable('erp_credit_ledger', creditEntries, activeTenant.id);
  }, [creditEntries, activeTenant.id, stateTenantId]);
  useEffect(() => {
    if (stateTenantId !== activeTenant.id) return;
    localDb.saveTable('erp_sales_invoices', salesInvoices, activeTenant.id);
  }, [salesInvoices, activeTenant.id, stateTenantId]);
  useEffect(() => {
    if (stateTenantId !== activeTenant.id) return;
    localDb.saveTable('erp_gst_ledger', gstLedger, activeTenant.id);
  }, [gstLedger, activeTenant.id, stateTenantId]);
  useEffect(() => {
    if (stateTenantId !== activeTenant.id) return;
    localDb.saveTable('erp_returns', returns, activeTenant.id);
  }, [returns, activeTenant.id, stateTenantId]);
  useEffect(() => {
    if (stateTenantId !== activeTenant.id) return;
    localDb.saveTable('erp_vendor_orders', vendorOrders, activeTenant.id);
  }, [vendorOrders, activeTenant.id, stateTenantId]);
  useEffect(() => {
    if (stateTenantId !== activeTenant.id) return;
    db.stock.saveAll(stockItems, activeTenant.id);
  }, [stockItems, activeTenant.id, stateTenantId]);
  useEffect(() => {
    if (stateTenantId !== activeTenant.id) return;
    localDb.saveTable('erp_branches', branches, activeTenant.id);
  }, [branches, activeTenant.id, stateTenantId]);
  useEffect(() => {
    if (stateTenantId !== activeTenant.id) return;
    localDb.saveTable('erp_catalogue_shops', shopCatalogues, activeTenant.id);
  }, [shopCatalogues, activeTenant.id, stateTenantId]);
  useEffect(() => {
    if (stateTenantId !== activeTenant.id) return;
    localDb.saveTable('erp_catalogue_enquiries', catalogueEnquiries, activeTenant.id);
  }, [catalogueEnquiries, activeTenant.id, stateTenantId]);
  useEffect(() => {
    if (stateTenantId !== activeTenant.id) return;
    localDb.saveTable('erp_partner_chats', partnerMessages, activeTenant.id);
  }, [partnerMessages, activeTenant.id, stateTenantId]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      const k = e.key || '';
      if (k === TABLE_NAMES.CUSTOMERS || k.endsWith(`:${TABLE_NAMES.CUSTOMERS}`)) setCustomers(db.customers.getAll());
      else if (k === TABLE_NAMES.VENDORS || k.endsWith(`:${TABLE_NAMES.VENDORS}`)) setVendors(db.vendors.getAll());
      else if (k === TABLE_NAMES.KARAGIRS || k.endsWith(`:${TABLE_NAMES.KARAGIRS}`)) setKaragirs(db.karagirs.getAll());
      else if (k === TABLE_NAMES.ORDERS || k.endsWith(`:${TABLE_NAMES.ORDERS}`)) setOrders(db.orders.getAll());
      else if (k === TABLE_NAMES.STOCK || k.endsWith(`:${TABLE_NAMES.STOCK}`)) setStockItems(db.stock.getAll());
      else if ((k === 'erp_branches' || k.endsWith(':erp_branches')) && e.newValue) {
        try {
          setBranches(JSON.parse(e.newValue));
        } catch { }
      } else if ((k === 'erp_catalogue_shops' || k.endsWith(':erp_catalogue_shops')) && e.newValue) {
        try {
          setShopCatalogues(JSON.parse(e.newValue));
        } catch { }
      } else if ((k === 'erp_catalogue_enquiries' || k.endsWith(':erp_catalogue_enquiries')) && e.newValue) {
        try {
          setCatalogueEnquiries(JSON.parse(e.newValue));
        } catch { }
      } else if ((k === 'erp_vendor_orders' || k.endsWith(':erp_vendor_orders')) && e.newValue) {
        try {
          setVendorOrders(JSON.parse(e.newValue));
        } catch { }
      } else if ((k === 'swarna_stock_refill_items' || k.endsWith(':swarna_stock_refill_items')) && e.newValue) {
        try {
          setRefillItems(JSON.parse(e.newValue));
        } catch { }
      } else if ((k === 'erp_vendor_low_stock_notifications' || k.endsWith(':erp_vendor_low_stock_notifications')) && e.newValue) {
        try {
          setVendorLowStockNotifications(JSON.parse(e.newValue));
        } catch { }
      } else if ((k === 'erp_partner_chats' || k.endsWith(':erp_partner_chats')) && e.newValue) {
        try {
          setPartnerMessages(JSON.parse(e.newValue));
        } catch { }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const canAccessSection = (sec: NavSection, actionLabel?: string): boolean => {
    if (!currentUser) return false;
    const roleDefs = loadTenantRoleDefinitions(activeTenant.id);
    if (hasNavSectionAccess(currentUser, sec, roleDefs)) {
      setRbacAlert(null);
      return true;
    }
    setRbacAlert(
      `Access Denied: Role "${currentUser.role}" is not permitted to open ${actionLabel || sec.toUpperCase()}.`
    );
    return false;
  };

  const canPerformModuleAction = (
    moduleKey: RbacModuleKey,
    action: RolePermissionAction,
    actionLabel?: string
  ): boolean => {
    if (!currentUser) return false;
    const roleDefs = loadTenantRoleDefinitions(activeTenant.id);
    const allowed = hasModulePermission(currentUser, moduleKey, action, roleDefs);
    if (!allowed) {
      setRbacAlert(
        `Access Denied: Role "${currentUser.role}" lacks "${action}" permission on "${actionLabel || moduleKey}".`
      );
      return false;
    }
    // Non-blocking backend PostgreSQL RPC verification when online
    if (cloudStatus.connected) {
      cloudService
        .verifyStaffPermissionRpc(currentUser.code, moduleKey, action, activeTenant.id)
        .then((rpcOk) => {
          if (rpcOk === false) {
            setRbacAlert(
              `Server RBAC Denied (${moduleKey}.${action}): Role permission revoked or account suspended in Supabase.`
            );
          }
        })
        .catch(() => { });
    }
    return true;
  };

  // Enforce Direct URL Access Restriction (?section=...&view=...&action=...)
  useEffect(() => {
    if (!currentUser || typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    const reqAction = sp.get('action') || sp.get('view') || '';
    const reqSection = sp.get('section') as NavSection | null;
    if (reqAction) {
      const mapped = mapActionToModuleAndPerm(reqAction);
      if (canPerformModuleAction(mapped.moduleKey, mapped.action, mapped.label)) {
        handleQuickAction(reqAction);
      } else {
        setCurrentSection('dashboard');
      }
    } else if (reqSection) {
      if (canAccessSection(reqSection)) {
        setCurrentSection(reqSection);
      } else {
        setCurrentSection('dashboard');
      }
    }
  }, [currentUser?.code, currentUser?.role]);

  // Global Keyboard Shortcuts (F2-F12) when authenticated (RBAC Enforced)
  useEffect(() => {
    if (!currentUser) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowAiAssistant(false);
        setShowAnalytics(false);
        setRbacAlert(null);
        return;
      }
      if ((e.ctrlKey && e.code === 'Space') || (e.altKey && (e.key === 'a' || e.key === 'A'))) {
        e.preventDefault();
        setShowAiAssistant((prev) => !prev);
      } else if (e.key === 'F1') {
        e.preventDefault();
        if (canAccessSection('dashboard', 'Analytics (F1)') && (currentUser.role === 'Owner' || currentUser.role === 'Manager' || currentUser.role === 'Accountant')) {
          setShowAnalytics((prev) => !prev);
        } else {
          setRbacAlert(`Access Denied: Role "${currentUser.role}" is not permitted to open Business Analytics (F1).`);
        }
      } else if (e.key === 'F2') {
        e.preventDefault();
        if (canAccessSection('masters', 'Item Master (F2)')) {
          setCurrentSection('masters');
          setMasterSubView('item_creation');
        }
      } else if (e.key === 'F3') {
        e.preventDefault();
        if (canAccessSection('masters', 'Barcode Studio (F3)')) {
          setCurrentSection('masters');
          setMasterSubView('barcode');
        }
      } else if (e.key === 'F4') {
        e.preventDefault();
        if (canAccessSection('transactions', 'Sales Invoice (F4)')) {
          setCurrentSection('transactions');
          setTransSubView('sales_invoice');
        }
      } else if (e.key === 'F5') {
        e.preventDefault();
        if (canAccessSection('transactions', 'Purchase Entry (F5)')) {
          setCurrentSection('transactions');
          setTransSubView('purchase');
        }
      } else if (e.key === 'F6') {
        e.preventDefault();
        if (canAccessSection('transactions', 'Refinery In (F6)')) {
          setCurrentSection('transactions');
          setTransSubView('refinery_in');
        }
      } else if (e.key === 'F7') {
        e.preventDefault();
        if (canAccessSection('transactions', 'Order Booking (F7)')) {
          setCurrentSection('transactions');
          setTransSubView('new_order');
        }
      } else if (e.key === 'F8') {
        e.preventDefault();
        if (canAccessSection('accounts', 'Account Display (F8)')) {
          setCurrentSection('accounts');
          setAccSubView('account_display');
        }
      } else if (e.key === 'F9') {
        e.preventDefault();
        if (canAccessSection('stock', 'Stock Report (F9)')) {
          setCurrentSection('stock');
          setStockSubView('stock_report');
        }
      } else if (e.key === 'F10') {
        e.preventDefault();
        if (canAccessSection('accounts', 'Day Book (F10)')) {
          setCurrentSection('accounts');
          setAccSubView('day_book');
        }
      } else if (e.key === 'F11') {
        e.preventDefault();
        if (canAccessSection('accounts', 'Book Display (F11)')) {
          setCurrentSection('accounts');
          setAccSubView('book_display');
        }
      } else if (e.key === 'F12') {
        e.preventDefault();
        if (canAccessSection('backup', 'Database Backup (F12)')) {
          setCurrentSection('backup');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentUser]);

  // Quick Action Router from Card clicks (RBAC Enforced)
  const handleQuickAction = (actionId: string) => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    const isBranchLocked = Boolean(
      currentUser &&
      (currentUser.role === 'Cashier' || currentUser.role === 'Karagir' || currentUser.role === 'Vendor') &&
      currentUser.branchId &&
      currentUser.branchId !== 'all'
    );
    switch (actionId) {
      case 'item_creation':
        if (!canPerformModuleAction('item_creation', 'view', 'Item Creation')) return;
        setCurrentSection('masters');
        setMasterSubView('item_creation');
        break;
      case 'barcode':
        if (!canPerformModuleAction('barcode', 'view', 'Barcode Studio')) return;
        setCurrentSection('masters');
        setMasterSubView('barcode');
        break;
      case 'sales_invoice':
        if (!canPerformModuleAction('sales', 'view', 'Sales Invoice')) return;
        setCurrentSection('transactions');
        setTransSubView('sales_invoice');
        break;
      case 'purchase':
        if (!canPerformModuleAction('purchase', 'view', 'Purchase Invoice')) return;
        setCurrentSection('transactions');
        setTransSubView('purchase');
        break;
      case 'refinery_in':
        if (!canPerformModuleAction('refinery', 'view', 'Refinery In')) return;
        setCurrentSection('transactions');
        setTransSubView('refinery_in');
        break;
      case 'new_order':
        if (!canPerformModuleAction('order_booking', 'view', 'Order Booking')) return;
        setCurrentSection('transactions');
        setTransSubView('new_order');
        break;
      case 'account_display':
        if (!canAccessSection('accounts', 'Account Display')) return;
        setCurrentSection('accounts');
        setAccSubView('account_display');
        break;
      case 'stock_report':
        if (!canAccessSection('stock', 'Stock Report')) return;
        setCurrentSection('stock');
        setStockSubView('stock_report');
        break;
      case 'stock_refill':
        if (!canAccessSection('stock', 'Stock Refill')) return;
        setCurrentSection('stock');
        setStockSubView('stock_refill');
        break;
      case 'catalogue':
        if (!canAccessSection('catalogue', 'Digital Catalogue')) return;
        setCurrentSection('stock');
        setStockSubView('catalogue');
        break;
      case 'day_book':
        if (!canAccessSection('accounts', 'Day Book')) return;
        setCurrentSection('accounts');
        setAccSubView('day_book');
        break;
      case 'debtors':
        if (!canAccessSection('accounts', 'Book Display & Debtors')) return;
        setCurrentSection('accounts');
        setAccSubView('book_display');
        break;
      case 'ac_master':
      case 'account_master':
        if (!canAccessSection('masters', 'Account Master')) return;
        setCurrentSection('masters');
        setMasterSubView('account_master');
        break;
      case 'customer_master':
        if (!canAccessSection('masters', 'Customer Master')) return;
        setCurrentSection('masters');
        setMasterSubView('customer_master');
        break;
      case 'vendor_master':
        if (!canAccessSection('masters', 'Vendor Master')) return;
        setCurrentSection('masters');
        setMasterSubView('vendor_master');
        break;
      case 'karagir_master':
        if (!canAccessSection('masters', 'Karagir Master')) return;
        setCurrentSection('masters');
        setMasterSubView('karagir_master');
        break;
      case 'audit':
        if (!canAccessSection('stock', 'Vault Inventory')) return;
        setCurrentSection('stock');
        setStockSubView('stock_report');
        break;
      case 'reports':
        if (!canAccessSection('reports', 'MIS Reports')) return;
        setCurrentSection('accounts');
        setAccSubView('day_book');
        break;
      case 'branches':
      case 'branches_all':
        if (!canAccessSection('branches', 'Branches Hub')) return;
        if (actionId === 'branches_all' && !isBranchLocked) setSelectedBranch('all');
        setCurrentSection('branches');
        break;
      case 'branches_wise':
        if (!canAccessSection('branches', 'Branch-Wise View')) return;
        if (!isBranchLocked && selectedBranch === 'all' && branches.length > 0) {
          setSelectedBranch(branches[0].id);
        }
        setCurrentSection('branches');
        break;
      case 'gold_scheme':
        if (!canAccessSection('gold_scheme', 'Gold Scheme')) return;
        setCurrentSection('gold_scheme');
        break;
      case 'messenger':
        if (!canAccessSection('messenger', 'Messenger')) return;
        setCurrentSection('messenger');
        break;
      case 'teams_chat':
        if (!canAccessSection('messenger', 'Teams Chat')) return;
        setMessengerInitialChannelId('general::shop_partners');
        setCurrentSection('messenger');
        break;
      case 'add_branch':
        if (!canAccessSection('branches', 'Add New Branch')) return;
        setTriggerOpenAddBranch(true);
        setCurrentSection('branches');
        break;
      case 'backup':
      case 'usb_backup':
        if (!canAccessSection('backup', 'Database Backup')) return;
        setCurrentSection('backup');
        break;
      case 'settings':
        if (!canAccessSection('settings', 'System Settings')) return;
        setCurrentSection('settings');
        break;
      case 'field_dictionary':
        if (!canAccessSection('field_dictionary', 'Field Dictionary')) return;
        setCurrentSection('field_dictionary');
        break;
      case 'download_user_guide': {
        const link = document.createElement('a');
        link.href = '/Swarna_ERP_End_to_End_User_Guide.pdf';
        link.download = 'Swarna_ERP_End_to_End_User_Guide.pdf';
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        document.body.appendChild(link);
        link.click();
        link.remove();
        break;
      }
      default:
        setCurrentSection('dashboard');
    }
  };

  // State Mutators with Supabase Cloud Sync
  const handleSaveAccount = (account: AccountMaster) => {
    setAccounts((prev) => {
      const idx = prev.findIndex((a) => a.account_code === account.account_code);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = account;
        return next;
      }
      return [account, ...prev];
    });
    // Async push to Supabase
    cloudService.saveAccount(account);
  };

  const handleDeleteAccount = (code: string) => {
    setAccounts((prev) => prev.filter((a) => a.account_code !== code));
  };

  const handleSaveVendor = (vendor: Vendor) => {
    const fallbackBr = vendor.onboarded_branch_id || activeWriteBranchId;
    const taggedVendor: Vendor = {
      ...vendor,
      tenant_id: vendor.tenant_id || activeTenant.id,
      onboarded_branch_id: fallbackBr,
      onboarded_branch_name:
        vendor.onboarded_branch_name ||
        branches.find((b) => b.id === fallbackBr)?.shortName ||
        branches[0]?.shortName ||
        'Head Office',
      allowed_branch_ids:
        vendor.allowed_branch_ids && vendor.allowed_branch_ids.length > 0
          ? vendor.allowed_branch_ids
          : [fallbackBr],
      portal_access_enabled: vendor.portal_access_enabled !== false,
    };
    setVendors((prev) => {
      const idx = prev.findIndex(
        (v) => v.id === taggedVendor.id || v.vendor_code === taggedVendor.vendor_code
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = taggedVendor;
        return next;
      }
      return [taggedVendor, ...prev];
    });
    // Async push to Supabase
    cloudService.saveVendor(taggedVendor, activeTenant.id);
  };

  const handleDeleteVendor = (id: string) => {
    setVendors((prev) => prev.filter((v) => v.id !== id));
    cloudService.deleteVendor(id);
  };

  const handleSaveKaragir = (karagir: Karagir) => {
    setKaragirs((prev) => {
      const idx = prev.findIndex((k) => k.id === karagir.id || k.karagir_code === karagir.karagir_code);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = karagir;
        return next;
      }
      return [karagir, ...prev];
    });
    // Async push to Supabase
    cloudService.saveKaragir(karagir);
  };

  const handleDeleteKaragir = (id: string) => {
    setKaragirs((prev) => prev.filter((k) => k.id !== id));
    cloudService.deleteKaragir(id);
  };

  const handleSaveCustomer = (customer: CustomerRecord) => {
    const taggedCustomer: CustomerRecord = {
      ...customer,
      branch_id: customer.branch_id || activeWriteBranchId,
    };
    setCustomers((prev) => {
      const idx = prev.findIndex(
        (c) => c.id === taggedCustomer.id || c.customer_code === taggedCustomer.customer_code
      );
      return idx >= 0 ? prev.map((c, i) => (i === idx ? taggedCustomer : c)) : [taggedCustomer, ...prev];
    });
    setDebtors((prev) => upsertCustomerToDebtors(prev, taggedCustomer));
    cloudService.saveCustomer(taggedCustomer);
  };

  const handleDeleteCustomer = (idOrCode: string) => {
    setCustomers((prev) =>
      prev.filter((c) => c.id !== idOrCode && c.customer_code !== idOrCode)
    );
    setDebtors((prev) => prev.filter((d) => d.code !== idOrCode));
    cloudService.deleteCustomer(idOrCode);
  };

  const handleSaveVendorOrder = (po: VendorOrderRecord) => {
    const brId = po.branch_id || activeWriteBranchId;
    const brObj = branches.find((b) => String(b.id) === String(brId));
    const taggedPo: VendorOrderRecord = {
      ...po,
      tenant_id: po.tenant_id || activeTenant.id,
      branch_id: brId,
      branch_name: po.branch_name || brObj?.shortName || brObj?.name || 'Head Office',
      branch_gstin: po.branch_gstin || brObj?.gstin,
      branch_address: po.branch_address || brObj?.address,
    };
    setVendorOrders((prev) => {
      const idx = prev.findIndex((p) => p.id === taggedPo.id);
      return idx >= 0 ? prev.map((p, i) => (i === idx ? taggedPo : p)) : [taggedPo, ...prev];
    });
    cloudService.saveVendorOrder(taggedPo, activeTenant.id);
  };

  const handleKaragirReceiveOrder = (orderId: string) => {
    const nowIso = new Date().toISOString();
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
            ...o,
            status: 'In Progress',
            karagir_assignment: o.karagir_assignment
              ? {
                ...o.karagir_assignment,
                status: 'In Progress',
                karagir_received_at: nowIso,
              }
              : undefined,
          }
          : o
      )
    );
  };

  const handleKaragirSubmitOrder = (
    orderId: string,
    payload: KaragirPortalSubmitPayload
  ) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;
    const nowIso = new Date().toISOString();
    const updatedItems = target.items.map((it, idx) =>
      idx === 0
        ? {
          ...it,
          gross_wt: payload.received_gross_wt,
          net_wt: payload.received_net_wt,
          mkg_amt: payload.making_charges_claimed || it.mkg_amt,
          item_amt: roundTo(
            payload.received_net_wt *
            resolveMetalRate(
              gold22kRate,
              gold24kRate,
              silverRate,
              it.purity || 91.6,
              `${target.header.n5 || ''} ${it.item_name}`
            ) +
            (payload.making_charges_claimed || it.mkg_amt) +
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
          received_gross_wt: payload.received_gross_wt,
          received_net_wt: payload.received_net_wt,
          return_scrap_wt: payload.return_scrap_wt,
          received_date: nowIso.slice(0, 10),
          karagir_submitted_at: nowIso,
          karagir_notes: payload.notes,
          claimed_making_charges: payload.making_charges_claimed,
        }
        : undefined,
      status: 'Ready',
    };
    handleSaveOrder(updated);
    handleReceiveFinishedOrder(updated, true);
  };

  const handleSaveOrder = (order: NewOrderBookingRecord) => {
    const taggedOrder: NewOrderBookingRecord = {
      ...order,
      tenant_id: order.tenant_id || activeTenant.id,
      branch_id: order.branch_id || activeWriteBranchId,
    };
    const isNewOrder = !orders.some((o) => o.id === taggedOrder.id);
    setOrders((prev) => {
      const idx = prev.findIndex((o) => o.id === taggedOrder.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = taggedOrder;
        return next;
      }
      return [taggedOrder, ...prev];
    });

    if (isNewOrder) {
      const effects = buildOrderAdvanceEffects(taggedOrder);
      if (effects.dayBookEntry) {
        setDaybook((prev) => [effects.dayBookEntry!, ...prev]);
        setDaybookSummary((prev) => ({
          ...prev,
          total_cash_closing: roundTo(prev.total_cash_closing + effects.cashDelta, 2),
          bank_closing: roundTo(prev.bank_closing + effects.bankDelta, 2),
        }));
      }
      if (effects.debitEntries.length > 0) {
        setDebitEntries((prev) => [...effects.debitEntries, ...prev]);
      }
      if (effects.creditEntries.length > 0) {
        setCreditEntries((prev) => [...effects.creditEntries, ...prev]);
      }
      if (effects.accountPostings.length > 0) {
        setAccounts((prev) => {
          let next = prev;
          effects.accountPostings.forEach((p) => {
            next = upsertAccountBalance(next, {
              code: p.code,
              name: p.name,
              type: p.type,
              group: p.group,
              delta: p.delta,
              defaultSide: p.side,
            });
          });
          return next;
        });
      }

      // Ensure customer exists in Master without double-charging unbilled order balance onto Debtors
      const existingCust = customers.find(
        (c) =>
          c.customer_name.toLowerCase() === order.header.customer_n.trim().toLowerCase() ||
          (order.header.ph_no && c.phone === order.header.ph_no)
      );
      if (!existingCust && order.header.customer_n.trim()) {
        const newCust: CustomerRecord = {
          id: `cust-${Date.now()}`,
          tenant_id: activeTenant.id,
          customer_code: `CUST-${String(customers.length + 101).padStart(3, '0')}`,
          customer_name: order.header.customer_n.trim(),
          phone: order.header.ph_no || '',
          city: (order.header.state || 'Mumbai').split(' ')[0],
          state: order.header.state || 'Maharashtra (27)',
          opening_balance: 0,
          balance_type: 'Dr',
          pending_wt: 0,
          status: 'Active',
          created_at: new Date().toISOString(),
        };
        handleSaveCustomer(newCust);
      }
    }

    cloudService.saveOrder(taggedOrder);
  };

  const handleReceiveFinishedOrder = (
    order: NewOrderBookingRecord,
    addToStock: boolean
  ) => {
    if (addToStock && order.items.length > 0) {
      const primary = order.items[0];
      const cat = inferMetalCategory(primary.item_name, order.header.n5);
      const effPurity = primary.purity || (cat === 'Silver' ? 99.9 : 91.6);
      const unitRate = resolveMetalRate(
        gold22kRate,
        gold24kRate,
        silverRate,
        effPurity,
        `${cat} ${primary.item_name}`
      );
      const tagNo = `ORD-${order.order_no.slice(-4)}`;
      const finWt = roundTo((primary.net_wt * effPurity) / 100, 3);
      const val = roundTo(primary.net_wt * unitRate + (primary.mkg_amt || 0) + (primary.stone_amt || 0), 2);
      const finishedStock: StockItem = {
        id: `stk-ord-${order.id}`,
        branch_id: order.branch_id || activeWriteBranchId,
        item_name: primary.item_name,
        category: cat,
        qty: primary.qty || 1,
        gross_wt: primary.gross_wt,
        net_wt: primary.net_wt,
        purity: effPurity,
        fine_wt: finWt,
        rate_per_gm: unitRate,
        total_value: val,
        is_urd: false,
        is_loose: false,
        tag_no: tagNo,
        huid: cat === 'Silver' ? 'BIS925' : effPurity <= 76 ? 'BIS750' : 'BIS916',
      };
      setStockItems((prev) => {
        const filtered = prev.filter((s) => s.id !== finishedStock.id);
        return [finishedStock, ...filtered];
      });
      cloudService.saveStockItem(finishedStock);
    }

    // Post making charges credit entry if karagir/vendor fee recorded
    const mkgPayable = order.items[0]?.mkg_amt || 0;
    if (order.assigned_karagir && mkgPayable > 0) {
      setCreditEntries((prev) => [
        {
          date: new Date().toISOString().split('T')[0],
          particulars: `Jobwork Making - ${order.assigned_karagir} (${order.order_no})`,
          v_no: order.order_no,
          rs: roundTo(mkgPayable, 2),
        },
        ...prev,
      ]);
    }
  };

  const handleDeleteOrder = (id: string) => {
    setOrders((prev) => prev.filter((o) => o.id !== id));
  };

  const handleSavePurchase = (record: PurchaseRecord, linkedPoId?: string) => {
    const taggedRecord: PurchaseRecord = {
      ...record,
      tenant_id: record.tenant_id || activeTenant.id,
      branch_id: record.branch_id || activeWriteBranchId,
    };
    setPurchases((prev) => [taggedRecord, ...prev]);

    const effects = buildPurchaseAccountingEffects(taggedRecord, gold22kRate);
    const barteredStockId = taggedRecord.payment.metal_provided?.stock_id;
    const barteredNetWt = taggedRecord.payment.metal_provided?.net_wt || 0;
    setStockItems((prev) => {
      const updatedExisting =
        barteredStockId && barteredNetWt > 0
          ? prev
            .map((st) => {
              if (st.id !== barteredStockId) return st;
              const remNet = roundTo(Math.max(0, (st.net_wt || 0) - barteredNetWt), 3);
              const remGross = roundTo(Math.max(0, (st.gross_wt || 0) - barteredNetWt), 3);
              const purityFrac = (st.purity || 91.6) / 100;
              return {
                ...st,
                qty: remNet <= 0.001 ? 0 : st.qty,
                net_wt: remNet,
                gross_wt: remGross,
                fine_wt: roundTo(remNet * purityFrac, 3),
                total_value: roundTo(remNet * (st.rate_per_gm || 0), 2),
              };
            })
            .filter((st) => (st.qty ?? 1) > 0 && (st.net_wt ?? 0) > 0.001)
          : prev;
      return [...effects.newStockEntries, ...updatedExisting];
    });

    if (effects.dayBookEntry) {
      setDaybook((prev) => [effects.dayBookEntry!, ...prev]);
      setDaybookSummary((prev) => ({
        ...prev,
        total_cash_closing: roundTo(prev.total_cash_closing + effects.cashDelta, 2),
        bank_closing: roundTo(prev.bank_closing + effects.bankDelta, 2),
      }));
    }
    if (effects.debitEntries.length > 0) {
      setDebitEntries((prev) => [...effects.debitEntries, ...prev]);
    }
    if (effects.creditEntries.length > 0) {
      setCreditEntries((prev) => [...effects.creditEntries, ...prev]);
    }
    if (effects.gstEntry) {
      setGstLedger((prev) => [effects.gstEntry!, ...prev]);
    }
    if (effects.accountPostings.length > 0) {
      setAccounts((prev) => {
        let next = prev;
        effects.accountPostings.forEach((p) => {
          next = upsertAccountBalance(next, {
            code: p.code,
            name: p.name,
            type: p.type,
            group: p.group,
            delta: p.delta,
            defaultSide: p.side,
          });
        });
        return next;
      });
    }
    const billAmt = taggedRecord.payment.bill_amount || 0;
    const unpaidAmt = taggedRecord.payment.net_balance ?? 0;
    const creditFrac = billAmt > 0 && unpaidAmt > 0.5 ? Math.min(1, unpaidAmt / billAmt) : 0;
    const hasExplicitDelta =
      taggedRecord.payment.vendor_gold_wt_delta !== undefined ||
      taggedRecord.payment.vendor_silver_wt_delta !== undefined;
    const goldFineAdded = hasExplicitDelta
      ? roundTo(taggedRecord.payment.vendor_gold_wt_delta || 0, 3)
      : roundTo(
        taggedRecord.items
          .filter((it) => !it.trans_type.toLowerCase().includes('silver'))
          .reduce((s, it) => s + (Number(it.fin_plus_wastage) || 0), 0) * creditFrac,
        3
      );
    const silverFineAdded = hasExplicitDelta
      ? roundTo(taggedRecord.payment.vendor_silver_wt_delta || 0, 3)
      : roundTo(
        taggedRecord.items
          .filter((it) => it.trans_type.toLowerCase().includes('silver'))
          .reduce((s, it) => s + (Number(it.fin_plus_wastage) || 0), 0) * creditFrac,
        3
      );
    setVendors((prev) =>
      applyVendorBalanceDelta(
        prev,
        taggedRecord.header.supplier_name,
        unpaidAmt,
        goldFineAdded !== 0 || silverFineAdded !== 0
          ? { goldFineGm: goldFineAdded, silverFineGm: silverFineAdded }
          : undefined
      )
    );

    if (linkedPoId) {
      let matchedPo: VendorOrderRecord | undefined;
      setVendorOrders((prev) =>
        prev.map((po) => {
          if (po.id !== linkedPoId) return po;
          matchedPo = {
            ...po,
            status: 'Received (Billed)',
            linked_purchase_invoice_no: record.header.invoice_no,
          };
          cloudService.saveVendorOrder(matchedPo, activeTenant.id);
          return matchedPo;
        })
      );
      setVendorLowStockNotifications((prev) => {
        const now = new Date().toISOString();
        const next = prev.map((n) => {
          const matchesSupplier =
            n.vendor_name.trim().toLowerCase() === record.header.supplier_name.trim().toLowerCase();
          const matchesItem = record.items.some(
            (it) => it.item_name.trim().toLowerCase() === n.item_name.trim().toLowerCase()
          );
          const matchesPoBranch = !matchedPo?.branch_id || !n.branch_id || matchedPo.branch_id === n.branch_id;
          if (matchesSupplier && matchesItem && matchesPoBranch && n.status !== 'Resolved') {
            return { ...n, status: 'Resolved' as const, updated_at: now };
          }
          return n;
        });
        localDb.saveTable('erp_vendor_low_stock_notifications', next);
        return next;
      });
    }

    cloudService.savePurchase(taggedRecord, activeTenant.id);
    effects.newStockEntries.forEach((stk) => cloudService.saveStockItem(stk, activeTenant.id));
  };

  const handleSaveSale = (sale: SalesInvoiceRecord) => {
    const taggedSale: SalesInvoiceRecord = {
      ...sale,
      tenant_id: sale.tenant_id || activeTenant.id,
      branch_id: sale.branch_id || activeWriteBranchId,
    };
    setSalesInvoices((prev) => [taggedSale, ...prev]);
    const effects = buildSaleAccountingEffects(taggedSale, stockItems, refillItems);

    setStockItems(effects.updatedStock);
    setRefillItems(effects.updatedRefills);
    if (effects.dayBookEntry) {
      setDaybook((prev) => [effects.dayBookEntry!, ...prev]);
      setDaybookSummary((prev) => ({
        ...prev,
        total_cash_closing: roundTo(prev.total_cash_closing + effects.cashDelta, 2),
        bank_closing: roundTo(prev.bank_closing + effects.bankDelta, 2),
      }));
    }
    if (effects.debitEntries.length > 0) {
      setDebitEntries((prev) => [...effects.debitEntries, ...prev]);
    }
    if (effects.creditEntries.length > 0) {
      setCreditEntries((prev) => [...effects.creditEntries, ...prev]);
    }
    if (effects.gstEntry) {
      setGstLedger((prev) => [effects.gstEntry!, ...prev]);
    }
    if (effects.accountPostings.length > 0) {
      setAccounts((prev) => {
        let next = prev;
        effects.accountPostings.forEach((p) => {
          next = upsertAccountBalance(next, {
            code: p.code,
            name: p.name,
            type: p.type,
            group: p.group,
            delta: p.delta,
            defaultSide: p.side,
          });
        });
        return next;
      });
    }

    // Keep Debtors & Customer Master synchronized across ALL non-walk-in sales (Credit, Paid, or URD Overpayment)
    if (taggedSale.customer_name && taggedSale.customer_name !== 'Walk-in Customer') {
      const rawSettled = roundTo(
        taggedSale.cash_received +
        taggedSale.bank_received +
        taggedSale.urd_amount +
        taggedSale.order_advance_adjusted,
        2
      );
      const excessCredit = roundTo(Math.max(0, rawSettled - taggedSale.total_bill), 2);
      const appliedTowardBill = roundTo(Math.min(rawSettled, taggedSale.total_bill), 2);
      const targetName = taggedSale.customer_name.trim().toLowerCase();
      const targetCode = taggedSale.customer_code;

      let updatedBalanceAfterSale = roundTo(Math.max(0, taggedSale.net_due - excessCredit), 2);
      setDebtors((prev) => {
        const idx = prev.findIndex(
          (d) =>
            (targetCode && d.code === targetCode) ||
            d.customer_name.trim().toLowerCase() === targetName
        );
        if (idx >= 0) {
          const cur = prev[idx];
          updatedBalanceAfterSale = Math.max(
            0,
            roundTo((cur.balance || 0) + (taggedSale.net_due || 0) - excessCredit, 2)
          );
          return prev.map((d, i) =>
            i === idx
              ? {
                ...d,
                tot_amt_inc_opening: roundTo((d.tot_amt_inc_opening || 0) + taggedSale.total_bill, 2),
                received_amt: roundTo((d.received_amt || 0) + appliedTowardBill + excessCredit, 2),
                balance: updatedBalanceAfterSale,
              }
              : d
          );
        }
        return [
          ...prev,
          {
            sr_no: prev.length + 1,
            code: targetCode || `CUST-${prev.length + 1}`,
            customer_name: taggedSale.customer_name.trim(),
            opening_bal: 0,
            tot_amt_inc_opening: roundTo(taggedSale.total_bill, 2),
            received_amt: roundTo(appliedTowardBill + excessCredit, 2),
            balance: updatedBalanceAfterSale,
            pending_wt: 0,
            phone: taggedSale.customer_phone || '',
            branch_id: taggedSale.branch_id,
          },
        ];
      });

      setCustomers((prev) =>
        prev.map((c) => {
          if (
            !(
              (targetCode && c.customer_code === targetCode) ||
              c.customer_name.trim().toLowerCase() === targetName
            )
          ) {
            return c;
          }
          const nextCustBal = Math.max(
            0,
            roundTo((c.opening_balance || 0) + (taggedSale.net_due || 0) - excessCredit, 2)
          );
          const nextCust = { ...c, opening_balance: nextCustBal };
          cloudService.saveCustomer(nextCust);
          return nextCust;
        })
      );
    }

    // Mark linked customer order as Delivered
    if (taggedSale.linked_order_id) {
      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== taggedSale.linked_order_id) return o;
          const nextOrd = { ...o, status: 'Delivered' as const };
          cloudService.saveOrder(nextOrd);
          return nextOrd;
        })
      );
    }
  };

  const handleSaveReturn = (ret: ReturnRecord) => {
    const taggedRet: ReturnRecord = {
      ...ret,
      branch_id: ret.branch_id || activeWriteBranchId,
    };
    setReturns((prev) => [taggedRet, ...prev]);

    const effects =
      taggedRet.return_type === 'Sales Return'
        ? buildSalesReturnEffects(taggedRet, stockItems, gold22kRate)
        : buildPurchaseReturnEffects(taggedRet, stockItems);

    setStockItems(effects.updatedStock);
    setDaybook((prev) => [effects.dayBookEntry, ...prev]);
    setDaybookSummary((prev) => ({
      ...prev,
      total_cash_closing: roundTo(prev.total_cash_closing + effects.cashDelta, 2),
      bank_closing: roundTo(prev.bank_closing + effects.bankDelta, 2),
    }));
    if (effects.debitEntries.length > 0) {
      setDebitEntries((prev) => [...effects.debitEntries, ...prev]);
    }
    if (effects.creditEntries.length > 0) {
      setCreditEntries((prev) => [...effects.creditEntries, ...prev]);
    }
    if (effects.gstEntry) {
      setGstLedger((prev) => [effects.gstEntry!, ...prev]);
    }

    if (
      taggedRet.return_type === 'Sales Return' &&
      taggedRet.refund_mode === 'Ledger Adjustment' &&
      taggedRet.party_name
    ) {
      const retName = taggedRet.party_name.trim().toLowerCase();
      setDebtors((prev) =>
        prev.map((d) =>
          d.customer_name.trim().toLowerCase() === retName
            ? {
              ...d,
              received_amt: roundTo((d.received_amt || 0) + taggedRet.total_amount, 2),
              balance: Math.max(0, roundTo(d.balance - taggedRet.total_amount, 2)),
            }
            : d
        )
      );
      setCustomers((prev) =>
        prev.map((c) => {
          if (c.customer_name.trim().toLowerCase() !== retName) return c;
          const updatedC = {
            ...c,
            opening_balance: Math.max(0, roundTo((c.opening_balance || 0) - taggedRet.total_amount, 2)),
          };
          cloudService.saveCustomer(updatedC);
          return updatedC;
        })
      );
    } else if (
      taggedRet.return_type === 'Purchase Return' &&
      taggedRet.refund_mode === 'Ledger Adjustment' &&
      taggedRet.party_name
    ) {
      setVendors((prev) =>
        applyVendorBalanceDelta(prev, taggedRet.party_name, -taggedRet.total_amount)
      );
    }
  };

  const handleSaveRefinery = (record: RefineryRecord) => {
    const taggedRecord: RefineryRecord = {
      ...record,
      branch_id: record.branch_id || activeWriteBranchId,
    };
    setRefineries((prev) => [taggedRecord, ...prev]);
    const effects = buildRefineryAccountingEffects(taggedRecord, gold24kRate, stockItems);
    setStockItems(effects.updatedStock);
    cloudService.saveStockItem(effects.recoveredBullionStock);
    if (effects.dayBookEntry) {
      setDaybook((prev) => [effects.dayBookEntry!, ...prev]);
      setDaybookSummary((prev) => ({
        ...prev,
        total_cash_closing: roundTo(prev.total_cash_closing + effects.cashDelta, 2),
        bank_closing: roundTo(prev.bank_closing + effects.bankDelta, 2),
      }));
    }
    if (effects.gstEntry) {
      setGstLedger((prev) => [effects.gstEntry!, ...prev]);
    }
    if (effects.debitEntries.length > 0) {
      setDebitEntries((prev) => [...effects.debitEntries, ...prev]);
    }
    if (effects.creditEntries.length > 0) {
      setCreditEntries((prev) => [...effects.creditEntries, ...prev]);
    }
    if (effects.accountPostings.length > 0) {
      setAccounts((prev) => {
        let next = prev;
        effects.accountPostings.forEach((p) => {
          next = upsertAccountBalance(next, {
            code: p.code,
            name: p.name,
            type: p.type,
            group: p.group,
            delta: p.delta,
            defaultSide: p.side,
          });
        });
        return next;
      });
    }
  };

  const handleRecordDebtorReceipt = (payload: {
    customerCode: string;
    customerName: string;
    cashReceived: number;
    bankReceived: number;
    branchId?: string;
    note?: string;
  }) => {
    const fx = buildCustomerReceiptEffects({
      ...payload,
      branchId: payload.branchId || activeWriteBranchId,
    });
    if (fx.totalReceived <= 0) return;
    setDaybook((prev) => [fx.dayBookEntry, ...prev]);
    setDaybookSummary((prev) => ({
      ...prev,
      total_cash_closing: roundTo(prev.total_cash_closing + fx.cashDelta, 2),
      bank_closing: roundTo(prev.bank_closing + fx.bankDelta, 2),
    }));
    setDebitEntries((prev) => [...fx.debitEntries, ...prev]);
    setCreditEntries((prev) => [...fx.creditEntries, ...prev]);
    setAccounts((prev) => {
      let next = prev;
      fx.accountPostings.forEach((p) => {
        next = upsertAccountBalance(next, {
          code: p.code,
          name: p.name,
          type: p.type,
          group: p.group,
          delta: p.delta,
          defaultSide: p.side,
        });
      });
      return next;
    });
    const normName = payload.customerName.trim().toLowerCase();
    setDebtors((prev) =>
      prev.map((d) =>
        d.code === payload.customerCode || d.customer_name.trim().toLowerCase() === normName
          ? {
            ...d,
            received_amt: roundTo((d.received_amt || 0) + fx.totalReceived, 2),
            balance: Math.max(0, roundTo((d.balance || 0) - fx.totalReceived, 2)),
          }
          : d
      )
    );
    setCustomers((prev) =>
      prev.map((c) => {
        if (c.customer_code !== payload.customerCode && c.customer_name.trim().toLowerCase() !== normName) {
          return c;
        }
        const updatedC = {
          ...c,
          opening_balance: Math.max(0, roundTo((c.opening_balance || 0) - fx.totalReceived, 2)),
        };
        cloudService.saveCustomer(updatedC);
        return updatedC;
      })
    );
  };

  const handleRecordVendorPayment = (payload: {
    vendorCode: string;
    vendorName: string;
    cashPaid: number;
    bankPaid: number;
    goldFinePaidGm?: number;
    silverFinePaidGm?: number;
    branchId?: string;
    note?: string;
  }) => {
    const fx = buildVendorPaymentEffects({
      ...payload,
      branchId: payload.branchId || activeWriteBranchId,
    });
    if (fx.totalPaid > 0) {
      setDaybook((prev) => [fx.dayBookEntry, ...prev]);
      setDaybookSummary((prev) => ({
        ...prev,
        total_cash_closing: roundTo(prev.total_cash_closing + fx.cashDelta, 2),
        bank_closing: roundTo(prev.bank_closing + fx.bankDelta, 2),
      }));
      setDebitEntries((prev) => [...fx.debitEntries, ...prev]);
      setCreditEntries((prev) => [...fx.creditEntries, ...prev]);
      setAccounts((prev) => {
        let next = prev;
        fx.accountPostings.forEach((p) => {
          next = upsertAccountBalance(next, {
            code: p.code,
            name: p.name,
            type: p.type,
            group: p.group,
            delta: p.delta,
            defaultSide: p.side,
          });
        });
        return next;
      });
    }
    const gPaid = roundTo(Math.max(0, payload.goldFinePaidGm || 0), 3);
    const sPaid = roundTo(Math.max(0, payload.silverFinePaidGm || 0), 3);
    setVendors((prev) =>
      applyVendorBalanceDelta(
        prev,
        payload.vendorName,
        -fx.totalPaid,
        gPaid > 0 || sPaid > 0 ? { goldFineGm: -gPaid, silverFineGm: -sPaid } : undefined
      )
    );
  };

  const handleRecordSchemeInstallment = (payload: {
    memberName: string;
    memberNo: string;
    schemeName: string;
    amount: number;
    lateFee: number;
    paymentMode: 'Cash' | 'UPI' | 'Bank' | 'Card';
  }) => {
    const fx = buildSchemeInstallmentEffects({
      ...payload,
      branchId: activeWriteBranchId,
    });
    if (fx.totalCollected <= 0) return;
    setDaybook((prev) => [fx.dayBookEntry, ...prev]);
    setDaybookSummary((prev) => ({
      ...prev,
      total_cash_closing: roundTo(prev.total_cash_closing + fx.cashDelta, 2),
      bank_closing: roundTo(prev.bank_closing + fx.bankDelta, 2),
    }));
    setDebitEntries((prev) => [...fx.debitEntries, ...prev]);
    setCreditEntries((prev) => [...fx.creditEntries, ...prev]);
    setAccounts((prev) => {
      let next = prev;
      fx.accountPostings.forEach((p) => {
        next = upsertAccountBalance(next, {
          code: p.code,
          name: p.name,
          type: p.type,
          group: p.group,
          delta: p.delta,
          defaultSide: p.side,
        });
      });
      return next;
    });
  };

  const handleAddItemToStock = (item: StockItem) => {
    if (currentUser && !canPerformModuleAction('item_creation', 'add', 'Add Item / Stock')) return;
    const taggedItem: StockItem = { ...item, branch_id: item.branch_id || activeWriteBranchId };
    setStockItems((prev) => [taggedItem, ...prev]);
    // Async push to Supabase
    cloudService.saveStockItem(taggedItem, activeTenant.id);
  };

  const handleUpdateItemInStock = (item: StockItem) => {
    if (currentUser && !canPerformModuleAction('item_creation', 'edit', 'Modify Item / Stock')) return;
    const taggedItem: StockItem = { ...item, branch_id: item.branch_id || activeWriteBranchId };
    setStockItems((prev) => {
      const exists = prev.some((s) => s.id === taggedItem.id);
      return exists ? prev.map((s) => (s.id === taggedItem.id ? taggedItem : s)) : [taggedItem, ...prev];
    });
    cloudService.saveStockItem(taggedItem, activeTenant.id);
  };

  const handleDeleteItemFromStock = (id: string) => {
    if (currentUser && !canPerformModuleAction('item_creation', 'delete', 'Delete Item / Stock')) return;
    setStockItems((prev) => prev.filter((s) => s.id !== id));
    cloudService.deleteStockItem(id, activeTenant.id);
  };

  const handleSaveBarcodeBatch = (
    newTaggedItems: StockItem[],
    replacedLooseIds: string[] = [],
    looseDeductions: {
      stockId: string;
      qtyDeducted: number;
      grossDeducted: number;
      netDeducted: number;
    }[] = []
  ) => {
    const taggedBatch = newTaggedItems.map((stk) => ({
      ...stk,
      branch_id: stk.branch_id || activeWriteBranchId,
    }));
    const dedMap = new Map(looseDeductions.map((d) => [d.stockId, d]));
    setStockItems((prev) => {
      const updatedLoose = prev
        .map((s) => {
          if (replacedLooseIds.includes(s.id)) return null;
          const ded = dedMap.get(s.id);
          if (!ded) return s;
          const nextQty = Math.max(0, (s.qty || 0) - ded.qtyDeducted);
          const nextGross = Number(Math.max(0, (s.gross_wt || 0) - ded.grossDeducted).toFixed(3));
          const nextNet = Number(Math.max(0, (s.net_wt || 0) - ded.netDeducted).toFixed(3));
          if (nextQty <= 0 && nextNet <= 0.001) return null;
          const nextFine = Number(((nextNet * (s.purity || 91.6)) / 100).toFixed(3));
          const updated: StockItem = {
            ...s,
            qty: Math.max(0, nextQty),
            gross_wt: nextGross,
            net_wt: nextNet,
            fine_wt: nextFine,
            total_value: Math.round(nextNet * (s.rate_per_gm || gold22kRate)),
          };
          cloudService.saveStockItem(updated, activeTenant.id);
          return updated;
        })
        .filter((x): x is StockItem => Boolean(x));
      return [...taggedBatch, ...updatedLoose];
    });
    taggedBatch.forEach((stk) => cloudService.saveStockItem(stk, activeTenant.id));
  };

  const handleUpdateStockItemImage = (stockIdOrTagNo: string, imageUrl: string | undefined) => {
    setStockItems((prev) =>
      prev.map((s) => {
        if (s.id === stockIdOrTagNo || (s.tag_no && s.tag_no === stockIdOrTagNo)) {
          const updated = { ...s, image_url: imageUrl };
          cloudService.saveStockItem(updated, activeTenant.id);
          return updated;
        }
        return s;
      })
    );
  };

  const handleAddDayBookEntry = (entry: DayBookEntry) => {
    const taggedEntry: DayBookEntry = { ...entry, branch_id: entry.branch_id || activeWriteBranchId };
    setDaybook((prev) => [taggedEntry, ...prev]);
    cloudService.saveDayBookEntry(taggedEntry);
  };

  const handleSaveBranch = (branch: BranchInfo, isNew: boolean) => {
    const rawId = String(branch.id || '').trim() || `br-${Date.now().toString().slice(-4)}`;
    const prefix = `${activeTenant.slug}_`;
    const scopedId = isNew && !rawId.startsWith(prefix) ? `${prefix}${rawId}` : rawId;
    const taggedBranch: BranchInfo = {
      ...branch,
      id: scopedId,
      tenant_id: branch.tenant_id || activeTenant.id,
    };
    setBranches((prev) => {
      const idx = prev.findIndex((b) => String(b.id) === String(taggedBranch.id));
      if (idx >= 0 && !isNew) {
        return prev.map((b, i) => (i === idx ? taggedBranch : b));
      }
      return [...prev, taggedBranch];
    });
    cloudService.saveBranchWithResult(taggedBranch, activeTenant.id);
    if (isNew) {
      const newBranchSeqs = buildDefaultBranchSequences(activeTenant.id, [taggedBranch]);
      newBranchSeqs.forEach((seq) => {
        updateSequenceConfig(seq, activeTenant.id);
        cloudService.saveSequenceWithResult(seq, activeTenant.id);
      });
      const newCatalogue = buildTenantCatalogues(activeTenant, [taggedBranch])[0];
      if (newCatalogue) {
        setShopCatalogues((prev) =>
          prev.some((s) => s.shopId === newCatalogue.shopId) ? prev : [...prev, newCatalogue]
        );
      }
    }
  };

  const handleSendPartnerMessage = (msg: PartnerChatMessage) => {
    const taggedMsg: PartnerChatMessage = {
      ...msg,
      tenant_id: msg.tenant_id || activeTenant.id,
    };
    setPartnerMessages((prev) => {
      const next = [...prev, taggedMsg];
      localDb.saveTable('erp_partner_chats', next);
      return next;
    });
    cloudService.savePartnerChat(taggedMsg, activeTenant.id);
  };

  const handleMarkPartnerChannelRead = (channelId: string, viewerRole: PartnerChatRole) => {
    setPartnerMessages((prev) => {
      let changed = false;
      const next = prev.map((m) => {
        if (m.channel_id !== channelId) return m;
        if (viewerRole === 'Shop' && !m.read_by_shop) {
          changed = true;
          const upd = { ...m, read_by_shop: true };
          cloudService.savePartnerChat(upd, activeTenant.id);
          return upd;
        }
        if (viewerRole === 'Vendor' && !m.read_by_vendor) {
          changed = true;
          const upd = { ...m, read_by_vendor: true };
          cloudService.savePartnerChat(upd, activeTenant.id);
          return upd;
        }
        if (viewerRole === 'Karagir' && !m.read_by_karagir) {
          changed = true;
          const upd = { ...m, read_by_karagir: true };
          cloudService.savePartnerChat(upd, activeTenant.id);
          return upd;
        }
        return m;
      });
      if (!changed) return prev;
      localDb.saveTable('erp_partner_chats', next);
      return next;
    });
  };

  const handleTriggerBackup = (media: BackupMediaOption) => {
    setBackupStatus((prev) =>
      prev.map((s) =>
        s.media === media
          ? {
            ...s,
            last_backup: 'Just now',
            backup_date: new Date().toISOString().replace('T', ' ').slice(0, 19),
            backup_status: 'Success',
          }
          : s
      )
    );
  };

  const handleRestoreBackup = (media: BackupMediaOption, snapshot?: DatabaseExportPayload | null) => {
    if (snapshot?.tables) {
      const t = snapshot.tables;
      if (Array.isArray(t.erp_accounts)) {
        db.accounts.saveAll(t.erp_accounts);
        setAccounts(t.erp_accounts);
      }
      if (Array.isArray(t.erp_customers)) {
        db.customers.saveAll(t.erp_customers);
        setCustomers(t.erp_customers);
      }
      if (Array.isArray(t.erp_vendors)) {
        db.vendors.saveAll(t.erp_vendors);
        setVendors(t.erp_vendors);
      }
      if (Array.isArray(t.erp_karagirs)) {
        db.karagirs.saveAll(t.erp_karagirs);
        setKaragirs(t.erp_karagirs);
      }
      if (Array.isArray(t.erp_orders)) {
        db.orders.saveAll(t.erp_orders);
        setOrders(t.erp_orders);
      }
      if (Array.isArray(t.erp_purchases)) {
        db.purchases.saveAll(t.erp_purchases);
        setPurchases(t.erp_purchases);
      }
      if (Array.isArray(t.erp_refineries)) {
        db.refineries.saveAll(t.erp_refineries);
        setRefineries(t.erp_refineries);
      }
      if (Array.isArray(t.erp_daybook)) {
        db.daybook.saveAll(t.erp_daybook);
        setDaybook(t.erp_daybook);
      }
      if (Array.isArray(t.erp_stock)) {
        db.stock.saveAll(t.erp_stock);
        setStockItems(t.erp_stock);
      }
      if (Array.isArray(t.erp_staff_users)) {
        db.staffUsers.saveAll(t.erp_staff_users);
        setStaffUsers(t.erp_staff_users);
      }
    }
    setBackupStatus((prev) =>
      prev.map((s) =>
        s.media === media
          ? {
            ...s,
            last_backup: 'Restored just now',
            backup_date: new Date().toISOString().replace('T', ' ').slice(0, 19),
            backup_status: 'Success',
          }
          : s
      )
    );
  };

  const handleUpdateStaffRole = (userCode: string, newRole: UserRole) => {
    // PROTECTED OWNER RULE: Super Admin / Owner role is permanently locked
    if (userCode === 'OWNER-01') return;

    setStaffUsers((prev) =>
      prev.map((u) => {
        if (u.code !== userCode) return u;
        const otherRoles = Array.isArray(u.roles) ? u.roles.filter((r) => r !== u.role) : [];
        const updated = {
          ...u,
          role: newRole,
          roles: Array.from(new Set([newRole, ...otherRoles])),
        };
        cloudService.saveStaffUser(updated, activeTenant.id);
        return updated;
      })
    );

    if (currentUser && currentUser.code === userCode) {
      handleChangeUserRole(newRole);
    }
  };

  const handleUpdateStaffUser = (updatedUser: ManagedUser) => {
    if (updatedUser.code === 'OWNER-01' || updatedUser.isOwner) {
      // Preserve immutable Super Admin / Owner privileges
      updatedUser = {
        ...updatedUser,
        status: 'Active',
        role: updatedUser.role || 'Owner',
        isOwner: true,
      };
    }
    setStaffUsers((prev) =>
      prev.map((u) => (u.code === updatedUser.code ? updatedUser : u))
    );
    cloudService.saveStaffUser(updatedUser, activeTenant.id);

    if (currentUser && currentUser.code === updatedUser.code) {
      if (updatedUser.status === 'Suspended') {
        setCurrentUser(null);
        setRbacAlert(`Access Suspended: Account ${updatedUser.code} was deactivated.`);
        return;
      }
      setCurrentUser(updatedUser);
      const roleDefs = loadTenantRoleDefinitions(activeTenant.id);
      if (!hasNavSectionAccess(updatedUser, currentSection, roleDefs)) {
        setCurrentSection('dashboard');
      }
    }
  };

  const handleDeleteStaffUser = (userCode: string) => {
    if (userCode === 'OWNER-01') return;
    setStaffUsers((prev) => prev.filter((u) => u.code !== userCode));
    cloudService.deleteStaffUser(userCode, activeTenant.id);
  };

  const handleAddNewStaff = (newUser: ManagedUser) => {
    const taggedUser: ManagedUser = {
      ...newUser,
      tenantId: activeTenant.id,
      tenant_id: activeTenant.id,
    };
    setStaffUsers((prev) => [...prev, taggedUser]);
    cloudService.saveStaffUser(taggedUser, activeTenant.id);
  };

  const handleSwitchActiveStaff = (targetUser: ManagedUser) => {
    setCurrentUser(targetUser);
    setPopupStates(createDefaultPopupStates());
    setRbacAlert(null);
    if (targetUser.branchId) setSelectedBranch(targetUser.branchId);

    const allowed = ROLE_NAV_PERMISSIONS[targetUser.role];
    if (allowed && !allowed.includes(currentSection)) {
      const fallbackSection = allowed[0] || 'dashboard';
      setCurrentSection(fallbackSection);
    }
  };

  const handleChangeUserRole = (newRole: UserRole) => {
    if (!currentUser) return;
    const updated: AuthUser = {
      ...currentUser,
      role: newRole,
    };
    setCurrentUser(updated);

    const allowed = ROLE_NAV_PERMISSIONS[newRole];
    if (allowed && !allowed.includes(currentSection)) {
      const fallbackSection = allowed[0] || 'dashboard';
      setCurrentSection(fallbackSection);
      if (fallbackSection === 'transactions') {
        setTransSubView(newRole === 'Karagir' ? 'new_order' : 'sales_invoice');
      } else if (fallbackSection === 'accounts') {
        setAccSubView('day_book');
      } else if (fallbackSection === 'stock') {
        setStockSubView('stock_report');
      }
    }
  };

  // Public Customer-Facing Digital Jewellery Catalogue (Direct shareable link per shop, no staff login needed)
  const activeCatalogueSlug = previewCatalogueSlug || parseCatalogueQueryParams().catalogueSlug;
  if (activeCatalogueSlug) {
    const matchedShop =
      shopCatalogues.find(
        (s) =>
          s.shopSlug.toLowerCase() === activeCatalogueSlug.toLowerCase() ||
          s.shopId.toLowerCase() === activeCatalogueSlug.toLowerCase()
      ) || shopCatalogues[0];
    return (
      <DigitalCatalogueView
        shop={matchedShop}
        allShops={shopCatalogues}
        stockItems={stockItems}
        gold24kRate={gold24kRate}
        gold22kRate={gold22kRate}
        silverRate={silverRate}
        highlightedItemId={previewCatalogueItemId || parseCatalogueQueryParams().itemId}
        onSelectShopSlug={(slug) => {
          setPreviewCatalogueSlug(slug);
          setPreviewCatalogueItemId(undefined);
          try {
            const pSlug = extractTenantSlugFromPath();
            const basePath = pSlug ? `/${encodeURIComponent(pSlug)}` : '/';
            window.history.replaceState({}, '', `${basePath}?catalogue=${encodeURIComponent(slug)}`);
          } catch { }
        }}
        onSubmitEnquiry={(enq) => {
          setCatalogueEnquiries((prev) => {
            const next = [enq, ...prev];
            localDb.saveTable('erp_catalogue_enquiries', next);
            return next;
          });
        }}
        onOpenNamabhItem={(itemId) => {
          setPreviewCatalogueSlug(null);
          setPreviewCatalogueItemId(undefined);
          setInspectedNamabhItemId(itemId);
          setCurrentSection('stock');
          setStockSubView('stock_report');
          try {
            const pSlug = extractTenantSlugFromPath();
            const basePath = pSlug ? `/${encodeURIComponent(pSlug)}` : '/';
            window.history.replaceState({}, '', `${basePath}?namabh_item=${encodeURIComponent(itemId)}`);
          } catch { }
        }}
        onExitStorefront={
          currentUser
            ? () => {
              setPreviewCatalogueSlug(null);
              setPreviewCatalogueItemId(undefined);
              try {
                const pSlug = extractTenantSlugFromPath();
                window.history.replaceState({}, '', pSlug ? `/${encodeURIComponent(pSlug)}` : '/');
              } catch { }
            }
            : undefined
        }
      />
    );
  }

  // Prevent falling back to Akshay Jewellers demo store on un-synced buyer subdomains/?tenant= URLs
  if (remoteTenantStatus.status === 'resolving') {
    return (
      <div className="min-h-screen bg-[#260312] text-white flex flex-col items-center justify-center p-6 text-center space-y-3">
        <div className="w-10 h-10 border-4 border-amber-400 border-t-transparent rounded-full animate-spin" />
        <div className="text-sm font-bold tracking-wide">
          Loading Isolated Store Configuration ({remoteTenantStatus.requestedId})...
        </div>
        <div className="text-xs text-rose-200/75">
          Fetching branch, tax sequence &amp; access rules from Supabase Cloud
        </div>
      </div>
    );
  }

  if (remoteTenantStatus.status === 'not_found') {
    return (
      <div className="min-h-screen bg-[#1a0510] text-white flex items-center justify-center p-6">
        <div className="max-w-lg w-full rounded-2xl border border-amber-400/30 bg-[#2d0819] p-6 space-y-4 shadow-2xl">
          <div className="text-xs font-mono uppercase tracking-widest text-amber-300">
            Store Cloud Sync Required
          </div>
          <h1 className="text-xl font-black">
            Store not yet synced to Supabase for &quot;{remoteTenantStatus.requestedId}&quot;
          </h1>
          <p className="text-xs text-rose-100/85 leading-relaxed">
            To protect multi-tenant data isolation, this store URL does not fall back to another jewellery shop&apos;s data.
            Log in on <strong>https://erp.ogaworld.in/</strong> as Owner → go to{' '}
            <strong>Settings → Sold Jewellery Shops</strong> → click <strong>Sync</strong> next to this buyer shop, then refresh this page.
          </p>
          {remoteTenantStatus.diagMessage && (
            <div className="p-3 rounded-xl bg-black/40 border border-amber-400/25 font-mono text-[11px] text-amber-200 break-words">
              {remoteTenantStatus.diagMessage}
            </div>
          )}
          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer"
            >
              Refresh Store
            </button>
            <button
              type="button"
              onClick={() => setShowTenantOnboarding(true)}
              className="px-4 py-2 rounded-xl bg-[#97144d] hover:bg-[#b01b5c] text-white font-bold text-xs cursor-pointer"
            >
              + Register &amp; Sync Store Here (Admin)
            </button>
            <a
              href="https://erp.ogaworld.in/"
              className="px-4 py-2 rounded-xl border border-white/25 hover:bg-white/10 text-white font-semibold text-xs"
            >
              Open Platform Admin →
            </a>
          </div>
          <TenantOnboardingModal
            isOpen={showTenantOnboarding}
            onClose={() => {
              setShowTenantOnboarding(false);
              if (remoteTenantStatus.requestedId && findTenantByIdentifier(remoteTenantStatus.requestedId)) {
                window.location.reload();
              }
            }}
            sellerStaff={staffUsers}
            defaultCustomDomain={
              remoteTenantStatus.requestedId?.includes('.') ? remoteTenantStatus.requestedId : ''
            }
            onTenantProvisioned={(res, opts) => {
              handleTenantProvisioned(res, { switchImmediately: opts?.switchImmediately ?? true });
            }}
            onSyncToCloud={handleSyncTenantBundleToCloud}
          />
        </div>
      </div>
    );
  }

  // If not logged in, show clean Login Screen (with tenant branding + registered mobile Partner Login)
  const portalQuery = parsePortalQueryParams();
  if (!currentUser) {
    return (
      <LoginView
        vendors={vendors}
        karagirs={karagirs}
        staffUsers={staffUsers}
        activeTenant={activeTenant}
        allTenants={allTenants}
        lockedByDomain={lockedByDomain}
        branches={branches}
        onSwitchTenant={handleSwitchTenant}
        onTenantProvisioned={handleTenantProvisioned}
        onSyncToCloud={handleSyncTenantBundleToCloud}
        onLoginSuccess={(user) => {
          setCurrentUser(user);
          setRbacAlert(null);
          if (user.branchId) setSelectedBranch(user.branchId);

          if (user.role !== 'Vendor' && user.partnerType !== 'vendor' && user.partnerType !== 'karagir') {
            const todayStr = new Date().toISOString().slice(0, 10);
            const lastAlertKey = `swarna_${activeTenant.id}_last_login_stock_alert_date_${user.code}`;
            const lastAlertDate = localStorage.getItem(lastAlertKey);
            if (lastAlertDate !== todayStr) {
              setIsStockRefillAlertOpen(true);
              localStorage.setItem(lastAlertKey, todayStr);
            }
          }
        }}
      />
    );
  }

  // Dedicated Vendor / Karagir Partner Portal View (from registered mobile login or shop preview)
  if (
    previewPartner ||
    currentUser.role === 'Vendor' ||
    currentUser.partnerType === 'vendor' ||
    currentUser.partnerType === 'karagir'
  ) {
    const activePartnerType: 'vendor' | 'karagir' = previewPartner
      ? previewPartner.partnerType
      : currentUser.role === 'Vendor' || currentUser.partnerType === 'vendor'
        ? 'vendor'
        : 'karagir';

    const matchedVendor =
      previewPartner?.vendor ||
      vendors.find(
        (v) =>
          v.id === currentUser.partnerId ||
          (currentUser.phone && normalizeMobile10(v.phone) === normalizeMobile10(currentUser.phone))
      ) ||
      (activeTenant.is_demo
        ? INITIAL_VENDORS.find(
          (v) =>
            v.id === currentUser.partnerId ||
            (currentUser.phone && normalizeMobile10(v.phone) === normalizeMobile10(currentUser.phone))
        )
        : undefined);

    const matchedKaragir =
      previewPartner?.karagir ||
      karagirs.find(
        (k) =>
          k.id === currentUser.partnerId ||
          (currentUser.phone && normalizeMobile10(k.phone) === normalizeMobile10(currentUser.phone))
      ) ||
      (activeTenant.is_demo
        ? INITIAL_KARAGIRS.find(
          (k) =>
            k.id === currentUser.partnerId ||
            (currentUser.phone && normalizeMobile10(k.phone) === normalizeMobile10(currentUser.phone))
        )
        : undefined);

    return (
      <PartnerPortalView
        currentUser={
          previewPartner
            ? {
              ...currentUser,
              name:
                previewPartner.vendor?.vendor_name ||
                previewPartner.karagir?.karagir_name ||
                currentUser.name,
              phone:
                previewPartner.vendor?.phone ||
                previewPartner.karagir?.phone ||
                currentUser.phone,
            }
            : currentUser
        }
        partnerType={activePartnerType}
        vendor={matchedVendor}
        karagir={matchedKaragir}
        tenant={activeTenant}
        branches={branches}
        vendorOrders={vendorOrders}
        orders={orders}
        gold24kRate={gold24kRate}
        gold22kRate={gold22kRate}
        silverRate={silverRate}
        highlightedRef={previewPartner?.refNo || portalQuery.ref}
        onSaveVendorOrder={handleSaveVendorOrder}
        onKaragirReceiveOrder={handleKaragirReceiveOrder}
        onKaragirSubmitOrder={handleKaragirSubmitOrder}
        lowStockNotifications={vendorLowStockNotifications}
        allVendors={vendors}
        karagirs={karagirs}
        partnerMessages={partnerMessages}
        onSendPartnerMessage={handleSendPartnerMessage}
        onMarkChannelRead={handleMarkPartnerChannelRead}
        onAcknowledgeLowStock={handleAcknowledgeVendorNotification}
        onLogout={() => {
          if (previewPartner) {
            setPreviewPartner(null);
          } else {
            setCurrentUser(null);
          }
        }}
      />
    );
  }

  const stockDeficitCount = refillItems.filter((i) => i.current_stock < i.desired_stock).length;
  const shopUnreadChatCount = buildPartnerChatChannels({
    vendors,
    karagirs,
    branches,
    orders,
    vendorOrders,
    messages: partnerMessages,
    shopName: activeTenant.company_name,
  }).reduce((sum, ch) => sum + countUnreadChatsForChannel(partnerMessages, ch.channel_id, 'Shop'), 0);

  // Consolidated ('all') vs Branch-Wise scoped views
  const scopedStockItems = filterRecordsByBranch(stockItems, selectedBranch);
  const scopedOrders = filterRecordsByBranch(orders, selectedBranch);
  const scopedPurchases = filterRecordsByBranch(purchases, selectedBranch);
  const scopedRefineries = filterRecordsByBranch(refineries, selectedBranch);
  const scopedDaybook = filterRecordsByBranch(daybook, selectedBranch);
  const scopedSalesInvoices = filterRecordsByBranch(salesInvoices, selectedBranch);
  const scopedReturns = filterRecordsByBranch(returns, selectedBranch);
  const scopedDaybookSummary = computeBranchDayBookSummary(
    daybookSummary,
    scopedDaybook,
    daybook,
    selectedBranch
  );

  return (
    <div
      className={`min-h-screen ${isDark ? 'bg-[#0D1013] text-[#FFFFFF] selection:bg-[#E879F9]/30 selection:text-white' : 'bg-white text-[#1E293B] selection:bg-blue-100 selection:text-blue-900'
        } flex flex-col font-sans transition-colors duration-150`}
    >
      {/* Top Navbar */}
      <Navbar
        currentSection={currentSection}
        onSelectSection={(sec) => {
          if (canAccessSection(sec)) {
            if (sec === 'catalogue') {
              setCurrentSection('stock');
              setStockSubView('catalogue');
            } else {
              if (sec === 'stock' && !stockSubView) {
                setStockSubView('stock_report');
              } else if (sec === 'accounts' && !accSubView) {
                setAccSubView('day_book');
              }
              setCurrentSection(sec);
            }
            window.scrollTo({ top: 0, behavior: 'auto' });
          }
        }}
        masterSubView={masterSubView}
        transSubView={transSubView}
        accSubView={accSubView}
        stockSubView={stockSubView}
        gold24kRate={gold24kRate}
        gold22kRate={gold22kRate}
        silverRate={silverRate}
        bullionIsStale={bullionIsStale}
        bullionIsLive={bullionIsLive}
        tenantId={activeTenant.id}
        currentUser={currentUser}
        branches={branches}
        selectedBranch={selectedBranch}
        onSelectBranch={(b) => {
          const isBranchLocked = Boolean(
            currentUser &&
            (currentUser.role === 'Cashier' || currentUser.role === 'Karagir' || currentUser.role === 'Vendor') &&
            currentUser.branchId &&
            currentUser.branchId !== 'all'
          );
          if (isBranchLocked) return;
          setSelectedBranch(b);
        }}
        onChangeUserRole={handleChangeUserRole}
        onLogout={() => {
          setRbacAlert(null);
          setPopupStates(createDefaultPopupStates());
          setCurrentUser(null);
        }}
        onOpenAnalytics={() => {
          setShowBullionRates(false);
          setShowUserRoleModal(false);
          setShowAnalytics(true);
        }}
        onOpenBullionRates={() => {
          setShowAnalytics(false);
          setShowUserRoleModal(false);
          setShowBullionRates(true);
        }}
        onOpenAiAssistant={() => setShowAiAssistant(true)}
        onOpenStockRefill={() => setIsStockRefillAlertOpen(true)}
        onOpenUserRoleManagement={() => {
          if (
            isSuperAdminUser(currentUser) ||
            canPerformModuleAction('employee_access', 'configure', 'Employee & Role RBAC')
          ) {
            setShowBullionRates(false);
            setShowAnalytics(false);
            setShowUserRoleModal(true);
          }
        }}
        onOpenAddBranch={() => {
          if (!canAccessSection('branches', 'Add New Branch')) return;
          setTriggerOpenAddBranch(true);
          setCurrentSection('branches');
        }}
        onQuickAction={handleQuickAction}
        stockDeficitCount={stockDeficitCount}
        unreadChatCount={shopUnreadChatCount}
        customers={customers}
        stockItems={stockItems}
        companyName={activeTenant.company_name}
        tenantCode={activeTenant.shop_code}
        onSelectCustomerShortcut={(cust) => {
          if (!canAccessSection('transactions', 'Sales Invoice')) return;
          setPreselectedCustomerForSale(cust);
          setPreselectedOrderForSale(null);
          setCurrentSection('transactions');
          setTransSubView('sales_invoice');
        }}
      />

      {/* Main Workspace Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {rbacAlert && (
          <div
            data-testid="rbac-access-denied"
            className="px-4 py-3 rounded-xl border border-rose-500/40 bg-rose-500/15 text-rose-600 text-xs font-bold flex items-center justify-between animate-in fade-in"
          >
            <span>{rbacAlert}</span>
            <button
              type="button"
              onClick={() => setRbacAlert(null)}
              className="px-2 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/30 text-xs cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}
        {/* 1. DASHBOARD (Also shown behind popups or when a section's popup/subview is closed) */}
        {(currentSection === 'dashboard' ||
          (currentSection === 'masters' &&
            (masterSubView === null || masterSubView === 'item_creation' || masterSubView === 'barcode')) ||
          currentSection === 'transactions' ||
          (currentSection === 'accounts' && accSubView === null) ||
          (currentSection === 'stock' && stockSubView === null)) && (
            <DashboardView
              onQuickAction={handleQuickAction}
              gold24kRate={gold24kRate}
              gold22kRate={gold22kRate}
              silverRate={silverRate}
              orders={scopedOrders}
              debtors={debtors}
              stockItems={scopedStockItems}
              refillItems={refillItems}
              onOpenStockRefill={() => setIsStockRefillAlertOpen(true)}
              currentUser={currentUser}
              branches={branches}
              selectedBranch={selectedBranch}
              onSelectBranch={(b) => {
                const isBranchLocked = Boolean(
                  currentUser &&
                  (currentUser.role === 'Cashier' || currentUser.role === 'Karagir' || currentUser.role === 'Vendor') &&
                  currentUser.branchId &&
                  currentUser.branchId !== 'all'
                );
                if (isBranchLocked) return;
                setSelectedBranch(b);
              }}
              onOpenBullionRates={() => setShowBullionRates(true)}
              companyName={activeTenant.company_name}
              headquarters={activeTenant.headquarters}
              huidLicense={activeTenant.huid_license}
              isDemoTenant={activeTenant.is_demo}
              onSelectSection={(sec) => {
                if (canAccessSection(sec)) setCurrentSection(sec);
              }}
            />
          )}

        {/* 1B. ALL BRANCHES CONSOLIDATED & BRANCH-WISE DETAILS HUB */}
        {currentSection === 'branches' && (
          <BranchDetailsView
            branches={branches}
            selectedBranch={selectedBranch}
            onSelectBranch={(b) => setSelectedBranch(b)}
            onSaveBranch={handleSaveBranch}
            initialOpenAddBranch={triggerOpenAddBranch}
            onConsumeAddBranch={() => setTriggerOpenAddBranch(false)}
            stockItems={stockItems}
            orders={orders}
            purchases={purchases}
            daybook={daybook}
            salesInvoices={salesInvoices}
            refineries={refineries}
            staffUsers={staffUsers}
            shopCatalogues={shopCatalogues}
            catalogueEnquiries={catalogueEnquiries}
            gold24kRate={gold24kRate}
            gold22kRate={gold22kRate}
            silverRate={silverRate}
            onNavigateSection={(actionId, bId) => {
              if (bId) setSelectedBranch(bId);
              if (actionId === 'catalogue' && bId && bId !== 'all') {
                setSelectedCatalogueShopId(String(bId));
              }
              handleQuickAction(actionId);
            }}
            onOpenStorefrontPreview={(slug) => {
              setPreviewCatalogueItemId(undefined);
              setPreviewCatalogueSlug(slug);
            }}
          />
        )}

        {/* 2. MASTERS */}
        {currentSection === 'masters' && (
          <>
            {masterSubView === 'account_master' && (
              <AccountMasterView
                accounts={accounts}
                onSaveAccount={handleSaveAccount}
                onDeleteAccount={handleDeleteAccount}
                onClose={() => setMasterSubView(null)}
              />
            )}
            {masterSubView === 'customer_master' && (
              <CustomerMasterView
                customers={customers}
                onSaveCustomer={handleSaveCustomer}
                onDeleteCustomer={handleDeleteCustomer}
                onClose={() => setMasterSubView(null)}
                onNavigateToOrder={(customer) => {
                  setPreselectedCustomerForOrder(customer);
                  setCurrentSection('transactions');
                  setTransSubView('new_order');
                }}
                onNavigateToSale={(customer) => {
                  setPreselectedCustomerForSale(customer);
                  setPreselectedOrderForSale(null);
                  setCurrentSection('transactions');
                  setTransSubView('sales_invoice');
                }}
              />
            )}
            {masterSubView === 'vendor_master' && (
              <VendorMasterView
                vendors={vendors}
                onSaveVendor={handleSaveVendor}
                onDeleteVendor={handleDeleteVendor}
                onClose={() => setMasterSubView(null)}
                vendorOrders={vendorOrders}
                onSaveVendorOrder={handleSaveVendorOrder}
                gold24kRate={gold24kRate}
                gold22kRate={gold22kRate}
                silverRate={silverRate}
                branches={branches}
                activeBranchId={selectedBranch}
                tenantId={activeTenant.id}
                tenantSlug={activeTenant.slug}
                companyName={activeTenant.company_name}
                onPreviewVendorPortal={(v, po) =>
                  setPreviewPartner({ partnerType: 'vendor', vendor: v, refNo: po.po_no })
                }
                onConvertVendorOrderToPurchase={(po) => {
                  setPreselectedPoForPurchase(po);
                  setPreselectedVendor(po.vendor_name);
                  setCurrentSection('transactions');
                  setTransSubView('purchase');
                }}
                onNavigateToPurchase={(vendor) => {
                  setPreselectedPoForPurchase(null);
                  setPreselectedVendor(vendor?.vendor_name);
                  setCurrentSection('transactions');
                  setTransSubView('purchase');
                }}
              />
            )}
            {masterSubView === 'karagir_master' && (
              <KaragirMasterView
                karagirs={karagirs}
                onSaveKaragir={handleSaveKaragir}
                onDeleteKaragir={handleDeleteKaragir}
                onClose={() => setMasterSubView(null)}
                onNavigateToOrderBooking={(karagir: Karagir) => {
                  setCurrentSection('transactions');
                  setTransSubView('new_order');
                }}
              />
            )}
          </>
        )}

        {/* PERSISTENT WORKSPACE POPUPS (Survives minimize, backdrop clicks & section switching) */}
        {popupStates.item_creation.isOpen && (
          <ItemCreationView
            onAddItem={handleAddItemToStock}
            onUpdateItem={handleUpdateItemInStock}
            onDeleteItem={handleDeleteItemFromStock}
            onClose={() => handleClosePopup('item_creation')}
            onMinimize={() => handleMinimizePopup('item_creation')}
            isMinimized={popupStates.item_creation.minimized}
            goldRate={gold24kRate}
            gold22kRate={gold22kRate}
            silverRate={silverRate}
            stockItems={scopedStockItems}
            tenantId={activeTenant.id}
            branchLabel={selectedBranchLabel}
            companyName={activeTenant.company_name}
            huidLicense={activeTenant.huid_license}
          />
        )}
        {popupStates.barcode.isOpen && (
          <FocusedInputPopup
            title="Barcode Management"
            subtitle="Inwarded Stock Barcoding, Item Photo Capture & Thermal Bulk Print Studio"
            hotkey="F3"
            popupId="masters:barcode"
            branchLabel={selectedBranchLabel}
            onClose={() => handleClosePopup('barcode')}
            onMinimize={() => handleMinimizePopup('barcode')}
            isMinimized={popupStates.barcode.minimized}
            onDirtyChange={(dirty) => handleSetPopupDirty('barcode', dirty)}
            maxWidth="max-w-[96vw]"
            fitContent={true}
          >
            <BarcodeView
              stockItems={scopedStockItems}
              purchases={scopedPurchases}
              onClose={() => handleClosePopup('barcode')}
              goldRate={gold22kRate}
              silverRate={silverRate}
              onSaveStockItem={handleAddItemToStock}
              onUpdateStockItem={handleUpdateItemInStock}
              onSaveBarcodeBatch={handleSaveBarcodeBatch}
              onUpdateStockItemImage={handleUpdateStockItemImage}
              onNavigateToSingleBarcode={() => {
                setCurrentSection('masters');
                setMasterSubView('item_creation');
              }}
              tenantId={activeTenant.id}
              branchLabel={selectedBranchLabel}
              companyName={activeTenant.company_name}
              huidLicense={activeTenant.huid_license}
            />
          </FocusedInputPopup>
        )}
        {popupStates.new_order.isOpen && (
          <FocusedInputPopup
            title="New Order Booking"
            subtitle="Custom Ornament Booking, Karagir / Vendor Assignment & Advance Receipt"
            hotkey="F7"
            popupId="transactions:new_order"
            branchLabel={selectedBranchLabel}
            onClose={() => handleClosePopup('new_order')}
            onMinimize={() => handleMinimizePopup('new_order')}
            isMinimized={popupStates.new_order.minimized}
            onDirtyChange={(dirty) => handleSetPopupDirty('new_order', dirty)}
            maxWidth="max-w-[1140px]"
            fitContent={true}
          >
            <NewOrderBookingView
              orders={scopedOrders}
              onSaveOrder={handleSaveOrder}
              onDeleteOrder={handleDeleteOrder}
              onClose={() => handleClosePopup('new_order')}
              goldRate={gold22kRate}
              gold24kRate={gold24kRate}
              silverRate={silverRate}
              karagirs={karagirs}
              onSaveKaragir={handleSaveKaragir}
              vendors={vendors}
              customers={customers}
              stockItems={scopedStockItems}
              onSaveCustomer={handleSaveCustomer}
              preselectedCustomer={preselectedCustomerForOrder}
              onReceiveFinishedOrder={handleReceiveFinishedOrder}
              branches={branches}
              activeBranchId={selectedBranch}
              tenantId={activeTenant.id}
              companyName={activeTenant.company_name}
              onConvertOrderToSale={(ord) => {
                setPreselectedOrderForSale(ord);
                setPreselectedCustomerForSale(null);
                setCurrentSection('transactions');
                setTransSubView('sales_invoice');
              }}
            />
          </FocusedInputPopup>
        )}
        {popupStates.purchase.isOpen && (
          <FocusedInputPopup
            title="Purchase Invoice"
            subtitle="Bullion & Jewellery Supplier Purchase Inward with GST & Tagging"
            hotkey="F5"
            popupId="transactions:purchase"
            branchLabel={selectedBranchLabel}
            onClose={() => handleClosePopup('purchase')}
            onMinimize={() => handleMinimizePopup('purchase')}
            isMinimized={popupStates.purchase.minimized}
            onDirtyChange={(dirty) => handleSetPopupDirty('purchase', dirty)}
            maxWidth="max-w-[960px]"
            fitContent={false}
          >
            <PurchaseInvoiceView
              purchases={scopedPurchases}
              onSavePurchase={handleSavePurchase}
              onDeletePurchase={() => { }}
              onClose={() => handleClosePopup('purchase')}
              goldRate={gold24kRate}
              gold22kRate={gold22kRate}
              silverRate={silverRate}
              accounts={accounts}
              vendors={vendors}
              onSaveVendor={handleSaveVendor}
              stockItems={scopedStockItems}
              vendorOrders={vendorOrders}
              onSaveVendorOrder={handleSaveVendorOrder}
              preselectedVendor={preselectedVendor}
              preselectedPo={preselectedPoForPurchase}
              branches={branches}
              activeBranchId={selectedBranch}
              tenantId={activeTenant.id}
              tenantSlug={activeTenant.slug}
              companyName={activeTenant.company_name}
              onPreviewVendorPortal={(v, po) =>
                setPreviewPartner({ partnerType: 'vendor', vendor: v, refNo: po.po_no })
              }
              onNavigateToBarcode={() => {
                setCurrentSection('masters');
                setMasterSubView('barcode');
              }}
            />
          </FocusedInputPopup>
        )}
        {popupStates.refinery_in.isOpen && (
          <FocusedInputPopup
            title="Refinery / Melting Inward"
            subtitle="Melting Scrap Recovery, Fine Weight Yield & Assayer Settlement"
            hotkey="F6"
            popupId="transactions:refinery_in"
            branchLabel={selectedBranchLabel}
            onClose={() => handleClosePopup('refinery_in')}
            onMinimize={() => handleMinimizePopup('refinery_in')}
            isMinimized={popupStates.refinery_in.minimized}
            onDirtyChange={(dirty) => handleSetPopupDirty('refinery_in', dirty)}
            maxWidth="max-w-[1060px]"
            fitContent={true}
          >
            <RefineryInView
              refineries={scopedRefineries}
              onSaveRefinery={handleSaveRefinery}
              onClose={() => handleClosePopup('refinery_in')}
              goldRate={gold24kRate}
              stockItems={scopedStockItems}
              companyName={activeTenant.company_name}
              address={branches[0]?.address || activeTenant.headquarters}
              gstin={branches[0]?.gstin}
              huidLicense={activeTenant.huid_license}
            />
          </FocusedInputPopup>
        )}
        {popupStates.sales_invoice.isOpen && (
          <FocusedInputPopup
            title="Sales Invoice (POS)"
            subtitle="Counter Billing, Barcode Scan, HUID Verification & Old Gold Adjustment"
            hotkey="F4"
            popupId="transactions:sales_invoice"
            branchLabel={selectedBranchLabel}
            onClose={() => handleClosePopup('sales_invoice')}
            onMinimize={() => handleMinimizePopup('sales_invoice')}
            isMinimized={popupStates.sales_invoice.minimized}
            onDirtyChange={(dirty) => handleSetPopupDirty('sales_invoice', dirty)}
            maxWidth="max-w-[1040px]"
            fitContent={true}
          >
            <SalesInvoiceView
              onClose={() => handleClosePopup('sales_invoice')}
              goldRate={gold22kRate}
              silverRate={silverRate}
              customers={customers}
              onSaveCustomer={handleSaveCustomer}
              stockItems={scopedStockItems}
              readyOrders={scopedOrders.filter((o) => o.status === 'Ready')}
              preselectedCustomer={preselectedCustomerForSale}
              preselectedOrder={preselectedOrderForSale}
              onSaveSale={handleSaveSale}
              currentUserCode={currentUser?.code || 'OWNER'}
              currentUserName={currentUser?.name || 'Staff'}
              branches={branches}
              activeBranchId={selectedBranch}
              tenantId={activeTenant.id}
              companyName={activeTenant.company_name}
              huidLicense={activeTenant.huid_license}
              headquarters={branches[0]?.address || activeTenant.headquarters}
              gstin={branches[0]?.gstin}
              existingInvoiceNos={salesInvoices.map((s) => s.invoice_no)}
            />
          </FocusedInputPopup>
        )}

        {/* Minimized Multi-Popup Taskbar Dock */}
        {(() => {
          const minimizedEntries = (Object.entries(popupStates) as [WorkspacePopupId, WorkspacePopupState][])
            .filter(([, entry]) => {
              if (!entry.isOpen || !entry.minimized) return false;
              const mapped = mapActionToModuleAndPerm(entry.subView);
              return hasModulePermission(currentUser, mapped.moduleKey, 'view');
            });
          if (minimizedEntries.length === 0 || typeof document === 'undefined') return null;
          return createPortal(
            <div
              data-testid="minimized-popups-dock"
              className="fixed bottom-10 left-4 z-[85] flex flex-wrap items-center gap-2 max-w-[calc(100vw-220px)]"
            >
              <span className="hidden sm:inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-full text-[10px] font-bold bg-slate-900/90 text-amber-300 border border-white/15 shadow-lg">
                <Layers className="w-3 h-3" />
                <span>Minimized ({minimizedEntries.length})</span>
              </span>
              {minimizedEntries.map(([id, entry]) => (
                <div
                  key={id}
                  data-dock-pill={id}
                  className="flex items-center space-x-1.5 pl-3 pr-1.5 py-1.5 rounded-full bg-gradient-to-r from-[#880d43] to-[#6a0a34] text-white border border-white/25 shadow-xl text-xs font-semibold animate-in slide-in-from-bottom-3"
                >
                  <button
                    type="button"
                    onClick={() => handleRestorePopup(id)}
                    className="flex items-center space-x-1.5 cursor-pointer hover:text-amber-200 transition"
                    title={`Restore ${entry.title}`}
                  >
                    <Maximize2 className="w-3 h-3 text-amber-300 shrink-0" />
                    <span className="truncate max-w-[160px]">{entry.title}</span>
                    <span className="text-[10px] font-mono bg-black/25 px-1.5 py-0.2 rounded">
                      {entry.hotkey}
                    </span>
                    {entry.isDirty && (
                      <span
                        className="w-2 h-2 rounded-full bg-amber-300 animate-pulse shrink-0"
                        title="Unsaved draft preserved"
                      />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (entry.isDirty) {
                        handleRestorePopup(id);
                        return;
                      }
                      handleClosePopup(id);
                    }}
                    title={entry.isDirty ? `Restore ${entry.title} to review unsaved changes` : `Close ${entry.title}`}
                    className="p-0.5 rounded-full hover:bg-rose-500/90 transition cursor-pointer ml-0.5"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>,
            document.body
          );
        })()}

        {/* 4. ACCOUNTS */}
        {currentSection === 'accounts' && (
          <>
            {accSubView === 'day_book' && (
              <DayBookView
                entries={scopedDaybook}
                summary={scopedDaybookSummary}
                gstSummary={summarizeGstLedger(gstLedger)}
                branchLabel={selectedBranchLabel}
                onClose={() => setAccSubView(null)}
              />
            )}
            {accSubView === 'book_display' && (
              <BookDisplayView
                debtors={debtors}
                vendors={vendors}
                customers={customers}
                orders={orders}
                purchases={scopedPurchases}
                salesInvoices={scopedSalesInvoices}
                daybook={scopedDaybook}
                returns={scopedReturns}
                stockItems={scopedStockItems}
                debitEntries={debitEntries}
                creditEntries={creditEntries}
                onSaveReturn={handleSaveReturn}
                onRecordDebtorReceipt={handleRecordDebtorReceipt}
                onRecordVendorPayment={handleRecordVendorPayment}
                initialBookType={bookDisplayFilter?.bookType as any}
                branchFilterIds={bookDisplayFilter?.branchIds}
                branchFilterLabel={bookDisplayFilter?.branchLabel}
                onClearBranchFilter={() => setBookDisplayFilter(null)}
                branchLabel={selectedBranchLabel}
                companyName={activeTenant.company_name}
                onClose={() => {
                  setBookDisplayFilter(null);
                  setAccSubView(null);
                }}
              />
            )}
            {accSubView === 'account_display' && (
              <AccountDisplayView
                accounts={accounts}
                debitEntries={debitEntries}
                creditEntries={creditEntries}
                gstLedger={gstLedger}
                gstSummary={summarizeGstLedger(gstLedger)}
                stockItems={scopedStockItems}
                daybook={scopedDaybook}
                daybookSummary={scopedDaybookSummary}
                purchases={scopedPurchases}
                salesInvoices={scopedSalesInvoices}
                returns={scopedReturns}
                debtors={debtors}
                vendors={vendors}
                branchLabel={selectedBranchLabel}
                onClose={() => setAccSubView(null)}
              />
            )}
          </>
        )}

        {/* 5. STOCK */}
        {currentSection === 'stock' && (
          <>
            {stockSubView === 'stock_report' && (
              <StockReportView
                stockItems={scopedStockItems}
                branchLabel={selectedBranchLabel}
                highlightedItemId={inspectedNamabhItemId}
                onInspectItem={(id) => setInspectedNamabhItemId(id)}
                onToggleCataloguePublish={(item) => {
                  const currentlyPublished =
                    !(item.is_urd && item.catalogue_published !== true) &&
                    item.catalogue_published !== false;
                  const updated: StockItem = {
                    ...item,
                    catalogue_published: !currentlyPublished,
                  };
                  setStockItems((prev) => prev.map((s) => (s.id === item.id ? updated : s)));
                  cloudService.saveStockItem(updated);
                }}
                onClose={() => setStockSubView(null)}
              />
            )}
            {stockSubView === 'stock_refill' && (
              <StockRefillManagerView
                refillItems={refillItems}
                onUpdateRefillItem={handleUpdateRefillItem}
                onAddRefillItem={handleAddRefillItem}
                onDeleteRefillItem={handleDeleteRefillItem}
                onOpenAlertModal={() => setIsStockRefillAlertOpen(true)}
                lowStockNotifications={vendorLowStockNotifications}
                currentUser={currentUser}
                vendors={vendors}
                karagirs={karagirs}
                gold24kRate={gold24kRate}
                gold22kRate={gold22kRate}
              />
            )}
          </>
        )}

        {/* 5B. DIGITAL JEWELLERY CATALOGUE & QR STOREFRONT MANAGER */}
        {((currentSection === 'stock' && stockSubView === 'catalogue') ||
          currentSection === 'catalogue') && (
            <CatalogueManagerView
              shops={shopCatalogues}
              selectedShopId={selectedCatalogueShopId}
              onSelectShopId={(id) => setSelectedCatalogueShopId(id)}
              onSaveShop={(updatedShop) => {
                setShopCatalogues((prev) =>
                  prev.map((s) => (s.shopId === updatedShop.shopId ? updatedShop : s))
                );
              }}
              onAddShop={(created) => {
                setShopCatalogues((prev) => [created, ...prev]);
              }}
              stockItems={stockItems}
              onUpdateStockItem={(updated) => {
                setStockItems((prev) =>
                  prev.map((s) => (s.id === updated.id ? updated : s))
                );
                cloudService.saveStockItem(updated);
              }}
              onBulkSetPublish={(published) => {
                setStockItems((prev) =>
                  prev.map((s) =>
                    s.is_urd ? s : { ...s, catalogue_published: published }
                  )
                );
              }}
              enquiries={catalogueEnquiries}
              onUpdateEnquiryStatus={(id, status) => {
                setCatalogueEnquiries((prev) =>
                  prev.map((e) => (e.id === id ? { ...e, status } : e))
                );
              }}
              onOpenStorefrontPreview={(slug) => {
                setPreviewCatalogueItemId(undefined);
                setPreviewCatalogueSlug(slug);
              }}
              onOpenNamabhItem={(itemId) => setInspectedNamabhItemId(itemId)}
              gold24kRate={gold24kRate}
              gold22kRate={gold22kRate}
              silverRate={silverRate}
            />
          )}

        {/* 6. REPORTS (Day Book & MIS) */}
        {currentSection === 'reports' && (
          <DayBookView
            entries={scopedDaybook}
            summary={scopedDaybookSummary}
            gstSummary={summarizeGstLedger(gstLedger)}
            branchLabel={selectedBranchLabel}
            onClose={() => setCurrentSection('dashboard')}
          />
        )}

        {/* 7. GOLD SCHEME */}
        {currentSection === 'gold_scheme' && (
          <GoldSchemeView
            customers={customers}
            goldRate={gold22kRate}
            currentUserName={currentUser?.name || 'Owner'}
            onInstallmentCollected={handleRecordSchemeInstallment}
          />
        )}

        {/* 8. MESSENGER & TEAMS CHAT */}
        {currentSection === 'messenger' && (
          <MessengerView
            tenantId={activeTenant.id}
            shopName={activeTenant.company_name}
            currentUserCode={currentUser.code}
            currentUserName={currentUser.name}
            vendors={vendors}
            karagirs={karagirs}
            branches={branches}
            orders={orders}
            vendorOrders={vendorOrders}
            partnerMessages={partnerMessages}
            onSendPartnerMessage={handleSendPartnerMessage}
            onMarkChannelRead={handleMarkPartnerChannelRead}
            initialChannelId={messengerInitialChannelId}
          />
        )}

        {/* 9. BACKUP */}
        {currentSection === 'backup' && (
          <BackupManagerView
            statusList={backupStatus}
            onTriggerBackup={handleTriggerBackup}
            onRestore={handleRestoreBackup}
            onClose={() => setCurrentSection('dashboard')}
          />
        )}

        {/* 10. SETTINGS */}
        {currentSection === 'settings' && (
          <SettingsView
            gold24kRate={gold24kRate}
            gold22kRate={gold22kRate}
            silverRate={silverRate}
            onUpdateRates={(g24, g22, sil) => {
              setGold24kRate(g24);
              setGold22kRate(g22);
              setSilverRate(sil);
            }}
            onOpenUserRoleManagement={() => {
              if (
                isSuperAdminUser(currentUser) ||
                canPerformModuleAction('employee_access', 'configure', 'Employee & Role RBAC')
              ) {
                setShowUserRoleModal(true);
              }
            }}
            activeTenant={activeTenant}
            allTenants={allTenants}
            branches={branches}
            onSaveTenantProfile={handleSaveTenantProfile}
            onOpenTenantOnboarding={() => setShowTenantOnboarding(true)}
            onOpenAddBranch={() => {
              if (!canAccessSection('branches', 'Add New Branch')) return;
              setTriggerOpenAddBranch(true);
              setCurrentSection('branches');
            }}
            onSwitchTenant={handleSwitchTenant}
            onSyncTenantToCloud={handleSyncExistingTenantToCloud}
          />
        )}

        {/* 11. MASTER FIELD DICTIONARY */}
        {currentSection === 'field_dictionary' && <FieldDictionaryView />}
      </main>

      {/* Enterprise Status Footer */}
      <footer className={`px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-2 no-print border-t ${isDark
        ? 'bg-[#13171A] border-[#23282D] text-[#8492A6]'
        : 'bg-white border-slate-300 text-slate-600'
        }`}>
        <div className="flex items-center space-x-3">
          <span
            data-testid="cloud-status-badge"
            className={`flex items-center space-x-1.5 font-medium ${cloudStatus.connected
              ? isDark ? 'text-[#34D399]' : 'text-emerald-700'
              : isDark ? 'text-amber-400' : 'text-amber-700'
              }`}
          >
            <span
              className={`w-2 h-2 rounded-full inline-block ${cloudStatus.connected
                ? isDark ? 'bg-[#34D399]' : 'bg-emerald-500'
                : 'bg-amber-500'
                }`}
            ></span>
            <span>
              {cloudStatus.connected
                ? 'Cloud Database: Connected (fbmbvnvnfypkkrpslnag.supabase.co)'
                : cloudStatus.checked
                  ? 'Cloud Database: Offline (Local DB Active)'
                  : 'Cloud Database: Checking...'}
            </span>
          </span>
          <span className={isDark ? 'text-[#23282D]' : 'text-slate-300'}>|</span>
          <span className={`font-mono font-medium ${isDark ? 'text-[#CBD5E1]' : 'text-slate-700'}`}>
            Active Scope: {selectedBranchLabel}
          </span>
          <span className={`${isDark ? 'text-[#23282D]' : 'text-slate-300'} hidden sm:inline`}>|</span>
          <span className={`font-mono ${isDark ? 'text-[#8492A6]' : 'text-slate-600'} hidden sm:inline`}>
            {activeTenant.huid_license}
          </span>
        </div>

        <div className="flex items-center space-x-3 text-[11px] font-mono sm:pr-44">
          <button
            onClick={() => setCurrentSection('field_dictionary')}
            className={`${isDark ? 'text-[#E879F9] hover:text-[#F0ABFC]' : 'text-blue-700 hover:text-blue-900'} underline font-medium cursor-pointer`}
          >
            Field Preservation Audit (Spec #40-41)
          </button>
          <span>•</span>
          <span className={isDark ? 'text-[#8492A6]' : 'text-slate-500'}>
            Tenant: {activeTenant.custom_domain || `erp.ogaworld.in/${activeTenant.slug}`}
          </span>
        </div>
      </footer>

      {/* Live All India Bullion Rate Center Modal */}
      <BullionRateModal
        isOpen={showBullionRates}
        onClose={() => setShowBullionRates(false)}
        canConfigureProvider={hasModulePermission(currentUser, 'bullion_rates', 'configure')}
        onApplyRates={(g24, g22, sil) => {
          setGold24kRate(g24);
          setGold22kRate(g22);
          setSilverRate(sil);
        }}
        companyName={activeTenant.company_name}
        addressLine={branches[0]?.address || activeTenant.headquarters}
      />

      {/* Global Executive Analytics Modal */}
      <AnalyticsModal
        isOpen={showAnalytics}
        onClose={() => setShowAnalytics(false)}
        orders={orders}
        purchases={purchases}
        stockItems={stockItems}
        daybook={daybook}
        salesInvoices={salesInvoices}
        gold24kRate={gold24kRate}
        gold22kRate={gold22kRate}
        silverRate={silverRate}
        branches={branches}
        selectedBranch={selectedBranch}
        onSelectBranch={(b) => setSelectedBranch(b)}
      />

      {/* Floating AI Copilot Trigger Button (Bottom-Right, non-intrusive positioning) */}
      {!showAiAssistant && (
        <button
          onClick={() => setShowAiAssistant(true)}
          className={`fixed bottom-4 right-4 z-30 px-3.5 py-2.5 rounded-full font-semibold shadow-xl hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer flex items-center space-x-2 border group no-print ${isDark
            ? 'bg-[#E879F9] hover:bg-[#F0ABFC] text-[#15031E] border-[#E879F9]/60 shadow-[0_4px_20px_rgba(232,121,249,0.35)]'
            : 'bg-blue-700 hover:bg-blue-800 text-white border-blue-600 shadow-lg'
            }`}
          title="Swarna AI ERP Copilot (Ctrl+Space)"
        >
          <span className="relative flex h-2.5 w-2.5">
            <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${isDark ? 'bg-[#15031E] opacity-60' : 'bg-emerald-400 opacity-75'}`}></span>
            <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${isDark ? 'bg-[#15031E]' : 'bg-emerald-400'}`}></span>
          </span>
          <Sparkles className={`w-4 h-4 ${isDark ? 'text-[#15031E]' : 'text-white'} group-hover:rotate-12 transition-transform`} />
          <div className="text-left hidden sm:block">
            <span className={`text-xs font-bold tracking-wider block leading-tight ${isDark ? 'text-[#15031E]' : 'text-white'}`}>AI Copilot</span>
            <span className={`text-[9px] font-mono font-medium leading-tight ${isDark ? 'text-[#15031E]/80' : 'text-blue-100'}`}>Ctrl+Space</span>
          </div>
        </button>
      )}

      {/* Global Swarna AI ERP Copilot Modal / Drawer */}
      <AiAssistantModal
        isOpen={showAiAssistant}
        onClose={() => setShowAiAssistant(false)}
        context={{
          accounts,
          orders,
          purchases,
          stockItems,
          daybook,
          daybookSummary,
          debtors,
          refineries,
          gold24kRate,
          gold22kRate,
          silverRate,
          companyName: activeTenant.company_name,
          tenantHeadquarters: activeTenant.headquarters,
          branchName: currentUser.branch,
          userBranchId: currentUser.branchId,
          userName: currentUser.name,
          vendors,
          karagirs,
          branches,
          selectedBranch,
          customers,
          salesInvoices,
          returns,
          gstLedger,
          refillItems,
          shopCatalogues,
          catalogueEnquiries,
          vendorOrders,
        }}
        onSavePurchase={handleSavePurchase}
        onSaveOrder={handleSaveOrder}
        onSaveAccount={handleSaveAccount}
        onSaveRefinery={handleSaveRefinery}
        onAddItemToStock={handleAddItemToStock}
        onSaveSale={handleSaveSale}
        onSaveCustomer={handleSaveCustomer}
        onAddDayBookEntry={handleAddDayBookEntry}
        onOpenDigitalLink={(url) => {
          try {
            const parsedUrl = new URL(url, window.location.origin);
            const cat = parseCatalogueQueryParams(parsedUrl.search);
            if (cat.namabhItemId) {
              setShowAiAssistant(false);
              if (cat.shopId) setSelectedCatalogueShopId(cat.shopId);
              setInspectedNamabhItemId(cat.namabhItemId);
              return;
            }
            if (cat.catalogueSlug) {
              setShowAiAssistant(false);
              setPreviewCatalogueItemId(cat.itemId);
              setPreviewCatalogueSlug(cat.catalogueSlug);
              return;
            }
          } catch { }
          window.open(url, '_blank', 'noopener,noreferrer');
        }}
        onNavigate={(section, subView, params) => {
          const targetSec = section as NavSection;
          if (!canAccessSection(targetSec)) return;
          if (params && (params.bookType || params.branchIds)) {
            setBookDisplayFilter({
              bookType: params.bookType,
              branchIds: params.branchIds,
              branchLabel: params.branchLabel,
            });
            setShowAiAssistant(false);
          } else {
            setBookDisplayFilter(null);
          }
          setCurrentSection(targetSec);
          if (subView) {
            if (section === 'masters') setMasterSubView(subView as MasterSubView);
            else if (section === 'transactions') setTransSubView(subView as TransactionSubView);
            else if (section === 'accounts') setAccSubView(subView as AccountSubView);
            else if (section === 'stock') setStockSubView(subView as StockSubView);
          }
        }}
      />

      {/* Global Theme & UI Customizer Modal */}
      <ThemeCustomizerModal
        isOpen={isCustomizerOpen}
        onClose={() => setIsCustomizerOpen(false)}
      />

      {/* Daily 1st-Login Stock Refill Alert Modal */}
      <StockRefillAlertModal
        isOpen={isStockRefillAlertOpen}
        onClose={() => setIsStockRefillAlertOpen(false)}
        refillItems={refillItems}
        onUpdateRefillItem={handleUpdateRefillItem}
        onOpenDetailedManager={() => {
          setCurrentSection('stock');
          setStockSubView('stock_refill');
        }}
        currentUser={currentUser}
        gold24kRate={gold24kRate}
        gold22kRate={gold22kRate}
      />

      {/* Employee Role & RBAC Access Management Console */}
      <UserRoleManagementModal
        isOpen={showUserRoleModal}
        onClose={() => setShowUserRoleModal(false)}
        currentUser={currentUser}
        usersList={staffUsers}
        branches={branches}
        tenantId={activeTenant.id}
        onUpdateUserRole={handleUpdateStaffRole}
        onUpdateUser={handleUpdateStaffUser}
        onDeleteUser={handleDeleteStaffUser}
        onAddNewUser={handleAddNewStaff}
        onSwitchUser={handleSwitchActiveStaff}
      />

      {/* Tenant Onboarding Modal (triggered from Settings or Platform switcher) */}
      <TenantOnboardingModal
        isOpen={showTenantOnboarding}
        onClose={() => setShowTenantOnboarding(false)}
        sellerStaff={staffUsers}
        onTenantProvisioned={(res, opts) => {
          handleTenantProvisioned(res, opts);
        }}
        onSyncToCloud={handleSyncTenantBundleToCloud}
      />

      {/* Salesman Exact Item Deep-Link Inspector in Namabh */}
      <NamabhItemDetailModal
        item={
          inspectedNamabhItemId
            ? stockItems.find(
              (s) => s.id === inspectedNamabhItemId || s.tag_no === inspectedNamabhItemId
            ) || null
            : null
        }
        shop={
          shopCatalogues.find((s) => s.shopId === selectedCatalogueShopId) || shopCatalogues[0]
        }
        gold24kRate={gold24kRate}
        gold22kRate={gold22kRate}
        silverRate={silverRate}
        onClose={() => {
          setInspectedNamabhItemId(null);
          try {
            if (window.location.search.includes('namabh_item=')) {
              const pSlug = extractTenantSlugFromPath();
              window.history.replaceState({}, '', pSlug ? `/${encodeURIComponent(pSlug)}` : '/');
            }
          } catch { }
        }}
        onTogglePublish={(itemId) => {
          setStockItems((prev) =>
            prev.map((s) => {
              if (s.id !== itemId) return s;
              const cur = !(s.is_urd && s.catalogue_published !== true) && s.catalogue_published !== false;
              const updated = { ...s, catalogue_published: !cur };
              cloudService.saveStockItem(updated);
              return updated;
            })
          );
        }}
        onOpenVaultInventory={() => {
          setCurrentSection('stock');
          setStockSubView('stock_report');
        }}
        onOpenPublicItem={(slug, itemId) => {
          setInspectedNamabhItemId(null);
          setPreviewCatalogueItemId(itemId);
          setPreviewCatalogueSlug(slug);
        }}
        onSellInPos={() => {
          setCurrentSection('transactions');
          setTransSubView('sales_invoice');
        }}
      />
    </div>
  );
}
export default App;
