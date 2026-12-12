import {
  CustomerRecord,
  DayBookEntry,
  GoldSchemeMemberRecord,
  Karagir,
  NewOrderBookingRecord,
  SalesInvoiceRecord,
  SundryDebtorRow,
} from '../types/erp';
import { roundTo } from './calculations';

const FIRST_NAMES = [
  'Aarav', 'Vivaan', 'Aditya', 'Rohan', 'Siddharth',
  'Pranav', 'Nikhil', 'Karan', 'Omkar', 'Tushar',
  'Ananya', 'Priya', 'Sneha', 'Vaishali', 'Meera',
  'Shraddha', 'Neha', 'Aditi', 'Divya', 'Smita',
  'Pallavi', 'Manasi', 'Komal', 'Rutuja', 'Nandini',
];

const LAST_NAMES = [
  'Kulkarni', 'Deshmukh', 'Patil', 'Joshi', 'Gokhale',
  'Chavan', 'Sawant', 'Bhosale', 'More', 'Shinde',
  'Apte', 'Gadre', 'Pawar', 'Naik', 'Bhatt',
  'Parekh', 'Kapoor', 'Kadam', 'Phadke', 'Sabnis',
];

const BRANCH_PROFILES = [
  { id: 'mumbai', city: 'Mumbai', areas: ['Zaveri Bazaar', 'Bandra West', 'Dadar West', 'Vile Parle East', 'Andheri West'] },
  { id: 'pune', city: 'Pune', areas: ['Camp MG Road', 'Koregaon Park', 'Deccan Gymkhana', 'Kothrud', 'Aundh'] },
  { id: 'thane', city: 'Thane', areas: ['Naupada', 'Gokhale Road', 'Ghodbunder Road', 'Hiranandani Meadows', 'Vartak Nagar'] },
] as const;

const ORNAMENT_TEMPLATES = [
  { name: '22K 916 Casted Floral Bangle Pair', category: 'Gold', purity: 91.6, netWt: 18.4, making: 450 },
  { name: '22K Royal Peacock Choker Necklace', category: 'Gold', purity: 91.6, netWt: 32.5, making: 520 },
  { name: '22K Traditional Temple Mangalsutra', category: 'Gold', purity: 91.6, netWt: 24.2, making: 460 },
  { name: '18K Solitaire Diamond Elegance Ring', category: 'Diamond', purity: 75.0, netWt: 5.4, making: 680 },
  { name: '22K Mens Carved Lion Kada', category: 'Gold', purity: 91.6, netWt: 28.6, making: 410 },
  { name: '92.5 Sterling Bridal Antique Payal', category: 'Silver', purity: 92.5, netWt: 85.0, making: 95 },
  { name: '24K Pure Sovereign Gold Coin (5g)', category: 'Gold', purity: 99.5, netWt: 5.0, making: 180 },
  { name: '22K Filigree Peacock Jhumka Earrings', category: 'Gold', purity: 91.6, netWt: 14.8, making: 490 },
];

const PENDING_ORDER_DESIGNS = [
  '22K Handcrafted Antique Nakas Haar Set',
  '22K Kolhapuri Thushi & Matching Tops',
  '18K Cushion Halo Diamond Engagement Ring',
  '22K CNC Carved Patla Pair with Meenakari',
  '22K Two-Line Vati Black Bead Mangalsutra',
];

const PENDING_STATUSES = [
  'In Workshop',
  'Casting Completed',
  'Stone Setting',
  'Polishing',
  'Assigned',
] as const;

