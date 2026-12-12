import { getScopedStorageKey } from './tenantEngine';

export type SalesFieldSection = 'header' | 'line';
export type SalesFieldType = 'text' | 'number' | 'select' | 'date';

export interface SalesFieldDefinition {
  key: string;
  label: string;
  section: SalesFieldSection;
  fieldType: SalesFieldType;
  visible: boolean;
  mandatory: boolean;
  isBuiltIn: boolean;
  isCustom?: boolean;
  align?: 'left' | 'right' | 'center';
  placeholder?: string;
}

export interface SalesScreenConfiguration {
  profileName: string;
  userCode: string;
  updatedAt: string;
  headerFields: SalesFieldDefinition[];
  lineFields: SalesFieldDefinition[];
}

export const DEFAULT_SALES_HEADER_FIELDS: SalesFieldDefinition[] = [
  { key: 'bill_mode', label: 'Invoice Mode', section: 'header', fieldType: 'select', visible: true, mandatory: true, isBuiltIn: true },
  { key: 'customer', label: 'Customer Search', section: 'header', fieldType: 'text', visible: true, mandatory: true, isBuiltIn: true },
  { key: 'phone', label: 'Mobile No', section: 'header', fieldType: 'text', visible: true, mandatory: false, isBuiltIn: true },
  { key: 'customer_state', label: 'Supply State (GST)', section: 'header', fieldType: 'select', visible: true, mandatory: true, isBuiltIn: true },
  { key: 'invoice_meta', label: 'Invoice No & Date', section: 'header', fieldType: 'text', visible: true, mandatory: true, isBuiltIn: true },
  { key: 'salesman_name', label: 'Salesman Name', section: 'header', fieldType: 'text', visible: false, mandatory: false, isBuiltIn: true, placeholder: 'Counter Executive' },
  { key: 'customer_gstin', label: 'Customer GSTIN', section: 'header', fieldType: 'text', visible: false, mandatory: false, isBuiltIn: true, placeholder: '27AAAAA0000A1Z5' },
  { key: 'customer_pan', label: 'Customer PAN', section: 'header', fieldType: 'text', visible: false, mandatory: false, isBuiltIn: true, placeholder: 'ABCDE1234F' },
];

export const DEFAULT_SALES_LINE_FIELDS: SalesFieldDefinition[] = [
  { key: 'item_name', label: 'Item Description', section: 'line', fieldType: 'text', visible: true, mandatory: true, isBuiltIn: true, align: 'left' },
  { key: 'tag_no', label: 'Barcode Tag', section: 'line', fieldType: 'text', visible: false, mandatory: false, isBuiltIn: true, align: 'left' },
  { key: 'category', label: 'Category', section: 'line', fieldType: 'text', visible: false, mandatory: false, isBuiltIn: true, align: 'left' },
  { key: 'qty', label: 'Qty', section: 'line', fieldType: 'number', visible: true, mandatory: false, isBuiltIn: true, align: 'center' },
  { key: 'gross_wt', label: 'Gross (g)', section: 'line', fieldType: 'number', visible: true, mandatory: false, isBuiltIn: true, align: 'right' },
  { key: 'black_beats', label: 'Black Beads (g)', section: 'line', fieldType: 'number', visible: false, mandatory: false, isBuiltIn: true, align: 'right' },
  { key: 'stone_wt', label: 'Stone Wt (g)', section: 'line', fieldType: 'number', visible: false, mandatory: false, isBuiltIn: true, align: 'right' },
  { key: 'net_wt', label: 'Net (g)', section: 'line', fieldType: 'number', visible: true, mandatory: true, isBuiltIn: true, align: 'right' },
  { key: 'purity', label: 'Purity (%)', section: 'line', fieldType: 'number', visible: true, mandatory: false, isBuiltIn: true, align: 'center' },
  { key: 'rate', label: 'Rate/g', section: 'line', fieldType: 'number', visible: true, mandatory: true, isBuiltIn: true, align: 'right' },
  { key: 'making_per_gm', label: 'Making/g (₹)', section: 'line', fieldType: 'number', visible: false, mandatory: false, isBuiltIn: true, align: 'right' },
  { key: 'making_amt', label: 'Making (₹)', section: 'line', fieldType: 'number', visible: true, mandatory: false, isBuiltIn: true, align: 'right' },
  { key: 'hallmark_charges', label: 'Hallmark (₹)', section: 'line', fieldType: 'number', visible: false, mandatory: false, isBuiltIn: true, align: 'right' },
  { key: 'huid', label: 'HUID', section: 'line', fieldType: 'text', visible: false, mandatory: false, isBuiltIn: true, align: 'center' },
  { key: 'total_amt', label: 'Amount (₹)', section: 'line', fieldType: 'number', visible: true, mandatory: true, isBuiltIn: true, align: 'right' },
];

export function createDefaultSalesConfig(userCode = 'OWNER', profileName = 'Default Retail POS'): SalesScreenConfiguration {
  return {
    profileName,
    userCode,
    updatedAt: new Date().toISOString(),
    headerFields: DEFAULT_SALES_HEADER_FIELDS.map((f) => ({ ...f })),
    lineFields: DEFAULT_SALES_LINE_FIELDS.map((f) => ({ ...f })),
  };
}

