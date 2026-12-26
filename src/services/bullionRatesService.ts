// Real-Time Bullion Rate Service for Swarna Jewellery ERP
// Handles live rate fetching via authorised APIs (/api/bullion-rates + public spot/FX),
// multi-karat conversions (24K, 22K, 20K, 18K, 14K + custom purities),
// transparent formula disclosure, stale fallback retention (NO fake synthetic jitter),
// manual override protection, and persistent rate history.

import { BullionRateHistoryRecord } from '../types/erp';
import { cloudService } from '../lib/supabase';
import { localDb } from '../db/database';
import { resolveActiveTenantId } from '../utils/tenantEngine';

export interface CustomPurityRate {
  name: string;
  purityPct: number;
  ratePerGm: number;
}

export interface BullionProviderConfig {
  provider: 'gold_api_fx' | 'custom_json_endpoint' | 'manual_board';
  customEndpointUrl?: string;
  importDutyPct: number; // Customs duty + AIDC + local MCX/IBJA basis spread (%)
  pollIntervalSeconds: number;
  autoRefreshEnabled: boolean;
}

export interface BullionRateData {
  // Gold Rates (INR / gram)
  gold24k: number; // 99.9% Fine Gold
  gold22k: number; // 91.6% Hallmark Gold
  gold20k: number; // 83.3% 20K Hallmark Gold
  gold18k: number; // 75.0% Diamond/Fashion Gold
  gold14k: number; // 58.5% Studded Gold
  gold24kTola: number; // 10g (Tola) Standard Bar
  gold22kTola: number; // 10g (22K) Standard Bar
  customPurities: CustomPurityRate[];

  // Silver Rates (INR)
  silver999: number; // Fine Silver (₹/gram)
  silver925: number; // Sterling Silver (₹/gram)
  silverKg: number; // Silver Bar (₹/Kg)

  // Market Trends & Analytics
  gold24kChange: number;
  gold24kChangePct: number;
  silverChange: number;
  silverChangePct: number;
  gold24kHigh: number;
  gold24kLow: number;
  silverHigh: number;
  silverLow: number;

  // Metadata & Genuine Health Status
  lastUpdated: string;
  lastUpdatedIso: string;
  source:
    | 'All India Bullion (Live)'
    | 'Live Market API'
    | 'MCX / IBJA Spot'
    | 'Showroom Locked'
    | 'Custom Board Rate'
    | 'Cached Last Live Rate (Stale)';
  providerName?: string;
  conversionFormula?: string;
  isLive: boolean;
  isStale?: boolean;
  isLoading?: boolean;
  isManualOverride?: boolean;
  error?: string | null;
  usdInrRate?: number;
  spotXauUsd?: number;
  spotXagUsd?: number;

  // Showroom Customization
  showroomMarkupGold: number;
  showroomMarkupSilver: number;
  isLocked: boolean;
  providerConfig: BullionProviderConfig;
}

const STORAGE_KEY_BASE = 'swarna_bullion_rates_v4';
const USD_INR_DEFAULT = 86.5;
const GRAMS_PER_TROY_OZ = 31.1034768;

const DEFAULT_CUSTOM_PURITIES: CustomPurityRate[] = [
  { name: '23K Sovereign (958)', purityPct: 95.8, ratePerGm: 0 },
  { name: '20K Hallmarked (833)', purityPct: 83.3, ratePerGm: 0 },
  { name: '9K Dailywear (375)', purityPct: 37.5, ratePerGm: 0 },
];

const DEFAULT_PROVIDER_CONFIG: BullionProviderConfig = {
  provider: 'gold_api_fx',
  customEndpointUrl: '',
  importDutyPct: 6.5,
  pollIntervalSeconds: 60,
  autoRefreshEnabled: true,
};

function computeRatesWithFormula(
  base24k: number,
  baseSilver999: number,
  markupGold: number = 0,
  markupSilver: number = 0,
  customPurityDefs: CustomPurityRate[] = DEFAULT_CUSTOM_PURITIES
) {
  const g24 = Math.round(base24k + markupGold);
  const g22 = Math.round(g24 * 0.916);
  const g20 = Math.round(g24 * 0.833);
  const g18 = Math.round(g24 * 0.75);
  const g14 = Math.round(g24 * 0.585);
  const g24Tola = g24 * 10;
  const g22Tola = g22 * 10;

  const sil999 = Math.round((baseSilver999 + markupSilver) * 10) / 10;
  const sil925 = Math.round(sil999 * 0.925 * 10) / 10;
  const silKg = Math.round(sil999 * 1000);

  const customPurities = customPurityDefs.map((cp) => ({
    ...cp,
    ratePerGm: Math.round((g24 * cp.purityPct) / 100),
  }));

  return {
    gold24k: g24,
    gold22k: g22,
    gold20k: g20,
    gold18k: g18,
    gold14k: g14,
    gold24kTola: g24Tola,
    gold22kTola: g22Tola,
    silver999: sil999,
    silver925: sil925,
    silverKg: silKg,
    customPurities,
  };
}

