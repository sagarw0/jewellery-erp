import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Users,
  ShieldCheck,
  UserPlus,
  Lock,
  Check,
  X,
  Search,
  Building2,
  Phone,
  Mail,
  Eye,
  Sliders,
  Edit3,
  Power,
  History,
  Plus,
  Trash2,
  Shield,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import {
  AuthUser,
  BranchId,
  BranchInfo,
  DynamicRoleDefinition,
  RbacModuleKey,
  RbacModulePermissionMap,
  RolePermissionAction,
  UserRole,
} from '../../types/erp';
import { BRANCHES_CONFIG } from '../layout/Navbar';
import { INITIAL_BRANCHES } from '../../utils/branchEngine';
import { allocateNextDocNumber, previewNextDocNumber } from '../../utils/sequenceEngine';
import {
  getRbacAuditLogs,
  isSuperAdminUser,
  loadTenantRoleDefinitions,
  RBAC_ACTIONS,
  RBAC_MODULES,
  recordRbacAuditLog,
  saveTenantRoleDefinition,
} from '../../utils/rbacEngine';

export interface ManagedUser extends AuthUser {
  email?: string;
  phone?: string;
  password?: string;
  tenant_id?: string;
  status: 'Active' | 'Suspended';
  lastActive?: string;
  isOwner?: boolean;
}

export const INITIAL_STAFF_USERS: ManagedUser[] = [
  {
    code: 'OWNER-01',
    name: 'Sagar Wadkar',
    role: 'Owner',
    roles: ['Super Admin', 'Owner'],
    branch: 'Mumbai Flagship Showroom (HM-916-MH-4421)',
    branchId: 'all',
    email: 'sagar@ogaworld.in',
    phone: '+91 98200 11223',
    status: 'Active',
    lastActive: 'Active Now',
    isOwner: true,
  },
  {
    code: 'MGR-201',
    name: 'Pravin Shah',
    role: 'Manager',
    roles: ['Manager'],
    branch: 'Mumbai Flagship Showroom (HM-916-MH-4421)',
    branchId: 'mumbai',
    email: 'pravin.shah@ogaworld.in',
    phone: '+91 98190 22334',
    status: 'Active',
    lastActive: '10 mins ago',
    isOwner: false,
  },
  {
    code: 'CASH-101',
    name: 'Ramesh Kulkarni',
    role: 'Cashier',
    roles: ['Cashier'],
    branch: 'Mumbai Flagship Showroom (HM-916-MH-4421)',
    branchId: 'mumbai',
    email: 'ramesh.cash@ogaworld.in',
    phone: '+91 98201 33445',
    status: 'Active',
    lastActive: '5 mins ago',
    isOwner: false,
  },
  {
    code: 'ACCT-301',
    name: 'Sunil Agrawal',
    role: 'Accountant',
    roles: ['Accountant'],
    branch: 'Mumbai Flagship Showroom (HM-916-MH-4421)',
    branchId: 'mumbai',
    email: 'sunil.acct@ogaworld.in',
    phone: '+91 98212 44556',
    status: 'Active',
    lastActive: '1 hour ago',
    isOwner: false,
  },
  {
    code: 'KARA-401',
    name: 'Govind Soni',
    role: 'Karagir',
    roles: ['Karagir'],
    branch: 'Central Workshop Unit (HM-916-WS-01)',
    branchId: 'mumbai',
    email: 'govind.karagir@ogaworld.in',
    phone: '+91 98330 55667',
    status: 'Active',
    lastActive: '30 mins ago',
    isOwner: false,
  },
  {
    code: 'CASH-102',
    name: 'Priya Deshmukh',
    role: 'Cashier',
    roles: ['Cashier'],
    branch: 'Pune Camp Showroom (HM-916-PN-1102)',
    branchId: 'pune',
    email: 'priya.pune@ogaworld.in',
    phone: '+91 98450 66778',
    status: 'Active',
    lastActive: '2 hours ago',
    isOwner: false,
  },
  {
    code: 'MGR-202',
    name: 'Amit Patil',
    role: 'Manager',
    roles: ['Manager'],
    branch: 'Thane West Luxury Boutique (HM-916-TH-8833)',
    branchId: 'thane',
    email: 'amit.thane@ogaworld.in',
    phone: '+91 98670 77889',
    status: 'Active',
    lastActive: 'Yesterday',
    isOwner: false,
  },
];

interface UserRoleManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: AuthUser | null;
  usersList: ManagedUser[];
  onUpdateUserRole: (userCode: string, newRole: UserRole) => void;
  onUpdateUser?: (updated: ManagedUser) => void;
  onDeleteUser?: (userCode: string) => void;
  onAddNewUser?: (user: ManagedUser) => void;
  onSwitchUser?: (user: ManagedUser) => void;
  branches?: BranchInfo[];
  tenantId?: string;
}

const ROLE_BADGE_MAP: Record<string, string> = {
  'Super Admin': 'bg-amber-500/20 text-amber-300 border-amber-400/40',
  Owner: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
  Admin: 'bg-rose-500/20 text-rose-300 border-rose-400/40',
  Manager: 'bg-blue-500/20 text-blue-300 border-blue-400/40',
  Cashier: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
  'Sales Executive': 'bg-teal-500/20 text-teal-300 border-teal-400/40',
  'Inventory Manager': 'bg-indigo-500/20 text-indigo-300 border-indigo-400/40',
  'Barcode Operator': 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40',
  Accountant: 'bg-purple-500/20 text-purple-300 border-purple-400/40',
  Karagir: 'bg-orange-500/20 text-orange-300 border-orange-400/40',
  Vendor: 'bg-slate-500/20 text-slate-300 border-slate-400/40',
};

