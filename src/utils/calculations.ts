// Calculation Compatibility Engine for Jewellery ERP
// Strictly preserves the existing application calculations

export function roundTo(val: number, decimals: number = 3): number {
  const factor = Math.pow(10, decimals);
  return Math.round((val + Number.EPSILON) * factor) / factor;
}

export function formatCurrency(val: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(val || 0);
}

export function formatWeight(val: number, decimals: number = 3): string {
  return (val || 0).toFixed(decimals) + ' g';
}

/**
 * 1. Net Weight Calculation
 * NetWt = GrossWt - Black.Beats - StoneWt
 */
export function calculateNetWeight(grossWt: number, blackBeats: number = 0, stoneWt: number = 0): number {
  const net = (grossWt || 0) - (blackBeats || 0) - (stoneWt || 0);
  return roundTo(Math.max(0, net), 3);
}

/**
 * 2. Fine Weight Calculation
 * FinWt = (NetWt * Purity) / 100
 */
export function calculateFineWeight(netWt: number, purity: number): number {
  if (!purity || purity <= 0) return 0;
  const fine = ((netWt || 0) * purity) / 100;
  return roundTo(fine, 3);
}

/**
 * 3. Wastage & Fine+Wastage Calculation (Used in Purchase & Order)
 * Wastage allowance = NetWt * (Wastage% / 100)
 * Fin+Wastage = FineWt + Wastage allowance
 */
export function calculateFinePlusWastage(netWt: number, purity: number, wastagePct: number = 0): number {
  const fine = calculateFineWeight(netWt, purity);
  const wastage = ((netWt || 0) * (wastagePct || 0)) / 100;
  return roundTo(fine + wastage, 3);
}

/**
 * 4. Making Amount Calculation
 * Either per gram (Mkg/Gm * NetWt) or percentage (Metal Value * Making% / 100)
 */
export function calculateMakingAmount(
  netWt: number,
  mkgPerGm: number = 0,
  rate: number = 0,
  makingPct: number = 0
): number {
  let mkg = 0;
  if (mkgPerGm > 0) {
    mkg += (netWt || 0) * mkgPerGm;
  }
  if (makingPct > 0 && rate > 0) {
    const metalVal = (netWt || 0) * rate;
    mkg += (metalVal * makingPct) / 100;
  }
  return roundTo(mkg, 2);
}

/**
 * 5. Order / Item Line Amount
 * Metal Value + Stone Amount + Making Amount + Hallmark Charges
 */
export function calculateOrderItemTotal(
  netWt: number,
  rate: number,
  stoneAmt: number = 0,
  mkgAmt: number = 0,
  hallmarkCharges: number = 0
): number {
  const metalAmt = (netWt || 0) * (rate || 0);
  return roundTo(metalAmt + (stoneAmt || 0) + (mkgAmt || 0) + (hallmarkCharges || 0), 2);
}

export const SHOWROOM_STATE = 'Maharashtra (27)';

/**
 * Determine whether a transaction is Inter-State (IGST) or Intra-State (CGST + SGST).
 */
export function isInterStateSupply(partyState?: string, showroomState: string = SHOWROOM_STATE): boolean {
  if (!partyState || !partyState.trim()) return false;
  const extractKey = (s: string) => {
    const codeMatch = s.match(/\((\d{2})\)/);
    if (codeMatch) return codeMatch[1];
    return s.replace(/\(.*\)/g, '').trim().toLowerCase();
  };
  const pKey = extractKey(partyState);
  const sKey = extractKey(showroomState);
  if (!pKey || !sKey) return false;
  return pKey !== sKey;
}

/**
 * 6. Tax Breakdown
 * Intra-state: GST 3% split into 1.5% CGST (MGST) and 1.5% SGST (HGST)
 * Inter-state: GST 3% charged as 3.0% IGST (CGST = 0, SGST = 0)
 */
