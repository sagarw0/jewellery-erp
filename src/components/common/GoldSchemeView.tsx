import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Coins,
  Plus,
  Edit3,
  History,
  X,
  Save,
  ShieldCheck,
  Receipt,
  CheckCircle2,
  UserPlus,
  Sparkles,
} from 'lucide-react';
import { formatCurrency, formatWeight } from '../../utils/calculations';
import { useTheme } from '../../context/ThemeContext';
import {
  CustomerRecord,
  GoldSchemeMemberRecord,
  GoldSchemePlan,
} from '../../types/erp';
import {
  enrollCustomerInScheme,
  INITIAL_GOLD_SCHEME_MEMBERS,
  INITIAL_GOLD_SCHEME_PLANS,
  modifyGoldSchemePlan,
  recordSchemeInstallmentTx,
} from '../../utils/goldSchemeEngine';
import { localDb } from '../../services/localDatabaseService';
import { SmartAutocompleteInput } from './SmartAutocompleteInput';
import { buildCustomerOptions } from '../../utils/autocompleteHelpers';

interface GoldSchemeViewProps {
  customers?: CustomerRecord[];
  goldRate?: number;
  currentUserName?: string;
  onInstallmentCollected?: (payload: {
    memberName: string;
    memberNo: string;
    schemeName: string;
    amount: number;
    lateFee: number;
    paymentMode: 'Cash' | 'UPI' | 'Bank' | 'Card';
  }) => void;
}

const PLANS_STORAGE_KEY = 'erp_gold_scheme_plans';
const MEMBERS_STORAGE_KEY = 'erp_gold_scheme_members';

