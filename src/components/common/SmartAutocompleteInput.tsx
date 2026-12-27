import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Search, X } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export interface AutocompleteOption<T = unknown> {
  id: string;
  label: string;
  sublabel?: string;
  badge?: string;
  meta?: string;
  searchText: string;
  data: T;
}

interface SmartAutocompleteInputProps<T> {
  value: string;
  onChange: (val: string) => void;
  options: AutocompleteOption<T>[];
  onSelect: (option: AutocompleteOption<T>) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  required?: boolean;
  showSearchIcon?: boolean;
  maxResults?: number;
  emptyText?: string;
  openOnFocus?: boolean;
  selectTopOnEnter?: boolean;
  clearButton?: boolean;
  onClear?: () => void;
  inputId?: string;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  dataCell?: string;
}

/**
 * Portal-rendered dynamic autocomplete input supporting keyboard Up/Down/Enter
 * selection across modals and overflow-clipped spreadsheet tables.
 */
export function SmartAutocompleteInput<T>({
  value,
  onChange,
  options,
  onSelect,
  placeholder = 'Search...',
  className = '',
  disabled = false,
  required = false,
  showSearchIcon = false,
  maxResults = 10,
  emptyText = 'No matching records',
  openOnFocus = true,
  selectTopOnEnter = true,
  clearButton = false,
  onClear,
  inputId,
  onKeyDown,
  dataCell,
}: SmartAutocompleteInputProps<T>) {
  const { isDark } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const [rect, setRect] = useState<{
    top: number;
    bottom: number;
    left: number;
    width: number;
  } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return options.slice(0, maxResults);
    const terms = q.split(/\s+/).filter(Boolean);
    return options
      .filter((opt) => terms.every((t) => opt.searchText.toLowerCase().includes(t)))
      .slice(0, maxResults);
  }, [value, options, maxResults]);

  useEffect(() => {
    setHighlightedIdx(0);
  }, [value, isOpen]);

  const syncPosition = () => {
    const el = inputRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setRect({
      top: r.top,
      bottom: r.bottom + 4,
      left: r.left,
      width: Math.max(r.width, 420),
    });
  };

  useEffect(() => {
    if (!isOpen) return;
    syncPosition();
    const handleScrollOrResize = () => syncPosition();
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [isOpen]);

  const commitOption = (opt: AutocompleteOption<T>) => {
    setIsOpen(false);
    onSelect(opt);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        syncPosition();
      } else if (filtered.length > 0) {
        setHighlightedIdx((prev) => (prev + 1) % filtered.length);
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (isOpen && filtered.length > 0) {
        setHighlightedIdx((prev) => (prev - 1 + filtered.length) % filtered.length);
      }
      return;
    }
    if (e.key === 'Escape') {
      setIsOpen(false);
      return;
    }
    if (e.key === 'Enter' && selectTopOnEnter && (isOpen || value.trim().length > 0)) {
      if (filtered.length > 0) {
        e.preventDefault();
        commitOption(filtered[Math.min(highlightedIdx, filtered.length - 1)] || filtered[0]);
        return;
      }
    }
    onKeyDown?.(e);
  };

  const dropdownWidth =
    rect && typeof window !== 'undefined'
      ? Math.min(rect.width, window.innerWidth - 20)
      : 420;
  const openUpwards =
    rect && typeof window !== 'undefined'
      ? rect.bottom + 240 > window.innerHeight && rect.top > 240
      : false;

  const dropdownNode =
    isOpen &&
    rect &&
    typeof document !== 'undefined' &&
    createPortal(
      <div
        style={{
          position: 'fixed',
          ...(openUpwards
            ? { bottom: Math.max(8, window.innerHeight - rect.top + 4) }
            : { top: Math.max(8, Math.min(rect.bottom, window.innerHeight - 245)) }),
          left: Math.max(10, Math.min(rect.left, window.innerWidth - dropdownWidth - 10)),
          width: dropdownWidth,
          zIndex: 9999,
        }}
        className={`rounded-xl border shadow-2xl overflow-hidden text-xs ${
          isDark
            ? 'bg-[#0b1324] border-white/20 text-slate-100'
            : 'bg-white border-slate-300 text-slate-900'
        }`}
      >
        {filtered.length === 0 ? (
          <div className="px-3 py-2 text-[11px] opacity-65">{emptyText}</div>
        ) : (
          <div className="max-h-60 overflow-y-auto py-1 divide-y divide-slate-500/10">
            {filtered.map((opt, idx) => {
              const active = idx === highlightedIdx;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    commitOption(opt);
                  }}
                  onMouseEnter={() => setHighlightedIdx(idx)}
                  className={`w-full text-left px-3 py-2 flex flex-col gap-0.5 cursor-pointer transition ${
                    active
                      ? 'bg-[#97144d] text-white'
                      : isDark
                      ? 'hover:bg-white/10 text-slate-100'
                      : 'hover:bg-rose-50 text-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 w-full">
                    <span className="font-semibold text-[12px] leading-snug break-words">
                      {opt.label}
                    </span>
                    {opt.meta && (
                      <span
                        className={`text-[10.5px] font-mono font-bold shrink-0 ${
                          active ? 'text-amber-200' : 'text-emerald-500'
                        }`}
                      >
                        {opt.meta}
                      </span>
                    )}
                  </div>
                  {(opt.badge || opt.sublabel) && (
                    <div className="flex items-center flex-wrap gap-1.5 w-full">
                      {opt.badge && (
                        <span
                          className={`px-1.5 py-0.2 rounded text-[9.5px] font-bold shrink-0 ${
                            active
                              ? 'bg-white/20 text-white'
                              : isDark
                              ? 'bg-amber-400/20 text-amber-300'
                              : 'bg-rose-100 text-[#97144d]'
                          }`}
                        >
                          {opt.badge}
                        </span>
                      )}
                      {opt.sublabel && (
                        <span
                          className={`text-[10px] leading-snug break-words ${
                            active ? 'text-rose-100' : 'opacity-75'
                          }`}
                        >
                          {opt.sublabel}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>,
      document.body
    );

  return (
    <div className="relative w-full">
      {showSearchIcon && (
        <Search className="w-3.5 h-3.5 opacity-55 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      )}
      <input
        ref={inputRef}
        id={inputId}
        data-cell={dataCell}
        type="text"
        value={value}
        disabled={disabled}
        required={required}
        placeholder={placeholder}
        onChange={(e) => {
          onChange(e.target.value);
          setIsOpen(true);
          syncPosition();
        }}
        onFocus={() => {
          if (openOnFocus) {
            setIsOpen(true);
            syncPosition();
          }
        }}
        onBlur={() => setTimeout(() => setIsOpen(false), 160)}
        onKeyDown={handleKeyDown}
        className={`${showSearchIcon ? 'pl-8' : ''} ${clearButton && value ? 'pr-7' : ''} ${className}`}
        autoComplete="off"
      />
      {clearButton && value && (
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            onChange('');
            onClear?.();
          }}
          className="absolute right-2 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100 cursor-pointer"
          title="Clear"
        >
          <X className="w-3 h-3" />
        </button>
      )}
      {dropdownNode}
    </div>
  );
}
