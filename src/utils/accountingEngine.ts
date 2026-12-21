import {
  AccountMaster,
  CreditLedgerEntry,
  CustomerRecord,
  DayBookEntry,
  DebitLedgerEntry,
  GstTransactionEntry,
  NewOrderBookingRecord,
  PurchaseRecord,
  RefineryRecord,
  ReturnRecord,
  SalesInvoiceRecord,
  StockItem,
  StockRefillItem,
  SundryDebtorRow,
  Vendor,
} from '../types/erp';
import { calculateTaxes, isInterStateSupply, roundTo } from './calculations';

export function inferMetalCategory(itemName: string, fallback = 'Gold'): string {
  const upper = (itemName || '').toUpperCase();
  if (upper.includes('SILVER') || upper.includes('PAYAL') || upper.includes('STERLING')) return 'Silver';
  if (upper.includes('DIAMOND') || upper.includes('SOLITAIRE')) return 'Diamond';
  if (upper.includes('IMITATION') || upper.includes('1GM') || upper.includes('MICRO')) return '1gm Imitation';
  if (upper.includes('URD') || upper.includes('OLD GOLD') || upper.includes('MELTING')) return 'URD Gold';
  if (upper.includes('PLATINUM')) return 'Platinum';
  return fallback;
}

export function debtorsToCustomers(debtors: SundryDebtorRow[]): CustomerRecord[] {
  return debtors.map((d, idx) => ({
    id: `cust-${d.code || idx + 1}`,
    customer_code: d.code || `CUST-${String(idx + 1).padStart(3, '0')}`,
    customer_name: d.customer_name,
    phone: d.phone || '',
    city: 'Mumbai',
    state: 'Maharashtra (27)',
    address: '',
    gstin: '',
    opening_balance: d.balance ?? d.opening_bal ?? 0,
    balance_type: 'Dr',
    pending_wt: d.pending_wt || 0,
    branch_id: d.branch_id,
    status: 'Active',
  }));
}

export function upsertCustomerToDebtors(
  debtors: SundryDebtorRow[],
  customer: CustomerRecord
): SundryDebtorRow[] {
  const existingIdx = debtors.findIndex(
    (d) =>
      d.code === customer.customer_code ||
      d.customer_name.toLowerCase() === customer.customer_name.toLowerCase()
  );
  if (existingIdx >= 0) {
    const next = [...debtors];
    next[existingIdx] = {
      ...next[existingIdx],
      customer_name: customer.customer_name,
      phone: customer.phone || next[existingIdx].phone,
      balance: customer.opening_balance,
      pending_wt: customer.pending_wt ?? next[existingIdx].pending_wt,
      branch_id: customer.branch_id ?? next[existingIdx].branch_id,
    };
    return next;
  }
  const newRow: SundryDebtorRow = {
    sr_no: debtors.length + 1,
    code: customer.customer_code,
    customer_name: customer.customer_name,
    opening_bal: customer.opening_balance,
    tot_amt_inc_opening: customer.opening_balance,
    received_amt: 0,
    balance: customer.opening_balance,
    pending_wt: customer.pending_wt || 0,
    phone: customer.phone,
    branch_id: customer.branch_id,
  };
  return [newRow, ...debtors];
}

export function upsertAccountBalance(
  accounts: AccountMaster[],
  opts: {
    code: string;
    name: string;
    type: string;
    group: string;
    delta: number; // positive adds toward natural balance side or adjusts signed balance
    defaultSide: 'Dr' | 'Cr';
    phone?: string;
    area?: string;
  }
): AccountMaster[] {
  const idx = accounts.findIndex(
    (a) => a.account_code === opts.code || a.account_name.toLowerCase() === opts.name.toLowerCase()
  );
  if (idx >= 0) {
    const cur = accounts[idx];
    const signed = cur.balance_type === 'Dr' ? cur.opening_balance : -cur.opening_balance;
    const signedDelta = opts.defaultSide === 'Dr' ? opts.delta : -opts.delta;
    const nextSigned = roundTo(signed + signedDelta, 2);
    const updated: AccountMaster = {
      ...cur,
      opening_balance: Math.abs(nextSigned),
      balance_type: nextSigned >= 0 ? 'Dr' : 'Cr',
    };
    const next = [...accounts];
    next[idx] = updated;
    return next;
  }
  const newAcc: AccountMaster = {
    account_code: opts.code,
    account_name: opts.name,
    account_type: opts.type,
    account_group: opts.group,
    opening_balance: roundTo(Math.abs(opts.delta), 2),
    balance_type: opts.delta >= 0 ? opts.defaultSide : opts.defaultSide === 'Dr' ? 'Cr' : 'Dr',
    card_charges: { card_charges: false, for_customer_pct: 0, for_us_pct: 0 },
    phone: opts.phone,
    area: opts.area,
  };
  return [...accounts, newAcc];
}