export const GoldSchemeView: React.FC<GoldSchemeViewProps> = ({
  customers = [],
  goldRate = 10736,
  currentUserName = 'Owner',
  onInstallmentCollected,
}) => {
  const { isDark } = useTheme();

  const [plans, setPlans] = useState<GoldSchemePlan[]>(() =>
    localDb.getTable<GoldSchemePlan[]>(PLANS_STORAGE_KEY, INITIAL_GOLD_SCHEME_PLANS)
  );
  const [members, setMembers] = useState<GoldSchemeMemberRecord[]>(() =>
    localDb.getTable<GoldSchemeMemberRecord[]>(MEMBERS_STORAGE_KEY, INITIAL_GOLD_SCHEME_MEMBERS)
  );

  // Modals State
  const [editingPlan, setEditingPlan] = useState<GoldSchemePlan | null>(null);
  const [editNote, setEditNote] = useState('');
  const [historyPlan, setHistoryPlan] = useState<GoldSchemePlan | null>(null);
  const [passbookMember, setPassbookMember] = useState<GoldSchemeMemberRecord | null>(null);
  const [collectMember, setCollectMember] = useState<GoldSchemeMemberRecord | null>(null);
  const [collectForm, setCollectForm] = useState({
    amount: 5000,
    lateFee: 0,
    paymentMode: 'UPI' as 'Cash' | 'UPI' | 'Bank' | 'Card',
  });
  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [enrollForm, setEnrollForm] = useState({
    schemeId: plans[0]?.id || '',
    customerCode: '',
    name: '',
    phone: '',
    monthlyAmt: plans[0]?.installment_amount || 5000,
  });
  const [feedback, setFeedback] = useState<string | null>(null);

  const persistPlans = (next: GoldSchemePlan[]) => {
    setPlans(next);
    localDb.saveTable(PLANS_STORAGE_KEY, next);
  };

  const persistMembers = (next: GoldSchemeMemberRecord[]) => {
    setMembers(next);
    localDb.saveTable(MEMBERS_STORAGE_KEY, next);
  };

  useEffect(() => {
    const syncSchemes = () => {
      setPlans(localDb.getTable<GoldSchemePlan[]>(PLANS_STORAGE_KEY, INITIAL_GOLD_SCHEME_PLANS));
      setMembers(localDb.getTable<GoldSchemeMemberRecord[]>(MEMBERS_STORAGE_KEY, INITIAL_GOLD_SCHEME_MEMBERS));
    };
    window.addEventListener('swarna-scheme-sync', syncSchemes);
    return () => window.removeEventListener('swarna-scheme-sync', syncSchemes);
  }, []);

  const customerOptions = useMemo(() => buildCustomerOptions(customers), [customers]);

  const handleSaveSchemeEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlan) return;
    const { updatedPlans, modificationEntry } = modifyGoldSchemePlan(
      plans,
      editingPlan.id,
      editingPlan,
      currentUserName,
      editNote
    );
    persistPlans(updatedPlans);
    setEditingPlan(null);
    setEditNote('');
    if (modificationEntry) {
      setFeedback(
        `Scheme updated to v${modificationEntry.version} (${modificationEntry.changes.length} changes logged in history). Existing customer passbooks & transactions remain unaffected.`
      );
      setTimeout(() => setFeedback(null), 4000);
    }
  };

  const handleEnrollSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetPlan = plans.find((p) => p.id === enrollForm.schemeId) || plans[0];
    if (!targetPlan || !enrollForm.name.trim() || !enrollForm.phone.trim()) return;
    const { updatedMembers, createdMember } = enrollCustomerInScheme(members, targetPlan, {
      customer_code: enrollForm.customerCode || undefined,
      name: enrollForm.name,
      phone: enrollForm.phone,
      monthly_amt: enrollForm.monthlyAmt,
    });
    persistMembers(updatedMembers);
    setShowEnrollModal(false);
    setEnrollForm({
      schemeId: plans[0]?.id || '',
      customerCode: '',
      name: '',
      phone: '',
      monthlyAmt: plans[0]?.installment_amount || 5000,
    });
    setFeedback(`Enrolled ${createdMember.name} (${createdMember.member_no}) in ${targetPlan.scheme_name} v${targetPlan.version}.`);
    setTimeout(() => setFeedback(null), 3500);
  };

  const handleRecordInstallment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectMember) return;
    const updated = recordSchemeInstallmentTx(members, collectMember.id, {
      amount: collectForm.amount,
      goldRate,
      lateFee: collectForm.lateFee,
      paymentMode: collectForm.paymentMode,
    });
    persistMembers(updated);
    onInstallmentCollected?.({
      memberName: collectMember.name,
      memberNo: collectMember.member_no,
      schemeName: collectMember.scheme_name,
      amount: collectForm.amount,
      lateFee: collectForm.lateFee,
      paymentMode: collectForm.paymentMode,
    });
    setCollectMember(null);
    setFeedback(`Recorded installment receipt for ${collectMember.name} @ ₹${goldRate}/g.`);
    setTimeout(() => setFeedback(null), 3500);
  };

  const cardCls = isDark
    ? 'bg-[#121a2d] border-white/10 text-slate-100 shadow-xs'
    : 'bg-white border-slate-300 text-slate-800 shadow-xs';
  const inputCls = isDark
    ? 'bg-slate-800 border-white/20 text-white placeholder:text-slate-400'
    : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400';

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* Header */}
      <div className={`border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 ${cardCls}`}>
        <div className="flex items-center space-x-3">
          <div
            className={`p-2 rounded-lg border ${
              isDark ? 'bg-amber-400/20 text-amber-300 border-amber-400/30' : 'bg-amber-50 text-amber-700 border-amber-300'
            }`}
          >
            <Coins className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold flex items-center space-x-2">
              <span>Swarna Nidhi - Gold Savings Schemes & Passbooks</span>
              <span
                className={`text-xs px-2 py-0.5 rounded font-mono font-bold border ${
                  isDark ? 'bg-amber-400/20 text-amber-300 border-amber-400/30' : 'bg-amber-100 text-amber-900 border-amber-300'
                }`}
              >
                {plans.length} Plans • Versioned Audit
              </span>
            </h1>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Modify scheme installments, duration, charges & benefits with full modification history — existing customer accounts & transactions stay locked & protected.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setEnrollForm({
              schemeId: plans[0]?.id || '',
              customerCode: '',
              name: '',
              phone: '',
              monthlyAmt: plans[0]?.installment_amount || 5000,
            });
            setShowEnrollModal(true);
          }}
          className="flex items-center space-x-1.5 px-4 py-1.5 rounded-lg text-xs font-bold shadow cursor-pointer bg-[#97144d] hover:bg-[#831244] text-white transition"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Enroll New Member</span>
        </button>
      </div>

      {feedback && (
        <div className="px-3.5 py-2.5 rounded-xl border bg-emerald-500/15 border-emerald-500/30 text-emerald-500 text-xs font-bold flex items-center justify-between">
          <span className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Scheme Templates Section */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold uppercase tracking-wider opacity-75 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>Active Gold Scheme Plans (Editable with History)</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {plans.map((plan) => (
            <div key={plan.id} className={`p-4 border rounded-xl space-y-3 ${cardCls}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-sm">{plan.scheme_name}</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#97144d]/15 text-[#97144d] font-bold">
                      {plan.scheme_code} • v{plan.version}
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                        plan.status === 'Active'
                          ? 'bg-emerald-500/15 text-emerald-500'
                          : 'bg-amber-500/15 text-amber-500'
                      }`}
                    >
                      {plan.status}
                    </span>
                  </div>
                  <p className={`text-[11px] mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    {plan.description}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 text-[11px] font-mono">
                <div className={`p-2 rounded-lg border ${isDark ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
                  <span className="block text-[9px] opacity-65 font-sans">Installment</span>
                  <strong>{formatCurrency(plan.installment_amount)}</strong>
                  <span className="block text-[9px] opacity-65">{plan.installment_frequency}</span>
                </div>
                <div className={`p-2 rounded-lg border ${isDark ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
                  <span className="block text-[9px] opacity-65 font-sans">Duration</span>
                  <strong>{plan.duration_months} mo</strong>
                  <span className="block text-[9px] text-emerald-500">+{plan.bonus_months} bonus</span>
                </div>
                <div className={`p-2 rounded-lg border ${isDark ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
                  <span className="block text-[9px] opacity-65 font-sans">Charges</span>
                  <strong>Late ₹{plan.late_fee_per_day}/d</strong>
                  <span className="block text-[9px] opacity-70">Exit {plan.early_closure_charge_pct}%</span>
                </div>
                <div className={`p-2 rounded-lg border ${isDark ? 'bg-amber-400/10 border-amber-400/30' : 'bg-amber-50 border-amber-200'}`}>
                  <span className="block text-[9px] opacity-75 font-sans">Benefits</span>
                  <strong>{plan.bonus_pct}% Bonus</strong>
                  <span className="block text-[9px] text-amber-500">Mkg -{plan.making_charge_discount_pct}%</span>
                </div>
              </div>

              <div className={`text-[11px] px-2.5 py-1.5 rounded-lg border ${isDark ? 'bg-white/[0.03] border-white/10 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
                <strong>Benefits:</strong> {plan.benefit_summary}{' '}
                {plan.rate_protection_enabled && (
                  <span className="ml-1 text-emerald-500 font-bold">• Gold Rate Lock ON</span>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-500/15 text-xs">
                <button
                  type="button"
                  onClick={() => setHistoryPlan(plan)}
                  className={`px-2.5 py-1 rounded-lg border font-semibold flex items-center space-x-1 cursor-pointer ${
                    isDark ? 'border-white/20 hover:bg-white/10 text-slate-200' : 'border-slate-300 hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <History className="w-3.5 h-3.5 text-amber-500" />
                  <span>Modification History ({plan.modification_history.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEditingPlan({ ...plan });
                    setEditNote('');
                  }}
                  className="px-3 py-1 rounded-lg bg-[#97144d] hover:bg-[#831244] text-white font-bold flex items-center space-x-1 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Scheme</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Customer Passbooks Section */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold uppercase tracking-wider opacity-75 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>Enrolled Customer Accounts (Locked Original Terms & Immutable Transactions)</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {members.map((m) => (
            <div key={m.id} className={`p-4 border rounded-xl space-y-3 ${cardCls}`}>
              <div className="flex justify-between items-start gap-2">
                <div>
                  <div className="flex items-center flex-wrap gap-1.5">
                    <span className="font-bold text-sm">{m.name}</span>
                    <span
                      className={`text-xs font-mono px-2 py-0.5 rounded font-bold border ${
                        isDark ? 'bg-white/10 text-amber-300 border-white/15' : 'bg-sky-50 text-blue-800 border-slate-300'
                      }`}
                    >
                      {m.member_no}
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500 font-bold">
                      Locked @ v{m.enrolled_scheme_version}
                    </span>
                  </div>
                  <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Ph: {m.phone} | {m.scheme_name}: {formatCurrency(m.monthly_amt)}/mo × {m.tenure_months}m
                  </p>
                </div>

                <span
                  className={`text-[10px] font-mono px-2.5 py-0.5 rounded-full font-bold border shrink-0 ${
                    m.status.includes('Matured')
                      ? isDark
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                        : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : isDark
                      ? 'bg-amber-400/20 text-amber-300 border-amber-400/40'
                      : 'bg-amber-100 text-amber-800 border-amber-300'
                  }`}
                >
                  {m.status}
                </span>
              </div>

              <div>
                <div className={`flex justify-between text-xs mb-1 font-mono ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  <span>Installments Cleared: {m.installments_paid} of {m.tenure_months}</span>
                  <span className={`font-bold ${isDark ? 'text-amber-300' : 'text-blue-700'}`}>
                    {Math.min(100, Math.round((m.installments_paid / Math.max(1, m.tenure_months)) * 100))}%
                  </span>
                </div>
                <div
                  className={`w-full h-2 rounded-full overflow-hidden border ${
                    isDark ? 'bg-white/10 border-white/10' : 'bg-slate-100 border-slate-200'
                  }`}
                >
                  <div
                    className="h-full rounded-full transition-all bg-[#97144d]"
                    style={{ width: `${Math.min(100, (m.installments_paid / Math.max(1, m.tenure_months)) * 100)}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] font-mono">
                <div className={`p-2 rounded border ${isDark ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
                  <span className="block text-[9px] opacity-65 font-sans">Accumulated</span>
                  <strong>{formatCurrency(m.accumulated_amt)}</strong>
                </div>
                <div className={`p-2 rounded border ${isDark ? 'bg-amber-400/10 border-amber-400/30' : 'bg-amber-50 border-amber-200'}`}>
                  <span className="block text-[9px] text-amber-500 font-sans">Gold Accrued</span>
                  <strong>{formatWeight(m.gold_wt_accrued)}</strong>
                </div>
                <div className={`p-2 rounded border ${isDark ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-emerald-50 border-emerald-200'}`}>
                  <span className="block text-[9px] text-emerald-500 font-sans">Locked Bonus</span>
                  <strong>+{formatCurrency(m.bonus_contribution)}</strong>
                </div>
              </div>

              <div className={`text-[10px] opacity-75 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                <div>Charges: {m.locked_charges_summary}</div>
                <div>Benefits: {m.locked_benefits_summary}</div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-500/15 text-xs">
                <button
                  type="button"
                  onClick={() => setPassbookMember(m)}
                  className={`px-2.5 py-1 rounded-lg border font-semibold flex items-center space-x-1 cursor-pointer ${
                    isDark ? 'border-white/20 hover:bg-white/10' : 'border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <Receipt className="w-3.5 h-3.5 text-[#97144d]" />
                  <span>Transactions ({m.transactions.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCollectMember(m);
                    setCollectForm({ amount: m.monthly_amt, lateFee: 0, paymentMode: 'UPI' });
                  }}
                  className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center space-x-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Collect Installment</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* EDIT GOLD SCHEME MODAL */}
      {editingPlan &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
            className="fixed inset-0 z-[120] flex items-center justify-center p-3 bg-slate-950/65 backdrop-blur-[2px]"
          >
            <div
              className={`w-full max-w-xl max-h-[90vh] rounded-2xl border shadow-2xl overflow-hidden flex flex-col text-xs ${
                isDark ? 'bg-[#0b1324] border-white/20 text-slate-100' : 'bg-white border-slate-300 text-slate-900'
              }`}
            >
              <div className="px-4 py-3 bg-gradient-to-r from-[#880d43] via-[#97144d] to-[#6a0a34] text-white flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold">
                    Edit Gold Scheme: {editingPlan.scheme_name} (v{editingPlan.version})
                  </h3>
                  <p className="text-[10.5px] text-rose-100">
                    Protected Audit: Existing customer accounts & transactions remain untouched
                  </p>
                </div>
                <button type="button" onClick={() => setEditingPlan(null)} className="p-1 rounded-lg hover:bg-white/15 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveSchemeEdit} className="p-4 overflow-y-auto space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold mb-1">Scheme Name *</label>
                    <input
                      type="text"
                      required
                      value={editingPlan.scheme_name}
                      onChange={(e) => setEditingPlan({ ...editingPlan, scheme_name: e.target.value })}
                      className={`w-full px-2.5 py-1.5 rounded-lg border font-semibold ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold mb-1">Scheme Code & Status</label>
                    <div className="flex space-x-2">
                      <input
                        type="text"
                        required
                        value={editingPlan.scheme_code}
                        onChange={(e) => setEditingPlan({ ...editingPlan, scheme_code: e.target.value.toUpperCase() })}
                        className={`w-1/2 px-2 py-1.5 rounded-lg border font-mono uppercase ${inputCls}`}
                      />
                      <select
                        value={editingPlan.status}
                        onChange={(e) => setEditingPlan({ ...editingPlan, status: e.target.value as any })}
                        className={`w-1/2 px-2 py-1.5 rounded-lg border ${inputCls}`}
                      >
                        <option value="Active">Active</option>
                        <option value="Paused">Paused</option>
                        <option value="Archived">Archived</option>
                      </select>
                    </div>
                  </div>
                  <div className="col-span-2">
                    <label className="block text-[11px] font-bold mb-1">Scheme Details / Description</label>
                    <input
                      type="text"
                      value={editingPlan.description}
                      onChange={(e) => setEditingPlan({ ...editingPlan, description: e.target.value })}
                      className={`w-full px-2.5 py-1.5 rounded-lg border ${inputCls}`}
                    />
                  </div>
                </div>

                {/* Installments & Duration */}
                <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-slate-500/15">
                  <div>
                    <label className="block text-[10.5px] font-bold mb-1">Installment Amt (₹)</label>
                    <input
                      type="number"
                      min={500}
                      value={editingPlan.installment_amount}
                      onChange={(e) => setEditingPlan({ ...editingPlan, installment_amount: Number(e.target.value) || 0 })}
                      className={`w-full px-2 py-1.5 rounded-lg border font-mono font-bold ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-bold mb-1">Frequency</label>
                    <select
                      value={editingPlan.installment_frequency}
                      onChange={(e) => setEditingPlan({ ...editingPlan, installment_frequency: e.target.value as any })}
                      className={`w-full px-2 py-1.5 rounded-lg border ${inputCls}`}
                    >
                      <option value="Monthly">Monthly</option>
                      <option value="Weekly">Weekly</option>
                      <option value="Flexible">Flexible</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-bold mb-1">Duration (Months)</label>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={editingPlan.duration_months}
                      onChange={(e) => setEditingPlan({ ...editingPlan, duration_months: Number(e.target.value) || 1 })}
                      className={`w-full px-2 py-1.5 rounded-lg border font-mono font-bold ${inputCls}`}
                    />
                  </div>
                </div>

                {/* Charges & Benefits */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-slate-500/15">
                  <div>
                    <label className="block text-[10px] font-bold mb-1">Enrollment Fee (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={editingPlan.enrollment_fee}
                      onChange={(e) => setEditingPlan({ ...editingPlan, enrollment_fee: Number(e.target.value) || 0 })}
                      className={`w-full px-2 py-1 rounded-lg border font-mono ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold mb-1">Late Fee / Day (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={editingPlan.late_fee_per_day}
                      onChange={(e) => setEditingPlan({ ...editingPlan, late_fee_per_day: Number(e.target.value) || 0 })}
                      className={`w-full px-2 py-1 rounded-lg border font-mono ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold mb-1">Early Closure %</label>
                    <input
                      type="number"
                      step={0.1}
                      min={0}
                      value={editingPlan.early_closure_charge_pct}
                      onChange={(e) => setEditingPlan({ ...editingPlan, early_closure_charge_pct: Number(e.target.value) || 0 })}
                      className={`w-full px-2 py-1 rounded-lg border font-mono ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold mb-1">Making Disc %</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={editingPlan.making_charge_discount_pct}
                      onChange={(e) => setEditingPlan({ ...editingPlan, making_charge_discount_pct: Number(e.target.value) || 0 })}
                      className={`w-full px-2 py-1 rounded-lg border font-mono ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold mb-1">Bonus Months</label>
                    <input
                      type="number"
                      step={0.5}
                      min={0}
                      value={editingPlan.bonus_months}
                      onChange={(e) => setEditingPlan({ ...editingPlan, bonus_months: Number(e.target.value) || 0 })}
                      className={`w-full px-2 py-1 rounded-lg border font-mono ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold mb-1">Bonus Benefit %</label>
                    <input
                      type="number"
                      min={0}
                      value={editingPlan.bonus_pct}
                      onChange={(e) => setEditingPlan({ ...editingPlan, bonus_pct: Number(e.target.value) || 0 })}
                      className={`w-full px-2 py-1 rounded-lg border font-mono ${inputCls}`}
                    />
                  </div>
                  <div className="col-span-2 flex items-end pb-1">
                    <label className="flex items-center space-x-2 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingPlan.rate_protection_enabled}
                        onChange={(e) => setEditingPlan({ ...editingPlan, rate_protection_enabled: e.target.checked })}
                        className="rounded accent-[#97144d]"
                      />
                      <span>Enable Gold Rate Lock Protection</span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold mb-1">Benefits Summary</label>
                  <input
                    type="text"
                    value={editingPlan.benefit_summary}
                    onChange={(e) => setEditingPlan({ ...editingPlan, benefit_summary: e.target.value })}
                    className={`w-full px-2.5 py-1.5 rounded-lg border ${inputCls}`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold mb-1">Modification Reason / Audit Note</label>
                  <input
                    type="text"
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    placeholder="e.g. Festive bonus revision for new Q4 enrollments"
                    className={`w-full px-2.5 py-1.5 rounded-lg border ${inputCls}`}
                  />
                </div>

                <div className="pt-2 border-t border-slate-500/15 flex justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setEditingPlan(null)}
                    className={`px-3.5 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                      isDark ? 'border-white/20 hover:bg-white/10' : 'border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg bg-[#97144d] hover:bg-[#831244] text-white font-bold flex items-center space-x-1.5 cursor-pointer shadow"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Scheme & Log History</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* MODIFICATION HISTORY MODAL */}
      {historyPlan &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
            className="fixed inset-0 z-[125] flex items-center justify-center p-3 bg-slate-950/65 backdrop-blur-[2px]"
          >
            <div
              className={`w-full max-w-xl max-h-[85vh] rounded-2xl border shadow-2xl overflow-hidden flex flex-col text-xs ${
                isDark ? 'bg-[#0b1324] border-white/20 text-slate-100' : 'bg-white border-slate-300 text-slate-900'
              }`}
            >
              <div className="px-4 py-3 bg-gradient-to-r from-[#880d43] via-[#97144d] to-[#6a0a34] text-white flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <History className="w-4 h-4 text-amber-300" />
                  <div>
                    <h3 className="text-sm font-bold">{historyPlan.scheme_name} — Modification History</h3>
                    <p className="text-[10px] text-rose-100">
                      Current Version v{historyPlan.version} • Audit trail of scheme revisions
                    </p>
                  </div>
                </div>
                <button type="button" onClick={() => setHistoryPlan(null)} className="p-1 rounded-lg hover:bg-white/15 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {historyPlan.modification_history.length === 0 ? (
                  <div className="p-6 text-center opacity-70">
                    No modifications recorded yet (still on initial v1 terms).
                  </div>
                ) : (
                  historyPlan.modification_history.map((entry) => (
                    <div
                      key={entry.id}
                      className={`p-3 rounded-xl border space-y-2 ${
                        isDark ? 'bg-white/[0.03] border-white/15' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#97144d]">
                          Version v{entry.version} • Modified by {entry.modified_by}
                        </span>
                        <span className="font-mono text-[10.5px] opacity-70">{entry.timestamp}</span>
                      </div>
                      {entry.note && (
                        <p className="text-[11px] italic opacity-85">Note: "{entry.note}"</p>
                      )}
                      <div className="space-y-1">
                        {entry.changes.map((chg, idx) => (
                          <div
                            key={idx}
                            className={`flex flex-wrap items-center justify-between gap-2 px-2 py-1 rounded text-[11px] ${
                              isDark ? 'bg-slate-900/80' : 'bg-white border border-slate-200'
                            }`}
                          >
                            <span className="font-semibold">{chg.field}</span>
                            <span className="font-mono">
                              <span className="line-through text-rose-500 mr-2">{chg.from}</span>
                              <span className="text-emerald-500 font-bold">→ {chg.to}</span>
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* CUSTOMER PASSBOOK TRANSACTIONS MODAL */}
      {passbookMember &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
            className="fixed inset-0 z-[125] flex items-center justify-center p-3 bg-slate-950/65 backdrop-blur-[2px]"
          >
            <div
              className={`w-full max-w-2xl max-h-[85vh] rounded-2xl border shadow-2xl overflow-hidden flex flex-col text-xs ${
                isDark ? 'bg-[#0b1324] border-white/20 text-slate-100' : 'bg-white border-slate-300 text-slate-900'
              }`}
            >
              <div className="px-4 py-3 bg-gradient-to-r from-[#880d43] via-[#97144d] to-[#6a0a34] text-white flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold">
                    Customer Passbook: {passbookMember.name} ({passbookMember.member_no})
                  </h3>
                  <p className="text-[10px] text-rose-100">
                    Locked Terms @ v{passbookMember.enrolled_scheme_version} • {formatCurrency(passbookMember.monthly_amt)}/mo × {passbookMember.tenure_months}m
                  </p>
                </div>
                <button type="button" onClick={() => setPassbookMember(null)} className="p-1 rounded-lg hover:bg-white/15 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className={isDark ? 'border-b border-white/15 text-slate-300' : 'border-b border-slate-200 text-slate-700'}>
                      <th className="p-2">Receipt</th>
                      <th className="p-2">Date</th>
                      <th className="p-2 text-center">Inst #</th>
                      <th className="p-2 text-right">Paid (₹)</th>
                      <th className="p-2 text-right">Rate/g</th>
                      <th className="p-2 text-right">Gold Credited</th>
                      <th className="p-2 text-center">Mode</th>
                      <th className="p-2 text-center">Scheme Ver</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-500/15 font-mono text-[11px]">
                    {passbookMember.transactions.map((t) => (
                      <tr key={t.id}>
                        <td className="p-2 font-bold text-[#97144d]">{t.receipt_no}</td>
                        <td className="p-2">{t.date}</td>
                        <td className="p-2 text-center">{t.installment_no}</td>
                        <td className="p-2 text-right font-bold">{formatCurrency(t.amount_paid)}</td>
                        <td className="p-2 text-right">{formatCurrency(t.gold_rate)}</td>
                        <td className="p-2 text-right text-emerald-500 font-bold">{formatWeight(t.gold_wt_credited)}</td>
                        <td className="p-2 text-center font-sans">{t.payment_mode}</td>
                        <td className="p-2 text-center">v{t.scheme_version_at_tx}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* COLLECT INSTALLMENT MODAL */}
      {collectMember &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
            className="fixed inset-0 z-[125] flex items-center justify-center p-3 bg-slate-950/65 backdrop-blur-[2px]"
          >
            <div
              className={`w-full max-w-sm rounded-2xl border shadow-2xl overflow-hidden text-xs ${
                isDark ? 'bg-[#0b1324] border-white/20 text-slate-100' : 'bg-white border-slate-300 text-slate-900'
              }`}
            >
              <div className="px-4 py-2.5 bg-[#97144d] text-white flex items-center justify-between">
                <span className="font-bold">Collect Installment • {collectMember.name}</span>
                <button type="button" onClick={() => setCollectMember(null)} className="cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleRecordInstallment} className="p-4 space-y-3">
                <div>
                  <label className="block font-bold mb-1">Amount Paid (₹)</label>
                  <input
                    type="number"
                    required
                    value={collectForm.amount}
                    onChange={(e) => setCollectForm({ ...collectForm, amount: Number(e.target.value) || 0 })}
                    className={`w-full px-2.5 py-1.5 rounded-lg border font-mono font-bold ${inputCls}`}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold mb-1">Late Fee (₹)</label>
                    <input
                      type="number"
                      value={collectForm.lateFee}
                      onChange={(e) => setCollectForm({ ...collectForm, lateFee: Number(e.target.value) || 0 })}
                      className={`w-full px-2 py-1.5 rounded-lg border font-mono ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Mode</label>
                    <select
                      value={collectForm.paymentMode}
                      onChange={(e) => setCollectForm({ ...collectForm, paymentMode: e.target.value as any })}
                      className={`w-full px-2 py-1.5 rounded-lg border ${inputCls}`}
                    >
                      <option value="UPI">UPI</option>
                      <option value="Cash">Cash</option>
                      <option value="Bank">Bank</option>
                      <option value="Card">Card</option>
                    </select>
                  </div>
                </div>
                <div className="flex justify-end space-x-2 pt-2">
                  <button type="button" onClick={() => setCollectMember(null)} className="px-3 py-1.5 rounded-lg border cursor-pointer">
                    Cancel
                  </button>
                  <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#97144d] text-white font-bold cursor-pointer">
                    Record Receipt
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* ENROLL MEMBER MODAL WITH CUSTOMER AUTOCOMPLETE */}
      {showEnrollModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
            className="fixed inset-0 z-[125] flex items-center justify-center p-3 bg-slate-950/65 backdrop-blur-[2px]"
          >
            <div
              className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden text-xs ${
                isDark ? 'bg-[#0b1324] border-white/20 text-slate-100' : 'bg-white border-slate-300 text-slate-900'
              }`}
            >
              <div className="px-4 py-3 bg-[#97144d] text-white flex items-center justify-between">
                <span className="font-bold flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-amber-300" />
                  <span>Enroll Customer into Gold Scheme</span>
                </span>
                <button type="button" onClick={() => setShowEnrollModal(false)} className="cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleEnrollSubmit} className="p-4 space-y-3">
                <div>
                  <label className="block font-bold mb-1">Select Scheme Plan *</label>
                  <select
                    value={enrollForm.schemeId}
                    onChange={(e) => {
                      const picked = plans.find((p) => p.id === e.target.value);
                      setEnrollForm({
                        ...enrollForm,
                        schemeId: e.target.value,
                        monthlyAmt: picked?.installment_amount || enrollForm.monthlyAmt,
                      });
                    }}
                    className={`w-full px-2.5 py-1.5 rounded-lg border font-semibold ${inputCls}`}
                  >
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.scheme_name} (v{p.version} • {formatCurrency(p.installment_amount)}/{p.installment_frequency} × {p.duration_months}m)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold mb-1">Search Existing Customer (Name / Mobile)</label>
                  <SmartAutocompleteInput
                    value={enrollForm.name}
                    onChange={(val) => setEnrollForm({ ...enrollForm, name: val })}
                    options={customerOptions}
                    onSelect={(opt) => {
                      const c = opt.data;
                      setEnrollForm({
                        ...enrollForm,
                        customerCode: c.customer_code,
                        name: c.customer_name,
                        phone: c.phone,
                      });
                    }}
                    placeholder="Type customer name or mobile & Enter..."
                    required={true}
                    showSearchIcon={true}
                    className={`w-full px-2.5 py-1.5 rounded-lg border font-semibold ${inputCls}`}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-bold mb-1">Mobile No *</label>
                    <input
                      type="text"
                      required
                      value={enrollForm.phone}
                      onChange={(e) => setEnrollForm({ ...enrollForm, phone: e.target.value })}
                      className={`w-full px-2.5 py-1.5 rounded-lg border font-mono ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Monthly Amount (₹)</label>
                    <input
                      type="number"
                      min={500}
                      value={enrollForm.monthlyAmt}
                      onChange={(e) => setEnrollForm({ ...enrollForm, monthlyAmt: Number(e.target.value) || 0 })}
                      className={`w-full px-2.5 py-1.5 rounded-lg border font-mono font-bold ${inputCls}`}
                    />
                  </div>
                </div>

                <div className="flex justify-end space-x-2 pt-2 border-t border-slate-500/15">
                  <button type="button" onClick={() => setShowEnrollModal(false)} className="px-3 py-1.5 rounded-lg border cursor-pointer">
                    Cancel
                  </button>
                  <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#97144d] text-white font-bold cursor-pointer">
                    Enroll Member
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
