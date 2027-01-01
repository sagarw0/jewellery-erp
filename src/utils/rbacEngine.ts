import {
  AuditLogEntry,
  AuthUser,
  DynamicRoleDefinition,
  NavSection,
  RbacModuleKey,
  RbacModulePermissionMap,
  RolePermissionAction,
  UserRole,
} from '../types/erp';
import { localDb } from '../db/database';
import { cloudService } from '../lib/supabase';
import { resolveActiveTenantId } from './tenantEngine';

export const RBAC_ACTIONS: { key: RolePermissionAction; label: string; short: string }[] = [
  { key: 'view', label: 'View', short: 'View' },
  { key: 'add', label: 'Add / Create', short: 'Add' },
  { key: 'edit', label: 'Edit / Modify', short: 'Edit' },
  { key: 'delete', label: 'Delete', short: 'Del' },
  { key: 'print', label: 'Print', short: 'Print' },
  { key: 'download', label: 'Download / Export', short: 'Export' },
  { key: 'approve', label: 'Approve', short: 'Appr' },
  { key: 'configure', label: 'Configure', short: 'Cfg' },
];

export const RBAC_MODULES: {
  key: RbacModuleKey;
  label: string;
  navSection: NavSection;
  subView?: string;
}[] = [
  { key: 'dashboard', label: 'Executive Dashboard & Analytics', navSection: 'dashboard' },
  { key: 'item_creation', label: 'Item Creation', navSection: 'masters', subView: 'item_creation' },
  { key: 'opening_stock', label: 'Opening Stock', navSection: 'masters', subView: 'item_creation' },
  { key: 'barcode', label: 'Barcode Creation & Printing', navSection: 'masters', subView: 'barcode' },
  { key: 'stock_transfer', label: 'Stock Transfer (Loose ↔ Barcode)', navSection: 'masters', subView: 'barcode' },
  { key: 'sales', label: 'Sales Invoice (POS)', navSection: 'transactions', subView: 'sales_invoice' },
  { key: 'purchase', label: 'Purchase Invoice', navSection: 'transactions', subView: 'purchase' },
  { key: 'order_booking', label: 'Custom Order Booking', navSection: 'transactions', subView: 'new_order' },
  { key: 'refinery', label: 'Refinery / Melting Inward', navSection: 'transactions', subView: 'refinery_in' },
  { key: 'accounts', label: 'Accounts, Day Book & Ledgers', navSection: 'accounts', subView: 'day_book' },
  { key: 'bullion_rates', label: 'Live Bullion Rates & Config', navSection: 'settings' },
  { key: 'reports', label: 'Reports & Audit Statements', navSection: 'reports' },
  { key: 'gold_scheme', label: 'Gold Scheme (Bhishi)', navSection: 'gold_scheme' },
  { key: 'catalogue', label: 'Digital Jewellery Catalogue', navSection: 'catalogue' },
  { key: 'branches', label: 'Multi-Branch Hub', navSection: 'branches' },
  { key: 'messenger', label: 'Showroom / Partner Messenger', navSection: 'messenger' },
  { key: 'backup', label: 'Backup & Export Vault', navSection: 'backup' },
  { key: 'settings', label: 'System Settings & Masters', navSection: 'settings' },
  { key: 'employee_access', label: 'Employee & Role Access Management', navSection: 'settings' },
];

function fullAccessSet(): Record<RolePermissionAction, boolean> {
  return {
    view: true,
    add: true,
    edit: true,
    delete: true,
    print: true,
    download: true,
    approve: true,
    configure: true,
  };
}

function emptyAccessSet(): Record<RolePermissionAction, boolean> {
  return {
    view: false,
    add: false,
    edit: false,
    delete: false,
    print: false,
    download: false,
    approve: false,
    configure: false,
  };
}

function buildModuleMap(
  overrides: Partial<Record<RbacModuleKey, Partial<Record<RolePermissionAction, boolean>>>>
): RbacModulePermissionMap {
  const map: RbacModulePermissionMap = {};
  RBAC_MODULES.forEach((m) => {
    const ov = overrides[m.key];
    map[m.key] = ov ? { ...emptyAccessSet(), ...ov } : emptyAccessSet();
  });
  return map;
}

