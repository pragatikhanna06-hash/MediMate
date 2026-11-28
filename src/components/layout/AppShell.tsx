import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  Bell,
  CalendarDays,
  ChevronDown,
  Clock,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Pill,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { apiRequest } from '../../services/api';
import { BrandMark } from '../common/BrandMark';
import { Avatar } from '../common/Avatar';
import { formatRelativeTime, formatTime12h } from '../../utils/dateUtils';
import { showBrowserDoseReminder } from '../../utils/browserNotifications';

interface NavItem {
  label: string;
  to: string;
  icon: React.ElementType;
  group: string;
  roles: Array<'patient' | 'caregiver' | 'admin'>;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Overview', to: '/dashboard', icon: LayoutDashboard, group: 'Care & Schedule', roles: ['patient', 'caregiver'] },
  { label: 'Admin Console', to: '/admin', icon: ShieldCheck, group: 'Administration', roles: ['admin'] },
  { label: "Today's Schedule", to: '/schedule', icon: Clock, group: 'Care & Schedule', roles: ['patient', 'caregiver'] },
  { label: 'Medicines', to: '/medicines', icon: Pill, group: 'Care & Schedule', roles: ['patient', 'caregiver'] },
  { label: 'Family Members', to: '/family', icon: Users, group: 'Care & Schedule', roles: ['patient', 'caregiver'] },
  { label: 'Health Calendar', to: '/calendar', icon: CalendarDays, group: 'Insights & Access', roles: ['patient', 'caregiver'] },
  { label: 'Refill Alerts', to: '/refills', icon: AlertTriangle, group: 'Insights & Access', roles: ['patient', 'caregiver'] },
  { label: 'Adherence Analytics', to: '/analytics', icon: Activity, group: 'Insights & Access', roles: ['patient', 'caregiver'] },
  { label: 'Caregivers', to: '/caregivers', icon: UserCheck, group: 'Insights & Access', roles: ['patient', 'caregiver'] },
  { label: 'Medicine History', to: '/history', icon: History, group: 'Insights & Access', roles: ['patient', 'caregiver'] },
  { label: 'Notifications', to: '/notifications', icon: Bell, group: 'Account', roles: ['patient', 'caregiver', 'admin'] },
  { label: 'Settings', to: '/settings', icon: Settings, group: 'Account', roles: ['patient', 'caregiver', 'admin'] },
];