export function calculateTaxes(
  taxableAmount: number,
  gstNotRequired: boolean = false,
  gstPct: number = 3.0,
  tdsPct: number = 0,
  tcsPct: number = 0,
  isInterState: boolean = false
) {
  const cleanTaxable = Math.max(0, taxableAmount || 0);
  if (gstNotRequired || gstPct <= 0) {
    const tdsAmt = roundTo((cleanTaxable * (tdsPct || 0)) / 100, 2);
    const tcsAmt = roundTo((cleanTaxable * (tcsPct || 0)) / 100, 2);
    return {
      isInterState,
      gstPct: 0,
      hgstPct: 0,
      mgstPct: 0,
      cgstPct: 0,
      sgstPct: 0,
      igstPct: 0,
      gstAmt: 0,
      hgstAmt: 0,
      mgstAmt: 0,
      cgstAmt: 0,
      sgstAmt: 0,
      igstAmt: 0,
      tdsPct,
      tdsAmt,
      tcsPct,
      tcsAmt,
      totalTax: tcsAmt - tdsAmt,
    };
  }

  if (isInterState) {
    const igstAmt = roundTo((cleanTaxable * gstPct) / 100, 2);
    const tdsAmt = roundTo((cleanTaxable * (tdsPct || 0)) / 100, 2);
    const tcsAmt = roundTo(((cleanTaxable + igstAmt) * (tcsPct || 0)) / 100, 2);
    return {
      isInterState: true,
      gstPct,
      hgstPct: 0,
      mgstPct: 0,
      cgstPct: 0,
      sgstPct: 0,
      igstPct: gstPct,
      gstAmt: igstAmt,
      hgstAmt: 0,
      mgstAmt: 0,
      cgstAmt: 0,
      sgstAmt: 0,
      igstAmt,
      tdsPct,
      tdsAmt,
      tcsPct,
      tcsAmt,
      totalTax: igstAmt + tcsAmt - tdsAmt,
    };
  }

  const hgstPct = roundTo(gstPct / 2, 2);
  const mgstPct = roundTo(gstPct / 2, 2);

  const hgstAmt = roundTo((cleanTaxable * hgstPct) / 100, 2);
  const mgstAmt = roundTo((cleanTaxable * mgstPct) / 100, 2);
  const gstAmt = roundTo(hgstAmt + mgstAmt, 2);

  const tdsAmt = roundTo((cleanTaxable * (tdsPct || 0)) / 100, 2);
  const tcsAmt = roundTo(((cleanTaxable + gstAmt) * (tcsPct || 0)) / 100, 2);

  return {
    isInterState: false,
    gstPct,
    hgstPct,
    mgstPct,
    cgstPct: mgstPct,
    sgstPct: hgstPct,
    igstPct: 0,
    gstAmt,
    hgstAmt,
    mgstAmt,
    cgstAmt: mgstAmt,
    sgstAmt: hgstAmt,
    igstAmt: 0,
    tdsPct,
    tdsAmt,
    tcsPct,
    tcsAmt,
    totalTax: gstAmt + tcsAmt - tdsAmt,
  };
}

/**
 * 7. Refinery Profit / Loss Calculation
 */
export function calculateRefineryYield(
  grossWt: number,
  netWt: number,
  purity: number,
  actualFineRecovered: number
) {
  const theoreticalFine = calculateFineWeight(netWt, purity);
  const diff = roundTo(actualFineRecovered - theoreticalFine, 3);
  return {
    theoreticalFine,
    loss: diff < 0 ? Math.abs(diff) : 0,
    profit: diff > 0 ? diff : 0,
  };
}

export interface QtyScalableLine {
  qty?: number;
  gross_wt: number;
  net_wt: number;
  stone_wt?: number;
  black_beats?: number;
  black_b?: number;
  making_amt?: number;
  hallmark_charges?: number;
  making_on_qty?: number;
  refinery_loss?: number;
}

/**
 * Scales total weights and unit-linked charges proportionally whenever piece count (qty) changes
 * so increasing units immediately updates Net Wt, Making, Hallmark, and Line Amount across Sales,
 * Purchase Inward, Refinery Melting, Order Booking, and Returns.
 */
export function scaleLineWeightsOnQtyChange<T extends QtyScalableLine>(
  line: T,
  nextQtyRaw: number
): T {
  const prevQty = Math.max(1, Number(line.qty) || 1);
  const nextQty = Math.max(1, Math.round(Number(nextQtyRaw) || 1));
  if (prevQty === nextQty) {
    return { ...line, qty: nextQty };
  }
  const ratio = nextQty / prevQty;
  return {
    ...line,
    qty: nextQty,
    gross_wt: roundTo((Number(line.gross_wt) || 0) * ratio, 3),
    net_wt: roundTo((Number(line.net_wt) || 0) * ratio, 3),
    ...(line.stone_wt !== undefined
      ? { stone_wt: roundTo((Number(line.stone_wt) || 0) * ratio, 3) }
      : {}),
    ...(line.black_beats !== undefined
      ? { black_beats: roundTo((Number(line.black_beats) || 0) * ratio, 3) }
      : {}),
    ...(line.black_b !== undefined
      ? { black_b: roundTo((Number(line.black_b) || 0) * ratio, 3) }
      : {}),
    ...(line.making_amt !== undefined
      ? { making_amt: roundTo((Number(line.making_amt) || 0) * ratio, 2) }
      : {}),
    ...(line.hallmark_charges !== undefined
      ? { hallmark_charges: roundTo((Number(line.hallmark_charges) || 0) * ratio, 2) }
      : {}),
    ...(line.making_on_qty !== undefined
      ? { making_on_qty: roundTo((Number(line.making_on_qty) || 0) * ratio, 2) }
      : {}),
    ...(line.refinery_loss !== undefined
      ? { refinery_loss: roundTo((Number(line.refinery_loss) || 0) * ratio, 3) }
      : {}),
  };
}
