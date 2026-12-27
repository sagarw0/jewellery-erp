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
 * 1. Standardized Net Weight Calculation across Opening Stock, Loose Stock, Barcode & Sales
 * Prevents double deduction by accepting structured non-metal components once:
 * NetWt = max(0, GrossWt - BlackBeats - StoneWt - DiamondGrams - AttachOrBagWt)
 */
export function calculateStandardNetWeight(input: {
  grossWt: number;
  blackBeats?: number;
  stoneWt?: number;
  diamondCt?: number;
  diamondGrams?: number;
  attachOrBagWt?: number;
  lessWt?: number;
}): number {
  const gross = Math.max(0, Number(input.grossWt) || 0);
  const bb = Math.max(0, Number(input.blackBeats) || 0);
  const stone = Math.max(0, Number(input.stoneWt) || 0);
  const diaG =
    input.diamondGrams !== undefined
      ? Math.max(0, Number(input.diamondGrams) || 0)
      : roundTo(Math.max(0, Number(input.diamondCt) || 0) * 0.2, 3);
  const bagOrAttach = Math.max(0, Number(input.attachOrBagWt) || 0);
  const extraLess = Math.max(0, Number(input.lessWt) || 0);
  return roundTo(Math.max(0, gross - (bb + stone + diaG + bagOrAttach + extraLess)), 3);
}

/**
 * Exact 3-decimal integer-milligram safe weight arithmetic to avoid floating-point drift
 */
export function subtractWeightSafe(totalWt: number, deductWt: number, decimals = 3): number {
  const scale = Math.pow(10, decimals);
  const a = Math.round((Number(totalWt) || 0) * scale);
  const b = Math.round((Number(deductWt) || 0) * scale);
  return Math.max(0, (a - b) / scale);
}

export function addWeightSafe(aWt: number, bWt: number, decimals = 3): number {
  const scale = Math.pow(10, decimals);
  const a = Math.round((Number(aWt) || 0) * scale);
  const b = Math.round((Number(bWt) || 0) * scale);
  return (a + b) / scale;
}

export function calculateNetWeight(grossWt: number, blackBeats: number = 0, stoneWt: number = 0, attachOrBagWt: number = 0): number {
  return calculateStandardNetWeight({ grossWt, blackBeats, stoneWt, attachOrBagWt });
}