export function calculateAllKaratRates(
  base24k: number,
  baseSilver999: number,
  markupGold: number = 0,
  markupSilver: number = 0,
  customPurityDefs?: CustomPurityRate[]
) {
  return computeRatesWithFormula(base24k, baseSilver999, markupGold, markupSilver, customPurityDefs);
}

const initialComputed = computeRatesWithFormula(11560, 135.5, 0, 0, DEFAULT_CUSTOM_PURITIES);

const DEFAULT_RATES: BullionRateData = {
  ...initialComputed,
  gold24kChange: 0,
  gold24kChangePct: 0,
  silverChange: 0,
  silverChangePct: 0,
  gold24kHigh: initialComputed.gold24k,
  gold24kLow: initialComputed.gold24k,
  silverHigh: initialComputed.silver999,
  silverLow: initialComputed.silver999,
  usdInrRate: USD_INR_DEFAULT,
  lastUpdated: new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }),
  lastUpdatedIso: new Date().toISOString(),
  source: 'Cached Last Live Rate (Stale)',
  providerName: 'Initialized Baseline (Awaiting First Live Sync)',
  conversionFormula: '22K = round(24K × 91.6%), 20K = round(24K × 83.3%), 18K = round(24K × 75.0%)',
  isLive: false,
  isStale: true,
  isManualOverride: false,
  error: null,
  showroomMarkupGold: 0,
  showroomMarkupSilver: 0,
  isLocked: false,
  providerConfig: { ...DEFAULT_PROVIDER_CONFIG },
};

class BullionRatesService {
  private currentRates: BullionRateData;
  private listeners: ((rates: BullionRateData) => void)[] = [];
  private pollInterval: number | null = null;

  constructor() {
    this.currentRates = this.loadFromStorage();
  }

  private getStorageKey(): string {
    return `${STORAGE_KEY_BASE}_${resolveActiveTenantId()}`;
  }

  private loadFromStorage(): BullionRateData {
    try {
      if (typeof localStorage === 'undefined') return { ...DEFAULT_RATES };
      const stored =
        localStorage.getItem(this.getStorageKey()) || localStorage.getItem(STORAGE_KEY_BASE);
      if (stored) {
        const parsed = JSON.parse(stored);
        const derived = computeRatesWithFormula(
          Number(parsed.gold24k || DEFAULT_RATES.gold24k) - (Number(parsed.showroomMarkupGold) || 0),
          Number(parsed.silver999 || DEFAULT_RATES.silver999) - (Number(parsed.showroomMarkupSilver) || 0),
          Number(parsed.showroomMarkupGold) || 0,
          Number(parsed.showroomMarkupSilver) || 0,
          Array.isArray(parsed.customPurities) ? parsed.customPurities : DEFAULT_CUSTOM_PURITIES
        );
        return {
          ...DEFAULT_RATES,
          ...parsed,
          ...derived,
          providerConfig: { ...DEFAULT_PROVIDER_CONFIG, ...(parsed.providerConfig || {}) },
        };
      }
    } catch (e) {
      console.warn('Could not parse stored bullion rates, using defaults', e);
    }
    return { ...DEFAULT_RATES };
  }

