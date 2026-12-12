import { useState, useCallback } from 'react';
import { AuthUser, UserRole, BranchId, NavSection } from '../types/erp';
import { ROLE_NAV_PERMISSIONS } from '../components/layout/Navbar';

const AUTH_STORAGE_KEY = 'swarna_erp_auth_session';

/**
 * Custom React hook for Authentication, RBAC and Session Management
 */
export function useAuth() {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => {
    try {
      const saved = localStorage.getItem(AUTH_STORAGE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [selectedBranch, setSelectedBranch] = useState<BranchId>('all');

  const login = useCallback((user: AuthUser) => {
    setCurrentUser(user);
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
    } catch (e) {
      console.warn('Could not persist auth session:', e);
    }
  }, []);

  const logout = useCallback(() => {
    setCurrentUser(null);
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch (e) {
      console.warn('Could not clear auth session:', e);
    }
  }, []);

  const hasPermission = useCallback(
    (navSection: NavSection): boolean => {
      if (!currentUser) return false;
      const allowedSections = ROLE_NAV_PERMISSIONS[currentUser.role];
      if (!allowedSections) return true;
      return allowedSections.includes(navSection);
    },
    [currentUser]
  );

  return {
    currentUser,
    selectedBranch,
    setSelectedBranch,
    login,
    logout,
    hasPermission,
    isAuthenticated: !!currentUser,
    isOwner: currentUser?.role === 'Owner',
    isManager: currentUser?.role === 'Manager',
    isCashier: currentUser?.role === 'Cashier',
    isAccountant: currentUser?.role === 'Accountant',
    isKaragir: currentUser?.role === 'Karagir',
  };
}