export function buildPurchaseAccountingEffects(
  record: PurchaseRecord,
  gold22kRate: number
): {
  newStockEntries: StockItem[];
  dayBookEntry: DayBookEntry;
  cashDelta: number;
  bankDelta: number;
  debitEntries: DebitLedgerEntry[];
  creditEntries: CreditLedgerEntry[];
  gstEntry: GstTransactionEntry | null;
  accountPostings: { code: string; name: string; type: string; group: string; delta: number; side: 'Dr' | 'Cr' }[];
} {
  const interState = isInterStateSupply(record.header.state);
  const taxableAmt = roundTo(
    record.payment.purchase_amt || record.items.reduce((s, i) => s + (i.total_amt || i.amount || 0), 0),
    2
  );
  const combinedPct = roundTo(
    (record.payment.gst_pct || 0) + (record.payment.hgst_pct || 0) + (record.payment.mgst_pct || 0),
    2
  );
  const taxCalc = calculateTaxes(
    taxableAmt,
    record.header.gst_not_required,
    combinedPct > 0 ? (combinedPct <= 3.0 ? Math.max(combinedPct, 3.0) : combinedPct) : 3.0,
    record.payment.tds_pct || 0,
    record.payment.tcs_tax_pct || 0,
    interState
  );

  let gstAmt = 0;
  let cgstAmt = 0;
  let sgstAmt = 0;
  let igstAmt = 0;
  if (!record.header.gst_not_required) {
    const pGst = Number(record.payment.gst_amt) || 0;
    const pSgst = Number(record.payment.hgst_amt) || 0;
    const pIgst = Number(record.payment.mgst_amt) || 0;
    const pSubTax = Number(record.payment.sub_tax) || 0;
    if (!interState && pSgst > 0) {
      cgstAmt = pGst;
      sgstAmt = pSgst;
      gstAmt = roundTo(cgstAmt + sgstAmt, 2);
    } else if (interState && pIgst > 0) {
      igstAmt = pIgst;
      gstAmt = igstAmt;
    } else {
      gstAmt = pSubTax > 0 ? pSubTax : pGst > 0 ? pGst : taxCalc.gstAmt;
      cgstAmt = interState ? 0 : roundTo(gstAmt / 2, 2);
      sgstAmt = interState ? 0 : roundTo(gstAmt - cgstAmt, 2);
      igstAmt = interState ? gstAmt : 0;
    }
  }

  const tdsAmt = roundTo(record.payment.tds_amt || 0, 2);
  const discAmt = roundTo(record.payment.discount || 0, 2);
  const billAmt = roundTo(record.payment.bill_amount || taxableAmt + gstAmt - tdsAmt - discAmt, 2);
  const cashPaid = roundTo(record.payment.by_cash || 0, 2);
  const bankPaid = roundTo(record.payment.by_cheque || 0, 2);
  const metalProvided = record.payment.metal_provided;
  const metalProvidedAmt = roundTo(metalProvided?.amount || 0, 2);
  const dt = record.header.invoice_date || new Date().toISOString().slice(0, 10);
  const invNo = record.header.invoice_no;

  const newStockEntries: StockItem[] = record.items.map((it, idx) => {
    const category = inferMetalCategory(it.item_name);
    const fineWeight = roundTo((it.net_wt * (it.purity || 91.6)) / 100, 3);
    const rate = it.rate || gold22kRate;
    const val = roundTo(it.total_amt || it.net_wt * rate, 2);
    return {
      id: `stk-pur-${record.id}-${idx}`,
      item_name: it.item_name,
      category,
      qty: it.qty || 1,
      gross_wt: it.gross_wt,
      net_wt: it.net_wt,
      purity: it.purity || 91.6,
      fine_wt: fineWeight,
      rate_per_gm: rate,
      total_value: val,
      is_urd: category.startsWith('URD'),
      is_loose: true,
      tag_no: '',
      huid: it.huid || `H${Math.floor(10000 + Math.random() * 89999)}`,
      source_invoice_no: invNo,
      supplier_name: record.header.supplier_name,
      inward_date: dt,
      branch_id: record.branch_id,
    };
  });

  const dayBookEntry: DayBookEntry = {
    id: `db-pur-${record.id}`,
    branch_id: record.branch_id,
    invoice_type: 'Purchase Bill',
    invoice_no: invNo,
    total_amt: billAmt,
    urd_amt: metalProvidedAmt,
    net_amt: billAmt,
    cash_received: 0,
    cash_payment: cashPaid,
    bank_received: 0,
    bank_payment: bankPaid,
    date: dt,
    details: `Supplier: ${record.header.supplier_name} (${record.items.length} lots, GST ${gstAmt > 0 ? '3%' : 'Exempt'}${
      metalProvidedAmt > 0 ? `, Metal Given ${metalProvided?.net_wt || 0}g` : ''
    })`,
    total_amt_without_disc: taxableAmt,
  };

  const debitEntries: DebitLedgerEntry[] = [
    { date: dt, particulars: `To Purchase A/c (${record.header.supplier_name})`, r_no: invNo, rs: taxableAmt },
  ];
  if (cgstAmt > 0) {
    debitEntries.push({ date: dt, particulars: `To Input CGST 1.5% (${invNo})`, r_no: invNo, rs: cgstAmt });
  }
  if (sgstAmt > 0) {
    debitEntries.push({ date: dt, particulars: `To Input SGST 1.5% (${invNo})`, r_no: invNo, rs: sgstAmt });
  }
  if (igstAmt > 0) {
    debitEntries.push({ date: dt, particulars: `To Input IGST 3.0% (${invNo})`, r_no: invNo, rs: igstAmt });
  }

  const creditEntries: CreditLedgerEntry[] = [
    { date: dt, particulars: `By ${record.header.supplier_name} (Purchase Cr)`, v_no: invNo, rs: billAmt },
  ];
  if (cashPaid > 0) {
    creditEntries.push({ date: dt, particulars: `By Cash Paid (${record.header.supplier_name})`, v_no: invNo, rs: cashPaid });
  }
  if (bankPaid > 0) {
    creditEntries.push({ date: dt, particulars: `By Bank/RTGS Paid (${record.header.supplier_name})`, v_no: invNo, rs: bankPaid });
  }
  if (metalProvidedAmt > 0) {
    creditEntries.push({
      date: dt,
      particulars: `By Metal Given (${metalProvided?.item_name || 'Bullion'} ${metalProvided?.net_wt || 0}g to ${record.header.supplier_name})`,
      v_no: invNo,
      rs: metalProvidedAmt,
    });
  }

  const gstEntry: GstTransactionEntry | null =
    !record.header.gst_not_required && gstAmt > 0
      ? {
          id: `gst-pur-${record.id}`,
          date: dt,
          voucher_no: invNo,
          voucher_type: 'Purchase',
          direction: 'Input',
          party_name: record.header.supplier_name,
          state: record.header.state,
          is_inter_state: interState,
          taxable_value: taxableAmt,
          cgst_amt: cgstAmt,
          sgst_amt: sgstAmt,
          igst_amt: igstAmt,
          total_gst: gstAmt,
          grand_total: billAmt,
        }
      : null;

  const totalSettled = roundTo(cashPaid + bankPaid + metalProvidedAmt, 2);
  const settledDiff = roundTo(billAmt - totalSettled, 2);
  const supSide: 'Dr' | 'Cr' = settledDiff >= 0 ? 'Cr' : 'Dr';
  const supDelta = roundTo(Math.abs(settledDiff), 2);
  const accountPostings: { code: string; name: string; type: string; group: string; delta: number; side: 'Dr' | 'Cr' }[] = [
    { code: 'AC-PUR-01', name: 'Purchase Account (Bullion & Jewellery)', type: 'Expense', group: 'Direct Expense', delta: taxableAmt, side: 'Dr' },
    { code: `AC-SUP-${record.header.supplier_name.slice(0, 6).toUpperCase().replace(/[^A-Z0-9]/g, '')}`, name: record.header.supplier_name, type: 'Liabilities', group: 'SUNDRY CREDITORS', delta: supDelta, side: supSide },
  ];
  if (cgstAmt > 0) accountPostings.push({ code: 'AC-TAX-CGST-IN', name: 'CGST 1.5% Input Credit', type: 'Assets', group: 'DUTIES & TAXES', delta: cgstAmt, side: 'Dr' });
  if (sgstAmt > 0) accountPostings.push({ code: 'AC-TAX-SGST-IN', name: 'SGST 1.5% Input Credit', type: 'Assets', group: 'DUTIES & TAXES', delta: sgstAmt, side: 'Dr' });
  if (igstAmt > 0) accountPostings.push({ code: 'AC-TAX-IGST-IN', name: 'IGST 3.0% Input Credit', type: 'Assets', group: 'DUTIES & TAXES', delta: igstAmt, side: 'Dr' });
  if (tdsAmt > 0) accountPostings.push({ code: 'AC-TDS-194Q', name: 'TDS Payable (Sec 194Q)', type: 'Liabilities', group: 'DUTIES & TAXES', delta: tdsAmt, side: 'Cr' });
  if (discAmt > 0) accountPostings.push({ code: 'AC-DISC-PUR', name: 'Purchase Discount Received', type: 'Income', group: 'Indirect Income', delta: discAmt, side: 'Cr' });
  if (cashPaid > 0) accountPostings.push({ code: 'AC-CASH-01', name: 'Cash Account (Main Drawer)', type: 'Assets', group: 'Cash Account', delta: cashPaid, side: 'Cr' });
  if (bankPaid > 0) accountPostings.push({ code: 'AC-BANK-01', name: 'HDFC Current Account (A/c 502000123456)', type: 'Assets', group: 'Bank Account', delta: bankPaid, side: 'Cr' });
  if (metalProvidedAmt > 0) accountPostings.push({ code: 'AC-METAL-BARTER', name: 'Metal Provided to Vendor (Bullion/URD Outward)', type: 'Assets', group: 'Stock-in-Hand', delta: metalProvidedAmt, side: 'Cr' });

  const drSum = roundTo(accountPostings.filter((p) => p.side === 'Dr').reduce((s, p) => s + p.delta, 0), 2);
  const crSum = roundTo(accountPostings.filter((p) => p.side === 'Cr').reduce((s, p) => s + p.delta, 0), 2);
  const roundDiff = roundTo(drSum - crSum, 2);
  if (Math.abs(roundDiff) >= 0.01 && Math.abs(roundDiff) <= 2) {
    accountPostings.push({
      code: 'AC-ROUNDOFF',
      name: 'Round Off Adjustments',
      type: roundDiff > 0 ? 'Income' : 'Expense',
      group: 'Indirect Expenses',
      delta: Math.abs(roundDiff),
      side: roundDiff > 0 ? 'Cr' : 'Dr',
    });
  }

  return {
    newStockEntries,
    dayBookEntry,
    cashDelta: -cashPaid,
    bankDelta: -bankPaid,
    debitEntries,
    creditEntries,
    gstEntry,
    accountPostings,
  };
}

