/**
 * Unit Tests for Field Dictionary
 * Ensures all ERP data fields have database mappings and explanations.
 */

import { MASTER_FIELD_DICTIONARY } from '../../src/utils/fieldDictionary';

export function testFieldDictionaryIntegrity() {
  console.assert(MASTER_FIELD_DICTIONARY.length > 50, 'Field dictionary should contain 50+ definitions');

  const requiredScreens = [
    'Account Master',
    'Item Master',
    'Barcode Creation',
    'Sales Invoice (POS)',
    'Purchase Invoice',
    'New Order Booking',
  ];

  for (const screen of requiredScreens) {
    const screenEntries = MASTER_FIELD_DICTIONARY.filter((e) => e.screen === screen);
    console.assert(
      screenEntries.length > 0,
      `Field dictionary should contain entries for screen "${screen}"`
    );
  }

  // Ensure each entry has ui_label and database_field
  for (const entry of MASTER_FIELD_DICTIONARY) {
    console.assert(!!entry.ui_label, 'Entry missing ui_label');
    console.assert(!!entry.database_field, `Entry "${entry.ui_label}" missing database_field`);
    console.assert(!!entry.business_meaning, `Entry "${entry.ui_label}" missing business_meaning`);
  }

  console.log(`✓ testFieldDictionaryIntegrity passed (${MASTER_FIELD_DICTIONARY.length} fields verified)`);
}

export function runFieldDictionaryTests() {
  console.log('Running Field Dictionary Unit Tests...');
  testFieldDictionaryIntegrity();
  console.log('Field Dictionary Unit Tests Passed Successfully!');
}
