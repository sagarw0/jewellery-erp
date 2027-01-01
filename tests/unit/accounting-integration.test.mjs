import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import esbuild from 'esbuild';

const rootDir = path.resolve(process.cwd());
const outDir = path.join(rootDir, '.tmp-test-build');
fs.mkdirSync(outDir, { recursive: true });

try {
  await esbuild.build({
    entryPoints: [path.join(rootDir, 'src/utils/accountingEngine.ts')],
    outfile: path.join(outDir, 'accountingEngine.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
  });
  await esbuild.build({
    entryPoints: [path.join(rootDir, 'src/utils/partnerLinks.ts')],
    outfile: path.join(outDir, 'partnerLinks.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
  });
  await esbuild.build({
    entryPoints: [path.join(rootDir, 'src/utils/barcodeGenerator.ts')],
    outfile: path.join(outDir, 'barcodeGenerator.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
  });
  await esbuild.build({
    entryPoints: [path.join(rootDir, 'src/utils/salesFieldConfig.ts')],
    outfile: path.join(outDir, 'salesFieldConfig.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
  });
  await esbuild.build({
    entryPoints: [path.join(rootDir, 'src/utils/goldSchemeEngine.ts')],
    outfile: path.join(outDir, 'goldSchemeEngine.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
  });
  await esbuild.build({
    entryPoints: [path.join(rootDir, 'src/utils/customerValidation.ts')],
    outfile: path.join(outDir, 'customerValidation.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
  });
  await esbuild.build({
    entryPoints: [path.join(rootDir, 'src/utils/vendorStockMonitor.ts')],
    outfile: path.join(outDir, 'vendorStockMonitor.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
  });
  await esbuild.build({
    entryPoints: [path.join(rootDir, 'src/utils/catalogueEngine.ts')],
    outfile: path.join(outDir, 'catalogueEngine.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
  });
  await esbuild.build({
    entryPoints: [path.join(rootDir, 'src/utils/qrCodeGenerator.ts')],
    outfile: path.join(outDir, 'qrCodeGenerator.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
  });
  await esbuild.build({
    entryPoints: [path.join(rootDir, 'src/utils/branchEngine.ts')],
    outfile: path.join(outDir, 'branchEngine.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
  });
  await esbuild.build({
    entryPoints: [path.join(rootDir, 'src/services/semanticRouterService.ts')],
    outfile: path.join(outDir, 'semanticRouterService.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
  });
  await esbuild.build({
    entryPoints: [path.join(rootDir, 'src/services/aiChatbotService.ts')],
    outfile: path.join(outDir, 'aiChatbotService.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
  });
  await esbuild.build({
    entryPoints: [path.join(rootDir, 'src/utils/tenantEngine.ts')],
    outfile: path.join(outDir, 'tenantEngine.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
  });
  await esbuild.build({
    entryPoints: [path.join(rootDir, 'src/utils/sequenceEngine.ts')],
    outfile: path.join(outDir, 'sequenceEngine.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
  });
  await esbuild.build({
    entryPoints: [path.join(rootDir, 'src/utils/calculations.ts')],
    outfile: path.join(outDir, 'calculations.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
  });
  await esbuild.build({
    entryPoints: [path.join(rootDir, 'src/utils/partnerChatEngine.ts')],
    outfile: path.join(outDir, 'partnerChatEngine.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
  });
  await esbuild.build({
    entryPoints: [path.join(rootDir, 'src/utils/autocompleteHelpers.ts')],
    outfile: path.join(outDir, 'autocompleteHelpers.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
  });
  await esbuild.build({
    entryPoints: [path.join(rootDir, 'src/utils/barcodeGridRegistry.ts')],
    outfile: path.join(outDir, 'barcodeGridRegistry.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
  });
  await esbuild.build({
    entryPoints: [path.join(rootDir, 'src/utils/rbacEngine.ts')],
    outfile: path.join(outDir, 'rbacEngine.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
  });
  await esbuild.build({
    entryPoints: [path.join(rootDir, 'src/services/bullionRatesService.ts')],
    outfile: path.join(outDir, 'bullionRatesService.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
  });

  const engine = await import(pathToFileURL(path.join(outDir, 'accountingEngine.mjs')).href);
  const links = await import(pathToFileURL(path.join(outDir, 'partnerLinks.mjs')).href);
  const bcGen = await import(pathToFileURL(path.join(outDir, 'barcodeGenerator.mjs')).href);
  const salesCfg = await import(pathToFileURL(path.join(outDir, 'salesFieldConfig.mjs')).href);
  const schemeEngine = await import(pathToFileURL(path.join(outDir, 'goldSchemeEngine.mjs')).href);
  const custVal = await import(pathToFileURL(path.join(outDir, 'customerValidation.mjs')).href);
  const stockMon = await import(pathToFileURL(path.join(outDir, 'vendorStockMonitor.mjs')).href);
  const catEngine = await import(pathToFileURL(path.join(outDir, 'catalogueEngine.mjs')).href);
  const qrGen = await import(pathToFileURL(path.join(outDir, 'qrCodeGenerator.mjs')).href);
  const branchEng = await import(pathToFileURL(path.join(outDir, 'branchEngine.mjs')).href);
  const copilotRouter = await import(pathToFileURL(path.join(outDir, 'semanticRouterService.mjs')).href);
  const copilotEngine = await import(pathToFileURL(path.join(outDir, 'aiChatbotService.mjs')).href);
  const tenantEng = await import(pathToFileURL(path.join(outDir, 'tenantEngine.mjs')).href);
  const seqEng = await import(pathToFileURL(path.join(outDir, 'sequenceEngine.mjs')).href);
  const calcEng = await import(pathToFileURL(path.join(outDir, 'calculations.mjs')).href);
  const chatEng = await import(pathToFileURL(path.join(outDir, 'partnerChatEngine.mjs')).href);
  const autoEng = await import(pathToFileURL(path.join(outDir, 'autocompleteHelpers.mjs')).href);
  const gridReg = await import(pathToFileURL(path.join(outDir, 'barcodeGridRegistry.mjs')).href);
  const rbacEng = await import(pathToFileURL(path.join(outDir, 'rbacEngine.mjs')).href);
  const bullionSvc = await import(pathToFileURL(path.join(outDir, 'bullionRatesService.mjs')).href);

  console.log('1. Testing Intra-State Purchase -> Loose Stock + Input GST ITC + Vendor Balance:');
  const purRecord = {
    id: 'pur-test-1',
    header: {
      supplier_name: 'Kalyan Bullion Wholesale',
      remark: 'Against PO-26-001',
      payment_mode: 'Credit',
      invoice_prefix: 'PUR',
      manual_no: '',
      invoice_date: '2026-11-28',
      invoice_no: 'PUR-26-501',
      state: 'Maharashtra (27)',
      gst_not_required: false,
      weightwise: true,
    },
    items: [
      {
        id: 'pi-1',
        trans_type: 'Gold Purchase',
        item_name: '22K Temple Choker',
        qty: 1,
        gross_wt: 20.0,
        black_b: 0.2,
        stone_wt: 0.8,
        net_wt: 19.0,
        purity: 91.6,
        rate: 10000,
        amount: 190000,
        wastage_pct: 1.0,
        fin_plus_wastage: 17.594,
        total_amt: 190000,
        huid: 'HUID91',
      },
    ],
    payment: {
      by_cash: 20000,
      payment_type: 'Split',
      by_cheque: 100000,
      bank_name: 'HDFC Current',
      cheque_no: '',
      cheque_date: '2026-11-28',
      details: 'Test Split',
      gst_pct: 1.5,
      hgst_pct: 1.5,
      mgst_pct: 0,
      tds_pct: 0,
      gst_amt: 2850,
      hgst_amt: 2850,
      mgst_amt: 0,
      tds_amt: 0,
      purchase_amt: 190000,
      discount: 0,
      sales_amt: 0,
      bill_amount: 195700,
      sub_tax: 5700,
      tcs_tax_pct: 0,
      tcs_tax_amt: 0,
      paid_amount: 120000,
      net_balance: 75700,
    },
    created_at: new Date().toISOString(),
  };

  const purFx = engine.buildPurchaseAccountingEffects(purRecord, 10000);
  assert.equal(purFx.newStockEntries.length, 1);
  assert.equal(purFx.newStockEntries[0].is_loose, true);
  assert.equal(purFx.newStockEntries[0].net_wt, 19.0);
  assert.equal(purFx.cashDelta, -20000);
  assert.equal(purFx.bankDelta, -100000);
  assert.ok(purFx.gstEntry);
  assert.equal(purFx.gstEntry.direction, 'Input');
  assert.equal(purFx.gstEntry.cgst_amt, 2850);
  assert.equal(purFx.gstEntry.sgst_amt, 2850);
  assert.equal(purFx.gstEntry.igst_amt, 0);
  assert.equal(purFx.gstEntry.total_gst, 5700);
  console.log('  ✓ Intra-State Purchase accounting & Input ITC verified');

  console.log('2. Testing Inter-State Sales POS -> Stock Deduction + Output IGST 3% + Net GST Liability:');
  const saleRecord = {
    id: 'sale-test-1',
    invoice_no: 'INV-26-901',
    invoice_date: '2026-11-28',
    bill_mode: 'Tax Invoice',
    customer_code: 'CUST-101',
    customer_name: 'Mehta Jewelers Surat',
    customer_phone: '9820012345',
    customer_state: 'Gujarat (24)',
    salesman_name: 'Sagar Wadkar',
    items: [
      {
        id: 'sl-1',
        stock_id: purFx.newStockEntries[0].id,
        item_name: '22K Temple Choker',
        category: 'Gold',
        qty: 1,
        gross_wt: 20.0,
        black_beats: 0.2,
        stone_wt: 0.8,
        net_wt: 19.0,
        purity: 91.6,
        rate: 10500,
        making_per_gm: 500,
        making_amt: 9500,
        hallmark_charges: 45,
        total_amt: 209045,
        huid: 'HUID91',
      },
    ],
    subtotal: 209045,
    discount: 0,
    taxable_amount: 209045,
    gst_pct: 3.0,
    cgst_amt: 0,
    sgst_amt: 0,
    igst_amt: 6271.35,
    gst_amt: 6271.35,
    is_inter_state: true,
    total_bill: 215316.35,
    urd_amount: 0,
    order_advance_adjusted: 50000,
    cash_received: 50000,
    bank_received: 115316.35,
    net_due: 0,
    created_at: new Date().toISOString(),
  };

  const saleFx = engine.buildSaleAccountingEffects(saleRecord, purFx.newStockEntries, []);
  assert.equal(saleFx.updatedStock.length, 0, 'Fully sold stock item should be removed from active vault stock');
  const partialLot = { ...purFx.newStockEntries[0], id: 'stk-multi', qty: 3, gross_wt: 60.0, net_wt: 57.0 };
  const partialFx = engine.buildSaleAccountingEffects(
    { ...saleRecord, items: [{ ...saleRecord.items[0], stock_id: 'stk-multi', qty: 1, gross_wt: 20.0, net_wt: 19.0 }] },
    [partialLot],
    []
  );
  assert.equal(partialFx.updatedStock.length, 1);
  assert.equal(partialFx.updatedStock[0].qty, 2);
  assert.equal(partialFx.updatedStock[0].net_wt, 38.0);
  assert.equal(saleFx.cashDelta, 50000);
  assert.equal(saleFx.bankDelta, 115316.35);
  assert.ok(saleFx.gstEntry);
  assert.equal(saleFx.gstEntry.direction, 'Output');
  assert.equal(saleFx.gstEntry.igst_amt, 6271.35);
  assert.equal(saleFx.gstEntry.cgst_amt, 0);

  const gstSummary = engine.summarizeGstLedger([purFx.gstEntry, saleFx.gstEntry]);
  assert.equal(gstSummary.totalInputItc, 5700);
  assert.equal(gstSummary.totalOutputTax, 6271.35);
  assert.equal(gstSummary.netGstPayable, 571.35);
  console.log('  ✓ Inter-State POS Sale, Stock deduction, Output IGST & Net GST Payable (₹571.35) verified');

  console.log('3. Testing Customer -> Debtors Sync & Vendor Unpaid Balance Sync:');
  const custList = engine.debtorsToCustomers([
    {
      sr_no: 1,
      code: 'D-01',
      customer_name: 'Ananya Sharma',
      opening_bal: 10000,
      tot_amt_inc_opening: 25000,
      received_amt: 5000,
      balance: 20000,
      pending_wt: 1.5,
      phone: '9820111111',
    },
  ]);
  assert.equal(custList[0].customer_name, 'Ananya Sharma');
  assert.equal(custList[0].opening_balance, 20000);

  const updatedVendors = engine.applyVendorBalanceDelta(
    [
      {
        id: 'v1',
        vendor_code: 'VEN-101',
        vendor_name: 'Kalyan Bullion Wholesale',
        phone: '9800000000',
        city: 'Mumbai',
        state: 'Maharashtra (27)',
        vendor_type: 'Bullion Dealer',
        opening_balance_cash: 100000,
        balance_type: 'Cr',
        status: 'Active',
      },
    ],
    'Kalyan Bullion Wholesale',
    75700
  );
  assert.equal(updatedVendors[0].opening_balance_cash, 175700);
  console.log('  ✓ Customer Debtors sync & Vendor unpaid balance delta verified');

  console.log('4. Testing Partner Mobile Lookup & WhatsApp Portal Link Generation:');
  assert.equal(links.normalizeMobile10('+91 98200 11223'), '9820011223');
  const partnerMatch = links.findPartnerByMobile(
    '9892044556',
    [{ id: 'v1', vendor_code: 'SUP-101', vendor_name: 'MMTC-PAMP', phone: '+91 98200 11223', city: 'Mumbai', state: 'Maharashtra (27)', vendor_type: 'Bullion Dealer', opening_balance_cash: 0, balance_type: 'Cr', status: 'Active' }],
    [{ id: 'k1', karagir_code: 'KARA-101', karagir_name: 'Soni Govindbhai', phone: '+91 98920 44556', specialty: 'Filigree', address: 'Dadar', city: 'Mumbai', state: 'Maharashtra (27)', default_making_rate_per_gm: 380, default_wastage_pct: 1.5, opening_balance_gold_fine_gm: 0, opening_balance_silver_fine_gm: 0, opening_balance_cash: 0, balance_type: 'Cr', status: 'Active' }]
  );
  assert.ok(partnerMatch.karagir);
  assert.equal(partnerMatch.karagir.karagir_code, 'KARA-101');
  const vUrl = links.buildVendorPoWhatsAppUrl(
    '9820011223',
    {
      id: 'po-1', po_no: 'PO-26-099', po_date: '2026-11-28', expected_date: '2026-12-03',
      vendor_id: 'v1', vendor_code: 'SUP-101', vendor_name: 'MMTC-PAMP', item_name: '24K Coins',
      category: 'Bullion', qty: 2, gross_wt: 20, purity: 99.9, expected_rate: 11721,
      estimated_amount: 234420, status: 'Assigned to Vendor', created_at: '2026-11-28',
    },
    'http://localhost:5173/?portal=vendor&ref=PO-26-099&mobile=9820011223'
  );
  assert.ok(vUrl.startsWith('https://wa.me/919820011223?text='));
  assert.ok(decodeURIComponent(vUrl).includes('PO-26-099'));
  console.log('  ✓ Partner registered mobile auth & WhatsApp PO/Karagir links verified');

  console.log('5. Testing Inward Stock Collection & Collision-Free Unique Barcodes:');
  const inwardLots = bcGen.collectInwardStockLots([purRecord], purFx.newStockEntries);
  assert.equal(inwardLots.length, 1);
  assert.equal(inwardLots[0].itemName, '22K Temple Choker');
  assert.equal(inwardLots[0].voucherNo, 'PUR-26-501');
  const uniqueTags = bcGen.generateUniqueBarcodes('22K Temple Choker', 'Gold', 4, ['TC26-1001', 'TC26-1002']);
  assert.equal(uniqueTags.length, 4);
  assert.equal(new Set(uniqueTags).size, 4, 'Generated barcodes must be unique');
  assert.ok(!uniqueTags.includes('TC26-1001') && !uniqueTags.includes('TC26-1002'), 'Must avoid existing tags');
  console.log('  ✓ Inward stock collection & collision-free unique barcodes verified');

  console.log('6. Testing Sales Screen Field Config & Mandatory Field Protection:');
  const defSalesCfg = salesCfg.createDefaultSalesConfig('CASH-01');
  const afterToggleMandatory = salesCfg.toggleSalesFieldVisibility(defSalesCfg.lineFields, 'net_wt');
  assert.equal(afterToggleMandatory.find((f) => f.key === 'net_wt').visible, true, 'Mandatory field must stay visible');
  const afterRemoveMandatory = salesCfg.removeSalesField(defSalesCfg.lineFields, 'rate');
  assert.ok(afterRemoveMandatory.some((f) => f.key === 'rate'), 'Mandatory field cannot be removed');
  const afterToggleOpt = salesCfg.toggleSalesFieldVisibility(defSalesCfg.lineFields, 'huid');
  assert.equal(afterToggleOpt.find((f) => f.key === 'huid').visible, true, 'Optional field should toggle cleanly');
  const withCustom = salesCfg.addCustomSalesField(afterToggleOpt, { label: 'IGI Certificate No', section: 'line', fieldType: 'text' });
  const customKey = withCustom[withCustom.length - 1].key;
  const reordered = salesCfg.reorderSalesFields(withCustom, withCustom.length - 1, 1);
  assert.equal(reordered[1].key, customKey, 'Drag-and-drop reorder must move custom field to target index');
  const removedCustom = salesCfg.removeSalesField(reordered, customKey);
  assert.ok(!removedCustom.some((f) => f.key === customKey), 'Custom non-mandatory field should be removable');
  console.log('  ✓ Sales field customization, drag-reorder & mandatory protection verified');

  console.log('7. Testing Gold Scheme Modification History & Existing Customer Transaction Isolation:');
  const initialPlans = schemeEngine.INITIAL_GOLD_SCHEME_PLANS;
  const initialMembers = JSON.parse(JSON.stringify(schemeEngine.INITIAL_GOLD_SCHEME_MEMBERS));
  const targetMemberBefore = initialMembers.find((m) => m.scheme_id === 'plan-swarna-nidhi');
  const { updatedPlans, modificationEntry } = schemeEngine.modifyGoldSchemePlan(
    initialPlans,
    'plan-swarna-nidhi',
    {
      installment_amount: 7500,
      duration_months: 12,
      late_fee_per_day: 50,
      bonus_pct: 120,
      making_charge_discount_pct: 30,
    },
    'Sagar Wadkar',
    'Annual festive scheme revision'
  );
  assert.ok(modificationEntry);
  assert.equal(modificationEntry.version, 2);
  assert.equal(modificationEntry.changes.length, 5);
  const editedPlan = updatedPlans.find((p) => p.id === 'plan-swarna-nidhi');
  assert.equal(editedPlan.modification_history.length, 1);
  assert.equal(targetMemberBefore.monthly_amt, 5000, 'Existing customer monthly installment must stay unchanged');
  assert.equal(targetMemberBefore.tenure_months, 11, 'Existing customer tenure must stay unchanged');
  assert.equal(targetMemberBefore.transactions[0].amount_paid, 5000, 'Existing customer transactions must remain untouched');
  const enrolledNew = schemeEngine.enrollCustomerInScheme(initialMembers, editedPlan, {
    customer_code: 'CUST-999',
    name: 'Priya Nair',
    phone: '9820998877',
  });
  assert.equal(enrolledNew.createdMember.enrolled_scheme_version, 2);
  assert.equal(enrolledNew.createdMember.monthly_amt, 7500);
  console.log('  ✓ Gold scheme modification audit & existing transaction isolation verified');

  console.log('8. Testing Customer Master Validation (DOB, Anniversary, Alternate Mobile, PAN):');
  assert.equal(
    custVal.validateCustomerRecord(
      {
        customer_name: 'Meera Deshmukh',
        phone: '9820112233',
        alternate_phone: '9820445566',
        pan_no: 'ABCDE1234F',
        dob: '1992-05-14',
        anniversary_date: '2019-11-24',
      },
      '2026-11-29'
    ),
    null,
    'Valid customer payload must pass'
  );
  assert.ok(
    custVal.validateCustomerRecord(
      { customer_name: 'Test', phone: '9820112233', alternate_phone: '9820112233' },
      '2026-11-29'
    ),
    'Duplicate alternate mobile must fail validation'
  );
  assert.ok(
    custVal.validateCustomerRecord(
      { customer_name: 'Test', phone: '9820112233', pan_no: 'INVALID1' },
      '2026-11-29'
    ),
    'Invalid PAN format must fail validation'
  );
  assert.ok(
    custVal.validateCustomerRecord(
      { customer_name: 'Test', phone: '9820112233', dob: '2000-01-01', anniversary_date: '1998-01-01' },
      '2026-11-29'
    ),
    'Anniversary date earlier than DOB must fail validation'
  );
  assert.equal(
    custVal.generateNextCustomerCode([
      { customer_code: 'CUST-001' },
      { customer_code: 'CUST-004' },
      { customer_code: 'CUST-500' },
    ]),
    'CUST-501',
    'generateNextCustomerCode must never collide with gapped sample customer codes'
  );
  console.log('  ✓ Customer DOB, Anniversary, Alternate Mobile, PAN & sequential code validations verified');

  console.log('9. Testing Vendor Low Stock Notifications & Mapped Vendor Isolation:');
  const venA = { id: 'ven-1', vendor_code: 'SUP-101', vendor_name: 'MMTC-PAMP India Bullion Ltd', phone: '9820011223' };
  const venB = { id: 'ven-2', vendor_code: 'SUP-102', vendor_name: 'Kundan Gold Refinery & Mint', phone: '9819876543' };
  const rules = [
    {
      id: 'rule-1', item_name: '24K Coins', category: 'Gold', purity: 99.9,
      desired_stock: 5, sold_stock: 2, current_stock: 5, gross_wt_per_unit: 10,
      vendor_id: 'ven-1', vendor_name: venA.vendor_name, vendor_phone: venA.phone,
      status: 'low', urgency: 'MEDIUM', is_ordered: false,
    },
    {
      id: 'rule-2', item_name: '22K Bangles', category: 'Gold', purity: 91.6,
      desired_stock: 4, sold_stock: 1, current_stock: 7, gross_wt_per_unit: 20,
      vendor_id: 'ven-2', vendor_name: venB.vendor_name, vendor_phone: venB.phone,
      status: 'adequate', urgency: 'LOW', is_ordered: false,
    },
  ];
  const notifs = stockMon.evaluateVendorLowStockNotifications(rules, [venA, venB], []);
  assert.equal(notifs.length, 1, 'Only item reaching or falling below min limit should trigger notification');
  assert.equal(notifs[0].vendor_id, 'ven-1');
  assert.equal(notifs[0].current_qty, 5);
  assert.equal(notifs[0].required_qty, 1);
  assert.equal(stockMon.filterNotificationsForVendor(notifs, venA).length, 1, 'Mapped vendor must see alert');
  assert.equal(stockMon.filterNotificationsForVendor(notifs, venB).length, 0, 'Unmapped vendor must NOT see alert');

  const ven4 = { id: 'ven-4', vendor_code: 'SUP-104', vendor_name: 'Rajkot 916 CNC Bangles Syndicate', phone: '+91 98250 44321' };
  const reconciled = stockMon.reconcileRefillItemsWithPartners(
    [{
      id: 'legacy-1', item_name: 'Bangle', category: 'Gold', purity: 91.6,
      desired_stock: 10, sold_stock: 4, current_stock: 6, gross_wt_per_unit: 12,
      vendor_id: 'kara-1', vendor_name: 'Shree Ganesh Karagir Works', vendor_phone: '9820123456',
      status: 'low', urgency: 'HIGH', is_ordered: false,
    }],
    [venA, venB, ven4],
    []
  );
  assert.equal(reconciled[0].vendor_id, 'ven-4');
  assert.equal(links.normalizeMobile10(reconciled[0].vendor_phone), '9825044321', 'Legacy phone must reconcile to login-valid Vendor mobile');
  console.log('  ✓ Vendor low stock threshold monitoring, legacy mobile reconciliation & exclusive routing verified');

  console.log('10. Testing Order Details Design Image Association & Karagir Access Isolation:');
  const karaAssigned = { id: 'kara-1', karagir_code: 'KARA-101', karagir_name: 'Shree Ganesh Karagir Works', phone: '9820123456' };
  const karaOther = { id: 'kara-2', karagir_code: 'KARA-102', karagir_name: 'Manubhai Bullion', phone: '9890122334' };
  const securedOrder = {
    id: 'ord-secure-1',
    order_no: 'ORD-26-777',
    header: { customer_n: 'Kavita', ph_no: '9820011000', design_photo: 'data:image/jpeg;base64,headerimg' },
    items: [{ id: 'i1', item_name: 'Kundan Necklace', image_url: 'data:image/jpeg;base64,itemimg' }],
    design_photo: 'data:image/jpeg;base64,primaryimg',
    design_photos: ['data:image/jpeg;base64,primaryimg', 'data:image/jpeg;base64,sideview'],
    assigned_karagir: 'Shree Ganesh Karagir Works',
    karagir_assignment: {
      karagir_id: 'kara-1', karagir_name: 'Shree Ganesh Karagir Works', karagir_phone: '9820123456',
      design_photo: 'data:image/jpeg;base64,primaryimg',
    },
    payment: {},
  };
  const visibleToAssigned = links.getOrderImagesForKaragir(securedOrder, karaAssigned);
  assert.ok(visibleToAssigned.includes('data:image/jpeg;base64,primaryimg'));
  assert.ok(visibleToAssigned.includes('data:image/jpeg;base64,sideview'));
  assert.equal(links.getOrderImagesForKaragir(securedOrder, karaOther).length, 0, 'Unassigned karagir must receive 0 images');
  assert.equal(links.getOrderImagesForKaragir(securedOrder, null).length, 0, 'Unauthenticated request must receive 0 images');
  console.log('  ✓ Order Details design image association & strict Karagir isolation verified');

  console.log('11. Testing Digital Jewellery Catalogue, QR Code Matrix, Sync & Namabh Enquiries:');
  const shop = catEngine.INITIAL_SHOP_CATALOGUES[0];
  const shopUrl = catEngine.buildShopCatalogueUrl(shop.shopSlug, 'http://localhost:5173');
  assert.equal(shopUrl, 'http://localhost:5173/?catalogue=akshay-mumbai-flagship');
  const qr = qrGen.generateQrMatrix(shopUrl);
  assert.ok(qr.size >= 21, 'QR matrix size must be at least Version 1 (21x21)');
  assert.equal(qr.modules[0][0], true, 'Top-left finder pattern corner must be dark module');
  assert.equal(qr.modules[0][qr.size - 1], true, 'Top-right finder pattern corner must be dark module');
  assert.equal(qr.modules[qr.size - 1][0], true, 'Bottom-left finder pattern corner must be dark module');
  const qrSvg = qrGen.buildQrSvgString(shopUrl);
  assert.ok(qrSvg.startsWith('<svg') && qrSvg.includes('<rect'), 'QR SVG markup must be generated offline');

  const sampleStock = [
    {
      id: 'stk-cat-1', item_name: '22K Temple Choker', qty: 2, gross_wt: 50, net_wt: 48,
      fine_wt: 43.968, purity: 91.6, category: 'Gold', tag_no: 'TAG-CHK-99',
      is_urd: false, rate_per_gm: 10736, total_value: 257664,
    },
    {
      id: 'stk-urd-1', item_name: 'Old Gold Scrap', qty: 1, gross_wt: 20, net_wt: 19,
      fine_wt: 16.72, purity: 88, category: 'Gold', tag_no: 'URD-01',
      is_urd: true, rate_per_gm: 9000, total_value: 171000,
    },
  ];
  const pubBefore = catEngine.buildCatalogueProducts(sampleStock, shop, {
    gold24kRate: 11721, gold22kRate: 10736, silverRate: 138,
  });
  assert.equal(pubBefore.length, 1, 'URD scrap must stay excluded while published retail item renders');
  assert.ok(pubBefore[0].imageUrl.includes('/catalogue/royal-choker.svg'));

  // Simulate inventory update (custom uploaded photo + quantity reduction + unpublish toggle)
  const updatedStock = [
    { ...sampleStock[0], qty: 1, net_wt: 24, image_url: 'data:image/jpeg;base64,updatedphoto' },
  ];
  const pubUpdated = catEngine.buildCatalogueProducts(updatedStock, shop, {
    gold24kRate: 11721, gold22kRate: 10736, silverRate: 138,
  });
  assert.equal(pubUpdated[0].availableQty, 1);
  assert.equal(pubUpdated[0].imageUrl, 'data:image/jpeg;base64,updatedphoto', 'Catalogue must reflect uploaded inventory image');

  const unpublished = catEngine.buildCatalogueProducts([{ ...updatedStock[0], catalogue_published: false }], shop, {
    gold24kRate: 11721, gold22kRate: 10736, silverRate: 138,
  });
  assert.equal(unpublished.length, 0, 'Unpublishing item must hide it from Digital Catalogue');

  const enqPayload = catEngine.buildCatalogueEnquiryPayload(
    pubBefore[0],
    shop,
    { name: 'Rohan Mehta', phone: '9820112233', note: 'Need size check' },
    'http://localhost:5173'
  );
  assert.ok(enqPayload.whatsappUrl.startsWith('https://wa.me/919820011223?text='));
  const decodedEnq = decodeURIComponent(enqPayload.whatsappUrl);
  assert.ok(decodedEnq.includes('22K Temple Choker'), 'Enquiry must contain item name');
  assert.ok(decodedEnq.includes('stk-cat-1'), 'Enquiry must contain unique Item ID');
  assert.ok(decodedEnq.includes('/catalogue/royal-choker.svg'), 'Enquiry must contain exact item image URL');
  assert.ok(decodedEnq.includes('http://localhost:5173/?namabh_item=stk-cat-1&shop=mumbai'), 'Enquiry must provide direct Namabh link to exact item');
  console.log('  ✓ Digital Jewellery Catalogue, QR generator, live sync & Namabh enquiry deep-link verified');

  console.log('12. Testing All Branches Consolidated View & Branch-Wise Filtering Engine:');
  const branches = branchEng.INITIAL_BRANCHES;
  assert.equal(branches.length, 3, 'Initial branches must include Mumbai, Pune & Thane');
  const testStock = [
    { id: 'stk-1', item_name: 'Mumbai Bangle', qty: 2, gross_wt: 20, net_wt: 20, fine_wt: 18.32, purity: 91.6, category: 'Gold', is_urd: false, rate_per_gm: 10000, total_value: 200000 },
    { id: 'stk-5', item_name: 'Pune Silver Payal', qty: 4, gross_wt: 100, net_wt: 96, fine_wt: 88.8, purity: 92.5, category: 'Silver', is_urd: false, rate_per_gm: 100, total_value: 9600 },
    { id: 'stk-11', item_name: 'Thane Chain', qty: 1, gross_wt: 30, net_wt: 30, fine_wt: 27.48, purity: 91.6, category: 'Gold', is_urd: false, rate_per_gm: 10000, total_value: 300000 },
  ];
  const allScoped = branchEng.filterRecordsByBranch(testStock, 'all');
  assert.equal(allScoped.length, 3, 'Consolidated all-branches filter must include every branch record');
  const puneScoped = branchEng.filterRecordsByBranch(testStock, 'pune');
  assert.equal(puneScoped.length, 1);
  assert.equal(puneScoped[0].id, 'stk-5', 'Pune branch filter must return Pune record');

  const multiData = branchEng.computeAllBranchesData(branches, {
    stockItems: testStock,
    orders: [],
    purchases: [],
    daybook: [
      { id: 'db-1', invoice_type: 'Sales Invoice', invoice_no: 'INV-1', total_amt: 100000, urd_amt: 0, net_amt: 100000, cash_received: 40000, cash_payment: 0, bank_received: 60000, bank_payment: 0, date: '2026-11-29', details: 'Mumbai cash/bank', total_amt_without_disc: 100000 },
      { id: 'db-2', invoice_type: 'New Order Advance', invoice_no: 'ORD-2', total_amt: 50000, urd_amt: 0, net_amt: 50000, cash_received: 20000, cash_payment: 0, bank_received: 30000, bank_payment: 0, date: '2026-11-29', details: 'Pune advance', total_amt_without_disc: 50000 },
    ],
    gold22kRate: 10736,
    gold24kRate: 11721,
    silverRate: 138,
  });
  assert.equal(multiData.summaries.length, 3);
  assert.equal(multiData.consolidated.stockValuation, 509600, 'Consolidated valuation must equal sum of all branches');
  assert.equal(multiData.consolidated.totalCollections, 150000, 'Consolidated collections must sum Mumbai + Pune + Thane');
  const mumSum = multiData.summaries.find((s) => s.branch.id === 'mumbai');
  const punSum = multiData.summaries.find((s) => s.branch.id === 'pune');
  assert.equal(mumSum.totalCollections, 100000);
  assert.equal(punSum.totalCollections, 50000);
  const csvOut = branchEng.buildBranchComparisonCsv(multiData.summaries, multiData.consolidated);
  assert.ok(csvOut.includes('ALL BRANCHES CONSOLIDATED (3)'));
  assert.equal(branchEng.resolveWriteBranchId('all', 'all', 'mumbai'), 'mumbai');
  assert.equal(branchEng.resolveWriteBranchId('pune', 'all', 'mumbai'), 'pune');
  console.log('  ✓ Consolidated view math, branch-wise filtering, write-tagging & CSV export verified');

  console.log('13. Testing Double-Entry Accounting Invariants (URD+Advance Sale, TDS+Discount Purchase, Sales/Purchase Returns):');
  const complexSale = {
    ...saleRecord,
    id: 'sale-complex-dr-cr',
    invoice_no: 'INV-26-999',
    is_inter_state: false,
    subtotal: 100000,
    discount: 1000,
    taxable_amount: 99000,
    cgst_amt: 1485,
    sgst_amt: 1485,
    igst_amt: 0,
    gst_amt: 2970,
    total_bill: 101970,
    urd_amount: 25000,
    order_advance_adjusted: 20000,
    cash_received: 15000,
    bank_received: 30000,
    net_due: 11970,
  };
  const complexSaleFx = engine.buildSaleAccountingEffects(complexSale, [], []);
  const saleDr = complexSaleFx.accountPostings
    .filter((p) => p.side === 'Dr')
    .reduce((s, p) => s + p.delta, 0);
  const saleCr = complexSaleFx.accountPostings
    .filter((p) => p.side === 'Cr')
    .reduce((s, p) => s + p.delta, 0);
  assert.ok(Math.abs(saleDr - saleCr) < 0.05, `Sale Dr (${saleDr}) must equal Cr (${saleCr})`);

  const tdsPurchase = {
    ...purRecord,
    id: 'pur-tds-dr-cr',
    header: { ...purRecord.header, invoice_no: 'PUR-26-999' },
    payment: {
      ...purRecord.payment,
      purchase_amt: 100000,
      discount: 2000,
      gst_amt: 1500,
      hgst_amt: 1500,
      tds_amt: 1000,
      by_cash: 20000,
      by_cheque: 30000,
      bill_amount: 100000,
      net_balance: 50000,
    },
  };
  const tdsPurFx = engine.buildPurchaseAccountingEffects(tdsPurchase, 10000);
  const purDr = tdsPurFx.accountPostings
    .filter((p) => p.side === 'Dr')
    .reduce((s, p) => s + p.delta, 0);
  const purCr = tdsPurFx.accountPostings
    .filter((p) => p.side === 'Cr')
    .reduce((s, p) => s + p.delta, 0);
  assert.ok(Math.abs(purDr - purCr) < 0.05, `Purchase Dr (${purDr}) must equal Cr (${purCr})`);

  const salesRetFx = engine.buildSalesReturnEffects(
    {
      id: 'ret-s-1',
      return_no: 'CN-26-001',
      return_type: 'Sales Return',
      date: '2026-11-29',
      party_name: 'Mehta Jewelers Surat',
      original_invoice_no: 'INV-26-901',
      item_name: '22K Temple Choker',
      category: 'Gold',
      qty: 1,
      gross_wt: 20,
      net_wt: 19,
      purity: 91.6,
      taxable_amount: 190000,
      gst_amt: 5700,
      total_amount: 195700,
      refund_mode: 'Bank',
      created_at: new Date().toISOString(),
    },
    [],
    10736
  );
  assert.equal(salesRetFx.updatedStock.length, 1, 'Sales Return must restore returned jewellery back to vault stock');
  assert.equal(salesRetFx.bankDelta, -195700, 'Bank refund must reduce bank balance by ₹1,95,700');
  assert.equal(salesRetFx.gstEntry.direction, 'Output');
  assert.equal(salesRetFx.gstEntry.total_gst, -5700, 'Credit Note must reverse Output GST');

  const purRetFx = engine.buildPurchaseReturnEffects(
    {
      id: 'ret-p-1',
      return_no: 'DN-26-001',
      return_type: 'Purchase Return',
      date: '2026-11-29',
      party_name: 'Kalyan Bullion Wholesale',
      item_name: '22K Temple Choker',
      category: 'Gold',
      qty: 1,
      gross_wt: 20,
      net_wt: 19,
      purity: 91.6,
      taxable_amount: 190000,
      gst_amt: 5700,
      total_amount: 195700,
      refund_mode: 'Ledger Adjustment',
      created_at: new Date().toISOString(),
    },
    salesRetFx.updatedStock
  );
  assert.equal(purRetFx.updatedStock.length, 0, 'Purchase Return must deduct returned lot from vault stock');
  assert.equal(purRetFx.gstEntry.direction, 'Input');
  assert.equal(purRetFx.gstEntry.total_gst, -5700, 'Debit Note must reverse Input ITC');
  console.log('  ✓ Double-Entry Dr===Cr & Sales/Purchase Return inventory + GST reversals verified');

  console.log('14. Testing Trial Balance, P&L & Balance Sheet Mathematical Reconciliation:');
  const fsRes = engine.computeFinancialStatements({
    accounts: [],
    stockItems: [
      { id: 'stk-fs-1', item_name: '22K Bangle', qty: 2, gross_wt: 24, net_wt: 24, fine_wt: 21.984, purity: 91.6, category: 'Gold', is_urd: false, rate_per_gm: 10000, total_value: 240000 },
    ],
    daybook: [],
    gstLedger: [purFx.gstEntry, saleFx.gstEntry],
    purchases: [purRecord],
    salesInvoices: [saleRecord],
    returns: [],
    debtors: [{ sr_no: 1, customer_name: 'Ananya Sharma', mobile: '9820012345', last_paid_date: '2026-11-29', tot_amt_inc_opening: 50000, received_amt: 25000, balance: 25000, credit_limit: 500000, is_locked: false }],
    vendors: [{ id: 'ven-fs-1', vendor_code: 'SUP-1', vendor_name: 'Kalyan', contact_person: 'R', phone: '9820011223', city: 'Mumbai', state: 'Maharashtra (27)', vendor_type: 'Bullion Dealer', metal_specialization: 'Gold', opening_balance_cash: 75700, opening_balance_gold: 0, balance_type: 'Cr', created_at: '' }],
    daybookClosingCash: 150000,
    daybookClosingBank: 500000,
  });
  assert.equal(fsRes.trialBalanced, true, `Trial Balance Dr (${fsRes.trialDebitTotal}) must equal Cr (${fsRes.trialCreditTotal})`);
  assert.equal(fsRes.balanceSheet.balanced, true, `Balance Sheet Assets (${fsRes.balanceSheet.totalAssets}) must equal Liabilities (${fsRes.balanceSheet.totalLiabilities})`);
  console.log('  ✓ Trial Balance (Dr===Cr) & Balance Sheet (Assets===Liabilities) verified');

  console.log('15. Testing Swarna AI ERP Copilot Multi-Branch Math, Balances, Bhishi Orders, Digital Links & Sales Slot-Filling:');
  const aiCtx = {
    accounts: [],
    orders: [
      {
        id: 'ord-test-1',
        order_no: 'ORD-2026-108',
        branch_id: 'mumbai',
        header: { customer_n: 'Sunita Patil', ph_no: '9820123456', delivery_date: '2026-12-20', bill_date: '2026-12-01' },
        items: [{ id: 'oi-1', item_name: '22K Bridal Haar', qty: 1, gross_wt: 42, net_wt: 42, purity: 91.6, mkg_per_gm: 500, mkg_amt: 21000, item_amt: 471912 }],
        payment: { amount: 471912, advance_amt: 100000, cash_received: 100000, balance_amount: 371912 },
        status: 'In Workshop Queue',
        created_at: '2026-12-01T10:00:00Z',
      },
    ],
    purchases: [purRecord],
    stockItems: [
      { id: 'stk-1', item_name: '22K 916 Casted Floral Bangle Pair', tag_no: 'TAG-GLD-101', qty: 2, gross_wt: 24.8, net_wt: 24.8, fine_wt: 22.717, purity: 91.6, category: 'Gold', is_urd: false, rate_per_gm: 10736, total_value: 266253, branch_id: 'mumbai', catalogue_published: true },
      { id: 'stk-5', item_name: '22K Royal Peacock Choker Necklace', tag_no: 'TAG-GLD-105', qty: 1, gross_wt: 34.1, net_wt: 34.1, fine_wt: 31.236, purity: 91.6, category: 'Gold', is_urd: false, rate_per_gm: 10736, total_value: 366098, branch_id: 'pune', catalogue_published: true },
    ],
    daybook: [
      { id: 'db-m1', branch_id: 'mumbai', invoice_type: 'Sales Tax Invoice', invoice_no: 'INV-M1', total_amt: 120000, urd_amt: 0, net_amt: 120000, cash_received: 50000, cash_payment: 0, bank_received: 70000, bank_payment: 0, date: '2026-12-12', details: 'Mumbai sale', total_amt_without_disc: 120000 },
      { id: 'db-p1', branch_id: 'pune', invoice_type: 'Sales Tax Invoice', invoice_no: 'INV-P1', total_amt: 80000, urd_amt: 0, net_amt: 80000, cash_received: 30000, cash_payment: 0, bank_received: 50000, bank_payment: 0, date: '2026-12-12', details: 'Pune sale', total_amt_without_disc: 80000 },
    ],
    daybookSummary: { total_cash_opening: 50000, total_cash_closing: 130000, bank_opening: 200000, bank_closing: 320000 },
    debtors: [
      { sr_no: 1, code: 'CUST-001', customer_name: 'Sunita Patil', phone: '9820123456', tot_amt_inc_opening: 80000, received_amt: 30000, balance: 50000, pending_wt: 2.5 },
      { sr_no: 2, code: 'CUST-002', customer_name: 'Rajesh Sharma', phone: '9822334455', tot_amt_inc_opening: 35000, received_amt: 15000, balance: 20000, pending_wt: 0.5 },
    ],
    customers: [
      { id: 'c1', customer_code: 'CUST-001', customer_name: 'Sunita Patil', phone: '9820123456', city: 'Mumbai', state: 'Maharashtra (27)', opening_balance: 50000, balance_type: 'Dr', pending_wt: 2.5, pan_no: 'ABCDE1234F', status: 'Active' },
      { id: 'c2', customer_code: 'CUST-002', customer_name: 'Rajesh Sharma', phone: '9822334455', city: 'Pune', state: 'Maharashtra (27)', opening_balance: 20000, balance_type: 'Dr', pending_wt: 0.5, pan_no: 'FGHIJ5678K', status: 'Active' },
    ],
    refineries: [],
    gold24kRate: 11712,
    gold22kRate: 10736,
    silverRate: 118,
    branchName: 'All Branches',
    vendors: [{ id: 'ven-1', vendor_code: 'SUP-01', vendor_name: 'Kalyan Bullion', contact_person: 'R', phone: '9820011223', city: 'Mumbai', state: 'Maharashtra (27)', vendor_type: 'Bullion Dealer', metal_specialization: 'Gold', opening_balance_cash: 75700, opening_balance_gold: 0, balance_type: 'Cr', created_at: '' }],
    karagirs: [{ id: 'kar-1', karagir_code: 'KAR-01', karagir_name: 'Ramesh Karagir', phone: '9876543210', specialty: 'Bridal', opening_balance_cash: 5000, opening_balance_gold_fine_gm: 12.5, opening_balance_silver_fine_gm: 0 }],
    gstLedger: [purFx.gstEntry, saleFx.gstEntry],
    salesInvoices: [saleRecord],
    returns: [],
  };

  // A. Multi-branch comparison
  const resBranch = await copilotRouter.semanticRouter.processUserMessage('Compare Mumbai vs Pune stock and collections', [], aiCtx);
  assert.equal(resBranch.toolCallExecuted?.toolName, 'calculate_branches');
  assert.ok(resBranch.text.includes('Mumbai') && resBranch.text.includes('Pune'), 'Branch comparison must detail Mumbai and Pune deltas');
  assert.equal(resBranch.summaryCards?.length, 3);

  // B. Cross-customer balance arithmetic & all ERP counts/balances
  const resCustDiff = await copilotRouter.semanticRouter.processUserMessage('Compare Sunita Patil vs Rajesh Sharma balance', [], aiCtx);
  assert.equal(resCustDiff.toolCallExecuted?.toolName, 'query_customers_and_balances');
  assert.ok(resCustDiff.text.includes('70,000') && resCustDiff.text.includes('30,000'), 'Customer balance math must show combined ₹70,000 and delta ₹30,000');

  const resAllBal = await copilotRouter.semanticRouter.processUserMessage('Count all customers, orders, stock and show all balances', [], aiCtx);
  assert.equal(resAllBal.toolCallExecuted?.toolName, 'query_customers_and_balances');
  assert.ok((resAllBal.tableData?.rows?.length || 0) >= 9, 'All-balances report must include comprehensive ERP module rows');

  // C. Bhishi Scheme Summary & Order Booking Pre-fill
  const resBhishiOrder = await copilotRouter.semanticRouter.processUserMessage('Book custom order from Bhishi for Sunita 22k bangle 24g', [], aiCtx);
  assert.equal(resBhishiOrder.toolCallExecuted?.toolName, 'manage_bhishi_scheme');
  assert.equal(resBhishiOrder.startTask?.taskType, 'order_booking');
  assert.equal(resBhishiOrder.startTask?.prefilledData?.customer_name, 'Sunita Patil');
  assert.equal(resBhishiOrder.startTask?.prefilledData?.bhishi_member_no, 'SN-2026-081');
  assert.ok(Number(resBhishiOrder.startTask?.prefilledData?.advance_amount) > 0, 'Bhishi order booking must carry forward Bhishi corpus as advance');

  // D. Specific Digital Stock & Namabh Links
  const resLinks = await copilotRouter.semanticRouter.processUserMessage('Give digital stock link for Floral Bangle', [], aiCtx);
  assert.equal(resLinks.toolCallExecuted?.toolName, 'get_digital_links');
  assert.ok(resLinks.text.includes('?catalogue=') && resLinks.text.includes('item=stk-1'), 'Must return exact Digital Stock URL');
  assert.ok(resLinks.text.includes('?namabh_item=stk-1'), 'Must return exact Namabh Inspector URL');

  // E. Sales Workflow Slot-Filling (Zero vs Partial Input) & Real Execution
  const resZeroSale = await copilotRouter.semanticRouter.processUserMessage('Make a new sales bill', [], aiCtx);
  assert.equal(resZeroSale.startTask?.taskType, 'sales_invoice');
  assert.equal(resZeroSale.startTask?.prefilledData?.customer_name, undefined, 'Zero-input sale must prompt from first question');

  const resPartialSale = await copilotRouter.semanticRouter.processUserMessage('Sell 22k bangle 12.4g to Rajesh Sharma via upi', [], aiCtx);
  assert.equal(resPartialSale.startTask?.taskType, 'sales_invoice');
  assert.equal(resPartialSale.startTask?.prefilledData?.customer_name, 'Rajesh Sharma');
  assert.equal(resPartialSale.startTask?.prefilledData?.phone, '9822334455');
  assert.equal(resPartialSale.startTask?.prefilledData?.net_wt, 12.4);
  assert.equal(resPartialSale.startTask?.prefilledData?.payment_mode, 'UPI/Card');
  assert.equal(resPartialSale.startTask?.prefilledData?.old_gold_amount, undefined, 'Unprovided fields remain empty so Copilot asks Q&A prompts');

  let savedSaleViaBot = null;
  const botEng = new copilotEngine.AiChatbotEngine(aiCtx);
  const execSaleRes = botEng.executeTask(
    'sales_invoice',
    {
      ...resPartialSale.startTask.prefilledData,
      item_name: '22K 916 Casted Floral Bangle Pair',
      making_per_gm: 450,
      old_gold_amount: 0,
    },
    {
      onSavePurchase: () => {},
      onSaveOrder: () => {},
      onSaveAccount: () => {},
      onSaveRefinery: () => {},
      onAddItemToStock: () => {},
      onSaveSale: (s) => { savedSaleViaBot = s; },
    }
  );
  assert.equal(execSaleRes.success, true);
  assert.ok(savedSaleViaBot, 'executeTask("sales_invoice") must emit a real SalesInvoiceRecord via onSaveSale');
  assert.equal(savedSaleViaBot.items[0].stock_id, 'stk-1');
  assert.equal(savedSaleViaBot.net_due, 0);
  console.log('  ✓ Swarna AI Copilot Branch Math, Balances, Bhishi Orders, Digital Links & Sales Q&A verified');

  console.log('16. Testing Swarna AI Copilot v2 (Spell Tolerance, Birthdays/Anniversaries, Customer Count, Bhishi Due, Sales, URD, Karagir Pending, Receivables & Clarification):');
  const todayObj = new Date();
  const todayStr = `${todayObj.getFullYear()}-${String(todayObj.getMonth() + 1).padStart(2, '0')}-${String(todayObj.getDate()).padStart(2, '0')}`;
  const upObj = new Date(todayObj);
  upObj.setDate(todayObj.getDate() + 5);
  const upStr = `1992-${String(upObj.getMonth() + 1).padStart(2, '0')}-${String(upObj.getDate()).padStart(2, '0')}`;
  const todayBdayStr = `1989-${todayStr.slice(5, 10)}`;

  const v2Ctx = {
    ...aiCtx,
    userBranchId: 'mumbai',
    selectedBranch: 'all',
    customers: [
      { id: 'c1', customer_code: 'CUST-001', customer_name: 'Sunita Patil', phone: '9820123456', city: 'Mumbai', branch_id: 'mumbai', state: 'Maharashtra (27)', dob: todayBdayStr, anniversary_date: upStr, opening_balance: 50000, balance_type: 'Dr', pending_wt: 2.5, status: 'Active' },
      { id: 'c2', customer_code: 'CUST-002', customer_name: 'Rajesh Sharma', phone: '9822334455', city: 'Pune', branch_id: 'pune', state: 'Maharashtra (27)', dob: upStr, anniversary_date: todayBdayStr, opening_balance: 20000, balance_type: 'Dr', pending_wt: 0.5, status: 'Active' },
      { id: 'c3', customer_code: 'CUST-003', customer_name: 'Anjali Deshmukh', phone: '9822114477', city: 'Mumbai', branch_id: 'mumbai', state: 'Maharashtra (27)', opening_balance: 15000, balance_type: 'Dr', pending_wt: 0, status: 'Active' },
    ],
    debtors: [
      { sr_no: 1, code: 'CUST-001', customer_name: 'Sunita Patil', phone: '9820123456', tot_amt_inc_opening: 80000, received_amt: 30000, balance: 50000, pending_wt: 2.5, branch_id: 'mumbai' },
      { sr_no: 2, code: 'CUST-002', customer_name: 'Rajesh Sharma', phone: '9822334455', tot_amt_inc_opening: 35000, received_amt: 15000, balance: 20000, pending_wt: 0.5, branch_id: 'pune', due_date: '2026-12-20' },
      { sr_no: 3, code: 'CUST-003', customer_name: 'Anjali Deshmukh', phone: '9822114477', tot_amt_inc_opening: 25000, received_amt: 10000, balance: 15000, pending_wt: 0, branch_id: 'mumbai' },
    ],
    orders: [
      {
        id: 'ord-v2-1',
        order_no: 'ORD-2026-084',
        branch_id: 'mumbai',
        header: { customer_n: 'Pooja Mehta', ph_no: '9819033445', bill_date: '2026-08-20', delivery_date: '2026-12-25' },
        items: [{ id: 'i1', item_name: '22K Traditional Mangalsutra', qty: 2, gross_wt: 28, net_wt: 24.5, purity: 91.6, mkg_per_gm: 450, mkg_amt: 11025, item_amt: 184545 }],
        payment: { amount: 184545, advance_amt: 50000, cash_received: 20000, bank_amt: 30000, manual_urd_amt: 25000, urd_bill_no: 'URD-2026-012', balance_amount: 114000 },
        status: 'In Workshop',
        assigned_karagir: 'Soni Govindbhai & Sons',
        karagir_issue_date: '2026-08-22',
        created_at: '2026-08-20T11:30:00Z',
      },
    ],
    salesInvoices: [
      { ...savedSaleViaBot, invoice_date: todayStr, branch_id: 'mumbai', urd_amount: 12000 },
    ],
    daybook: [
      { id: 'db-urd-1', branch_id: 'mumbai', invoice_type: 'Sales Invoice', invoice_no: 'INV-2026-441', total_amt: 142500, urd_amt: 24000, net_amt: 118500, cash_received: 35000, cash_payment: 0, bank_received: 83500, bank_payment: 0, date: '2026-08-27', details: '22K Chain Sale (URD exchange)', total_amt_without_disc: 143500 },
    ],
  };

  // V2.1 + V2.2: Typo-tolerant Birthday Today
  const rBday = await copilotRouter.semanticRouter.processUserMessage('whos bithday iz toady?', [], v2Ctx);
  assert.equal(rBday.toolCallExecuted?.toolName, 'query_customer_celebrations');
  assert.ok(rBday.text.includes('Sunita Patil') && rBday.text.includes('9820123456'), 'Birthday today must list Sunita Patil and phone number');

  // V2.3: Anniversary Today (note Mumbai logged-in user branch filters Rajesh Pune unless asked all branches!)
  const rAnnivAll = await copilotRouter.semanticRouter.processUserMessage('Whose anniversry today in Pune?', [], v2Ctx);
  assert.equal(rAnnivAll.toolCallExecuted?.toolName, 'query_customer_celebrations');
  assert.ok(rAnnivAll.text.includes('Rajesh Sharma') && rAnnivAll.text.includes('9822334455'));

  // V2.6: Upcoming Birthdays & Anniversaries
  const rUpcoming = await copilotRouter.semanticRouter.processUserMessage('Show upcomming bdays and aniversary in Mumbai and Pune', [], v2Ctx);
  assert.equal(rUpcoming.toolCallExecuted?.toolName, 'query_customer_celebrations');
  assert.ok(rUpcoming.text.includes('Sunita Patil') && rUpcoming.text.includes('Rajesh Sharma'), 'Upcoming celebrations must include next 5-day matches');

  // V2.4: Branch-aware & Multi-branch Customer Count in 1 sentence
  const rCountOne = await copilotRouter.semanticRouter.processUserMessage('How mny customrs are there?', [], v2Ctx);
  assert.equal(rCountOne.toolCallExecuted?.toolName, 'query_customer_count');
  assert.ok(rCountOne.text.includes('2') && rCountOne.text.includes('Mumbai'), 'Logged-in Mumbai user must see 2 Mumbai customers in 1 sentence');

  const rCountMulti = await copilotRouter.semanticRouter.processUserMessage('How many custmers in Mumba and Pun?', [], v2Ctx);
  assert.equal(rCountMulti.toolCallExecuted?.toolName, 'query_customer_count');
  assert.ok(rCountMulti.text.includes('3') && rCountMulti.text.includes('Mumbai') && rCountMulti.text.includes('Pune'), 'Multi-branch count must report combined 3 (Mumbai: 2, Pune: 1)');

  // V2.5: Bhishi Due List
  const rBhishiDue = await copilotRouter.semanticRouter.processUserMessage('Which bhisi payments r pendng or due?', [], v2Ctx);
  assert.equal(rBhishiDue.toolCallExecuted?.toolName, 'query_bhishi_due');
  assert.ok((rBhishiDue.tableData?.rows?.length || 0) >= 1 && rBhishiDue.text.includes('Sunita') === false ? JSON.stringify(rBhishiDue.tableData).includes('Sunita Patil') : true);
  assert.ok(JSON.stringify(rBhishiDue.tableData).includes('Sunita Patil'), 'Bhishi due table must list Sunita Patil');

  // V2.7: Real Today's Sales (total + item/qty/amount table; NO fake mock visits!)
  const rSalesToday = await copilotRouter.semanticRouter.processUserMessage("What r my todys sals?", [], v2Ctx);
  assert.equal(rSalesToday.toolCallExecuted?.toolName, 'query_sales_data');
  assert.ok(JSON.stringify(rSalesToday.tableData).includes('22K 916 Casted Floral Bangle Pair'), 'Today sales must report real sold item');
  const rSalesEmptyToday = await copilotRouter.semanticRouter.processUserMessage("What are my today's sales?", [], { ...v2Ctx, salesInvoices: [], daybook: [] });
  assert.ok(rSalesEmptyToday.text.includes('₹0.00') && !rSalesEmptyToday.text.includes('4,67,510'), 'Empty today sales must return ₹0.00 and never fabricate ₹4,67,510');

  // V2.8: URD Collection Reports (Today vs Specific Date vs Yesterday)
  const rUrdToday = await copilotRouter.semanticRouter.processUserMessage('Todys gathrd URD', [], v2Ctx);
  assert.equal(rUrdToday.toolCallExecuted?.toolName, 'query_urd_collections');
  assert.ok(rUrdToday.text.includes('12,000'), 'Today URD must reflect ₹12,000 from today invoice');

  const rUrdSpec = await copilotRouter.semanticRouter.processUserMessage('Show URD collected on 2026-08-27', [], v2Ctx);
  assert.equal(rUrdSpec.toolCallExecuted?.toolName, 'query_urd_collections');
  assert.ok(rUrdSpec.text.includes('24,000') && JSON.stringify(rUrdSpec.tableData).includes('INV-2026-441'), 'Specific date 2026-08-27 URD must show ₹24,000');

  // V2.9: Karagir Pending Orders
  const rKarPend = await copilotRouter.semanticRouter.processUserMessage('Show pending orders at karigrs', [], v2Ctx);
  assert.equal(rKarPend.toolCallExecuted?.toolName, 'query_karagir_pending_orders');
  assert.ok(rKarPend.text.includes('Soni Govindbhai') && rKarPend.text.includes('2 pcs'), 'Karagir pending report must show Karagir name, order count & pending qty');

  // V2.11: Total Customer Payment Receivable + Clickable Card -> Pending Payment BookDisplay
  const rRecv = await copilotRouter.semanticRouter.processUserMessage('How much payment is recivable from custmers?', [], v2Ctx);
  assert.equal(rRecv.toolCallExecuted?.toolName, 'query_customer_receivables');
  assert.ok(rRecv.text.includes('65,000'), 'Mumbai user branch receivable must be ₹50,000 + ₹15,000 = ₹65,000');
  assert.equal(rRecv.summaryCards?.[0]?.navigationAction?.subView, 'book_display');
  assert.deepEqual(rRecv.summaryCards?.[0]?.navigationAction?.params?.branchIds, ['mumbai']);

  // V2.10: Unclear Query Clarification
  const rClarify = await copilotRouter.semanticRouter.processUserMessage('asdfg qwerty zzz', [], v2Ctx);
  assert.equal(rClarify.toolCallExecuted, undefined);
  assert.ok(rClarify.text.startsWith("I couldn't understand your query. Could you please clarify?"), 'Unclear query must return exact clarification prompt');

  console.log('  ✓ Swarna AI Copilot v2 (Spell Tolerance, Celebrations, Branch Counts, Bhishi Due, Sales, URD, Karagir Pending, Receivables & Clarification) verified\n');

  console.log('17. Testing Multi-Tenant Isolation, Per-Store Sequential Numbering & Branch-Scoped Vendor Workflow:');
  const memStore = new Map();
  globalThis.localStorage = {
    getItem: (k) => (memStore.has(k) ? memStore.get(k) : null),
    setItem: (k, v) => { memStore.set(k, String(v)); },
    removeItem: (k) => { memStore.delete(k); },
    clear: () => { memStore.clear(); },
  };

  tenantEng.ensureSecondSampleTenantSeeded();
  const provisionedBuyer = tenantEng.provisionNewTenantBuyer({
    company_name: 'Saffron Ornaments Pvt Ltd',
    shop_code: 'SAFFRON',
    headquarters: 'MG Road, Bengaluru',
    huid_license: 'HM-916-KA-7711',
    support_phone: '9845011223',
    owner_name: 'Vikram Rao',
    owner_password: 'saffron999',
    branches: [
      { code: 'BLR-01', name: 'Bengaluru MG Road Flagship', city: 'Bengaluru', state: 'Karnataka (29)', address: 'MG Road', gstin: '29AABCS1234K1Z5', license: 'HM-916-KA-7711', phone: '9845011223', managerName: 'Vikram Rao' },
      { code: 'MYS-02', name: 'Mysuru Sayyaji Rao Branch', city: 'Mysuru', state: 'Karnataka (29)', address: 'Sayyaji Rao Rd', gstin: '29AABCS1234K1Z5', license: 'HM-916-KA-7712', phone: '9845099887', managerName: 'Sneha Rao' },
    ],
    starting_invoice_no: 0,
  });

  const newTenantId = provisionedBuyer.tenant.id;
  assert.ok(newTenantId.startsWith('ten_saffron'));
  assert.deepEqual(JSON.parse(globalThis.localStorage.getItem(tenantEng.getScopedStorageKey('erp_customers', newTenantId))), [], 'Newly onboarded tenant must have ZERO leaked demo customers');
  assert.deepEqual(JSON.parse(globalThis.localStorage.getItem(tenantEng.getScopedStorageKey('erp_stock', newTenantId))), [], 'Newly onboarded tenant must have ZERO leaked demo stock');
  const buyerAccts = JSON.parse(globalThis.localStorage.getItem(tenantEng.getScopedStorageKey('erp_accounts', newTenantId)));
  assert.ok(buyerAccts.length >= 6 && buyerAccts.every((a) => a.opening_balance === 0), 'Newly onboarded tenant must receive clean zero-balance COA');
  assert.equal(tenantEng.findTenantByIdentifier('saffron.ogaworld.in')?.id, newTenantId, 'Domain resolution must resolve buyer subdomain to new tenant ID');

  // Sequence numbering: preview never advances counter; allocation is strictly per tenant + per branch + per docType
  const akshayPreview = seqEng.previewNextDocNumber({ tenantId: tenantEng.DEFAULT_TENANT_ID, branchId: 'mumbai', branches: branchEng.INITIAL_BRANCHES, docType: 'SALE_INV', dateStr: '2026-08-15', existingNumbers: ['INV/MUM-01/26-27/0044'] });
  assert.equal(akshayPreview, 'INV/MUM-01/26-27/0045');
  assert.equal(seqEng.loadTenantSequences(tenantEng.DEFAULT_TENANT_ID).length, 0, 'Preview must NOT consume sequence counter');

  const saffronBlr1 = seqEng.allocateNextDocNumber({ tenantId: newTenantId, branchId: provisionedBuyer.branches[0].id, branches: provisionedBuyer.branches, docType: 'SALE_INV', dateStr: '2026-08-15' });
  const saffronBlr2 = seqEng.allocateNextDocNumber({ tenantId: newTenantId, branchId: provisionedBuyer.branches[0].id, branches: provisionedBuyer.branches, docType: 'SALE_INV', dateStr: '2026-08-15' });
  const saffronMys1 = seqEng.allocateNextDocNumber({ tenantId: newTenantId, branchId: provisionedBuyer.branches[1].id, branches: provisionedBuyer.branches, docType: 'SALE_INV', dateStr: '2026-08-15' });
  const akshayEmp1 = seqEng.allocateNextDocNumber({ tenantId: tenantEng.DEFAULT_TENANT_ID, docType: 'EMPLOYEE' });
  const saffronEmp1 = seqEng.allocateNextDocNumber({ tenantId: newTenantId, docType: 'EMPLOYEE' });
  assert.equal(saffronBlr1.formattedNo, 'INV/BLR-01/26-27/0001');
  assert.equal(saffronBlr2.formattedNo, 'INV/BLR-01/26-27/0002');
  assert.equal(saffronMys1.formattedNo, 'INV/MYS-02/26-27/0001', 'Each branch inside the same buyer maintains independent gap-free sequence');
  assert.equal(akshayEmp1.formattedNo, 'EMP-001');
  assert.equal(saffronEmp1.formattedNo, 'EMP-001', 'Employee codes start at EMP-001 independently per buyer tenant');

  // Branch-scoped Vendor workflow & low-stock / PO isolation
  const blrOnlyVendor = {
    id: 'ven-blr-1',
    tenant_id: newTenantId,
    vendor_code: 'SUP-001',
    vendor_name: 'Deccan Gold Bullion',
    phone: '9880011223',
    state: 'Karnataka (29)',
    vendor_type: 'Wholesaler',
    onboarded_branch_id: provisionedBuyer.branches[0].id,
    onboarded_branch_name: provisionedBuyer.branches[0].shortName,
    allowed_branch_ids: [provisionedBuyer.branches[0].id],
    portal_access_enabled: true,
    portal_pin: '4422',
    opening_balance_cash: 0,
    balance_type: 'Cr',
    status: 'Active',
  };
  assert.equal(stockMon.isVendorAuthorizedForBranch(blrOnlyVendor, provisionedBuyer.branches[0].id), true);
  assert.equal(stockMon.isVendorAuthorizedForBranch(blrOnlyVendor, provisionedBuyer.branches[1].id), false);
  const regInfo = stockMon.getVendorRegisteredBranches(blrOnlyVendor, provisionedBuyer.branches);
  assert.equal(regInfo.allowedBranches.length, 1);
  assert.equal(regInfo.isAllBranches, false);
  assert.ok(regInfo.summaryLabel.includes('Bengaluru'));

  const mixedBranchRefills = [
    { id: 'rf-blr', tenant_id: newTenantId, branch_id: provisionedBuyer.branches[0].id, item_name: '22K Temple Bangle', category: 'Gold', purity: 91.6, desired_stock: 10, current_stock: 3, last_refill_date: '2026-08-10', status: 'low', vendor_id: blrOnlyVendor.id, vendor_name: blrOnlyVendor.vendor_name, vendor_phone: blrOnlyVendor.phone },
    { id: 'rf-mys', tenant_id: newTenantId, branch_id: provisionedBuyer.branches[1].id, item_name: '22K Mysuru Necklace', category: 'Gold', purity: 91.6, desired_stock: 10, current_stock: 2, last_refill_date: '2026-08-10', status: 'critical', vendor_id: blrOnlyVendor.id, vendor_name: blrOnlyVendor.vendor_name, vendor_phone: blrOnlyVendor.phone },
  ];
  const branchNotifs = stockMon.evaluateVendorLowStockNotifications(mixedBranchRefills, [blrOnlyVendor], [], provisionedBuyer.branches, newTenantId);
  assert.equal(branchNotifs.length, 1, 'Low-stock monitor must ONLY notify vendor for authorized branch items (never unauthorized branches)');
  assert.equal(branchNotifs[0].branch_id, provisionedBuyer.branches[0].id);

  const mixedVendorPos = [
    { id: 'po-blr', tenant_id: newTenantId, branch_id: provisionedBuyer.branches[0].id, branch_name: 'Bengaluru MG Road', po_no: 'PO/BLR-01/26-27/0001', po_date: '2026-08-15', expected_date: '2026-08-20', vendor_id: blrOnlyVendor.id, vendor_name: blrOnlyVendor.vendor_name, vendor_phone: blrOnlyVendor.phone, item_name: '22K Temple Bangle', category: 'Gold', qty: 2, gross_wt: 25, purity: 91.6, expected_rate: 10700, estimated_amount: 267500, status: 'Assigned to Vendor', raised_by: 'Shop', created_at: '2026-08-15' },
    { id: 'po-mys-unauth', tenant_id: newTenantId, branch_id: provisionedBuyer.branches[1].id, branch_name: 'Mysuru Branch', po_no: 'PO/MYS-02/26-27/0001', po_date: '2026-08-15', expected_date: '2026-08-20', vendor_id: blrOnlyVendor.id, vendor_name: blrOnlyVendor.vendor_name, vendor_phone: blrOnlyVendor.phone, item_name: 'Mysuru Choker', category: 'Gold', qty: 1, gross_wt: 30, purity: 91.6, expected_rate: 10700, estimated_amount: 321000, status: 'Assigned to Vendor', raised_by: 'Shop', created_at: '2026-08-15' },
    { id: 'po-akshay-leak', tenant_id: tenantEng.DEFAULT_TENANT_ID, branch_id: 'mumbai', po_no: 'PO/MUM-01/26-27/0099', po_date: '2026-08-15', expected_date: '2026-08-20', vendor_id: blrOnlyVendor.id, vendor_name: blrOnlyVendor.vendor_name, vendor_phone: blrOnlyVendor.phone, item_name: 'Other Tenant Order', category: 'Gold', qty: 1, gross_wt: 20, purity: 91.6, expected_rate: 10700, estimated_amount: 214000, status: 'Assigned to Vendor', raised_by: 'Shop', created_at: '2026-08-15' },
  ];
  const visibleVendorPos = stockMon.filterVendorOrdersForVendor(mixedVendorPos, blrOnlyVendor);
  assert.equal(visibleVendorPos.length, 1, 'Vendor Portal must isolate POs strictly to matching tenant_id + allowed_branch_ids');
  assert.equal(visibleVendorPos[0].po_no, 'PO/BLR-01/26-27/0001');
  console.log('  ✓ Multi-tenant storage isolation, atomic per-branch numbering & branch-scoped vendor portal verified\n');

  console.log('18. Testing Qty Weight Scaling Math, Teams Chat Scoping, Seller Auth Gate & Live Buyer URLs:');
  // (a) Qty scaling math across Sales, Purchase, Refinery
  const unitSaleLine = {
    qty: 1,
    gross_wt: 12.5,
    net_wt: 12.0,
    stone_wt: 0.5,
    black_beats: 0,
    making_amt: 5040,
    hallmark_charges: 45,
  };
  const doubledLine = calcEng.scaleLineWeightsOnQtyChange(unitSaleLine, 2);
  assert.equal(doubledLine.qty, 2);
  assert.equal(doubledLine.gross_wt, 25);
  assert.equal(doubledLine.net_wt, 24);
  assert.equal(doubledLine.stone_wt, 1);
  assert.equal(doubledLine.making_amt, 10080);
  assert.equal(doubledLine.hallmark_charges, 90);
  const tripledLine = calcEng.scaleLineWeightsOnQtyChange(doubledLine, 3);
  assert.equal(tripledLine.qty, 3);
  assert.equal(tripledLine.net_wt, 36);
  assert.equal(tripledLine.making_amt, 15120);

  // (b) Microsoft Teams Chat scoping & unread badges across Shop, Vendor & Karagir
  const demoChats = chatEng.buildInitialDemoPartnerChats(tenantEng.DEFAULT_TENANT_ID);
  assert.ok(demoChats.length >= 2);
  const chatChannels = chatEng.buildPartnerChatChannels({
    vendors: [blrOnlyVendor],
    karagirs: [{ id: 'kar-1', karagir_code: 'KAR-001', karagir_name: 'Govind Soni Workshop', phone: '9820999888', city: 'Mumbai', specialty: 'Temple', default_wastage_pct: 1.5, default_making_rate_per_gm: 380, opening_balance_gold_fine_gm: 0, opening_balance_cash: 0, status: 'Active' }],
    branches: provisionedBuyer.branches,
    orders: [],
    vendorOrders: mixedVendorPos,
    messages: [],
    shopName: 'Saffron Ornate',
  });
  const vendorChannels = chatEng.filterChannelsForViewer(chatChannels, { viewerRole: 'Vendor', vendor: blrOnlyVendor });
  assert.ok(vendorChannels.some((c) => c.channel_id === `shop_vendor::${blrOnlyVendor.id}`));
  assert.ok(vendorChannels.some((c) => c.channel_id === 'po_team::PO/BLR-01/26-27/0001'));
  assert.ok(!vendorChannels.some((c) => c.channel_id === 'po_team::PO/MYS-02/26-27/0001'), 'Teams PO channel must enforce branch isolation for vendor');

  const vMsg = chatEng.createPartnerChatMessage({
    tenantId: newTenantId,
    channel: vendorChannels[0],
    senderRole: 'Vendor',
    senderId: blrOnlyVendor.id,
    senderName: blrOnlyVendor.vendor_name,
    message: 'Dispatched 2 pcs temple bangles!',
  });
  assert.equal(vMsg.read_by_vendor, true);
  assert.equal(vMsg.read_by_shop, false);
  assert.equal(chatEng.countUnreadChatsForChannel([vMsg], vendorChannels[0].channel_id, 'Shop'), 1);

  // (c) Seller/Admin verification & Buyer URL generation
  const badAuth = tenantEng.verifySellerCredentials('OWNER-01', 'wrongpass');
  assert.equal(badAuth.ok, false, 'Seller provisioning must block invalid admin password');
  const roleAuth = tenantEng.verifySellerCredentials('CASH-101', 'demo123', [{ code: 'CASH-101', role: 'Cashier', password: 'demo123' }]);
  assert.equal(roleAuth.ok, false, 'Seller provisioning must block non-Owner staff');
  const okAuth = tenantEng.verifySellerCredentials('OWNER-01', 'admin123');
  assert.equal(okAuth.ok, true);
  assert.equal(tenantEng.DEFAULT_SEEDED_TENANTS.length, 1, 'Only platform demo store should exist before a buyer is sold/added');
  const defaultPortalUrls = tenantEng.buildBuyerLaunchUrls(provisionedBuyer.tenant);
  assert.equal(defaultPortalUrls.cleanPathUrl, 'https://erp.ogaworld.in/saffron');
  const buyerUrls = tenantEng.buildBuyerLaunchUrls(provisionedBuyer.tenant, 'https://akshayjewellers.ogaworld.in');
  assert.equal(buyerUrls.cleanPathUrl, 'https://akshayjewellers.ogaworld.in/saffron');
  assert.equal(buyerUrls.directAppUrl, 'https://akshayjewellers.ogaworld.in/?tenant=saffron');
  assert.equal(buyerUrls.customDomainUrl, 'https://saffron.ogaworld.in');
  assert.equal(tenantEng.extractTenantSlugFromPath('/akashjewelers'), 'akashjewelers');
  assert.equal(tenantEng.extractTenantSlugFromPath('/store/akashjewelers'), 'akashjewelers');
  assert.equal(tenantEng.extractTenantSlugFromPath('/api/provision-domain'), null);
  assert.equal(tenantEng.extractTenantSlugFromPath('/assets/index-123.js'), null);
  assert.equal(tenantEng.isSharedPortalHost('erp.ogaworld.in'), true);
  assert.equal(tenantEng.isSharedPortalHost('akashjewelers.ogaworld.in'), false);
  const subAliasMatch = tenantEng.findTenantByIdentifier('akashjewelers', [{
    ...provisionedBuyer.tenant,
    id: 'ten_akash',
    slug: 'akash',
    shop_code: 'AKASH',
    custom_domain: 'akashjewelers.ogaworld.in',
  }]);
  assert.equal(subAliasMatch?.id, 'ten_akash', 'Query slug must resolve even when matching subdomain prefix of custom_domain');

  // (d) Automatic branch sequence seeding + Vercel /api/provision-domain route isolation checks
  assert.ok(
    Array.isArray(provisionedBuyer.initialSequences) &&
      provisionedBuyer.initialSequences.length === provisionedBuyer.branches.length * 5,
    'Provisioned buyer must automatically initialize 5 doc sequences per branch for Supabase cloud sync'
  );
  const customSeq = tenantEng.buildDefaultBranchSequences(
    newTenantId,
    [{ id: 'saffron_pune_3', code: 'PUN-03', name: 'Pune Branch', shortName: 'Pune', city: 'Pune', state: 'Maharashtra (27)', address: '', gstin: '', license: '', phone: '', managerName: '', tag: 'Pune', isHeadOffice: false, status: 'Active' }],
    25
  );
  assert.equal(customSeq.find((s) => s.doc_type === 'SALE_INV')?.last_number, 25);
  const vercelCfg = JSON.parse(fs.readFileSync(path.join(rootDir, 'vercel.json'), 'utf8'));
  assert.ok(vercelCfg.rewrites?.[0]?.source?.includes('(?!api/)'), 'vercel.json catch-all must exclude /api/ serverless functions');
  assert.ok(fs.existsSync(path.join(rootDir, 'api/provision-domain.ts')), 'api/provision-domain.ts must exist for automated domain provisioning');

  // (e) Dynamic active-tenant shop branding across WhatsApp builders & resolver
  const kartikPoWa = links.buildVendorPoWhatsAppMessage(
    mixedVendorPos[0],
    'https://erp.ogaworld.in/kartikjewellers',
    'Kartik Jewellers'
  );
  assert.ok(kartikPoWa.includes('KARTIK JEWELLERS — PURCHASE ORDER'));
  assert.ok(!kartikPoWa.includes('AKSHAY JEWELLERS'));
  const kartikKaragirWa = links.buildKaragirOrderWhatsAppMessage(
    {
      order_no: 'ORD-001',
      header: { customer_n: 'Asha Deshmukh' },
      items: [{ item_name: 'Kadas', net_wt: 22, purity: 91.6 }],
    },
    {
      voucher_no: 'ISS-001',
      karagir_name: 'Ramesh Soni',
      karagir_phone: '9820011223',
      issued_gross_wt: 24,
      issued_purity: 99.9,
      issued_fine_wt: 23.976,
      karagir_rate_per_gm: 400,
      wastage_pct: 1.2,
      promised_date: '2026-12-20',
    },
    'https://erp.ogaworld.in/kartikjewellers?role=karagir',
    'Kartik Jewellers'
  );
  assert.ok(kartikKaragirWa.includes('KARTIK JEWELLERS — WORK ORDER'));
  assert.ok(!kartikKaragirWa.includes('AKSHAY JEWELLERS'));
  assert.ok(tenantEng.resolveActiveTenantProfile().company_name);
  console.log('  ✓ Qty proportional scaling, Teams chat scoping, seller admin auth, buyer URLs, dynamic branding & auto-provisioning verified\n');

  // 19. Opening Stock Auto-Calc, Barcode Lot Deduction, All India Bullion Copilot Rate, Purchase 5g+3g+2g Split & >50L 1% TDS
  console.log('19. Testing Opening Stock Auto-Calc, Partial Barcode Lot Deduction, All India Bullion Rate & Purchase Split + TDS:');
  const openWithLoss = calcEng.calculateOpeningStockMetrics({
    grossWt: 15,
    blackBeeds: 0.3,
    stoneWt: 0.7,
    diamondWt: 1.0,
    bagWt: 0.25,
    qty: 2,
    purity: 91.6,
    lossWt: 0.45,
    salesWastagePct: 0,
    makingType: 'Making Gram',
    makingRate: 800,
    makingDiscountPct: 25,
    stoneRate: 500,
    diamondRate: 25000,
    metalRatePerGm: 10000,
  });
  const openNoLoss = calcEng.calculateOpeningStockMetrics({
    grossWt: 15,
    blackBeeds: 0.3,
    stoneWt: 0.7,
    diamondWt: 1.0,
    bagWt: 0.25,
    qty: 2,
    purity: 91.6,
    lossWt: 0,
    salesWastagePct: 0,
    makingType: 'Making Gram',
    makingRate: 800,
    makingDiscountPct: 25,
    stoneRate: 500,
    diamondRate: 25000,
    metalRatePerGm: 10000,
  });
  assert.equal(openWithLoss.diamondGrams, 0.2);
  assert.equal(openWithLoss.nonMetalDeductionWt, 1.45);
  assert.equal(openWithLoss.netWt, 13.55);
  assert.equal(openWithLoss.netWtAfterLoss, 13.1);
  assert.equal(openWithLoss.totalBagWt, 0.5);
  assert.equal(openWithLoss.fineWt, 12);
  assert.equal(openWithLoss.finalWt, 12);
  assert.equal(openWithLoss.lossValueReduction, 4500);
  assert.equal(openWithLoss.metalValue, 131000);
  assert.equal(openWithLoss.grossMakingAmt, 10480);
  assert.equal(openWithLoss.makingDiscountAmt, 2620);
  assert.equal(openWithLoss.netMakingAmt, 7860);
  assert.ok(openWithLoss.finalWt < openNoLoss.finalWt, 'Gold loss must reduce Final Weight');
  assert.ok(openWithLoss.fineWt < openNoLoss.fineWt, 'Gold loss must reduce Fine Weight');
  assert.ok(
    openWithLoss.computedTotalValue < openNoLoss.computedTotalValue,
    'Gold loss must reduce Opening Stock total valuation'
  );

  // Verify Opening Stock Final Wt recalculates on Purity basis (18K 75%, 22K 91.6%, Wastage, Non group)
  const open18kPurity = calcEng.calculateOpeningStockMetrics({ grossWt: 15, blackBeeds: 0.3, stoneWt: 0.7, diamondWt: 1.0, bagWt: 0.25, qty: 2, purity: 75.0, lossWt: 0.45, salesWastagePct: 0, metalRatePerGm: 8671 });
  assert.equal(open18kPurity.finalWt, 9.825, '13.100g @ 75% Purity must compute 9.825g Final Weight');
  const open22kWithWastage = calcEng.calculateOpeningStockMetrics({ grossWt: 10, purity: 91.6, salesWastagePct: 2.0, metalRatePerGm: 10000 });
  assert.equal(open22kWithWastage.finalWt, 9.36, '10g @ 91.6% Purity + 2% Wastage must compute 9.360g Final Weight');
  const openNonGroup = calcEng.calculateOpeningStockMetrics({ grossWt: 15, blackBeeds: 0.3, stoneWt: 0.7, diamondWt: 1.0, bagWt: 0.25, qty: 2, purity: 0, isNonPurityGroup: true, lossWt: 0.45, salesWastagePct: 0 });
  assert.equal(openNonGroup.finalWt, 13.1, 'Non group with Purity omitted keeps physical Net Weight after loss');

  // TDS threshold checks
  assert.equal(calcEng.TDS_PURCHASE_THRESHOLD, 5000000);
  assert.equal(calcEng.shouldAutoApplyPurchaseTds(5000000), false);
  assert.equal(calcEng.shouldAutoApplyPurchaseTds(5000001), true);

  // Partial barcode queue deduction checks
  const partialLots = bcGen.collectInwardStockLots(
    [
      {
        id: 'pur-part-1',
        header: {
          supplier_name: 'Laxmi Chains',
          remark: '',
          payment_mode: 'Credit',
          invoice_prefix: 'PUR',
          manual_no: '',
          invoice_date: '2026-12-18',
          invoice_no: 'PUR-26-888',
          state: 'Maharashtra (27)',
          gst_not_required: false,
          weightwise: true,
        },
        items: [
          {
            id: 'pi-part-1',
            trans_type: 'Gold Purchase',
            item_name: '22K Rope Chain',
            qty: 2,
            gross_wt: 20,
            black_b: 0,
            stone_wt: 1,
            net_wt: 19,
            purity: 91.6,
            rate: 10500,
            amount: 199500,
            wastage_pct: 1,
            fin_plus_wastage: 17.594,
            total_amt: 199500,
            huid: 'H88811',
          },
        ],
        payment: {
          by_cash: 0,
          payment_type: 'Credit',
          by_cheque: 0,
          bank_name: '',
          cheque_no: '',
          cheque_date: '',
          details: '',
          gst_pct: 1.5,
          hgst_pct: 1.5,
          mgst_pct: 0,
          tds_pct: 0,
          gst_amt: 2992.5,
          hgst_amt: 2992.5,
          mgst_amt: 0,
          tds_amt: 0,
          purchase_amt: 199500,
          discount: 0,
          sales_amt: 0,
          bill_amount: 205485,
          sub_tax: 5985,
          tcs_tax_pct: 0,
          tcs_tax_amt: 0,
          paid_amount: 0,
          net_balance: 205485,
        },
        created_at: '2026-12-18T10:00:00Z',
      },
    ],
    [
      {
        id: 'stk-tagged-1',
        item_name: '22K Rope Chain',
        category: 'Gold',
        purity: 91.6,
        qty: 1,
        gross_wt: 10,
        black_b: 0,
        stone_wt: 0.5,
        net_wt: 9.5,
        fine_wt: 8.702,
        rate_per_gm: 10500,
        making_rate: 0,
        is_sold: false,
        is_loose: false,
        tag_no: 'SW-888-01',
        huid: 'H88811',
        source_invoice_no: 'PUR-26-888',
        supplier_name: 'Laxmi Chains',
        inward_date: '2026-12-18',
      },
    ]
  );
  assert.equal(partialLots.length, 1);
  assert.equal(partialLots[0].qty, 1, 'Remaining barcode qty must decrement after 1 pc tagged');
  assert.equal(partialLots[0].netWt, 9.5, 'Remaining barcode net wt must decrement proportionally');
  assert.equal(partialLots[0].isBarcoded, false, 'Partially tagged lot remains available for remaining qty');

  // All India Bullion Copilot query resolution
  const bullionCopilotRes = await copilotRouter.semanticRouter.processUserMessage(
    'What is today All India bullion gold and silver rate?',
    [],
    {
      customers: [],
      orders: [],
      stockItems: [],
      karagirIssues: [],
      debtors: [],
      vendors: [],
      daybook: [],
      salesInvoices: [],
      purchases: [],
      refineries: [],
      gold24kRate: 11560,
      gold22kRate: 10589,
      silverRate: 135.5,
    }
  );
  assert.equal(bullionCopilotRes.toolCallExecuted?.toolName, 'query_bullion_rates');
  assert.ok(
    bullionCopilotRes.text.includes('All India Bullion') &&
      bullionCopilotRes.text.includes('24K') &&
      bullionCopilotRes.text.includes('22K'),
    'Copilot bullion query must return All India Bullion spot breakdown'
  );
  assert.ok((bullionCopilotRes.tableData?.rows?.length || 0) >= 4);

  // 10g Purchase Split: 5g Bank + 3g Metal Provided + 2g Credit + Weight Balance Tracking
  const splitPurchase10g = {
    id: 'pur-split-10g',
    header: {
      supplier_name: 'Zaveri Bullion Suppliers',
      remark: '10g split test: 5g bank + 3g metal + 2g cr',
      payment_mode: 'Split',
      invoice_prefix: 'PUR',
      manual_no: '',
      invoice_date: '2026-12-18',
      invoice_no: 'PUR-26-990',
      state: 'Maharashtra (27)',
      gst_not_required: true,
      weightwise: true,
    },
    items: [
      {
        id: 'pi-split-1',
        trans_type: 'Gold Purchase',
        item_name: '22K Coin Lot',
        qty: 1,
        gross_wt: 10.0,
        black_b: 0,
        stone_wt: 0,
        net_wt: 10.0,
        purity: 91.6,
        rate: 10000,
        amount: 100000,
        wastage_pct: 1.0,
        fin_plus_wastage: 9.26,
        total_amt: 100000,
        huid: 'H99011',
      },
    ],
    payment: {
      by_cash: 0,
      payment_type: 'Split',
      by_cheque: 50000,
      bank_name: 'HDFC Current A/c',
      cheque_no: '',
      cheque_date: '2026-12-18',
      details: 'Metal Provided: 3.000g (₹30,000)',
      gst_pct: 0,
      hgst_pct: 0,
      mgst_pct: 0,
      tds_pct: 0,
      gst_amt: 0,
      hgst_amt: 0,
      mgst_amt: 0,
      tds_amt: 0,
      purchase_amt: 100000,
      discount: 0,
      sales_amt: 0,
      bill_amount: 100000,
      sub_tax: 0,
      tcs_tax_pct: 0,
      tcs_tax_amt: 0,
      paid_amount: 50000,
      net_balance: 20000,
      settlement_mode: 'Split',
      paid_submode: 'Bank',
      paid_metal_wt_eq: 5.0,
      credit_wt_fine: 1.852,
      credit_wt_net: 2.0,
      metal_provided: {
        category: 'Gold',
        item_name: '22K Raw Gold Bar',
        gross_wt: 3.0,
        purity: 91.6,
        net_wt: 3.0,
        fine_wt: 2.748,
        rate_per_gm: 10000,
        amount: 30000,
      },
    },
    created_at: '2026-12-18T10:05:00Z',
  };
  const splitEffects = engine.buildPurchaseAccountingEffects(splitPurchase10g, 10000);
  const splitDr = splitEffects.accountPostings
    .filter((p) => p.side === 'Dr')
    .reduce((s, p) => s + p.delta, 0);
  const splitCr = splitEffects.accountPostings
    .filter((p) => p.side === 'Cr')
    .reduce((s, p) => s + p.delta, 0);
  assert.equal(splitDr, 100000);
  assert.equal(splitCr, 100000);
  assert.equal(
    splitEffects.accountPostings.find((p) => p.code === 'AC-METAL-BARTER')?.delta,
    30000,
    'Metal Provided must post Cr AC-METAL-BARTER'
  );
  assert.equal(
    splitEffects.accountPostings.find((p) => p.code === 'AC-BANK-01')?.delta,
    50000,
    'Paid amount must post Cr AC-BANK-01'
  );
  assert.equal(
    splitEffects.accountPostings.find((p) => p.name === 'Zaveri Bullion Suppliers')?.delta,
    20000,
    'Credit balance after Cash/Bank + Metal Provided must be ₹20,000'
  );
  const updatedVendorList = engine.applyVendorBalanceDelta(
    [
      {
        id: 'ven-zav',
        vendor_code: 'VEN-01',
        vendor_name: 'Zaveri Bullion Suppliers',
        contact_person: 'Zaveri',
        phone: '9820012345',
        city: 'Mumbai',
        state: 'Maharashtra (27)',
        address: 'Zaveri Bazaar',
        vendor_type: 'Bullion Dealer',
        opening_balance_cash: 10000,
        opening_balance_gold_fine_gm: 5.0,
        opening_balance_silver_fine_gm: 0,
        balance_type: 'Cr',
        status: 'Active',
        created_at: '2026-01-01',
      },
    ],
    'Zaveri Bullion Suppliers',
    20000,
    { goldFineGm: 1.852 }
  );
  assert.equal(updatedVendorList[0].opening_balance_cash, 30000);
  assert.equal(updatedVendorList[0].opening_balance_gold_fine_gm, 6.852);

  // Over ₹50 Lakhs Purchase with 1% TDS Sec 194Q + 3% GST + Metal Barter
  const over50LPur = {
    ...splitPurchase10g,
    id: 'pur-over-50l',
    header: { ...splitPurchase10g.header, invoice_no: 'PUR-26-991', gst_not_required: false },
    items: [
      {
        ...splitPurchase10g.items[0],
        net_wt: 600,
        gross_wt: 600,
        rate: 10000,
        amount: 6000000,
        total_amt: 6000000,
        fin_plus_wastage: 555.6,
      },
    ],
    payment: {
      ...splitPurchase10g.payment,
      by_cheque: 3000000,
      gst_pct: 1.5,
      hgst_pct: 1.5,
      mgst_pct: 0,
      tds_pct: 1.0,
      gst_amt: 90000,
      hgst_amt: 90000,
      mgst_amt: 0,
      tds_amt: 60000,
      purchase_amt: 6000000,
      bill_amount: 6120000,
      sub_tax: 180000,
      paid_amount: 3000000,
      net_balance: 2120000,
      metal_provided: {
        category: 'Gold',
        item_name: 'Bullion 999 Bar',
        gross_wt: 100,
        purity: 99.9,
        net_wt: 100,
        fine_wt: 99.9,
        rate_per_gm: 10000,
        amount: 1000000,
      },
    },
  };
  const over50LEffects = engine.buildPurchaseAccountingEffects(over50LPur, 10000);
  const over50LDr = over50LEffects.accountPostings
    .filter((p) => p.side === 'Dr')
    .reduce((s, p) => s + p.delta, 0);
  const over50LCr = over50LEffects.accountPostings
    .filter((p) => p.side === 'Cr')
    .reduce((s, p) => s + p.delta, 0);
  assert.equal(over50LDr, 6180000);
  assert.equal(over50LCr, 6180000);
  assert.equal(
    over50LEffects.accountPostings.find((p) => p.code === 'AC-TDS-194Q')?.delta,
    60000,
    'Over ₹50L purchase must credit 1% TDS Sec 194Q (₹60,000)'
  );

  // Settling current purchase + previous vendor balance using BOTH Cash & Metal Provided
  const prevBalClearPur = {
    ...splitPurchase10g,
    id: 'pur-clear-prev',
    header: { ...splitPurchase10g.header, supplier_name: 'MMTC-PAMP India Bullion Ltd', invoice_no: 'PUR-26-992', gst_not_required: false },
    items: [
      {
        ...splitPurchase10g.items[0],
        net_wt: 31.4,
        gross_wt: 34.1,
        rate: 7250,
        amount: 227650,
        total_amt: 227650,
        fin_plus_wastage: 29.076,
      },
    ],
    payment: {
      ...splitPurchase10g.payment,
      by_cash: 50000,
      by_cheque: 0,
      gst_pct: 1.5,
      hgst_pct: 1.5,
      mgst_pct: 0,
      tds_pct: 0,
      gst_amt: 3414.75,
      hgst_amt: 3414.75,
      mgst_amt: 0,
      tds_amt: 0,
      purchase_amt: 227650,
      bill_amount: 234480,
      sub_tax: 6829.5,
      paid_amount: 50000,
      net_balance: -606466.4,
      vendor_gold_wt_delta: -45.274,
      metal_provided: {
        category: 'Gold',
        item_name: '22K 916 Casted Bangle',
        gross_wt: 74.4,
        purity: 91.6,
        net_wt: 74.4,
        fine_wt: 68.15,
        rate_per_gm: 10631,
        amount: 790946.4,
      },
    },
  };
  const clearPrevEffects = engine.buildPurchaseAccountingEffects(prevBalClearPur, 10631);
  const clearDr = Number(
    clearPrevEffects.accountPostings.filter((p) => p.side === 'Dr').reduce((s, p) => s + p.delta, 0).toFixed(2)
  );
  const clearCr = Number(
    clearPrevEffects.accountPostings.filter((p) => p.side === 'Cr').reduce((s, p) => s + p.delta, 0).toFixed(2)
  );
  assert.equal(clearDr, clearCr, 'Settling previous balance via excess Cash+Metal must keep Dr === Cr balanced');
  assert.equal(
    clearPrevEffects.accountPostings.find((p) => p.name === 'MMTC-PAMP India Bullion Ltd')?.side,
    'Dr',
    'Excess Cash+Metal must debit Sundry Creditor to reduce previous payable'
  );
  const mmtcAfterClear = engine.applyVendorBalanceDelta(
    [
      {
        id: 'ven-mmtc',
        vendor_code: 'VEN-02',
        vendor_name: 'MMTC-PAMP India Bullion Ltd',
        contact_person: 'MMTC',
        phone: '9820099999',
        city: 'Mumbai',
        state: 'Maharashtra (27)',
        address: 'Zaveri Bazaar',
        vendor_type: 'Bullion Dealer',
        opening_balance_cash: 1250000,
        opening_balance_gold_fine_gm: 125.45,
        opening_balance_silver_fine_gm: 0,
        balance_type: 'Cr',
        status: 'Active',
        created_at: '2026-01-01',
      },
    ],
    'MMTC-PAMP India Bullion Ltd',
    -606466.4,
    { goldFineGm: -45.274 }
  );
  assert.equal(mmtcAfterClear[0].opening_balance_cash, 643533.6);
  assert.equal(mmtcAfterClear[0].opening_balance_gold_fine_gm, 80.176);
  console.log('  ✓ Opening Stock auto-calc/loss, partial barcode lot deduction, All India Bullion Copilot, 5g+3g+2g Split, Prev Bal Settlement (Cash+Metal) & >50L 1% TDS verified\n');

  console.log('20. Testing End-to-End Flow Bug Fixes (Rate Resolution, Order Advance->Sale Settlement, URD Overpay Dr===Cr, Refinery URD Melt Consumption, Multi-Lot Return, Debtor Receipt, Vendor Pay, Bhishi Accounting):');
  // 20a. Dynamic resolveMetalRate (Silver, 18K, 22K, 24K) & Autocomplete Silver Rate (no hardcoded 92)
  assert.equal(calcEng.resolveMetalRate(10736, 11721, 135.5, 99.9, 'Silver Payal'), 135.5);
  assert.equal(calcEng.resolveMetalRate(10736, 11721, 135.5, 99.9, 'Bullion 24K Bar'), 11721);
  assert.equal(calcEng.resolveMetalRate(10736, 11721, 135.5, 75.0, '18K Diamond Ring'), Math.round(10736 * (75 / 91.6)));
  assert.equal(calcEng.resolveMetalRate(11500, 12554, 145, 91.6, 'Gold Necklace'), 11500, '22K rate > 11200 must never be misclassified as 24K');
  const itemOpts = autoEng.buildGlobalItemOptions([], 11500, { silverRate: 148, gold24kRate: 12554 });
  const silverPresetOpt = itemOpts.find((o) => o.data.category === 'Silver');
  assert.ok(silverPresetOpt && silverPresetOpt.data.ratePerGm === 137.04, `925 Sterling Silver preset must compute 92.5% of ₹148/g (₹137.04), got ${silverPresetOpt?.data.ratePerGm}`);

  // 20b. Custom Order Advance (Cash + Bank) -> COA AC-ADV-01 -> Convert Order to Sale (AC-ADV-01 clears)
  const customOrd = {
    id: 'ord-flow-20',
    tenant_id: 'ten-akshay',
    order_no: 'ORD-26-020',
    branch_id: 'mumbai',
    header: {
      customer_n: 'Riya Deshmukh',
      address: 'Dadar',
      ph_no: '9820554433',
      remark: '18K Diamond Ring Order',
      area: '',
      aadhar_no: '',
      pan_card: '',
      bill_type: 'Order',
      n5: 'Diamond',
      bill_date: '2026-12-20',
      delivery_date: '2026-12-30',
      manual_no: '',
      state: 'Maharashtra (27)',
      salesman: 'Owner',
      gst_not_required: false,
      close_order: false,
    },
    items: [
      {
        id: 'oi-20',
        trans_type: 'Custom Order',
        item_name: '18K Solitaire Ring',
        qty: 1,
        gross_wt: 5.2,
        black_beats: 0,
        stone_wt: 0.4,
        stone_amt: 25000,
        net_wt: 4.8,
        purity: 75.0,
        mkg_per_gm: 600,
        mkg_amt: 2880,
        hallm_charges: 45,
        making_pct: 0,
        item_amt: 70085,
      },
    ],
    payment: {
      left_payment_type: 'Cash',
      left_amount: 20000,
      cash_received: 12000,
      bank_amt: 8000,
      total_amount: 72188,
      discount: 0,
      balance_due: 52188,
      gst_pct: 1.5,
      hgst_pct: 1.5,
      mgst_pct: 0,
      gst_amt: 1051.28,
      hgst_amt: 1051.28,
      mgst_amt: 0,
      advance_amt: 20000,
      other_amt: 0,
      amount: 70085,
      bill_discount: 0,
      purchase_amt: 0,
      balance_amount: 52188,
    },
    status: 'Ready',
    created_at: '2026-12-20T10:00:00Z',
  };
  const ordAdvFx = engine.buildOrderAdvanceEffects(customOrd);
  assert.equal(ordAdvFx.cashDelta, 12000);
  assert.equal(ordAdvFx.bankDelta, 8000);
  const ordAdvCr = ordAdvFx.accountPostings.find((p) => p.code === 'AC-ADV-01');
  assert.ok(ordAdvCr && ordAdvCr.side === 'Cr' && ordAdvCr.delta === 20000, 'Order advance must credit AC-ADV-01 Customer Order Advances');
  const ordDrSum = ordAdvFx.accountPostings.filter((p) => p.side === 'Dr').reduce((s, p) => s + p.delta, 0);
  const ordCrSum = ordAdvFx.accountPostings.filter((p) => p.side === 'Cr').reduce((s, p) => s + p.delta, 0);
  assert.equal(ordDrSum, ordCrSum, 'Order Advance Dr must equal Cr');

  // 20c. Overpayment / High URD Sale must stay balanced (Dr === Cr via excessCredit)
  const overUrdSale = {
    ...complexSale,
    id: 'sale-overurd-20',
    invoice_no: 'INV-26-820',
    subtotal: 50000,
    discount: 0,
    taxable_amount: 50000,
    cgst_amt: 750,
    sgst_amt: 750,
    igst_amt: 0,
    gst_amt: 1500,
    total_bill: 51500,
    urd_amount: 60000,
    order_advance_adjusted: 0,
    cash_received: 0,
    bank_received: 0,
    net_due: 0,
  };
  const overUrdFx = engine.buildSaleAccountingEffects(overUrdSale, [], []);
  const overDr = Number(overUrdFx.accountPostings.filter((p) => p.side === 'Dr').reduce((s, p) => s + p.delta, 0).toFixed(2));
  const overCr = Number(overUrdFx.accountPostings.filter((p) => p.side === 'Cr').reduce((s, p) => s + p.delta, 0).toFixed(2));
  assert.equal(overDr, overCr, `High URD sale overpayment must keep Dr (${overDr}) === Cr (${overCr})`);
  assert.ok(overUrdFx.updatedStock.some((s) => s.is_urd && s.total_value === 60000), 'High URD must add URD stock lot');

  // 20d. Refinery Melt consumes source URD stock lot, adds 999 Bar, & emits Cash/Bank deltas
  const urdStockLot = overUrdFx.updatedStock.find((s) => s.is_urd);
  const refineryBatch = {
    id: 'ref-20',
    branch_id: 'mumbai',
    header: {
      refinery_name: 'Kundan Refinery',
      invoice_date: '2026-12-20',
      invoice_no: 'REF-20',
      state: 'Maharashtra (27)',
      gst_not_required: true,
    },
    items: [
      {
        id: `ri-urd-${urdStockLot.id}`,
        source_stock_id: urdStockLot.id,
        no: 1,
        trans_type: 'URD Stock Melt',
        item_name: urdStockLot.item_name,
        qty: 1,
        gross_wt: urdStockLot.gross_wt,
        net_wt: urdStockLot.net_wt,
        purity: 88,
        fin_wt: Number((urdStockLot.net_wt * 0.88).toFixed(3)),
        rate: 11721,
        amount: 60000,
        refinery_loss: 0.05,
        refinery_profit: 0,
        making_on_qty: 500,
        total_amt: 60500,
      },
    ],
    weight_summary: {
      balance_wgt_grswt: urdStockLot.gross_wt,
      net_wgt: urdStockLot.net_wt,
      fin_wgt: Number((urdStockLot.net_wt * 0.88 - 0.05).toFixed(3)),
    },
    calculation: {
      against_refout_bill_no: 'REF-20',
      by_cash: 500,
      by_cheque: 1000,
      purchase_amt: 60500,
      bill_amount: 60500,
      paid_amount: 1500,
      net_balance: 59000,
    },
    created_at: '2026-12-20T11:00:00Z',
  };
  const refFx = engine.buildRefineryAccountingEffects(refineryBatch, 11721, overUrdFx.updatedStock);
  assert.ok(!refFx.updatedStock.some((s) => s.id === urdStockLot.id), 'Melted URD scrap lot must be removed from vault stock');
  assert.ok(refFx.updatedStock.some((s) => s.id === 'stk-ref-ref-20' && s.purity === 99.9), 'Refined 999 Bar must enter vault stock');
  assert.equal(refFx.cashDelta, -500, 'Refinery cash payment must deduct closing cash');
  assert.equal(refFx.bankDelta, -1000, 'Refinery bank payment must deduct closing bank');

  // 20e. Proportional Multi-Lot Purchase Return does not over-deduct gross_wt across lots
  const multiLots = [
    { id: 'ml-1', item_name: '22K Bangles', category: 'Gold', qty: 1, gross_wt: 10, net_wt: 9.5, purity: 91.6, fine_wt: 8.702, rate_per_gm: 10736, total_value: 101992, is_urd: false },
    { id: 'ml-2', item_name: '22K Bangles', category: 'Gold', qty: 1, gross_wt: 15, net_wt: 14.5, purity: 91.6, fine_wt: 13.282, rate_per_gm: 10736, total_value: 155672, is_urd: false },
  ];
  const multiRetFx = engine.buildPurchaseReturnEffects(
    {
      id: 'ret-multi-20',
      return_no: 'DN-20',
      return_type: 'Purchase Return',
      date: '2026-12-20',
      party_name: 'Supplier X',
      item_name: '22K Bangles',
      category: 'Gold',
      qty: 1,
      gross_wt: 12,
      net_wt: 11.5,
      purity: 91.6,
      taxable_amount: 120000,
      gst_amt: 3600,
      total_amount: 123600,
      refund_mode: 'Ledger Adjustment',
      created_at: '2026-12-20T12:00:00Z',
    },
    multiLots
  );
  const remLot2 = multiRetFx.updatedStock.find((s) => s.id === 'ml-2');
  assert.ok(remLot2, 'Second lot must remain with partial balance');
  assert.equal(remLot2.net_wt, 12.5, 'Remaining net weight on lot 2 must be 14.5 - 2 = 12.5g');
  assert.ok(remLot2.gross_wt > 12.8 && remLot2.gross_wt < 13.0, `Proportional gross deduction on lot 2 must leave ~12.913g (got ${remLot2.gross_wt})`);

  // 20f. Debtor Receipt, Vendor Payment & Bhishi Installment Accounting Effects + Balance Sheet check
  const recFx = engine.buildCustomerReceiptEffects({
    customerCode: 'CUST-101',
    customerName: 'Riya Deshmukh',
    cashReceived: 5000,
    bankReceived: 10000,
    branchId: 'mumbai',
  });
  assert.equal(recFx.cashDelta, 5000);
  assert.equal(recFx.bankDelta, 10000);
  assert.equal(recFx.accountPostings.find((p) => p.code === 'CUST-101')?.delta, -15000);

  const vPayFx = engine.buildVendorPaymentEffects({
    vendorCode: 'SUP-101',
    vendorName: 'MMTC-PAMP India Bullion Ltd',
    cashPaid: 10000,
    bankPaid: 40000,
  });
  assert.equal(vPayFx.cashDelta, -10000);
  assert.equal(vPayFx.bankDelta, -40000);
  assert.equal(vPayFx.accountPostings.find((p) => p.code === 'SUP-101')?.delta, -50000);

  const bhishiFx = engine.buildSchemeInstallmentEffects({
    memberName: 'Sunita Patil',
    memberNo: 'SN-1001',
    schemeName: 'Swarna Nidhi Monthly',
    amount: 5000,
    lateFee: 100,
    paymentMode: 'UPI',
  });
  assert.equal(bhishiFx.bankDelta, 5100);
  assert.equal(bhishiFx.cashDelta, 0);
  assert.equal(bhishiFx.accountPostings.find((p) => p.code === 'AC-LIAB-BHISHI')?.delta, 5100);

  // 20g. Compute Financial Statements does not double count AC-DEBT-* ('Assets Account') as Fixed Assets
  const fsClean = engine.computeFinancialStatements({
    accounts: [
      { account_code: 'AC-DEBT-01', account_name: 'Rajesh Sharma', account_type: 'Assets', account_group: 'Assets Account', opening_balance: 50000, balance_type: 'Dr', card_charges: { card_charges: false, for_customer_pct: 0, for_us_pct: 0 } },
    ],
    stockItems: refFx.updatedStock,
    daybook: [],
    gstLedger: [purFx.gstEntry, saleFx.gstEntry],
    purchases: [purRecord],
    salesInvoices: [saleRecord],
    returns: [],
    debtors: [{ sr_no: 1, code: 'AC-DEBT-01', customer_name: 'Rajesh Sharma', opening_bal: 50000, tot_amt_inc_opening: 50000, received_amt: 0, balance: 50000, pending_wt: 0, phone: '9820012345' }],
    vendors: [],
    daybookClosingCash: 100000,
    daybookClosingBank: 500000,
  });
  assert.equal(fsClean.balanceSheet.assets.some((a) => a.label === 'Fixed Assets & Showroom Safe'), false, 'AC-DEBT-* must never double count in Fixed Assets');
  assert.equal(fsClean.trialBalanced, true);
  assert.equal(fsClean.balanceSheet.balanced, true);
  console.log('  ✓ End-to-End Rate Resolution, Order Advance->Sale Settlement, High-URD Overpay, Refinery URD Melt Consumption, Multi-Lot Return, Debtor Receipt, Vendor Pay, Bhishi Accounting & BS check verified\n');

  console.log('21. Testing Master Command Upgrade (Non Purity, Making Modes, Standardized NetWt, 54-Field Barcode Grid Registry, Serial Rearrange, Bullion 20K/Stale/Override, & Granular Multi-Role RBAC):');

  // 21a. Standard NetWt, safe decimal subtraction, 'Non' group zero rate, 20K rate, per-piece vs per-gram making
  assert.equal(
    calcEng.calculateStandardNetWeight({ grossWt: 25.5, blackBeats: 0.3, stoneWt: 1.2, diamondCt: 1.0, attachOrBagWt: 0.5, lessWt: 0.1 }),
    23.2,
    'Standard NetWt deducts non-metal weights cleanly without double deduction (1ct diamond = 0.2g)'
  );
  assert.equal(calcEng.subtractWeightSafe(100, 14.375), 85.625);
  assert.equal(calcEng.addWeightSafe(10.123, 0.234), 10.357);
  assert.equal(calcEng.resolveMetalRate(10589, 11560, 135.5, 0, 'Non'), 0, 'Non item group must resolve ₹0 metal rate');
  assert.equal(calcEng.resolveMetalRate(10589, 11560, 135.5, 83.3, '20K Gold Ring'), Math.round((10589 * 83.3) / 91.6));

  // Per-piece flat making charge MUST NOT change when metal rate or weight shifts
  const mkgPiece1 = calcEng.calculateMakingByMode({ mode: 'per_piece', netWt: 10.0, qty: 2, rate: 10500, makingFixedPerPiece: 1200 });
  const mkgPiece2 = calcEng.calculateMakingByMode({ mode: 'per_piece', netWt: 14.5, qty: 2, rate: 12000, makingFixedPerPiece: 1200 });
  assert.equal(mkgPiece1, 2400);
  assert.equal(mkgPiece2, 2400, 'Per-piece making charge must scale strictly with Qty, never overwritten by weight/rate');
  assert.equal(calcEng.calculateMakingByMode({ mode: 'per_gm', netWt: 10, qty: 1, rate: 10000, makingPerGm: 450 }), 4500);
  assert.equal(calcEng.calculateMakingByMode({ mode: 'pct', netWt: 10, qty: 1, rate: 10000, makingPct: 12 }), 12000);

  // 21b. Barcode 54-field Additional Column Registry — ZERO duplicate dbField mappings!
  const dbFieldsSeen = new Set();
  for (const col of gridReg.DEFAULT_BARCODE_GRID_COLUMNS) {
    assert.ok(!dbFieldsSeen.has(col.dbField), `Duplicate dbField detected in Barcode Registry: ${col.dbField}`);
    dbFieldsSeen.add(col.dbField);
  }
  const requiredSystemFields = ['Tag', 'ItemGroup', 'ItemCategory', 'Location', 'Shelf', 'ManualTag', 'Qty', 'GrossWt', 'NetWt', 'Purity', 'BagWt', 'TotalBagWt', 'BlackB', 'StoneWt', 'Size', 'StoneRate', 'StoneAmt', 'DiamondWt', 'DiamondRate', 'DiamondAmt', 'WastagtePer', 'Wasterpergram', 'FinalWt', 'Makingpergram', 'MakingFixed', 'FixRate', 'MakingInKg', 'Reorder', 'MakingPercent', 'Vat', 'SalesMan', 'MakingOnQty', 'newitemcode', 'thsn', 'addwt', 'leswt', 'txt_descript', 'PurchaseRate', 'Description2', 'code1', 'HallMCharges', 'HUID', 'SupplierName', 'EntryDate', 'PurWastagePer', 'PurWastagepergram', 'PurMakingPerGram', 'PurMakingPercent', 'PurMakingQty', 'Shape', 'Colour', 'Clearity', 'BarcodeWeight', 'GrsWt1', 'AddImage'];
  for (const sf of requiredSystemFields) {
    assert.ok(gridReg.BARCODE_SYSTEM_FIELDS.some((f) => f.systemField === sf), `Missing Barcode system field: ${sf}`);
  }
  // Duplicate injection test: even with custom renamed labels, mergeAndDeduplicateColumns strips duplicates sharing dbField
  const dedupedCols = gridReg.mergeAndDeduplicateColumns([
    { key: 'gross_wt', label: 'My Gross Weight', visible: true },
    { key: 'gross_wt', label: 'Duplicate Renamed Gross', visible: true },
    { key: 'photo', label: 'Upload Column', visible: false },
  ]);
  assert.equal(dedupedCols.filter((c) => c.dbField === 'gross_wt').length, 1);
  assert.equal(dedupedCols.find((c) => c.key === 'photo')?.visible, false, 'Upload column visibility config must persist');
  assert.equal(dedupedCols.find((c) => c.key === 'gross_wt')?.label, 'My Gross Weight');

  const computedRow = gridReg.recomputeBarcodeRowDerivedFields({
    id: 'r1',
    tag: 'AR26-916-1001',
    qty: 2,
    gross_wt: 20,
    black_b: 0.5,
    stone_wt: 1.5,
    diamond_wt: 0,
    stone_rate: 1000,
    bag_wt: 0.25,
    wastage_pct: 5,
    mkg_gm: 450,
    net_wt: 0,
    purity: 91.6,
    making_pct: 0,
    size: 'Std',
    hallmark_charges: 45,
    huid: 'H12345',
    manual_tag: 'M1',
  });
  assert.equal(computedRow.net_wt, 18);
  assert.equal(computedRow.total_bag_wt, 0.5);
  assert.equal(computedRow.stone_amt, 1500);
  assert.equal(computedRow.final_wt, 18.9);

  // 21c. Strict Serial Barcodes & Row Delete Rearrange
  const yr2 = String(new Date().getFullYear()).slice(-2);
  const serial5 = bcGen.generateUniqueBarcodes('A-ring Jod', 'Gold', 3, [`AR${yr2}-916-1001`], {
    purity: 91.6,
    includePurityCode: true,
  });
  assert.deepEqual(serial5, [`AR${yr2}-916-1002`, `AR${yr2}-916-1003`, `AR${yr2}-916-1004`]);
  const rearranged = bcGen.buildRearrangedSerialTags('A-ring Jod', 'Gold', 2, [`AR${yr2}-916-1001`], {
    purity: 91.6,
    includePurityCode: true,
  });
  assert.deepEqual(rearranged, [`AR${yr2}-916-1002`, `AR${yr2}-916-1003`]);

  // 21d. Genuine Bullion Rates: 20K math, Stale detection on offline, Manual override protection
  const karats = bullionSvc.calculateAllKaratRates(10000, 100, 50, 5);
  assert.equal(karats.gold24k, 10050);
  assert.equal(karats.gold22k, 9206);
  assert.equal(karats.gold20k, 8372);
  assert.equal(karats.gold18k, 7538);
  assert.equal(karats.silver999, 105);
  const manualRates = bullionSvc.bullionRatesService.setCustomRates(11000, 140);
  assert.equal(manualRates.isManualOverride, true);
  assert.equal(manualRates.gold20k, Math.round(11000 * 0.833));
  const afterBlockedPoll = await bullionSvc.bullionRatesService.fetchLiveRates(false, false);
  assert.equal(afterBlockedPoll.gold24k, 11000, 'Background polling must NOT overwrite manually configured rates without permission');

  // 21e. RBAC Engine: Multi-role union, Cashier denial, Suspended lock, Super Admin unlockable
  const cashierUser = { code: 'CASH-1', name: 'Cashier', role: 'Cashier', roles: ['Cashier'], branch: 'Mumbai', branchId: 'mumbai' };
  const multiRoleUser = { code: 'EXEC-2', name: 'Multi', role: 'Cashier', roles: ['Cashier', 'Barcode Operator'], branch: 'Mumbai', branchId: 'mumbai' };
  const suspendedUser = { code: 'SUSP-3', name: 'Suspended', role: 'Manager', roles: ['Manager'], status: 'Suspended', branch: 'Mumbai', branchId: 'mumbai' };
  const superAdmin = { code: 'OWNER-01', name: 'Owner', role: 'Owner', roles: ['Super Admin'], branch: 'All', branchId: 'all' };

  assert.equal(rbacEng.hasModulePermission(cashierUser, 'sales', 'add'), true);
  assert.equal(rbacEng.hasModulePermission(cashierUser, 'item_creation', 'add'), false);
  assert.equal(rbacEng.hasModulePermission(cashierUser, 'barcode', 'configure'), false);
  assert.equal(rbacEng.hasModulePermission(cashierUser, 'employee_access', 'configure'), false);
  assert.equal(rbacEng.hasModulePermission(multiRoleUser, 'barcode', 'print'), true, 'Multi-role union grants Cashier + Barcode Operator combined access');
  assert.equal(rbacEng.hasModulePermission(suspendedUser, 'sales', 'view'), false, 'Inactive/Suspended staff must have zero access');
  assert.equal(rbacEng.hasModulePermission(superAdmin, 'employee_access', 'configure'), true, 'Super Admin always retains full admin access');

  console.log('  ✓ Master Command (NetWt, Non Purity, Making Modes, 54-Field Barcode Grid, Serial Rearrange, Bullion 20K/Manual Protection & Multi-Role RBAC) verified\n');

  console.log('ALL E2E ACCOUNTING & MODULE ASSERTIONS PASSED!');
} finally {
  fs.rmSync(outDir, { recursive: true, force: true });
}
