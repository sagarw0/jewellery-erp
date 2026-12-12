// ==============================================================================
// SWARNA JEWELLERY ERP - LOCAL DATABASE SCHEMA & MODEL DEFINITIONS
// Typed entity models strictly mapped to local database tables and Supabase mirror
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
import { ManagedUser } from '../components/common/UserRoleManagementModal';

export const TABLE_NAMES = {
  ACCOUNTS: 'erp_accounts',
  CUSTOMERS: 'erp_customers',
  VENDORS: 'erp_vendors',
  KARAGIRS: 'erp_karagirs',
  ORDERS: 'erp_orders',
  PURCHASES: 'erp_purchases',
  REFINERIES: 'erp_refineries',
  DAYBOOK: 'erp_daybook',
  STOCK: 'erp_stock',
  STOCK_REFILL: 'erp_stock_refill',
  STAFF_USERS: 'erp_staff_users',
} as const;

export type TableName = typeof TABLE_NAMES[keyof typeof TABLE_NAMES];

export interface TableRecordMapping {
  erp_accounts: AccountMaster;
  erp_customers: CustomerRecord;
  erp_vendors: Vendor;
  erp_karagirs: Karagir;
  erp_orders: NewOrderBookingRecord;
  erp_purchases: PurchaseRecord;
  erp_refineries: RefineryRecord;
  erp_daybook: DayBookEntry;
  erp_stock: StockItem;
  erp_stock_refill: StockRefillItem;
  erp_staff_users: ManagedUser;
}

export interface DatabaseExportPayload {
  version: string;
  timestamp: string;
  appName: string;
  recordCount: number;
  tables: {
    erp_accounts: AccountMaster[];
    erp_customers: CustomerRecord[];
    erp_vendors: Vendor[];
    erp_karagirs: Karagir[];
    erp_orders: NewOrderBookingRecord[];
    erp_purchases: PurchaseRecord[];
    erp_refineries: RefineryRecord[];
    erp_daybook: DayBookEntry[];
    erp_stock: StockItem[];
    erp_stock_refill: StockRefillItem[];
    erp_staff_users: ManagedUser[];
  };
}