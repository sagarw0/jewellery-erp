import React, { useState } from 'react';
import {
  NavSection,
  MasterSubView,
  TransactionSubView,
  AccountSubView,
  StockSubView,
  UserRole,
  BranchId,
  BranchInfo,
  AuthUser,
  CustomerRecord,
  StockItem,
} from '../../types/erp';
import { INITIAL_BRANCHES, getBranchDisplayName } from '../../utils/branchEngine';
import {
  hasModulePermission,
  hasNavSectionAccess,
  isSuperAdminUser,
  loadTenantRoleDefinitions,
  mapActionToModuleAndPerm,
} from '../../utils/rbacEngine';
import {
  Gem,
  Search,
  Mic,
  TrendingUp,
  LogOut,
  ChevronDown,
  Clock,
  Keyboard,
  X,
  CreditCard,
  Building2,
  FileText,
  Boxes,
  Flame,
  Check,
  LayoutDashboard,
  Layers,
  Receipt,
  BookOpen,
  Sparkles,
  MessageSquare,
  HardDrive,
  Settings,
  BookMarked,
  Lock,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export interface NavSubMenuItem {
  id: string;
  label: string;
  action: string;
  description?: string;
  hotkey?: string;
}

export interface MainNavMenuItem {
  id: NavSection;
  label: string;
  subItems: NavSubMenuItem[];
}

export const MAIN_NAV_MENUS: MainNavMenuItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    subItems: [
      { id: 'dash_home', label: 'Executive Overview', action: 'dashboard', description: 'Counter totals, revenue wave & KPIs' },
      { id: 'dash_branches', label: 'All Branches & Branch-Wise', action: 'branches', description: 'Consolidated multi-branch comparison & per-branch details' },
      { id: 'dash_analytics', label: 'Business Analytics 📊', action: 'analytics', description: 'Demand analysis, top ornaments & job workers', hotkey: 'F1' },
      { id: 'dash_rates', label: 'Live Bullion Rates', action: 'bullion_rates', description: '24K, 22K, 18K & Silver 999 desk' },
      { id: 'dash_history', label: 'Working History (Audit)', action: 'working_history', description: 'Live & past system event logs' },
    ],
  },
  {
    id: 'branches',
    label: 'Branches',
    subItems: [
      { id: 'br_consolidated', label: 'All Branches Consolidated', action: 'branches_all', description: 'Combined network totals & showroom comparison matrix' },
      { id: 'br_wise', label: 'Branch-Wise Details', action: 'branches_wise', description: 'Inspect statutory profile, vault, cashflow & staff per branch' },
      { id: 'br_add', label: '+ Add New Branch', action: 'add_branch', description: 'Open a new showroom branch (month 2, 3...) anytime' },
      { id: 'br_analytics', label: 'Branch Analytics (F1)', action: 'analytics', description: 'Visual branch performance comparison & charts', hotkey: 'F1' },
    ],
  },
  {
    id: 'masters',
    label: 'Masters',
    subItems: [
      { id: 'account_master', label: 'Account Master', action: 'account_master', description: 'Customer & party accounts setup', hotkey: 'F8' },
      { id: 'customer_master', label: 'Customer Master', action: 'customer_master', description: 'Retail & VIP customer directory & dues' },
      { id: 'vendor_master', label: 'Vendor Master', action: 'vendor_master', description: 'Bullion suppliers & wholesalers', hotkey: 'F1' },
      { id: 'karagir_master', label: 'Karagir Master', action: 'karagir_master', description: 'Artisans & workshops loss %', hotkey: 'F6' },
      { id: 'item_creation', label: 'Item Master', action: 'item_creation', description: 'Ornaments, charges & divided pieces', hotkey: 'F2' },
      { id: 'barcode', label: 'Barcode Management', action: 'barcode', description: 'RFID tags & thermal barcode printing', hotkey: 'F3' },
      { id: 'employee_master', label: 'Employee Master & Roles', action: 'user_roles', description: 'Add employees, Cashiers, Managers & access' },
    ],
  },
  {
    id: 'transactions',
    label: 'Transactions',
    subItems: [
      { id: 'sales_invoice', label: 'Sales Invoice (POS)', action: 'sales_invoice', description: 'Direct sales counter & GST billing', hotkey: 'F4' },
      { id: 'new_order', label: 'Order Booking', action: 'new_order', description: 'Custom bridal orders & metal advances', hotkey: 'F7' },
      { id: 'purchase', label: 'Purchase Inward', action: 'purchase', description: 'Bullion & stock procurement', hotkey: 'F5' },
      { id: 'refinery_in', label: 'Refinery Inward', action: 'refinery_in', description: 'Old gold melting & fine conversion', hotkey: 'F6' },
    ],
  },
  {
    id: 'accounts',
    label: 'Accounts',
    subItems: [
      { id: 'day_book', label: 'Day Book & Till', action: 'day_book', description: 'Daily cash, bank & counter reconciliations', hotkey: 'F10' },
      { id: 'debtors', label: 'Sundry Debtors', action: 'debtors', description: 'Customer credit dues & ledger aging', hotkey: 'F11' },
      { id: 'account_display', label: 'General Ledgers', action: 'account_display', description: 'Double entry statements & balance sheets', hotkey: 'F8' },
    ],
  },
  {
    id: 'stock',
    label: 'Stock',
    subItems: [
      { id: 'stock_report', label: 'Vault Inventory', action: 'stock_report', description: 'Gold, Silver & Diamond stock valuation', hotkey: 'F9' },
      { id: 'stock_refill', label: 'Stock Refill Reorders', action: 'stock_refill', description: 'Inventory deficit alerts & WhatsApp POs' },
      { id: 'stock_catalogue', label: 'Digital Catalogue', action: 'catalogue', description: 'Customer shop links, QR codes & published items' },
      { id: 'audit', label: 'Stock Audit', action: 'audit', description: 'Barcode & physical counter verification' },
    ],
  },
  {
    id: 'catalogue',
    label: 'Catalogue',
    subItems: [
      { id: 'cat_studio', label: 'Digital Catalogue & QR', action: 'catalogue', description: 'Unique shop URL, QR code, publishing & WhatsApp enquiries' },
    ],
  },
  {
    id: 'reports',
    label: 'Reports',
    subItems: [
      { id: 'rep_branches', label: 'All Branches Consolidated Report', action: 'branches', description: 'Consolidated vs Branch-Wise comparison matrix & CSV' },
      { id: 'rep_daybook', label: 'Daily Cash & Day Book', action: 'reports', description: 'Consolidated financial transactions register' },
      { id: 'rep_stock', label: 'Vault Stock Valuation', action: 'stock_report', description: 'Net weight, fine weight & current valuation' },
      { id: 'rep_analytics', label: 'Executive Analytics 📊', action: 'analytics', description: 'Top sold ornaments & demand analytics' },
      { id: 'rep_history', label: 'Working History Trail', action: 'working_history', description: 'Operational event logs & user audits' },
    ],
  },
  {
    id: 'gold_scheme',
    label: 'Gold Scheme',
    subItems: [
      { id: 'gs_passbook', label: 'Scheme Passbook', action: 'gold_scheme', description: 'Customer monthly savings schemes (11+1)' },
      { id: 'gs_installments', label: 'Installment Collection', action: 'gold_scheme', description: 'Monthly payment receipts & ledger' },
      { id: 'gs_maturity', label: 'Maturity Settlement', action: 'gold_scheme', description: 'Bonus calculation & gold redemption' },
    ],
  },
  {
    id: 'messenger',
    label: 'Messenger',
    subItems: [
      { id: 'msg_teams', label: 'Teams Chat (Vendors & Karagirs)', action: 'teams_chat', description: 'Live 1:1 & group collaboration channels like MS Teams' },
      { id: 'msg_whatsapp', label: 'WhatsApp Messaging', action: 'messenger', description: 'Send digital invoices & order updates' },
      { id: 'msg_broadcast', label: 'Rate Broadcast', action: 'messenger', description: 'Broadcast daily 24K/22K rates to customers' },
      { id: 'msg_refill', label: 'Vendor Reorders', action: 'stock_refill', description: 'Send purchase orders directly to karagirs' },
    ],
  },
  {
    id: 'backup',
    label: 'Backup',
    subItems: [
      { id: 'bk_local', label: 'Local Laptop DB', action: 'backup', description: 'Encrypted local browser database' },
      { id: 'bk_usb', label: 'USB External Backup', action: 'usb_backup', description: 'Offline backup to thumb drive / external disk', hotkey: 'F12' },
      { id: 'bk_restore', label: 'Restore Snapshot', action: 'backup', description: 'One-click recovery from saved points' },
    ],
  },
  {
    id: 'settings',
    label: 'Settings',
    subItems: [
      { id: 'st_general', label: 'General Configuration', action: 'settings', description: 'Store details, tax, hallmark & billing rules' },
      { id: 'st_rates', label: 'Bullion Rates Setup', action: 'bullion_rates', description: 'Configure live gold/silver auto-polling' },
      { id: 'st_roles', label: 'User Roles & Access', action: 'user_roles', description: 'Staff permissions (Owner, Cashier, etc.)' },
      { id: 'st_theme', label: 'Luxury Theme Picker', action: 'theme_customizer', description: 'Royal Gold, Obsidian Velvet & Custom themes' },
    ],
  },
  {
    id: 'field_dictionary',
    label: 'Field Dictionary',
    subItems: [
      { id: 'fd_all', label: 'Master Field Specs', action: 'field_dictionary', description: 'Specification dictionary for all ERP fields' },
      { id: 'fd_jewellery', label: '10 Jewellery Attributes', action: 'field_dictionary', description: 'Item, Qty, Gross, Net, BB, Stone, Dia, Back, Purity, Size' },
      { id: 'fd_huid', label: 'HUID & Purity Rules', action: 'field_dictionary', description: 'BIS hallmark compliance standards' },
    ],
  },
];

