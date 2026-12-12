# Swarna Jewellery ERP - Project Folder & Architecture Specification

## 1. Directory Structure Overview

The project is structured according to a modular, scalable, enterprise-grade architecture that strictly separates:
- **Presentation Layer (`src/pages`, `src/components`)**
- **Business Logic & State Hooks (`src/hooks`)**
- **Domain Services & API Clients (`src/services`, `src/lib`)**
- **Database Schema & Repositories (`database/`, `src/db`)**
- **Core Models & Types (`src/types`)**
- **System Configuration (`src/config`)**
- **Automated Tests (`tests/`)**

```
jewellery-erp/
├── database/                   # Database DDL, Migration scripts, and SQL schemas
│   ├── architecture/           # Data dictionary & storage specification
│   └── sql/                    # Canonical SQL definitions
│       ├── local_schema.sql    # Local SQLite / laptop storage DDL
│       └── supabase_schema.sql # Cloud PostgreSQL Supabase mirror DDL
├── docs/                       # Project documentation & engineering blueprints
│   ├── ARCHITECTURE.md         # Comprehensive system architecture document
│   ├── DATABASE_ARCHITECTURE.md# Complete database specification
│   └── FOLDER_STRUCTURE.md     # Directory organization & guide (this file)
├── public/                     # Static public assets (images, icons, fonts)
│   ├── jewellery_hero.jpg      # Classic jewellery showroom banner
│   └── luxury_jewellery_hero.jpg # 8K photorealistic Kundan & Polki gold bridal set
├── src/                        # Main frontend application source code
│   ├── architecture/           # Canonical domain models & screen-to-table matrix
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
│   │   ├── appConfig.ts        # Company info, branches, HUID, GST rates
│   │   ├── typography.ts       # Font tokens & sizing classes
│   │   └── uiText.ts           # Standard terminology & UI copy
│   ├── context/                # React context providers (ThemeContext)
│   ├── db/                     # Typed table repository & local CRUD layer
│   │   ├── database.ts         # Generic TableRepository class with CRUD operations
│   │   ├── index.ts            # Database barrel export
│   │   └── schema.ts           # Table names & TypeScript entity mappings
│   ├── hooks/                  # Custom React hooks decoupling business logic
│   │   ├── useAuth.ts          # Session management & RBAC permissions
│   │   ├── useBullionRates.ts  # Live bullion rates reactive subscriber
│   │   ├── useKeyboardShortcuts.ts # F1-F12 keyboard navigation shortcuts
│   │   └── useLocalTable.ts    # Reactive local database storage hook
│   ├── lib/                    # Third-party client integrations (Supabase)
│   ├── pages/                  # Modular screen pages (barrel exported)
│   ├── services/               # Core business services & external APIs
│   │   ├── aiChatbotService.ts # Conversational ERP AI assistant service
│   │   ├── bullionRatesService.ts # Live gold/silver rate polling singleton
│   │   ├── localDatabaseService.ts # Local laptop JSON snapshot & storage engine
│   │   ├── semanticRouterService.ts # AI intent routing engine
│   │   ├── toolDefinitions.ts  # ERP function-calling schemas
│   │   └── toolResolvers.ts    # Business logic execution for AI tools
│   ├── types/                  # TypeScript interface definitions
│   │   └── erp.ts              # Canonical ERP domain types & interfaces
│   ├── utils/                  # Pure utility functions & mock datasets
│   │   ├── calculations.ts     # Gross, Net, Fine weight, Making & GST formulas
│   │   ├── colorUtils.ts       # Theme color swatches & luminance math
│   │   ├── fieldDictionary.ts  # ERP data field dictionary (HUID, metal, weights)
│   │   └── mockData.ts         # Initial mock database seed records
│   ├── App.tsx                 # Main application root component
│   ├── index.css               # Tailwind CSS & Executive Luxury styling rules
│   ├── main.tsx                # React 19 application entry point
│   └── vite-env.d.ts           # Vite TypeScript environment declarations
├── tests/                      # Automated test suite
│   ├── e2e/                    # End-to-end browser smoke tests (Headless Chrome)
│   │   └── smoke.test.cjs      # Comprehensive route & login smoke test
│   └── unit/                   # Unit test suite
│       ├── calculations.test.ts # Weight math, purity, making & GST unit tests
│       ├── fieldDictionary.test.ts # Field mapping integrity unit tests
│       └── run-unit-tests.cjs  # Fast standalone unit test runner
├── index.html                  # HTML5 application shell
├── package.json                # Project dependencies, scripts & metadata
├── postcss.config.js           # PostCSS configuration
├── tailwind.config.js          # Tailwind CSS styling configuration
├── tsconfig.json               # TypeScript configuration with @/* path aliases
└── vite.config.ts              # Vite build configuration with path resolution
```

## 2. Layer Responsibilities

### Presentation Layer (`src/pages`, `src/components`)
- Pure UI components receiving props and returning JSX.
- No direct storage manipulation or raw network calls.
- Encapsulates UI state (e.g., active tabs, sorting, hover states).

### Custom Hooks Layer (`src/hooks`)
- Decouples reactive state and side effects from UI rendering.
- `useBullionRates`: Automatically manages websocket/polling subscriptions.
- `useAuth`: Centralizes login state, branch switching, and RBAC role checks.
- `useKeyboardShortcuts`: Handles F1-F12 ergonomic desktop keyboard navigation.
- `useLocalTable`: Provides typed CRUD methods and localStorage synchronization.

### Services Layer (`src/services`)
- Pure TypeScript singletons encapsulating business logic.
- Independent of React lifecycle; testable in isolation.
- Manages AI tool resolution, bullion pricing models, and export payloads.

### Database Layer (`database/`, `src/db`)
- `database/sql/`: Authoritative SQL schemas for both local laptop and Supabase cloud.
- `src/db/`: Typed repository layer with zero-latency in-browser local storage persistence.
