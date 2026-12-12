import { runCalculationTests } from './unit/calculations.test.ts';
import { runFieldDictionaryTests } from './unit/fieldDictionary.test.ts';

console.log('========================================================');
console.log('SWARNA JEWELLERY ERP - AUTOMATED TEST SUITE');
console.log('========================================================\n');

try {
  runCalculationTests();
  console.log('');
  runFieldDictionaryTests();
  console.log('\n========================================================');
  console.log('ALL UNIT TESTS PASSED (100% SUCCESS)');
  console.log('========================================================');
  process.exit(0);
} catch (error) {
  console.error('Test Failed:', error);
  process.exit(1);
}
