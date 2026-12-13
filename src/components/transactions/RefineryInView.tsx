import React, { useMemo, useState } from 'react';
import {
  RefineryRecord,
  RefineryHeader,
  RefineryMaterialInItem,
  RefineryWeightSummary,
  RefineryCalculation,
  StockItem,
} from '../../types/erp';
import { Save, Printer, XCircle, Plus, Scale, Trash2, Sparkles } from 'lucide-react';
import {
  calculateFineWeight,
  calculateTaxes,
  formatCurrency,
  formatWeight,
  isInterStateSupply,
  roundTo,
  scaleLineWeightsOnQtyChange,
} from '../../utils/calculations';
import { PrintVoucherModal } from '../common/PrintVoucherModal';
import { useTheme } from '../../context/ThemeContext';
import { SmartAutocompleteInput } from '../common/SmartAutocompleteInput';
import { buildGlobalItemOptions } from '../../utils/autocompleteHelpers';

const GST_STATES = ['Maharashtra (27)', 'Gujarat (24)', 'Delhi (07)', 'Karnataka (29)', 'Tamil Nadu (33)'];

interface RefineryInViewProps {
  refineries: RefineryRecord[];
  onSaveRefinery: (record: RefineryRecord) => void;
  onClose: () => void;
  goldRate: number;
  stockItems?: StockItem[];
  companyName?: string;
  address?: string;
  gstin?: string;
  huidLicense?: string;
}