const KARAGIR_LIST: Pick<Karagir, 'id' | 'karagir_name' | 'phone'>[] = [
  { id: 'kara-1', karagir_name: 'Soni Govindbhai & Sons Workshop', phone: '9892044556' },
  { id: 'kara-2', karagir_name: 'Ramesh Sutar Goldsmith Works', phone: '9820144321' },
  { id: 'kara-3', karagir_name: 'Vijay Patwardhan Temple Jewellery', phone: '9819277665' },
  { id: 'kara-4', karagir_name: 'Babu Rao Micro-Casting Studio', phone: '9833599112' },
  { id: 'kara-5', karagir_name: 'Ganesh Polish & Rhodium Works', phone: '9869100234' },
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function isoDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function shiftDate(base: Date, deltaDays: number): Date {
  const copy = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  copy.setDate(copy.getDate() + deltaDays);
  return copy;
}

function withYearMmDd(year: number, mmddSource: Date): string {
  // Handle Feb 29 safely for non-leap historical years
  const mm = mmddSource.getMonth() + 1;
  const dd = mm === 2 && mmddSource.getDate() === 29 ? 28 : mmddSource.getDate();
  return `${year}-${pad2(mm)}-${pad2(dd)}`;
}

function makePan(index: number, lastName: string): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const c1 = letters[index % letters.length];
  const c2 = letters[(index * 3 + 5) % letters.length];
  const c3 = letters[(index * 7 + 2) % letters.length];
  const c4 = 'P';
  const c5 = lastName[0].toUpperCase();
  const num = String(1000 + ((index * 137) % 8999));
  const check = letters[(index * 5 + 11) % letters.length];
  return `${c1}${c2}${c3}${c4}${c5}${num}${check}`;
}

function buildCompleteCustomer(
  globalIdx: number,
  code: string,
  dob: string,
  anniversaryDate: string,
  opts: {
    openingBalance?: number;
    pendingWt?: number;
    balanceType?: 'Dr' | 'Cr';
  } = {}
): CustomerRecord {
  const fn = FIRST_NAMES[globalIdx % FIRST_NAMES.length];
  const ln = LAST_NAMES[Math.floor(globalIdx / FIRST_NAMES.length) % LAST_NAMES.length];
  const fullName = `${fn} ${ln}`;
  const br = BRANCH_PROFILES[globalIdx % BRANCH_PROFILES.length];
  const area = br.areas[globalIdx % br.areas.length];
  const phone = `98${String(31000000 + globalIdx * 1397).slice(0, 8)}`;
  const altPhone = `97${String(41000000 + globalIdx * 1753).slice(0, 8)}`;
  const refIdx = (globalIdx + 3) % FIRST_NAMES.length;
  const refName = `${FIRST_NAMES[refIdx]} ${LAST_NAMES[(globalIdx + 1) % LAST_NAMES.length]}`;
  const refPhone = `99${String(20000000 + refIdx * 1423).slice(0, 8)}`;

  return {
    id: `cust-sample-${code.toLowerCase()}`,
    customer_code: code,
    customer_name: fullName,
    phone,
    alternate_phone: altPhone,
    dob,
    anniversary_date: anniversaryDate,
    city: br.city,
    state: 'Maharashtra (27)',
    address: `Flat ${101 + (globalIdx % 40)}, ${area} Residency, ${br.city} - 400${pad2(1 + (globalIdx % 90))}`,
    pan_no: makePan(globalIdx, ln),
    referred_by_code: globalIdx > 0 ? `CUST-${100 + ((globalIdx - 1) % 50) + 1}` : 'CUST-001',
    referred_by_name: refName,
    referred_by_phone: refPhone,
    opening_balance: opts.openingBalance ?? 0,
    balance_type: opts.balanceType ?? 'Dr',
    pending_wt: opts.pendingWt ?? 0,
    branch_id: br.id,
    status: 'Active',
    created_at: '2026-04-01T10:00:00Z',
  };
}

export interface GeneratedSampleDataset {
  customers: CustomerRecord[];
  debtors: SundryDebtorRow[];
  bhishiMembers: GoldSchemeMemberRecord[];
  salesInvoices: SalesInvoiceRecord[];
  urdDaybook: DayBookEntry[];
  orders: NewOrderBookingRecord[];
}

