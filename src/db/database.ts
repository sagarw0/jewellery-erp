// ==============================================================================
// SWARNA JEWELLERY ERP - LOCAL DATABASE REPOSITORY LAYER
// Strictly sorted table CRUD operations persisted directly on the user's laptop
// ==============================================================================

import {
  AccountMaster,
  CustomerRecord,
  Vendor,
  Karagir,
  NewOrderBookingRecord,
  PurchaseRecord,
  RefineryRecord,
  DayBookEntry,
  StockItem,
  StockRefillItem,
} from '../types/erp';
import { ManagedUser, INITIAL_STAFF_USERS } from '../components/common/UserRoleManagementModal';
import {
  INITIAL_ACCOUNTS,
  INITIAL_DEBTORS,
  INITIAL_SAMPLE_CUSTOMERS,
  INITIAL_VENDORS,
  INITIAL_KARAGIRS,
  INITIAL_ORDERS,
  INITIAL_REFINERY,
  INITIAL_PURCHASES,
  INITIAL_DAYBOOK,
  INITIAL_STOCK,
  INITIAL_STOCK_REFILL_ITEMS,
} from '../utils/mockData';
import { debtorsToCustomers } from '../utils/accountingEngine';
import {
  buildCleanChartOfAccounts,
  DEFAULT_TENANT_ID,
  getRegisteredTenants,
  getScopedStorageKey,
  resolveActiveTenantFromBrowser,
} from '../utils/tenantEngine';
import { TABLE_NAMES, DatabaseExportPayload } from './schema';
export type { DatabaseExportPayload };

export class TableRepository<T, K extends keyof T> {
  private tableName: string;
  private primaryKey: K;
  private defaultData: T[];

  constructor(tableName: string, primaryKey: K, defaultData: T[]) {
    this.tableName = tableName;
    this.primaryKey = primaryKey;
    this.defaultData = defaultData;
  }

  private getStorageKey(explicitTenantId?: string): string {
    return getScopedStorageKey(this.tableName, explicitTenantId);
  }

  getAll(explicitTenantId?: string): T[] {
    const resolvedTenant = explicitTenantId
      ? getRegisteredTenants().find((t) => t.id === explicitTenantId) || resolveActiveTenantFromBrowser().tenant
      : resolveActiveTenantFromBrowser().tenant;
    const tId = explicitTenantId || resolvedTenant.id;
    try {
      if (typeof localStorage !== 'undefined') {
        const data = localStorage.getItem(this.getStorageKey(tId));
        if (data !== null) {
          return JSON.parse(data) as T[];
        }
        // Preserve backward compatibility for pre-existing demo storage on Akshay Jewellers only
        if (tId === DEFAULT_TENANT_ID) {
          const legacy = localStorage.getItem(this.tableName);
          if (legacy !== null) {
            return JSON.parse(legacy) as T[];
          }
        }
      }
    } catch (e) {
      console.warn(`[LocalDB] Error reading ${this.tableName}:`, e);
    }
    if (resolvedTenant.is_demo) return this.defaultData;
    if (this.tableName === TABLE_NAMES.ACCOUNTS) {
      return buildCleanChartOfAccounts() as unknown as T[];
    }
    return [];
  }

  getById(id: T[K]): T | undefined {
    const list = this.getAll();
    return list.find((item) => item[this.primaryKey] === id);
  }

  save(record: T): T[] {
    const current = this.getAll();
    const idVal = record[this.primaryKey];
    const index = current.findIndex((item) => item[this.primaryKey] === idVal);

    let updated: T[];
    if (index >= 0) {
      updated = [...current];
      updated[index] = record;
    } else {
      updated = [record, ...current];
    }
    this.persist(updated);
    return updated;
  }

  delete(id: T[K]): T[] {
    const current = this.getAll();
    const updated = current.filter((item) => item[this.primaryKey] !== id);
    this.persist(updated);
    return updated;
  }

  saveAll(records: T[], explicitTenantId?: string): T[] {
    this.persist(records, explicitTenantId);
    return records;
  }

  clear(explicitTenantId?: string): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(this.getStorageKey(explicitTenantId));
      }
    } catch (e) {
      console.warn(`[LocalDB] Error clearing ${this.tableName}:`, e);
    }
  }

  reset(): T[] {
    const { tenant } = resolveActiveTenantFromBrowser();
    const fallback = tenant.is_demo
      ? this.defaultData
      : this.tableName === TABLE_NAMES.ACCOUNTS
        ? (buildCleanChartOfAccounts() as unknown as T[])
        : [];
    this.persist(fallback, tenant.id);
    return fallback;
  }

  count(): number {
    return this.getAll().length;
  }

  private persist(data: T[], explicitTenantId?: string): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(this.getStorageKey(explicitTenantId), JSON.stringify(data));
      }
    } catch (e) {
      console.error(`[LocalDB] Error persisting ${this.tableName}:`, e);
    }
  }
}

