import React, { useState } from 'react';
import { MessageSquare, Send, Users } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import {
  BranchInfo,
  Karagir,
  NewOrderBookingRecord,
  PartnerChatMessage,
  PartnerChatRole,
  Vendor,
  VendorOrderRecord,
} from '../../types/erp';
import { PartnerTeamsChatPanel } from './PartnerTeamsChatPanel';
import { DEFAULT_TENANT_ID, resolveActiveTenantProfile } from '../../utils/tenantEngine';

export interface MessengerViewProps {
  tenantId?: string;
  shopName?: string;
  currentUserCode?: string;
  currentUserName?: string;
  vendors?: Vendor[];
  karagirs?: Karagir[];
  branches?: BranchInfo[];
  orders?: NewOrderBookingRecord[];
  vendorOrders?: VendorOrderRecord[];
  partnerMessages?: PartnerChatMessage[];
  onSendPartnerMessage?: (msg: PartnerChatMessage) => void;
  onMarkChannelRead?: (channelId: string, viewerRole: PartnerChatRole) => void;
  initialChannelId?: string | null;
}

export const MessengerView: React.FC<MessengerViewProps> = ({
  tenantId = DEFAULT_TENANT_ID,
  shopName = resolveActiveTenantProfile().company_name,
  currentUserCode = 'OWNER-01',
  currentUserName = 'Showroom Owner',
  vendors = [],
  karagirs = [],
  branches = [],
  orders = [],
  vendorOrders = [],
  partnerMessages = [],
  onSendPartnerMessage,
  onMarkChannelRead,
  initialChannelId,
}) => {
  const { isDark } = useTheme();
  const [activeTab, setActiveTab] = useState<'teams' | 'whatsapp'>('teams');
  const [template, setTemplate] = useState('order_update');
  const [customerPhone, setCustomerPhone] = useState('9819033445');
  const [customerName, setCustomerName] = useState('Pooja Mehta');
  const [customText, setCustomText] = useState(
    `Namaste Pooja Mehta, Greetings from ${shopName}! Your custom bridal Mangalsutra is now ready for inspection and final delivery. Showroom hours: 10:30 AM to 8:30 PM.`
  );

  const handleTemplateChange = (val: string) => {
    setTemplate(val);
    if (val === 'order_update') {
      setCustomText(`Namaste ${customerName}, Greetings from ${shopName}! Your custom order ORD-2026-084 is ready for trial/delivery.`);
    } else if (val === 'scheme_due') {
      setCustomText(`Namaste ${customerName}, gentle reminder: Your Swarna Nidhi gold savings installment for this month is due. Secure today's gold rate!`);
    } else if (val === 'daily_rate') {
      setCustomText(`Good Morning! Today's Bullion Rate at ${shopName}: 24K Gold, 22K 916 Hallmark & Silver live desk updated.`);
    }
  };

  const handleSend = () => {
    let cleanPhone = customerPhone.replace(/[^0-9]/g, '');
    if (cleanPhone.length === 10) cleanPhone = '91' + cleanPhone;
    const encoded = encodeURIComponent(customText);
    window.open(`https://wa.me/${cleanPhone}?text=${encoded}`, '_blank');
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      <div className={`border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm transition-all ${
        isDark ? 'bg-[#121a2d] border-white/10 text-slate-100 shadow-xs' : 'bg-white border-slate-300 text-slate-800 shadow-xs'
      }`}>
        <div className="flex items-center space-x-3">
          <div className={`p-2 rounded-lg border ${
            isDark ? 'bg-[#97144d]/25 text-rose-200 border-rose-400/30' : 'bg-rose-50 text-[#97144d] border-rose-200'
          }`}>
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold flex items-center space-x-2">
              <span>{shopName} Teams Collaboration &amp; Messenger</span>
            </h1>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Teams-style real-time chat between Jewellery Shop, Vendors &amp; Karagirs, plus WhatsApp customer alerts.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('teams')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'teams'
                ? 'bg-[#97144d] text-white shadow'
                : isDark
                  ? 'bg-white/5 border border-white/15 text-slate-300'
                  : 'bg-slate-100 border border-slate-300 text-slate-700'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Teams Chat (Vendors &amp; Karagirs)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('whatsapp')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'whatsapp'
                ? 'bg-emerald-600 text-white shadow'
                : isDark
                  ? 'bg-white/5 border border-white/15 text-slate-300'
                  : 'bg-slate-100 border border-slate-300 text-slate-700'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Customer WhatsApp</span>
          </button>
        </div>
      </div>

      {activeTab === 'teams' ? (
        <PartnerTeamsChatPanel
          tenantId={tenantId}
          shopName={shopName}
          viewerRole="Shop"
          viewerId={currentUserCode}
          viewerName={currentUserName}
          vendors={vendors}
          karagirs={karagirs}
          branches={branches}
          orders={orders}
          vendorOrders={vendorOrders}
          messages={partnerMessages}
          onSendMessage={(msg) => onSendPartnerMessage?.(msg)}
          onMarkChannelRead={onMarkChannelRead}
          initialChannelId={initialChannelId}
        />
      ) : (
        <div className={`border rounded-xl p-5 shadow-sm space-y-4 text-xs transition-all ${
          isDark ? 'bg-[#121a2d] border-white/10 text-slate-100 shadow-xs' : 'bg-white border-slate-300 text-slate-800 shadow-xs'
        }`}>
          <div className="flex justify-end">
            <button
              onClick={handleSend}
              className="flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg shadow transition-all cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Launch WhatsApp Message</span>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={`block text-[11px] font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                Message Template
              </label>
              <select
                value={template}
                onChange={(e) => handleTemplateChange(e.target.value)}
                className={`w-full px-3 py-2 rounded-lg text-xs border outline-hidden ${
                  isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                }`}
              >
                <option value="order_update">Order Ready for Delivery</option>
                <option value="scheme_due">Gold Scheme Monthly Due Reminder</option>
                <option value="daily_rate">Daily Bullion Rate Broadcast</option>
              </select>
            </div>

            <div>
              <label className={`block text-[11px] font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                Customer / Party Name
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className={`w-full px-3 py-2 rounded-lg text-xs border outline-hidden ${
                  isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                }`}
              />
            </div>

            <div>
              <label className={`block text-[11px] font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                Mobile No.
              </label>
              <input
                type="text"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className={`w-full px-3 py-2 rounded-lg font-mono font-bold text-xs border outline-hidden ${
                  isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
                }`}
              />
            </div>
          </div>

          <div>
            <label className={`block text-[11px] font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              Message Body
            </label>
            <textarea
              rows={5}
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              className={`w-full px-3 py-2.5 rounded-lg text-xs font-sans border outline-hidden leading-relaxed ${
                isDark ? 'bg-[#081020] border-white/20 text-white placeholder-slate-500 font-medium' : 'bg-white border-slate-300 text-slate-900 font-medium'
              }`}
            />
          </div>
        </div>
      )}
    </div>
  );
};