export function buildAllFullPermissions(): RbacModulePermissionMap {
  const map: RbacModulePermissionMap = {};
  RBAC_MODULES.forEach((m) => {
    map[m.key] = fullAccessSet();
  });
  return map;
}

const RAW_DEFAULT_ROLE_DEFINITIONS: Omit<DynamicRoleDefinition, 'tenant_id'>[] = [
  {
    id: 'role-super-admin',
    role_name: 'Super Admin',
    description: 'Root unrestricted access across all ERP modules, branches, RBAC, and tenant controls.',
    is_system: true,
    is_active: true,
    permissions: buildAllFullPermissions(),
  },
  {
    id: 'role-owner',
    role_name: 'Owner',
    description: 'Showroom Owner alias with full administrative privileges across all modules.',
    is_system: true,
    is_active: true,
    permissions: buildAllFullPermissions(),
  },
  {
    id: 'role-admin',
    role_name: 'Admin',
    description: 'Administrative controller for showroom operations, masters, rates, and staff supervision.',
    is_system: true,
    is_active: true,
    permissions: buildAllFullPermissions(),
  },
  {
    id: 'role-manager',
    role_name: 'Manager',
    description: 'Branch & showroom operations manager with stock approvals and reporting.',
    is_system: false,
    is_active: true,
    permissions: buildModuleMap({
      dashboard: { view: true, print: true, download: true },
      item_creation: { view: true, add: true, edit: true, print: true },
      opening_stock: { view: true, add: true, edit: true, approve: true },
      barcode: { view: true, add: true, edit: true, print: true, download: true, configure: true },
      stock_transfer: { view: true, add: true, edit: true, approve: true, print: true, download: true },
      sales: { view: true, add: true, edit: true, print: true, download: true, approve: true, configure: true },
      purchase: { view: true, add: true, edit: true, print: true, approve: true },
      order_booking: { view: true, add: true, edit: true, print: true, approve: true },
      refinery: { view: true, add: true, edit: true, print: true },
      accounts: { view: true, add: true, edit: true, print: true, download: true },
      bullion_rates: { view: true, configure: true },
      reports: { view: true, print: true, download: true },
      gold_scheme: { view: true, add: true, edit: true, print: true },
      catalogue: { view: true, add: true, edit: true, configure: true },
      branches: { view: true },
      messenger: { view: true, add: true },
    }),
  },
  {
    id: 'role-cashier',
    role_name: 'Cashier',
    description: 'Front-counter POS billing, scheme receipts, and Day Book view.',
    is_system: false,
    is_active: true,
    permissions: buildModuleMap({
      dashboard: { view: true },
      sales: { view: true, add: true, print: true },
      gold_scheme: { view: true, add: true, print: true },
      accounts: { view: true, add: true, print: true },
      catalogue: { view: true },
      branches: { view: true },
      messenger: { view: true, add: true },
    }),
  },
  {
    id: 'role-sales-exec',
    role_name: 'Sales Executive',
    description: 'Showroom counter sales, custom order booking, and digital catalogue sharing.',
    is_system: false,
    is_active: true,
    permissions: buildModuleMap({
      dashboard: { view: true },
      sales: { view: true, add: true, print: true },
      order_booking: { view: true, add: true, edit: true, print: true },
      catalogue: { view: true, print: true },
      gold_scheme: { view: true, add: true },
      barcode: { view: true },
      messenger: { view: true, add: true },
    }),
  },
  {
    id: 'role-inventory-mgr',
    role_name: 'Inventory Manager',
    description: 'Complete item master, opening stock, barcoding, transfers, and supplier purchases.',
    is_system: false,
    is_active: true,
    permissions: buildModuleMap({
      dashboard: { view: true },
      item_creation: { view: true, add: true, edit: true, print: true },
      opening_stock: { view: true, add: true, edit: true, approve: true },
      barcode: { view: true, add: true, edit: true, delete: true, print: true, download: true, configure: true },
      stock_transfer: { view: true, add: true, edit: true, approve: true, print: true, download: true, configure: true },
      purchase: { view: true, add: true, edit: true, print: true, download: true },
      refinery: { view: true, add: true, edit: true, print: true },
      reports: { view: true, print: true, download: true },
      catalogue: { view: true, add: true, edit: true, configure: true },
    }),
  },
  {
    id: 'role-barcode-op',
    role_name: 'Barcode Operator',
    description: 'Barcode generation, image upload, weight scale entry, and thermal label printing.',
    is_system: false,
    is_active: true,
    permissions: buildModuleMap({
      dashboard: { view: true },
      item_creation: { view: true },
      opening_stock: { view: true },
      barcode: { view: true, add: true, edit: true, print: true, download: true, configure: true },
      stock_transfer: { view: true, add: true, edit: true, print: true, download: true },
      catalogue: { view: true },
    }),
  },
  {
    id: 'role-accountant',
    role_name: 'Accountant',
    description: 'Financial accounting, GST audits, P&L, Trial Balance, and rate verification.',
    is_system: false,
    is_active: true,
    permissions: buildModuleMap({
      dashboard: { view: true, print: true, download: true },
      accounts: { view: true, add: true, edit: true, print: true, download: true, approve: true },
      reports: { view: true, print: true, download: true },
      purchase: { view: true, add: true, edit: true, print: true, download: true },
      sales: { view: true, print: true, download: true },
      bullion_rates: { view: true },
      branches: { view: true },
      messenger: { view: true, add: true },
    }),
  },
  {
    id: 'role-karagir',
    role_name: 'Karagir',
    description: 'Artisan job cards, custom order progress & manufacturing uploads.',
    is_system: false,
    is_active: true,
    permissions: buildModuleMap({
      order_booking: { view: true, edit: true, print: true },
      messenger: { view: true, add: true },
    }),
  },
  {
    id: 'role-vendor',
    role_name: 'Vendor',
    description: 'Supplier PO portal, low-stock refill notifications & vendor chat.',
    is_system: false,
    is_active: true,
    permissions: buildModuleMap({
      purchase: { view: true },
      messenger: { view: true, add: true },
    }),
  },
];

