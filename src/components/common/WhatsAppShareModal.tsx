import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { MessageCircle, X, Send, Copy, Check } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

interface WhatsAppShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  recipientName: string;
  phone: string;
  defaultMessage: string;
}

export const WhatsAppShareModal: React.FC<WhatsAppShareModalProps> = ({
  isOpen,
  onClose,
  recipientName,
  phone,
  defaultMessage,
}) => {
  const { isDark } = useTheme();
  const [message, setMessage] = useState(defaultMessage);
  const [recipientPhone, setRecipientPhone] = useState(phone);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleSendWhatsApp = () => {
    let cleanPhone = recipientPhone.replace(/[^0-9]/g, '');
    if (cleanPhone.length === 10) cleanPhone = '91' + cleanPhone;
    const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
    onClose();
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(message);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const inputCls = isDark
    ? 'bg-[#081020] border-white/20 text-white focus:border-emerald-400'
    : 'bg-slate-50 border-slate-300 text-slate-900 focus:bg-white';

  return createPortal(
    <div
      style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
      className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center z-[105] p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`border rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 ${
          isDark
            ? 'bg-[#0b1324] border-white/20 text-white'
            : 'bg-white border-slate-300 text-slate-800'
        }`}
      >
        <div className="px-5 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <MessageCircle className="w-5 h-5" />
            <h3 className="text-sm font-bold tracking-wide">Share via WhatsApp</h3>
          </div>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          <div>
            <label className="block text-[11px] font-bold opacity-75 mb-1">
              Recipient: {recipientName}
            </label>
            <input
              type="text"
              value={recipientPhone}
              onChange={(e) => setRecipientPhone(e.target.value)}
              placeholder="e.g. 9819033445"
              className={`w-full px-3 py-2 border rounded-lg font-mono text-xs outline-none ${inputCls}`}
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold opacity-75 mb-1">Message Preview</label>
            <textarea
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className={`w-full px-3 py-2 border rounded-lg text-xs outline-none leading-relaxed ${inputCls}`}
            />
          </div>
        </div>

        <div
          className={`p-3.5 border-t flex justify-between items-center ${
            isDark ? 'bg-[#121a2d] border-white/10' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <button
            type="button"
            onClick={handleCopy}
            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center space-x-1 cursor-pointer ${
              isDark
                ? 'border-white/20 text-slate-200 hover:bg-white/10'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Copy className="w-3.5 h-3.5 opacity-60" />
            )}
            <span>{copied ? 'Copied' : 'Copy Text'}</span>
          </button>

          <div className="flex space-x-2">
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
              onClick={handleSendWhatsApp}
              className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow flex items-center space-x-1 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Open WhatsApp</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