export const localDb = {
  getTable<T>(key: string, defaultVal: T, explicitTenantId?: string): T {
    const tId = explicitTenantId || resolveActiveTenantFromBrowser().tenant.id;
    try {
      if (typeof localStorage !== 'undefined') {
        const stored = localStorage.getItem(getScopedStorageKey(key, tId));
        if (stored !== null) return JSON.parse(stored) as T;
        if (tId === DEFAULT_TENANT_ID) {
          const legacy = localStorage.getItem(key);
          if (legacy !== null) return JSON.parse(legacy) as T;
        }
      }
    } catch (e) {
      console.warn(`[localDb] Failed to read ${key}:`, e);
    }
    return defaultVal;
  },
  saveTable<T>(key: string, data: T, explicitTenantId?: string): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(getScopedStorageKey(key, explicitTenantId), JSON.stringify(data));
      }
    } catch (e) {
      console.error(`[localDb] Failed to save ${key}:`, e);
    }
  },
  removeTable(key: string): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(getScopedStorageKey(key));
      }
    } catch (e) {
      console.warn(`[localDb] Failed to remove ${key}:`, e);
    }
  },
};

export const db = {
  accounts: new TableRepository<AccountMaster, 'account_code'>(TABLE_NAMES.ACCOUNTS, 'account_code', INITIAL_ACCOUNTS),
  customers: new TableRepository<CustomerRecord, 'id'>(
    TABLE_NAMES.CUSTOMERS,
    'id',
    [...debtorsToCustomers(INITIAL_DEBTORS.slice(0, 4)), ...INITIAL_SAMPLE_CUSTOMERS]
  ),
  vendors: new TableRepository<Vendor, 'id'>(TABLE_NAMES.VENDORS, 'id', INITIAL_VENDORS),
  karagirs: new TableRepository<Karagir, 'id'>(TABLE_NAMES.KARAGIRS, 'id', INITIAL_KARAGIRS),
  orders: new TableRepository<NewOrderBookingRecord, 'id'>(TABLE_NAMES.ORDERS, 'id', INITIAL_ORDERS),
  purchases: new TableRepository<PurchaseRecord, 'id'>(TABLE_NAMES.PURCHASES, 'id', INITIAL_PURCHASES),
  refineries: new TableRepository<RefineryRecord, 'id'>(TABLE_NAMES.REFINERIES, 'id', INITIAL_REFINERY),
  daybook: new TableRepository<DayBookEntry, 'id'>(TABLE_NAMES.DAYBOOK, 'id', INITIAL_DAYBOOK),
  stock: new TableRepository<StockItem, 'id'>(TABLE_NAMES.STOCK, 'id', INITIAL_STOCK),
  stockRefill: new TableRepository<StockRefillItem, 'id'>(TABLE_NAMES.STOCK_REFILL, 'id', INITIAL_STOCK_REFILL_ITEMS),
  staffUsers: new TableRepository<ManagedUser, 'code'>(TABLE_NAMES.STAFF_USERS, 'code', INITIAL_STAFF_USERS),

  exportAll(): DatabaseExportPayload {
    return {
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      appName: 'Swarna Jewellery ERP',
      recordCount:
        this.accounts.count() +
        this.customers.count() +
        this.vendors.count() +
        this.karagirs.count() +
        this.orders.count() +
        this.purchases.count() +
        this.refineries.count() +
        this.daybook.count() +
        this.stock.count() +
        this.stockRefill.count() +
        this.staffUsers.count(),
      tables: {
        erp_accounts: this.accounts.getAll(),
        erp_customers: this.customers.getAll(),
        erp_vendors: this.vendors.getAll(),
        erp_karagirs: this.karagirs.getAll(),
        erp_orders: this.orders.getAll(),
        erp_purchases: this.purchases.getAll(),
        erp_refineries: this.refineries.getAll(),
        erp_daybook: this.daybook.getAll(),
        erp_stock: this.stock.getAll(),
        erp_stock_refill: this.stockRefill.getAll(),
        erp_staff_users: this.staffUsers.getAll(),
      },
    };
  },

  resetAll(): void {
    this.accounts.reset();
    this.customers.reset();
    this.vendors.reset();
    this.karagirs.reset();
    this.orders.reset();
    this.purchases.reset();
    this.refineries.reset();
    this.daybook.reset();
    this.stock.reset();
    this.stockRefill.reset();
    this.staffUsers.reset();
  },
};
