import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, X, Scale, ShieldCheck, AlertTriangle } from 'lucide-react';
import { NewOrderBookingRecord } from '../../types/erp';
import { formatWeight, roundTo } from '../../utils/calculations';
import { useTheme } from '../../context/ThemeContext';

interface ReceiveKaragirModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: NewOrderBookingRecord;
  onReceive: (
    orderId: string,
    receivedData: {
      received_gross_wt: number;
      received_net_wt: number;
      return_scrap_wt: number;
      actual_wastage_wt: number;
      making_charges_paid: number;
      received_date: string;
      hallmark_verified: boolean;
      add_to_stock?: boolean;
    }
  ) => void;
}

export const ReceiveKaragirModal: React.FC<ReceiveKaragirModalProps> = ({
  isOpen,
  onClose,
  order,
  onReceive,
}) => {
  const { isDark } = useTheme();
  const assignment = order.karagir_assignment;
  const targetNetWt = order.items.reduce((s, it) => s + (it.net_wt || 0), 0) || 10;
  const issuedGrossWt = assignment?.issued_gross_wt || targetNetWt + 1.2;

  const [receivedGrossWt, setReceivedGrossWt] = useState<number>(targetNetWt);
  const [receivedNetWt, setReceivedNetWt] = useState<number>(targetNetWt);
  const [returnScrapWt, setReturnScrapWt] = useState<number>(
    Math.max(0, roundTo(issuedGrossWt - targetNetWt - (issuedGrossWt * (assignment?.wastage_pct || 1.5)) / 100, 3))
  );
  const [makingChargesPaid, setMakingChargesPaid] = useState<number>(
    assignment?.agreed_making_charges || targetNetWt * (assignment?.karagir_rate_per_gm || 380)
  );
  const [receiveDate, setReceiveDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [hallmarkVerified, setHallmarkVerified] = useState<boolean>(true);
  const [addToStock, setAddToStock] = useState<boolean>(true);

  if (!isOpen) return null;

  const totalMetalAccounted = roundTo(receivedGrossWt + returnScrapWt, 3);
  const actualWastageWt = Math.max(0, roundTo(issuedGrossWt - totalMetalAccounted, 3));
  const allowedWastageWt = roundTo((issuedGrossWt * (assignment?.wastage_pct || 1.5)) / 100, 3);
  const wastageDiscrepancy = roundTo(actualWastageWt - allowedWastageWt, 3);

  const handleConfirm = () => {
    onReceive(order.id, {
      received_gross_wt: receivedGrossWt,
      received_net_wt: receivedNetWt,
      return_scrap_wt: returnScrapWt,
      actual_wastage_wt: actualWastageWt,
      making_charges_paid: makingChargesPaid,
      received_date: receiveDate,
      hallmark_verified: hallmarkVerified,
      add_to_stock: addToStock,
    });
    onClose();
  };

  const inputCls = isDark
    ? 'bg-slate-800/90 border-white/20 text-white'
    : 'bg-white border-slate-300 text-slate-900';

  const node = (
    <div
      style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
      className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px] flex items-start sm:items-center justify-center z-[105] p-3 sm:p-4"
    >
      <div
        className={`rounded-2xl w-full max-w-lg shadow-2xl border overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[92vh] ${
          isDark ? 'bg-[#0b1324] border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
        }`}
      >
        <div className="px-4 py-3 bg-gradient-to-r from-[#880d43] via-[#97144d] to-[#6a0a34] text-white flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-300" />
            <div>
              <h3 className="text-sm font-bold">Receive Finished Jewellery</h3>
              <p className="text-[10.5px] text-rose-100/90">
                {order.order_no} • {assignment?.karagir_name || order.assigned_karagir || 'Workshop'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-white/15 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-3 text-xs">
          {/* Required Weights */}
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="text-[10.5px] font-bold block mb-1">
                <Scale className="w-3 h-3 inline mr-1 text-emerald-500" />
                Recd Gross (g) *
              </label>
              <input
                type="number"
                step={0.001}
                value={receivedGrossWt}
                onChange={(e) => {
                  const v = parseFloat(e.target.value) || 0;
                  setReceivedGrossWt(v);
                  setReceivedNetWt(v);
                }}
                className={`w-full rounded-lg border px-2 py-1.5 font-mono text-right font-bold ${inputCls}`}
              />
            </div>

            <div>
              <label className="text-[10.5px] font-bold block mb-1">Recd Net (g) *</label>
              <input
                type="number"
                step={0.001}
                value={receivedNetWt}
                onChange={(e) => setReceivedNetWt(parseFloat(e.target.value) || 0)}
                className={`w-full rounded-lg border px-2 py-1.5 font-mono text-right font-bold ${inputCls}`}
              />
            </div>

            <div>
              <label className="text-[10.5px] font-bold block mb-1">Scrap Returned (g)</label>
              <input
                type="number"
                step={0.001}
                value={returnScrapWt}
                onChange={(e) => setReturnScrapWt(parseFloat(e.target.value) || 0)}
                className={`w-full rounded-lg border px-2 py-1.5 font-mono text-right font-bold ${inputCls}`}
              />
            </div>
          </div>

          {/* Reconciliation Strip */}
          <div className={`p-2.5 rounded-xl border grid grid-cols-3 gap-2 text-center font-mono text-[11px] ${
            isDark ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200'
          }`}>
            <div>
              <span className="text-[10px] opacity-70 block font-sans">Issued</span>
              <strong>{formatWeight(issuedGrossWt)}</strong>
            </div>
            <div>
              <span className="text-[10px] opacity-70 block font-sans">Actual Loss</span>
              <strong className="text-rose-500">{formatWeight(actualWastageWt)}</strong>
            </div>
            <div>
              <span className="text-[10px] opacity-70 block font-sans">Allowed Loss</span>
              <strong className="text-emerald-500">{formatWeight(allowedWastageWt)}</strong>
            </div>
          </div>

          {wastageDiscrepancy > 0.05 && (
            <div className="p-2 bg-rose-500/15 border border-rose-500/30 rounded-lg text-rose-500 text-[11px] flex items-center space-x-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Wastage is +{formatWeight(wastageDiscrepancy)} above allowed tolerance.</span>
            </div>
          )}

          {/* Required Making Charges & Receipt Date */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-[10.5px] font-bold block mb-1">Making Charges Payable (₹) *</label>
              <input
                type="number"
                value={makingChargesPaid}
                onChange={(e) => setMakingChargesPaid(parseFloat(e.target.value) || 0)}
                className={`w-full rounded-lg border px-2.5 py-1.5 font-mono text-right font-bold ${inputCls}`}
              />
            </div>

            <div>
              <label className="text-[10.5px] font-bold block mb-1">Received Date *</label>
              <input
                type="date"
                value={receiveDate}
                onChange={(e) => setReceiveDate(e.target.value)}
                className={`w-full rounded-lg border px-2.5 py-1.5 font-mono ${inputCls}`}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className={`p-2 rounded-lg border flex items-center space-x-2 cursor-pointer ${
              isDark ? 'bg-white/5 border-white/10' : 'bg-amber-50/70 border-amber-200'
            }`}>
              <input
                type="checkbox"
                checked={hallmarkVerified}
                onChange={(e) => setHallmarkVerified(e.target.checked)}
                className="w-4 h-4 accent-[#97144d]"
              />
              <ShieldCheck className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="text-xs font-semibold">BIS 916 Hallmark Verified</span>
            </label>

            <label className={`p-2 rounded-lg border flex items-center space-x-2 cursor-pointer ${
              isDark ? 'bg-white/5 border-white/10' : 'bg-emerald-50/70 border-emerald-200'
            }`}>
              <input
                type="checkbox"
                checked={addToStock}
                onChange={(e) => setAddToStock(e.target.checked)}
                className="w-4 h-4 accent-emerald-600"
              />
              <span className="text-xs font-semibold">Add finished piece to Ready Stock Vault & post Artisan Expense</span>
            </label>
          </div>
        </div>

        <div className={`px-4 py-3 border-t flex items-center justify-between ${
          isDark ? 'bg-[#080f1d] border-white/10' : 'bg-slate-50 border-slate-200'
        }`}>
          <button
            type="button"
            onClick={onClose}
            className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
              isDark ? 'border-white/20 text-slate-300 hover:bg-white/10' : 'border-slate-300 text-slate-700 hover:bg-slate-100'
            }`}
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleConfirm}
            className="flex items-center space-x-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Confirm Receipt & Ready for Sale</span>
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(node, document.body) : node;
};
