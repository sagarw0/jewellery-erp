import {
  GoldSchemeMemberRecord,
  GoldSchemePlan,
  GoldSchemeTransaction,
  SchemeFieldChange,
  SchemeModificationEntry,
} from '../types/erp';
import { roundTo } from './calculations';
import { buildSampleScenarioDataset } from './sampleScenarioData';

export const INITIAL_GOLD_SCHEME_PLANS: GoldSchemePlan[] = [
  {
    id: 'plan-swarna-nidhi',
    scheme_code: 'SN-11P1',
    scheme_name: 'Swarna Nidhi Monthly Plan',
    description: '11 monthly installments + 1 showroom bonus installment for zero-stress bridal & festive gold buying.',
    installment_amount: 5000,
    installment_frequency: 'Monthly',
    duration_months: 11,
    bonus_months: 1,
    bonus_pct: 100,
    enrollment_fee: 0,
    late_fee_per_day: 25,
    early_closure_charge_pct: 2.0,
    making_charge_discount_pct: 25,
    rate_protection_enabled: true,
    benefit_summary: '100% of 1st installment showroom bonus + 25% off making charges on 22K studded/plain jewellery.',
    status: 'Active',
    version: 1,
    updated_at: '2026-11-01 10:00',
    modification_history: [],
  },
  {
    id: 'plan-suvarna-kalash',
    scheme_code: 'SK-18M',
    scheme_name: 'Suvarna Kalash 18M Bullion',
    description: 'Accumulate pure 22K weight every month at live showroom rate with loyalty bonus & making waiver.',
    installment_amount: 10000,
    installment_frequency: 'Monthly',
    duration_months: 18,
    bonus_months: 1.5,
    bonus_pct: 150,
    enrollment_fee: 250,
    late_fee_per_day: 40,
    early_closure_charge_pct: 3.0,
    making_charge_discount_pct: 35,
    rate_protection_enabled: true,
    benefit_summary: '1.5x monthly showroom bonus + 35% making discount + monthly gold weight lock.',
    status: 'Active',
    version: 1,
    updated_at: '2026-11-01 10:00',
    modification_history: [],
  },
];

export const INITIAL_GOLD_SCHEME_MEMBERS: GoldSchemeMemberRecord[] = [
  {
    id: 'sch-1',
    member_no: 'SN-2026-081',
    scheme_id: 'plan-swarna-nidhi',
    scheme_name: 'Swarna Nidhi Monthly Plan',
    enrolled_scheme_version: 1,
    customer_code: 'CUST-001',
    name: 'Sunita Patil',
    phone: '9820556677',
    monthly_amt: 5000,
    tenure_months: 11,
    installments_paid: 2,
    accumulated_amt: 10000,
    gold_wt_accrued: 1.385,
    bonus_contribution: 5000,
    locked_charges_summary: 'Enroll ₹0 • Late ₹25/day • Early Exit 2% • Making Disc 25%',
    locked_benefits_summary: '100% 1-mo Bonus + Rate Lock Enabled',
    status: 'Active',
    enrolled_at: '2026-10-05',
    transactions: [
      {
        id: 'gstx-101',
        receipt_no: 'GS-RCP-1001',
        date: '2026-10-05',
        installment_no: 1,
        amount_paid: 5000,
        gold_rate: 7200,
        gold_wt_credited: 0.694,
        late_fee_charged: 0,
        payment_mode: 'UPI',
        scheme_version_at_tx: 1,
      },
      {
        id: 'gstx-102',
        receipt_no: 'GS-RCP-1089',
        date: '2026-11-05',
        installment_no: 2,
        amount_paid: 5000,
        gold_rate: 7236,
        gold_wt_credited: 0.691,
        late_fee_charged: 0,
        payment_mode: 'Cash',
        scheme_version_at_tx: 1,
      },
    ],
  },
  {
    id: 'sch-2',
    member_no: 'SN-2026-092',
    scheme_id: 'plan-swarna-nidhi',
    scheme_name: 'Swarna Nidhi Monthly Plan',
    enrolled_scheme_version: 1,
    customer_code: 'CUST-002',
    name: 'Kavita Joshi',
    phone: '9819443322',
    monthly_amt: 10000,
    tenure_months: 11,
    installments_paid: 11,
    accumulated_amt: 110000,
    gold_wt_accrued: 15.42,
    bonus_contribution: 10000,
    locked_charges_summary: 'Enroll ₹0 • Late ₹25/day • Early Exit 2% • Making Disc 25%',
    locked_benefits_summary: '100% 1-mo Bonus + Rate Lock Enabled',
    status: 'Matured - Ready for Jewellery Redemption',
    enrolled_at: '2026-01-10',
    transactions: [
      {
        id: 'gstx-201',
        receipt_no: 'GS-RCP-0880',
        date: '2026-11-10',
        installment_no: 11,
        amount_paid: 10000,
        gold_rate: 7150,
        gold_wt_credited: 1.399,
        late_fee_charged: 0,
        payment_mode: 'Bank',
        scheme_version_at_tx: 1,
      },
    ],
  },
  ...buildSampleScenarioDataset().bhishiMembers,
];

