/**
 * Swarna Jewellery ERP - E2E Smoke Test
 * Verifies directory structure integrity, build artifact existence,
 * and critical component modules.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log('========================================================');
console.log('SWARNA JEWELLERY ERP - E2E SMOKE VERIFICATION');
console.log('========================================================\n');

let checksPassed = 0;
let checksFailed = 0;

function check(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    checksPassed++;
  } catch (err) {
    console.error(`  ✗ ${name}:`, err.message);
    checksFailed++;
  }
}

const rootDir = path.resolve(__dirname, '../../');

// 1. Verify Modular Directory Structure
console.log('1. Verifying Clean Architecture Directory Hierarchy:');

const requiredDirs = [
  'database/sql',
  'database/architecture',
  'docs',
  'public',
  'src/components/auth',
  'src/components/common',
  'src/components/dashboard',
  'src/components/dictionary',
  'src/components/layout',
  'src/components/masters',
  'src/components/modals',
  'src/components/reports',
  'src/components/transactions',
  'src/config',
  'src/db',
  'src/hooks',
  'src/pages',
  'src/services',
  'src/types',
  'src/utils',
  'tests/unit',
  'tests/e2e',
];

for (const dir of requiredDirs) {
  check(`Directory: ${dir}`, () => {
    const fullPath = path.join(rootDir, dir);
    assert.ok(fs.existsSync(fullPath), `Missing required directory: ${dir}`);
  });
}

// 2. Verify Critical Application Files
console.log('\n2. Verifying Core Application Files:');

const criticalFiles = [
  'package.json',
  'tsconfig.json',
  'vite.config.ts',
  'index.html',
  'README.md',
  'src/main.tsx',
  'src/App.tsx',
  'src/components/auth/LoginView.tsx',
  'src/components/layout/Navbar.tsx',
  'src/components/masters/BarcodeView.tsx',
  'src/db/database.ts',
  'src/db/schema.ts',
  'src/db/index.ts',
  'src/hooks/index.ts',
  'src/services/index.ts',
  'src/types/index.ts',
  'src/utils/index.ts',
  'src/config/index.ts',
  'database/sql/local_schema.sql',
  'database/sql/supabase_schema.sql',
];

for (const file of criticalFiles) {
  check(`File: ${file}`, () => {
    const fullPath = path.join(rootDir, file);
    assert.ok(fs.existsSync(fullPath), `Missing required file: ${file}`);
  });
}

// 3. Verify Executive Axis Burgundy Design Tokens
console.log('\n3. Verifying Executive Burgundy Theme Integrity:');

check('Executive Burgundy (#97144d) in appConfig.ts', () => {
  const configPath = path.join(rootDir, 'src/config/appConfig.ts');
  const content = fs.readFileSync(configPath, 'utf8');
  assert.ok(content.includes('#97144d'), 'appConfig must declare Executive Burgundy #97144d');
});

check('LoginView incorporates frosted credentials card & luxury hero image', () => {
  const loginPath = path.join(rootDir, 'src/components/auth/LoginView.tsx');
  const content = fs.readFileSync(loginPath, 'utf8');
  assert.ok(content.includes('luxury_jewellery_hero.jpg'), 'LoginView must reference luxury jewellery hero');
  assert.ok(content.includes('backdrop-blur'), 'LoginView must have frosted styling');
});

check('BarcodeView has arrow key navigation and draggable reorderable columns', () => {
  const barcodePath = path.join(rootDir, 'src/components/masters/BarcodeView.tsx');
  const content = fs.readFileSync(barcodePath, 'utf8');
  assert.ok(content.includes('ArrowDown'), 'BarcodeView must support keyboard navigation');
  assert.ok(content.includes('onDragStart'), 'BarcodeView must support drag-and-drop columns');
});

check('End-to-End ERP Accounting, Customer Master, Vendor Orders & GST Wiring', () => {
  const enginePath = path.join(rootDir, 'src/utils/accountingEngine.ts');
  const custPath = path.join(rootDir, 'src/components/masters/CustomerMasterView.tsx');
  const portalPath = path.join(rootDir, 'src/components/portal/PartnerPortalView.tsx');
  const raisePoPath = path.join(rootDir, 'src/components/transactions/RaiseVendorPoModal.tsx');
  const partnerLinksPath = path.join(rootDir, 'src/utils/partnerLinks.ts');
  const appContent = fs.readFileSync(path.join(rootDir, 'src/App.tsx'), 'utf8');
  const loginContent = fs.readFileSync(path.join(rootDir, 'src/components/auth/LoginView.tsx'), 'utf8');
  assert.ok(fs.existsSync(enginePath), 'accountingEngine.ts must exist');
  assert.ok(fs.existsSync(custPath), 'CustomerMasterView.tsx must exist');
  assert.ok(fs.existsSync(portalPath), 'PartnerPortalView.tsx must exist');
  assert.ok(fs.existsSync(raisePoPath), 'RaiseVendorPoModal.tsx must exist');
  assert.ok(fs.existsSync(partnerLinksPath), 'partnerLinks.ts must exist');
  assert.ok(appContent.includes('buildPurchaseAccountingEffects'), 'App.tsx must wire purchase accounting');
  assert.ok(appContent.includes('buildSaleAccountingEffects'), 'App.tsx must wire sale accounting');
  assert.ok(appContent.includes('buildOrderAdvanceEffects'), 'App.tsx must wire order advance accounting');
  assert.ok(appContent.includes('summarizeGstLedger'), 'App.tsx must compute live GST summary');
  assert.ok(appContent.includes('PartnerPortalView'), 'App.tsx must render PartnerPortalView for vendors & karagirs');
  assert.ok(appContent.includes('handleKaragirSubmitOrder'), 'App.tsx must handle Karagir finished order submission');
  assert.ok(loginContent.includes('findPartnerByMobile'), 'LoginView must authenticate partners via registered mobile');
  assert.ok(appContent.includes("case 'customer_master':"), 'App.tsx quick action must route customer_master');
  assert.ok(appContent.includes("case 'vendor_master':"), 'App.tsx quick action must route vendor_master');
});

check('BarcodeView, Purchase, Order Booking, Sales & Refinery preserve portal & theme compliance', () => {
  const files = [
    'src/components/masters/CustomerMasterView.tsx',
    'src/components/transactions/PurchaseInvoiceView.tsx',
    'src/components/transactions/NewOrderBookingView.tsx',
    'src/components/transactions/SalesInvoiceView.tsx',
    'src/components/transactions/RefineryInView.tsx',
    'src/components/transactions/RaiseVendorPoModal.tsx',
    'src/components/portal/PartnerPortalView.tsx',
    'src/components/common/AssignKaragirModal.tsx',
    'src/components/common/ReceiveKaragirModal.tsx',
    'src/components/common/WhatsAppShareModal.tsx',
    'src/components/common/ColumnSettingsModal.tsx',
    'src/components/common/SmartAutocompleteInput.tsx',
    'src/components/common/BarcodeImageCaptureModal.tsx',
    'src/components/common/GoldSchemeView.tsx',
    'src/components/transactions/SalesFieldConfigModal.tsx',
    'src/components/stock/StockRefillManagerView.tsx',
    'src/components/stock/StockRefillAlertModal.tsx',
    'src/components/stock/StockReportView.tsx',
    'src/components/catalogue/CatalogueManagerView.tsx',
    'src/components/catalogue/DigitalCatalogueView.tsx',
    'src/components/catalogue/NamabhItemDetailModal.tsx',
    'src/components/dashboard/BranchDetailsView.tsx',
    'src/components/dashboard/AnalyticsModal.tsx',
    'src/components/accounts/AccountDisplayView.tsx',
    'src/components/accounts/BookDisplayView.tsx',
    'src/components/accounts/DayBookView.tsx',
    'src/components/common/WorkingHistoryModal.tsx',
    'src/components/common/Charts.tsx',
    'src/components/common/AiAssistantModal.tsx',
    'src/components/common/QuickAddCustomerModal.tsx',
    'src/components/common/PartnerTeamsChatPanel.tsx',
    'src/components/common/TenantOnboardingModal.tsx',
    'src/components/common/FocusedInputPopup.tsx',
    'src/components/common/BullionRateModal.tsx',
    'src/components/common/UserRoleManagementModal.tsx',
    'src/components/masters/ItemCreationView.tsx',
    'src/components/masters/BarcodeView.tsx',
    'src/components/portal/VendorProductsPanel.tsx',
  ];
  for (const rel of files) {
    const src = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    const codeOnly = src.replace(/\/\/.*$/gm, '');
    assert.ok(!/(?<![:\w-])dark:/.test(codeOnly), `${rel} must not contain OS dark: classes`);
    assert.ok(src.includes('useTheme'), `${rel} must consume useTheme()`);
  }
});

check('Live Bullion API & Backend RBAC endpoints exist and contain zero synthetic Math.sin jitter', () => {
  const bullionApi = path.join(rootDir, 'api/bullion-rates.ts');
  const authApi = path.join(rootDir, 'api/erp-authorize.ts');
  const bullionSvc = path.join(rootDir, 'src/services/bullionRatesService.ts');
  assert.ok(fs.existsSync(bullionApi), 'api/bullion-rates.ts must exist');
  assert.ok(fs.existsSync(authApi), 'api/erp-authorize.ts must exist');
  const svcSrc = fs.readFileSync(bullionSvc, 'utf8');
  assert.ok(!svcSrc.includes('Math.sin'), 'bullionRatesService must NOT contain synthetic Math.sin jitter');
});

check('Vendor Products Catalog schema, cloud sync & Raise PO bridge wired cleanly', () => {
  const schemaSrc = fs.readFileSync(path.join(rootDir, 'database/sql/supabase_schema.sql'), 'utf8');
  const sbSrc = fs.readFileSync(path.join(rootDir, 'src/lib/supabase.ts'), 'utf8');
  const panelSrc = fs.readFileSync(path.join(rootDir, 'src/components/portal/VendorProductsPanel.tsx'), 'utf8');
  const cfgSrc = fs.readFileSync(path.join(rootDir, 'src/config/appConfig.ts'), 'utf8');
  assert.ok(schemaSrc.includes('erp_vendor_products'), 'supabase_schema.sql must define erp_vendor_products');
  assert.ok(sbSrc.includes('saveVendorProduct') && sbSrc.includes('getVendorProducts'), 'supabase.ts must expose VendorProduct CRUD');
  assert.ok(panelSrc.includes('onOrderProduct'), 'VendorProductsPanel must support Raise PO callback');
  assert.ok(cfgSrc.includes('Demo jewelers'), 'Default demo showroom name must be Demo jewelers');
});

console.log('\n========================================================');
if (checksFailed === 0) {
  console.log(`ALL ${checksPassed} SMOKE CHECKS PASSED! (100% HEALTHY)`);
  console.log('========================================================\n');
  process.exit(0);
} else {
  console.error(`SMOKE CHECKS FAILED: ${checksPassed} passed, ${checksFailed} failed.`);
  console.log('========================================================\n');
  process.exit(1);
}