export const DEFAULT_ROLE_DEFINITIONS: DynamicRoleDefinition[] = RAW_DEFAULT_ROLE_DEFINITIONS.map(
  (r) => ({ ...r, tenant_id: 'default' })
);

export function isSuperAdminUser(user?: AuthUser | null): boolean {
  if (!user) return false;
  const codeUp = (user.code || '').toUpperCase();
  if (codeUp === 'OWNER-01' || user.isOwner) return true;
  const roleList = [user.role, ...(user.roles || [])].map((r) => String(r || '').toLowerCase());
  return roleList.includes('owner') || roleList.includes('super admin');
}

export function loadTenantRoleDefinitions(tenantId?: string): DynamicRoleDefinition[] {
  const tid = tenantId || resolveActiveTenantId();
  const saved = localDb.getTable<DynamicRoleDefinition[]>('erp_roles_permissions', [], tid);
  const merged = new Map<string, DynamicRoleDefinition>();
  DEFAULT_ROLE_DEFINITIONS.forEach((d) => merged.set(d.role_name.toLowerCase(), { ...d, tenant_id: tid }));
  if (Array.isArray(saved)) {
    saved.forEach((s) => {
      if (!s?.role_name) return;
      merged.set(s.role_name.toLowerCase(), {
        ...s,
        tenant_id: tid,
      });
    });
  }
  return Array.from(merged.values());
}

