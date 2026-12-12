import { useEffect } from 'react';
import { NavSection, MasterSubView, TransactionSubView, AccountSubView, StockSubView } from '../types/erp';

export interface ShortcutHandlers {
  onDashboard?: () => void;
  onSalesInvoice?: () => void;
  onPurchaseInvoice?: () => void;
  onRefinery?: () => void;
  onOrderBooking?: () => void;
  onItemMaster?: () => void;
  onBarcode?: () => void;
  onDayBook?: () => void;
  onStockReport?: () => void;
  onCloseModal?: () => void;
  onToggleAiAssistant?: () => void;
}

/**
 * Custom React hook for ERP function key (F1-F12) shortcuts
 * Adheres to standard Indian Jewellery POS desktop ergonomics
 */
export function useKeyboardShortcuts(handlers: ShortcutHandlers, enabled = true) {
  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger shortcuts if user is typing in an active text input or textarea, unless Esc or specific function keys
      const activeTag = (document.activeElement?.tagName || '').toLowerCase();
      const isInput = activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select';

      switch (e.key) {
        case 'Escape':
          handlers.onCloseModal?.();
          break;
        case 'F1':
          e.preventDefault();
          handlers.onDashboard?.();
          break;
        case 'F4':
          e.preventDefault();
          handlers.onSalesInvoice?.();
          break;
        case 'F5':
          e.preventDefault();
          handlers.onPurchaseInvoice?.();
          break;
        case 'F6':
          e.preventDefault();
          handlers.onRefinery?.();
          break;
        case 'F7':
          e.preventDefault();
          handlers.onOrderBooking?.();
          break;
        case 'F8':
          e.preventDefault();
          handlers.onDayBook?.();
          break;
        case 'F9':
          e.preventDefault();
          handlers.onStockReport?.();
          break;
        case 'F11':
          e.preventDefault();
          handlers.onBarcode?.();
          break;
        case 'F12':
          e.preventDefault();
          handlers.onToggleAiAssistant?.();
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handlers, enabled]);
}