/**
 * Toggles visibility while strictly enforcing protection on mandatory fields.
 */
export function toggleSalesFieldVisibility(
  fields: SalesFieldDefinition[],
  key: string
): SalesFieldDefinition[] {
  return fields.map((f) => {
    if (f.key !== key) return f;
    if (f.mandatory) {
      return { ...f, visible: true };
    }
    return { ...f, visible: !f.visible };
  });
}

/**
 * Removes an optional/custom field while strictly blocking removal of mandatory fields.
 */
export function removeSalesField(
  fields: SalesFieldDefinition[],
  key: string
): SalesFieldDefinition[] {
  const target = fields.find((f) => f.key === key);
  if (!target || target.mandatory) return fields;
  return fields.filter((f) => f.key !== key);
}

/**
 * Reorders fields via drag-and-drop indices.
 */
export function reorderSalesFields(
  fields: SalesFieldDefinition[],
  fromIdx: number,
  toIdx: number
): SalesFieldDefinition[] {
  if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= fields.length || toIdx >= fields.length) {
    return fields;
  }
  const next = [...fields];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}

/**
 * Adds a custom or previously-removed built-in sales field.
 */
export function addCustomSalesField(
  fields: SalesFieldDefinition[],
  opts: {
    label: string;
    section: SalesFieldSection;
    fieldType?: SalesFieldType;
    align?: 'left' | 'right' | 'center';
  }
): SalesFieldDefinition[] {
  const cleanLabel = opts.label.trim();
  if (!cleanLabel) return fields;
  const slug = cleanLabel
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  let key = `custom_${slug || 'field'}`;
  let suffix = 2;
  while (fields.some((f) => f.key === key)) {
    key = `custom_${slug || 'field'}_${suffix++}`;
  }
  const nextField: SalesFieldDefinition = {
    key,
    label: cleanLabel,
    section: opts.section,
    fieldType: opts.fieldType || 'text',
    visible: true,
    mandatory: false,
    isBuiltIn: false,
    isCustom: true,
    align: opts.align || (opts.fieldType === 'number' ? 'right' : 'left'),
    placeholder: cleanLabel,
  };
  return [...fields, nextField];
}

function getStorageKey(userCode: string): string {
  const safe = (userCode || 'OWNER').replace(/[^a-zA-Z0-9_-]/g, '_');
  return getScopedStorageKey(`SWARNA_SALES_CONFIG_${safe}`);
}

function getProfilesKey(userCode: string): string {
  const safe = (userCode || 'OWNER').replace(/[^a-zA-Z0-9_-]/g, '_');
  return getScopedStorageKey(`SWARNA_SALES_PROFILES_${safe}`);
}

/**
 * Ensures any mandatory built-in field stays present & visible if older configs are loaded.
 */
export function sanitizeSalesConfig(cfg: SalesScreenConfiguration, userCode: string): SalesScreenConfiguration {
  const ensureMandatory = (
    list: SalesFieldDefinition[],
    defaults: SalesFieldDefinition[]
  ): SalesFieldDefinition[] => {
    const normalized = list.map((f) => (f.mandatory ? { ...f, visible: true } : f));
    defaults
      .filter((d) => d.mandatory)
      .forEach((req) => {
        if (!normalized.some((x) => x.key === req.key)) {
          normalized.unshift({ ...req, visible: true });
        }
      });
    return normalized;
  };

  return {
    ...cfg,
    userCode,
    headerFields: ensureMandatory(cfg.headerFields || DEFAULT_SALES_HEADER_FIELDS, DEFAULT_SALES_HEADER_FIELDS),
    lineFields: ensureMandatory(cfg.lineFields || DEFAULT_SALES_LINE_FIELDS, DEFAULT_SALES_LINE_FIELDS),
  };
}

export function loadUserSalesConfig(userCode = 'OWNER'): SalesScreenConfiguration {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(getStorageKey(userCode));
      if (raw) {
        return sanitizeSalesConfig(JSON.parse(raw), userCode);
      }
    }
  } catch {}
  return createDefaultSalesConfig(userCode);
}

export function saveUserSalesConfig(userCode: string, config: SalesScreenConfiguration): void {
  try {
    if (typeof localStorage !== 'undefined') {
      const clean = sanitizeSalesConfig({ ...config, updatedAt: new Date().toISOString() }, userCode);
      localStorage.setItem(getStorageKey(userCode), JSON.stringify(clean));
    }
  } catch {}
}

export function loadUserSalesProfiles(userCode = 'OWNER'): SalesScreenConfiguration[] {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(getProfilesKey(userCode));
      if (raw) return JSON.parse(raw);
    }
  } catch {}
  return [];
}

export function saveUserSalesProfile(
  userCode: string,
  profile: SalesScreenConfiguration
): SalesScreenConfiguration[] {
  const existing = loadUserSalesProfiles(userCode);
  const clean = sanitizeSalesConfig({ ...profile, updatedAt: new Date().toISOString() }, userCode);
  const idx = existing.findIndex(
    (p) => p.profileName.toLowerCase() === clean.profileName.toLowerCase()
  );
  const updated =
    idx >= 0
      ? existing.map((p, i) => (i === idx ? clean : p))
      : [clean, ...existing];
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(getProfilesKey(userCode), JSON.stringify(updated));
    }
  } catch {}
  return updated;
}