export function saveTenantRoleDefinition(
  roleDef: DynamicRoleDefinition,
  tenantId?: string
): DynamicRoleDefinition[] {
  const tid = tenantId || resolveActiveTenantId();
  const current = loadTenantRoleDefinitions(tid);
  const key = roleDef.role_name.trim().toLowerCase();
  const cleanDef: DynamicRoleDefinition = {
    ...roleDef,
    id: roleDef.id || `role-${key.replace(/[^a-z0-9]+/g, '-')}`,
    tenant_id: tid,
    role_name: roleDef.role_name.trim(),
    updated_at: new Date().toISOString(),
  };

  const existsIdx = current.findIndex(
    (r) => r.role_name.trim().toLowerCase() === key || (roleDef.id && r.id === roleDef.id)
  );
  const next =
    existsIdx >= 0
      ? current.map((r, i) => (i === existsIdx ? cleanDef : r))
      : [...current, cleanDef];

  localDb.saveTable('erp_roles_permissions', next, tid);
  cloudService.saveRolePermission(cleanDef, tid);
  return next;
}

export function resolveEffectivePermissions(
  user?: AuthUser | null,
  roleDefs?: DynamicRoleDefinition[],
  tenantId?: string
): {
  isSuperAdmin: boolean;
  isSuspended: boolean;
  roles: string[];
  permissions: RbacModulePermissionMap;
} {
  if (!user) {
    return { isSuperAdmin: false, isSuspended: true, roles: [], permissions: {} };
  }
  const statusStr = String((user as any).status || 'Active').toLowerCase();
  if (statusStr === 'suspended' || statusStr === 'inactive') {
    return { isSuperAdmin: false, isSuspended: true, roles: [], permissions: {} };
  }

  const assignedRoles = Array.from(
    new Set([user.role, ...(user.roles || [])].map((r) => String(r || '').trim()).filter(Boolean))
  );

  if (isSuperAdminUser(user)) {
    return {
      isSuperAdmin: true,
      isSuspended: false,
      roles: assignedRoles,
      permissions: buildAllFullPermissions(),
    };
  }

  const defs = roleDefs || loadTenantRoleDefinitions(tenantId || user.tenantId);
  const unionMap = buildModuleMap({});

  for (const rName of assignedRoles) {
    const def = defs.find((d) => d.role_name.toLowerCase() === rName.toLowerCase());
    if (!def || def.is_active === false) continue;
    RBAC_MODULES.forEach((mod) => {
      const rolePerms = def.permissions?.[mod.key];
      if (!rolePerms) return;
      RBAC_ACTIONS.forEach((act) => {
        if (rolePerms[act.key]) {
          unionMap[mod.key]![act.key] = true;
        }
      });
    });
  }

  // Merge individual per-employee overrides (explicit true/false overrides union)
  if (user.module_permissions) {
    RBAC_MODULES.forEach((mod) => {
      const empOv = user.module_permissions?.[mod.key];
      if (!empOv) return;
      RBAC_ACTIONS.forEach((act) => {
        if (typeof empOv[act.key] === 'boolean') {
          unionMap[mod.key]![act.key] = empOv[act.key]!;
        }
      });
    });
  }

  return {
    isSuperAdmin: false,
    isSuspended: false,
    roles: assignedRoles,
    permissions: unionMap,
  };
}

export function hasModulePermission(
  user: AuthUser | null | undefined,
  moduleKey: RbacModuleKey,
  action: RolePermissionAction = 'view',
  roleDefs?: DynamicRoleDefinition[]
): boolean {
  const resolved = resolveEffectivePermissions(user, roleDefs);
  if (resolved.isSuspended) return false;
  if (resolved.isSuperAdmin) return true;
  return Boolean(resolved.permissions?.[moduleKey]?.[action]);
}

export function hasNavSectionAccess(
  user: AuthUser | null | undefined,
  section: NavSection,
  roleDefs?: DynamicRoleDefinition[]
): boolean {
  const resolved = resolveEffectivePermissions(user, roleDefs);
  if (resolved.isSuspended) return false;
  if (resolved.isSuperAdmin) return true;
  return RBAC_MODULES.some(
    (m) => m.navSection === section && Boolean(resolved.permissions?.[m.key]?.view)
  );
}

