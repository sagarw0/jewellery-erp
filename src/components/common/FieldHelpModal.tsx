import React from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle, X } from 'lucide-react';
import { MASTER_FIELD_DICTIONARY } from '../../utils/fieldDictionary';
import { FieldDictionaryEntry } from '../../types/erp';
import { useTheme } from '../../context/ThemeContext';

interface FieldHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
  screenName: string;
}

export const FieldHelpModal: React.FC<FieldHelpModalProps> = ({
  isOpen,
  onClose,
  screenName,
}) => {
  const { isDark } = useTheme();
  if (!isOpen) return null;

  const relevantFields: FieldDictionaryEntry[] = MASTER_FIELD_DICTIONARY.filter(
    (f: FieldDictionaryEntry) => f.screen.toLowerCase().includes(screenName.toLowerCase()) || screenName === 'All'
  );

  const node = (
    <div
      data-modal-layer="true"
      style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
      className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center z-[110] p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`border rounded-2xl w-full max-w-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 ${
          isDark ? 'bg-[#0b1324] border-white/20 text-white' : 'bg-white border-slate-300/90 text-slate-800'
        }`}
      >
        <div className="px-5 py-3 bg-gradient-to-r from-[#880d43] via-[#97144d] to-[#6a0a34] text-white flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <HelpCircle className="w-5 h-5 text-amber-300" />
            <h3 className="text-sm font-bold tracking-wide">
              Field Dictionary & Business Rules ({screenName})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 max-h-[60vh] overflow-y-auto space-y-2.5 text-xs">
          <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Preserved definitions and database column mapping for this form per Spec #40-41.
          </p>

          <div className="space-y-2">
            {relevantFields.map((field: FieldDictionaryEntry, idx: number) => (
              <div
                key={`${field.screen}-${field.database_field}-${idx}`}
                className={`p-3 rounded-xl border transition-colors space-y-1.5 ${
                  isDark
                    ? 'bg-white/5 border-white/10 hover:border-rose-400/50'
                    : 'bg-slate-50 border-slate-200 hover:border-amber-300'
                }`}
              >
                <div className="flex justify-between items-center">
                  <span className={`font-bold text-xs ${isDark ? 'text-white' : 'text-slate-900'}`}>{field.ui_label}</span>
                  <span className={`font-mono text-[10px] px-2 py-0.5 rounded font-bold ${
                    isDark ? 'bg-sky-500/20 text-sky-300' : 'bg-sky-100 text-blue-800'
                  }`}>
                    {field.database_field}
                  </span>
                </div>
                <p className={`text-[11px] leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  {field.business_meaning}
                </p>
                <div className={`flex items-center space-x-3 text-[10px] pt-1 border-t font-mono ${
                  isDark ? 'text-slate-400 border-white/10' : 'text-slate-500 border-slate-200/60'
                }`}>
                  <span>Type: <strong className={isDark ? 'text-slate-200' : 'text-slate-700'}>{field.type}</strong></span>
                  <span>•</span>
                  <span>Mandatory: <strong className={field.mandatory ? 'text-rose-500' : isDark ? 'text-slate-300' : 'text-slate-600'}>{field.mandatory ? 'Yes' : 'No'}</strong></span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className={`p-3 border-t flex justify-end ${
          isDark ? 'bg-[#080f1d] border-white/10' : 'bg-slate-50 border-slate-200'
        }`}>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-[#97144d] hover:bg-[#831244] text-white shadow-xs text-xs font-bold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(node, document.body);
  }
  return node;
};