export function buildSaleAccountingEffects(
  sale: SalesInvoiceRecord,
  existingStock: StockItem[],
  existingRefills: StockRefillItem[]
): {
  updatedStock: StockItem[];
  updatedRefills: StockRefillItem[];
  dayBookEntry: DayBookEntry;
  cashDelta: number;
  bankDelta: number;
  debitEntries: DebitLedgerEntry[];
  creditEntries: CreditLedgerEntry[];
  gstEntry: GstTransactionEntry | null;
  accountPostings: { code: string; name: string; type: string; group: string; delta: number; side: 'Dr' | 'Cr' }[];
} {
  let nextStock = [...existingStock];
  let nextRefills = [...existingRefills];

  sale.items.forEach((line) => {
    const qtySold = Math.max(1, line.qty || 1);
    const matchIdx = nextStock.findIndex(
      (s) =>
        (line.stock_id && s.id === line.stock_id) ||
        (line.tag_no && s.tag_no && s.tag_no.toLowerCase() === line.tag_no.toLowerCase()) ||
        s.item_name.toLowerCase() === line.item_name.toLowerCase()
    );
    if (matchIdx >= 0) {
      const stk = nextStock[matchIdx];
      const nextQty = Math.max(0, (stk.qty || 0) - qtySold);
      const nextGross = Math.max(0, roundTo((stk.gross_wt || 0) - (line.gross_wt || 0), 3));
      const nextNet = Math.max(0, roundTo((stk.net_wt || 0) - (line.net_wt || 0), 3));
      const nextFine = roundTo((nextNet * (stk.purity || 91.6)) / 100, 3);
      nextStock[matchIdx] = {
        ...stk,
        qty: nextQty,
        gross_wt: nextGross,
        net_wt: nextNet,
        fine_wt: nextFine,
        total_value: Math.max(0, roundTo(nextNet * (stk.rate_per_gm || line.rate), 2)),
      };
    }

    // Update Stock Refill targets if matching
    nextRefills = nextRefills.map((rf) => {
      const nameMatch =
        rf.item_name.toLowerCase().includes(line.item_name.toLowerCase()) ||
        line.item_name.toLowerCase().includes(rf.item_name.toLowerCase());
      if (!nameMatch) return rf;
      const newCur = Math.max(0, rf.current_stock - qtySold);
      const newSold = rf.sold_stock + qtySold;
      const newStatus =
        newCur >= rf.desired_stock
          ? 'adequate'
          : newCur <= Math.ceil(rf.desired_stock * 0.25)
          ? 'critical'
          : 'low';
      return {
        ...rf,
        current_stock: newCur,
        sold_stock: newSold,
        status: newStatus,
      };
    });
  });

  // Clean zeroed tagged stock rows only if they hit both 0 qty and 0 weight
  nextStock = nextStock.filter((s) => (s.qty || 0) > 0 || (s.net_wt || 0) > 0);

  // If Old Gold URD exchanged, add URD Scrap Gold into Vault Stock
  if (sale.urd_amount > 0) {
    const approxWt = roundTo(sale.urd_amount / Math.max(sale.items[0]?.rate || 7000, 1), 3);
    nextStock = [
      {
        id: `stk-urd-${sale.id}`,
        item_name: `URD Old Gold Exchange (${sale.invoice_no})`,
        category: 'URD Gold',
        qty: 1,
        gross_wt: approxWt,
        net_wt: approxWt,
        purity: 88.0,
        fine_wt: roundTo(approxWt * 0.88, 3),
        is_urd: true,
        is_loose: true,
        tag_no: `URD-${sale.invoice_no.slice(-4)}`,
        rate_per_gm: sale.items[0]?.rate || 7000,
        total_value: sale.urd_amount,
        branch_id: sale.branch_id,
      },
      ...nextStock,
    ];
  }

  const dt = sale.invoice_date || new Date().toISOString().slice(0, 10);
  const cashRec = roundTo(sale.cash_received || 0, 2);
  const bankRec = roundTo(sale.bank_received || 0, 2);

  const dayBookEntry: DayBookEntry = {
    id: `db-sale-${sale.id}`,
    branch_id: sale.branch_id,
    invoice_type: sale.bill_mode === 'Tax Invoice' ? 'Sales Invoice' : 'Estimate',
    invoice_no: sale.invoice_no,
    total_amt: roundTo(sale.subtotal + sale.gst_amt, 2),
    urd_amt: roundTo(sale.urd_amount || 0, 2),
    net_amt: roundTo(sale.total_bill, 2),
    cash_received: cashRec,
    cash_payment: 0,
    bank_received: bankRec,
    bank_payment: 0,
    date: dt,
    details: `${sale.customer_name} (${sale.items.length} pcs${sale.linked_order_no ? `, Order ${sale.linked_order_no}` : ''})`,
    total_amt_without_disc: roundTo(sale.subtotal + sale.gst_amt, 2),
  };

  const debitEntries: DebitLedgerEntry[] = [];
  if (cashRec > 0) debitEntries.push({ date: dt, particulars: `To Cash Received (${sale.customer_name})`, r_no: sale.invoice_no, rs: cashRec });
  if (bankRec > 0) debitEntries.push({ date: dt, particulars: `To Bank/UPI Received (${sale.customer_name})`, r_no: sale.invoice_no, rs: bankRec });
  if (sale.urd_amount > 0) debitEntries.push({ date: dt, particulars: `To URD Old Gold Purchase (${sale.customer_name})`, r_no: sale.invoice_no, rs: sale.urd_amount });
  if (sale.order_advance_adjusted > 0) debitEntries.push({ date: dt, particulars: `To Order Advance Adjusted (${sale.linked_order_no || sale.invoice_no})`, r_no: sale.invoice_no, rs: sale.order_advance_adjusted });
  if (sale.net_due > 0) debitEntries.push({ date: dt, particulars: `To ${sale.customer_name} (Sundry Debtor Dr)`, r_no: sale.invoice_no, rs: sale.net_due });

  const creditEntries: CreditLedgerEntry[] = [
    { date: dt, particulars: `By Sales Account (${sale.items.map((i) => i.item_name).slice(0, 2).join(', ')})`, v_no: sale.invoice_no, rs: roundTo(sale.taxable_amount, 2) },
  ];
  if (sale.cgst_amt > 0) creditEntries.push({ date: dt, particulars: `By Output CGST 1.5% (${sale.invoice_no})`, v_no: sale.invoice_no, rs: sale.cgst_amt });
  if (sale.sgst_amt > 0) creditEntries.push({ date: dt, particulars: `By Output SGST 1.5% (${sale.invoice_no})`, v_no: sale.invoice_no, rs: sale.sgst_amt });
  if (sale.igst_amt > 0) creditEntries.push({ date: dt, particulars: `By Output IGST 3.0% (${sale.invoice_no})`, v_no: sale.invoice_no, rs: sale.igst_amt });

  const gstEntry: GstTransactionEntry | null =
    sale.bill_mode === 'Tax Invoice' && sale.gst_amt > 0
      ? {
          id: `gst-sale-${sale.id}`,
          date: dt,
          voucher_no: sale.invoice_no,
          voucher_type: 'Sales',
          direction: 'Output',
          party_name: sale.customer_name,
          party_gstin: sale.customer_gstin,
          state: sale.customer_state,
          is_inter_state: sale.is_inter_state,
          taxable_value: sale.taxable_amount,
          cgst_amt: sale.cgst_amt,
          sgst_amt: sale.sgst_amt,
          igst_amt: sale.igst_amt,
          total_gst: sale.gst_amt,
          grand_total: sale.total_bill,
        }
      : null;

  const accountPostings: { code: string; name: string; type: string; group: string; delta: number; side: 'Dr' | 'Cr' }[] = [
    { code: 'AC-SLS-01', name: 'Sales Account (Ornaments & Bullion)', type: 'Income', group: 'Direct Income', delta: sale.taxable_amount, side: 'Cr' },
  ];
  if (sale.cgst_amt > 0) accountPostings.push({ code: 'AC-TAX-CGST', name: 'CGST 1.5% Output Liability', type: 'Liabilities', group: 'CGST1P5', delta: sale.cgst_amt, side: 'Cr' });
  if (sale.sgst_amt > 0) accountPostings.push({ code: 'AC-TAX-SGST', name: 'SGST 1.5% Output Liability', type: 'Liabilities', group: 'DUTIES & TAXES', delta: sale.sgst_amt, side: 'Cr' });
  if (sale.igst_amt > 0) accountPostings.push({ code: 'AC-TAX-IGST', name: 'IGST 3.0% Output Liability', type: 'Liabilities', group: 'DUTIES & TAXES', delta: sale.igst_amt, side: 'Cr' });
  if (cashRec > 0) accountPostings.push({ code: 'AC-CASH-01', name: 'Cash Account (Main Drawer)', type: 'Assets', group: 'Cash Account', delta: cashRec, side: 'Dr' });
  if (bankRec > 0) accountPostings.push({ code: 'AC-BANK-01', name: 'HDFC Current Account (A/c 502000123456)', type: 'Assets', group: 'Bank Account', delta: bankRec, side: 'Dr' });
  if (sale.urd_amount > 0) accountPostings.push({ code: 'AC-URD-01', name: 'URD Old Gold Purchased', type: 'Assets', group: 'Stock-in-Hand', delta: roundTo(sale.urd_amount, 2), side: 'Dr' });
  if (sale.order_advance_adjusted > 0) accountPostings.push({ code: 'AC-ADV-01', name: 'Customer Order Advances', type: 'Liabilities', group: 'Current Liabilities', delta: roundTo(sale.order_advance_adjusted, 2), side: 'Dr' });
  const excessCredit = roundTo(
    Math.max(0, cashRec + bankRec + (sale.urd_amount || 0) + (sale.order_advance_adjusted || 0) - sale.total_bill),
    2
  );
  if (sale.net_due > 0) {
    accountPostings.push({
      code: sale.customer_code || `AC-DEBT-${sale.customer_name.slice(0, 6).toUpperCase().replace(/[^A-Z0-9]/g, '')}`,
      name: sale.customer_name,
      type: 'Assets',
      group: 'SUNDRY DEBTORS',
      delta: sale.net_due,
      side: 'Dr',
    });
  }
  if (excessCredit > 0.01) {
    creditEntries.push({
      date: dt,
      particulars: `By Excess Credit / URD Refundable (${sale.customer_name})`,
      v_no: sale.invoice_no,
      rs: excessCredit,
    });
    accountPostings.push({
      code: sale.customer_code || `AC-DEBT-${sale.customer_name.slice(0, 6).toUpperCase().replace(/[^A-Z0-9]/g, '')}`,
      name: sale.customer_name,
      type: 'Liabilities',
      group: 'SUNDRY DEBTORS',
      delta: excessCredit,
      side: 'Cr',
    });
  }

  return {
    updatedStock: nextStock,
    updatedRefills: nextRefills,
    dayBookEntry,
    cashDelta: cashRec,
    bankDelta: bankRec,
    debitEntries,
    creditEntries,
    gstEntry,
    accountPostings,
  };
}