// Preserved for backward-compatibility
export type SubmenuGroup = 'masters' | 'billing' | 'accounts' | 'stock';
export interface SubmenuItemConfig {
  id: string;
  label: string;
  action: string;
  section: NavSection;
  subViewId: string;
}
export const SUBMENU_GROUPS: Record<SubmenuGroup, { title: string; items: SubmenuItemConfig[] }> = {
  masters: {
    title: 'Masters & Catalog',
    items: [
      { id: 'account_master', label: 'Accounts', action: 'ac_master', section: 'masters', subViewId: 'account_master' },
      { id: 'customer_master', label: 'Customers', action: 'customer_master', section: 'masters', subViewId: 'customer_master' },
      { id: 'vendor_master', label: 'Vendors', action: 'vendor_master', section: 'masters', subViewId: 'vendor_master' },
      { id: 'karagir_master', label: 'Karagirs', action: 'karagir_master', section: 'masters', subViewId: 'karagir_master' },
      { id: 'item_creation', label: 'Item Master', action: 'item_creation', section: 'masters', subViewId: 'item_creation' },
      { id: 'barcode', label: 'Barcodes', action: 'barcode', section: 'masters', subViewId: 'barcode' },
    ],
  },
  billing: {
    title: 'Billing & POS',
    items: [
      { id: 'sales_invoice', label: 'Sales POS', action: 'sales_invoice', section: 'transactions', subViewId: 'sales_invoice' },
      { id: 'new_order', label: 'Order Booking', action: 'new_order', section: 'transactions', subViewId: 'new_order' },
      { id: 'purchase', label: 'Purchase Inward', action: 'purchase', section: 'transactions', subViewId: 'purchase' },
      { id: 'refinery_in', label: 'Refinery Melting', action: 'refinery_in', section: 'transactions', subViewId: 'refinery_in' },
    ],
  },
  accounts: {
    title: 'Day Book & Accounts',
    items: [
      { id: 'day_book', label: 'Day Book', action: 'day_book', section: 'accounts', subViewId: 'day_book' },
      { id: 'debtors', label: 'Debtors', action: 'debtors', section: 'accounts', subViewId: 'book_display' },
      { id: 'account_display', label: 'Ledgers', action: 'account_display', section: 'accounts', subViewId: 'account_display' },
    ],
  },
  stock: {
    title: 'Vault & Stock',
    items: [
      { id: 'stock_report', label: 'Vault Inventory', action: 'stock_report', section: 'stock', subViewId: 'stock_report' },
      { id: 'stock_refill', label: 'Refill Reorders', action: 'stock_refill', section: 'stock', subViewId: 'stock_refill' },
      { id: 'refinery_in_stock', label: 'Old Gold / Melting', action: 'refinery_in', section: 'transactions', subViewId: 'refinery_in' },
    ],
  },
};

