import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Users,
  Plus,
  Search,
  Edit2,
  Trash2,
  Phone,
  MapPin,
  Receipt,
  ShoppingBag,
  X,
  Save,
  ChevronDown,
  ChevronUp,
  Scale,
} from 'lucide-react';
import { CustomerRecord } from '../../types/erp';
import { formatCurrency, formatWeight, roundTo } from '../../utils/calculations';
import { useTheme } from '../../context/ThemeContext';
import { SmartAutocompleteInput } from '../common/SmartAutocompleteInput';
import { buildCustomerOptions } from '../../utils/autocompleteHelpers';
import { generateNextCustomerCode, normalizePhoneDigits, validateCustomerRecord } from '../../utils/customerValidation';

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
  'Kerala (32)',
];

interface CustomerMasterViewProps {
  customers: CustomerRecord[];
  onSaveCustomer: (customer: CustomerRecord) => void;
  onDeleteCustomer: (idOrCode: string) => void;
  onClose: () => void;
  onNavigateToOrder?: (customer: CustomerRecord) => void;
  onNavigateToSale?: (customer: CustomerRecord) => void;
}

export const CustomerMasterView: React.FC<CustomerMasterViewProps> = ({
  customers,
  onSaveCustomer,
  onDeleteCustomer,
  onClose,
  onNavigateToOrder,
  onNavigateToSale,
}) => {
  const { isDark } = useTheme();
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerRecord | null>(null);
  const [showOptional, setShowOptional] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const [formState, setFormState] = useState<CustomerRecord>({
    id: '',
    customer_code: '',
    customer_name: '',
    phone: '',
    alternate_phone: '',
    dob: '',
    anniversary_date: '',
    city: 'Mumbai',
    state: 'Maharashtra (27)',
    address: '',
    gstin: '',
    pan_no: '',
    referred_by_code: '',
    referred_by_name: '',
    referred_by_phone: '',
    opening_balance: 0,
    balance_type: 'Dr',
    pending_wt: 0,
    status: 'Active',
  });

  const referrerOptions = useMemo(
    () => buildCustomerOptions(customers, editingCustomer?.id || formState.customer_code),
    [customers, editingCustomer, formState.customer_code]
  );

  const nextCode = useMemo(() => generateNextCustomerCode(customers), [customers]);

  const openAdd = () => {
    setEditingCustomer(null);
    setShowOptional(false);
    setValidationError(null);
    setFormState({
      id: `cust-${Date.now()}`,
      customer_code: nextCode,
      customer_name: '',
      phone: '',
      alternate_phone: '',
      dob: '',
      anniversary_date: '',
      city: 'Mumbai',
      state: 'Maharashtra (27)',
      address: '',
      gstin: '',
      pan_no: '',
      referred_by_code: '',
      referred_by_name: '',
      referred_by_phone: '',
      opening_balance: 0,
      balance_type: 'Dr',
      pending_wt: 0,
      status: 'Active',
      created_at: new Date().toISOString().slice(0, 10),
    });
    setShowModal(true);
  };

  const openEdit = (c: CustomerRecord) => {
    setEditingCustomer(c);
    setValidationError(null);
    setShowOptional(Boolean(c.gstin || c.address || c.city));
    setFormState({
      ...c,
      alternate_phone: c.alternate_phone || '',
      dob: c.dob || '',
      anniversary_date: c.anniversary_date || '',
    });
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateCustomerRecord(formState);
    if (err) {
      setValidationError(err);
      return;
    }
    setValidationError(null);
    onSaveCustomer({
      ...formState,
      customer_name: formState.customer_name.trim(),
      customer_code: (formState.customer_code || nextCode).trim().toUpperCase(),
      phone: normalizePhoneDigits(formState.phone),
      alternate_phone: formState.alternate_phone?.trim()
        ? normalizePhoneDigits(formState.alternate_phone)
        : undefined,
      dob: formState.dob?.trim() || undefined,
      anniversary_date: formState.anniversary_date?.trim() || undefined,
      gstin: (formState.gstin || '').trim().toUpperCase(),
      pan_no: (formState.pan_no || '').trim().toUpperCase(),
      referred_by_code: formState.referred_by_code?.trim() || undefined,
      referred_by_name: formState.referred_by_name?.trim() || undefined,
      referred_by_phone: formState.referred_by_phone?.trim() || undefined,
      opening_balance: roundTo(Number(formState.opening_balance) || 0, 2),
      pending_wt: roundTo(Number(formState.pending_wt) || 0, 3),
    });
    setShowModal(false);
  };

  const filtered = customers.filter((c) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      c.customer_name.toLowerCase().includes(q) ||
      c.customer_code.toLowerCase().includes(q) ||
      c.phone.includes(q) ||
      (c.alternate_phone || '').includes(q) ||
      (c.city || '').toLowerCase().includes(q) ||
      (c.gstin || '').toLowerCase().includes(q) ||
      (c.pan_no || '').toLowerCase().includes(q) ||
      (c.referred_by_name || '').toLowerCase().includes(q) ||
      (c.referred_by_phone || '').includes(q)
    );
  });

  const totalReceivable = customers
    .filter((c) => c.balance_type === 'Dr')
    .reduce((s, c) => s + (c.opening_balance || 0), 0);
  const totalPendingWt = customers.reduce((s, c) => s + (c.pending_wt || 0), 0);

  const cardCls = isDark
    ? 'bg-[#181C20] border-[#23282D] text-white'
    : 'bg-white border-slate-300 text-slate-900 shadow-xs';
  const inputCls = isDark
    ? 'bg-slate-800/90 border-white/20 text-white placeholder:text-slate-400'
    : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400';

  const modalNode =
    showModal &&
    createPortal(
      <div
        style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
        className="fixed inset-0 z-[100] flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-950/55 backdrop-blur-[2px]"
      >
        <div
          className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 ${
            isDark ? 'bg-[#0b1324] border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
          }`}
        >
          <div className="px-4 py-3 bg-gradient-to-r from-[#880d43] via-[#97144d] to-[#6a0a34] text-white flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Users className="w-4 h-4 text-amber-300" />
              <div>
                <h2 className="text-sm font-bold leading-tight">
                  {editingCustomer ? `Edit Customer: ${editingCustomer.customer_name}` : 'New Customer'}
                </h2>
                <p className="text-[10.5px] text-rose-100/90">Required fields to book orders & generate GST bills</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="p-1 rounded-lg hover:bg-white/15 text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-4 space-y-3 text-xs max-h-[82vh] overflow-y-auto">
            {validationError && (
              <div className="px-3 py-2 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-500 font-semibold text-[11px]">
                {validationError}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={`block text-[11px] font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  Customer Code <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formState.customer_code}
                  onChange={(e) => setFormState({ ...formState, customer_code: e.target.value.toUpperCase() })}
                  className={`w-full px-2.5 py-1.5 rounded-lg border font-mono font-bold ${inputCls}`}
                />
              </div>

              <div>
                <label className={`block text-[11px] font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  Mobile No <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={13}
                  placeholder="9820123456"
                  value={formState.phone}
                  onChange={(e) => {
                    setValidationError(null);
                    setFormState({ ...formState, phone: e.target.value });
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-lg border font-mono ${inputCls}`}
                />
              </div>

              <div className="col-span-2">
                <label className={`block text-[11px] font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  Customer Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Meera Deshpande"
                  value={formState.customer_name}
                  onChange={(e) => {
                    setValidationError(null);
                    setFormState({ ...formState, customer_name: e.target.value });
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-lg border font-semibold ${inputCls}`}
                />
              </div>

              <div>
                <label className={`block text-[11px] font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  Alternate Mobile Number
                </label>
                <input
                  type="text"
                  maxLength={13}
                  placeholder="9820998877"
                  value={formState.alternate_phone || ''}
                  onChange={(e) => {
                    setValidationError(null);
                    setFormState({ ...formState, alternate_phone: e.target.value });
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-lg border font-mono ${inputCls}`}
                />
              </div>

              <div>
                <label className={`block text-[11px] font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  PAN Number
                </label>
                <input
                  type="text"
                  maxLength={10}
                  placeholder="ABCDE1234F"
                  value={formState.pan_no || ''}
                  onChange={(e) => {
                    setValidationError(null);
                    setFormState({ ...formState, pan_no: e.target.value.toUpperCase() });
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-lg border font-mono uppercase ${inputCls}`}
                />
              </div>

              <div>
                <label className={`block text-[11px] font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  Date of Birth
                </label>
                <input
                  type="date"
                  max={new Date().toISOString().slice(0, 10)}
                  value={formState.dob || ''}
                  onChange={(e) => {
                    setValidationError(null);
                    setFormState({ ...formState, dob: e.target.value });
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-lg border font-mono ${inputCls}`}
                />
              </div>

              <div>
                <label className={`block text-[11px] font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  Anniversary Date
                </label>
                <input
                  type="date"
                  max={new Date().toISOString().slice(0, 10)}
                  value={formState.anniversary_date || ''}
                  onChange={(e) => {
                    setValidationError(null);
                    setFormState({ ...formState, anniversary_date: e.target.value });
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-lg border font-mono ${inputCls}`}
                />
              </div>

              <div className="col-span-2">
                <label className={`block text-[11px] font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  Referred By (Name / Mobile)
                </label>
                <SmartAutocompleteInput
                  value={formState.referred_by_name || ''}
                  onChange={(val) =>
                    setFormState({
                      ...formState,
                      referred_by_name: val,
                      referred_by_code: val ? formState.referred_by_code : '',
                      referred_by_phone: val ? formState.referred_by_phone : '',
                    })
                  }
                  options={referrerOptions}
                  onSelect={(opt) => {
                    const refCust = opt.data;
                    setFormState({
                      ...formState,
                      referred_by_code: refCust.customer_code,
                      referred_by_name: refCust.customer_name,
                      referred_by_phone: refCust.phone,
                    });
                  }}
                  placeholder="Search referrer name or mobile..."
                  clearButton={true}
                  onClear={() =>
                    setFormState({
                      ...formState,
                      referred_by_code: '',
                      referred_by_name: '',
                      referred_by_phone: '',
                    })
                  }
                  className={`w-full px-2.5 py-1.5 rounded-lg border ${inputCls}`}
                />
                {formState.referred_by_phone && (
                  <span className="text-[10px] font-mono text-emerald-500 mt-0.5 block">
                    Ref: {formState.referred_by_code} • {formState.referred_by_phone}
                  </span>
                )}
              </div>

              <div>
                <label className={`block text-[11px] font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  Supply State (GST) <span className="text-rose-500">*</span>
                </label>
                <select
                  value={formState.state}
                  onChange={(e) => setFormState({ ...formState, state: e.target.value })}
                  className={`w-full px-2.5 py-1.5 rounded-lg border cursor-pointer ${inputCls}`}
                >
                  {GST_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={`block text-[11px] font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  Opening Balance (₹)
                </label>
                <div className="flex space-x-1">
                  <input
                    type="number"
                    value={formState.opening_balance}
                    onChange={(e) => setFormState({ ...formState, opening_balance: parseFloat(e.target.value) || 0 })}
                    className={`w-2/3 px-2 py-1.5 rounded-lg border font-mono text-right ${inputCls}`}
                  />
                  <select
                    value={formState.balance_type}
                    onChange={(e) => setFormState({ ...formState, balance_type: e.target.value as 'Dr' | 'Cr' })}
                    className={`w-1/3 px-1 py-1.5 rounded-lg border font-bold ${inputCls}`}
                  >
                    <option value="Dr">Dr</option>
                    <option value="Cr">Cr</option>
                  </select>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowOptional(!showOptional)}
              className={`flex items-center space-x-1 text-[11px] font-bold cursor-pointer ${
                isDark ? 'text-rose-300 hover:text-rose-200' : 'text-[#97144d] hover:underline'
              }`}
            >
              {showOptional ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              <span>{showOptional ? 'Hide Optional Details' : '+ Optional (GSTIN, PAN, City, Address)'}</span>
            </button>

            {showOptional && (
              <div
                className={`grid grid-cols-2 gap-2.5 p-2.5 rounded-xl border ${
                  isDark ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div>
                  <label className="block text-[10px] font-bold opacity-75 mb-0.5">GSTIN (B2B)</label>
                  <input
                    type="text"
                    maxLength={15}
                    value={formState.gstin || ''}
                    onChange={(e) => setFormState({ ...formState, gstin: e.target.value.toUpperCase() })}
                    placeholder="27AAAAA0000A1Z5"
                    className={`w-full px-2 py-1 rounded border font-mono uppercase ${inputCls}`}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold opacity-75 mb-0.5">City</label>
                  <input
                    type="text"
                    value={formState.city || ''}
                    onChange={(e) => setFormState({ ...formState, city: e.target.value })}
                    className={`w-full px-2 py-1 rounded border ${inputCls}`}
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[10px] font-bold opacity-75 mb-0.5">Address</label>
                  <input
                    type="text"
                    value={formState.address || ''}
                    onChange={(e) => setFormState({ ...formState, address: e.target.value })}
                    placeholder="Locality / Street / Landmark"
                    className={`w-full px-2 py-1 rounded border ${inputCls}`}
                  />
                </div>
              </div>
            )}

            <div className={`pt-2.5 border-t flex items-center justify-end space-x-2 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                  isDark ? 'border-white/20 text-slate-300 hover:bg-white/10' : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-[#97144d] hover:bg-[#831244] text-white text-xs font-bold shadow-xs flex items-center space-x-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Customer</span>
              </button>
            </div>
          </form>
        </div>
      </div>,
      document.body
    );

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      <div className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${cardCls}`}>
        <div className="flex items-center space-x-3">
          <div className="p-2.5 rounded-xl bg-[#97144d] text-white shadow-xs">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold">Customer Maintenance & Ledger Directory</h1>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Manage customer profiles, GST states, order dues & directly launch Orders (F7) or Sales POS (F4).
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={openAdd}
            className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-[#97144d] hover:bg-[#831244] text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Customer</span>
          </button>
          <button
            onClick={onClose}
            className={`p-2 rounded-xl cursor-pointer ${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'}`}
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className={`p-3.5 rounded-2xl border ${cardCls}`}>
          <span className={`text-[10px] font-bold uppercase ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Active Customers</span>
          <div className="text-xl font-bold font-mono mt-0.5">{customers.length}</div>
        </div>
        <div className={`p-3.5 rounded-2xl border ${cardCls}`}>
          <span className={`text-[10px] font-bold uppercase ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Total Receivable (Dr)</span>
          <div className="text-xl font-bold font-mono text-rose-500 mt-0.5">{formatCurrency(totalReceivable)}</div>
        </div>
        <div className={`p-3.5 rounded-2xl border ${cardCls}`}>
          <span className={`text-[10px] font-bold uppercase ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Pending Fine Gold Wt</span>
          <div className="text-xl font-bold font-mono text-amber-500 mt-0.5 flex items-center space-x-1.5">
            <Scale className="w-4 h-4" />
            <span>{formatWeight(totalPendingWt)}</span>
          </div>
        </div>
      </div>

      {/* Search & Directory Table */}
      <div className={`p-4 rounded-2xl border space-y-3 ${cardCls}`}>
        <div className="relative max-w-md">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search customer name, code, mobile, PAN, GSTIN or referred by..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`w-full pl-8 pr-3 py-1.5 rounded-xl border text-xs ${inputCls}`}
          />
        </div>

        <div className={`overflow-x-auto border rounded-xl ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
          <table className="w-full text-left text-xs border-collapse">
            <thead className={isDark ? 'bg-white/5 text-slate-200 border-b border-white/10' : 'bg-slate-50 text-slate-700 border-b border-slate-200'}>
              <tr>
                <th className="p-3">Code</th>
                <th className="p-3">Customer Name</th>
                <th className="p-3">Phone</th>
                <th className="p-3">State (GST)</th>
                <th className="p-3 text-right">Balance (₹)</th>
                <th className="p-3 text-right">Pending Gold</th>
                <th className="p-3 text-center">Quick Flow Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? 'divide-white/10' : 'divide-slate-200'}`}>
              {filtered.map((cust) => (
                <tr key={cust.id || cust.customer_code} className={isDark ? 'hover:bg-white/5' : 'hover:bg-slate-50'}>
                  <td className="p-2.5 font-mono font-bold text-[#97144d] whitespace-nowrap">{cust.customer_code}</td>
                  <td className="p-2.5">
                    <div className="font-bold">{cust.customer_name}</div>
                    <div className="flex flex-wrap gap-1.5 mt-0.5">
                      {cust.pan_no && (
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-500 font-bold">
                          PAN: {cust.pan_no}
                        </span>
                      )}
                      {cust.dob && (
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-sky-500/15 text-sky-500 font-semibold">
                          DOB: {cust.dob}
                        </span>
                      )}
                      {cust.anniversary_date && (
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-rose-500/15 text-rose-500 font-semibold">
                          Anniv: {cust.anniversary_date}
                        </span>
                      )}
                      {cust.gstin && <span className="text-[10px] font-mono opacity-75">GSTIN: {cust.gstin}</span>}
                      {cust.referred_by_name && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-500 font-semibold">
                          Ref: {cust.referred_by_name}{cust.referred_by_phone ? ` (${cust.referred_by_phone})` : ''}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="p-2.5 font-mono whitespace-nowrap">
                    <span className="inline-flex items-center space-x-1">
                      <Phone className="w-3 h-3 opacity-60 shrink-0" />
                      <span>{cust.phone}</span>
                    </span>
                    {cust.alternate_phone && (
                      <div className="text-[10px] opacity-70 mt-0.5">
                        Alt: {cust.alternate_phone}
                      </div>
                    )}
                  </td>
                  <td className="p-2.5 whitespace-nowrap">
                    <span className="inline-flex items-center space-x-1">
                      <MapPin className="w-3 h-3 opacity-60 shrink-0" />
                      <span>{cust.state}</span>
                    </span>
                  </td>
                  <td className="p-2.5 text-right font-mono font-bold whitespace-nowrap">
                    {formatCurrency(cust.opening_balance)} {cust.balance_type}
                  </td>
                  <td className="p-2.5 text-right font-mono text-amber-500 font-bold whitespace-nowrap">
                    {cust.pending_wt ? formatWeight(cust.pending_wt) : '—'}
                  </td>
                  <td className="p-3">
                    <div className="flex items-center justify-center space-x-1.5">
                      {onNavigateToOrder && (
                        <button
                          onClick={() => onNavigateToOrder(cust)}
                          className="px-2 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[10.5px] font-bold flex items-center space-x-1 cursor-pointer"
                          title="Create Order for Customer (F7)"
                        >
                          <ShoppingBag className="w-3 h-3" />
                          <span>Order</span>
                        </button>
                      )}
                      {onNavigateToSale && (
                        <button
                          onClick={() => onNavigateToSale(cust)}
                          className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-bold flex items-center space-x-1 cursor-pointer"
                          title="Create Sales Invoice (F4)"
                        >
                          <Receipt className="w-3 h-3" />
                          <span>Sell</span>
                        </button>
                      )}
                      <button
                        onClick={() => openEdit(cust)}
                        className={`p-1.5 rounded-lg border cursor-pointer ${
                          isDark ? 'border-white/20 hover:bg-white/10' : 'border-slate-300 hover:bg-slate-100'
                        }`}
                        title="Edit Customer"
                      >
                        <Edit2 className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm(`Delete customer "${cust.customer_name}"?`)) {
                            onDeleteCustomer(cust.customer_code);
                          }
                        }}
                        className="p-1.5 rounded-lg border border-rose-300 text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Delete Customer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalNode}
    </div>
  );
};