export function buildOrderAdvanceEffects(order: NewOrderBookingRecord): {
  dayBookEntry: DayBookEntry | null;
  cashDelta: number;
  bankDelta: number;
  debitEntries: DebitLedgerEntry[];
  creditEntries: CreditLedgerEntry[];
  accountPostings: { code: string; name: string; type: string; group: string; delta: number; side: 'Dr' | 'Cr' }[];
} {
  const cashRec = roundTo(order.payment.cash_received || 0, 2);
  const bankRec = roundTo(order.payment.bank_amt ?? Math.max(0, (order.payment.advance_amt || 0) - cashRec), 2);
  const urdAmt = roundTo(order.payment.purchase_amt || 0, 2);
  const totalAdv = roundTo(cashRec + bankRec + urdAmt, 2);
  if (totalAdv <= 0) {
    return { dayBookEntry: null, cashDelta: 0, bankDelta: 0, debitEntries: [], creditEntries: [], accountPostings: [] };
  }
  const dt = order.header.bill_date || new Date().toISOString().slice(0, 10);
  const dayBookEntry: DayBookEntry = {
    id: `db-ord-${order.id}`,
    branch_id: order.branch_id,
    invoice_type: 'New Order Advance',
    invoice_no: order.order_no,
    total_amt: order.payment.amount || 0,
    urd_amt: urdAmt,
    net_amt: totalAdv,
    cash_received: cashRec,
    cash_payment: 0,
    bank_received: bankRec,
    bank_payment: 0,
    date: dt,
    details: `${order.header.customer_n} Order Booking Advance (${order.items[0]?.item_name || 'Custom'})`,
    total_amt_without_disc: order.payment.amount || 0,
  };
  const debitEntries: DebitLedgerEntry[] = [];
  if (cashRec > 0) debitEntries.push({ date: dt, particulars: `To Order Cash Advance (${order.header.customer_n})`, r_no: order.order_no, rs: cashRec });
  if (bankRec > 0) debitEntries.push({ date: dt, particulars: `To Order Bank/UPI Advance (${order.header.customer_n})`, r_no: order.order_no, rs: bankRec });
  if (urdAmt > 0) debitEntries.push({ date: dt, particulars: `To Order URD Old Gold Advance (${order.header.customer_n})`, r_no: order.order_no, rs: urdAmt });
  const creditEntries: CreditLedgerEntry[] = [
    { date: dt, particulars: `By Advance from ${order.header.customer_n} (${order.order_no})`, v_no: order.order_no, rs: totalAdv },
  ];
  const accountPostings: { code: string; name: string; type: string; group: string; delta: number; side: 'Dr' | 'Cr' }[] = [
    { code: 'AC-ADV-01', name: 'Customer Order Advances', type: 'Liabilities', group: 'Current Liabilities', delta: totalAdv, side: 'Cr' },
  ];
  if (cashRec > 0) accountPostings.push({ code: 'AC-CASH-01', name: 'Cash Account (Main Drawer)', type: 'Assets', group: 'Cash Account', delta: cashRec, side: 'Dr' });
  if (bankRec > 0) accountPostings.push({ code: 'AC-BANK-01', name: 'HDFC Current Account (A/c 502000123456)', type: 'Assets', group: 'Bank Account', delta: bankRec, side: 'Dr' });
  if (urdAmt > 0) accountPostings.push({ code: 'AC-URD-01', name: 'URD Old Gold Purchased', type: 'Assets', group: 'Stock-in-Hand', delta: urdAmt, side: 'Dr' });
  return { dayBookEntry, cashDelta: cashRec, bankDelta: bankRec, debitEntries, creditEntries, accountPostings };
}

export function buildRefineryAccountingEffects(
  record: RefineryRecord,
  gold24kRate: number,
  existingStock?: StockItem[]
): {
  recoveredBullionStock: StockItem;
  updatedStock: StockItem[];
  dayBookEntry: DayBookEntry;
  cashDelta: number;
  bankDelta: number;
  gstEntry: GstTransactionEntry | null;
  debitEntries: DebitLedgerEntry[];
  creditEntries: CreditLedgerEntry[];
  accountPostings: { code: string; name: string; type: string; group: string; delta: number; side: 'Dr' | 'Cr' }[];
} {
  const dt = record.header.invoice_date || new Date().toISOString().slice(0, 10);
  const invNo = record.header.invoice_no;
  const fineRecovered = roundTo(
    record.weight_summary.fin_wgt ||
      record.items.reduce((s, it) => s + Math.max(0, (it.fin_wt || 0) - (it.refinery_loss || 0)), 0),
    3
  );
  const interState = isInterStateSupply(record.header.state);
  const taxable = roundTo(record.calculation.purchase_amt || record.items.reduce((s, i) => s + (i.total_amt || 0), 0), 2);
  const taxCalc = calculateTaxes(taxable, record.header.gst_not_required, 3.0, 0, 0, interState);
  const grandTotal = roundTo(taxable + taxCalc.gstAmt, 2);
  const cashPaid = roundTo(record.calculation.by_cash || 0, 2);
  const bankPaid = roundTo(record.calculation.by_cheque || 0, 2);

  const recoveredBullionStock: StockItem = {
    id: `stk-ref-${record.id}`,
    item_name: `Refined 24K Pure Gold 999 Bar (${invNo})`,
    category: 'Gold',
    qty: 1,
    gross_wt: fineRecovered,
    net_wt: fineRecovered,
    purity: 99.9,
    fine_wt: fineRecovered,
    rate_per_gm: gold24kRate,
    total_value: roundTo(fineRecovered * gold24kRate, 2),
    is_urd: false,
    is_loose: true,
    tag_no: `REF-${invNo.slice(-4)}`,
    branch_id: record.branch_id,
  };

  // Remove or deduct melted source URD stock lots so closing inventory does not double-count scrap + 999 bar
  const consumedIds = new Set(
    record.items
      .map((it) => it.source_stock_id || (it.id.startsWith('ri-urd-') ? it.id.replace(/^ri-urd-/, '') : ''))
      .filter(Boolean)
  );
  const remainingBaseStock = (existingStock || []).filter((s) => !consumedIds.has(s.id));
  const updatedStock = [recoveredBullionStock, ...remainingBaseStock];

  const dayBookEntry: DayBookEntry = {
    id: `db-ref-${record.id}`,
    branch_id: record.branch_id,
    invoice_type: 'Refinery Inward',
    invoice_no: invNo,
    total_amt: grandTotal,
    urd_amt: taxable,
    net_amt: grandTotal,
    cash_received: 0,
    cash_payment: cashPaid,
    bank_received: 0,
    bank_payment: bankPaid,
    date: dt,
    details: `${record.header.refinery_name} • Pure Yield ${fineRecovered.toFixed(3)}g`,
    total_amt_without_disc: taxable,
  };

  const gstEntry: GstTransactionEntry | null =
    !record.header.gst_not_required && taxCalc.gstAmt > 0
      ? {
          id: `gst-ref-${record.id}`,
          date: dt,
          voucher_no: invNo,
          voucher_type: 'Refinery',
          direction: 'Input',
          party_name: record.header.refinery_name,
          state: record.header.state,
          is_inter_state: interState,
          taxable_value: taxable,
          cgst_amt: taxCalc.cgstAmt,
          sgst_amt: taxCalc.sgstAmt,
          igst_amt: taxCalc.igstAmt,
          total_gst: taxCalc.gstAmt,
          grand_total: grandTotal,
        }
      : null;

  const debitEntries: DebitLedgerEntry[] = [
    { date: dt, particulars: `To Refined Bullion A/c (${fineRecovered.toFixed(3)}g @ 999)`, r_no: invNo, rs: taxable },
  ];
  const creditEntries: CreditLedgerEntry[] = [
    { date: dt, particulars: `By ${record.header.refinery_name} (Refinery Cr)`, v_no: invNo, rs: grandTotal },
  ];

  const accountPostings: { code: string; name: string; type: string; group: string; delta: number; side: 'Dr' | 'Cr' }[] = [
    { code: 'AC-PUR-REF', name: 'Refinery Bullion Recovery A/c', type: 'Expenses', group: 'Purchase Account', delta: taxable, side: 'Dr' },
  ];
  if (taxCalc.gstAmt > 0) {
    accountPostings.push({ code: 'AC-ITC-GST', name: 'Input GST ITC Receivable', type: 'Assets', group: 'Tax Account', delta: taxCalc.gstAmt, side: 'Dr' });
  }
  if (cashPaid > 0) {
    accountPostings.push({ code: 'AC-CASH-01', name: 'Cash Account (Main Drawer)', type: 'Assets', group: 'Cash Account', delta: -cashPaid, side: 'Dr' });
  }
  if (bankPaid > 0) {
    accountPostings.push({ code: 'AC-BANK-01', name: 'HDFC Current Account (A/c 502000123456)', type: 'Assets', group: 'Bank Account', delta: -bankPaid, side: 'Dr' });
  }
  const refUnpaid = roundTo(grandTotal - (cashPaid + bankPaid), 2);
  if (refUnpaid > 0.01) {
    accountPostings.push({
      code: 'AC-REF-ASSAY',
      name: record.header.refinery_name,
      type: 'Liabilities',
      group: 'SUNDRY CREDITORS',
      delta: refUnpaid,
      side: 'Cr',
    });
  }

  return {
    recoveredBullionStock,
    updatedStock,
    dayBookEntry,
    cashDelta: -cashPaid,
    bankDelta: -bankPaid,
    gstEntry,
    debitEntries,
    creditEntries,
    accountPostings,
  };
}

