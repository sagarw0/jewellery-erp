import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Sliders,
  X,
  GripVertical,
  Lock,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  Save,
  Check,
  ShieldCheck,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import {
  SalesScreenConfiguration,
  SalesFieldDefinition,
  SalesFieldType,
  DEFAULT_SALES_HEADER_FIELDS,
  DEFAULT_SALES_LINE_FIELDS,
  addCustomSalesField,
  createDefaultSalesConfig,
  removeSalesField,
  reorderSalesFields,
  toggleSalesFieldVisibility,
  loadUserSalesProfiles,
  saveUserSalesProfile,
} from '../../utils/salesFieldConfig';

interface SalesFieldConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  userCode: string;
  userName?: string;
  config: SalesScreenConfiguration;
  onApplyConfig: (nextConfig: SalesScreenConfiguration) => void;
}

export const SalesFieldConfigModal: React.FC<SalesFieldConfigModalProps> = ({
  isOpen,
  onClose,
  userCode,
  userName = 'User',
  config,
  onApplyConfig,
}) => {
  const { isDark } = useTheme();
  const [draft, setDraft] = useState<SalesScreenConfiguration>(() => config);
  const [activeTab, setActiveTab] = useState<'line' | 'header'>('line');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<SalesFieldType>('text');
  const [profileNameInput, setProfileNameInput] = useState(config.profileName || 'Custom Layout');
  const [savedProfiles, setSavedProfiles] = useState<SalesScreenConfiguration[]>(() =>
    loadUserSalesProfiles(userCode)
  );
  const [notice, setNotice] = useState<string | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      setDraft(config);
      setProfileNameInput(config.profileName || 'Default Retail POS');
      setSavedProfiles(loadUserSalesProfiles(userCode));
      setNotice(null);
    }
  }, [isOpen, config, userCode]);

  if (!isOpen || typeof document === 'undefined') return null;

  const currentList: SalesFieldDefinition[] =
    activeTab === 'line' ? draft.lineFields : draft.headerFields;
  const defaultsList: SalesFieldDefinition[] =
    activeTab === 'line' ? DEFAULT_SALES_LINE_FIELDS : DEFAULT_SALES_HEADER_FIELDS;

  const updateCurrentList = (updater: (prev: SalesFieldDefinition[]) => SalesFieldDefinition[]) => {
    setDraft((prev) => ({
      ...prev,
      lineFields: activeTab === 'line' ? updater(prev.lineFields) : prev.lineFields,
      headerFields: activeTab === 'header' ? updater(prev.headerFields) : prev.headerFields,
    }));
  };

  const removedBuiltInFields = defaultsList.filter(
    (d) => !d.mandatory && !currentList.some((c) => c.key === d.key)
  );

  const handleAddField = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFieldLabel.trim()) return;
    updateCurrentList((prev) =>
      addCustomSalesField(prev, {
        label: newFieldLabel,
        section: activeTab,
        fieldType: newFieldType,
      })
    );
    setNewFieldLabel('');
  };

  const handleSaveAsProfile = () => {
    const cleanName = profileNameInput.trim() || `Layout (${userName})`;
    const nextCfg: SalesScreenConfiguration = {
      ...draft,
      profileName: cleanName,
      userCode,
      updatedAt: new Date().toISOString(),
    };
    const nextProfiles = saveUserSalesProfile(userCode, nextCfg);
    setSavedProfiles(nextProfiles);
    setDraft(nextCfg);
    onApplyConfig(nextCfg);
    setNotice(`Saved "${cleanName}" for ${userName} (${userCode})`);
    setTimeout(() => setNotice(null), 2400);
  };

  const inputCls = isDark
    ? 'bg-slate-800 border-white/20 text-white placeholder:text-slate-400'
    : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400';

  return createPortal(
    <div
      style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
      className="fixed inset-0 z-[125] flex items-center justify-center p-3 bg-slate-950/65 backdrop-blur-[2px]"
    >
      <div
        className={`w-full max-w-2xl max-h-[88vh] rounded-2xl border shadow-2xl overflow-hidden flex flex-col text-xs ${
          isDark ? 'bg-[#0b1324] border-white/20 text-slate-100' : 'bg-white border-slate-300 text-slate-900'
        }`}
      >
        {/* Header */}
        <div className="px-4 py-3 bg-gradient-to-r from-[#880d43] via-[#97144d] to-[#6a0a34] text-white flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Sliders className="w-4 h-4 text-amber-300" />
            <div>
              <h3 className="text-sm font-bold leading-tight">Sales Screen Field Customizer</h3>
              <p className="text-[10.5px] text-rose-100">
                Add, remove, toggle & drag-and-drop fields • Saved individually for{' '}
                <strong>{userName} ({userCode})</strong>
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-white/15 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Individual User Profile Bar */}
        <div
          className={`px-4 py-2 border-b flex flex-wrap items-center justify-between gap-2 ${
            isDark ? 'bg-white/[0.03] border-white/10' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold">Profile Name:</span>
            <input
              type="text"
              value={profileNameInput}
              onChange={(e) => setProfileNameInput(e.target.value)}
              placeholder="e.g. Fast Counter POS"
              className={`px-2 py-1 rounded-lg border text-xs w-40 font-semibold ${inputCls}`}
            />
            <button
              type="button"
              onClick={handleSaveAsProfile}
              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer"
            >
              <Save className="w-3 h-3" />
              <span>Save Profile</span>
            </button>
          </div>

          {savedProfiles.length > 0 && (
            <select
              value=""
              onChange={(e) => {
                const picked = savedProfiles.find((p) => p.profileName === e.target.value);
                if (picked) {
                  setDraft(picked);
                  setProfileNameInput(picked.profileName);
                }
              }}
              className={`px-2 py-1 rounded-lg border text-[11px] ${inputCls}`}
            >
              <option value="">Switch Saved Config ({savedProfiles.length})</option>
              {savedProfiles.map((p) => (
                <option key={p.profileName} value={p.profileName}>
                  {p.profileName}
                </option>
              ))}
            </select>
          )}
        </div>

        {notice && (
          <div className="px-4 py-1.5 bg-emerald-500/15 border-b border-emerald-500/30 text-emerald-500 font-bold text-[11px] flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5" />
            <span>{notice}</span>
          </div>
        )}

        {/* Section Tabs */}
        <div
          className={`px-4 pt-2 border-b flex items-center justify-between gap-2 ${
            isDark ? 'border-white/10' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setActiveTab('line')}
              className={`px-3 py-1.5 font-bold border-b-2 cursor-pointer transition ${
                activeTab === 'line'
                  ? 'border-[#97144d] text-[#97144d]'
                  : 'border-transparent opacity-65 hover:opacity-100'
              }`}
            >
              Line-Item Table Columns ({draft.lineFields.filter((f) => f.visible).length}/{draft.lineFields.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('header')}
              className={`px-3 py-1.5 font-bold border-b-2 cursor-pointer transition ${
                activeTab === 'header'
                  ? 'border-[#97144d] text-[#97144d]'
                  : 'border-transparent opacity-65 hover:opacity-100'
              }`}
            >
              Invoice Header Fields ({draft.headerFields.filter((f) => f.visible).length}/{draft.headerFields.length})
            </button>
          </div>
          <span className="text-[10px] flex items-center gap-1 text-amber-500 font-semibold pb-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            Mandatory GST fields are locked
          </span>
        </div>

        {/* Body: Draggable List + Add Field */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {/* Add Custom Field Bar */}
          <form onSubmit={handleAddField} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={newFieldLabel}
              onChange={(e) => setNewFieldLabel(e.target.value)}
              placeholder={
                activeTab === 'line'
                  ? 'Add custom line column (e.g. Certified Lab, Wastage %)...'
                  : 'Add custom invoice header field (e.g. Reference Note, Gift Wrap)...'
              }
              className={`flex-1 min-w-[200px] px-2.5 py-1.5 rounded-lg border text-xs ${inputCls}`}
            />
            <select
              value={newFieldType}
              onChange={(e) => setNewFieldType(e.target.value as SalesFieldType)}
              className={`px-2 py-1.5 rounded-lg border text-xs ${inputCls}`}
            >
              <option value="text">Text</option>
              <option value="number">Number</option>
            </select>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-[#97144d] hover:bg-[#831244] text-white font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Field</span>
            </button>
          </form>

          {removedBuiltInFields.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
              <span className="opacity-70 font-semibold">Re-add removed fields:</span>
              {removedBuiltInFields.map((rf) => (
                <button
                  key={rf.key}
                  type="button"
                  onClick={() => updateCurrentList((prev) => [...prev, { ...rf, visible: true }])}
                  className={`px-2 py-0.5 rounded-full border cursor-pointer font-semibold ${
                    isDark ? 'border-white/20 hover:bg-white/10' : 'border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  + {rf.label}
                </button>
              ))}
            </div>
          )}

          {/* Drag-and-Drop Fields List */}
          <div className="space-y-1.5">
            {currentList.map((field, idx) => {
              const isDragged = dragIdx === idx;
              const isOver = dragOverIdx === idx;
              return (
                <div
                  key={field.key}
                  draggable={true}
                  onDragStart={(e) => {
                    setDragIdx(idx);
                    e.dataTransfer.setData('text/plain', String(idx));
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverIdx !== idx) setDragOverIdx(idx);
                  }}
                  onDragLeave={() => {
                    if (dragOverIdx === idx) setDragOverIdx(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragIdx !== null && dragIdx !== idx) {
                      updateCurrentList((prev) => reorderSalesFields(prev, dragIdx, idx));
                    }
                    setDragIdx(null);
                    setDragOverIdx(null);
                  }}
                  onDragEnd={() => {
                    setDragIdx(null);
                    setDragOverIdx(null);
                  }}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl border cursor-grab active:cursor-grabbing transition ${
                    isDragged
                      ? 'opacity-40 border-dashed border-amber-500'
                      : isOver
                      ? 'border-amber-500 ring-2 ring-amber-500/40'
                      : field.visible
                      ? isDark
                        ? 'bg-slate-800/80 border-white/15'
                        : 'bg-white border-slate-200 shadow-2xs'
                      : isDark
                      ? 'bg-white/[0.02] border-white/5 opacity-55'
                      : 'bg-slate-100/70 border-slate-200 opacity-60'
                  }`}
                >
                  <div className="flex items-center space-x-2.5 min-w-0">
                    <GripVertical className="w-4 h-4 opacity-50 shrink-0" />
                    <input
                      type="checkbox"
                      checked={field.visible}
                      disabled={field.mandatory}
                      onChange={() =>
                        updateCurrentList((prev) => toggleSalesFieldVisibility(prev, field.key))
                      }
                      className="rounded accent-[#97144d] cursor-pointer disabled:opacity-60"
                      title={field.mandatory ? 'Mandatory field cannot be disabled' : 'Enable / Disable field'}
                    />
                    <span className="font-bold truncate">
                      {field.label}
                      {field.mandatory && <span className="text-rose-500 ml-1">*</span>}
                    </span>
                    {field.mandatory ? (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-500 text-[9.5px] font-bold flex items-center gap-0.5 shrink-0">
                        <Lock className="w-2.5 h-2.5" />
                        <span>Mandatory</span>
                      </span>
                    ) : field.isCustom ? (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500 text-[9.5px] font-bold shrink-0">
                        Custom ({field.fieldType})
                      </span>
                    ) : (
                      <span className="text-[10px] opacity-55 font-mono shrink-0">{field.fieldType}</span>
                    )}
                  </div>

                  <div className="flex items-center space-x-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => updateCurrentList((prev) => reorderSalesFields(prev, idx, idx - 1))}
                      className="p-1 rounded disabled:opacity-25 hover:bg-slate-500/15 cursor-pointer"
                      title="Move Up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === currentList.length - 1}
                      onClick={() => updateCurrentList((prev) => reorderSalesFields(prev, idx, idx + 1))}
                      className="p-1 rounded disabled:opacity-25 hover:bg-slate-500/15 cursor-pointer"
                      title="Move Down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    {field.mandatory ? (
                      <span className="p-1 opacity-40" title="Protected mandatory field">
                        <Lock className="w-3.5 h-3.5" />
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => updateCurrentList((prev) => removeSalesField(prev, field.key))}
                        className="p-1 rounded text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                        title="Remove Field"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div
          className={`px-4 py-3 border-t flex items-center justify-between ${
            isDark ? 'bg-[#080f1d] border-white/10' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              const def = createDefaultSalesConfig(userCode);
              setDraft(def);
              setProfileNameInput(def.profileName);
            }}
            className="px-3 py-1.5 rounded-lg border font-semibold flex items-center gap-1 cursor-pointer opacity-80 hover:opacity-100"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Default</span>
          </button>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={onClose}
              className={`px-3.5 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                isDark ? 'border-white/20 hover:bg-white/10' : 'border-slate-300 hover:bg-slate-100'
              }`}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onApplyConfig({
                  ...draft,
                  profileName: profileNameInput.trim() || draft.profileName,
                  userCode,
                  updatedAt: new Date().toISOString(),
                });
                onClose();
              }}
              className="px-4 py-1.5 rounded-lg bg-[#97144d] hover:bg-[#831244] text-white font-bold flex items-center gap-1.5 cursor-pointer shadow"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Apply & Save Configuration</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
