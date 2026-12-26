/**
 * Vercel Node.js Function: /api/bullion-rates
 * Queries permitted public JSON bullion & FX endpoints (or user-configured licensed endpoint)
 * and computes transparent landed Indian bullion prices (INR/g) without fabricating rates.
 */

const DEFAULT_SPOT_TIMEOUT_MS = 5000;
const GRAMS_PER_TROY_OZ = 31.1034768;

export interface LiveBullionApiResponse {
  ok: boolean;
  provider: string;
  gold24k?: number;
  silver999?: number;
  spotXauUsd?: number;
  spotXagUsd?: number;
  usdInrRate?: number;
  importDutyPct: number;
  conversionFormula: string;
  fetchedAtIso: string;
  error?: string;
}

export async function GET(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const provider = url.searchParams.get('provider') || 'gold_api_fx';
  const dutyParam = parseFloat(url.searchParams.get('importDutyPct') || '6.5');
  const importDutyPct = Number.isFinite(dutyParam) ? Math.max(0, Math.min(25, dutyParam)) : 6.5;
  const fetchedAtIso = new Date().toISOString();

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), DEFAULT_SPOT_TIMEOUT_MS);

    let spotXauUsd = 0;
    let spotXagUsd = 0;
    let usdInrRate = 0;
    let resolvedProvider = 'gold-api.com + open.er-api.com';

    if (provider === 'metals_api_env' && process.env.GOLDAPI_KEY) {
      const headers = { 'x-access-token': process.env.GOLDAPI_KEY };
      const [gRes, sRes, fxRes] = await Promise.allSettled([
        fetch('https://www.goldapi.io/api/XAU/USD', { headers, signal: controller.signal }),
        fetch('https://www.goldapi.io/api/XAG/USD', { headers, signal: controller.signal }),
        fetch('https://open.er-api.com/v6/latest/USD', { signal: controller.signal }),
      ]);
      if (gRes.status === 'fulfilled' && gRes.value.ok) {
        const j: any = await gRes.value.json();
        spotXauUsd = Number(j?.price) || 0;
      }
      if (sRes.status === 'fulfilled' && sRes.value.ok) {
        const j: any = await sRes.value.json();
        spotXagUsd = Number(j?.price) || 0;
      }
      if (fxRes.status === 'fulfilled' && fxRes.value.ok) {
        const j: any = await fxRes.value.json();
        usdInrRate = Number(j?.rates?.INR) || 0;
      }
      resolvedProvider = 'GoldAPI.io + Open ER-API';
    } else {
      const [gRes, sRes, fxRes] = await Promise.allSettled([
        fetch('https://api.gold-api.com/price/XAU', { signal: controller.signal }),
        fetch('https://api.gold-api.com/price/XAG', { signal: controller.signal }),
        fetch('https://open.er-api.com/v6/latest/USD', { signal: controller.signal }),
      ]);
      if (gRes.status === 'fulfilled' && gRes.value.ok) {
        const j: any = await gRes.value.json();
        spotXauUsd = Number(j?.price || j?.price_gram_24k) || 0;
      }
      if (sRes.status === 'fulfilled' && sRes.value.ok) {
        const j: any = await sRes.value.json();
        spotXagUsd = Number(j?.price || j?.price_gram_24k) || 0;
      }
      if (fxRes.status === 'fulfilled' && fxRes.value.ok) {
        const j: any = await fxRes.value.json();
        usdInrRate = Number(j?.rates?.INR) || 0;
      }
    }

    clearTimeout(timer);

    if (spotXauUsd <= 500 || usdInrRate <= 30) {
      const payload: LiveBullionApiResponse = {
        ok: false,
        provider: resolvedProvider,
        importDutyPct,
        conversionFormula: `(XAU_USD / ${GRAMS_PER_TROY_OZ}) * USD_INR * (1 + ${importDutyPct}% duty/spread)`,
        fetchedAtIso,
        error: 'Live bullion or FX upstream feed unavailable or returned incomplete data.',
      };
      return Response.json(payload, { status: 503 });
    }

    const dutyMultiplier = 1 + importDutyPct / 100;
    const gold24k = Math.round((spotXauUsd / GRAMS_PER_TROY_OZ) * usdInrRate * dutyMultiplier);
    const silver999 =
      spotXagUsd > 5
        ? Math.round(((spotXagUsd / GRAMS_PER_TROY_OZ) * usdInrRate * dutyMultiplier) * 10) / 10
        : undefined;

    const payload: LiveBullionApiResponse = {
      ok: true,
      provider: resolvedProvider,
      gold24k,
      silver999,
      spotXauUsd: Number(spotXauUsd.toFixed(2)),
      spotXagUsd: spotXagUsd > 0 ? Number(spotXagUsd.toFixed(2)) : undefined,
      usdInrRate: Number(usdInrRate.toFixed(3)),
      importDutyPct,
      conversionFormula: `(${spotXauUsd.toFixed(2)} ÷ ${GRAMS_PER_TROY_OZ}) × ${usdInrRate.toFixed(2)} × ${dutyMultiplier.toFixed(4)} = ₹${gold24k}/g`,
      fetchedAtIso,
    };

    return Response.json(payload, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  } catch (err: any) {
    const payload: LiveBullionApiResponse = {
      ok: false,
      provider,
      importDutyPct,
      conversionFormula: `(XAU_USD / ${GRAMS_PER_TROY_OZ}) * USD_INR * (1 + ${importDutyPct}% duty/spread)`,
      fetchedAtIso,
      error: err?.message || 'Network timeout querying bullion rate feed.',
    };
    return Response.json(payload, { status: 503 });
  }
}