export function summarizeGstLedger(entries: GstTransactionEntry[]) {
  const inputEntries = entries.filter((e) => e.direction === 'Input');
  const outputEntries = entries.filter((e) => e.direction === 'Output');

  const inputCgst = roundTo(inputEntries.reduce((s, e) => s + e.cgst_amt, 0), 2);
  const inputSgst = roundTo(inputEntries.reduce((s, e) => s + e.sgst_amt, 0), 2);
  const inputIgst = roundTo(inputEntries.reduce((s, e) => s + e.igst_amt, 0), 2);
  const totalInputItc = roundTo(inputCgst + inputSgst + inputIgst, 2);

  const outputCgst = roundTo(outputEntries.reduce((s, e) => s + e.cgst_amt, 0), 2);
  const outputSgst = roundTo(outputEntries.reduce((s, e) => s + e.sgst_amt, 0), 2);
  const outputIgst = roundTo(outputEntries.reduce((s, e) => s + e.igst_amt, 0), 2);
  const totalOutputTax = roundTo(outputCgst + outputSgst + outputIgst, 2);

  return {
    inputCgst,
    inputSgst,
    inputIgst,
    totalInputItc,
    outputCgst,
    outputSgst,
    outputIgst,
    totalOutputTax,
    netGstPayable: roundTo(totalOutputTax - totalInputItc, 2),
  };
}

export function seedInitialGstLedger(): GstTransactionEntry[] {
  return [
    {
      id: 'gst-seed-pur-104',
      date: '2026-08-26',
      voucher_no: 'PUR-2026-104',
      voucher_type: 'Purchase',
      direction: 'Input',
      party_name: 'MMTC-PAMP India Bullion Ltd',
      party_gstin: '27AABCM8921J1ZX',
      state: 'Maharashtra (27)',
      is_inter_state: false,
      taxable_value: 1578657.6,
      cgst_amt: 23679.86,
      sgst_amt: 23679.86,
      igst_amt: 0,
      total_gst: 47359.73,
      grand_total: 1622359.73,
    },
    {
      id: 'gst-seed-sale-441',
      date: '2026-08-27',
      voucher_no: 'INV-2026-441',
      voucher_type: 'Sales',
      direction: 'Output',
      party_name: 'Suresh Kadam',
      state: 'Maharashtra (27)',
      is_inter_state: false,
      taxable_value: 138349.51,
      cgst_amt: 2075.24,
      sgst_amt: 2075.24,
      igst_amt: 0,
      total_gst: 4150.49,
      grand_total: 142500,
    },
  ];
}

export function applyVendorBalanceDelta(
  vendors: Vendor[],
  supplierName: string,
  deltaUnpaid: number,
  weightDelta?: { goldFineGm?: number; silverFineGm?: number }
): Vendor[] {
  const goldDelta = roundTo(weightDelta?.goldFineGm || 0, 3);
  const silverDelta = roundTo(weightDelta?.silverFineGm || 0, 3);
  if (!deltaUnpaid && !goldDelta && !silverDelta) return vendors;
  return vendors.map((v) => {
    if (v.vendor_name.toLowerCase() !== supplierName.toLowerCase()) return v;
    const signed = v.balance_type === 'Cr' ? v.opening_balance_cash : -v.opening_balance_cash;
    const nextSigned = roundTo(signed + (deltaUnpaid || 0), 2);
    const curGold = Number(v.opening_balance_gold_fine_gm) || 0;
    const curSilver = Number(v.opening_balance_silver_fine_gm) || 0;
    return {
      ...v,
      opening_balance_cash: Math.abs(nextSigned),
      balance_type: nextSigned >= 0 ? 'Cr' : 'Dr',
      opening_balance_gold_fine_gm: roundTo(curGold + goldDelta, 3),
      opening_balance_silver_fine_gm: roundTo(curSilver + silverDelta, 3),
    };
  });
}

export function buildSalesReturnEffects(
  ret: ReturnRecord,
  existingStock: StockItem[],
  gold22kRate: number
): {
  updatedStock: StockItem[];
  dayBookEntry: DayBookEntry;
  cashDelta: number;
  bankDelta: number;
  debitEntries: DebitLedgerEntry[];
  creditEntries: CreditLedgerEntry[];
  gstEntry: GstTransactionEntry | null;
} {
  const fineWt = roundTo((ret.net_wt * (ret.purity || 91.6)) / 100, 3);
  const unitRate = gold22kRate || 10736;
  const restoredItem: StockItem = {
    id: `stk-sret-${ret.id}`,
    branch_id: ret.branch_id,
    item_name: `${ret.item_name} (Sales Return ${ret.return_no})`,
    category: ret.category || 'Gold',
    qty: Math.max(1, ret.qty || 1),
    gross_wt: ret.gross_wt || ret.net_wt,
    net_wt: ret.net_wt,
    fine_wt: fineWt,
    purity: ret.purity || 91.6,
    tag_no: `SR-${ret.return_no.slice(-4)}`,
    is_urd: false,
    is_loose: true,
    rate_per_gm: unitRate,
    total_value: roundTo(ret.taxable_amount || ret.net_wt * unitRate, 2),
    inward_date: ret.date,
  };

  const cashOut = ret.refund_mode === 'Cash' ? roundTo(ret.total_amount, 2) : 0;
  const bankOut = ret.refund_mode === 'Bank' ? roundTo(ret.total_amount, 2) : 0;

  const dayBookEntry: DayBookEntry = {
    id: `db-sret-${ret.id}`,
    branch_id: ret.branch_id,
    invoice_type: 'Sales Return',
    invoice_no: ret.return_no,
    total_amt: ret.total_amount,
    urd_amt: 0,
    net_amt: ret.total_amount,
    cash_received: 0,
    cash_payment: cashOut,
    bank_received: 0,
    bank_payment: bankOut,
    date: ret.date,
    details: `Sales Return: ${ret.party_name} • ${ret.item_name} (${ret.net_wt}g)${ret.original_invoice_no ? ` [Ref ${ret.original_invoice_no}]` : ''}`,
    total_amt_without_disc: ret.taxable_amount,
  };

  const debitEntries: DebitLedgerEntry[] = [
    {
      date: ret.date,
      particulars: `To Sales Return A/c (${ret.item_name} • ${ret.party_name})`,
      r_no: ret.return_no,
      rs: ret.taxable_amount,
    },
  ];
  if (ret.gst_amt > 0) {
    debitEntries.push({
      date: ret.date,
      particulars: `To Output GST Reversal (${ret.return_no})`,
      r_no: ret.return_no,
      rs: ret.gst_amt,
    });
  }

  const creditEntries: CreditLedgerEntry[] = [
    {
      date: ret.date,
      particulars:
        ret.refund_mode === 'Cash'
          ? `By Cash Refund (${ret.party_name})`
          : ret.refund_mode === 'Bank'
            ? `By Bank Refund (${ret.party_name})`
            : `By ${ret.party_name} Credit Note`,
      v_no: ret.return_no,
      rs: ret.total_amount,
    },
  ];

  const gstEntry: GstTransactionEntry | null =
    ret.gst_amt > 0
      ? {
          id: `gst-sret-${ret.id}`,
          date: ret.date,
          voucher_no: ret.return_no,
          voucher_type: 'Sales',
          direction: 'Output',
          party_name: ret.party_name,
          state: 'Maharashtra (27)',
          is_inter_state: false,
          taxable_value: -ret.taxable_amount,
          cgst_amt: -roundTo(ret.gst_amt / 2, 2),
          sgst_amt: -roundTo(ret.gst_amt - roundTo(ret.gst_amt / 2, 2), 2),
          igst_amt: 0,
          total_gst: -ret.gst_amt,
          grand_total: -ret.total_amount,
        }
      : null;

  return {
    updatedStock: [restoredItem, ...existingStock],
    dayBookEntry,
    cashDelta: -cashOut,
    bankDelta: -bankOut,
    debitEntries,
    creditEntries,
    gstEntry,
  };
}

