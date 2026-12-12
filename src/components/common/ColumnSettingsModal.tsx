import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { ColumnSetting } from '../../types/erp';
import { Sliders, Eye, EyeOff, Check, X } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

interface ColumnSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  columns: ColumnSetting[];
  onSave: (columns: ColumnSetting[]) => void;
}

export const ColumnSettingsModal: React.FC<ColumnSettingsModalProps> = ({
  isOpen,
  onClose,
  columns,
  onSave,
}) => {
  const { isDark } = useTheme();
  const [cols, setCols] = useState<ColumnSetting[]>([...columns]);

  if (!isOpen) return null;

  const toggleVisibility = (id: string) => {
    setCols(cols.map((c) => (c.id === id ? { ...c, visible: !c.visible } : c)));
  };

  const handleWidthChange = (id: string, width: number) => {
    setCols(cols.map((c) => (c.id === id ? { ...c, width: Math.max(40, width) } : c)));
  };

  const handleSave = () => {
    onSave(cols);
    onClose();
  };

  return createPortal(
    <div
      style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
      className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center z-[105] p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`border rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 ${
          isDark
            ? 'bg-[#0b1324] border-white/20 text-white'
            : 'bg-white border-slate-300 text-slate-800'
        }`}
      >
        <div className="px-5 py-3 bg-gradient-to-r from-[#871246] to-[#680d35] text-white flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Sliders className="w-4 h-4 text-amber-300" />
            <h3 className="text-sm font-bold tracking-wide">Column Settings</h3>
          </div>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 max-h-[60vh] overflow-y-auto space-y-2 text-xs">
          <p className="opacity-70 text-[11px] mb-2">
            Toggle column visibility and adjust widths in pixels.
          </p>

          <div className="space-y-1.5">
            {cols.map((col) => (
              <div
                key={col.id}
                className={`flex items-center justify-between p-2 rounded-lg border ${
                  isDark ? 'bg-[#121a2d] border-white/10' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center space-x-3">
                  <button
                    type="button"
                    onClick={() => toggleVisibility(col.id)}
                    className={`p-1 rounded cursor-pointer ${
                      col.visible
                        ? 'text-rose-500 bg-rose-500/15'
                        : 'text-slate-400 bg-slate-500/15'
                    }`}
                  >
                    {col.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  <span className={`font-semibold ${col.visible ? '' : 'opacity-45 line-through'}`}>
                    {col.label}
                  </span>
                </div>

                <div className="flex items-center space-x-1.5">
                  <input
                    type="number"
                    value={col.width}
                    onChange={(e) => handleWidthChange(col.id, parseInt(e.target.value) || 60)}
                    className={`w-16 px-1.5 py-0.5 border rounded font-mono text-center text-xs outline-none ${
                      isDark ? 'bg-[#081020] border-white/20 text-white' : 'bg-white border-slate-300'
                    }`}
                  />
                  <span className="text-[10px] opacity-60">px</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div
          className={`p-3.5 border-t flex justify-end space-x-2 ${
            isDark ? 'bg-[#121a2d] border-white/10' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
              isDark
                ? 'border-white/20 text-slate-300 hover:bg-white/10'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
            }`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-4 py-1.5 rounded-lg bg-[#871246] hover:bg-[#6e0e39] text-white text-xs font-bold shadow flex items-center space-x-1 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Apply Layout</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