export const ROLE_NAV_PERMISSIONS: Record<UserRole, NavSection[]> = {
  'Super Admin': [
    'dashboard',
    'branches',
    'masters',
    'transactions',
    'accounts',
    'stock',
    'catalogue',
    'reports',
    'gold_scheme',
    'messenger',
    'backup',
    'settings',
    'field_dictionary',
  ],
  Owner: [
    'dashboard',
    'branches',
    'masters',
    'transactions',
    'accounts',
    'stock',
    'catalogue',
    'reports',
    'gold_scheme',
    'messenger',
    'backup',
    'settings',
    'field_dictionary',
  ],
  Admin: [
    'dashboard',
    'branches',
    'masters',
    'transactions',
    'accounts',
    'stock',
    'catalogue',
    'reports',
    'gold_scheme',
    'messenger',
    'backup',
    'settings',
    'field_dictionary',
  ],
  Manager: [
    'dashboard',
    'branches',
    'masters',
    'transactions',
    'accounts',
    'stock',
    'catalogue',
    'reports',
    'gold_scheme',
    'messenger',
  ],
  Cashier: ['dashboard', 'branches', 'transactions', 'accounts', 'catalogue', 'gold_scheme', 'messenger'],
  'Sales Executive': ['dashboard', 'transactions', 'masters', 'catalogue', 'gold_scheme', 'messenger'],
  'Inventory Manager': ['dashboard', 'masters', 'transactions', 'stock', 'catalogue', 'reports'],
  'Barcode Operator': ['dashboard', 'masters', 'stock', 'catalogue'],
  Accountant: ['dashboard', 'branches', 'transactions', 'accounts', 'reports', 'messenger'],
  Karagir: ['transactions', 'stock', 'messenger'],
  Vendor: ['transactions', 'messenger'],
};

export const BRANCHES_CONFIG: {
  id: BranchId;
  label: string;
  shortName: string;
  city: string;
  tag: string;
}[] = [
    {
      id: 'all',
      label: 'All Branches (Consolidated View)',
      shortName: 'All Branches (Consolidated)',
      city: 'Multi-Location Hub',
      tag: 'Combined (Mumbai + Pune + Thane)',
    },
    {
      id: 'mumbai',
      label: 'Mumbai Flagship Showroom (HM-916-MH-4421)',
      shortName: 'Mumbai Flagship (Zaveri)',
      city: 'Mumbai',
      tag: 'Zaveri Bazaar',
    },
    {
      id: 'pune',
      label: 'Pune Camp Showroom (HM-916-PN-1102)',
      shortName: 'Pune Camp Branch',
      city: 'Pune',
      tag: 'Camp MG Road',
    },
    {
      id: 'thane',
      label: 'Thane West Luxury Boutique (HM-916-TH-8833)',
      shortName: 'Thane West Boutique',
      city: 'Thane',
      tag: 'Naupada Luxury',
    },
  ];

