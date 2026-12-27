import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, Tag, CheckCircle2, Sparkles, CheckSquare, Square, X, Layers } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { formatWeight } from '../../utils/calculations';
import { resolveActiveTenantProfile } from '../../utils/tenantEngine';

export interface ThermalTagRecord {
  id: string;
  tagNo: string;
  itemName: string;
  itemType?: string;
  purity: number | string;
  grossWt: number;
  netWt: number;
  stoneWt?: number;
  huid?: string;
  size?: string;
  makingInfo?: string;
  imageUrl?: string;
}

/**
 * Deterministic Code-128 style SVG barcode graphic for thermal label previews.
 */
export const BarcodeSvg: React.FC<{ value: string; width?: number; height?: number }> = ({
  value,
  width = 160,
  height = 32,
}) => {
  const bars = useMemo(() => {
    const chars = (value || 'TAG916').toUpperCase();
    const pattern: { x: number; w: number }[] = [];
    let currentX = 4;
    for (let i = 0; i < chars.length; i++) {
      const code = chars.charCodeAt(i) || 65;
      const w1 = (code % 3) + 1.2;
      const space1 = ((code * 2) % 3) + 1.2;
      const w2 = ((code * 3) % 2) + 1.4;
      const space2 = ((code * 4) % 2) + 1.2;
      pattern.push({ x: currentX, w: w1 });
      currentX += w1 + space1;
      pattern.push({ x: currentX, w: w2 });
      currentX += w2 + space2;
    }
    return { pattern, totalWidth: currentX + 6 };
  }, [value]);

  return (
    <svg viewBox={`0 0 ${bars.totalWidth} ${height}`} style={{ width: `${width}px`, height: `${height}px` }}>
      <rect x={1} y={0} width={2} height={height} fill="#0f172a" />
      <rect x={4} y={0} width={1.5} height={height} fill="#0f172a" />
      {bars.pattern.map((bar, idx) => (
        <rect key={idx} x={bar.x} y={0} width={bar.w} height={height} fill="#0f172a" />
      ))}
      <rect x={bars.totalWidth - 3} y={0} width={2} height={height} fill="#0f172a" />
    </svg>
  );
};

interface ThermalLabelMarkupProps {
  tag: ThermalTagRecord;
  labelStyle: 'dumbbell' | 'sticker';
  companyName?: string;
  huidLicense?: string;
}

