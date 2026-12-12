import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { CustomerRecord } from '../../types/erp';
import { allocateNextDocNumber } from '../../utils/sequenceEngine';
import { normalizePhoneDigits, validateCustomerRecord } from '../../utils/customerValidation';

const GST_STATES = [
  'Maharashtra (27)',
  'Gujarat (24)',
  'Delhi (07)',
  'Karnataka (29)',
  'Tamil Nadu (33)',
  'Rajasthan (08)',
  'Uttar Pradesh (09)',
  'West Bengal (19)',
  'Telangana (36)',
];

export interface QuickAddCustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingCustomers: CustomerRecord[];
  defaultState?: string;
  tenantId?: string;
  branchId?: string;
  onSaveCustomer: (customer: CustomerRecord) => void;
}

/**
 * Shared Quick Add Customer popup used identically across Sales Invoice (POS) and Order Booking.
 * Validates Indian mobile, PAN, GSTIN, DOB & Anniversary before allocating a sequential CUST code.
 */
export const QuickAddCustomerModal: React.FC<QuickAddCustomerModalProps> = ({
  isOpen,
  onClose,
  existingCustomers,
  defaultState = 'Maharashtra (27)',
  tenantId,
  branchId,
  onSaveCustomer,
}) => {
  const { isDark } = useTheme();
  const todayLocalIso = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    state: defaultState,
    gstin: '',
    pan_no: '',
    dob: '',
    anniversary_date: '',
  });

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      setForm({
        name: '',
        phone: '',
        state: defaultState || 'Maharashtra (27)',
        gstin: '',
        pan_no: '',
        dob: '',
        anniversary_date: '',
      });
    }
  }, [isOpen, defaultState]);

  if (!isOpen || typeof document === 'undefined') return null;

  const updateField = (patch: Partial<typeof form>) => {
    if (errorMsg) setErrorMsg(null);
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const candidate: CustomerRecord = {
      id: `cust-${Date.now()}`,
      tenant_id: tenantId,
      branch_id: branchId,
      customer_code: 'PENDING',
      customer_name: form.name.trim(),
      phone: form.phone.trim(),
      dob: form.dob.trim() || undefined,
      anniversary_date: form.anniversary_date.trim() || undefined,
      city: form.state.split(' ')[0],
      state: form.state,
      gstin: form.gstin.trim().toUpperCase() || undefined,
      pan_no: form.pan_no.trim().toUpperCase() || undefined,
      opening_balance: 0,
      balance_type: 'Dr',
      pending_wt: 0,
      status: 'Active',
      created_at: todayLocalIso,
    };

    const validationErr = validateCustomerRecord(candidate, todayLocalIso);
    if (validationErr) {
      setErrorMsg(validationErr);
      return;
    }

    const code = allocateNextDocNumber({
      tenantId,
      docType: 'CUSTOMER',
      existingNumbers: existingCustomers.map((c) => c.customer_code),
    }).formattedNo;

    const finalRecord: CustomerRecord = {
      ...candidate,
      customer_code: code,
      phone: normalizePhoneDigits(candidate.phone),
    };

    onSaveCustomer(finalRecord);
    onClose();
  };

  const inputCls = isDark
    ? 'bg-slate-800/90 border-white/20 text-white font-medium'
    : 'bg-white border-slate-300 text-slate-900 font-medium';

  return createPortal(
    <div
      style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
      className="fixed inset-0 z-[105] bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden ${
          isDark ? 'bg-[#0b1324] border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
        }`}
      >
        <div className="px-4 py-2.5 bg-gradient-to-r from-[#880d43] via-[#97144d] to-[#6a0a34] text-white flex items-center justify-between">
          <span className="text-xs font-bold">Quick Add Customer</span>
          <button type="button" onClick={onClose} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-4 space-y-2.5 text-xs">
          {errorMsg && (
            <div
              className={`p-2 rounded-lg text-[11px] font-medium border ${
                isDark
                  ? 'bg-rose-950/60 border-rose-700/60 text-rose-200'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {errorMsg}
            </div>
          )}
          <div>
            <label className="text-[10.5px] font-bold block mb-1">Customer Name *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => updateField({ name: e.target.value })}
              placeholder="e.g. Kavita Kulkarni"
              className={`w-full px-2.5 py-1.5 rounded-lg border ${inputCls}`}
            />
          </div>
          <div>
            <label className="text-[10.5px] font-bold block mb-1">Mobile No *</label>
            <input
              type="text"
              required
              maxLength={10}
              value={form.phone}
              onChange={(e) => updateField({ phone: e.target.value.replace(/\D/g, '') })}
              placeholder="9820123456"
              className={`w-full px-2.5 py-1.5 rounded-lg border font-mono ${inputCls}`}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10.5px] font-bold block mb-1">Date of Birth (Optional)</label>
              <input
                type="date"
                max={todayLocalIso}
                value={form.dob}
                onChange={(e) => updateField({ dob: e.target.value })}
                className={`w-full px-2 py-1.5 rounded-lg border font-mono ${inputCls}`}
              />
            </div>
            <div>
              <label className="text-[10.5px] font-bold block mb-1">Anniversary Date (Optional)</label>
              <input
                type="date"
                max={todayLocalIso}
                value={form.anniversary_date}
                onChange={(e) => updateField({ anniversary_date: e.target.value })}
                className={`w-full px-2 py-1.5 rounded-lg border font-mono ${inputCls}`}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10.5px] font-bold block mb-1">PAN Number (Optional)</label>
              <input
                type="text"
                maxLength={10}
                value={form.pan_no}
                onChange={(e) => updateField({ pan_no: e.target.value.toUpperCase() })}
                placeholder="ABCDE1234F"
                className={`w-full px-2.5 py-1.5 rounded-lg border font-mono uppercase ${inputCls}`}
              />
            </div>
            <div>
              <label className="text-[10.5px] font-bold block mb-1">GSTIN (Optional)</label>
              <input
                type="text"
                maxLength={15}
                value={form.gstin}
                onChange={(e) => updateField({ gstin: e.target.value.toUpperCase() })}
                placeholder="27ABCDE1234F1Z5"
                className={`w-full px-2.5 py-1.5 rounded-lg border font-mono uppercase ${inputCls}`}
              />
            </div>
          </div>
          <div>
            <label className="text-[10.5px] font-bold block mb-1">State (GST)</label>
            <select
              value={form.state}
              onChange={(e) => updateField({ state: e.target.value })}
              className={`w-full px-2 py-1.5 rounded-lg border ${inputCls}`}
            >
              {GST_STATES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end space-x-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-lg bg-[#97144d] text-white text-xs font-bold cursor-pointer"
            >
              Save &amp; Select
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
