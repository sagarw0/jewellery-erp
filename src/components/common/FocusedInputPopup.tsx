import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Gem, X } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

interface FocusedInputPopupProps {
  title: string;
  subtitle?: string;
  hotkey?: string;
  branchLabel?: string;
  onClose: () => void;
  maxWidth?: string;
  fitContent?: boolean;
  noPadding?: boolean;
  children: React.ReactNode;
}

export const FocusedInputPopup: React.FC<FocusedInputPopupProps> = ({
  title,
  subtitle,
  hotkey,
  branchLabel = 'All Branches',
  onClose,
  maxWidth = 'max-w-[1160px]',
  fitContent = true,
  noPadding = false,
  children,
}) => {
  const { isDark } = useTheme();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const popupNode = (
    <div
      style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
      className={`fixed inset-0 z-[90] flex items-start justify-center pt-1.5 px-2 sm:px-3 pointer-events-auto transition-all duration-150 ${
        isDark
          ? 'bg-slate-950/45 backdrop-blur-[1.5px]'
          : 'bg-slate-900/20 backdrop-blur-[1.5px]'
      }`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`${
          fitContent ? 'w-fit min-w-[min(94vw,420px)] max-w-[96vw]' : 'w-full'
        } ${maxWidth} max-h-[calc(100vh-12px)] flex flex-col rounded-2xl overflow-hidden shadow-[0_24px_60px_-12px_rgba(0,0,0,0.55)] border animate-in fade-in zoom-in-95 duration-150 ${
          isDark
            ? 'bg-[#0b1324] text-white border-white/15'
            : 'bg-white text-slate-900 border-slate-300'
        }`}
      >
        {/* Executive Burgundy Window Title Bar matching reference modal studio */}
        <div className="bg-gradient-to-r from-[#880d43] via-[#97144d] to-[#6a0a34] text-white px-4 py-1.5 flex items-center justify-between gap-4 shrink-0 select-none border-b border-white/10">
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-white/15 border border-white/15 flex items-center justify-center shrink-0 shadow-inner">
              <Gem className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-2">
                <h2 className="text-[13px] font-bold tracking-tight leading-tight truncate text-white">
                  {title}
                </h2>
                {hotkey && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/25 text-amber-200 font-bold border border-white/10">
                    {hotkey}
                  </span>
                )}
              </div>
              {subtitle && (
                <p className="text-[10px] text-rose-100/85 leading-tight truncate mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            <span className="hidden sm:inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-black/25 border border-white/10 text-[10px] font-medium text-white/95">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
              <span>{branchLabel}</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              title={`Close ${title} (Esc)`}
              className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-black/25 hover:bg-rose-500 text-white border border-white/15 text-[11px] font-semibold cursor-pointer transition-colors"
            >
              <span>Close (Esc)</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Minimal Compact Adaptive Body */}
        <div
          className={`flex-1 min-h-0 overflow-y-auto ${
            noPadding ? 'p-0' : 'p-2 [&>div]:!space-y-1.5'
          }`}
        >
          {children}
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(popupNode, document.body);
  }

  return popupNode;
};