export const ThermalLabelMarkup: React.FC<ThermalLabelMarkupProps> = ({
  tag,
  labelStyle,
  companyName,
  huidLicense,
}) => {
  const activeProfile = resolveActiveTenantProfile();
  const brandTitle = (companyName || activeProfile.company_name || 'Swarna ERP').toUpperCase();
  const brandSubtitle = huidLicense || activeProfile.huid_license || 'HM-916 • BIS HALLMARKED';
  if (labelStyle === 'dumbbell') {
    return (
      <div className="flex items-center select-all">
        <div
          style={{ backgroundColor: '#ffffff', color: '#0f172a' }}
          className="w-[155px] rounded-l-lg border border-slate-300 px-2.5 py-2 shadow-sm flex flex-col items-center justify-between"
        >
          <div className="w-full text-center border-b border-slate-200 pb-0.5 mb-1">
            <span style={{ color: '#97144d' }} className="font-bold text-[10px] tracking-wide block font-serif truncate">
              {brandTitle}
            </span>
            <span style={{ color: '#64748b' }} className="text-[8px] font-mono block truncate">
              {brandSubtitle}
            </span>
          </div>
          <BarcodeSvg value={tag.tagNo} width={132} height={28} />
          <span style={{ color: '#0f172a' }} className="text-[10px] font-mono font-bold mt-0.5 tracking-wider">
            {tag.tagNo}
          </span>
        </div>

        <div
          style={{ backgroundColor: '#ffffff' }}
          className="w-6 h-4 border-y border-slate-300 flex items-center justify-center shadow-2xs"
        >
          <span className="w-3 border-b border-dashed border-slate-400" />
        </div>

        <div
          style={{ backgroundColor: '#ffffff', color: '#0f172a' }}
          className="w-[155px] rounded-r-lg border border-slate-300 px-2.5 py-2 shadow-sm flex flex-col justify-between text-[9.5px] font-mono leading-tight"
        >
          <div style={{ color: '#0f172a' }} className="font-bold truncate border-b border-slate-200 pb-0.5 mb-1">
            {tag.itemName}
          </div>
          <div className="flex justify-between">
            <span style={{ color: '#64748b' }}>GROSS:</span>
            <span style={{ color: '#0f172a' }} className="font-bold">{formatWeight(tag.grossWt)}</span>
          </div>
          <div className="flex justify-between">
            <span style={{ color: '#64748b' }}>NET:</span>
            <span style={{ color: '#047857' }} className="font-bold">{formatWeight(tag.netWt)}</span>
          </div>
          <div className="flex justify-between">
            <span style={{ color: '#64748b' }}>PURITY:</span>
            <span style={{ color: '#0f172a' }} className="font-bold">{tag.purity}%</span>
          </div>
          <div className="flex justify-between">
            <span style={{ color: '#64748b' }}>HUID:</span>
            <span style={{ color: '#b45309' }} className="font-bold">{tag.huid || 'N/A'}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{ backgroundColor: '#ffffff', color: '#0f172a' }}
      className="w-[260px] rounded-xl border border-slate-300 p-2.5 shadow-sm"
    >
      <div className="text-center pb-1 border-b border-slate-200">
        <span style={{ color: '#97144d' }} className="font-bold text-xs block font-serif truncate">
          {brandTitle}
        </span>
        <span style={{ color: '#64748b' }} className="text-[9px] font-mono block truncate">
          {brandSubtitle}
        </span>
      </div>
      <div className="py-1.5 flex flex-col items-center">
        <BarcodeSvg value={tag.tagNo} width={185} height={32} />
        <span style={{ color: '#0f172a' }} className="text-[10px] font-mono font-bold mt-0.5">
          {tag.tagNo}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px] font-mono border-t border-slate-200 pt-1">
        <div className="truncate">
          ITEM: <span className="font-bold">{tag.itemType || 'Gold'} ({tag.purity}%)</span>
        </div>
        <div>
          HUID: <span style={{ color: '#b45309' }} className="font-bold">{tag.huid || 'N/A'}</span>
        </div>
        <div>
          GROSS: <span className="font-bold">{formatWeight(tag.grossWt)}</span>
        </div>
        <div>
          NET: <span className="font-bold">{formatWeight(tag.netWt)}</span>
        </div>
      </div>
    </div>
  );
};

interface BulkBarcodePrintSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  tags: ThermalTagRecord[];
  initialStyle?: 'dumbbell' | 'sticker';
  onAfterPrint?: (printedTagNos: string[]) => void;
  companyName?: string;
  huidLicense?: string;
}

