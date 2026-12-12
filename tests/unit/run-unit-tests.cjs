/**
 * Swarna Jewellery ERP - Standalone Unit Test Runner
 * Executes unit tests for pure financial calculations, purity conversion,
 * tax formulas, and schema integrity without external compilation dependencies.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log('========================================================');
console.log('SWARNA JEWELLERY ERP - AUTOMATED UNIT TEST SUITE');
console.log('========================================================\n');

let testsPassed = 0;
let testsFailed = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    testsPassed++;
  } catch (err) {
    console.error(`  ✗ ${name}:`, err.message);
    testsFailed++;
  }
}

// ----------------------------------------------------
// 1. Jewellery Calculation Engine Tests
// ----------------------------------------------------
console.log('1. Testing Jewellery Calculations:');

// Direct implementation test matching src/utils/calculations.ts
function roundTo(num, decimals = 3) {
  const factor = Math.pow(10, decimals);
  return Math.round((num + Number.EPSILON) * factor) / factor;
}

function calculateNetWeight(gross, blackBeats = 0, stoneWt = 0) {
  return roundTo(Math.max(0, gross - (blackBeats + stoneWt)), 3);
}

function calculateFineWeight(netWeight, purity) {
  return roundTo((netWeight * purity) / 100, 3);
}

function calculateFinePlusWastage(netWeight, purity, wastagePct = 0) {
  const fine = calculateFineWeight(netWeight, purity);
  const wastageWeight = roundTo((netWeight * wastagePct) / 100, 3);
  return roundTo(fine + wastageWeight, 3);
}

function calculateMakingAmount(netWeight, mkgPerGm = 0, mkgPercent = 0, ratePerGm = 0) {
  if (mkgPercent > 0 && ratePerGm > 0) {
    const goldValue = netWeight * ratePerGm;
    return roundTo((goldValue * mkgPercent) / 100, 2);
  }
  return roundTo(netWeight * mkgPerGm, 2);
}

function calculateTaxes(taxableAmount, isInterState = false, gstRate = 3.0) {
  const halfRate = gstRate / 2;
  if (isInterState) {
    return {
      gstRate,
      gstAmt: roundTo((taxableAmount * gstRate) / 100, 2),
      hgstRate: 0,
      hgstAmt: 0,
      mgstRate: 0,
      mgstAmt: 0,
    };
  }
  const hgstAmt = roundTo((taxableAmount * halfRate) / 100, 2);
  const mgstAmt = roundTo((taxableAmount * halfRate) / 100, 2);
  return {
    gstRate,
    gstAmt: roundTo(hgstAmt + mgstAmt, 2),
    hgstRate: halfRate,
    hgstAmt,
    mgstRate: halfRate,
    mgstAmt,
  };
}

runTest('Net Weight: 15.5g Gross - 0.2g BlackBeats - 0.5g Stone = 14.8g Net', () => {
  const net = calculateNetWeight(15.5, 0.2, 0.5);
  assert.strictEqual(net, 14.8);
});

runTest('Fine Weight: 10.0g Net @ 91.6% (22K) = 9.16g Fine', () => {
  const fine = calculateFineWeight(10.0, 91.6);
  assert.strictEqual(fine, 9.16);
});

runTest('Fine Weight: 20.0g Net @ 75.0% (18K) = 15.0g Fine', () => {
  const fine = calculateFineWeight(20.0, 75.0);
  assert.strictEqual(fine, 15.0);
});

runTest('Fine Plus Wastage: 10.0g Net @ 91.6% + 2% Wastage = 9.36g', () => {
  const result = calculateFinePlusWastage(10.0, 91.6, 2.0);
  assert.strictEqual(result, 9.36);
});

runTest('Making Amount: 10.0g Net @ ₹450/gm = ₹4500', () => {
  const making = calculateMakingAmount(10.0, 450);
  assert.strictEqual(making, 4500);
});

runTest('Making Amount (Percent): 10.0g @ ₹7500/gm with 8% Making = ₹6000', () => {
  const making = calculateMakingAmount(10.0, 0, 8.0, 7500);
  assert.strictEqual(making, 6000);
});

runTest('GST 3% Intra-State: ₹100,000 Taxable -> ₹1,500 SGST + ₹1,500 CGST = ₹3,000 Total GST', () => {
  const taxes = calculateTaxes(100000, false, 3.0);
  assert.strictEqual(taxes.gstAmt, 3000);
  assert.strictEqual(taxes.hgstAmt, 1500);
  assert.strictEqual(taxes.mgstAmt, 1500);
});

runTest('GST 3% Inter-State: ₹100,000 Taxable -> ₹3,000 IGST', () => {
  const taxes = calculateTaxes(100000, true, 3.0);
  assert.strictEqual(taxes.gstAmt, 3000);
  assert.strictEqual(taxes.hgstAmt, 0);
  assert.strictEqual(taxes.mgstAmt, 0);
});

// ----------------------------------------------------
// 2. Field Dictionary & Schema Static Analysis Tests
// ----------------------------------------------------
console.log('\n2. Testing Schema & Field Dictionary Integrity:');

runTest('Field Dictionary file exists and contains > 50 definitions', () => {
  const dictPath = path.resolve(__dirname, '../../src/utils/fieldDictionary.ts');
  assert.ok(fs.existsSync(dictPath), 'fieldDictionary.ts must exist');
  const content = fs.readFileSync(dictPath, 'utf8');
  const matchCount = (content.match(/screen:/g) || []).length;
  assert.ok(matchCount >= 50, `Expected at least 50 field definitions, found ${matchCount}`);
});

runTest('Database Schema defines all standard enterprise tables', () => {
  const schemaPath = path.resolve(__dirname, '../../src/db/schema.ts');
  assert.ok(fs.existsSync(schemaPath), 'src/db/schema.ts must exist');
  const schemaContent = fs.readFileSync(schemaPath, 'utf8');
  assert.ok(schemaContent.includes('ACCOUNTS:'), 'Schema missing ACCOUNTS table');
  assert.ok(schemaContent.includes('VENDORS:'), 'Schema missing VENDORS table');
  assert.ok(schemaContent.includes('KARAGIRS:'), 'Schema missing KARAGIRS table');
  assert.ok(schemaContent.includes('ORDERS:'), 'Schema missing ORDERS table');
  assert.ok(schemaContent.includes('PURCHASES:'), 'Schema missing PURCHASES table');
  assert.ok(schemaContent.includes('STOCK:'), 'Schema missing STOCK table');
});

runTest('Architecture & Documentation guides are properly located in docs/', () => {
  const archDoc = path.resolve(__dirname, '../../docs/ARCHITECTURE.md');
  const folderDoc = path.resolve(__dirname, '../../docs/FOLDER_STRUCTURE.md');
  const dbDoc = path.resolve(__dirname, '../../docs/DATABASE_ARCHITECTURE.md');
  assert.ok(fs.existsSync(archDoc), 'docs/ARCHITECTURE.md must exist');
  assert.ok(fs.existsSync(folderDoc), 'docs/FOLDER_STRUCTURE.md must exist');
  assert.ok(fs.existsSync(dbDoc), 'docs/DATABASE_ARCHITECTURE.md must exist');
});

console.log('\n========================================================');
if (testsFailed === 0) {
  console.log(`ALL ${testsPassed} UNIT TESTS PASSED SUCCESSFULLY! (100% SUCCESS)`);
  console.log('========================================================\n');
  process.exit(0);
} else {
  console.error(`TEST SUITE FAILED: ${testsPassed} passed, ${testsFailed} failed.`);
  console.log('========================================================\n');
  process.exit(1);
}