export const UserRoleManagementModal: React.FC<UserRoleManagementModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  usersList,
  onUpdateUserRole,
  onUpdateUser,
  onDeleteUser,
  onAddNewUser,
  onSwitchUser,
  branches = INITIAL_BRANCHES,
  tenantId,
}) => {
  const { isDark } = useTheme();
  const [activeTab, setActiveTab] = useState<'employees' | 'roles' | 'audit'>('employees');
  const [searchTerm, setSearchTerm] = useState('');
  const [branchFilter, setBranchFilter] = useState<string>('all');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Active' | 'Suspended'>('all');

  const [roleDefinitions, setRoleDefinitions] = useState<DynamicRoleDefinition[]>(() =>
    loadTenantRoleDefinitions(tenantId)
  );
  const [selectedRoleName, setSelectedRoleName] = useState<string>('Cashier');
  const [newRoleNameInput, setNewRoleNameInput] = useState('');
  const [newRoleDescInput, setNewRoleDescInput] = useState('');
  const [showCreateRoleBox, setShowCreateRoleBox] = useState(false);

  const [auditLogs, setAuditLogs] = useState(() => getRbacAuditLogs(tenantId));
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Add / Edit Employee Form State
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingEmployeeCode, setEditingEmployeeCode] = useState<string | null>(null);
  const [overrideModalUserCode, setOverrideModalUserCode] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('Cashier');
  const [newRolesList, setNewRolesList] = useState<UserRole[]>(['Cashier']);
  const [newBranchId, setNewBranchId] = useState<BranchId>(branches[0]?.id || 'mumbai');
  const [newPassword, setNewPassword] = useState('demo123');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');

  const filteredUsers = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return usersList.filter((u) => {
      const assigned = [u.role, ...(u.roles || [])].map((r) => String(r).toLowerCase());
      const matchesSearch =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.code.toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.phone || '').includes(q);
      const matchesBranch = branchFilter === 'all' || u.branchId === branchFilter;
      const matchesRole = roleFilter === 'all' || assigned.includes(roleFilter.toLowerCase());
      const matchesStatus = statusFilter === 'all' || u.status === statusFilter;
      return matchesSearch && matchesBranch && matchesRole && matchesStatus;
    });
  }, [usersList, searchTerm, branchFilter, roleFilter, statusFilter]);

  if (!isOpen) return null;

  const isCurrentSuperAdmin = isSuperAdminUser(currentUser);
  const protectedOwner = usersList.find((u) => u.isOwner || u.code === 'OWNER-01');
  const nextEmpPreview = previewNextDocNumber({
    tenantId,
    docType: 'EMPLOYEE',
    existingNumbers: usersList.map((u) => u.code),
  });

  const notifyAndLog = (
    msg: string,
    audit?: { action: string; module?: string; target_id?: string; details?: Record<string, unknown> }
  ) => {
    setFeedbackMsg(msg);
    if (audit) {
      recordRbacAuditLog(
        {
          actor_code: currentUser?.code || 'OWNER-01',
          actor_name: currentUser?.name || 'Admin',
          action: audit.action,
          module: audit.module || 'employee_access',
          target_id: audit.target_id,
          details: audit.details,
        },
        tenantId
      );
      setAuditLogs(getRbacAuditLogs(tenantId));
    }
    setTimeout(() => setFeedbackMsg(null), 3200);
  };

  const startEditEmployee = (user: ManagedUser) => {
    setEditingEmployeeCode(user.code);
    setNewCode(user.code);
    setNewName(user.name);
    setNewRole(user.role);
    setNewRolesList(
      Array.isArray(user.roles) && user.roles.length > 0 ? user.roles : [user.role]
    );
    setNewBranchId(user.branchId || branches[0]?.id || 'mumbai');
    setNewPassword(user.password || 'demo123');
    setNewPhone(user.phone || '');
    setNewEmail(user.email || '');
    setShowAddForm(true);
  };

  const handleToggleEmployeeRoleCheckbox = (roleVal: UserRole) => {
    setNewRolesList((prev) => {
      const exists = prev.includes(roleVal);
      const next = exists ? prev.filter((r) => r !== roleVal) : [...prev, roleVal];
      const safeNext: UserRole[] = next.length > 0 ? next : [newRole];
      setNewRole(safeNext[0]);
      return safeNext;
    });
  };

  const handleRoleSelect = (user: ManagedUser, selectedRole: UserRole) => {
    if (user.isOwner || user.code === 'OWNER-01' || user.role === 'Super Admin') {
      notifyAndLog('⚠️ Action Blocked: Super Admin / Owner role is permanently protected.');
      return;
    }
    if (onUpdateUser) {
      const existingRoles = Array.isArray(user.roles) ? user.roles.filter((r) => r !== user.role) : [];
      onUpdateUser({
        ...user,
        role: selectedRole,
        roles: Array.from(new Set([selectedRole, ...existingRoles])),
      });
    } else {
      onUpdateUserRole(user.code, selectedRole);
    }
    notifyAndLog(`✓ Primary role for ${user.name} changed to "${selectedRole}".`, {
      action: 'employee_role_updated',
      target_id: user.code,
      details: { name: user.name, role: selectedRole },
    });
  };

  const handleToggleEmployeeMultiRole = (user: ManagedUser, roleVal: UserRole) => {
    if (user.isOwner || user.code === 'OWNER-01') return;
    const current = Array.from(new Set([user.role, ...(user.roles || [])]));
    const exists = current.includes(roleVal);
    if (exists && current.length === 1) {
      notifyAndLog('⚠️ At least one active role must remain assigned to the employee.');
      return;
    }
    const nextRoles = exists ? current.filter((r) => r !== roleVal) : [...current, roleVal];
    const nextPrimary = nextRoles[0];
    if (onUpdateUser) {
      onUpdateUser({
        ...user,
        role: nextPrimary,
        roles: nextRoles,
      });
    } else {
      onUpdateUserRole(user.code, nextPrimary);
    }
    notifyAndLog(`✓ Multi-role updated for ${user.name}: ${nextRoles.join(', ')}`, {
      action: 'employee_multirole_updated',
      target_id: user.code,
      details: { name: user.name, roles: nextRoles.join(', ') },
    });
  };

  const handleToggleEmployeeStatus = (user: ManagedUser) => {
    if (user.isOwner || user.code === 'OWNER-01' || user.role === 'Super Admin') {
      notifyAndLog('⚠️ Action Blocked: Super Admin / Owner access cannot be deactivated.');
      return;
    }
    const nextStatus: 'Active' | 'Suspended' = user.status === 'Active' ? 'Suspended' : 'Active';
    onUpdateUser?.({ ...user, status: nextStatus });
    notifyAndLog(
      nextStatus === 'Active'
        ? `✓ Enabled access for ${user.name} (${user.code}).`
        : `⛔ Suspended access for ${user.name} (${user.code}) — login & active session blocked.`,
      {
        action: 'employee_status_changed',
        target_id: user.code,
        details: { name: user.name, status: nextStatus },
      }
    );
  };

  const handleSaveEmployeeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    const selectedBranchObj =
      branches.find((b) => String(b.id) === String(newBranchId)) ||
      BRANCHES_CONFIG.find((b) => String(b.id) === String(newBranchId));
    const branchDisplay = selectedBranchObj
      ? 'name' in selectedBranchObj
        ? `${selectedBranchObj.name} (${selectedBranchObj.license || selectedBranchObj.code})`
        : selectedBranchObj.label
      : 'Showroom Branch';

    const assignedRoles = Array.from(new Set([newRole, ...newRolesList]));

    if (editingEmployeeCode) {
      const target = usersList.find((u) => u.code === editingEmployeeCode);
      if (target && onUpdateUser) {
        onUpdateUser({
          ...target,
          name: newName.trim(),
          role: target.isOwner || target.code === 'OWNER-01' ? target.role : assignedRoles[0],
          roles: target.isOwner || target.code === 'OWNER-01' ? target.roles : assignedRoles,
          branch: branchDisplay,
          branchId: newBranchId,
          password: newPassword.trim() || target.password || 'demo123',
          phone: newPhone.trim(),
          email: newEmail.trim(),
        });
        notifyAndLog(`✓ Updated employee details for ${newName.trim()} (${target.code}).`, {
          action: 'employee_edited',
          target_id: target.code,
          details: { name: newName.trim(), branch: branchDisplay, roles: assignedRoles.join(', ') },
        });
      }
    } else {
      const assignedCode = newCode.trim()
        ? newCode.trim().toUpperCase()
        : allocateNextDocNumber({
            tenantId,
            docType: 'EMPLOYEE',
            existingNumbers: usersList.map((u) => u.code),
          }).formattedNo;

      const createdUser: ManagedUser = {
        code: assignedCode,
        name: newName.trim(),
        role: assignedRoles[0],
        roles: assignedRoles,
        branch: branchDisplay,
        branchId: newBranchId,
        tenantId,
        tenant_id: tenantId,
        password: newPassword.trim() || 'demo123',
        phone: newPhone.trim(),
        email: newEmail.trim(),
        status: 'Active',
        lastActive: 'Just Created',
        isOwner: false,
      };
      onAddNewUser?.(createdUser);
      notifyAndLog(
        `✓ Created employee ${createdUser.name} (${createdUser.code} • ${assignedRoles.join(', ')})`,
        {
          action: 'employee_created',
          target_id: createdUser.code,
          details: { name: createdUser.name, roles: assignedRoles.join(', '), branch: branchDisplay },
        }
      );
    }

    setShowAddForm(false);
    setEditingEmployeeCode(null);
    setNewName('');
    setNewCode('');
    setNewRolesList(['Cashier']);
    setNewRole('Cashier');
    setNewPassword('demo123');
    setNewPhone('');
    setNewEmail('');
  };

  // Toggle Role Permission Checkbox cleanly (updating existing role — ZERO duplicates!)
  const activeRoleDef =
    roleDefinitions.find((r) => r.role_name === selectedRoleName) || roleDefinitions[0];

  const [matrixMode, setMatrixMode] = useState<'simple' | 'advanced'>('simple');

  const applyRolePresetToModule = (
    modKey: RbacModuleKey,
    preset: 'none' | 'view' | 'write' | 'full'
  ) => {
    if (!activeRoleDef) return;
    if (activeRoleDef.role_name === 'Super Admin' || activeRoleDef.role_name === 'Owner') {
      notifyAndLog('⚠️ Action Blocked: Super Admin / Owner full permissions cannot be removed.');
      return;
    }
    const nextPerms: RbacModulePermissionMap = { ...(activeRoleDef.permissions || {}) };
    nextPerms[modKey] =
      preset === 'full'
        ? { view: true, add: true, edit: true, delete: true, print: true, download: true, approve: true, configure: true }
        : preset === 'write'
          ? { view: true, add: true, edit: true, delete: false, print: true, download: true, approve: false, configure: false }
          : preset === 'view'
            ? { view: true, add: false, edit: false, delete: false, print: true, download: true, approve: false, configure: false }
            : { view: false, add: false, edit: false, delete: false, print: false, download: false, approve: false, configure: false };
    const updatedDef: DynamicRoleDefinition = { ...activeRoleDef, permissions: nextPerms };
    const saved = saveTenantRoleDefinition(updatedDef, tenantId);
    setRoleDefinitions(saved);
    recordRbacAuditLog(
      {
        actor_code: currentUser?.code || 'OWNER-01',
        actor_name: currentUser?.name || 'Admin',
        action: 'role_permission_updated',
        module: modKey,
        target_id: activeRoleDef.role_name,
        details: { preset },
      },
      tenantId
    );
    setAuditLogs(getRbacAuditLogs(tenantId));
  };

  const applyRolePresetToAll = (preset: 'none' | 'view' | 'write' | 'full') => {
    if (!activeRoleDef) return;
    if (activeRoleDef.role_name === 'Super Admin' || activeRoleDef.role_name === 'Owner') {
      notifyAndLog('⚠️ Action Blocked: Super Admin / Owner full permissions cannot be removed.');
      return;
    }
    const nextPerms: RbacModulePermissionMap = { ...(activeRoleDef.permissions || {}) };
    for (const mod of RBAC_MODULES) {
      nextPerms[mod.key] =
        preset === 'full'
          ? { view: true, add: true, edit: true, delete: true, print: true, download: true, approve: true, configure: true }
          : preset === 'write'
            ? { view: true, add: true, edit: true, delete: false, print: true, download: true, approve: false, configure: false }
            : preset === 'view'
              ? { view: true, add: false, edit: false, delete: false, print: true, download: true, approve: false, configure: false }
              : { view: false, add: false, edit: false, delete: false, print: false, download: false, approve: false, configure: false };
    }
    const updatedDef: DynamicRoleDefinition = { ...activeRoleDef, permissions: nextPerms };
    const saved = saveTenantRoleDefinition(updatedDef, tenantId);
    setRoleDefinitions(saved);
    recordRbacAuditLog(
      {
        actor_code: currentUser?.code || 'OWNER-01',
        actor_name: currentUser?.name || 'Admin',
        action: 'role_permission_updated',
        module: 'all_modules',
        target_id: activeRoleDef.role_name,
        details: { bulkPreset: preset },
      },
      tenantId
    );
    setAuditLogs(getRbacAuditLogs(tenantId));
  };

  const handleToggleColumnAll = (actionKey: RolePermissionAction) => {
    if (!activeRoleDef) return;
    if (activeRoleDef.role_name === 'Super Admin' || activeRoleDef.role_name === 'Owner') {
      notifyAndLog('⚠️ Action Blocked: Super Admin / Owner full permissions cannot be removed.');
      return;
    }
    const allChecked = RBAC_MODULES.every((m) => Boolean((activeRoleDef.permissions?.[m.key] as any)?.[actionKey]));
    const nextVal = !allChecked;
    const nextPerms: RbacModulePermissionMap = { ...(activeRoleDef.permissions || {}) };
    for (const mod of RBAC_MODULES) {
      const prevRow = nextPerms[mod.key] || { view: false, add: false, edit: false, delete: false, print: false, download: false, approve: false, configure: false };
      nextPerms[mod.key] = {
        ...prevRow,
        [actionKey]: nextVal,
        ...(nextVal && actionKey !== 'view' ? { view: true } : {}),
      };
    }
    const updatedDef: DynamicRoleDefinition = { ...activeRoleDef, permissions: nextPerms };
    const saved = saveTenantRoleDefinition(updatedDef, tenantId);
    setRoleDefinitions(saved);
    setAuditLogs(getRbacAuditLogs(tenantId));
  };

  const getModulePresetLevel = (rowPerms: Partial<Record<RolePermissionAction, boolean>>): 'none' | 'view' | 'write' | 'full' => {
    if (rowPerms.delete && rowPerms.approve && rowPerms.configure) return 'full';
    if (rowPerms.add || rowPerms.edit) return 'write';
    if (rowPerms.view) return 'view';
    return 'none';
  };

  const handleToggleRoleMatrixCell = (modKey: RbacModuleKey, actionKey: RolePermissionAction) => {
    if (!activeRoleDef) return;
    if (activeRoleDef.role_name === 'Super Admin' || activeRoleDef.role_name === 'Owner') {
      notifyAndLog('⚠️ Action Blocked: Super Admin / Owner full permissions cannot be removed.');
      return;
    }
    const nextPerms: RbacModulePermissionMap = { ...(activeRoleDef.permissions || {}) };
    const prevRow = nextPerms[modKey] || {
      view: false,
      add: false,
      edit: false,
      delete: false,
      print: false,
      download: false,
      approve: false,
      configure: false,
    };
    const nextVal = !prevRow[actionKey];
    nextPerms[modKey] = {
      ...prevRow,
      [actionKey]: nextVal,
      // Auto-enable 'view' if granting write/print/configure on a module
      ...(nextVal && actionKey !== 'view' ? { view: true } : {}),
    };
    const updatedDef: DynamicRoleDefinition = { ...activeRoleDef, permissions: nextPerms };
    const saved = saveTenantRoleDefinition(updatedDef, tenantId);
    setRoleDefinitions(saved);
    recordRbacAuditLog(
      {
        actor_code: currentUser?.code || 'OWNER-01',
        actor_name: currentUser?.name || 'Admin',
        action: 'role_permission_updated',
        module: modKey,
        target_id: activeRoleDef.role_name,
        details: { permission: `${modKey}.${actionKey}`, allowed: nextVal },
      },
      tenantId
    );
    setAuditLogs(getRbacAuditLogs(tenantId));
  };

  const handleCreateCustomRole = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newRoleNameInput.trim();
    if (!cleanName) return;
    const exists = roleDefinitions.some(
      (r) => r.role_name.toLowerCase() === cleanName.toLowerCase()
    );
    if (exists) {
      notifyAndLog(`⚠️ Role "${cleanName}" already exists. Edit it below instead of duplicating.`);
      setSelectedRoleName(
        roleDefinitions.find((r) => r.role_name.toLowerCase() === cleanName.toLowerCase())!.role_name
      );
      setShowCreateRoleBox(false);
      return;
    }
    const created: DynamicRoleDefinition = {
      id: `role-${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString().slice(-4)}`,
      tenant_id: tenantId || 'default',
      role_name: cleanName,
      description: newRoleDescInput.trim() || 'Custom showroom operational role',
      is_system: false,
      is_active: true,
      permissions: { dashboard: { view: true } },
    };
    const saved = saveTenantRoleDefinition(created, tenantId);
    setRoleDefinitions(saved);
    setSelectedRoleName(cleanName);
    setNewRoleNameInput('');
    setNewRoleDescInput('');
    setShowCreateRoleBox(false);
    notifyAndLog(`✓ Created configurable role "${cleanName}".`, {
      action: 'role_created',
      target_id: cleanName,
      details: { description: created.description },
    });
  };

  // Per-employee Module Permission Override Toggle
  const overrideTargetUser = usersList.find((u) => u.code === overrideModalUserCode) || null;
  const handleToggleEmployeeOverrideCell = (
    user: ManagedUser,
    modKey: RbacModuleKey,
    actionKey: RolePermissionAction
  ) => {
    if (!onUpdateUser || user.isOwner || user.code === 'OWNER-01') return;
    const prevMap: RbacModulePermissionMap = { ...(user.module_permissions || {}) };
    const prevRow = { ...(prevMap[modKey] || {}) };
    const curVal = prevRow[actionKey];
    const nextVal = curVal === true ? false : true;
    prevRow[actionKey] = nextVal;
    prevMap[modKey] = prevRow;
    onUpdateUser({ ...user, module_permissions: prevMap });
    recordRbacAuditLog(
      {
        actor_code: currentUser?.code || 'OWNER-01',
        actor_name: currentUser?.name || 'Admin',
        action: 'employee_override_updated',
        module: modKey,
        target_id: user.code,
        details: { name: user.name, permission: `${modKey}.${actionKey}`, allowed: nextVal },
      },
      tenantId
    );
    setAuditLogs(getRbacAuditLogs(tenantId));
  };

  const modalContent = (
    <div
      data-modal-layer="true"
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full max-w-6xl rounded-3xl border shadow-2xl flex flex-col max-h-[92vh] overflow-hidden ${
          isDark
            ? 'bg-[#181C20] border-[#23282D] text-[#F8FAFC]'
            : 'bg-white border-slate-300 text-slate-900 shadow-sm'
        }`}
      >
        {/* Header */}
        <div
          className={`p-4 sm:p-5 border-b flex flex-wrap items-center justify-between gap-3 ${
            isDark ? 'border-[#23282D] bg-[#13171A]' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="flex items-center space-x-3">
            <div
              className={`p-2.5 rounded-2xl border flex items-center justify-center shadow-xs ${
                isDark
                  ? 'bg-amber-400/15 border-amber-400/30 text-amber-300'
                  : 'bg-rose-50 border-rose-200 text-[#97144d]'
              }`}
            >
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base sm:text-lg font-bold tracking-normal">
                  Employee &amp; Role Access Management
                </h2>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border bg-amber-500/15 text-amber-500 border-amber-400/30 uppercase">
                  Granular RBAC
                </span>
              </div>
              <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                Manage employees, multi-role assignment, module-level View/Add/Edit/Delete/Print/Download/Approve/Configure permissions &amp; audit logs.
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {activeTab === 'employees' && isCurrentSuperAdmin && !showAddForm && (
              <button
                type="button"
                onClick={() => {
                  setEditingEmployeeCode(null);
                  setNewCode(nextEmpPreview);
                  setNewName('');
                  setNewRole('Cashier');
                  setNewRolesList(['Cashier']);
                  setNewBranchId(branches[0]?.id || 'mumbai');
                  setShowAddForm(true);
                }}
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#97144d] hover:bg-[#831244] text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Add Employee</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl hover:bg-white/10 opacity-75 hover:opacity-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div
          className={`px-5 py-2 border-b flex flex-wrap items-center gap-2 text-xs ${
            isDark ? 'border-white/10 bg-white/[0.02]' : 'border-slate-200 bg-white'
          }`}
        >
          {[
            { id: 'employees' as const, label: `Employees & Multi-Role (${usersList.length})`, icon: Users },
            { id: 'roles' as const, label: `Role & Module Matrix (${roleDefinitions.length})`, icon: Shield },
            { id: 'audit' as const, label: `Permission Audit Log (${auditLogs.length})`, icon: History },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-xl font-bold flex items-center space-x-1.5 cursor-pointer transition ${
                  activeTab === tab.id
                    ? 'bg-[#97144d] text-white shadow-xs'
                    : isDark
                      ? 'text-slate-300 hover:bg-white/10'
                      : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {feedbackMsg && (
          <div
            className={`px-5 py-2 border-b text-xs font-bold flex items-center justify-between ${
              feedbackMsg.includes('Blocked') || feedbackMsg.includes('⚠️')
                ? 'bg-rose-500/15 border-rose-400/30 text-rose-500'
                : feedbackMsg.includes('Suspended')
                  ? 'bg-amber-500/15 border-amber-400/30 text-amber-500'
                  : 'bg-emerald-500/15 border-emerald-400/30 text-emerald-500'
            }`}
          >
            <span>{feedbackMsg}</span>
            <button type="button" onClick={() => setFeedbackMsg(null)} className="cursor-pointer">
              ✕
            </button>
          </div>
        )}

        {/* TAB 1: EMPLOYEES & MULTI-ROLE MANAGEMENT */}
        {activeTab === 'employees' && (
          <div className="flex-1 min-h-0 flex flex-col">
            <div
              className={`px-5 py-2 border-b flex items-center space-x-2 text-[11px] ${
                isDark ? 'bg-amber-400/5 border-white/10 text-amber-200' : 'bg-amber-50 border-amber-200 text-amber-950'
              }`}
            >
              <ShieldCheck className="w-4 h-4 text-amber-500 shrink-0" />
              <span>
                <strong>Super Admin Protection:</strong>{' '}
                {protectedOwner ? `${protectedOwner.code} (${protectedOwner.name})` : 'OWNER-01'} cannot be demoted or suspended.
              </span>
            </div>

            {showAddForm && (
              <form
                onSubmit={handleSaveEmployeeSubmit}
                className={`p-4 border-b space-y-3 ${
                  isDark ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider">
                    {editingEmployeeCode ? `Edit Employee (${editingEmployeeCode})` : 'Add New Employee Account'}
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddForm(false);
                      setEditingEmployeeCode(null);
                    }}
                    className="text-xs opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[10px] font-bold mb-1">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="e.g. Rohan Deshmukh"
                      className={`w-full px-2.5 py-1.5 rounded-lg border ${
                        isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold mb-1">Employee Code</label>
                    <input
                      type="text"
                      disabled={Boolean(editingEmployeeCode)}
                      value={newCode}
                      onChange={(e) => setNewCode(e.target.value)}
                      placeholder={nextEmpPreview}
                      className={`w-full px-2.5 py-1.5 rounded-lg border font-mono ${
                        isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold mb-1">Showroom Branch</label>
                    <select
                      value={newBranchId}
                      onChange={(e) => setNewBranchId(e.target.value)}
                      className={`w-full px-2.5 py-1.5 rounded-lg border ${
                        isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                      }`}
                    >
                      <option value="all">All Branches</option>
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.shortName || b.name} ({b.code})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold mb-1">Mobile Phone</label>
                    <input
                      type="text"
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                      placeholder="+91 98..."
                      className={`w-full px-2.5 py-1.5 rounded-lg border ${
                        isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold mb-1">Login Password</label>
                    <input
                      type="text"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className={`w-full px-2.5 py-1.5 rounded-lg border font-mono ${
                        isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                      }`}
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      className="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                    >
                      {editingEmployeeCode ? 'Save Employee' : 'Create Employee'}
                    </button>
                  </div>
                </div>

                {/* Multi-role picker */}
                <div className="flex flex-wrap items-center gap-2 text-[11px] pt-1">
                  <span className="font-bold opacity-80">Assign One or Multiple Roles:</span>
                  {roleDefinitions
                    .filter((r) => r.role_name !== 'Owner' && r.role_name !== 'Super Admin')
                    .map((rDef) => {
                      const checked = newRolesList.includes(rDef.role_name as UserRole);
                      return (
                        <label
                          key={rDef.id}
                          className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg border cursor-pointer ${
                            checked
                              ? 'bg-[#97144d]/15 border-[#97144d] text-[#97144d] font-bold'
                              : isDark
                                ? 'bg-white/5 border-white/15 text-slate-300'
                                : 'bg-white border-slate-300 text-slate-700'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              handleToggleEmployeeRoleCheckbox(rDef.role_name as UserRole)
                            }
                            className="accent-[#97144d]"
                          />
                          <span>{rDef.role_name}</span>
                        </label>
                      );
                    })}
                </div>
              </form>
            )}

            {/* Filters Bar */}
            <div
              className={`px-5 py-2.5 border-b flex flex-wrap items-center gap-2.5 ${
                isDark ? 'border-white/10' : 'border-slate-200'
              }`}
            >
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search staff name, code, phone, email..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className={`w-full pl-8 pr-3 py-1.5 rounded-xl border text-xs ${
                    isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                  }`}
                />
              </div>

              <select
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                className={`px-2.5 py-1.5 rounded-xl border text-xs ${
                  isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                }`}
              >
                <option value="all">All Branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.shortName || b.name}
                  </option>
                ))}
              </select>

              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className={`px-2.5 py-1.5 rounded-xl border text-xs ${
                  isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                }`}
              >
                <option value="all">All Roles</option>
                {roleDefinitions.map((r) => (
                  <option key={r.id} value={r.role_name}>
                    {r.role_name}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className={`px-2.5 py-1.5 rounded-xl border text-xs ${
                  isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                }`}
              >
                <option value="all">All Status</option>
                <option value="Active">Active Only</option>
                <option value="Suspended">Suspended Only</option>
              </select>
            </div>

            {/* Staff List */}
            <div className="p-4 overflow-y-auto space-y-2.5 flex-1">
              {filteredUsers.map((user) => {
                const isProtected = user.isOwner || user.code === 'OWNER-01' || user.role === 'Super Admin';
                const assignedRoles = Array.from(new Set([user.role, ...(user.roles || [])]));
                const badgeCls = ROLE_BADGE_MAP[user.role] || 'bg-slate-500/20 text-slate-300 border-slate-400/40';
                const isSelf = currentUser?.code === user.code;

                return (
                  <div
                    key={user.code}
                    className={`p-3.5 rounded-2xl border transition-all ${
                      user.status === 'Suspended'
                        ? isDark
                          ? 'bg-rose-950/20 border-rose-500/30 opacity-85'
                          : 'bg-rose-50/60 border-rose-200'
                        : isProtected
                          ? isDark
                            ? 'bg-amber-500/5 border-amber-400/40'
                            : 'bg-amber-50/50 border-amber-300'
                          : isDark
                            ? 'bg-white/[0.03] border-white/10'
                            : 'bg-white border-slate-200 shadow-2xs'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-start space-x-3">
                        <div
                          className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-sm border shrink-0 ${badgeCls}`}
                        >
                          {user.name.slice(0, 1)}
                        </div>
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-sm">{user.name}</span>
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/15 border border-white/10">
                              {user.code}
                            </span>
                            {assignedRoles.map((r) => (
                              <span
                                key={r}
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                  ROLE_BADGE_MAP[r] || 'bg-slate-500/20 text-slate-300 border-slate-400/40'
                                }`}
                              >
                                {r}
                              </span>
                            ))}
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                user.status === 'Active'
                                  ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                                  : 'bg-rose-500/15 text-rose-500 border border-rose-500/30'
                              }`}
                            >
                              {user.status}
                            </span>
                            {isSelf && (
                              <span className="text-[10px] font-bold text-sky-500 bg-sky-500/15 px-2 py-0.5 rounded-full">
                                You
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-[11px] opacity-80">
                            <span className="flex items-center space-x-1">
                              <Building2 className="w-3 h-3" />
                              <span>{user.branch}</span>
                            </span>
                            {user.phone && (
                              <span className="flex items-center space-x-1">
                                <Phone className="w-3 h-3" />
                                <span>{user.phone}</span>
                              </span>
                            )}
                            {user.email && (
                              <span className="flex items-center space-x-1">
                                <Mail className="w-3 h-3" />
                                <span>{user.email}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {isProtected ? (
                          <span className="px-3 py-1 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-500 text-xs font-bold flex items-center space-x-1">
                            <Lock className="w-3 h-3" />
                            <span>Super Admin Locked</span>
                          </span>
                        ) : (
                          <>
                            <select
                              value={user.role}
                              onChange={(e) => handleRoleSelect(user, e.target.value as UserRole)}
                              className={`px-2.5 py-1 rounded-xl border text-xs font-bold cursor-pointer ${
                                isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                              }`}
                            >
                              {roleDefinitions
                                .filter((r) => r.role_name !== 'Owner' && r.role_name !== 'Super Admin')
                                .map((r) => (
                                  <option key={r.id} value={r.role_name}>
                                    {r.role_name}
                                  </option>
                                ))}
                            </select>

                            <button
                              type="button"
                              onClick={() => setOverrideModalUserCode(user.code)}
                              className={`px-2.5 py-1 rounded-xl border text-xs font-semibold flex items-center space-x-1 cursor-pointer ${
                                isDark ? 'border-white/20 hover:bg-white/10' : 'border-slate-300 hover:bg-slate-100'
                              }`}
                              title="Assign module-wise permission overrides"
                            >
                              <Sliders className="w-3.5 h-3.5 text-amber-500" />
                              <span>Module Perms</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => startEditEmployee(user)}
                              className={`px-2.5 py-1 rounded-xl border text-xs font-semibold flex items-center space-x-1 cursor-pointer ${
                                isDark ? 'border-white/20 hover:bg-white/10' : 'border-slate-300 hover:bg-slate-100'
                              }`}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleEmployeeStatus(user)}
                              className={`px-2.5 py-1 rounded-xl border text-xs font-bold flex items-center space-x-1 cursor-pointer ${
                                user.status === 'Active'
                                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20'
                                  : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25'
                              }`}
                            >
                              <Power className="w-3.5 h-3.5" />
                              <span>{user.status === 'Active' ? 'Disable Access' : 'Activate'}</span>
                            </button>

                            {onDeleteUser && (
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteUser(user.code);
                                  notifyAndLog(`Deleted staff account ${user.name} (${user.code}).`, {
                                    action: 'employee_deleted',
                                    target_id: user.code,
                                    details: { name: user.name },
                                  });
                                }}
                                className="p-1.5 rounded-xl text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                                title="Delete Employee"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </>
                        )}

                        {onSwitchUser && !isSelf && user.status === 'Active' && (
                          <button
                            type="button"
                            onClick={() => {
                              onSwitchUser(user);
                              onClose();
                            }}
                            className={`px-2.5 py-1 rounded-xl border text-xs font-bold flex items-center space-x-1 cursor-pointer ${
                              isDark ? 'border-white/20 hover:bg-white/10' : 'border-slate-300 hover:bg-slate-100'
                            }`}
                          >
                            <Eye className="w-3.5 h-3.5 text-amber-400" />
                            <span>Test Role</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Multi-Role Quick Toggle Strip for non-owner users */}
                    {!isProtected && (
                      <div className="mt-2.5 pt-2 border-t border-white/10 flex flex-wrap items-center gap-1.5 text-[10.5px]">
                        <span className="font-bold opacity-70 mr-1">Multi-Role Access:</span>
                        {roleDefinitions
                          .filter((r) => r.role_name !== 'Owner' && r.role_name !== 'Super Admin')
                          .map((rDef) => {
                            const hasIt = assignedRoles.includes(rDef.role_name as UserRole);
                            return (
                              <button
                                key={rDef.id}
                                type="button"
                                onClick={() =>
                                  handleToggleEmployeeMultiRole(user, rDef.role_name as UserRole)
                                }
                                className={`px-2 py-0.5 rounded-md border cursor-pointer transition ${
                                  hasIt
                                    ? 'bg-[#97144d] text-white border-[#97144d] font-bold'
                                    : isDark
                                      ? 'border-white/15 opacity-70 hover:opacity-100'
                                      : 'border-slate-300 text-slate-600 hover:bg-slate-100'
                                }`}
                              >
                                {hasIt ? '✓ ' : '+ '}
                                {rDef.role_name}
                              </button>
                            );
                          })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: CONFIGURABLE ROLE & MODULE-WISE 8-ACTION MATRIX */}
        {activeTab === 'roles' && (
          <div className="flex-1 min-h-0 flex flex-col p-4 space-y-3 overflow-y-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {roleDefinitions.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedRoleName(r.role_name)}
                    className={`px-3 py-1 rounded-xl text-xs font-bold border cursor-pointer transition ${
                      selectedRoleName === r.role_name
                        ? 'bg-[#97144d] text-white border-[#97144d]'
                        : isDark
                          ? 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                          : 'bg-slate-100 border-slate-200 text-slate-800 hover:bg-slate-200'
                    }`}
                  >
                    {r.role_name}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowCreateRoleBox((s) => !s)}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center space-x-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Custom Role</span>
              </button>
            </div>

            {showCreateRoleBox && (
              <form
                onSubmit={handleCreateCustomRole}
                className={`p-3 rounded-xl border flex flex-wrap items-end gap-2 text-xs ${
                  isDark ? 'bg-white/5 border-white/15' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex-1 min-w-[180px]">
                  <label className="block text-[10px] font-bold mb-1">Role Name *</label>
                  <input
                    type="text"
                    required
                    value={newRoleNameInput}
                    onChange={(e) => setNewRoleNameInput(e.target.value)}
                    placeholder="e.g. Senior Counter Billing"
                    className={`w-full px-2.5 py-1.5 rounded-lg border ${
                      isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                    }`}
                  />
                </div>
                <div className="flex-1 min-w-[220px]">
                  <label className="block text-[10px] font-bold mb-1">Role Description</label>
                  <input
                    type="text"
                    value={newRoleDescInput}
                    onChange={(e) => setNewRoleDescInput(e.target.value)}
                    placeholder="Access summary..."
                    className={`w-full px-2.5 py-1.5 rounded-lg border ${
                      isDark ? 'bg-slate-900 border-white/20 text-white' : 'bg-white border-slate-300'
                    }`}
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-[#97144d] text-white font-bold cursor-pointer"
                >
                  Save Role
                </button>
              </form>
            )}

            {activeRoleDef && (
              <div
                className={`border rounded-2xl overflow-hidden ${
                  isDark ? 'border-white/15 bg-slate-900/50' : 'border-slate-200 bg-white'
                }`}
              >
                <div
                  className={`px-3 py-2 border-b flex flex-wrap items-center justify-between gap-2 ${
                    isDark ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div>
                    <span className="font-bold text-sm">{activeRoleDef.role_name}</span>
                    <span className="text-[11px] opacity-70 ml-2">{activeRoleDef.description}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                    {!(activeRoleDef.role_name === 'Super Admin' || activeRoleDef.role_name === 'Owner') && (
                      <>
                        <span className="opacity-65 font-semibold mr-0.5">All:</span>
                        <button type="button" onClick={() => applyRolePresetToAll('view')} className={`px-2 py-0.5 rounded font-bold border cursor-pointer ${isDark ? 'bg-sky-500/15 border-sky-400/30 text-sky-300' : 'bg-sky-50 border-sky-200 text-sky-700'}`}>View</button>
                        <button type="button" onClick={() => applyRolePresetToAll('write')} className={`px-2 py-0.5 rounded font-bold border cursor-pointer ${isDark ? 'bg-amber-500/15 border-amber-400/30 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-700'}`}>Write</button>
                        <button type="button" onClick={() => applyRolePresetToAll('full')} className={`px-2 py-0.5 rounded font-bold border cursor-pointer ${isDark ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700'}`}>Full</button>
                        <button type="button" onClick={() => applyRolePresetToAll('none')} className={`px-2 py-0.5 rounded font-bold border cursor-pointer ${isDark ? 'bg-rose-500/15 border-rose-400/30 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-700'}`}>Clear</button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setMatrixMode((m) => (m === 'simple' ? 'advanced' : 'simple'))}
                      className={`ml-1 px-2.5 py-0.5 rounded-md font-bold border cursor-pointer ${
                        isDark ? 'bg-white/10 border-white/20 text-slate-200' : 'bg-white border-slate-300 text-slate-700'
                      }`}
                    >
                      {matrixMode === 'simple' ? 'Advanced (8)' : 'Simple View'}
                    </button>
                  </div>
                </div>

                {matrixMode === 'simple' ? (
                  <div className="overflow-x-auto max-h-[52vh]">
                    <table className="w-full text-xs border-collapse">
                      <thead
                        className={`sticky top-0 z-10 text-[10.5px] font-bold ${
                          isDark ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-800'
                        }`}
                      >
                        <tr>
                          <th className="px-3 py-1.5 text-left">Module</th>
                          <th className="px-3 py-1.5 text-right">Access Level (1-Click)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {RBAC_MODULES.map((mod) => {
                          const rowPerms = activeRoleDef.permissions?.[mod.key] || {};
                          const isProtectedRole =
                            activeRoleDef.role_name === 'Super Admin' ||
                            activeRoleDef.role_name === 'Owner';
                          const currentLevel = isProtectedRole
                            ? 'full'
                            : getModulePresetLevel(rowPerms);
                          const levels: { id: 'none' | 'view' | 'write' | 'full'; label: string; activeCls: string }[] = [
                            { id: 'none', label: 'None', activeCls: 'bg-slate-600 text-white' },
                            { id: 'view', label: 'View', activeCls: 'bg-sky-600 text-white' },
                            { id: 'write', label: 'Write', activeCls: 'bg-amber-600 text-white' },
                            { id: 'full', label: 'Full', activeCls: 'bg-[#97144d] text-white' },
                          ];
                          return (
                            <tr
                              key={mod.key}
                              className={`border-t ${isDark ? 'border-white/10' : 'border-slate-100'}`}
                            >
                              <td className="px-3 py-1.5 font-semibold">{mod.label}</td>
                              <td className="px-3 py-1 text-right">
                                <div className="inline-flex rounded-lg border overflow-hidden divide-x border-slate-300/60 divide-slate-300/40">
                                  {levels.map((lv) => {
                                    const isActive = currentLevel === lv.id;
                                    return (
                                      <button
                                        key={lv.id}
                                        type="button"
                                        disabled={isProtectedRole}
                                        onClick={() => applyRolePresetToModule(mod.key, lv.id)}
                                        className={`px-2.5 py-0.5 text-[10.5px] font-bold transition cursor-pointer disabled:opacity-60 ${
                                          isActive
                                            ? lv.activeCls
                                            : isDark
                                              ? 'bg-slate-900 text-slate-300 hover:bg-white/10'
                                              : 'bg-white text-slate-600 hover:bg-slate-100'
                                        }`}
                                      >
                                        {lv.label}
                                      </button>
                                    );
                                  })}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="overflow-x-auto max-h-[52vh]">
                    <table className="w-full text-xs border-collapse">
                      <thead
                        className={`sticky top-0 z-10 text-[10.5px] font-bold ${
                          isDark ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-800'
                        }`}
                      >
                        <tr>
                          <th className="px-3 py-2 text-left">Module</th>
                          <th className="px-1.5 py-2 text-center">All</th>
                          {RBAC_ACTIONS.map((act) => (
                            <th key={act.key} className="px-2 py-2 text-center">
                              <button
                                type="button"
                                onClick={() => handleToggleColumnAll(act.key)}
                                title={`Toggle ${act.label} for all modules`}
                                className="hover:underline cursor-pointer"
                              >
                                {act.short}
                              </button>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {RBAC_MODULES.map((mod) => {
                          const rowPerms = activeRoleDef.permissions?.[mod.key] || {};
                          const isProtectedRole =
                            activeRoleDef.role_name === 'Super Admin' ||
                            activeRoleDef.role_name === 'Owner';
                          const rowAllOn =
                            isProtectedRole ||
                            RBAC_ACTIONS.every((a) => Boolean((rowPerms as any)[a.key]));
                          return (
                            <tr
                              key={mod.key}
                              className={`border-t ${isDark ? 'border-white/10' : 'border-slate-100'}`}
                            >
                              <td className="px-3 py-1.5 font-semibold">{mod.label}</td>
                              <td className="px-1.5 py-1.5 text-center">
                                <input
                                  type="checkbox"
                                  disabled={isProtectedRole}
                                  checked={rowAllOn}
                                  onChange={() =>
                                    applyRolePresetToModule(mod.key, rowAllOn ? 'none' : 'full')
                                  }
                                  className="rounded accent-emerald-600 cursor-pointer disabled:opacity-60"
                                />
                              </td>
                              {RBAC_ACTIONS.map((act) => (
                                <td key={act.key} className="px-2 py-1.5 text-center">
                                  <input
                                    type="checkbox"
                                    disabled={isProtectedRole}
                                    checked={isProtectedRole || Boolean((rowPerms as any)[act.key])}
                                    onChange={() =>
                                      handleToggleRoleMatrixCell(mod.key, act.key)
                                    }
                                    className="rounded accent-[#97144d] cursor-pointer disabled:opacity-60"
                                  />
                                </td>
                              ))}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: PERMISSION AUDIT LOG */}
        {activeTab === 'audit' && (
          <div className="flex-1 min-h-0 overflow-y-auto p-4">
            {auditLogs.length === 0 ? (
              <div className="py-12 text-center text-xs opacity-60">
                No RBAC permission changes audited yet. Modify any employee status, role, or permission matrix to generate an audit record.
              </div>
            ) : (
              <table className="w-full text-xs border-collapse">
                <thead className={isDark ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-800'}>
                  <tr>
                    <th className="px-3 py-2 text-left">Timestamp</th>
                    <th className="px-3 py-2 text-left">Changed By</th>
                    <th className="px-3 py-2 text-left">Event</th>
                    <th className="px-3 py-2 text-left">Target</th>
                    <th className="px-3 py-2 text-left">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="border-t border-white/10">
                      <td className="px-3 py-1.5 font-mono text-[11px]">
                        {log.created_at.slice(0, 19).replace('T', ' ')}
                      </td>
                      <td className="px-3 py-1.5 font-semibold">
                        {log.actor_name} ({log.actor_code})
                      </td>
                      <td className="px-3 py-1.5 font-mono text-[#97144d]">{log.action}</td>
                      <td className="px-3 py-1.5">
                        {log.target_id || log.module}
                      </td>
                      <td className="px-3 py-1.5 font-mono text-[10.5px]">
                        {log.details ? JSON.stringify(log.details) : log.module}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Footer */}
        <div
          className={`p-3.5 border-t flex items-center justify-between text-xs ${
            isDark ? 'bg-[#081020] border-white/15' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div className="flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
            <span className="font-mono">
              Active Staff: {usersList.filter((u) => u.status === 'Active').length} / {usersList.length} • Configurable Roles: {roleDefinitions.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-1.5 rounded-xl bg-[#97144d] hover:bg-[#831244] text-white font-bold text-xs cursor-pointer"
          >
            Done
          </button>
        </div>

        {/* SUB-MODAL: PER-EMPLOYEE MODULE PERMISSION OVERRIDES */}
        {overrideTargetUser && (
          <div
            data-modal-layer="true"
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/65"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setOverrideModalUserCode(null);
            }}
          >
            <div
              className={`w-full max-w-4xl max-h-[85vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden ${
                isDark ? 'bg-[#0b1324] border-white/20 text-white' : 'bg-white border-slate-300 text-slate-900'
              }`}
            >
              <div className="px-4 py-3 bg-[#97144d] text-white flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold">
                    Module-Wise Permission Overrides: {overrideTargetUser.name} ({overrideTargetUser.code})
                  </h4>
                  <p className="text-[10.5px] opacity-85">
                    Fine-tune View / Add / Edit / Delete / Print / Download / Approve / Configure per module for this employee.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOverrideModalUserCode(null)}
                  className="p-1 hover:bg-white/15 rounded cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="overflow-auto flex-1 p-3">
                <table className="w-full text-xs border-collapse">
                  <thead className={isDark ? 'bg-slate-800' : 'bg-slate-100'}>
                    <tr>
                      <th className="px-3 py-2 text-left">Module</th>
                      {RBAC_ACTIONS.map((a) => (
                        <th key={a.key} className="px-2 py-2 text-center">
                          {a.short}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {RBAC_MODULES.map((mod) => {
                      const ov = overrideTargetUser.module_permissions?.[mod.key] || {};
                      return (
                        <tr key={mod.key} className="border-t border-white/10">
                          <td className="px-3 py-1.5 font-semibold">{mod.label}</td>
                          {RBAC_ACTIONS.map((act) => (
                            <td key={act.key} className="px-2 py-1.5 text-center">
                              <input
                                type="checkbox"
                                checked={Boolean((ov as any)[act.key])}
                                onChange={() =>
                                  handleToggleEmployeeOverrideCell(
                                    overrideTargetUser,
                                    mod.key,
                                    act.key
                                  )
                                }
                                className="rounded accent-[#97144d] cursor-pointer"
                              />
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="p-3 border-t flex justify-between items-center text-xs">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateUser?.({ ...overrideTargetUser, module_permissions: undefined });
                    notifyAndLog(`Reset custom overrides for ${overrideTargetUser.name}.`);
                    setOverrideModalUserCode(null);
                  }}
                  className="px-3 py-1.5 rounded-lg border cursor-pointer"
                >
                  Reset Custom Overrides
                </button>
                <button
                  type="button"
                  onClick={() => setOverrideModalUserCode(null)}
                  className="px-4 py-1.5 rounded-lg bg-[#97144d] text-white font-bold cursor-pointer"
                >
                  Apply &amp; Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : null;
};
