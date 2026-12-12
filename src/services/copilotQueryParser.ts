/**
 * Smart Natural-Language Query Parser & Typo/Grammar Normalizer for Swarna AI Copilot v2
 * Normalizes imperfect English/Hinglish/Marathi queries without mutating proper nouns or dates.
 */

const EXACT_ALIAS_MAP: Record<string, string> = {
  bday: 'birthday',
  bdays: 'birthday',
  bithday: 'birthday',
  birthdy: 'birthday',
  brthday: 'birthday',
  birtday: 'birthday',
  birhtday: 'birthday',
  birthdays: 'birthday',
  janmdin: 'birthday',
  aniversary: 'anniversary',
  anivrsary: 'anniversary',
  annivesary: 'anniversary',
  annivrsry: 'anniversary',
  anniversarys: 'anniversary',
  anniversaries: 'anniversary',
  salgirah: 'anniversary',
  todays: 'today',
  tody: 'today',
  toady: 'today',
  todya: 'today',
  tday: 'today',
  todayss: 'today',
  aaj: 'today',
  yestrday: 'yesterday',
  yeasterday: 'yesterday',
  ystrday: 'yesterday',
  yestarday: 'yesterday',
  upcomming: 'upcoming',
  upcomng: 'upcoming',
  upcomin: 'upcoming',
  comming: 'upcoming',
  custmer: 'customer',
  custmers: 'customer',
  customr: 'customer',
  customrs: 'customer',
  custmor: 'customer',
  coustomer: 'customer',
  coustomers: 'customer',
  customers: 'customer',
  recevble: 'receivable',
  recivable: 'receivable',
  receivble: 'receivable',
  receivables: 'receivable',
  receviable: 'receivable',
  recievable: 'receivable',
  outstnding: 'outstanding',
  outstandng: 'outstanding',
  outstading: 'outstanding',
  pendng: 'pending',
  panding: 'pending',
  paymnt: 'payment',
  payemnt: 'payment',
  payments: 'payment',
  bhisi: 'bhishi',
  bishi: 'bhishi',
  bhishee: 'bhishi',
  bhisii: 'bhishi',
  bhishe: 'bhishi',
  scheem: 'scheme',
  schme: 'scheme',
  installmnt: 'installment',
  instalment: 'installment',
  karigr: 'karagir',
  karigrs: 'karagir',
  karigar: 'karagir',
  karigars: 'karagir',
  kaarigar: 'karagir',
  karagar: 'karagir',
  karagirs: 'karagir',
  karigir: 'karagir',
  gathrd: 'collected',
  gathred: 'collected',
  gathered: 'collected',
  gatherd: 'collected',
  gather: 'collected',
  colleced: 'collected',
  colected: 'collected',
  collecion: 'collection',
  collectn: 'collection',
  sals: 'sales',
  sail: 'sales',
  bikri: 'sales',
  vikri: 'sales',
  mumba: 'mumbai',
  muba: 'mumbai',
  mumb: 'mumbai',
  mubai: 'mumbai',
  mumabi: 'mumbai',
  mum: 'mumbai',
  pun: 'pune',
  pne: 'pune',
  poona: 'pune',
  thana: 'thane',
  thanee: 'thane',
  thne: 'thane',
  thn: 'thane',
  kitne: 'how many',
  mny: 'many',
  mnay: 'many',
  meny: 'many',
  hw: 'how',
  wht: 'what',
  whre: 'where',
  frm: 'from',
  r: 'are',
  cnt: 'count',
  countt: 'count',
  cunt: 'count',
  totl: 'total',
  tatal: 'total',
  ordr: 'order',
  ordrs: 'order',
  orders: 'order',
  brnch: 'branch',
  braches: 'branches',
  branchs: 'branches',
  branches: 'branches',
  calender: 'calendar',
  whos: 'whose',
  whoz: 'whose',
  iz: 'is',
  hav: 'have',
  pls: 'please',
  plz: 'please',
  shw: 'show',
  giv: 'give',
  monh: 'month',
  mnth: 'month',
  moth: 'month',
  balnce: 'balance',
  balence: 'balance',
  balances: 'balance',
  amnt: 'amount',
  amt: 'amount',
};

const FUZZY_CANONICAL_TERMS = [
  'birthday',
  'anniversary',
  'today',
  'yesterday',
  'upcoming',
  'customer',
  'receivable',
  'outstanding',
  'pending',
  'payment',
  'bhishi',
  'installment',
  'karagir',
  'collected',
  'collection',
  'sales',
  'mumbai',
  'pune',
  'thane',
  'branch',
  'compare',
  'balance',
  'catalogue',
  'inventory',
];

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = Math.min(prev, dp[j], dp[j - 1]) + 1;
      }
      prev = temp;
    }
  }
  return dp[n];
}

/**
 * Corrects spelling mistakes & broken token variations internally while keeping digits/dates/names intact.
 */