  private saveToStorage(rates: BullionRateData) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(this.getStorageKey(), JSON.stringify(rates));
        localStorage.setItem(STORAGE_KEY_BASE, JSON.stringify(rates));
      }
    } catch (e) {
      console.warn('Could not save bullion rates to storage', e);
    }
  }

  private appendHistorySnapshot(rates: BullionRateData, isManual = false) {
    const tenantId = resolveActiveTenantId();
    const snap: BullionRateHistoryRecord = {
      id: `rate-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tenant_id: tenantId,
      provider: rates.providerName || rates.source,
      gold_24k: rates.gold24k,
      gold_22k: rates.gold22k,
      gold_20k: rates.gold20k,
      gold_18k: rates.gold18k,
      gold_14k: rates.gold14k,
      silver_999: rates.silver999,
      silver_925: rates.silver925,
      spot_xau_usd: rates.spotXauUsd,
      usd_inr: rates.usdInrRate,
      is_live: rates.isLive,
      is_manual: isManual,
      formula_meta: rates.conversionFormula ? { formula: rates.conversionFormula } : undefined,
      fetched_at: rates.lastUpdatedIso || new Date().toISOString(),
    };
    const prev = localDb.getTable<BullionRateHistoryRecord[]>('erp_bullion_rate_history', [], tenantId);
    localDb.saveTable('erp_bullion_rate_history', [snap, ...prev].slice(0, 60), tenantId);
    cloudService.saveBullionRateSnapshot(snap, tenantId);
  }

  public getRateHistory(): BullionRateHistoryRecord[] {
    const tenantId = resolveActiveTenantId();
    return localDb.getTable<BullionRateHistoryRecord[]>('erp_bullion_rate_history', [], tenantId);
  }

  public subscribe(listener: (rates: BullionRateData) => void): () => void {
    this.listeners.push(listener);
    listener(this.currentRates);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l({ ...this.currentRates }));
  }

  public getRates(): BullionRateData {
    return { ...this.currentRates };
  }

  public updateProviderConfig(partial: Partial<BullionProviderConfig>): BullionRateData {
    this.currentRates = {
      ...this.currentRates,
      providerConfig: { ...this.currentRates.providerConfig, ...partial },
    };
    this.saveToStorage(this.currentRates);
    this.notify();
    return this.currentRates;
  }

  public setCustomPurities(purities: CustomPurityRate[]): BullionRateData {
    const raw24k = this.currentRates.gold24k - this.currentRates.showroomMarkupGold;
    const rawSil = this.currentRates.silver999 - this.currentRates.showroomMarkupSilver;
    const derived = computeRatesWithFormula(
      raw24k,
      rawSil,
      this.currentRates.showroomMarkupGold,
      this.currentRates.showroomMarkupSilver,
      purities
    );
    this.currentRates = { ...this.currentRates, ...derived };
    this.saveToStorage(this.currentRates);
    this.notify();
    return this.currentRates;
  }

  /**
   * Fetches genuine live spot + FX rates via /api/bullion-rates (or direct permitted JSON APIs).
   * Never fabricates synthetic prices: on failure, marks isStale: true & retains last known real rate.
   * Respects both `isLocked` and `isManualOverride` unless `allowOverwriteManual = true`.
   */
  public async fetchLiveRates(
    force: boolean = false,
    allowOverwriteManual: boolean = false
  ): Promise<BullionRateData> {
    if (this.currentRates.isLocked && !force) {
      return this.currentRates;
    }
    if (this.currentRates.isManualOverride && !allowOverwriteManual) {
      return this.currentRates;
    }
    if (this.currentRates.providerConfig.provider === 'manual_board' && !allowOverwriteManual) {
      return this.currentRates;
    }

    const dutyPct = this.currentRates.providerConfig.importDutyPct ?? 6.5;
    const prev24k = this.currentRates.gold24k;
    const prevSil = this.currentRates.silver999;

    let fetched24k = 0;
    let fetchedSil = 0;
    let spotXauUsd: number | undefined;
    let spotXagUsd: number | undefined;
    let usdInrRate: number | undefined;
    let providerLabel = '';
    let formulaText = '';

    // 1. Custom authorized endpoint if configured
    if (
      this.currentRates.providerConfig.provider === 'custom_json_endpoint' &&
      this.currentRates.providerConfig.customEndpointUrl?.trim()
    ) {
      try {
        const res = await fetch(this.currentRates.providerConfig.customEndpointUrl.trim(), {
          signal: AbortSignal.timeout(4500),
        });
        if (res.ok) {
          const j: any = await res.json();
          const g = Number(j?.gold24k || j?.gold_24k || j?.price_gram_24k);
          const s = Number(j?.silver999 || j?.silver_999);
          if (g > 1000) {
            fetched24k = Math.round(g);
            fetchedSil = s > 10 ? Math.round(s * 10) / 10 : prevSil;
            providerLabel = 'Authorized Custom Feed';
            formulaText = `Direct Authorized Feed (${fetched24k} INR/g)`;
          }
        }
      } catch {
        // Fall through to standard endpoint below
      }
    }

    // 2. Try first-party Vercel proxy endpoint /api/bullion-rates
    if (fetched24k <= 0) {
      try {
        const apiUrl = `/api/bullion-rates?provider=${encodeURIComponent(
          this.currentRates.providerConfig.provider
        )}&importDutyPct=${encodeURIComponent(String(dutyPct))}`;
        const proxyRes = await fetch(apiUrl, { signal: AbortSignal.timeout(4500) });
        if (proxyRes.ok) {
          const j: any = await proxyRes.json();
          if (j?.ok && Number(j.gold24k) > 1000) {
            fetched24k = Number(j.gold24k);
            fetchedSil = Number(j.silver999) > 5 ? Number(j.silver999) : prevSil;
            spotXauUsd = j.spotXauUsd;
            spotXagUsd = j.spotXagUsd;
            usdInrRate = j.usdInrRate;
            providerLabel = j.provider || 'All India Bullion Proxy';
            formulaText = j.conversionFormula;
          }
        }
      } catch {
        // On plain vite dev where /api isn't mounted, fall back directly to permitted CORS JSON APIs
      }
    }

    // 3. Direct permitted CORS JSON APIs (gold-api.com + open.er-api.com)
    if (fetched24k <= 0) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4500);
        const [goldRes, silverRes, fxRes] = await Promise.allSettled([
          fetch('https://api.gold-api.com/price/XAU', { signal: controller.signal }),
          fetch('https://api.gold-api.com/price/XAG', { signal: controller.signal }),
          fetch('https://open.er-api.com/v6/latest/USD', { signal: controller.signal }),
        ]);
        clearTimeout(timeoutId);

        let rawXau = 0;
        let rawXag = 0;
        let fxInr = 0;
        if (goldRes.status === 'fulfilled' && goldRes.value.ok) {
          const gj: any = await goldRes.value.json();
          rawXau = Number(gj?.price || gj?.price_gram_24k) || 0;
        }
        if (silverRes.status === 'fulfilled' && silverRes.value.ok) {
          const sj: any = await silverRes.value.json();
          rawXag = Number(sj?.price || sj?.price_gram_24k) || 0;
        }
        if (fxRes.status === 'fulfilled' && fxRes.value.ok) {
          const fxj: any = await fxRes.value.json();
          fxInr = Number(fxj?.rates?.INR) || 0;
        }

        if (rawXau > 1000 && fxInr > 30) {
          const mult = 1 + dutyPct / 100;
          fetched24k = Math.round((rawXau / GRAMS_PER_TROY_OZ) * fxInr * mult);
          fetchedSil =
            rawXag > 5
              ? Math.round(((rawXag / GRAMS_PER_TROY_OZ) * fxInr * mult) * 10) / 10
              : prevSil;
          spotXauUsd = Number(rawXau.toFixed(2));
          spotXagUsd = rawXag > 0 ? Number(rawXag.toFixed(2)) : undefined;
          usdInrRate = Number(fxInr.toFixed(2));
          providerLabel = 'gold-api.com Spot + Open ER-API FX';
          formulaText = `(${rawXau.toFixed(2)} $/oz ÷ ${GRAMS_PER_TROY_OZ}) × ${fxInr.toFixed(2)} × ${mult.toFixed(4)} = ₹${fetched24k}/g`;
        }
      } catch {
        // Handled cleanly below without fabricated jitter
      }
    }

    if (fetched24k > 1000) {
      const derived = computeRatesWithFormula(
        fetched24k,
        fetchedSil,
        this.currentRates.showroomMarkupGold,
        this.currentRates.showroomMarkupSilver,
        this.currentRates.customPurities
      );
      const diffGold = Number((derived.gold24k - prev24k).toFixed(1));
      const diffSil = Number((derived.silver999 - prevSil).toFixed(2));
      const nowIso = new Date().toISOString();

      this.currentRates = {
        ...this.currentRates,
        ...derived,
        gold24kChange: prev24k > 0 ? diffGold : 0,
        gold24kChangePct: prev24k > 0 ? Number(((diffGold / prev24k) * 100).toFixed(2)) : 0,
        silverChange: prevSil > 0 ? diffSil : 0,
        silverChangePct: prevSil > 0 ? Number(((diffSil / prevSil) * 100).toFixed(2)) : 0,
        gold24kHigh: Math.max(this.currentRates.gold24kHigh || derived.gold24k, derived.gold24k),
        gold24kLow:
          this.currentRates.gold24kLow > 0
            ? Math.min(this.currentRates.gold24kLow, derived.gold24k)
            : derived.gold24k,
        silverHigh: Math.max(this.currentRates.silverHigh || derived.silver999, derived.silver999),
        silverLow:
          this.currentRates.silverLow > 0
            ? Math.min(this.currentRates.silverLow, derived.silver999)
            : derived.silver999,
        usdInrRate,
        spotXauUsd,
        spotXagUsd,
        lastUpdated: new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        lastUpdatedIso: nowIso,
        source: 'All India Bullion (Live)',
        providerName: providerLabel,
        conversionFormula: formulaText,
        isLive: true,
        isStale: false,
        isManualOverride: false,
        error: null,
      };

      this.saveToStorage(this.currentRates);
      this.appendHistorySnapshot(this.currentRates, false);
      this.notify();
      return this.currentRates;
    }

    // Provider downtime graceful handling: Retain last real retrieved rates & mark stale explicitly
    this.currentRates = {
      ...this.currentRates,
      isLive: false,
      isStale: true,
      source: this.currentRates.isManualOverride
        ? 'Custom Board Rate'
        : 'Cached Last Live Rate (Stale)',
      error:
        'Live bullion feed temporarily unreachable. Retaining last retrieved rate with Stale indicator.',
    };
    this.saveToStorage(this.currentRates);
    this.notify();
    return this.currentRates;
  }

  /**
   * Manually sets showroom rates & locks against silent live overwrite (isManualOverride: true).
   */
  public setCustomRates(
    rate24k: number,
    silverRate: number,
    markupGold: number = 0,
    markupSilver: number = 0
  ): BullionRateData {
    const derived = computeRatesWithFormula(
      rate24k,
      silverRate,
      markupGold,
      markupSilver,
      this.currentRates.customPurities
    );
    const nowIso = new Date().toISOString();

    this.currentRates = {
      ...this.currentRates,
      ...derived,
      showroomMarkupGold: markupGold,
      showroomMarkupSilver: markupSilver,
      source: 'Custom Board Rate',
      providerName: 'Manual Showroom Board Override',
      conversionFormula: `Manual 24K ₹${rate24k}/g → 22K (${derived.gold22k}), 20K (${derived.gold20k}), 18K (${derived.gold18k})`,
      isLive: false,
      isStale: false,
      isManualOverride: true,
      error: null,
      lastUpdated: new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
      lastUpdatedIso: nowIso,
    };

    this.saveToStorage(this.currentRates);
    this.appendHistorySnapshot(this.currentRates, true);
    this.notify();
    return this.currentRates;
  }

  public resumeLiveFeed(): Promise<BullionRateData> {
    this.currentRates = {
      ...this.currentRates,
      isManualOverride: false,
      isLocked: false,
    };
    this.saveToStorage(this.currentRates);
    return this.fetchLiveRates(true, true);
  }

  public setShowroomMarkup(markupGold: number, markupSilver: number): BullionRateData {
    const raw24k = this.currentRates.gold24k - this.currentRates.showroomMarkupGold;
    const rawSil = this.currentRates.silver999 - this.currentRates.showroomMarkupSilver;
    const derived = computeRatesWithFormula(
      raw24k,
      rawSil,
      markupGold,
      markupSilver,
      this.currentRates.customPurities
    );

    this.currentRates = {
      ...this.currentRates,
      ...derived,
      showroomMarkupGold: markupGold,
      showroomMarkupSilver: markupSilver,
    };

    this.saveToStorage(this.currentRates);
    this.notify();
    return this.currentRates;
  }

  public toggleLock(locked?: boolean): BullionRateData {
    const newLockState = locked !== undefined ? locked : !this.currentRates.isLocked;
    this.currentRates = {
      ...this.currentRates,
      isLocked: newLockState,
      source: newLockState ? 'Showroom Locked' : this.currentRates.source,
    };
    this.saveToStorage(this.currentRates);
    this.notify();
    return this.currentRates;
  }

  public startPolling(intervalSeconds: number = 60) {
    if (this.pollInterval) clearInterval(this.pollInterval);
    this.fetchLiveRates();
    if (typeof window !== 'undefined') {
      this.pollInterval = window.setInterval(() => {
        if (this.currentRates.providerConfig.autoRefreshEnabled) {
          this.fetchLiveRates();
        }
      }, intervalSeconds * 1000);
    }
  }

  public stopPolling() {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
  }
}

export const bullionRatesService = new BullionRatesService();