export function buildPurchaseReturnEffects(
  ret: ReturnRecord,
  existingStock: StockItem[]
): {
  updatedStock: StockItem[];
  dayBookEntry: DayBookEntry;
  cashDelta: number;
  bankDelta: number;
  debitEntries: DebitLedgerEntry[];
  creditEntries: CreditLedgerEntry[];
  gstEntry: GstTransactionEntry | null;
} {
  let remainingWt = Math.max(0, ret.net_wt || 0);
  const nextStock = existingStock
    .map((stk) => {
      const matchName =
        stk.item_name.toLowerCase().includes(ret.item_name.toLowerCase()) ||
        ret.item_name.toLowerCase().includes(stk.item_name.toLowerCase());
      if (!matchName || remainingWt <= 0) return stk;
      const deductQty = Math.min(stk.qty || 1, Math.max(1, ret.qty || 1));
      const deductNet = Math.min(stk.net_wt || 0, remainingWt);
      remainingWt = roundTo(Math.max(0, remainingWt - deductNet), 3);
      const nextQty = Math.max(0, (stk.qty || 0) - deductQty);
      const nextNet = Math.max(0, roundTo((stk.net_wt || 0) - deductNet, 3));
      const proportionalGross =
        ret.gross_wt && (ret.net_wt || 0) > 0
          ? roundTo((deductNet / ret.net_wt) * ret.gross_wt, 3)
          : deductNet;
      const deductGross = Math.min(stk.gross_wt || 0, proportionalGross);
      const nextGross = Math.max(0, roundTo((stk.gross_wt || 0) - deductGross, 3));
      const nextFine = roundTo((nextNet * (stk.purity || 91.6)) / 100, 3);
      return {
        ...stk,
        qty: nextQty,
        gross_wt: nextGross,
        net_wt: nextNet,
        fine_wt: nextFine,
        total_value: Math.max(0, roundTo(nextNet * (stk.rate_per_gm || 0), 2)),
      };
    })
    .filter((s) => (s.qty || 0) > 0 || (s.net_wt || 0) > 0);

  const cashIn = ret.refund_mode === 'Cash' ? roundTo(ret.total_amount, 2) : 0;
  const bankIn = ret.refund_mode === 'Bank' ? roundTo(ret.total_amount, 2) : 0;

  const dayBookEntry: DayBookEntry = {
    id: `db-pret-${ret.id}`,
    branch_id: ret.branch_id,
    invoice_type: 'Purchase Return',
    invoice_no: ret.return_no,
    total_amt: ret.total_amount,
    urd_amt: 0,
    net_amt: ret.total_amount,
    cash_received: cashIn,
    cash_payment: 0,
    bank_received: bankIn,
    bank_payment: 0,
    date: ret.date,
    details: `Purchase Return: ${ret.party_name} • ${ret.item_name} (${ret.net_wt}g)${ret.original_invoice_no ? ` [Ref ${ret.original_invoice_no}]` : ''}`,
    total_amt_without_disc: ret.taxable_amount,
  };

  const debitEntries: DebitLedgerEntry[] = [
    {
      date: ret.date,
      particulars:
        ret.refund_mode === 'Cash'
          ? `To Cash Received (${ret.party_name} Debit Note)`
          : ret.refund_mode === 'Bank'
            ? `To Bank Refund (${ret.party_name} Debit Note)`
            : `To ${ret.party_name} Debit Note`,
      r_no: ret.return_no,
      rs: ret.total_amount,
    },
  ];
  const creditEntries: CreditLedgerEntry[] = [
    {
      date: ret.date,
      particulars: `By Purchase Return A/c (${ret.item_name})`,
      v_no: ret.return_no,
      rs: ret.taxable_amount,
    },
  ];
  if (ret.gst_amt > 0) {
    creditEntries.push({
      date: ret.date,
      particulars: `By Input GST ITC Reversal (${ret.return_no})`,
      v_no: ret.return_no,
      rs: ret.gst_amt,
    });
  }

  const gstEntry: GstTransactionEntry | null =
    ret.gst_amt > 0
      ? {
          id: `gst-pret-${ret.id}`,
          date: ret.date,
          voucher_no: ret.return_no,
          voucher_type: 'Purchase',
          direction: 'Input',
          party_name: ret.party_name,
          state: 'Maharashtra (27)',
          is_inter_state: false,
          taxable_value: -ret.taxable_amount,
          cgst_amt: -roundTo(ret.gst_amt / 2, 2),
          sgst_amt: -roundTo(ret.gst_amt - roundTo(ret.gst_amt / 2, 2), 2),
          igst_amt: 0,
          total_gst: -ret.gst_amt,
          grand_total: -ret.total_amount,
        }
      : null;

  return {
    updatedStock: nextStock,
    dayBookEntry,
    cashDelta: cashIn,
    bankDelta: bankIn,
    debitEntries,
    creditEntries,
    gstEntry,
  };
}

export interface TrialBalanceRow {
  code: string;
  accountName: string;
  group: string;
  debit: number;
  credit: number;
}

export interface FinancialStatementsResult {
  trialBalance: TrialBalanceRow[];
  trialDebitTotal: number;
  trialCreditTotal: number;
  trialBalanced: boolean;
  profitAndLoss: {
    revenue: { label: string; amount: number }[];
    expenses: { label: string; amount: number }[];
    totalRevenue: number;
    totalExpenses: number;
    grossProfit: number;
    netProfit: number;
  };
  balanceSheet: {
    assets: { label: string; amount: number }[];
    liabilities: { label: string; amount: number }[];
    totalAssets: number;
    totalLiabilities: number;
    balanced: boolean;
  };
}

