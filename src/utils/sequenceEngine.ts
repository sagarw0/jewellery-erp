import {
  BranchInfo,
  DocumentSequenceConfig,
  SequenceDocumentType,
} from '../types/erp';
import { getScopedStorageKey, resolveActiveTenantId } from './tenantEngine';

const SEQUENCES_BASE_KEY = 'erp_sequences';

export function getCurrentFinancialYearCode(dateStr?: string): string {
  const ref = dateStr && /^\d{4}-\d{2}-\d{2}/.test(dateStr) ? new Date(`${dateStr.slice(0, 10)}T00:00:00`) : new Date();
  const year = ref.getFullYear();
  const month = ref.getMonth() + 1; // 1..12
  const fyStart = month >= 4 ? year : year - 1;
  const fyEnd = fyStart + 1;
  return `${String(fyStart).slice(-2)}-${String(fyEnd).slice(-2)}`;
}

export function isBranchScopedDocType(docType: SequenceDocumentType): boolean {
  return !['CUSTOMER', 'VENDOR', 'EMPLOYEE'].includes(docType);
}

export function defaultPrefixForDoc(
  docType: SequenceDocumentType,
  branchCode: string,
  fy: string
): string {
  const cleanBr = (branchCode || 'HO').trim().toUpperCase();
  switch (docType) {
    case 'SALE_INV':
      return `INV/${cleanBr}/${fy}/`;
    case 'ESTIMATE':
      return `EST/${cleanBr}/${fy}/`;
    case 'ORDER':
      return `ORD/${cleanBr}/${fy}/`;
    case 'PURCHASE':
      return `PUR/${cleanBr}/${fy}/`;
    case 'VENDOR_PO':
      return `PO/${cleanBr}/${fy}/`;
    case 'CUSTOMER':
      return 'CUST-';
    case 'VENDOR':
      return 'SUP-';
    case 'EMPLOYEE':
      return 'EMP-';
  }
}

export function loadTenantSequences(tenantId: string = resolveActiveTenantId()): DocumentSequenceConfig[] {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(getScopedStorageKey(SEQUENCES_BASE_KEY, tenantId));
      if (raw) {
        const parsed = JSON.parse(raw) as DocumentSequenceConfig[];
        if (Array.isArray(parsed)) return parsed;
      }
    }
  } catch {
    // Fallback
  }
  return [];
}

export function saveTenantSequences(
  sequences: DocumentSequenceConfig[],
  tenantId: string = resolveActiveTenantId()
): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(getScopedStorageKey(SEQUENCES_BASE_KEY, tenantId), JSON.stringify(sequences));
    }
  } catch {
    // Ignore storage unavailability in unit tests
  }
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function extractMaxNumericForDoc(
  existingNumbers: string[] = [],
  prefix: string,
  docType: SequenceDocumentType
): number {
  const escapedPrefix = escapeRegExp(prefix);
  const exactRegex = new RegExp(`^${escapedPrefix}(\\d+)$`, 'i');
  const fallbackRegex =
    docType === 'CUSTOMER'
      ? /^CUST-(\d+)$/i
      : docType === 'VENDOR'
        ? /^SUP-(\d+)$/i
        : docType === 'EMPLOYEE'
          ? /^EMP-(\d+)$/i
          : null;

  return existingNumbers.reduce((max, raw) => {
    const trimmed = (raw || '').trim();
    const m = exactRegex.exec(trimmed) || (fallbackRegex ? fallbackRegex.exec(trimmed) : null);
    if (!m) return max;
    const val = parseInt(m[1], 10);
    return Number.isFinite(val) && val > max ? val : max;
  }, 0);
}

export interface SequenceAllocationParams {
  tenantId?: string;
  branchId?: string;
  branchCode?: string;
  branches?: BranchInfo[];
  docType: SequenceDocumentType;
  dateStr?: string;
  existingNumbers?: string[];
  paddingDigits?: number;
}

