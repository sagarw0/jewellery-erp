# 💎 Swarna Jewellery ERP v3.0

> **Enterprise-Grade Retail, Wholesale, Bullion & Karagir Jewellery ERP System**  
> Engineered for Indian Jewellery Showrooms with Offline-First Laptop Architecture, Real-Time Bullion Pricing, Excel-Speed Barcode Management, and Full BIS Hallmark (HUID) Compliance.

[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue.svg)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19.0-61dafb.svg)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6.1-646cff.svg)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-3.4-38b2d8.svg)](https://tailwindcss.com/)
[![Tests](https://img.shields.io/badge/Tests-100%25%20Passing-success.svg)]()

---

## 🌟 Key Features

1. **Executive Luxury Brand Experience**:
   - Executive Burgundy & Axis Rose luxury aesthetic with custom themes (*Executive White, Obsidian Midnight OLED Dark, Royal 24K Gold, High Contrast*).
   - Unified executive banner login with rounded frosted-glass credentials box and photorealistic 22K Kundan & Diamond bridal necklace showcase.
   - Dynamic navbar with zero-blur submenu hovering and click-to-pin locking.

2. **Excel-Speed Barcode & Tagging Grid**:
   - Keyboard-first grid navigation (`Arrow Keys`, `Enter`, `Tab`) allowing operators to input dozens of ornaments per minute.
   - Draggable reorderable columns directly from table headers or via the modal popup.
   - Auto-calculating Net Weight, 91.6 Fine Weight, and automatic tag sequence generation (`A-R01042`, etc.).

3. **POS Billing & Customer Order Booking**:
   - Point of Sale billing with live bullion rate integration.
   - Custom customer order booking with advance cash/gold tracking, Karagir job allocation, and direct WhatsApp job card sharing.

4. **Offline-First Laptop Architecture**:
   - 10 core normalized tables persisted in browser/laptop storage with zero latency.
   - JSON snapshot export and one-click import for off-site backups.
   - Optional PostgreSQL cloud synchronization powered by Supabase.

5. **BIS Hallmark & GST Compliance**:
   - Native 6-digit alphanumeric **HUID** validation.
   - 3% GST computation with 1.5% SGST and 1.5% CGST splits, making charge tax accounting, and TCS/TDS compliance.

---

## 📂 Project Directory Structure

```
jewellery-erp/
├── database/                   # Canonical SQL schemas & DDL definitions
│   ├── architecture/           # Data dictionary & storage specification
│   └── sql/                    # SQL DDL for SQLite local & Supabase cloud
├── docs/                       # Project documentation & engineering blueprints
│   ├── ARCHITECTURE.md         # Comprehensive system design document
│   ├── DATABASE_ARCHITECTURE.md# Complete database specification
│   └── FOLDER_STRUCTURE.md     # Directory organization & guide
├── public/                     # Static public assets (images, icons, fonts)
│   ├── jewellery_hero.jpg      # Classic jewellery showroom banner
│   └── luxury_jewellery_hero.jpg # 8K photorealistic Kundan & Polki gold bridal set
├── src/                        # Main frontend application source code
│   ├── architecture/           # System architectural specifications
│   ├── components/             # Reusable UI components & dialogs
│   │   ├── accounts/           # Account-specific widgets & display cards
│   │   ├── ai/                 # AI assistant data grids & chat widgets
│   │   ├── auth/               # Executive Burgundy authentication view
│   │   ├── backup/             # Local & cloud backup managers
│   │   ├── common/             # Universal widgets (Modals, Charts, ErrorBoundary)
│   │   ├── dashboard/          # Dashboard widgets & 3D bullion visualizers
│   │   ├── dictionary/         # Field dictionary lookup widgets
│   │   ├── layout/             # Top branding bar, navigation, and sub-navbars
│   │   ├── masters/            # Master entity forms (Barcode, Item, Karagir, etc.)
│   │   ├── modals/             # Centralized domain modal dialogs
│   │   ├── stock/              # Stock reporting & refill alert widgets
│   │   └── transactions/       # POS billing, purchases, orders & refinery views
│   ├── config/                 # Master application configuration & constants
│   ├── context/                # React context providers (ThemeContext)
│   ├── db/                     # Typed table repository & local CRUD layer
│   ├── hooks/                  # Custom React hooks decoupling business logic
│   ├── lib/                    # Third-party client integrations (Supabase)
│   ├── pages/                  # Modular screen pages (barrel exported)
│   ├── services/               # Core business services & external APIs
│   ├── types/                  # TypeScript interface definitions
│   ├── utils/                  # Pure utility functions & mock datasets
│   ├── App.tsx                 # Main application root component
│   ├── index.css               # Tailwind CSS & Executive Luxury styling rules
│   └── main.tsx                # React 19 application entry point
├── tests/                      # Automated test suite
│   ├── e2e/                    # End-to-end browser smoke tests (Headless Chrome)
│   └── unit/                   # Unit test suite (Math, GST & Dictionary)
├── index.html                  # HTML5 application shell
├── package.json                # Project dependencies, scripts & metadata
├── tsconfig.json               # TypeScript configuration with @/* path aliases
└── vite.config.ts              # Vite build configuration with path resolution
```

For a comprehensive explanation of every folder, please see [docs/FOLDER_STRUCTURE.md](docs/FOLDER_STRUCTURE.md).

---

## ⚡ Quick Start

### Prerequisites
- Node.js (v18.0 or higher)
- npm or yarn

### Installation
```bash
# 1. Clone the repository
git clone https://github.com/sagarw0/jewellery-erp.git
cd jewellery-erp

# 2. Install dependencies
npm install

# 3. Start development server
npm run dev
```

The application will be running live at **`http://localhost:5173/`**.

---

## 🧪 Testing & Verification

The project includes an automated unit and end-to-end testing suite:

```bash
# Run unit tests (Weight math, 22K Fine gold conversion, GST calculations)
npm run test:unit

# Run full end-to-end headless Chrome browser smoke tests
npm run test:e2e

# Run all test suites
npm test

# Build and verify type safety for production
npm run build
```

---

## ⌨️ Ergonomic Keyboard Shortcuts

| Shortcut | Action | Module |
|:---:|:---|:---|
| **`F1`** | Open Executive Dashboard | Overview & KPIs |
| **`F4`** | Digital Sales Invoice (POS) | Transactions |
| **`F5`** | Supplier Purchase Inward | Transactions |
| **`F6`** | Bullion Refinery Inward | Transactions |
| **`F7`** | Customer Order Booking | Transactions |
| **`F8`** | Day Book Cash & Bank Register | Accounts |
| **`F9`** | Vault Stock Inventory Report | Inventory |
| **`F11`** | Barcode Creation & Tag Printing | Inventory |
| **`F12`** | AI Jewellery Assistant | Copilot |
| **`Esc`** | Close Active Modal / Popup | Universal |

---

## 👥 Demo Staff Credentials

| Role | Employee Code | Default Password | Branch | Access Level |
|:---|:---:|:---:|:---|:---|
| **Owner** | `OWNER-01` | `admin123` | All Branches | Full System + Vault + RBAC |
| **Manager** | `MGR-201` | `demo123` | Mumbai Flagship | Sales, Stock, Barcodes & Masters |
| **Cashier** | `CASH-101` | `demo123` | Mumbai Flagship | Counter POS & Daybook Register |
| **Accountant** | `ACCT-301` | `demo123` | Mumbai Flagship | Accounts, Ledgers & Debtors |
| **Karagir** | `KARA-401` | `demo123` | Central Workshop | Job Cards & Melting Loss |

---

## 📄 License & Support

- **Licensed to**: Akshay Jewellers (Sales & Operations)
- **License Code**: `HM-916-MH-4421`
- **Support Contact**: +91 97672 11065 / 8796940259
