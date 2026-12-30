/**
 * Swarna Jewellery ERP - Master System Configuration
 */

export const APP_CONFIG = {
  name: 'Swarna Jewellery ERP',
  shortName: 'Swarna ERP',
  version: '3.0.0-Enterprise',
  buildDate: '2026-11-28',
  companyName: 'Swarna ERP Demo Jewellers',
  headquarters: 'Zaveri Bazaar, Mumbai, Maharashtra',
  huidLicense: 'HM-916-MH-4421',
  supportPhone: '+91 97672 11065',
  supportHelpline: '8796940259',
  defaultBranch: 'Mumbai Flagship',
  branches: [
    { id: 'mumbai', label: 'Mumbai Flagship (HM-916-MH-4421)', city: 'Mumbai', code: 'MUM-01' },
    { id: 'pune', label: 'Pune Camp (HM-916-PN-1102)', city: 'Pune', code: 'PUN-02' },
    { id: 'thane', label: 'Thane West Luxury (HM-916-TH-8833)', city: 'Thane', code: 'THN-03' },
  ],
  theme: {
    primaryBurgundy: '#97144d',
    deepBurgundy: '#800f40',
    lightBurgundy: '#ab1756',
    goldAccent: '#d4af37',
    goldGlow: '#f3c64f',
  },
  goldPurites: [
    { label: '24K (99.9% Fine)', purity: 99.9, defaultMaking: 450 },
    { label: '22K (91.6% Hallmark)', purity: 91.6, defaultMaking: 550 },
    { label: '18K (75.0% Diamond Mount)', purity: 75.0, defaultMaking: 650 },
    { label: '14K (58.5% Daily Wear)', purity: 58.5, defaultMaking: 700 },
  ],
  silverPurites: [
    { label: 'Fine Silver (99.9%)', purity: 99.9 },
    { label: 'Sterling Silver (92.5%)', purity: 92.5 },
  ],
  taxRates: {
    gstGoldPercent: 3.0,
    gstSilverPercent: 3.0,
    makingGstPercent: 5.0,
    hallmarkingFeePerPiece: 45.0,
  },
} as const;