export function AppShell() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifMenuOpen, setNotifMenuOpen] = useState(false);

  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{ medicines: any[]; members: any[] }>({
    medicines: [],
    members: [],
  });
  const [searchOpen, setSearchOpen] = useState(false);

  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const remindedSlotsRef = useRef<Set<string>>(new Set());

  const visibleNav = useMemo(
    () => NAV_ITEMS.filter((item) => user && item.roles.includes(user.role)),
    [user]
  );

  const groupedNav = useMemo(() => {
    const groups: Array<{ title: string; items: NavItem[] }> = [];
    for (const item of visibleNav) {
      let g = groups.find((x) => x.title === item.group);
      if (!g) {
        g = { title: item.group, items: [] };
        groups.push(g);
      }
      g.items.push(item);
    }
    return groups;
  }, [visibleNav]);

  const fetchNotifications = async () => {
    try {
      const res = await apiRequest<{ data: { notifications: any[]; unreadCount: number } }>('/api/notifications');
      setNotifications(res.data.notifications || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch {
      // silent
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 45000);
    return () => clearInterval(interval);
  }, [location.pathname]);

  useEffect(() => {
    if (!user || user.role !== 'patient' || user.preferences?.doseReminders === false) return;

    const checkDueDoses = async () => {
      try {
        const res = await apiRequest<{ data: { schedule: any[] } }>('/api/schedule/today');
        const dueDoses = (res.data.schedule || []).filter((d) => d.status === 'due');
        for (const dose of dueDoses) {
          if (!remindedSlotsRef.current.has(dose.slotId)) {
            remindedSlotsRef.current.add(dose.slotId);
            const msg = `${dose.medicineName} (${dose.dosage}) for ${dose.familyMemberName} is due at ${formatTime12h(
              dose.scheduledTime
            )}.`;
            toast(msg, { icon: '💊', duration: 5000 });
            if (user.preferences?.browserNotifications) {
              showBrowserDoseReminder('MediMate Dose Reminder', msg);
            }
          }
        }
      } catch {
        // silent
      }
    };

    checkDueDoses();
    const timer = setInterval(checkDueDoses, 60000);
    return () => clearInterval(timer);
  }, [user]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setProfileMenuOpen(false);
        setNotifMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileMenuOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifMenuOpen(false);
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!searchQuery.trim() || !user || user.role === 'admin') {
      setSearchResults({ medicines: [], members: [] });
      return;
    }
    const q = searchQuery.trim().toLowerCase();
    const timer = setTimeout(async () => {
      try {
        const [medRes, famRes] = await Promise.all([
          apiRequest<{ data: { medicines: any[] } }>('/api/medicines'),
          apiRequest<{ data: { members: any[] } }>('/api/family'),
        ]);
        setSearchResults({
          medicines: (medRes.data.medicines || [])
            .filter(
              (m) =>
                m.medicineName.toLowerCase().includes(q) ||
                (m.genericName || '').toLowerCase().includes(q) ||
                (m.familyMemberName || '').toLowerCase().includes(q)
            )
            .slice(0, 5),
          members: (famRes.data.members || [])
            .filter((f) => f.name.toLowerCase().includes(q) || f.relationship.toLowerCase().includes(q))
            .slice(0, 4),
        });
        setSearchOpen(true);
      } catch {
        // silent
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery, user]);

  const handleMarkRead = async (id: string) => {
    try {
      await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // ignore
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.success('Signed out securely');
    navigate('/login');
  };

  const currentPageTitle =
    visibleNav.find((n) => location.pathname.startsWith(n.to))?.label || 'MediMate';

  const renderNavGroups = (onNavigate?: () => void) => (
    <div className="space-y-5">
      {groupedNav.map((group) => (
        <div key={group.title}>
          <p className="px-3 mb-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
            {group.title}
          </p>
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onNavigate}
                  className={`relative flex items-center gap-3 px-3 py-2 rounded-lg text-[13.5px] font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'text-teal-700 dark:text-teal-300'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-white/[0.04] hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="sidebarActivePill"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute inset-0 rounded-lg bg-teal-50 dark:bg-teal-500/12 border border-teal-500/20 dark:border-teal-400/20"
                    />
                  )}
                  <Icon className="w-4 h-4 shrink-0 relative z-10" />
                  <span className="truncate relative z-10">{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#070E1A] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-[#0A1323] border-r border-slate-200/90 dark:border-white/[0.07] z-30">
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200/80 dark:border-white/[0.07]">
          <BrandMark />
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5">{renderNavGroups()}</nav>

        <div className="p-3 border-t border-slate-200/80 dark:border-white/[0.07] space-y-2">
          <div className="px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-white/[0.03] flex items-center gap-2.5">
            <Avatar src={user?.profileImage} name={user?.name || 'User'} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{user?.name}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">{user?.role} account</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 36 }}
              className="relative w-72 max-w-[85vw] bg-white dark:bg-[#0A1323] h-full flex flex-col border-r border-slate-200 dark:border-white/[0.08] z-10"
            >
              <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-white/[0.07]">
                <BrandMark />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto px-3 py-4">
                {renderNavGroups(() => setMobileMenuOpen(false))}
              </nav>
              <div className="p-3 border-t border-slate-200 dark:border-white/[0.07]">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>Sign out</span>
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-white/85 dark:bg-[#0A1323]/85 backdrop-blur-md border-b border-slate-200/80 dark:border-white/[0.07] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="font-display font-semibold text-slate-900 dark:text-white truncate">
                {currentPageTitle}
              </span>
              {user?.role === 'caregiver' && (
                <>
                  <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">/</span>
                  <span className="text-xs text-teal-600 dark:text-teal-400 hidden sm:inline">
                    Read-Only Caregiver View
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Global Search */}
          {user?.role !== 'admin' && (
            <div ref={searchRef} className="relative flex-1 max-w-md hidden md:block">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => {
                  if (searchQuery.trim()) setSearchOpen(true);
                }}
                placeholder="Search medicines or family members..."
                className="w-full pl-9 pr-10 py-1.5 rounded-lg bg-slate-100/90 dark:bg-white/[0.05] border border-transparent focus:border-teal-500 focus:bg-white dark:focus:bg-[#0D1829] text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none transition-all"
              />
              {!searchQuery && (
                <kbd className="hidden xl:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                  /
                </kbd>
              )}

              <AnimatePresence>
                {searchOpen && searchQuery.trim().length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.14 }}
                    className="absolute left-0 right-0 mt-2 rounded-xl bg-white dark:bg-[#0D1829] border border-slate-200 dark:border-white/[0.1] shadow-xl py-2 z-50"
                  >
                    {searchResults.members.length === 0 && searchResults.medicines.length === 0 ? (
                      <p className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400 text-center">
                        No matching medicines or family members found.
                      </p>
                    ) : (
                      <>
                        {searchResults.members.length > 0 && (
                          <div className="px-3 py-1">
                            <p className="text-[11px] font-medium text-slate-400 mb-1">Family Members</p>
                            {searchResults.members.map((m) => (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => {
                                  setSearchOpen(false);
                                  setSearchQuery('');
                                  navigate(`/family/${m.id}`);
                                }}
                                className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.05] flex items-center justify-between text-sm cursor-pointer"
                              >
                                <div className="flex items-center gap-2.5">
                                  <Avatar src={m.profileImage} name={m.name} size="sm" />
                                  <span className="font-medium text-slate-900 dark:text-white">{m.name}</span>
                                </div>
                                <span className="text-xs text-slate-500">{m.relationship}</span>
                              </button>
                            ))}
                          </div>
                        )}
                        {searchResults.medicines.length > 0 && (
                          <div
                            className={`px-3 py-1 ${
                              searchResults.members.length > 0
                                ? 'border-t border-slate-100 dark:border-white/[0.06] mt-1 pt-2'
                                : ''
                            }`}
                          >
                            <p className="text-[11px] font-medium text-slate-400 mb-1">Medicines</p>
                            {searchResults.medicines.map((med) => (
                              <button
                                key={med.id}
                                type="button"
                                onClick={() => {
                                  setSearchOpen(false);
                                  setSearchQuery('');
                                  navigate(`/medicines?search=${encodeURIComponent(med.medicineName)}`);
                                }}
                                className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.05] flex items-center justify-between text-sm cursor-pointer"
                              >
                                <span className="font-medium text-slate-900 dark:text-white">
                                  {med.medicineName}{' '}
                                  <span className="text-slate-400 font-normal font-mono text-xs">{med.dosage}</span>
                                </span>
                                <span className="text-xs text-slate-500">{med.familyMemberName}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notifications */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifMenuOpen((v) => !v)}
                aria-label="Notifications"
                className="relative p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-teal-600 text-white text-[10px] font-mono font-semibold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notifMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-white dark:bg-[#0D1829] border border-slate-200 dark:border-white/[0.1] shadow-xl z-50 overflow-hidden"
                  >
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-white/[0.06] flex items-center justify-between">
                      <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                        Notifications
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setNotifMenuOpen(false);
                          navigate('/notifications');
                        }}
                        className="text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline cursor-pointer"
                      >
                        View all
                      </button>
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-white/[0.06]">
                      {notifications.slice(0, 5).length === 0 ? (
                        <p className="p-6 text-sm text-slate-500 text-center">No notifications yet.</p>
                      ) : (
                        notifications.slice(0, 5).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => handleMarkRead(n.id)}
                            className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors cursor-pointer ${
                              !n.isRead ? 'bg-teal-50/40 dark:bg-teal-500/8' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-semibold text-slate-900 dark:text-white">{n.title}</p>
                              <span className="text-[11px] font-mono text-slate-400 shrink-0">
                                {formatRelativeTime(n.createdAt)}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                              {n.message}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Profile Dropdown */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <Avatar src={user?.profileImage} name={user?.name || 'User'} size="sm" />
                <div className="hidden sm:block text-left leading-tight">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white max-w-[120px] truncate">
                    {user?.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">{user?.role}</p>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
              </button>

              <AnimatePresence>
                {profileMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 mt-2 w-56 rounded-xl bg-white dark:bg-[#0D1829] border border-slate-200 dark:border-white/[0.1] shadow-xl py-1.5 z-50"
                  >
                    <div className="px-3.5 py-2.5 border-b border-slate-100 dark:border-white/[0.06]">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{user?.name}</p>
                      <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        navigate('/settings');
                      }}
                      className="w-full text-left px-3.5 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.04] flex items-center gap-2 cursor-pointer"
                    >
                      <Settings className="w-4 h-4" />
                      <span>Profile &amp; Settings</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full text-left px-3.5 py-2 text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign out</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        <main className="flex-1 min-w-0 overflow-x-hidden p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
}