export const RefineryInView: React.FC<RefineryInViewProps> = ({
  onSaveRefinery,
  onClose,
  goldRate,
  stockItems = [],
  companyName,
  address,
  gstin,
  huidLicense,
}) => {
  const { isDark } = useTheme();
  const [showPrint, setShowPrint] = useState(false);

  const [header, setHeader] = useState<RefineryHeader>({
    refinery_name: 'National Bullion Refinery Pvt Ltd',
    remark: 'Old gold melting recovery lot',
    payment_mode: 'Credit',
    invoice_prefix: 'REF',
    manual_no: '',
    invoice_date: new Date().toISOString().split('T')[0],
    invoice_no: `REF-2026-${Math.floor(100 + Math.random() * 899)}`,
    state: 'Maharashtra (27)',
    gst_not_required: false,
  });

  const [items, setItems] = useState<RefineryMaterialInItem[]>([
    {
      id: 'ri-1',
      no: 1,
      trans_type: 'Old Gold Scrap',
      item_name: 'Scrap Bangles & URD Exchange',
      qty: 1,
      gross_wt: 80.0,
      net_wt: 78.5,
      purity: 88.0,
      fin_wt: 69.08,
      rate: goldRate || 7650,
      amount: roundTo(69.08 * (goldRate || 7650), 2),
      refinery_loss: 0.45,
      refinery_profit: 0,
      making_on_qty: 950,
      total_amt: roundTo(69.08 * (goldRate || 7650) + 950, 2),
    },
  ]);

  const [cashPaid, setCashPaid] = useState(0);
  const [bankPaid, setBankPaid] = useState(0);
  const refineryItemOptions = useMemo(
    () => buildGlobalItemOptions(stockItems, goldRate || 7650, { includeUrd: true }),
    [stockItems, goldRate]
  );

  const totGross = roundTo(items.reduce((s, it) => s + (it.gross_wt || 0), 0), 3);
  const totNet = roundTo(items.reduce((s, it) => s + (it.net_wt || 0), 0), 3);
  const totLoss = roundTo(items.reduce((s, it) => s + (it.refinery_loss || 0), 0), 3);
  const recoveredFineWt = Math.max(0, roundTo(items.reduce((s, it) => s + (it.fin_wt || 0), 0) - totLoss, 3));
  const taxableAmt = roundTo(items.reduce((s, it) => s + (it.total_amt || 0), 0), 2);
  const interState = isInterStateSupply(header.state);
  const taxCalc = calculateTaxes(taxableAmt, header.gst_not_required, 3.0, 0, 0, interState);
  const grandBill = roundTo(taxableAmt + taxCalc.gstAmt, 2);

  const weightSummary: RefineryWeightSummary = {
    balance_wgt_grswt: totGross,
    net_wgt: totNet,
    fin_wgt: recoveredFineWt,
  };

  const calculation: RefineryCalculation = {
    against_refout_bill_no: header.invoice_no,
    by_cash: cashPaid,
    payment_type: 'Refinery Settlement',
    by_cheque: bankPaid,
    bank_name: 'HDFC Current Account',
    cheque_no: '',
    cheque_date: header.invoice_date,
    details: '999 Pure Bullion Yield',
    gst_pct: taxCalc.gstPct,
    hgst_pct: taxCalc.hgstPct,
    mgst_pct: taxCalc.mgstPct,
    tds_pct: 0,
    gst_amt: taxCalc.gstAmt,
    hgst_amt: taxCalc.hgstAmt,
    mgst_amt: taxCalc.mgstAmt,
    tds_amt: 0,
    purchase_amt: taxableAmt,
    discount: 0,
    sales_amt: 0,
    bill_amount: grandBill,
    sub_tax: taxCalc.gstAmt,
    tcs_tax_pct: 0,
    tcs_tax_amt: 0,
    paid_amount: cashPaid + bankPaid,
    net_balance: Math.max(0, roundTo(grandBill - (cashPaid + bankPaid), 2)),
  };

  const updateItem = (index: number, field: keyof RefineryMaterialInItem, value: number | string) => {
    setItems((prev) => {
      const updated = [...prev];
      const existing = updated[index];
      const item =
        field === 'qty'
          ? scaleLineWeightsOnQtyChange({ ...existing, qty: existing.qty || 1 }, Number(value) || 1)
          : { ...existing, [field]: value };
      item.fin_wt = calculateFineWeight(Number(item.net_wt) || 0, Number(item.purity) || 0);
      item.amount = roundTo(item.fin_wt * (Number(item.rate) || 0), 2);
      item.total_amt = roundTo(item.amount + (Number(item.making_on_qty) || 0), 2);
      updated[index] = item;
      return updated;
    });
  };

  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handlePullUrdStock = () => {
    const urdItems = stockItems.filter((s) => s.is_urd && (s.net_wt || 0) > 0);
    if (urdItems.length === 0) {
      setStatusMsg({ type: 'error', text: 'No URD Old Gold scrap items currently in stock.' });
      return;
    }
    const pulled: RefineryMaterialInItem[] = urdItems.map((u, idx) => {
      const fin = calculateFineWeight(u.net_wt, u.purity || 88);
      const amt = roundTo(fin * (goldRate || 7650), 2);
      return {
        id: `ri-urd-${u.id}`,
        no: idx + 1,
        trans_type: 'URD Stock Melt',
        item_name: u.item_name,
        gross_wt: u.gross_wt,
        net_wt: u.net_wt,
        purity: u.purity || 88,
        fin_wt: fin,
        rate: goldRate || 7650,
        amount: amt,
        refinery_loss: roundTo(u.net_wt * 0.005, 3),
        refinery_profit: 0,
        making_on_qty: 500,
        total_amt: roundTo(amt + 500, 2),
      };
    });
    setItems(pulled);
  };

  const handleSave = () => {
    if (!header.refinery_name.trim() || items.length === 0) return;
    const record: RefineryRecord = {
      id: `ref-${Date.now()}`,
      header,
      items,
      weight_summary: weightSummary,
      calculation,
      created_at: new Date().toISOString(),
    };
    onSaveRefinery(record);
    setStatusMsg({
      type: 'success',
      text: `Refinery batch ${header.invoice_no} saved — ${recoveredFineWt.toFixed(3)}g 999 Pure Gold added to Stock & GST ITC posted!`,
    });
  };

  const cardCls = isDark
    ? 'bg-white/[0.04] border-white/15 text-slate-100'
    : 'bg-white border-slate-300/80 text-slate-800 shadow-xs';
  const inputCls = isDark
    ? 'bg-slate-800/90 border-white/20 text-white'
    : 'bg-white border-slate-300 text-slate-900';

  return (
    <div className="space-y-2.5 animate-in fade-in duration-150">
      {statusMsg && (
        <div
          className={`px-3 py-2 rounded-lg text-xs font-medium border flex items-center justify-between ${
            statusMsg.type === 'success'
              ? isDark
                ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-300'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : isDark
                ? 'bg-rose-950/60 border-rose-700/60 text-rose-300'
                : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{statusMsg.text}</span>
          <button type="button" onClick={() => setStatusMsg(null)} className="opacity-70 hover:opacity-100">
            ×
          </button>
        </div>
      )}
      {/* Required Fields Header */}
      <div className={`border rounded-xl p-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs ${cardCls}`}>
        <div className="col-span-2 sm:col-span-1">
          <label className="block text-[10.5px] font-bold mb-1 opacity-80">Refinery / Assayer *</label>
          <input
            type="text"
            value={header.refinery_name}
            onChange={(e) => setHeader({ ...header, refinery_name: e.target.value })}
            className={`w-full px-2.5 py-1 border rounded-lg font-medium ${inputCls}`}
          />
        </div>
        <div>
          <label className="block text-[10.5px] font-bold mb-1 opacity-80">Invoice Date *</label>
          <input
            type="date"
            value={header.invoice_date}
            onChange={(e) => setHeader({ ...header, invoice_date: e.target.value })}
            className={`w-full px-2 py-1 border rounded-lg font-mono text-[11px] ${inputCls}`}
          />
        </div>
        <div>
          <label className="block text-[10.5px] font-bold mb-1 opacity-80">Supply State (GST)</label>
          <select
            value={header.state}
            onChange={(e) => setHeader({ ...header, state: e.target.value })}
            className={`w-full px-2 py-1 border rounded-lg text-xs ${inputCls}`}
          >
            {GST_STATES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        <div className="flex items-end justify-between gap-2 pb-0.5">
          <label className="flex items-center space-x-1.5 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={header.gst_not_required}
              onChange={(e) => setHeader({ ...header, gst_not_required: e.target.checked })}
              className="w-3.5 h-3.5 accent-[#97144d]"
            />
            <span>GST Exempt</span>
          </label>
          <button
            type="button"
            onClick={handlePullUrdStock}
            className="px-2 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold flex items-center space-x-1 cursor-pointer"
          >
            <Sparkles className="w-3 h-3" />
            <span>Load URD Stock</span>
          </button>
        </div>
      </div>

      {/* Scrap Melting Grid */}
      <div className={`border rounded-xl p-2 space-y-1.5 ${cardCls}`}>
        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-bold uppercase tracking-wider flex items-center space-x-1.5">
            <Scale className="w-3.5 h-3.5 text-amber-500" />
            <span>Melting Scrap Lots ({items.length})</span>
          </span>
          <button
            type="button"
            onClick={() =>
              setItems((prev) => [
                ...prev,
                {
                  id: `ri-${Date.now()}`,
                  no: prev.length + 1,
                  trans_type: 'Old Gold Scrap',
                  item_name: 'Scrap Gold Mix',
                  gross_wt: 25,
                  net_wt: 24.5,
                  purity: 90,
                  fin_wt: 22.05,
                  rate: goldRate || 7650,
                  amount: roundTo(22.05 * (goldRate || 7650), 2),
                  refinery_loss: 0.2,
                  refinery_profit: 0,
                  making_on_qty: 400,
                  total_amt: roundTo(22.05 * (goldRate || 7650) + 400, 2),
                },
              ])
            }
            className="px-2.5 py-0.5 rounded-lg bg-[#97144d] text-white text-[11px] font-bold flex items-center space-x-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>Add Scrap Lot</span>
          </button>
        </div>

        <div className={`overflow-x-auto border rounded-lg ${isDark ? 'border-white/15' : 'border-slate-200'}`}>
          <table className="w-full text-left text-xs border-collapse">
            <thead className={isDark ? 'bg-white/5 text-slate-200 border-b border-white/15' : 'bg-slate-50 text-slate-700 border-b border-slate-200'}>
              <tr>
                <th className="p-2 w-8 text-center">#</th>
                <th className="p-2 min-w-[170px]">Item Description *</th>
                <th className="p-2 w-16 text-center">Qty</th>
                <th className="p-2 w-20 text-right">Gross (g)</th>
                <th className="p-2 w-20 text-right">Net (g) *</th>
                <th className="p-2 w-16 text-center">Purity %</th>
                <th className="p-2 w-20 text-right">Pure Fine</th>
                <th className="p-2 w-20 text-right">Loss (g)</th>
                <th className="p-2 w-24 text-right">Rate/g *</th>
                <th className="p-2 w-24 text-right">Amount</th>
                <th className="p-2 w-8 text-center">✕</th>
              </tr>
            </thead>
            <tbody className={`divide-y font-mono text-[11px] ${isDark ? 'divide-white/10' : 'divide-slate-200'}`}>
              {items.map((it, idx) => (
                <tr key={it.id} className={isDark ? 'hover:bg-white/[0.03]' : 'hover:bg-slate-50'}>
                  <td className="p-1.5 text-center opacity-60">{idx + 1}</td>
                  <td className="p-1.5 font-sans">
                    <SmartAutocompleteInput
                      value={it.item_name}
                      onChange={(val) => updateItem(idx, 'item_name', val)}
                      options={refineryItemOptions}
                      onSelect={(opt) => {
                        const p = opt.data;
                        setItems((prev) =>
                          prev.map((row, rIdx) => {
                            if (rIdx !== idx) return row;
                            const nextNet = p.netWt || p.grossWt || row.net_wt;
                            const nextPur = p.purity || row.purity;
                            const nextRate = p.ratePerGm || row.rate;
                            const nextFin = calculateFineWeight(nextNet, nextPur);
                            const amt = roundTo(nextFin * nextRate, 2);
                            return {
                              ...row,
                              item_name: p.name,
                              gross_wt: p.grossWt || row.gross_wt,
                              net_wt: nextNet,
                              purity: nextPur,
                              rate: nextRate,
                              fin_wt: nextFin,
                              amount: amt,
                              total_amt: roundTo(amt + (row.making_on_qty || 0), 2),
                            };
                          })
                        );
                      }}
                      placeholder="Search scrap / stock item..."
                      className={`w-full px-2 py-1 border rounded text-xs font-medium ${inputCls}`}
                    />
                  </td>
                  <td className="p-1.5">
                    <input
                      type="number"
                      min={1}
                      value={it.qty || 1}
                      onChange={(e) => updateItem(idx, 'qty', Math.max(1, parseInt(e.target.value, 10) || 1))}
                      className={`w-full px-1 py-1 border rounded text-center text-xs font-bold ${inputCls}`}
                    />
                  </td>
                  <td className="p-1.5">
                    <input
                      type="number"
                      step={0.001}
                      value={it.gross_wt}
                      onChange={(e) => updateItem(idx, 'gross_wt', parseFloat(e.target.value) || 0)}
                      className={`w-full px-1.5 py-1 border rounded text-right text-xs ${inputCls}`}
                    />
                  </td>
                  <td className="p-1.5">
                    <input
                      type="number"
                      min={1}
                      value={it.qty || 1}
                      onChange={(e) => updateItem(idx, 'qty', Math.max(1, parseInt(e.target.value, 10) || 1))}
                      className={`w-full px-1 py-1 border rounded text-center text-xs font-bold ${inputCls}`}
                    />
                  </td>
                  <td className="p-1.5">
                    <input
                      type="number"
                      step={0.001}
                      value={it.net_wt}
                      onChange={(e) => updateItem(idx, 'net_wt', parseFloat(e.target.value) || 0)}
                      className={`w-full px-1.5 py-1 border rounded text-right text-xs font-bold ${inputCls}`}
                    />
                  </td>
                  <td className="p-1.5">
                    <input
                      type="number"
                      step={0.1}
                      value={it.purity}
                      onChange={(e) => updateItem(idx, 'purity', parseFloat(e.target.value) || 0)}
                      className={`w-full px-1 py-1 border rounded text-center text-xs ${inputCls}`}
                    />
                  </td>
                  <td className="p-1.5 text-right font-bold text-amber-500">{formatWeight(it.fin_wt)}</td>
                  <td className="p-1.5">
                    <input
                      type="number"
                      min={1}
                      value={it.qty || 1}
                      onChange={(e) => updateItem(idx, 'qty', Math.max(1, parseInt(e.target.value, 10) || 1))}
                      className={`w-full px-1 py-1 border rounded text-center text-xs font-bold ${inputCls}`}
                    />
                  </td>
                  <td className="p-1.5">
                    <input
                      type="number"
                      step={0.001}
                      value={it.refinery_loss}
                      onChange={(e) => updateItem(idx, 'refinery_loss', parseFloat(e.target.value) || 0)}
                      className={`w-full px-1 py-1 border rounded text-right text-xs text-rose-500 ${inputCls}`}
                    />
                  </td>
                  <td className="p-1.5">
                    <input
                      type="number"
                      value={it.rate}
                      onChange={(e) => updateItem(idx, 'rate', parseFloat(e.target.value) || 0)}
                      className={`w-full px-1.5 py-1 border rounded text-right text-xs ${inputCls}`}
                    />
                  </td>
                  <td className="p-1.5 text-right font-bold text-emerald-500">{formatCurrency(it.total_amt)}</td>
                  <td className="p-1.5 text-center">
                    <button
                      type="button"
                      onClick={() => setItems(items.filter((_, i) => i !== idx))}
                      className="text-rose-500 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inline Yield + GST Settlement Strip */}
      <div className={`border rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-3 text-xs ${cardCls}`}>
        <div className="flex flex-wrap items-center gap-4 font-mono">
          <div>
            <span className="opacity-70 font-sans">Net Scrap:</span> <strong>{formatWeight(totNet)}</strong>
          </div>
          <div>
            <span className="opacity-70 font-sans">Loss:</span> <strong className="text-rose-500">{formatWeight(totLoss)}</strong>
          </div>
          <div>
            <span className="opacity-70 font-sans">999 Yield to Stock:</span>{' '}
            <strong className="text-amber-500 text-sm">{formatWeight(recoveredFineWt)}</strong>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono">
          <div className="flex items-center space-x-1.5 text-[11px]">
            <span className="opacity-70 font-sans">Cash Paid:</span>
            <input
              type="number"
              value={cashPaid}
              onChange={(e) => setCashPaid(parseFloat(e.target.value) || 0)}
              className={`w-24 px-2 py-0.5 border rounded text-right ${inputCls}`}
            />
          </div>
          <div className="flex items-center space-x-1.5 text-[11px]">
            <span className="opacity-70 font-sans">Bank Paid:</span>
            <input
              type="number"
              value={bankPaid}
              onChange={(e) => setBankPaid(parseFloat(e.target.value) || 0)}
              className={`w-24 px-2 py-0.5 border rounded text-right ${inputCls}`}
            />
          </div>
          <div>
            <span className="opacity-70 font-sans">
              {header.gst_not_required ? 'GST Exempt' : interState ? 'IGST (3%)' : 'CGST+SGST (3%)'}:
            </span>{' '}
            <strong>{formatCurrency(taxCalc.gstAmt)}</strong>
          </div>
          <div>
            <span className="opacity-70 font-sans">Grand Bill:</span>{' '}
            <strong className="text-emerald-500 text-sm">{formatCurrency(grandBill)}</strong>
          </div>
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={handleSave}
            className="flex items-center space-x-1.5 px-4 py-1.5 rounded-lg bg-[#97144d] hover:bg-[#831244] text-white text-xs font-bold shadow cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Yield, Add 999 Stock & Post GST</span>
          </button>
          <button
            type="button"
            onClick={() => setShowPrint(true)}
            className={`flex items-center space-x-1 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
              isDark ? 'bg-white/5 text-slate-200 border-white/15 hover:bg-white/10' : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
            }`}
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className={`flex items-center space-x-1 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
            isDark ? 'bg-white/5 text-slate-200 border-white/15 hover:bg-white/10' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
          }`}
        >
          <XCircle className="w-3.5 h-3.5" />
          <span>Close</span>
        </button>
      </div>

      <PrintVoucherModal
        isOpen={showPrint}
        onClose={() => setShowPrint(false)}
        voucherType="Refinery"
        companyName={companyName}
        address={address}
        gstin={gstin}
        huidLicense={huidLicense}
        data={{ header, items, calculation }}
      />
    </div>
  );
};