export function buildSampleScenarioDataset(refDate: Date = new Date()): GeneratedSampleDataset {
  const today = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
  const todayIso = isoDate(today);
  const yesterdayIso = isoDate(shiftDate(today, -1));
  const nonUpcomingSafeDateA = shiftDate(today, -140); // Never today or next 30 days
  const nonUpcomingSafeDateB = shiftDate(today, -185);

  const customers: CustomerRecord[] = [];
  const debtors: SundryDebtorRow[] = [];
  const bhishiMembers: GoldSchemeMemberRecord[] = [];
  const salesInvoices: SalesInvoiceRecord[] = [];
  const urdDaybook: DayBookEntry[] = [];
  const orders: NewOrderBookingRecord[] = [];

  // --------------------------------------------------------------------------
  // SCENARIO 1 (50 customers: CUST-101..CUST-150): TODAY'S BIRTHDAYS
  // --------------------------------------------------------------------------
  for (let i = 0; i < 50; i++) {
    const idx = i;
    const code = `CUST-${101 + i}`;
    const dobYear = 1974 + (i % 26);
    const annYear = Math.min(today.getFullYear() - 1, dobYear + 23);
    customers.push(
      buildCompleteCustomer(
        idx,
        code,
        withYearMmDd(dobYear, today),
        withYearMmDd(annYear, nonUpcomingSafeDateA)
      )
    );
  }

  // --------------------------------------------------------------------------
  // SCENARIO 2 (50 customers: CUST-151..CUST-200): TODAY'S ANNIVERSARIES
  // --------------------------------------------------------------------------
  for (let i = 0; i < 50; i++) {
    const idx = 50 + i;
    const code = `CUST-${151 + i}`;
    const dobYear = 1976 + (i % 20);
    const annYear = Math.min(today.getFullYear() - 1, dobYear + 24);
    customers.push(
      buildCompleteCustomer(
        idx,
        code,
        withYearMmDd(dobYear, nonUpcomingSafeDateB),
        withYearMmDd(annYear, today)
      )
    );
  }

  // --------------------------------------------------------------------------
  // SCENARIO 3 (50 customers: CUST-201..CUST-250): UPCOMING BIRTHDAYS & ANNIVERSARIES (2..25 days ahead)
  // --------------------------------------------------------------------------
  for (let i = 0; i < 50; i++) {
    const idx = 100 + i;
    const code = `CUST-${201 + i}`;
    const targetDay = shiftDate(today, 2 + (i % 24));
    const dobYear = 1978 + (i % 19);
    const annYear = Math.min(today.getFullYear() - 1, dobYear + 23);
    const isUpcomingBirthday = i < 25;
    customers.push(
      buildCompleteCustomer(
        idx,
        code,
        withYearMmDd(dobYear, isUpcomingBirthday ? targetDay : nonUpcomingSafeDateB),
        withYearMmDd(annYear, isUpcomingBirthday ? nonUpcomingSafeDateA : targetDay)
      )
    );
  }

  // --------------------------------------------------------------------------
  // SCENARIO 4 (50 customers: CUST-251..CUST-300): PENDING RECEIVABLES / DEBTORS
  // --------------------------------------------------------------------------
  for (let i = 0; i < 50; i++) {
    const idx = 150 + i;
    const code = `CUST-${251 + i}`;
    const dobYear = 1975 + (i % 22);
    const annYear = Math.min(today.getFullYear() - 1, dobYear + 24);
    const totalAmt = 95000 + ((i * 12500) % 275000);
    const paidAmt = 35000 + ((i * 5500) % 110000);
    const balance = Math.max(15000, totalAmt - paidAmt);
    const pendingWt = roundTo(1.5 + (i % 12) * 0.75, 3);
    const dueDateIso = isoDate(shiftDate(today, (i % 21) - 5));

    const cust = buildCompleteCustomer(
      idx,
      code,
      withYearMmDd(dobYear, nonUpcomingSafeDateB),
      withYearMmDd(annYear, nonUpcomingSafeDateA),
      { openingBalance: balance, pendingWt, balanceType: 'Dr' }
    );
    customers.push(cust);

    debtors.push({
      sr_no: 5 + i,
      code: cust.customer_code,
      customer_name: cust.customer_name,
      opening_bal: balance,
      tot_amt_inc_opening: totalAmt,
      received_amt: paidAmt,
      balance,
      pending_wt: pendingWt,
      phone: cust.phone,
      branch_id: cust.branch_id,
      due_date: dueDateIso,
    });
  }

  // --------------------------------------------------------------------------
  // SCENARIO 5 (50 customers: CUST-301..CUST-350): BHISHI DUE PAYMENTS
  // --------------------------------------------------------------------------
  for (let i = 0; i < 50; i++) {
    const idx = 200 + i;
    const code = `CUST-${301 + i}`;
    const dobYear = 1979 + (i % 18);
    const annYear = Math.min(today.getFullYear() - 1, dobYear + 22);
    const cust = buildCompleteCustomer(
      idx,
      code,
      withYearMmDd(dobYear, nonUpcomingSafeDateB),
      withYearMmDd(annYear, nonUpcomingSafeDateA)
    );
    customers.push(cust);

    const isKalash = i % 2 === 1;
    const monthlyAmt = [3000, 5000, 10000, 15000][i % 4];
    const tenure = isKalash ? 18 : 11;
    const paidCount = 2 + (i % 7);
    const accumulatedAmt = paidCount * monthlyAmt;
    const goldWt = roundTo(accumulatedAmt / 10736, 3);
    const lastPaidDate = isoDate(shiftDate(today, -(34 + (i % 14))));
    const enrolledDate = isoDate(shiftDate(today, -(34 * paidCount)));

    bhishiMembers.push({
      id: `sch-sample-${i + 1}`,
      member_no: `${isKalash ? 'SK' : 'SN'}-2026-${201 + i}`,
      scheme_id: isKalash ? 'plan-suvarna-kalash' : 'plan-swarna-nidhi',
      scheme_name: isKalash ? 'Suvarna Kalash 18-Month Plan' : 'Swarna Nidhi Monthly Plan',
      enrolled_scheme_version: 1,
      customer_code: cust.customer_code,
      name: cust.customer_name,
      phone: cust.phone,
      monthly_amt: monthlyAmt,
      tenure_months: tenure,
      installments_paid: paidCount,
      accumulated_amt: accumulatedAmt,
      gold_wt_accrued: goldWt,
      bonus_contribution: Math.round(monthlyAmt * (isKalash ? 1.5 : 1.0)),
      locked_charges_summary: isKalash
        ? 'Enroll ₹250 • Late ₹40/day • Early Exit 2.5% • Making Disc 35%'
        : 'Enroll ₹0 • Late ₹25/day • Early Exit 2% • Making Disc 25%',
      locked_benefits_summary: isKalash
        ? '1.5x monthly showroom bonus + 35% making discount'
        : '100% 1-mo Bonus + Rate Lock Enabled',
      status: 'Active',
      enrolled_at: enrolledDate,
      transactions: [
        {
          id: `gstx-sample-${i + 1}`,
          receipt_no: `GS-RCP-${2101 + i}`,
          date: lastPaidDate,
          installment_no: paidCount,
          amount_paid: monthlyAmt,
          gold_rate: 10736,
          gold_wt_credited: roundTo(monthlyAmt / 10736, 3),
          late_fee_charged: 0,
          payment_mode: i % 2 === 0 ? 'UPI' : 'Cash',
          scheme_version_at_tx: 1,
        },
      ],
    });
  }

  // --------------------------------------------------------------------------
  // SCENARIO 6 (50 customers: CUST-351..CUST-400): TODAY'S SALES INVOICES
  // --------------------------------------------------------------------------
  for (let i = 0; i < 50; i++) {
    const idx = 250 + i;
    const code = `CUST-${351 + i}`;
    const dobYear = 1977 + (i % 20);
    const annYear = Math.min(today.getFullYear() - 1, dobYear + 23);
    const cust = buildCompleteCustomer(
      idx,
      code,
      withYearMmDd(dobYear, nonUpcomingSafeDateB),
      withYearMmDd(annYear, nonUpcomingSafeDateA)
    );
    customers.push(cust);

    const tpl = ORNAMENT_TEMPLATES[i % ORNAMENT_TEMPLATES.length];
    const qty = i % 5 === 0 ? 2 : 1;
    const netWt = roundTo(tpl.netWt + (i % 4) * 0.65, 3);
    const rate = tpl.category === 'Silver' ? 140.8 : tpl.purity >= 99 ? 11982 : tpl.purity <= 80 ? 8980 : 10976;
    const metalVal = roundTo(netWt * rate, 2);
    const makingAmt = roundTo(netWt * tpl.making, 2);
    const hallmark = 45;
    const taxableAmt = roundTo(metalVal + makingAmt + hallmark, 2);
    const gstAmt = roundTo(taxableAmt * 0.03, 2);
    const cgst = roundTo(gstAmt / 2, 2);
    const sgst = roundTo(gstAmt - cgst, 2);
    const totalBill = Math.round(taxableAmt + gstAmt);
    const isCash = i % 3 === 0;
    const isSplit = i % 3 === 1;
    const cashRec = isCash ? totalBill : isSplit ? Math.round(totalBill * 0.4) : 0;
    const bankRec = totalBill - cashRec;

    salesInvoices.push({
      id: `sale-sample-${i + 1}`,
      branch_id: cust.branch_id,
      invoice_no: `INV-TDY-${1101 + i}`,
      invoice_date: todayIso,
      bill_mode: 'Tax Invoice',
      customer_code: cust.customer_code,
      customer_name: cust.customer_name,
      customer_phone: cust.phone,
      customer_state: cust.state,
      salesman_name: ['Sagar Kulkarni', 'Pooja Sharma', 'Amit Verma'][i % 3],
      items: [
        {
          id: `sli-sample-${i + 1}`,
          tag_no: `TAG-SMPL-${301 + i}`,
          item_name: tpl.name,
          category: tpl.category,
          qty,
          gross_wt: roundTo(netWt + 0.45, 3),
          black_beats: 0,
          stone_wt: 0.45,
          net_wt: netWt,
          purity: tpl.purity,
          rate,
          making_per_gm: tpl.making,
          making_amt: makingAmt,
          hallmark_charges: hallmark,
          total_amt: taxableAmt,
        },
      ],
      subtotal: taxableAmt,
      discount: 0,
      taxable_amount: taxableAmt,
      gst_pct: 3,
      cgst_amt: cgst,
      sgst_amt: sgst,
      igst_amt: 0,
      gst_amt: gstAmt,
      is_inter_state: false,
      total_bill: totalBill,
      urd_amount: 0,
      order_advance_adjusted: 0,
      cash_received: cashRec,
      bank_received: bankRec,
      net_due: 0,
      created_at: `${todayIso}T${pad2(10 + (i % 9))}:${pad2((i * 7) % 60)}:00Z`,
    });
  }

  // --------------------------------------------------------------------------
  // SCENARIO 7 (50 customers: CUST-401..CUST-450): URD COLLECTIONS (Today 15, Yesterday 15, Earlier This Month 20)
  // --------------------------------------------------------------------------
  const dayOfMonth = today.getDate();
  for (let i = 0; i < 50; i++) {
    const idx = 300 + i;
    const code = `CUST-${401 + i}`;
    const dobYear = 1975 + (i % 21);
    const annYear = Math.min(today.getFullYear() - 1, dobYear + 23);
    const cust = buildCompleteCustomer(
      idx,
      code,
      withYearMmDd(dobYear, nonUpcomingSafeDateB),
      withYearMmDd(annYear, nonUpcomingSafeDateA)
    );
    customers.push(cust);

    let entryDate = todayIso;
    if (i >= 15 && i < 30) {
      entryDate = yesterdayIso;
    } else if (i >= 30) {
      // Keep cleanly within the same calendar month (or safe previous days if 1st/2nd of month)
      const backDays = dayOfMonth > 3 ? Math.min(dayOfMonth - 1, 2 + ((i - 30) % Math.max(1, dayOfMonth - 2))) : 0;
      entryDate = backDays > 0 ? isoDate(shiftDate(today, -backDays)) : todayIso;
    }

    const urdAmt = 18500 + ((i * 2150) % 32000);
    const scrapWt = roundTo(urdAmt / 9500, 2);

    urdDaybook.push({
      id: `db-urd-sample-${i + 1}`,
      branch_id: cust.branch_id,
      invoice_type: 'URD Old Gold Receipt',
      invoice_no: `URD-EX-${2101 + i}`,
      total_amt: urdAmt,
      urd_amt: urdAmt,
      net_amt: 0,
      cash_received: 0,
      cash_payment: 0,
      bank_received: 0,
      bank_payment: 0,
      date: entryDate,
      details: `${cust.customer_name} (${cust.phone}) • Old 22K Scrap Exchange ${scrapWt}g`,
      total_amt_without_disc: urdAmt,
    });
  }

  // --------------------------------------------------------------------------
  // SCENARIO 8 (50 customers: CUST-451..CUST-500): KARAGIR PENDING ORDERS
  // --------------------------------------------------------------------------
  for (let i = 0; i < 50; i++) {
    const idx = 350 + i;
    const code = `CUST-${451 + i}`;
    const dobYear = 1978 + (i % 19);
    const annYear = Math.min(today.getFullYear() - 1, dobYear + 22);
    const cust = buildCompleteCustomer(
      idx,
      code,
      withYearMmDd(dobYear, nonUpcomingSafeDateB),
      withYearMmDd(annYear, nonUpcomingSafeDateA)
    );
    customers.push(cust);

    const karagir = KARAGIR_LIST[i % KARAGIR_LIST.length];
    const designName = PENDING_ORDER_DESIGNS[i % PENDING_ORDER_DESIGNS.length];
    const qty = (i % 3) + 1;
    const grossWt = roundTo((18.5 + (i % 8) * 3.5) * qty, 3);
    const netWt = roundTo(grossWt - 0.6, 3);
    const itemAmt = Math.round(netWt * 10976 + netWt * 420);
    const advanceAmt = Math.round(itemAmt * 0.25);
    const issueDateIso = isoDate(shiftDate(today, -(4 + (i % 28))));
    const promisedDateIso = isoDate(shiftDate(today, 3 + (i % 14)));
    const orderNo = `ORD-KRG-${5101 + i}`;
    const status = PENDING_STATUSES[i % PENDING_STATUSES.length];

    orders.push({
      id: `ord-sample-${i + 1}`,
      branch_id: cust.branch_id,
      order_no: orderNo,
      header: {
        customer_n: cust.customer_name,
        address: cust.address || cust.city || 'Mumbai',
        ph_no: cust.phone,
        remark: `Custom ${designName} • Assigned to ${karagir.karagir_name}`,
        area: cust.city || 'Mumbai',
        aadhar_no: '',
        pan_card: cust.pan_no || '',
        bill_type: 'Order Booking',
        n5: 'N5-CUS',
        bill_date: issueDateIso,
        delivery_date: promisedDateIso,
        manual_no: orderNo,
        state: cust.state,
        salesman: 'Sagar Kulkarni',
        gst_not_required: false,
        close_order: false,
      },
      items: [
        {
          id: `oit-sample-${i + 1}`,
          trans_type: 'Order',
          item_name: designName,
          description: `${designName} (${qty} pcs)`,
          qty,
          gross_wt: grossWt,
          black_beats: 0,
          stone_wt: 0.6,
          stone_amt: 0,
          net_wt: netWt,
          purity: designName.includes('18K') ? 75.0 : 91.6,
          mkg_per_gm: 420,
          mkg_amt: roundTo(netWt * 420, 2),
          hallm_charges: 45,
          making_pct: 0,
          item_amt: itemAmt,
        },
      ],
      payment: {
        amount: itemAmt,
        bill_discount: 0,
        purchase_amt: itemAmt,
        balance_amount: itemAmt - advanceAmt,
        gst_pct: 3,
        gst_amt: Math.round(itemAmt * 0.03),
        advance_amt: advanceAmt,
        other_amt: 0,
        cash_received: advanceAmt,
      },
      status,
      assigned_karagir: karagir.karagir_name,
      karagir_issue_date: issueDateIso,
      karagir_delivery_date: promisedDateIso,
      karagir_assignment: {
        karagir_id: karagir.id,
        karagir_name: karagir.karagir_name,
        karagir_phone: karagir.phone,
        assigned_date: issueDateIso,
        promised_date: promisedDateIso,
        issued_metal_type: designName.includes('18K') ? '18K Alloy Gold' : '24K Pure Gold Granules (999)',
        issued_gross_wt: roundTo(netWt * 1.02, 3),
        issued_purity: 99.9,
        issued_fine_wt: roundTo(netWt * 0.916, 3),
        karagir_rate_per_gm: 380,
        agreed_making_charges: roundTo(netWt * 380, 2),
        wastage_pct: 1.5,
        voucher_no: `ISS-KRG-${5101 + i}`,
        status: status === 'Polishing' ? 'Polished' : 'In Progress',
      },
      created_at: `${issueDateIso}T11:00:00Z`,
    });
  }

  return {
    customers,
    debtors,
    bhishiMembers,
    salesInvoices,
    urdDaybook,
    orders,
  };
}
