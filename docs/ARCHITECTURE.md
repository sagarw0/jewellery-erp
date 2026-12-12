# Swarna Jewellery ERP - Architecture & System Design Blueprint

## 1. Executive Summary

**Swarna Jewellery ERP** is an enterprise-grade retail, wholesale, and bullion management application engineered specifically for Indian jewellery businesses. It combines:
1. **Offline-First Laptop Reliability**: Instant response times without internet dependency by storing all transaction, inventory, and ledger records directly in the local laptop's storage engine.
2. **Cloud Sync & Backup**: Optional, secure synchronization to Supabase PostgreSQL cloud mirrors and AES-256 JSON snapshot backups.
3. **Ergonomic Desktop Keyboard Workflow**: Full F1-F12 function key shortcuts and Excel-style arrow navigation (`Enter`, `Tab`, `ArrowUp/Down/Left/Right`) optimized for high-speed counter billing and barcode stock entries.
4. **Jewellery Compliance**: Native support for **BIS 6-digit alphanumeric HUID** tracking, 24K/22K/18K/14K hallmarked metal purities, and Indian GST rules (3% Gold/Silver, 5% Making charges).

---

## 2. Architectural Diagram

```
+-----------------------------------------------------------------------------------+
|                              PRESENTATION LAYER                                    |
|   +-------------------+  +-----------------------+  +-------------------------+   |
|   |   Login View      |  | Navbar / SubNavbar    |  | Main Dashboard / POS    |   |
|   | (Executive Banner)|  | (Dynamic Hover & Lock)|  | (Analytical Charts)     |   |
|   +-------------------+  +-----------------------+  +-------------------------+   |
|   +---------------------------------------------------------------------------+   |
|   | Masters (Barcode, Item, Karagir, Vendor, Account) & Transaction Views     |   |
|   +---------------------------------------------------------------------------+   |
+-----------------------------------------------------------------------------------+
                                         │
                                         ▼
+-----------------------------------------------------------------------------------+
|                                 HOOKS LAYER                                       |
|  useAuth() ──► useBullionRates() ──► useKeyboardShortcuts() ──► useLocalTable()   |
+-----------------------------------------------------------------------------------+
                                         │
                                         ▼
+-----------------------------------------------------------------------------------+
|                               SERVICES LAYER                                      |
|  +--------------------+  +----------------------+  +---------------------------+  |
|  | bullionRatesService|  | localDatabaseService |  | aiChatbotService          |  |
|  | (Live Tick Poller) |  | (JSON Snapshot Engine|  | (Conversational Assistant)|  |
|  +--------------------+  +----------------------+  +---------------------------+  |
+-----------------------------------------------------------------------------------+
                                         │
                   ┌─────────────────────┴─────────────────────┐
                   ▼                                           ▼
+-------------------------------------+     +-------------------------------------+
|        LOCAL REPOSITORY LAYER       |     |         CLOUD DATABASE SYNC         |
|  +-------------------------------+  |     |  +-------------------------------+  |
|  | TableRepository<T, PK>        |  |     |  | Supabase Cloud PostgreSQL     |  |
|  | (10 Sorted Core Tables)       |  |     |  | (Automated Sync on Demand)    |  |
|  | LocalStorage / JSON Snapshot  |  |     |  | pg_tables: erp_*              |  |
|  +-------------------------------+  |     |  +-------------------------------+  |
+-------------------------------------+     +-------------------------------------+
```

---

## 3. Core Database Entities

| Table Name | Category | Primary Key | Description |
|:---|:---|:---|:---|
| `erp_accounts` | Masters | `account_code` | Customer, supplier, bank, and expense ledgers |
| `erp_vendors` | Masters | `id` | Bullion dealers, casting units, and suppliers |
| `erp_karagirs` | Masters | `id` | Goldsmiths and artisans with wastage allowances |
| `erp_orders` | Transactions | `id` | Customer custom order bookings with advance gold/cash |
| `erp_purchases` | Transactions | `id` | Bullion and finished jewellery inward vouchers |
| `erp_refineries` | Transactions | `id` | Melting batches, scrap recovery, and fine metal loss |
| `erp_daybook` | Accounts | `id` | Daily cash/bank voucher receipts and payments |
| `erp_stock` | Inventory | `tag_no` | Vault inventory with gross, stone, net, and fine weights |
| `erp_stock_refill` | Inventory | `id` | Minimum threshold inventory alerts and reorder quantities |
| `erp_staff_users` | Security | `id` | Staff authentication and Role-Based Access Control (RBAC) |

---

## 4. Role-Based Access Control (RBAC) Matrix

| Module / View | Owner | Manager | Cashier | Accountant | Karagir |
|:---|:---:|:---:|:---:|:---:|:---:|
| **Dashboard** | Full Access | Full Access | Counter Only | View Only | Job Cards Only |
| **Masters** | Full CRUD | Full CRUD | Read Only | Accounts Only | None |
| **Transactions (POS)** | Full Access | Full Access | Full Access | View Only | None |
| **Accounts / DayBook** | Full Access | Full Access | Daily Counter | Full Access | None |
| **Stock Inventory** | Full Access | Full Access | View Only | View Only | None |
| **Backup & Cloud Sync**| Full Access | Export Only | None | None | None |
| **User Management** | Full Access | None | None | None | None |

---

## 5. Calculation Compatibility Engine

All calculations strictly adhere to the Indian Jewellery Trade Standard formulas:
- **Net Weight ($g$)**: $\text{Net Wt} = \text{Gross Wt} - (\text{Stone Wt} + \text{Black Beads} + \text{Backward Wt})$
- **Fine Metal Weight ($g$)**: $\text{Fine Wt} = \frac{\text{Net Wt} \times \text{Purity}}{100}$
- **Making Charges ($₹$)**:
  - *Per Gram*: $\text{Net Wt} \times \text{Rate/g}$
  - *Percentage*: $\text{Metal Value} \times \frac{\text{Making \%}}{100}$
- **GST ($3\%$)**: Split equally into **$1.5\%$ SGST (HGST)** and **$1.5\%$ CGST (MGST)** on taxable ornament value.