export function computeFinancialStatements(input: {
  accounts: AccountMaster[];
  stockItems: StockItem[];
  daybook: DayBookEntry[];
  gstLedger: GstTransactionEntry[];
  purchases: PurchaseRecord[];
  salesInvoices: SalesInvoiceRecord[];
  returns?: ReturnRecord[];
  debtors: SundryDebtorRow[];
  vendors: Vendor[];
  daybookClosingCash: number;
  daybookClosingBank: number;
}): FinancialStatementsResult {
  const closingStockVal = roundTo(
    input.stockItems.reduce((s, it) => s + (Number(it.total_value) || 0), 0),
    2
  );
  const cashClosing = Math.max(0, roundTo(input.daybookClosingCash || 0, 2));
  const bankClosing = Math.max(0, roundTo(input.daybookClosingBank || 0, 2));
  const debtorsTotal = roundTo(
    input.debtors.reduce((s, d) => s + Math.max(0, Number(d.balance) || 0), 0),
    2
  );
  const creditorsTotal = roundTo(
    input.vendors
      .filter((v) => v.balance_type === 'Cr')
      .reduce((s, v) => s + Math.max(0, Number(v.opening_balance_cash) || 0), 0),
    2
  );

  const gstSummary = summarizeGstLedger(input.gstLedger);

  const dayBookSalesRevenue = input.daybook
    .filter((d) => {
      const t = (d.invoice_type || '').toLowerCase();
      return t.includes('sales invoice') || t === 'estimate';
    })
    .reduce((s, d) => s + (Number(d.total_amt_without_disc) || Number(d.total_amt) || 0), 0);
  const postedInvoiceNos = new Set(input.daybook.map((d) => d.invoice_no));
  const extraInvoiceSales = input.salesInvoices
    .filter((inv) => !postedInvoiceNos.has(inv.invoice_no))
    .reduce((s, inv) => s + (Number(inv.taxable_amount) || 0), 0);
  const salesReturnsVal = (input.returns || [])
    .filter((r) => r.return_type === 'Sales Return')
    .reduce((s, r) => s + (Number(r.taxable_amount) || 0), 0);
  const netSalesRevenue = Math.max(0, roundTo(dayBookSalesRevenue + extraInvoiceSales - salesReturnsVal, 2));

  const purchaseTotal = input.purchases.reduce(
    (s, p) => s + (Number(p.payment?.purchase_amt) || 0),
    0
  );
  const purchaseReturnsVal = (input.returns || [])
    .filter((r) => r.return_type === 'Purchase Return')
    .reduce((s, r) => s + (Number(r.taxable_amount) || 0), 0);
  const netPurchases = Math.max(0, roundTo(purchaseTotal - purchaseReturnsVal, 2));

  const laborAndExpense = input.daybook
    .filter((d) => {
      const t = (d.invoice_type || '').toLowerCase();
      return t.includes('labor') || t.includes('expense') || t.includes('salary');
    })
    .reduce((s, d) => s + (Number(d.cash_payment) || 0) + (Number(d.bank_payment) || 0), 0);

  const fixedAndOtherAssets = roundTo(
    input.accounts
      .filter(
        (a) =>
          a.account_type === 'Assets' &&
          !a.account_code.startsWith('AC-DEBT') &&
          !a.account_group.toLowerCase().includes('cash') &&
          !a.account_group.toLowerCase().includes('bank') &&
          !a.account_group.toLowerCase().includes('debtor') &&
          !a.account_group.toLowerCase().includes('tax') &&
          !a.account_group.toLowerCase().includes('stock')
      )
      .reduce((s, a) => s + Math.max(0, a.opening_balance || 0), 0),
    2
  );

  // Build Trial Balance from COA Accounts + Live Subledger Balances
  const tbRows: TrialBalanceRow[] = [];
  if (cashClosing > 0) {
    tbRows.push({ code: '1001', accountName: 'Cash-in-Hand (Main Drawer)', group: 'CASH-IN-HAND', debit: cashClosing, credit: 0 });
  }
  if (bankClosing > 0) {
    tbRows.push({ code: '1002', accountName: 'Bank Accounts (HDFC Current)', group: 'BANK ACCOUNTS', debit: bankClosing, credit: 0 });
  }
  if (debtorsTotal > 0) {
    tbRows.push({ code: '1100', accountName: 'Sundry Debtors (Customer Receivables)', group: 'SUNDRY DEBTORS', debit: debtorsTotal, credit: 0 });
  }
  if (fixedAndOtherAssets > 0) {
    tbRows.push({ code: '1500', accountName: 'Showroom Fixtures, Safe & Equipment', group: 'FIXED ASSETS', debit: fixedAndOtherAssets, credit: 0 });
  }
  // Pre-closing Trial Balance carries Opening Stock (0) + Net Purchases & Sales; Closing Stock is adjusted into Trading/P&L and Balance Sheet Assets
  if (netPurchases > 0) {
    tbRows.push({ code: '5001', accountName: 'Bullion & Jewellery Purchases (Net)', group: 'DIRECT EXPENSES', debit: netPurchases, credit: 0 });
  }
  if (laborAndExpense > 0) {
    tbRows.push({ code: '5200', accountName: 'Karagir Labor & Showroom Expenses', group: 'DIRECT EXPENSES', debit: laborAndExpense, credit: 0 });
  }
  if (creditorsTotal > 0) {
    tbRows.push({ code: '2100', accountName: 'Sundry Creditors (Suppliers & Bullion)', group: 'SUNDRY CREDITORS', debit: 0, credit: creditorsTotal });
  }
  if (netSalesRevenue > 0) {
    tbRows.push({ code: '4001', accountName: 'Sales Revenue (Taxable, Net of Returns)', group: 'DIRECT INCOMES', debit: 0, credit: netSalesRevenue });
  }
  if (gstSummary.netGstPayable >= 0 && gstSummary.netGstPayable > 0) {
    tbRows.push({ code: '2200', accountName: 'Net Output GST Payable', group: 'DUTIES & TAXES', debit: 0, credit: roundTo(gstSummary.netGstPayable, 2) });
  } else if (gstSummary.netGstPayable < 0) {
    tbRows.push({ code: '1200', accountName: 'Net Input GST ITC Recoverable', group: 'DUTIES & TAXES', debit: roundTo(Math.abs(gstSummary.netGstPayable), 2), credit: 0 });
  }

  // Reconcile Capital Account as balancing owner equity / opening capital reserve
  const preDr = roundTo(tbRows.reduce((s, r) => s + r.debit, 0), 2);
  const preCr = roundTo(tbRows.reduce((s, r) => s + r.credit, 0), 2);
  const capitalBal = roundTo(Math.abs(preDr - preCr), 2);
  if (preDr >= preCr) {
    tbRows.push({
      code: '3001',
      accountName: 'Owner Capital & Retained Reserves',
      group: 'CAPITAL ACCOUNT',
      debit: 0,
      credit: capitalBal,
    });
  } else {
    tbRows.push({
      code: '3002',
      accountName: 'Owner Drawings / Capital Adjustment',
      group: 'CAPITAL ACCOUNT',
      debit: capitalBal,
      credit: 0,
    });
  }

  const trialDebitTotal = roundTo(tbRows.reduce((s, r) => s + r.debit, 0), 2);
  const trialCreditTotal = roundTo(tbRows.reduce((s, r) => s + r.credit, 0), 2);
  const trialBalanced = Math.abs(trialDebitTotal - trialCreditTotal) < 0.01;

  // Profit & Loss Statement
  const revenueItems = [
    { label: 'Net Sales Turnover (Ornaments & Bullion)', amount: netSalesRevenue },
    { label: 'Closing Vault Inventory Valuation', amount: closingStockVal },
  ];
  const expenseItems = [
    { label: 'Net Purchases & Bullion Procurement', amount: netPurchases },
    { label: 'Karagir Labor & Operating Expenses', amount: roundTo(laborAndExpense, 2) },
  ];
  const totalRevenue = roundTo(revenueItems.reduce((s, i) => s + i.amount, 0), 2);
  const totalExpenses = roundTo(expenseItems.reduce((s, i) => s + i.amount, 0), 2);
  const grossProfit = roundTo(netSalesRevenue + closingStockVal - netPurchases, 2);
  const netProfit = roundTo(totalRevenue - totalExpenses, 2);

  // Balance Sheet (Assets === Liabilities + Capital & Profit)
  const assetItems: { label: string; amount: number }[] = [
    { label: 'Closing Inventory (Gold, Silver & Diamond)', amount: closingStockVal },
    { label: 'Sundry Debtors (Customer Receivables)', amount: debtorsTotal },
    { label: 'Cash-in-Hand (Counter Closing)', amount: cashClosing },
    { label: 'Bank Accounts (HDFC Closing)', amount: bankClosing },
  ];
  if (fixedAndOtherAssets > 0) {
    assetItems.push({ label: 'Fixed Assets & Showroom Safe', amount: fixedAndOtherAssets });
  }
  if (gstSummary.netGstPayable < 0) {
    assetItems.push({ label: 'Input GST ITC Recoverable Asset', amount: roundTo(Math.abs(gstSummary.netGstPayable), 2) });
  }

  const totalAssets = roundTo(assetItems.reduce((s, i) => s + i.amount, 0), 2);
  const creditSideItems: { label: string; amount: number }[] = [
    { label: 'Sundry Creditors (Suppliers)', amount: creditorsTotal },
  ];
  if (gstSummary.netGstPayable > 0) {
    creditSideItems.push({ label: 'Net Output GST Liability', amount: roundTo(gstSummary.netGstPayable, 2) });
  }
  const liabilitiesBeforeCapital = roundTo(creditSideItems.reduce((s, i) => s + i.amount, 0), 2);
  const ownerCapitalOpening = roundTo(preDr >= preCr ? capitalBal : -capitalBal, 2);
  creditSideItems.push({ label: 'Owner Opening Capital Account', amount: ownerCapitalOpening });
  creditSideItems.push({ label: 'Current Period Net Profit / (Loss)', amount: netProfit });

  const totalLiabilities = roundTo(liabilitiesBeforeCapital + ownerCapitalOpening + netProfit, 2);

  return {
    trialBalance: tbRows,
    trialDebitTotal,
    trialCreditTotal,
    trialBalanced,
    profitAndLoss: {
      revenue: revenueItems,
      expenses: expenseItems,
      totalRevenue,
      totalExpenses,
      grossProfit,
      netProfit,
    },
    balanceSheet: {
      assets: assetItems,
      liabilities: creditSideItems,
      totalAssets,
      totalLiabilities,
      balanced: Math.abs(totalAssets - totalLiabilities) < 0.05,
    },
  };
}

