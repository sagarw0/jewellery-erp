import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Gem, Maximize2, Minus, X } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

interface FocusedInputPopupProps {
  title: string;
  subtitle?: string;
  hotkey?: string;
  branchLabel?: string;
  onClose: () => void;
  onMinimize?: () => void;
  isMinimized?: boolean;
  popupId?: string;
  hasUnsavedChanges?: boolean;
  onDirtyChange?: (dirty: boolean) => void;
  minimizable?: boolean;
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
  onMinimize,
  isMinimized: controlledMinimized,
  popupId,
  hasUnsavedChanges,
  onDirtyChange,
  minimizable = true,
  maxWidth = 'max-w-[1160px]',
  fitContent = true,
  noPadding = false,
  children,
}) => {
  const { isDark } = useTheme();
  const backdropRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [localMinimized, setLocalMinimized] = useState(false);
  const [internalDirty, setInternalDirty] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

  const isMinimized =
    controlledMinimized !== undefined ? controlledMinimized : localMinimized;
  const isDirty = hasUnsavedChanges !== undefined ? hasUnsavedChanges : internalDirty;

  const triggerMinimize = () => {
    setConfirmDiscardOpen(false);
    if (onMinimize) {
      onMinimize();
    } else {
      setLocalMinimized(true);
    }
  };

  const triggerRestore = () => {
    setLocalMinimized(false);
  };

  const requestUserClose = () => {
    if (isDirty) {
      setConfirmDiscardOpen(true);
      return;
    }
    onClose();
  };

  const handleConfirmDiscard = () => {
    setConfirmDiscardOpen(false);
    setInternalDirty(false);
    onDirtyChange?.(false);
    onClose();
  };

  // Track user form edits inside popup body (ignoring search/filter boxes)
  useEffect(() => {
    const bodyEl = bodyRef.current;
    if (!bodyEl) return;

    const handleFormMutation = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-ignore-dirty="true"]')) return;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLSelectElement ||
        target instanceof HTMLTextAreaElement
      ) {
        if (target.type === 'search') return;
        setInternalDirty(true);
        onDirtyChange?.(true);
      }
    };

    const handleCleanReset = () => {
      setInternalDirty(false);
      onDirtyChange?.(false);
    };

    bodyEl.addEventListener('input', handleFormMutation, true);
    bodyEl.addEventListener('change', handleFormMutation, true);
    bodyEl.addEventListener('popup:saved', handleCleanReset);
    return () => {
      bodyEl.removeEventListener('input', handleFormMutation, true);
      bodyEl.removeEventListener('change', handleFormMutation, true);
      bodyEl.removeEventListener('popup:saved', handleCleanReset);
    };
  }, [onDirtyChange]);

  // Topmost Escape key handler — never closes parent while child modal is open on top
  useEffect(() => {
    if (isMinimized) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (confirmDiscardOpen) {
        e.stopPropagation();
        setConfirmDiscardOpen(false);
        return;
      }
      const activeLayers = Array.from(
        document.querySelectorAll('[data-modal-layer="true"]')
      );
      if (
        activeLayers.length > 0 &&
        backdropRef.current &&
        activeLayers[activeLayers.length - 1] !== backdropRef.current
      ) {
        return;
      }
      e.stopPropagation();
      requestUserClose();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMinimized, confirmDiscardOpen, isDirty]);

  const popupNode = (
    <div
      ref={backdropRef}
      data-modal-layer={isMinimized ? undefined : 'true'}
      data-popup-id={popupId || title}
      style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0, display: isMinimized ? 'none' : 'flex' }}
      className={`fixed inset-0 z-[90] items-start justify-center pt-1.5 px-2 sm:px-3 pointer-events-auto transition-all duration-150 ${
        isDark
          ? 'bg-slate-950/45 backdrop-blur-[1.5px]'
          : 'bg-slate-900/20 backdrop-blur-[1.5px]'
      }`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          if (minimizable) {
            triggerMinimize();
          } else {
            requestUserClose();
          }
        }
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
                {isDirty && (
                  <span
                    className="inline-flex items-center space-x-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/30"
                    title="Unsaved draft edits preserved"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-300" />
                    <span>Unsaved</span>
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
            {minimizable && (
              <button
                type="button"
                onClick={triggerMinimize}
                data-popup-minimize={popupId || title}
                title={`Minimize ${title} (keeps unsaved entries)`}
                className="inline-flex items-center space-x-1 px-2 py-1 rounded-lg bg-black/25 hover:bg-amber-500/80 text-white border border-white/15 text-[11px] font-semibold cursor-pointer transition-colors"
              >
                <Minus className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Minimize</span>
              </button>
            )}
            <button
              type="button"
              onClick={requestUserClose}
              data-popup-close={popupId || title}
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
          ref={bodyRef}
          data-popup-body={popupId || title}
          className={`flex-1 min-h-0 overflow-y-auto ${
            noPadding ? 'p-0' : 'p-2 [&>div]:!space-y-1.5'
          }`}
        >
          {children}
        </div>
      </div>

      {/* Explicit Close Unsaved Changes Confirmation Dialog */}
      {confirmDiscardOpen && (
        <div
          data-modal-layer="true"
          className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setConfirmDiscardOpen(false);
          }}
        >
          <div
            className={`w-full max-w-md rounded-2xl border shadow-2xl p-4 space-y-3 ${
              isDark
                ? 'bg-[#0f172a] border-white/20 text-white'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-start space-x-3">
              <div className="p-2 rounded-xl bg-amber-500/15 text-amber-500 border border-amber-500/30 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold">Discard unsaved changes in {title}?</h3>
                <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  Closing will discard entered form fields. Choose <strong>Minimize</strong> to keep your draft open in the bottom taskbar dock while you work elsewhere.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDiscardOpen(false)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  isDark ? 'border-white/15 hover:bg-white/10 text-slate-200' : 'border-slate-300 hover:bg-slate-100 text-slate-700'
                }`}
              >
                Keep Editing
              </button>
              {minimizable && (
                <button
                  type="button"
                  onClick={triggerMinimize}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-600 text-slate-950 cursor-pointer"
                >
                  Minimize Instead
                </button>
              )}
              <button
                type="button"
                onClick={handleConfirmDiscard}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
              >
                Discard & Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  // Fallback pill indicator when used standalone without external dock coordinator
  const standaloneMinimizedPill =
    !onMinimize && isMinimized ? (
      <div
        data-popup-dock-pill={popupId || title}
        className="fixed bottom-4 left-4 z-[85] flex items-center space-x-2 px-3 py-2 rounded-full shadow-2xl border bg-[#880d43] text-white border-white/20 animate-in slide-in-from-bottom-4"
      >
        <button
          type="button"
          onClick={triggerRestore}
          className="flex items-center space-x-2 text-xs font-bold cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5 text-amber-300" />
          <span>{title}</span>
          {hotkey && <span className="text-[10px] font-mono bg-black/25 px-1.5 rounded">{hotkey}</span>}
          {isDirty && <span className="w-2 h-2 rounded-full bg-amber-300" title="Unsaved changes" />}
        </button>
        <button
          type="button"
          onClick={onClose}
          title={`Close ${title}`}
          className="p-0.5 rounded-full hover:bg-rose-500/80 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    ) : null;

  if (typeof document !== 'undefined') {
    return (
      <>
        {createPortal(popupNode, document.body)}
        {standaloneMinimizedPill && createPortal(standaloneMinimizedPill, document.body)}
      </>
    );
  }

  return (
    <>
      {popupNode}
      {standaloneMinimizedPill}
    </>
  );
};
