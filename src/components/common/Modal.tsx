import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | 'full';
  closeOnEscape?: boolean;
  closeOnBackdropClick?: boolean;
  headerExtra?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  headerClassName?: string;
  hideHeader?: boolean;
  maxWidth?: string;
}

const SIZE_CLASSES: Record<NonNullable<ModalProps['size']>, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-3xl',
  '2xl': 'max-w-4xl',
  '3xl': 'max-w-5xl',
  '4xl': 'max-w-6xl',
  '5xl': 'max-w-7xl',
  full: 'max-w-[96vw]',
};

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  children,
  footer,
  size = 'lg',
  closeOnEscape = true,
  closeOnBackdropClick = true,
  headerExtra,
  className = '',
  bodyClassName = '',
  headerClassName = '',
  hideHeader = false,
  maxWidth,
}) => {
  const { isDark } = useTheme();
  const modalRootRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  // Close only when this modal is the topmost modal layer
  useEffect(() => {
    if (!isOpen || !closeOnEscape) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const activeLayers = Array.from(
        document.querySelectorAll('[data-modal-layer="true"]')
      );
      if (
        activeLayers.length > 0 &&
        modalRootRef.current &&
        activeLayers[activeLayers.length - 1] !== modalRootRef.current
      ) {
        return;
      }
      e.stopPropagation();
      onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeOnEscape, onClose]);

  // Trap body scroll when modal is active
  useEffect(() => {
    if (isOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const modalContent = (
    <div
      ref={modalRootRef}
      data-modal-layer="true"
      role="presentation"
      style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
      className="fixed inset-0 z-[105] flex items-center justify-center p-3 sm:p-5 bg-slate-950/65 backdrop-blur-[3px] transition-all duration-200 animate-in fade-in"
      onClick={(e) => {
        if (closeOnBackdropClick && e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        className={`w-full ${maxWidth || SIZE_CLASSES[size]} flex flex-col max-h-[92vh] rounded-2xl shadow-2xl border overflow-hidden transition-all duration-200 animate-in zoom-in-95 ${
          isDark
            ? 'bg-[#0b1324] border-white/15 text-white shadow-black/80'
            : 'bg-white border-slate-200 text-slate-900 shadow-slate-900/20'
        } ${className}`}
      >
        {/* Modal Header */}
        {!hideHeader && (
          <div
            className={`px-5 py-4 border-b flex items-center justify-between gap-3 shrink-0 ${
              isDark
                ? 'bg-slate-900/90 border-white/10'
                : 'bg-gradient-to-r from-slate-50 via-amber-50/30 to-slate-50 border-slate-200'
            } ${headerClassName}`}
          >
            <div className="flex items-center space-x-3 min-w-0">
              {icon && (
                <div
                  className={`p-2 rounded-xl shrink-0 border shadow-2xs ${
                    isDark
                      ? 'bg-amber-400/15 text-amber-300 border-amber-400/30'
                      : 'bg-amber-500/10 text-amber-800 border-amber-300/50'
                  }`}
                >
                  {icon}
                </div>
              )}
              <div className="min-w-0">
                {title && (
                  <h3 className="text-base sm:text-lg font-bold tracking-tight truncate">
                    {title}
                  </h3>
                )}
                {subtitle && (
                  <p
                    className={`text-xs truncate font-medium mt-0.5 ${
                      isDark ? 'text-slate-400' : 'text-slate-500'
                    }`}
                  >
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center space-x-2 shrink-0">
              {headerExtra}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dialog"
                className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                  isDark
                    ? 'text-slate-400 hover:text-white hover:bg-white/10 border-transparent hover:border-white/10'
                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100 border-transparent hover:border-slate-200'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {/* Modal Body */}
        <div className={`p-5 overflow-y-auto flex-1 ${bodyClassName}`}>
          {children}
        </div>

        {/* Modal Footer */}
        {footer && (
          <div
            className={`px-5 py-3.5 border-t flex flex-wrap items-center justify-end gap-2 shrink-0 ${
              isDark
                ? 'bg-slate-900/80 border-white/10'
                : 'bg-slate-50/90 border-slate-200'
            }`}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};