export function buildCustomerReceiptEffects(input: {
  customerCode: string;
  customerName: string;
  cashReceived?: number;
  bankReceived?: number;
  branchId?: string;
  date?: string;
  voucherNo?: string;
  note?: string;
}) {
  const dt = input.date || new Date().toISOString().slice(0, 10);
  const cash = roundTo(Math.max(0, input.cashReceived || 0), 2);
  const bank = roundTo(Math.max(0, input.bankReceived || 0), 2);
  const total = roundTo(cash + bank, 2);
  const vNo = input.voucherNo || `REC-${Date.now().toString().slice(-5)}`;
  const dayBookEntry: DayBookEntry = {
    id: `db-rec-${Date.now()}`,
    branch_id: input.branchId,
    invoice_type: 'Customer Receipt',
    invoice_no: vNo,
    total_amt: total,
    urd_amt: 0,
    net_amt: total,
    cash_received: cash,
    cash_payment: 0,
    bank_received: bank,
    bank_payment: 0,
    date: dt,
    details: `Receipt from ${input.customerName}${input.note ? ` (${input.note})` : ''}`,
    total_amt_without_disc: total,
  };
  const debitEntries: DebitLedgerEntry[] = [];
  if (cash > 0) debitEntries.push({ date: dt, particulars: `To Cash Received (${input.customerName})`, r_no: vNo, rs: cash });
  if (bank > 0) debitEntries.push({ date: dt, particulars: `To Bank/UPI Received (${input.customerName})`, r_no: vNo, rs: bank });
  const creditEntries: CreditLedgerEntry[] = [
    { date: dt, particulars: `By ${input.customerName} Payment Settled`, v_no: vNo, rs: total },
  ];
  const accountPostings: { code: string; name: string; type: string; group: string; delta: number; side: 'Dr' | 'Cr' }[] = [
    { code: input.customerCode || `AC-DEBT-${input.customerName.slice(0, 6).toUpperCase()}`, name: input.customerName, type: 'Assets', group: 'SUNDRY DEBTORS', delta: -total, side: 'Dr' },
  ];
  if (cash > 0) accountPostings.push({ code: 'AC-CASH-01', name: 'Cash Account (Main Drawer)', type: 'Assets', group: 'Cash Account', delta: cash, side: 'Dr' });
  if (bank > 0) accountPostings.push({ code: 'AC-BANK-01', name: 'HDFC Current Account (A/c 502000123456)', type: 'Assets', group: 'Bank Account', delta: bank, side: 'Dr' });
  return { voucherNo: vNo, totalReceived: total, cashDelta: cash, bankDelta: bank, dayBookEntry, debitEntries, creditEntries, accountPostings };
}

export function buildVendorPaymentEffects(input: {
  vendorCode: string;
  vendorName: string;
  cashPaid?: number;
  bankPaid?: number;
  branchId?: string;
  date?: string;
  voucherNo?: string;
  note?: string;
}) {
  const dt = input.date || new Date().toISOString().slice(0, 10);
  const cash = roundTo(Math.max(0, input.cashPaid || 0), 2);
  const bank = roundTo(Math.max(0, input.bankPaid || 0), 2);
  const total = roundTo(cash + bank, 2);
  const vNo = input.voucherNo || `PAY-${Date.now().toString().slice(-5)}`;
  const dayBookEntry: DayBookEntry = {
    id: `db-pay-${Date.now()}`,
    branch_id: input.branchId,
    invoice_type: 'Vendor Payment',
    invoice_no: vNo,
    total_amt: total,
    urd_amt: 0,
    net_amt: total,
    cash_received: 0,
    cash_payment: cash,
    bank_received: 0,
    bank_payment: bank,
    date: dt,
    details: `Payment to ${input.vendorName}${input.note ? ` (${input.note})` : ''}`,
    total_amt_without_disc: total,
  };
  const debitEntries: DebitLedgerEntry[] = [
    { date: dt, particulars: `To ${input.vendorName} (Payable Settled)`, r_no: vNo, rs: total },
  ];
  const creditEntries: CreditLedgerEntry[] = [];
  if (cash > 0) creditEntries.push({ date: dt, particulars: `By Cash Paid (${input.vendorName})`, v_no: vNo, rs: cash });
  if (bank > 0) creditEntries.push({ date: dt, particulars: `By Bank Paid (${input.vendorName})`, v_no: vNo, rs: bank });
  const accountPostings: { code: string; name: string; type: string; group: string; delta: number; side: 'Dr' | 'Cr' }[] = [
    { code: input.vendorCode || `AC-SUPP-${input.vendorName.slice(0, 6).toUpperCase()}`, name: input.vendorName, type: 'Liabilities', group: 'Sundry Creditors', delta: -total, side: 'Cr' },
  ];
  if (cash > 0) accountPostings.push({ code: 'AC-CASH-01', name: 'Cash Account (Main Drawer)', type: 'Assets', group: 'Cash Account', delta: -cash, side: 'Dr' });
  if (bank > 0) accountPostings.push({ code: 'AC-BANK-01', name: 'HDFC Current Account (A/c 502000123456)', type: 'Assets', group: 'Bank Account', delta: -bank, side: 'Dr' });
  return { voucherNo: vNo, totalPaid: total, cashDelta: -cash, bankDelta: -bank, dayBookEntry, debitEntries, creditEntries, accountPostings };
}

export function buildSchemeInstallmentEffects(input: {
  memberName: string;
  memberNo: string;
  schemeName: string;
  amount: number;
  lateFee?: number;
  paymentMode: 'Cash' | 'UPI' | 'Bank' | 'Card';
  branchId?: string;
  date?: string;
}) {
  const dt = input.date || new Date().toISOString().slice(0, 10);
  const total = roundTo(Math.max(0, (input.amount || 0) + (input.lateFee || 0)), 2);
  const isCash = input.paymentMode === 'Cash';
  const cashRec = isCash ? total : 0;
  const bankRec = isCash ? 0 : total;
  const vNo = `BHISHI-${input.memberNo.replace(/[^A-Z0-9]/gi, '')}-${Date.now().toString().slice(-4)}`;
  const dayBookEntry: DayBookEntry = {
    id: `db-bhishi-${Date.now()}`,
    branch_id: input.branchId,
    invoice_type: 'Gold Scheme Installment',
    invoice_no: vNo,
    total_amt: total,
    urd_amt: 0,
    net_amt: total,
    cash_received: cashRec,
    cash_payment: 0,
    bank_received: bankRec,
    bank_payment: 0,
    date: dt,
    details: `${input.memberName} (${input.memberNo}) • ${input.schemeName}`,
    total_amt_without_disc: total,
  };
  const debitEntries: DebitLedgerEntry[] = [
    {
      date: dt,
      particulars: `To ${isCash ? 'Cash' : input.paymentMode} Bhishi Installment (${input.memberName})`,
      r_no: vNo,
      rs: total,
    },
  ];
  const creditEntries: CreditLedgerEntry[] = [
    {
      date: dt,
      particulars: `By ${input.schemeName} Deposit (${input.memberNo})`,
      v_no: vNo,
      rs: total,
    },
  ];
  const accountPostings: { code: string; name: string; type: string; group: string; delta: number; side: 'Dr' | 'Cr' }[] = [
    { code: 'AC-LIAB-BHISHI', name: 'Swarna Nidhi Bhishi Scheme Deposits', type: 'Liabilities', group: 'Current Liabilities', delta: total, side: 'Cr' },
    isCash
      ? { code: 'AC-CASH-01', name: 'Cash Account (Main Drawer)', type: 'Assets', group: 'Cash Account', delta: total, side: 'Dr' }
      : { code: 'AC-BANK-01', name: 'HDFC Current Account (A/c 502000123456)', type: 'Assets', group: 'Bank Account', delta: total, side: 'Dr' },
  ];
  return { voucherNo: vNo, totalCollected: total, cashDelta: cashRec, bankDelta: bankRec, dayBookEntry, debitEntries, creditEntries, accountPostings };
}