export function mapActionToModuleAndPerm(
  actionId: string
): { moduleKey: RbacModuleKey; action: RolePermissionAction; label: string } {
  switch (actionId) {
    case 'item_creation':
      return { moduleKey: 'item_creation', action: 'view', label: 'Item Creation' };
    case 'opening_stock':
      return { moduleKey: 'opening_stock', action: 'view', label: 'Opening Stock' };
    case 'barcode':
      return { moduleKey: 'barcode', action: 'view', label: 'Barcode Management' };
    case 'stock_transfer':
      return { moduleKey: 'stock_transfer', action: 'view', label: 'Stock Transfer' };
    case 'sales_invoice':
      return { moduleKey: 'sales', action: 'view', label: 'Sales Invoice (POS)' };
    case 'purchase':
      return { moduleKey: 'purchase', action: 'view', label: 'Purchase Invoice' };
    case 'new_order':
      return { moduleKey: 'order_booking', action: 'view', label: 'Custom Order Booking' };
    case 'refinery_in':
      return { moduleKey: 'refinery', action: 'view', label: 'Refinery Inward' };
    case 'day_book':
    case 'debtors':
    case 'book_display':
    case 'account_display':
    case 'ac_master':
    case 'account_master':
    case 'customer_master':
    case 'vendor_master':
    case 'karagir_master':
      return {
        moduleKey:
          actionId === 'ac_master' ||
          actionId === 'account_master' ||
          actionId === 'customer_master' ||
          actionId === 'vendor_master' ||
          actionId === 'karagir_master'
            ? 'settings'
            : 'accounts',
        action: 'view',
        label: actionId.replace(/_/g, ' ').toUpperCase(),
      };
    case 'stock_report':
    case 'stock_refill':
    case 'audit':
      return { moduleKey: 'barcode', action: 'view', label: 'Vault Stock Report' };
    case 'bullion_rates':
      return { moduleKey: 'bullion_rates', action: 'view', label: 'Live Bullion Rates' };
    case 'user_roles':
      return { moduleKey: 'employee_access', action: 'configure', label: 'Employee & Role RBAC' };
    case 'catalogue':
      return { moduleKey: 'catalogue', action: 'view', label: 'Digital Catalogue' };
    case 'gold_scheme':
      return { moduleKey: 'gold_scheme', action: 'view', label: 'Gold Scheme' };
    case 'messenger':
      return { moduleKey: 'messenger', action: 'view', label: 'Messenger' };
    case 'backup':
      return { moduleKey: 'backup', action: 'view', label: 'Backup Manager' };
    case 'settings':
      return { moduleKey: 'settings', action: 'view', label: 'System Settings' };
    case 'branches':
    case 'branches_all':
    case 'branches_wise':
    case 'add_branch':
      return {
        moduleKey: 'branches',
        action: actionId === 'add_branch' ? 'add' : 'view',
        label: 'Branch Hub',
      };
    case 'analytics':
      return { moduleKey: 'dashboard', action: 'view', label: 'Business Analytics' };
    case 'download_user_guide':
      return { moduleKey: 'dashboard', action: 'view', label: 'User Guide (PDF)' };
    default:
      return { moduleKey: 'dashboard', action: 'view', label: actionId };
  }
}

export function getRbacAuditLogs(tenantId?: string): AuditLogEntry[] {
  const tid = tenantId || resolveActiveTenantId();
  return localDb.getTable<AuditLogEntry[]>('erp_audit_logs', [], tid);
}

export function recordRbacAuditLog(
  entry: Omit<AuditLogEntry, 'id' | 'tenant_id' | 'created_at'>,
  tenantId?: string
): AuditLogEntry {
  const tid = tenantId || resolveActiveTenantId();
  const full: AuditLogEntry = {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    tenant_id: tid,
    created_at: new Date().toISOString(),
    ...entry,
  };
  const existing = getRbacAuditLogs(tid);
  localDb.saveTable('erp_audit_logs', [full, ...existing].slice(0, 150), tid);
  cloudService.saveAuditLog(full, tid);
  return full;
}