export const BulkBarcodePrintSheetModal: React.FC<BulkBarcodePrintSheetModalProps> = ({
  isOpen,
  onClose,
  tags,
  initialStyle = 'dumbbell',
  onAfterPrint,
  companyName,
  huidLicense,
}) => {
  const { isDark } = useTheme();
  const [labelStyle, setLabelStyle] = useState<'dumbbell' | 'sticker'>(initialStyle);
  const [copiesPerTag, setCopiesPerTag] = useState(1);
  const [printedBanner, setPrintedBanner] = useState<string | null>(null);

  if (!isOpen || typeof document === 'undefined') return null;

  const expandedTags = tags.flatMap((t) =>
    Array.from({ length: Math.max(1, copiesPerTag) }, (_, copyIdx) => ({
      ...t,
      renderKey: `${t.id}-${copyIdx}`,
    }))
  );

  const triggerBulkPrint = () => {
    setPrintedBanner(`Queued ${expandedTags.length} barcode label(s) across ${tags.length} unique SKU(s) for thermal printing.`);
    onAfterPrint?.(tags.map((t) => t.tagNo));
    setTimeout(() => {
      try {
        window.print();
      } catch {
        // Ignore in headless print-restricted sandboxes
      }
    }, 100);
  };

  return createPortal(
    <div
      data-modal-layer="true"
      style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
      className="fixed inset-0 z-[130] flex items-center justify-center p-3 bg-slate-950/65 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full max-w-5xl max-h-[90vh] rounded-2xl border shadow-2xl overflow-hidden flex flex-col text-xs ${
          isDark ? 'bg-[#0b1324] border-white/20 text-slate-100' : 'bg-white border-slate-300 text-slate-900'
        }`}
      >
        <div className="px-4 py-3 bg-gradient-to-r from-[#880d43] via-[#97144d] to-[#6a0a34] text-white flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <Layers className="w-4 h-4 text-amber-300" />
            <div>
              <h3 className="text-sm font-bold leading-tight">Bulk Barcode Thermal Print Studio</h3>
              <p className="text-[10.5px] text-rose-100">
                {tags.length} unique tag(s) selected • {expandedTags.length} total thermal label(s) ready
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <div className="inline-flex rounded-lg bg-black/25 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setLabelStyle('dumbbell')}
                className={`px-2.5 py-1 rounded-md font-bold cursor-pointer ${
                  labelStyle === 'dumbbell' ? 'bg-white text-[#97144d]' : 'text-rose-100'
                }`}
              >
                Dumbbell
              </button>
              <button
                type="button"
                onClick={() => setLabelStyle('sticker')}
                className={`px-2.5 py-1 rounded-md font-bold cursor-pointer ${
                  labelStyle === 'sticker' ? 'bg-white text-[#97144d]' : 'text-rose-100'
                }`}
              >
                Sticker
              </button>
            </div>
            <label className="flex items-center space-x-1 text-[11px] bg-black/20 px-2 py-1 rounded-lg">
              <span>Copies/Tag:</span>
              <input
                type="number"
                min={1}
                max={20}
                value={copiesPerTag}
                onChange={(e) => setCopiesPerTag(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="w-11 px-1 py-0.5 rounded bg-white text-slate-900 text-center font-mono font-bold"
              />
            </label>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {printedBanner && (
          <div className="px-4 py-2 bg-emerald-600/15 border-b border-emerald-500/30 text-emerald-500 font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{printedBanner}</span>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-2 gap-4 justify-items-center bg-slate-100/70 text-slate-900">
          {expandedTags.map((item) => (
            <div
              key={item.renderKey}
              className="p-2.5 rounded-xl border border-slate-300 bg-white shadow-xs flex flex-col items-center gap-1.5"
            >
              <div className="w-full flex items-center justify-between text-[10px] font-mono text-slate-500 px-1">
                <span>{item.tagNo}</span>
                <span>{item.purity}% • {formatWeight(item.netWt)}</span>
              </div>
              <ThermalLabelMarkup
                tag={item}
                labelStyle={labelStyle}
                companyName={companyName}
                huidLicense={huidLicense}
              />
            </div>
          ))}
        </div>

        <div
          className={`px-4 py-3 border-t flex items-center justify-between ${
            isDark ? 'border-white/10 bg-[#080f1d]' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <span className="text-[11px] opacity-75">
            Supports 203/300 DPI TSC, Zebra & Godex jewellery thermal rolls.
          </span>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={onClose}
              className={`px-3.5 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                isDark ? 'border-white/20 hover:bg-white/10' : 'border-slate-300 hover:bg-slate-100'
              }`}
            >
              Close
            </button>
            <button
              type="button"
              onClick={triggerBulkPrint}
              disabled={expandedTags.length === 0}
              className="px-4 py-1.5 rounded-lg bg-[#97144d] hover:bg-[#831244] disabled:opacity-40 text-white font-bold flex items-center space-x-1.5 cursor-pointer shadow"
            >
              <Printer className="w-4 h-4" />
              <span>Print {expandedTags.length} Labels</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

interface ThermalTagPreviewPanelProps {
  tags: ThermalTagRecord[];
  selectedTagId?: string;
  onSelectTag?: (tag: ThermalTagRecord) => void;
  title?: string;
  listTitle?: string;
  compact?: boolean;
  onBulkPrinted?: (tagNos: string[]) => void;
  companyName?: string;
  huidLicense?: string;
}

export const ThermalTagPreviewPanel: React.FC<ThermalTagPreviewPanelProps> = ({
  tags,
  selectedTagId,
  onSelectTag,
  title = 'Thermal Tag Studio (50mm × 12mm Dumbbell)',
  listTitle = 'Existing Tags',
  compact = false,
  onBulkPrinted,
  companyName,
  huidLicense,
}) => {
  const { isDark } = useTheme();
  const [internalSelectedId, setInternalSelectedId] = useState<string>(tags[0]?.id || '');
  const [printCopies, setPrintCopies] = useState<number>(1);
  const [labelStyle, setLabelStyle] = useState<'dumbbell' | 'sticker'>('dumbbell');
  const [printNotice, setPrintNotice] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<string[]>(() => tags.map((t) => t.id));
  const [showBulkModal, setShowBulkModal] = useState(false);

  useEffect(() => {
    setCheckedIds(tags.map((t) => t.id));
  }, [tags]);

  const activeTag = useMemo(() => {
    const id = selectedTagId || internalSelectedId;
    return tags.find((t) => t.id === id) || tags[0] || null;
  }, [tags, selectedTagId, internalSelectedId]);

  const selectedBulkTags = useMemo(
    () => tags.filter((t) => checkedIds.includes(t.id)),
    [tags, checkedIds]
  );

  const panelBox = isDark
    ? 'bg-white/5 border-white/15 text-slate-100'
    : 'bg-slate-50/90 border-slate-200 text-slate-800';

  const mutedText = isDark ? 'text-slate-400' : 'text-slate-500';

  if (!activeTag || tags.length === 0) {
    return (
      <div className={`border rounded-xl p-6 text-center space-y-2 ${panelBox}`}>
        <Tag className={`w-7 h-7 mx-auto ${isDark ? 'text-rose-400' : 'text-[#97144d]'}`} />
        <p className="font-bold text-xs">No Added Tagged Stock to Preview</p>
        <p className={`text-[11px] max-w-md mx-auto ${mutedText}`}>
          Only actually saved Opening Stock items (weight &gt; 0) and generated Vault Barcodes appear here. Non-added presets are excluded.
        </p>
      </div>
    );
  }

  const handleSelect = (tag: ThermalTagRecord) => {
    setInternalSelectedId(tag.id);
    onSelectTag?.(tag);
  };

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handlePrint = () => {
    setPrintNotice(`Sent ${printCopies} label(s) for ${activeTag.tagNo} to thermal printer queue`);
    onBulkPrinted?.([activeTag.tagNo]);
    setTimeout(() => setPrintNotice(null), 2600);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
      {/* Left Column: Thermal Tag Visual Studio */}
      <div className={`md:col-span-7 border rounded-xl p-3 flex flex-col justify-between gap-2.5 ${panelBox}`}>
        <div className="flex items-center justify-between gap-2 border-b pb-1.5 border-dashed border-slate-300/40">
          <div className="flex items-center space-x-1.5">
            <Tag className={`w-3.5 h-3.5 ${isDark ? 'text-rose-400' : 'text-[#97144d]'}`} />
            <span className="font-bold text-[11px]">{title}</span>
          </div>
          <div className={`inline-flex rounded-lg p-0.5 border text-[10px] font-semibold ${
            isDark ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'
          }`}>
            <button
              type="button"
              onClick={() => setLabelStyle('dumbbell')}
              className={`px-2 py-0.5 rounded-md cursor-pointer transition ${
                labelStyle === 'dumbbell'
                  ? 'bg-[#97144d] text-white'
                  : mutedText
              }`}
            >
              Dumbbell
            </button>
            <button
              type="button"
              onClick={() => setLabelStyle('sticker')}
              className={`px-2 py-0.5 rounded-md cursor-pointer transition ${
                labelStyle === 'sticker'
                  ? 'bg-[#97144d] text-white'
                  : mutedText
              }`}
            >
              Sticker
            </button>
          </div>
        </div>

        {/* Physical White Thermal Paper Mockup + Optional Ornament Image */}
        <div className="flex flex-wrap items-center justify-center gap-3 py-1">
          <ThermalLabelMarkup
            tag={activeTag}
            labelStyle={labelStyle}
            companyName={companyName}
            huidLicense={huidLicense}
          />
          {activeTag.imageUrl && (
            <div className="w-16 h-16 rounded-lg overflow-hidden border border-slate-300 shadow-xs bg-white shrink-0">
              <img src={activeTag.imageUrl} alt={activeTag.tagNo} className="w-full h-full object-cover" />
            </div>
          )}
        </div>

        {/* Selected Tag Spec + Print Trigger */}
        <div className={`pt-2 flex flex-wrap items-center justify-between gap-2 border-t ${
          isDark ? 'border-white/10' : 'border-slate-200'
        }`}>
          <div className="flex items-center space-x-2">
            <span className={`text-[11px] font-semibold ${mutedText}`}>Copies:</span>
            <input
              type="number"
              min={1}
              max={50}
              value={printCopies}
              onChange={(e) => setPrintCopies(Math.max(1, parseInt(e.target.value, 10) || 1))}
              className={`w-12 h-6.5 px-1 text-center font-mono text-xs border rounded ${
                isDark
                  ? 'bg-slate-900 border-white/20 text-white'
                  : 'bg-white border-slate-300 text-slate-900'
              }`}
            />
            {printNotice ? (
              <span className="text-[10px] font-semibold text-emerald-500 flex items-center space-x-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{printNotice}</span>
              </span>
            ) : (
              <span className={`text-[10px] font-mono hidden sm:inline ${mutedText}`}>
                {activeTag.size ? `Size ${activeTag.size} • ` : ''}Ready 203 DPI
              </span>
            )}
          </div>

          <div className="flex items-center space-x-1.5">
            <button
              type="button"
              onClick={handlePrint}
              className="px-3 py-1 bg-[#97144d] hover:bg-[#831244] text-white font-bold rounded-lg flex items-center space-x-1.5 cursor-pointer shadow-xs transition active:scale-95"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Tag</span>
            </button>
            <button
              type="button"
              disabled={selectedBulkTags.length === 0}
              onClick={() => setShowBulkModal(true)}
              className="px-3 py-1 bg-indigo-700 hover:bg-indigo-800 disabled:opacity-40 text-white font-bold rounded-lg flex items-center space-x-1.5 cursor-pointer shadow-xs transition active:scale-95"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Bulk Print ({selectedBulkTags.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Right Column: Live Tag Queue with Multi-Select Checkboxes */}
      <div className={`md:col-span-5 border rounded-xl p-2.5 flex flex-col ${panelBox}`}>
        <div className="flex items-center justify-between mb-1.5 gap-2">
          <span className="font-bold text-xs flex items-center space-x-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>{listTitle} ({tags.length})</span>
          </span>
          <button
            type="button"
            onClick={() =>
              setCheckedIds(checkedIds.length === tags.length ? [] : tags.map((t) => t.id))
            }
            className="text-[10px] font-bold text-[#97144d] hover:underline flex items-center space-x-1 cursor-pointer"
          >
            {checkedIds.length === tags.length ? (
              <CheckSquare className="w-3 h-3" />
            ) : (
              <Square className="w-3 h-3" />
            )}
            <span>{checkedIds.length === tags.length ? 'Uncheck All' : 'Select All'}</span>
          </button>
        </div>

        <div className={`flex-1 overflow-y-auto space-y-1 pr-1 ${compact ? 'max-h-[205px]' : 'max-h-[240px]'}`}>
          {tags.map((t) => {
            const isSelected = activeTag.id === t.id;
            const isChecked = checkedIds.includes(t.id);
            return (
              <div
                key={t.id}
                onClick={() => handleSelect(t)}
                className={`w-full text-left p-1.5 rounded-lg border text-xs cursor-pointer transition flex items-start gap-2 ${
                  isSelected
                    ? isDark
                      ? 'border-[#97144d] bg-[#97144d]/25 text-white font-bold'
                      : 'border-[#97144d] bg-rose-50 text-[#97144d] font-bold'
                    : isDark
                    ? 'border-white/10 hover:bg-white/10 text-slate-200'
                    : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-800'
                }`}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => {}}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleCheck(t.id);
                  }}
                  className="mt-0.5 rounded accent-[#97144d] cursor-pointer shrink-0"
                  title="Include in Bulk Print"
                />
                {t.imageUrl && (
                  <img
                    src={t.imageUrl}
                    alt={t.tagNo}
                    className="w-8 h-8 rounded object-cover border border-slate-300 shrink-0"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between font-mono text-[11px]">
                    <span>{t.tagNo}</span>
                    <span className={isDark ? 'text-amber-300' : 'text-amber-600'}>{t.huid || 'NO-HUID'}</span>
                  </div>
                  <div className={`text-[10.5px] font-semibold leading-snug break-words ${mutedText}`}>{t.itemName}</div>
                  <div className="text-[10px] font-mono text-emerald-500 flex justify-between mt-0.5">
                    <span>Gr: {formatWeight(t.grossWt)}</span>
                    <span>Net: {formatWeight(t.netWt)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <BulkBarcodePrintSheetModal
        isOpen={showBulkModal}
        onClose={() => setShowBulkModal(false)}
        tags={selectedBulkTags}
        initialStyle={labelStyle}
        onAfterPrint={onBulkPrinted}
        companyName={companyName}
        huidLicense={huidLicense}
      />
    </div>
  );
};
