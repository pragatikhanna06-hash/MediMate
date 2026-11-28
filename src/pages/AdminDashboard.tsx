import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Eye,
  Pill,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { PageHeader } from '../components/common/PageHeader';
import { StatCard } from '../components/common/StatCard';
import { ChartTooltip } from '../components/common/ChartTooltip';
import { CardSkeleton } from '../components/common/EmptyState';
import { ConfirmDialog } from '../components/common/ConfirmDialog';

const ROLE_COLORS = ['#14B8A6', '#0EA5E9', '#6366F1'];

export function AdminDashboard() {
  const { user: currentUser } = useAuth();
  const [dashboard, setDashboard] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });

  const [roleFilter, setRoleFilter] = useState<'all' | 'patient' | 'caregiver' | 'admin'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [toggleTarget, setToggleTarget] = useState<any | null>(null);
  const [toggling, setToggling] = useState(false);

  const [detailData, setDetailData] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [editTarget, setEditTarget] = useState<any | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState<'patient' | 'caregiver' | 'admin'>('patient');
  const [editActive, setEditActive] = useState(true);
  const [savingEdit, setSavingEdit] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const dashRes = await apiRequest<{ data: any }>('/api/admin/dashboard');
      setDashboard(dashRes.data);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load admin metrics.');
    }
  }, []);

  const loadUsers = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      qs.set('page', String(page));
      qs.set('limit', '15');
      if (roleFilter !== 'all') qs.set('role', roleFilter);
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      if (search.trim()) qs.set('search', search.trim());

      const usersRes = await apiRequest<{ data: { users: any[]; pagination: any } }>(
        `/api/admin/users?${qs.toString()}`
      );
      setUsers(usersRes.data.users || []);
      if (usersRes.data.pagination) setPagination(usersRes.data.pagination);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load user directory.');
    } finally {
      setLoading(false);
    }
  }, [page, roleFilter, statusFilter, search]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleOpenDetails = async (u: any) => {
    setDetailLoading(true);
    setDetailData({ user: u });
    try {
      const res = await apiRequest<{ data: any }>(`/api/admin/users/${u.id}`);
      setDetailData(res.data);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load user details.');
      setDetailData(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleOpenEdit = (u: any) => {
    setEditTarget(u);
    setEditName(u.name || '');
    setEditPhone(u.phone || '');
    setEditRole(u.role);
    setEditActive(Boolean(u.isActive));
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setSavingEdit(true);
    try {
      await apiRequest(`/api/admin/users/${editTarget.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: editName.trim(),
          phone: editPhone.trim(),
          isActive: editTarget.id === currentUser?.id ? editTarget.isActive : editActive,
        }),
      });

      if (editTarget.id !== currentUser?.id && editRole !== editTarget.role) {
        await apiRequest(`/api/admin/users/${editTarget.id}/role`, {
          method: 'PATCH',
          body: JSON.stringify({ role: editRole }),
        });
      }

      toast.success('User account updated');
      setEditTarget(null);
      await Promise.all([loadDashboard(), loadUsers()]);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to update user account.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmToggle = async () => {
    if (!toggleTarget) return;
    setToggling(true);
    try {
      const res = await apiRequest<{ message: string }>(`/api/admin/users/${toggleTarget.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !toggleTarget.isActive }),
      });
      toast.success(res.message);
      setToggleTarget(null);
      await Promise.all([loadDashboard(), loadUsers()]);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update user status.');
    } finally {
      setToggling(false);
    }
  };

  if (loading && !dashboard) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <CardSkeleton key={i} rows={2} />
          ))}
        </div>
        <CardSkeleton rows={6} />
      </div>
    );
  }

  const stats = dashboard?.stats || {};

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="System Governance"
        title="Administrator Console"
        description="Monitor registered accounts, 7-day registration activity, role permissions, and system-wide audit logs."
      />

      {/* KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Registered Users"
          value={stats.totalUsers ?? 0}
          description={`${stats.activeUsers ?? 0} active · ${stats.inactiveUsers ?? 0} inactive`}
          icon={Users}
          tone="teal"
        />
        <StatCard
          label="Patient & Caregiver Accounts"
          value={`${stats.patientCount ?? 0} / ${stats.caregiverCount ?? 0}`}
          description="Patients / Caregivers"
          icon={UserCheck}
          tone="sky"
        />
        <StatCard
          label="Family Profiles & Meds"
          value={`${stats.totalFamilyMembers ?? 0} / ${stats.totalMedicines ?? 0}`}
          description="Tracked members / prescriptions"
          icon={Pill}
          tone="emerald"
        />
        <StatCard
          label="Logged Dose Events"
          value={stats.totalDoseLogs ?? 0}
          description="Cumulative recorded doses"
          icon={Activity}
          tone="slate"
        />
      </section>

      {/* Registration Trend + Role Breakdown */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 mm-surface p-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              7-Day Registration Statistics
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Daily new account sign-ups across the past week
            </p>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dashboard?.registrationStats || []}>
                <defs>
                  <linearGradient id="adminRegGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0EA5E9" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#0EA5E9" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} tickLine={false} width={30} />
                <Tooltip content={<ChartTooltip />} />
                <Area
                  type="monotone"
                  dataKey="registrations"
                  name="New Accounts"
                  stroke="#0EA5E9"
                  strokeWidth={2.5}
                  fill="url(#adminRegGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="mm-surface p-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Accounts by Role
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Distribution across platform roles</p>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dashboard?.roleBreakdown || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" vertical={false} />
                <XAxis dataKey="role" tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} tickLine={false} width={30} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(148,163,184,0.08)' }} />
                <Bar dataKey="count" name="Accounts" radius={[6, 6, 0, 0]} barSize={42}>
                  {(dashboard?.roleBreakdown || []).map((_: any, idx: number) => (
                    <Cell key={idx} fill={ROLE_COLORS[idx % ROLE_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* User Management Table */}
      <section className="mm-surface overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-white/[0.06] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            User Management <span className="font-mono text-slate-400">({pagination.total})</span>
          </h2>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[210px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search name, email, or phone..."
                className="mm-input pl-9 pr-3 py-1.5 text-xs bg-white dark:bg-[#081120]"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as any);
                setPage(1);
              }}
              aria-label="Filter users by status"
              className="mm-input w-auto px-3 py-1.5 text-xs bg-white dark:bg-[#081120]"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100/90 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.06]">
              {['all', 'patient', 'caregiver', 'admin'].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setRoleFilter(r as any);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize cursor-pointer transition-colors ${
                    roleFilter === r
                      ? 'bg-white dark:bg-[#0D1829] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/[0.08] text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Joined</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06] text-sm">
              {users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    No user accounts match the current search and filters.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02] transition-colors">
                    <td className="py-3.5 px-4 font-medium text-slate-900 dark:text-white">{u.name}</td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">{u.email}</td>
                    <td className="py-3.5 px-4 capitalize text-slate-700 dark:text-slate-300">{u.role}</td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`text-xs font-semibold ${
                          u.isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {u.isActive ? 'Active' : 'Deactivated'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-500">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenDetails(u)}
                          aria-label={`View details for ${u.name}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(u)}
                          aria-label={`Edit ${u.name}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        {u.id !== currentUser?.id ? (
                          <button
                            type="button"
                            onClick={() => setToggleTarget(u)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                              u.isActive
                                ? 'border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10'
                                : 'mm-btn-primary py-1.5 text-xs'
                            }`}
                          >
                            {u.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400 px-2">Current Admin</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {pagination.totalPages > 1 && (
          <div className="px-5 py-3 border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-between gap-4">
            <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} accounts)
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="mm-btn-secondary px-3 py-1.5 text-xs"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                className="mm-btn-secondary px-3 py-1.5 text-xs"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Recent System Activity */}
      <section className="mm-surface p-5">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-white/[0.06] mb-1">
          <ShieldCheck className="w-4 h-4 text-teal-500" />
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Recent System Activity
          </h2>
        </div>
        <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-white/[0.06]">
          {(dashboard?.recentActivity || []).slice(0, 20).map((act: any) => (
            <div key={act.id} className="py-2.5 flex items-center justify-between gap-4 text-xs">
              <div className="min-w-0">
                <p className="font-medium text-slate-900 dark:text-white truncate">{act.summary}</p>
                <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                  {act.action} · {act.actorName} ({act.actorRole})
                </p>
              </div>
              <span className="font-mono tabular-nums text-slate-400 shrink-0">
                {new Date(act.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* User Details Modal */}
      <AnimatePresence>
        {detailData && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setDetailData(null)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg mm-surface p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-white/[0.06]">
                <div>
                  <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                    {detailData.user?.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {detailData.user?.email} · <span className="capitalize">{detailData.user?.role}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailData(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {detailLoading ? (
                <div className="py-8 text-center text-sm text-slate-400">Loading user profile...</div>
              ) : (
                <div className="mt-4 space-y-4">
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#081120] border border-slate-200/70 dark:border-white/[0.06]">
                      <p className="font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                        {detailData.summary?.familyMembersCount ?? 0}
                      </p>
                      <p className="text-[11px] text-slate-500">Family Profiles</p>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#081120] border border-slate-200/70 dark:border-white/[0.06]">
                      <p className="font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                        {detailData.summary?.medicinesCount ?? 0}
                      </p>
                      <p className="text-[11px] text-slate-500">Medicines</p>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#081120] border border-slate-200/70 dark:border-white/[0.06]">
                      <p className="font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                        {detailData.summary?.caregiverLinksCount ?? 0}
                      </p>
                      <p className="text-[11px] text-slate-500">Care Links</p>
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Recent Account Activity
                    </p>
                    {detailData.activityLogs?.length ? (
                      <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-white/[0.06] text-xs">
                        {detailData.activityLogs.map((l: any) => (
                          <div key={l.id} className="py-2 flex justify-between gap-3">
                            <span className="text-slate-700 dark:text-slate-300">{l.summary}</span>
                            <span className="font-mono text-slate-400 shrink-0">
                              {new Date(l.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400">No recorded audit events for this user.</p>
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit User & Role Modal */}
      <AnimatePresence>
        {editTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setEditTarget(null)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md mm-surface p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/[0.06]">
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Edit User Account
                </h3>
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveEdit} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="mm-input px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="mm-input px-3 py-2 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Assigned Role
                  </label>
                  <select
                    value={editRole}
                    disabled={editTarget.id === currentUser?.id}
                    onChange={(e) => setEditRole(e.target.value as any)}
                    className="mm-input px-3 py-2 disabled:opacity-60"
                  >
                    <option value="patient">Patient</option>
                    <option value="caregiver">Caregiver</option>
                    <option value="admin">Administrator</option>
                  </select>
                  {editTarget.id === currentUser?.id && (
                    <p className="mt-1 text-[11px] text-slate-400">
                      Self role changes are locked to prevent accidental admin lockout.
                    </p>
                  )}
                </div>

                {editTarget.id !== currentUser?.id && (
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editActive}
                      onChange={(e) => setEditActive(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-700 text-teal-600 focus:ring-teal-500"
                    />
                    <span>Account active (can sign in)</span>
                  </label>
                )}

                <div className="flex justify-end gap-2.5 pt-2">
                  <button type="button" onClick={() => setEditTarget(null)} className="mm-btn-secondary">
                    Cancel
                  </button>
                  <button type="submit" disabled={savingEdit} className="mm-btn-primary">
                    {savingEdit ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={toggleTarget?.isActive ? 'Deactivate Account' : 'Activate Account'}
        message={`Are you sure you want to ${toggleTarget?.isActive ? 'deactivate' : 'activate'} ${
          toggleTarget?.name
        } (${toggleTarget?.email})?`}
        confirmLabel={toggleTarget?.isActive ? 'Deactivate' : 'Activate'}
        destructive={Boolean(toggleTarget?.isActive)}
        loading={toggling}
        onConfirm={handleConfirmToggle}
        onCancel={() => setToggleTarget(null)}
      />
    </div>
  );
}