function resolveScopeAndPrefix(params: SequenceAllocationParams, storedList: DocumentSequenceConfig[]) {
  const tenantId = params.tenantId || resolveActiveTenantId();
  const branchScoped = isBranchScopedDocType(params.docType);
  const fy = branchScoped ? getCurrentFinancialYearCode(params.dateStr) : '*';

  // Check if owner explicitly configured a consolidated ALL-branch sequence for this docType
  const explicitAll = storedList.find(
    (s) => s.tenant_id === tenantId && s.scope_branch_id === 'ALL' && s.doc_type === params.docType && s.fy === fy
  );

  let scopeBranchId = 'ALL';
  let resolvedBranchCode = params.branchCode || 'HO';

  if (branchScoped && !explicitAll) {
    const candidateBr =
      params.branchId && params.branchId !== 'all'
        ? params.branchId
        : params.branches?.[0]?.id
          ? String(params.branches[0].id)
          : 'mumbai';
    scopeBranchId = candidateBr;
    if (!params.branchCode && params.branches) {
      const b = params.branches.find((x) => String(x.id) === candidateBr);
      if (b?.code) resolvedBranchCode = b.code;
    }
  }

  const defaultPad = isBranchScopedDocType(params.docType) ? 4 : 3;
  const paddingDigits = params.paddingDigits || defaultPad;
  const defaultPrefix = defaultPrefixForDoc(params.docType, resolvedBranchCode, fy);

  const existingSeq = storedList.find(
    (s) =>
      s.tenant_id === tenantId &&
      s.scope_branch_id === scopeBranchId &&
      s.doc_type === params.docType &&
      s.fy === fy
  );

  const prefix = existingSeq?.prefix || defaultPrefix;
  const padding = existingSeq?.padding_digits || paddingDigits;
  const id = `${tenantId}::${scopeBranchId}::${params.docType}::${fy}`;

  return { tenantId, scopeBranchId, fy, prefix, padding, id, existingSeq };
}

/**
 * Computes the next serial number for display PREVIEW ONLY (never consumes a counter on draft open).
 */
export function previewNextDocNumber(
  params: SequenceAllocationParams,
  inMemorySequences?: DocumentSequenceConfig[]
): string {
  const tenantId = params.tenantId || resolveActiveTenantId();
  const stored = inMemorySequences || loadTenantSequences(tenantId);
  const { prefix, padding, existingSeq } = resolveScopeAndPrefix(params, stored);
  const maxExisting = extractMaxNumericForDoc(params.existingNumbers, prefix, params.docType);
  const nextNo = Math.max(existingSeq?.last_number || 0, maxExisting) + 1;
  return `${prefix}${String(nextNo).padStart(padding, '0')}`;
}

/**
 * Atomically allocates and persists the next gap-free serial number ONLY when saving a transaction/master.
 * Isolated strictly per (tenant_id, scope_branch_id, doc_type, fy).
 */
export function allocateNextDocNumber(
  params: SequenceAllocationParams,
  inMemorySequences?: DocumentSequenceConfig[]
): {
  formattedNo: string;
  numberUsed: number;
  sequenceRecord: DocumentSequenceConfig;
  allSequences: DocumentSequenceConfig[];
} {
  const tenantId = params.tenantId || resolveActiveTenantId();
  const stored = [...(inMemorySequences || loadTenantSequences(tenantId))];
  const { scopeBranchId, fy, prefix, padding, id, existingSeq } = resolveScopeAndPrefix(params, stored);

  const maxExisting = extractMaxNumericForDoc(params.existingNumbers, prefix, params.docType);
  const nextNo = Math.max(existingSeq?.last_number || 0, maxExisting) + 1;
  const nowIso = new Date().toISOString();

  const updatedRecord: DocumentSequenceConfig = {
    id,
    tenant_id: tenantId,
    scope_branch_id: scopeBranchId,
    doc_type: params.docType,
    fy,
    prefix,
    last_number: nextNo,
    padding_digits: padding,
    updated_at: nowIso,
  };

  const idx = stored.findIndex((s) => s.id === id);
  const allSequences = idx >= 0 ? stored.map((s, i) => (i === idx ? updatedRecord : s)) : [...stored, updatedRecord];

  if (!inMemorySequences) {
    saveTenantSequences(allSequences, tenantId);
  }

  return {
    formattedNo: `${prefix}${String(nextNo).padStart(padding, '0')}`,
    numberUsed: nextNo,
    sequenceRecord: updatedRecord,
    allSequences,
  };
}

export function updateSequenceConfig(
  updated: DocumentSequenceConfig,
  tenantId: string = updated.tenant_id || resolveActiveTenantId()
): DocumentSequenceConfig[] {
  const list = loadTenantSequences(tenantId);
  const idx = list.findIndex((s) => s.id === updated.id);
  const next = idx >= 0 ? list.map((s, i) => (i === idx ? updated : s)) : [...list, updated];
  saveTenantSequences(next, tenantId);
  return next;
}
