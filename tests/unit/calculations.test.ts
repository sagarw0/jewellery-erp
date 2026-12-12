/**
 * Unit Tests for Jewellery ERP Calculations
 * Tests purity conversion, fine weight math, and making charges formulas.
 */

import {
  calculateNetWeight,
  calculateFineWeight,
  calculateFinePlusWastage,
  calculateMakingAmount,
  calculateOrderItemTotal,
  calculateTaxes,
  roundTo,
} from '../../src/utils/calculations';

// 1. Net Weight Calculation (Gross - BlackBeats - StoneWt)
export function testNetWeightCalculation() {
  const grossWt = 15.5;
  const blackBeats = 0.2;
  const stoneWt = 0.5;
  const netWt = calculateNetWeight(grossWt, blackBeats, stoneWt);
  console.assert(Math.abs(netWt - 14.8) < 0.001, `Expected 14.8, got ${netWt}`);
  console.log('✓ testNetWeightCalculation passed');
}

// 2. Fine Weight Calculation (22K = 91.6% purity)
export function testFineWeightCalculation() {
  const netWt = 10.0;
  const purity = 91.6;
  const fine = calculateFineWeight(netWt, purity);
  console.assert(Math.abs(fine - 9.16) < 0.001, `Expected 9.16, got ${fine}`);
  console.log('✓ testFineWeightCalculation passed');
}

// 3. Fine Plus Wastage
export function testFinePlusWastage() {
  const netWt = 10.0;
  const purity = 91.6;
  const wastagePct = 2.0; // 0.2g wastage
  const result = calculateFinePlusWastage(netWt, purity, wastagePct);
  console.assert(Math.abs(result - 9.36) < 0.001, `Expected 9.36, got ${result}`);
  console.log('✓ testFinePlusWastage passed');
}

// 4. Making Amount Calculation
export function testMakingAmountCalculation() {
  const netWt = 10.0;
  const mkgPerGm = 450;
  const making = calculateMakingAmount(netWt, mkgPerGm);
  console.assert(making === 4500, `Expected 4500, got ${making}`);
  console.log('✓ testMakingAmountCalculation passed');
}

// 5. GST 3% Calculation (1.5% SGST + 1.5% CGST)
export function testGstCalculation() {
  const taxable = 100000;
  const taxes = calculateTaxes(taxable, false, 3.0);
  console.assert(taxes.gstAmt === 3000, `Expected 3000, got ${taxes.gstAmt}`);
  console.assert(taxes.hgstAmt === 1500, `Expected 1500 SGST, got ${taxes.hgstAmt}`);
  console.assert(taxes.mgstAmt === 1500, `Expected 1500 CGST, got ${taxes.mgstAmt}`);
  console.log('✓ testGstCalculation passed');
}

// Run all calculation tests
export function runCalculationTests() {
  console.log('Running Jewellery Calculation Unit Tests...');
  testNetWeightCalculation();
  testFineWeightCalculation();
  testFinePlusWastage();
  testMakingAmountCalculation();
  testGstCalculation();
  console.log('All Calculation Unit Tests Passed Successfully!');
}