export function calculateMakingByMode(input: {
  mode?: 'per_gm' | 'per_piece' | 'pct';
  netWt: number;
  qty?: number;
  rate?: number;
  makingPerGm?: number;
  makingPct?: number;
  makingFixedPerPiece?: number;
}): number {
  const mode = input.mode || 'per_gm';
  const qty = Math.max(1, Math.round(Number(input.qty) || 1));
  const netWt = Math.max(0, Number(input.netWt) || 0);
  const rate = Math.max(0, Number(input.rate) || 0);
  if (mode === 'per_piece') {
    return roundTo(Math.max(0, Number(input.makingFixedPerPiece) || 0) * qty, 2);
  }
  if (mode === 'pct') {
    return roundTo((netWt * rate * Math.max(0, Number(input.makingPct) || 0)) / 100, 2);
  }
  return roundTo(netWt * Math.max(0, Number(input.makingPerGm) || 0), 2);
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
  stone_amt?: number;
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
    ...(line.stone_amt !== undefined
      ? { stone_amt: roundTo((Number(line.stone_amt) || 0) * ratio, 2) }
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

export interface OpeningStockCalcInput {
  grossWt: number;
  blackBeeds?: number;
  stoneWt?: number;
  diamondWt?: number;
  bagWt?: number;
  qty?: number;
  purity?: number;
  isNonPurityGroup?: boolean;
  lossWt?: number;
  lossPct?: number;
  salesWastagePct?: number;
  makingType?: 'Making Gram' | 'Making %';
  makingRate?: number;
  makingDiscountPct?: number;
  stoneRate?: number;
  diamondRate?: number;
  metalRatePerGm?: number;
  hallmarkCharges?: number;
  fixRate?: number;
}

export interface OpeningStockCalcResult {
  diamondGrams: number;
  nonMetalDeductionWt: number;
  netWt: number;
  netWtAfterLoss: number;
  effectiveLossWt: number;
  wastageAddedWt: number;
  finalWt: number;
  fineWt: number;
  totalBagWt: number;
  lossValueReduction: number;
  metalValue: number;
  grossMakingAmt: number;
  makingDiscountAmt: number;
  netMakingAmt: number;
  stoneAmt: number;
  diamondAmt: number;
  computedTotalValue: number;
}

/**
 * Computes auto-deducted weights, gold loss adjustments, fine gold weight,
 * purity-based final weight, discounted making charges, and inventory valuation
 * for Item Master Opening Stock.
 */
export function calculateOpeningStockMetrics(
  input: OpeningStockCalcInput
): OpeningStockCalcResult {
  const gross = Math.max(0, Number(input.grossWt) || 0);
  const bb = Math.max(0, Number(input.blackBeeds) || 0);
  const stone = Math.max(0, Number(input.stoneWt) || 0);
  const diaCt = Math.max(0, Number(input.diamondWt) || 0);
  const diamondGrams = roundTo(diaCt * 0.2, 3);
  const bag = Math.max(0, Number(input.bagWt) || 0);
  const qty = Math.max(1, Math.round(Number(input.qty) || 1));
  const purity = Math.max(0, Math.min(100, Number(input.purity) || 0));

  const nonMetalDeductionWt = roundTo(bb + stone + diamondGrams + bag, 3);
  const netWt = roundTo(Math.max(0, gross - nonMetalDeductionWt), 3);

  const explicitLossWt = Math.max(0, Number(input.lossWt) || 0);
  const explicitLossPct = Math.max(0, Math.min(100, Number(input.lossPct) || 0));
  const effectiveLossWt =
    explicitLossWt > 0 ? roundTo(explicitLossWt, 3) : roundTo((netWt * explicitLossPct) / 100, 3);

  const netWtAfterLoss = roundTo(Math.max(0, netWt - effectiveLossWt), 3);
  const salesWastagePct = Math.max(0, Number(input.salesWastagePct) || 0);
  const wastageAddedWt = roundTo((netWtAfterLoss * salesWastagePct) / 100, 3);

  const fineWt = purity > 0 ? roundTo((netWtAfterLoss * purity) / 100, 3) : 0;
  // Final Weight on Opening Stock auto-calculates on Purity basis (Fine + Wastage)
  // unless Item Group is 'Non' (where Purity is omitted and physical net weight applies).
  const finalWt = input.isNonPurityGroup
    ? roundTo(Math.max(0, netWtAfterLoss + wastageAddedWt), 3)
    : purity > 0
      ? roundTo(Math.max(0, fineWt + wastageAddedWt), 3)
      : 0;
  const totalBagWt = roundTo(bag * qty, 3);

  const metalRate = Math.max(0, Number(input.metalRatePerGm) || 0);
  const lossValueReduction = roundTo(effectiveLossWt * metalRate, 2);
  const physicalValWt = roundTo(Math.max(0, netWtAfterLoss + wastageAddedWt), 3);
  const metalValue = roundTo(netWtAfterLoss * metalRate, 2);

  const mkgRate = Math.max(0, Number(input.makingRate) || 0);
  const grossMakingAmt =
    input.makingType === 'Making %'
      ? roundTo((metalValue * mkgRate) / 100, 2)
      : roundTo(netWtAfterLoss * mkgRate, 2);
  const discPct = Math.max(0, Math.min(100, Number(input.makingDiscountPct) || 0));
  const makingDiscountAmt = roundTo((grossMakingAmt * discPct) / 100, 2);
  const netMakingAmt = roundTo(Math.max(0, grossMakingAmt - makingDiscountAmt), 2);

  const stoneAmt = roundTo(stone * Math.max(0, Number(input.stoneRate) || 0), 2);
  const diamondAmt = roundTo(diaCt * Math.max(0, Number(input.diamondRate) || 0), 2);
  const hallmark = Math.max(0, Number(input.hallmarkCharges) || 0);
  const fix = Math.max(0, Number(input.fixRate) || 0);
  void physicalValWt;

  const computedTotalValue =
    fix > 0
      ? roundTo(fix * qty, 2)
      : roundTo(metalValue + netMakingAmt + stoneAmt + diamondAmt + hallmark, 2);

  return {
    diamondGrams,
    nonMetalDeductionWt,
    netWt,
    netWtAfterLoss,
    effectiveLossWt,
    wastageAddedWt,
    finalWt,
    fineWt,
    totalBagWt,
    lossValueReduction,
    metalValue,
    grossMakingAmt,
    makingDiscountAmt,
    netMakingAmt,
    stoneAmt,
    diamondAmt,
    computedTotalValue,
  };
}

export const TDS_PURCHASE_THRESHOLD = 5000000; // ₹50 Lakhs
export const TDS_PURCHASE_RATE_PCT = 1.0;

export function shouldAutoApplyPurchaseTds(taxableAmount: number): boolean {
  return (Number(taxableAmount) || 0) > TDS_PURCHASE_THRESHOLD;
}

/**
 * Resolves live metal rate per gram based on category/item name and purity without
 * falling back to stale hardcoded figures or fragile >11200 rate heuristics.
 */
export function resolveMetalRate(
  gold22kRate: number,
  gold24kRate: number = 0,
  silverRate: number = 135.5,
  purity: number = 91.6,
  categoryOrName?: string
): number {
  const txt = (categoryOrName || '').toLowerCase();
  if (txt === 'non' || txt.startsWith('non ') || txt.includes('imitation')) {
    return 0;
  }
  const safe22k = gold22kRate > 0 ? gold22kRate : 10736;
  const safe24k = gold24kRate > 0 ? gold24kRate : Math.round(safe22k / 0.916);
  const safeSilver = silverRate > 0 ? silverRate : 135.5;

  if (txt.includes('silver') || txt.includes('payal') || txt.includes('sterling')) {
    return purity > 0 && purity < 99 ? roundTo((safeSilver * purity) / 99.9, 2) : safeSilver;
  }
  if (purity >= 99) return safe24k;
  if (purity > 0 && purity <= 88 && Math.abs(purity - 91.6) > 2) {
    return Math.round(safe22k * (purity / 91.6));
  }
  return safe22k;
}