export function normalizeCopilotQuery(rawText: string): string {
  const cleaned = (rawText || '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[?!,;]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return '';

  return cleaned
    .split(' ')
    .map((tok) => {
      if (EXACT_ALIAS_MAP[tok]) return EXACT_ALIAS_MAP[tok];
      // Do not fuzzy-rewrite short tokens, numeric expressions, tags, or dates
      if (tok.length < 5 || /\d/.test(tok) || FUZZY_CANONICAL_TERMS.includes(tok)) {
        return tok;
      }
      const maxDist = tok.length >= 7 ? 2 : 1;
      const tokAlt = tok.length >= 6 && tok.endsWith('s') ? tok.slice(0, -1) : tok;
      let bestTerm = tok;
      let bestDist = maxDist + 1;
      for (const candidate of FUZZY_CANONICAL_TERMS) {
        const d1 =
          Math.abs(candidate.length - tok.length) <= maxDist
            ? levenshteinDistance(tok, candidate)
            : maxDist + 1;
        const d2 =
          tokAlt !== tok && Math.abs(candidate.length - tokAlt.length) <= maxDist
            ? levenshteinDistance(tokAlt, candidate)
            : maxDist + 1;
        const d = Math.min(d1, d2);
        if (d < bestDist) {
          bestDist = d;
          bestTerm = candidate;
        }
      }
      return bestDist <= maxDist ? bestTerm : tok;
    })
    .join(' ');
}

export interface ParsedDateScope {
  mode: 'today' | 'yesterday' | 'this_month' | 'this_week' | 'specific_date' | 'all';
  targetDate?: string; // YYYY-MM-DD when mode is today/yesterday/specific_date
  monthPrefix?: string; // YYYY-MM when mode is this_month
  label: string;
}

const MONTH_INDEX: Record<string, string> = {
  jan: '01', january: '01',
  feb: '02', february: '02',
  mar: '03', march: '03',
  apr: '04', april: '04',
  may: '05',
  jun: '06', june: '06',
  jul: '07', july: '07',
  aug: '08', august: '08',
  sep: '09', sept: '09', september: '09',
  oct: '10', october: '10',
  nov: '11', november: '11',
  dec: '12', december: '12',
};

export function toLocalIsoDate(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function extractDateScopeFromQuery(rawText: string, normalizedText?: string): ParsedDateScope {
  const norm = normalizedText || normalizeCopilotQuery(rawText);
  const now = new Date();
  const todayIso = toLocalIsoDate(now);
  const yesterdayObj = new Date(now);
  yesterdayObj.setDate(now.getDate() - 1);
  const yesterdayIso = toLocalIsoDate(yesterdayObj);

  // 1. Explicit YYYY-MM-DD
  const isoMatch = rawText.match(/\b(20\d{2})[-/](0?[1-9]|1[0-2])[-/](0?[1-9]|[12]\d|3[01])\b/);
  if (isoMatch) {
    const dt = `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
    return { mode: 'specific_date', targetDate: dt, label: dt };
  }

  // 2. Explicit DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = rawText.match(/\b(0?[1-9]|[12]\d|3[01])[-/](0?[1-9]|1[0-2])[-/]((?:20)?\d{2})\b/);
  if (dmyMatch) {
    const yr = dmyMatch[3].length === 2 ? `20${dmyMatch[3]}` : dmyMatch[3];
    const dt = `${yr}-${dmyMatch[2].padStart(2, '0')}-${dmyMatch[1].padStart(2, '0')}`;
    return { mode: 'specific_date', targetDate: dt, label: dt };
  }

  // 3. Explicit Month-Day like "27 aug 2026" or "aug 27 2026" or "27 aug"
  const monthRegex = Object.keys(MONTH_INDEX).join('|');
  const dMonY = rawText.toLowerCase().match(new RegExp(`\\b(0?[1-9]|[12]\\d|3[01])(?:st|nd|rd|th)?\\s+(${monthRegex})(?:\\s+(20\\d{2}))?\\b`));
  if (dMonY) {
    const yr = dMonY[3] || String(now.getFullYear());
    const mm = MONTH_INDEX[dMonY[2]];
    const dd = dMonY[1].padStart(2, '0');
    const dt = `${yr}-${mm}-${dd}`;
    return { mode: 'specific_date', targetDate: dt, label: dt };
  }
  const monDY = rawText.toLowerCase().match(new RegExp(`\\b(${monthRegex})\\s+(0?[1-9]|[12]\\d|3[01])(?:st|nd|rd|th)?(?:,?\\s+(20\\d{2}))?\\b`));
  if (monDY) {
    const yr = monDY[3] || String(now.getFullYear());
    const mm = MONTH_INDEX[monDY[1]];
    const dd = monDY[2].padStart(2, '0');
    const dt = `${yr}-${mm}-${dd}`;
    return { mode: 'specific_date', targetDate: dt, label: dt };
  }

  // 4. Relative phrases
  if (/\byesterday\b/.test(norm)) {
    return { mode: 'yesterday', targetDate: yesterdayIso, label: `Yesterday (${yesterdayIso})` };
  }
  if (/\bthis month\b|\bcurrent month\b|\bmonthly\b|\bmonth\b/.test(norm)) {
    return {
      mode: 'this_month',
      monthPrefix: todayIso.slice(0, 7),
      label: `This Month (${now.toLocaleString('en-US', { month: 'short', year: 'numeric' })})`,
    };
  }
  if (/\bthis week\b|\bweek\b/.test(norm)) {
    return { mode: 'this_week', targetDate: todayIso, label: 'This Week' };
  }
  if (/\btoday\b/.test(norm)) {
    return { mode: 'today', targetDate: todayIso, label: `Today (${todayIso})` };
  }

  return { mode: 'today', targetDate: todayIso, label: `Today (${todayIso})` };
}
