import { useState, useEffect } from 'react';
import { bullionRatesService, BullionRateData } from '../services/bullionRatesService';

/**
 * Custom React hook for live bullion rate updates
 * Subscribes to the BullionRatesService singleton and triggers re-renders on rate ticks.
 */
export function useBullionRates(): {
  rates: BullionRateData;
  setCustomRates: (rate24k: number, silverRate: number, markupGold?: number, markupSilver?: number) => void;
  fetchLiveRates: (force?: boolean) => Promise<BullionRateData>;
  formatINR: (amount: number) => string;
} {
  const [rates, setRates] = useState<BullionRateData>(() => bullionRatesService.getRates());

  useEffect(() => {
    const unsubscribe = bullionRatesService.subscribe((updatedRates) => {
      setRates(updatedRates);
    });
    return () => unsubscribe();
  }, []);

  const setCustomRates = (rate24k: number, silverRate: number, markupGold = 0, markupSilver = 0) => {
    bullionRatesService.setCustomRates(rate24k, silverRate, markupGold, markupSilver);
  };

  const fetchLiveRates = (force = false) => {
    return bullionRatesService.fetchLiveRates(force);
  };

  const formatINR = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  return { rates, setCustomRates, fetchLiveRates, formatINR };
}