interface NavbarProps {
  currentSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  masterSubView?: MasterSubView | null;
  transSubView?: TransactionSubView | null;
  accSubView?: AccountSubView | null;
  stockSubView?: StockSubView | null;
  gold24kRate: number;
  gold22kRate: number;
  silverRate: number;
  bullionIsStale?: boolean;
  bullionIsLive?: boolean;
  tenantId?: string;
  currentUser: AuthUser | null;
  branches?: BranchInfo[];
  selectedBranch: BranchId;
  onSelectBranch: (branchId: BranchId) => void;
  onChangeUserRole?: (role: UserRole) => void;
  onLogout: () => void;
  onOpenAnalytics: () => void;
  onOpenBullionRates?: () => void;
  onOpenAiAssistant?: () => void;
  onOpenStockRefill?: () => void;
  onOpenUserRoleManagement?: () => void;
  onOpenWorkingHistory?: () => void;
  onOpenAddBranch?: () => void;
  onQuickAction?: (actionId: string) => void;
  stockDeficitCount?: number;
  unreadChatCount?: number;
  customers?: CustomerRecord[];
  stockItems?: StockItem[];
  onSelectCustomerShortcut?: (customer: CustomerRecord) => void;
  companyName?: string;
  tenantCode?: string;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentSection,
  onSelectSection,
  masterSubView = 'account_master',
  transSubView = 'sales_invoice',
  accSubView = 'day_book',
  stockSubView = 'stock_report',
  gold24kRate,
  gold22kRate,
  silverRate,
  bullionIsStale,
  bullionIsLive,
  tenantId,
  currentUser,
  branches = INITIAL_BRANCHES,
  selectedBranch,
  onSelectBranch,
  onChangeUserRole,
  onLogout,
  onOpenAnalytics,
  onOpenBullionRates,
  onOpenAiAssistant,
  onOpenStockRefill,
  onOpenUserRoleManagement,
  onOpenWorkingHistory,
  onOpenAddBranch,
  onQuickAction,
  stockDeficitCount = 0,
  unreadChatCount = 0,
  customers = [],
  stockItems = [],
  onSelectCustomerShortcut,
  companyName = 'Swarna ERP Demo Jewellers',
  tenantCode,
}) => {
  const { isDark, setIsCustomizerOpen } = useTheme();

  const [searchQuery, setSearchQuery] = useState('');
  const [showHotkeys, setShowHotkeys] = useState(false);
  const [showRoleDropdown, setShowRoleDropdown] = useState(false);
  const [showBranchDropdown, setShowBranchDropdown] = useState(false);
  const [activeMenuDropdown, setActiveMenuDropdown] = useState<NavSection | null>(null);
  const [hoveredMenu, setHoveredMenu] = useState<NavSection | null>(null);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowRoleDropdown(false);
        setShowBranchDropdown(false);
        setActiveMenuDropdown(null);
        setShowHotkeys(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const activeRole: UserRole = currentUser?.role || 'Owner';
  const roleDefs = React.useMemo(() => loadTenantRoleDefinitions(tenantId || currentUser?.tenantId), [tenantId, currentUser?.tenantId]);
  const isRbacAdmin = isSuperAdminUser(currentUser) || hasModulePermission(currentUser, 'employee_access', 'configure', roleDefs);
  const canOpenBranchLock =
    currentUser &&
    (activeRole === 'Cashier' || activeRole === 'Karagir' || activeRole === 'Vendor') &&
    currentUser.branchId &&
    currentUser.branchId !== 'all';
  const isBranchLocked = Boolean(canOpenBranchLock);

  const quickSearchOptions = [
    { label: 'Digital Sales Invoice (POS)', action: 'sales_invoice', category: 'Billing' },
    { label: 'Customer Order Booking', action: 'new_order', category: 'Orders' },
    { label: 'Customer Master Directory', action: 'customer_master', category: 'Masters' },
    { label: 'Vendor / Supplier Directory & POs', action: 'vendor_master', category: 'Masters' },
    { label: 'Karagir / Artisan Ledger', action: 'karagir_master', category: 'Masters' },
    { label: 'Account Master (COA)', action: 'account_master', category: 'Masters' },
    { label: 'Barcode Management (Tags & Print)', action: 'barcode', category: 'Inventory' },
    { label: 'Item Master Catalog', action: 'item_creation', category: 'Catalog' },
    { label: 'Day Book & Till Balance', action: 'day_book', category: 'Accounts' },
    { label: 'Bullion & Refinery Inward', action: 'refinery_in', category: 'Bullion' },
    { label: 'Supplier Purchase Invoice', action: 'purchase', category: 'Purchases' },
    { label: 'Vault Stock Inventory Report', action: 'stock_report', category: 'Vault' },
    { label: 'Gold Savings Schemes', action: 'gold_scheme', category: 'Scheme' },
    { label: 'WhatsApp Showroom Messenger', action: 'messenger', category: 'Messenger' },
    { label: 'Database Backup Manager', action: 'backup', category: 'Backup' },
    { label: 'All Branches Consolidated & Branch-Wise Hub', action: 'branches', category: 'Branches' },
    { label: 'Showroom System Settings', action: 'settings', category: 'Settings' },
    { label: 'Master Field Dictionary', action: 'field_dictionary', category: 'Reference' },
  ].filter((opt) => {
    const mapped = mapActionToModuleAndPerm(opt.action);
    return hasModulePermission(currentUser, mapped.moduleKey, mapped.action, roleDefs);
  });

  const qLower = searchQuery.trim().toLowerCase();
  const filteredSearch = qLower
    ? quickSearchOptions.filter(
      (opt) =>
        opt.label.toLowerCase().includes(qLower) ||
        opt.category.toLowerCase().includes(qLower)
    )
    : [];

  const matchedCustomers = qLower
    ? customers
      .filter(
        (c) =>
          c.customer_name.toLowerCase().includes(qLower) ||
          c.phone.includes(qLower) ||
          c.customer_code.toLowerCase().includes(qLower) ||
          (c.pan_no || '').toLowerCase().includes(qLower)
      )
      .slice(0, 4)
    : [];

  const matchedStockItems = qLower
    ? stockItems
      .filter(
        (s) =>
          s.item_name.toLowerCase().includes(qLower) ||
          (s.tag_no || '').toLowerCase().includes(qLower) ||
          (s.huid || '').toLowerCase().includes(qLower)
      )
      .slice(0, 4)
    : [];

  const handleAction = (actionId: string) => {
    setActiveMenuDropdown(null);
    if (actionId === 'branches' || actionId === 'branches_all') {
      if (actionId === 'branches_all' && !isBranchLocked) onSelectBranch('all');
      onSelectSection('branches');
      return;
    }
    if (actionId === 'add_branch') {
      if (onOpenAddBranch) onOpenAddBranch();
      else onSelectSection('branches');
      return;
    }
    if (actionId === 'branches_wise') {
      if (!isBranchLocked && selectedBranch === 'all' && branches.length > 0) {
        onSelectBranch(branches[0].id);
      }
      onSelectSection('branches');
      return;
    }
    if (actionId === 'analytics') {
      onOpenAnalytics();
      return;
    }
    if (actionId === 'bullion_rates') {
      if (onOpenBullionRates) onOpenBullionRates();
      return;
    }
    if (actionId === 'working_history') {
      if (onOpenWorkingHistory) onOpenWorkingHistory();
      return;
    }
    if (actionId === 'user_roles') {
      if (onOpenUserRoleManagement) onOpenUserRoleManagement();
      return;
    }
    if (actionId === 'theme_customizer') {
      setIsCustomizerOpen(true);
      return;
    }
    if (actionId === 'ai_assistant') {
      if (onOpenAiAssistant) onOpenAiAssistant();
      return;
    }

    if (onQuickAction) {
      onQuickAction(actionId);
    } else {
      if (
        actionId === 'sales_invoice' ||
        actionId === 'new_order' ||
        actionId === 'purchase' ||
        actionId === 'refinery_in'
      ) {
        onSelectSection('transactions');
      } else if (actionId === 'day_book' || actionId === 'debtors' || actionId === 'account_display') {
        onSelectSection('accounts');
      } else if (actionId === 'stock_report' || actionId === 'stock_refill' || actionId === 'audit') {
        onSelectSection('stock');
      } else if (actionId === 'catalogue') {
        onSelectSection('catalogue');
      } else if (actionId === 'reports') {
        onSelectSection('reports');
      } else if (actionId === 'gold_scheme') {
        onSelectSection('gold_scheme');
      } else if (actionId === 'messenger') {
        onSelectSection('messenger');
      } else if (actionId === 'backup' || actionId === 'usb_backup') {
        onSelectSection('backup');
      } else if (actionId === 'settings') {
        onSelectSection('settings');
      } else if (actionId === 'field_dictionary') {
        onSelectSection('field_dictionary');
      } else if (actionId === 'dashboard') {
        onSelectSection('dashboard');
      } else {
        onSelectSection('masters');
      }
    }
  };

  const currentMenu = MAIN_NAV_MENUS.find((m) => m.id === currentSection) || MAIN_NAV_MENUS[0];

  return (
    <header className="header-burgundy-top sticky top-0 z-[65] no-print select-none shadow-md">
      {/* ------------------------------------------------------------- */}
      {/* ROW 1: BRAND LOGO, CENTRAL SEARCH BAR, UTILITIES               */}
      {/* ------------------------------------------------------------- */}
      <div
        style={{ backgroundColor: '#97144d' }}
        className="w-full text-white px-4 sm:px-6 py-2.5 border-b border-white/10"
      >
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Brand Logo & Name */}
          <div
            onClick={() => handleAction('dashboard')}
            className="flex items-center space-x-2.5 cursor-pointer hover:opacity-95 transition"
            title="Go to Home Dashboard"
          >
            <div className="w-8 h-8 rounded-lg bg-white/20 border border-white/30 flex items-center justify-center font-black text-amber-300 text-lg shadow-xs">
              ▲
            </div>
            <div>
              <div className="text-lg font-black tracking-tight font-sans leading-none flex items-center space-x-1.5">
                <span>{companyName.toUpperCase()}</span>
              </div>
              <span className="text-[9.5px] font-medium tracking-widest uppercase text-rose-200 block mt-0.5">
                {tenantCode ? `${tenantCode} • ` : ''}ENTERPRISE SUITE
              </span>
            </div>
          </div>

          {/* Central Rounded Pill Search Bar */}
          <div className="relative flex-1 max-w-lg mx-2">
            <div className="relative flex items-center bg-white rounded-full px-3.5 py-1.5 shadow-sm border border-slate-200 text-slate-800">
              <Search className="w-4 h-4 text-slate-400 mr-2 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    if (matchedCustomers.length > 0 && onSelectCustomerShortcut) {
                      e.preventDefault();
                      setSearchQuery('');
                      onSelectCustomerShortcut(matchedCustomers[0]);
                    } else if (matchedStockItems.length > 0) {
                      e.preventDefault();
                      setSearchQuery('');
                      handleAction('barcode');
                    } else if (filteredSearch.length > 0) {
                      e.preventDefault();
                      setSearchQuery('');
                      handleAction(filteredSearch[0].action);
                    }
                  }
                }}
                placeholder="What are you looking for today? (Search customer, barcode, invoice...)"
                className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden"
              />
              <button
                type="button"
                className="p-0.5 text-slate-400 hover:text-[#97144d] transition cursor-pointer ml-1"
                title="Voice Search"
              >
                <Mic className="w-3.5 h-3.5" />
              </button>
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="p-0.5 text-slate-400 hover:text-black transition cursor-pointer ml-1 text-xs"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Live Search Popup Overlay (Customers, Stock Items & Screens) */}
            {searchQuery && (filteredSearch.length > 0 || matchedCustomers.length > 0 || matchedStockItems.length > 0) && (
              <div className="absolute left-0 right-0 top-full mt-2 bg-white border border-slate-200 rounded-2xl shadow-2xl p-2 z-[75] animate-in fade-in zoom-in-95 max-h-80 overflow-y-auto">
                {matchedCustomers.length > 0 && (
                  <div className="mb-1.5">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-3 py-1">
                      Customers Matching "{searchQuery}" (Enter to Sell)
                    </div>
                    {matchedCustomers.map((c) => (
                      <button
                        key={c.customer_code}
                        onClick={() => {
                          setSearchQuery('');
                          if (onSelectCustomerShortcut) onSelectCustomerShortcut(c);
                          else handleAction('customer_master');
                        }}
                        className="w-full text-left px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-900 hover:bg-rose-50 flex items-center justify-between gap-2 transition cursor-pointer"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-slate-900 break-words">{c.customer_name}</div>
                          <div className="text-[10.5px] font-mono text-slate-500">{c.phone}</div>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold shrink-0">
                          Customer → POS
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                {matchedStockItems.length > 0 && (
                  <div className="mb-1.5">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-3 py-1">
                      Inventory / Barcodes Matching "{searchQuery}"
                    </div>
                    {matchedStockItems.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => {
                          setSearchQuery('');
                          handleAction(s.tag_no ? 'barcode' : 'stock_report');
                        }}
                        className="w-full text-left px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-900 hover:bg-rose-50 flex items-center justify-between gap-2 transition cursor-pointer"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-slate-900 break-words">{s.item_name}</div>
                          <div className="text-[10.5px] font-mono text-slate-500">
                            {s.tag_no ? `${s.tag_no} • ` : ''}{s.purity}% • {s.net_wt}g
                          </div>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 font-bold shrink-0">
                          {s.is_loose ? 'Inward Loose' : 'Tagged Stock'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                {filteredSearch.length > 0 && (
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-3 py-1">
                      Screens & Actions Matching "{searchQuery}"
                    </div>
                    <div className="space-y-1">
                      {filteredSearch.map((opt, idx) => (
                        <button
                          key={idx}
                          onClick={() => {
                            setSearchQuery('');
                            handleAction(opt.action);
                          }}
                          className="w-full text-left px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-900 hover:bg-rose-50 flex items-center justify-between transition cursor-pointer"
                        >
                          <span>{opt.label}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#97144d]/10 text-[#97144d] font-bold">
                            {opt.category}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Utility Actions */}
          <div className="flex items-center space-x-2.5 text-xs font-semibold">
            {/* Branch Selector Dropdown (All Branches Consolidated vs Branch-Wise) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  if (!isBranchLocked) setShowBranchDropdown(!showBranchDropdown);
                }}
                disabled={isBranchLocked}
                data-testid="navbar-branch-switcher"
                className={`px-2.5 py-1 rounded-full border text-white font-bold transition flex items-center space-x-1.5 text-[11px] ${isBranchLocked
                  ? 'bg-black/35 border-amber-400/40 cursor-not-allowed opacity-90'
                  : 'bg-black/25 hover:bg-black/35 border-white/25 cursor-pointer'
                  }`}
                title={
                  isBranchLocked
                    ? `Branch-Locked (${getBranchDisplayName(branches, currentUser?.branchId || selectedBranch)})`
                    : 'Switch between All Branches Consolidated and Branch-Wise view'
                }
              >
                <Building2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="max-w-[135px] truncate">
                  {selectedBranch === 'all'
                    ? 'All Branches'
                    : getBranchDisplayName(branches, selectedBranch)}
                </span>
                {isBranchLocked ? (
                  <span className="inline-flex items-center space-x-0.5 text-[9px] px-1.5 py-0.2 rounded bg-amber-400/20 text-amber-200 border border-amber-300/30">
                    <Lock className="w-2.5 h-2.5 shrink-0" />
                    <span>Branch-Locked</span>
                  </span>
                ) : (
                  <ChevronDown className="w-3 h-3 opacity-80 shrink-0" />
                )}
              </button>

              {showBranchDropdown && !isBranchLocked && (
                <>
                  <div
                    className="fixed inset-0 z-[70]"
                    onClick={() => setShowBranchDropdown(false)}
                  />
                  <div className="absolute right-0 mt-2 w-72 bg-white border border-slate-200 rounded-2xl shadow-2xl p-2 z-[75] text-slate-900 text-xs animate-in fade-in">
                    <div className="px-3 py-1.5 border-b border-slate-100 mb-1 flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Branch Scope Mode
                      </span>
                      <span className="text-[10px] font-mono text-[#97144d] font-bold">
                        {branches.length} Showrooms
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onSelectBranch('all');
                        setShowBranchDropdown(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-xl transition cursor-pointer flex items-center justify-between ${selectedBranch === 'all'
                        ? 'bg-rose-50 text-[#97144d] font-bold'
                        : 'hover:bg-slate-50 text-slate-800 font-semibold'
                        }`}
                    >
                      <div>
                        <div>All Branches (Consolidated)</div>
                        <div className="text-[10px] text-slate-500 font-normal">
                          Combined data across all showrooms
                        </div>
                      </div>
                      {selectedBranch === 'all' && <Check className="w-4 h-4 text-[#97144d]" />}
                    </button>

                    <div className="my-1 border-t border-slate-100" />
                    <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Branch-Wise Filter
                    </div>

                    <div className="max-h-48 overflow-y-auto space-y-0.5">
                      {branches.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => {
                            onSelectBranch(b.id);
                            setShowBranchDropdown(false);
                          }}
                          className={`w-full text-left px-3 py-1.5 rounded-xl transition cursor-pointer flex items-center justify-between ${selectedBranch === b.id
                            ? 'bg-rose-50 text-[#97144d] font-bold'
                            : 'hover:bg-slate-50 text-slate-800 font-medium'
                            }`}
                        >
                          <div className="min-w-0 pr-2">
                            <div className="truncate">
                              <span className="font-mono text-[10px] text-slate-500 mr-1.5">{b.code}</span>
                              {b.shortName || b.name}
                            </div>
                            <div className="text-[10px] text-slate-500 truncate">{b.city} • {b.license}</div>
                          </div>
                          {selectedBranch === b.id && <Check className="w-4 h-4 text-[#97144d] shrink-0" />}
                        </button>
                      ))}
                    </div>

                    <div className="mt-1.5 pt-1.5 border-t border-slate-100 space-y-1">
                      {onOpenAddBranch && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowBranchDropdown(false);
                            onOpenAddBranch();
                          }}
                          className="w-full py-1.5 px-3 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[#97144d] font-bold text-center transition cursor-pointer"
                        >
                          + Add New Showroom Branch
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setShowBranchDropdown(false);
                          onSelectSection('branches');
                        }}
                        className="w-full py-2 px-3 rounded-xl bg-[#97144d] hover:bg-[#800f40] text-white font-bold text-center transition cursor-pointer"
                      >
                        Open All Branches Details Hub →
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Live Rates Ticker */}
            <div
              onClick={onOpenBullionRates}
              role="button"
              className="hidden lg:flex items-center space-x-2 px-3 py-1 rounded-xl bg-black/20 hover:bg-black/30 border border-white/20 text-white cursor-pointer transition text-[11px] font-mono"
              title="Click to open Live Bullion Rates Center"
            >
              <TrendingUp className="w-3.5 h-3.5 text-amber-300" />
              <span className="text-amber-200 font-semibold hidden xl:inline">India Spot:</span>
              <span>24K: ₹{gold24kRate.toLocaleString('en-IN')}/g</span>
              <span className="opacity-40">•</span>
              <span>22K: ₹{gold22kRate.toLocaleString('en-IN')}/g</span>
              <span className="opacity-40">•</span>
              <span>Ag: ₹{silverRate.toLocaleString('en-IN')}/g</span>
              {bullionIsStale && !bullionIsLive && (
                <span className="ml-1 px-1.5 py-0.2 rounded bg-amber-400/25 text-amber-200 border border-amber-300/40 text-[9px] font-sans font-bold">
                  STALE
                </span>
              )}
            </div>

            {/* Support */}
            <button
              onClick={onOpenAiAssistant}
              className="text-white/90 hover:text-white transition cursor-pointer hidden sm:inline text-xs"
            >
              Support
            </button>

            {/* Audit History */}
            {onOpenWorkingHistory && (
              <button
                onClick={onOpenWorkingHistory}
                className="text-white/90 hover:text-white transition cursor-pointer hidden sm:inline text-xs"
              >
                History
              </button>
            )}

            {/* Open Digital Billing Button */}
            <button
              onClick={() => handleAction('sales_invoice')}
              className="px-3.5 py-1.5 bg-white text-[#97144d] hover:bg-rose-50 rounded-full font-bold shadow-xs transition cursor-pointer text-xs flex items-center space-x-1"
            >
              <span>+ Sales POS</span>
            </button>

            {/* User Profile & Role Dropdown */}
            {currentUser && (
              <div className="relative">
                <button
                  onClick={() => setShowRoleDropdown(!showRoleDropdown)}
                  className="px-3 py-1 rounded-full bg-black/25 hover:bg-black/35 border border-white/25 text-white font-bold transition flex items-center space-x-1 cursor-pointer text-xs"
                >
                  <span className="truncate max-w-[90px]">{currentUser.name}</span>
                  <span className="text-[10px] opacity-75 font-normal">({activeRole})</span>
                  <ChevronDown className="w-3 h-3 ml-0.5" />
                </button>

                {showRoleDropdown && (
                  <>
                    <div
                      className="fixed inset-0 z-[70]"
                      onClick={() => setShowRoleDropdown(false)}
                    />
                    <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-2xl shadow-2xl p-2 z-[75] text-slate-900 text-xs animate-in fade-in">
                      <div className="px-3 py-2 border-b border-slate-100 mb-1">
                        <span className="text-[10px] text-slate-500 block font-medium">Logged in Staff</span>
                        <span className="font-bold text-sm text-[#97144d]">
                          {currentUser.name} ({activeRole})
                        </span>
                      </div>
                      {onOpenUserRoleManagement && isRbacAdmin && (
                        <button
                          onClick={() => {
                            setShowRoleDropdown(false);
                            onOpenUserRoleManagement();
                          }}
                          className="w-full text-left px-3 py-2 rounded-xl hover:bg-rose-50 transition cursor-pointer font-semibold text-[#97144d]"
                        >
                          Add Employee &amp; Manage Roles
                        </button>
                      )}
                      {onOpenWorkingHistory && (
                        <button
                          onClick={() => {
                            setShowRoleDropdown(false);
                            onOpenWorkingHistory();
                          }}
                          className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-100 text-slate-800 transition cursor-pointer font-medium"
                        >
                          System Audit Trail
                        </button>
                      )}
                      <div className="border-t border-slate-100 my-1" />
                      <button
                        onClick={() => {
                          setShowRoleDropdown(false);
                          onLogout();
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 font-bold transition cursor-pointer flex items-center space-x-1.5"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* ROW 2 & ROW 3 WRAPPER: Keeps hover submenu visible while      */}
      {/* moving cursor from top menu down into Row 3 submenu capsule   */}
      {/* ------------------------------------------------------------- */}
      <div onMouseLeave={() => setHoveredMenu(null)}>
        <nav
          style={{ backgroundColor: '#831244' }}
          className="nav-burgundy-bar w-full text-white px-4 sm:px-6 py-2 select-none border-t border-white/10 shadow-xs relative z-40"
        >
          <div className="max-w-7xl mx-auto flex flex-wrap items-center gap-1.5 sm:gap-2.5 text-xs font-semibold text-white/95">
            {MAIN_NAV_MENUS.map((menu) => {
              const isSelected = hoveredMenu ? hoveredMenu === menu.id : currentSection === menu.id;
              const hasSubItems = menu.subItems && menu.subItems.length > 0;
              const isAllowed = hasNavSectionAccess(currentUser, menu.id, roleDefs);

              if (!isAllowed) return null;

              return (
                <div
                  key={menu.id}
                  className="relative shrink-0"
                  onMouseEnter={() => setHoveredMenu(menu.id)}
                >
                  <button
                    onClick={() => {
                      setActiveMenuDropdown(null);
                      setHoveredMenu(null);
                      onSelectSection(menu.id);
                    }}
                    className={`flex items-center space-x-1 py-1 px-2.5 rounded-lg hover:text-white cursor-pointer whitespace-nowrap transition text-xs font-semibold ${isSelected
                      ? 'bg-white/20 text-amber-300 font-bold shadow-xs border border-white/20'
                      : 'text-white/90 hover:bg-white/10'
                      }`}
                    title={`Open ${menu.label} module`}
                  >
                    <span>{menu.label}</span>
                    {menu.id === 'messenger' && unreadChatCount > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 text-[9.5px] font-black">
                        {unreadChatCount}
                      </span>
                    )}
                    {hasSubItems && menu.id !== 'dashboard' && (
                      <ChevronDown
                        className={`w-3 h-3 transition-transform duration-200 ${isSelected ? 'text-amber-300' : 'opacity-70'
                          }`}
                      />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </nav>

        {/* ROW 3: SUBMENU CAPSULE BAR */}
        <div
          style={{ backgroundColor: '#75103d' }}
          className="nav-burgundy-subbar w-full text-white px-4 sm:px-6 py-1.5 border-t border-white/10 shadow-inner select-none"
        >
          <div className="max-w-7xl mx-auto flex items-center justify-between overflow-x-auto scrollbar-none gap-3">
            {/* Submenu Capsule */}
            {(() => {
              const activeSubBarMenu = hoveredMenu
                ? MAIN_NAV_MENUS.find((m) => m.id === hoveredMenu) || currentMenu
                : currentMenu;
              return (
                <div className="flex items-center space-x-2">
                  <div className="flex items-center space-x-1 bg-black/25 p-1 rounded-xl text-xs font-semibold shadow-inner">
                    <span className="text-amber-300 text-[11px] font-bold px-2 py-0.5 uppercase tracking-wider flex items-center space-x-1 shrink-0">
                      <span>{activeSubBarMenu?.label}:</span>
                    </span>
                    {(activeSubBarMenu?.subItems || [])
                      .filter((sub) => {
                        const mapped = mapActionToModuleAndPerm(sub.action);
                        return hasModulePermission(currentUser, mapped.moduleKey, mapped.action, roleDefs);
                      })
                      .map((sub) => {
                        const isSubActive =
                          (activeSubBarMenu?.id === 'masters' && masterSubView === sub.action) ||
                          (activeSubBarMenu?.id === 'transactions' && transSubView === sub.action) ||
                          (activeSubBarMenu?.id === 'accounts' &&
                            (accSubView === sub.action || (sub.action === 'debtors' && accSubView === 'book_display'))) ||
                          (activeSubBarMenu?.id === 'stock' &&
                            (stockSubView === sub.action || (sub.action === 'audit' && stockSubView === 'audit'))) ||
                          (currentSection === sub.action);

                        return (
                          <button
                            key={sub.id}
                            onClick={() => handleAction(sub.action)}
                            className={`px-3 py-1 rounded-lg transition-all cursor-pointer whitespace-nowrap text-xs flex items-center space-x-1.5 ${isSubActive
                              ? 'bg-white text-[#831244] font-bold shadow-xs'
                              : 'text-white/85 hover:text-white hover:bg-white/10'
                              }`}
                            title={sub.description || sub.label}
                          >
                            <span>{sub.label}</span>
                            {sub.hotkey && (
                              <span
                                className={`text-[9.5px] font-mono px-1 rounded ${isSubActive ? 'bg-rose-100 text-[#831244]' : 'bg-black/25 text-rose-200'
                                  }`}
                              >
                                {sub.hotkey}
                              </span>
                            )}
                          </button>
                        );
                      })}
                  </div>
                </div>
              );
            })()}

            {/* Quick Info on Right: Active Branch & Hotkey prompt */}
            <div className="hidden sm:flex items-center space-x-3 text-[11px] font-semibold text-rose-200">
              <div className="flex items-center space-x-1.5 opacity-80">
                <Keyboard className="w-3.5 h-3.5 text-amber-300" />
                <span>F1-F12 Hotkeys Active</span>
              </div>
              <span className="opacity-40">•</span>
              <button
                type="button"
                onClick={() => handleAction('branches')}
                className="text-white hover:text-amber-300 font-medium underline decoration-dotted cursor-pointer transition"
                title="Open All Branches Consolidated & Branch-Wise Hub"
              >
                {getBranchDisplayName(branches, selectedBranch)}
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