const TRACKED_SCHEME_LABELS: { key: keyof GoldSchemePlan; label: string }[] = [
  { key: 'scheme_code', label: 'Scheme Code' },
  { key: 'scheme_name', label: 'Scheme Name' },
  { key: 'description', label: 'Description' },
  { key: 'installment_amount', label: 'Installment Amount (₹)' },
  { key: 'installment_frequency', label: 'Installment Frequency' },
  { key: 'duration_months', label: 'Duration (Months)' },
  { key: 'bonus_months', label: 'Bonus Months' },
  { key: 'bonus_pct', label: 'Bonus %' },
  { key: 'enrollment_fee', label: 'Enrollment Fee (₹)' },
  { key: 'late_fee_per_day', label: 'Late Fee / Day (₹)' },
  { key: 'early_closure_charge_pct', label: 'Early Closure Charge %' },
  { key: 'making_charge_discount_pct', label: 'Making Charge Discount %' },
  { key: 'rate_protection_enabled', label: 'Rate Protection' },
  { key: 'benefit_summary', label: 'Benefits Summary' },
  { key: 'status', label: 'Status' },
];

/**
 * Edits a Gold Scheme template and records field-level audit history without
 * mutating any existing customer enrollments or historical transactions.
 */
export function modifyGoldSchemePlan(
  plans: GoldSchemePlan[],
  schemeId: string,
  updates: Partial<GoldSchemePlan>,
  modifiedBy: string,
  note?: string
): { updatedPlans: GoldSchemePlan[]; modificationEntry: SchemeModificationEntry | null } {
  let modificationEntry: SchemeModificationEntry | null = null;

  const updatedPlans = plans.map((plan) => {
    if (plan.id !== schemeId) return plan;

    const changes: SchemeFieldChange[] = [];
    TRACKED_SCHEME_LABELS.forEach(({ key, label }) => {
      if (updates[key] === undefined) return;
      const oldVal = String(plan[key]);
      const newVal = String(updates[key]);
      if (oldVal !== newVal) {
        changes.push({ field: label, from: oldVal, to: newVal });
      }
    });

    if (changes.length === 0) {
      return plan;
    }

    const nextVersion = (plan.version || 1) + 1;
    const now = new Date().toISOString().replace('T', ' ').slice(0, 16);
    modificationEntry = {
      id: `mod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      version: nextVersion,
      timestamp: now,
      modified_by: modifiedBy || 'Owner',
      note: note?.trim() || undefined,
      changes,
    };

    return {
      ...plan,
      ...updates,
      version: nextVersion,
      updated_at: now,
      modification_history: [modificationEntry, ...(plan.modification_history || [])],
    };
  });

  return { updatedPlans, modificationEntry };
}

export function enrollCustomerInScheme(
  members: GoldSchemeMemberRecord[],
  scheme: GoldSchemePlan,
  customer: { customer_code?: string; name: string; phone: string; monthly_amt?: number }
): { updatedMembers: GoldSchemeMemberRecord[]; createdMember: GoldSchemeMemberRecord } {
  const amt = Math.max(500, Number(customer.monthly_amt) || scheme.installment_amount);
  const bonusAmt = roundTo((amt * (scheme.bonus_pct || 100)) / 100, 2);
  const today = new Date().toISOString().slice(0, 10);

  const createdMember: GoldSchemeMemberRecord = {
    id: `sch-${Date.now()}`,
    member_no: `${scheme.scheme_code.slice(0, 2).toUpperCase()}-2026-${String(members.length + 101).padStart(3, '0')}`,
    scheme_id: scheme.id,
    scheme_name: scheme.scheme_name,
    enrolled_scheme_version: scheme.version,
    customer_code: customer.customer_code,
    name: customer.name.trim(),
    phone: customer.phone.trim(),
    monthly_amt: amt,
    tenure_months: scheme.duration_months,
    installments_paid: 0,
    accumulated_amt: 0,
    gold_wt_accrued: 0,
    bonus_contribution: bonusAmt,
    locked_charges_summary: `Enroll ₹${scheme.enrollment_fee} • Late ₹${scheme.late_fee_per_day}/day • Early Exit ${scheme.early_closure_charge_pct}% • Making Disc ${scheme.making_charge_discount_pct}%`,
    locked_benefits_summary: scheme.benefit_summary,
    status: 'Active',
    enrolled_at: today,
    transactions: [],
  };

  return {
    updatedMembers: [createdMember, ...members],
    createdMember,
  };
}

export function recordSchemeInstallmentTx(
  members: GoldSchemeMemberRecord[],
  memberId: string,
  payment: {
    amount: number;
    goldRate: number;
    lateFee?: number;
    paymentMode: 'Cash' | 'UPI' | 'Bank' | 'Card';
  }
): GoldSchemeMemberRecord[] {
  const today = new Date().toISOString().slice(0, 10);
  return members.map((m) => {
    if (m.id !== memberId) return m;
    const paidAmt = Math.max(0, Number(payment.amount) || m.monthly_amt);
    const rate = Math.max(1, Number(payment.goldRate) || 10736);
    const wt = roundTo(paidAmt / rate, 3);
    const nextCount = m.installments_paid + 1;
    const tx: GoldSchemeTransaction = {
      id: `gstx-${Date.now()}`,
      receipt_no: `GS-RCP-${Math.floor(1100 + Math.random() * 8800)}`,
      date: today,
      installment_no: nextCount,
      amount_paid: paidAmt,
      gold_rate: rate,
      gold_wt_credited: wt,
      late_fee_charged: Math.max(0, Number(payment.lateFee) || 0),
      payment_mode: payment.paymentMode,
      scheme_version_at_tx: m.enrolled_scheme_version,
    };
    return {
      ...m,
      installments_paid: nextCount,
      accumulated_amt: roundTo(m.accumulated_amt + paidAmt, 2),
      gold_wt_accrued: roundTo(m.gold_wt_accrued + wt, 3),
      status:
        nextCount >= m.tenure_months
          ? 'Matured - Ready for Jewellery Redemption'
          : 'Active',
      transactions: [tx, ...m.transactions],
    };
  });
}
