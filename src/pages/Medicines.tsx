import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Archive,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Edit2,
  Eye,
  History,
  LayoutGrid,
  List,
  Package,
  PackagePlus,
  Pill,
  Plus,
  Search,
  Syringe,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { PageHeader } from '../components/common/PageHeader';
import { CardSkeleton, EmptyState } from '../components/common/EmptyState';
import { MedicineModal } from '../components/medicines/MedicineModal';
import { RestockModal } from '../components/medicines/RestockModal';
import { formatTime12h } from '../utils/dateUtils';

const PAGE_SIZE = 9;
const MEDICINE_TYPES = ['All', 'Tablet', 'Capsule', 'Syrup', 'Injection', 'Drops', 'Other'];

function getMedicineIcon(type: string) {
  switch (type) {
    case 'Syrup':
    case 'Drops':
      return Droplets;
    case 'Injection':
      return Syringe;
    case 'Other':
      return Package;
    default:
      return Pill;
  }
}

export function Medicines() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isPatient = user?.role === 'patient';

  const [medicines, setMedicines] = useState<any[]>([]);
  const [familyMembers, setFamilyMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [memberFilter, setMemberFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'low'>('all');
  const [sortBy, setSortBy] = useState<'name-asc' | 'stock-asc' | 'newest'>('name-asc');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingMed, setEditingMed] = useState<any | null>(null);
  const [restockTarget, setRestockTarget] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [detailTarget, setDetailTarget] = useState<any | null>(null);
  const [deletingMode, setDeletingMode] = useState<'archive' | 'delete' | null>(null);

  const loadData = async () => {
    try {
      const [medRes, famRes] = await Promise.all([
        apiRequest<{ data: { medicines: any[] } }>('/api/medicines'),
        apiRequest<{ data: { members: any[] } }>('/api/family'),
      ]);
      setMedicines(medRes.data.medicines || []);
      setFamilyMembers(famRes.data.members || []);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load medicines.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const q = searchParams.get('search');
    if (q !== null) {
      setSearch(q);
    }
  }, [searchParams]);

  useEffect(() => {
    setPage(1);
  }, [search, memberFilter, typeFilter, statusFilter, sortBy]);

  const filteredMedicines = useMemo(() => {
    const filtered = medicines.filter((med) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        med.medicineName.toLowerCase().includes(q) ||
        (med.genericName || '').toLowerCase().includes(q) ||
        (med.familyMemberName || '').toLowerCase().includes(q);
      const matchesMember = memberFilter === 'All' || med.familyMemberId === memberFilter;
      const matchesType = typeFilter === 'All' || med.medicineType === typeFilter;
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && med.isActive) ||
        (statusFilter === 'inactive' && !med.isActive) ||
        (statusFilter === 'low' &&
          med.isActive &&
          (med.stockInsight?.alertLevel === 'yellow' || med.stockInsight?.alertLevel === 'red'));
      return matchesSearch && matchesMember && matchesType && matchesStatus;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'stock-asc') return (a.remainingStock ?? 0) - (b.remainingStock ?? 0);
      if (sortBy === 'newest') {
        return new Date(b.startDate || b.createdAt).getTime() - new Date(a.startDate || a.createdAt).getTime();
      }
      return a.medicineName.localeCompare(b.medicineName);
    });
  }, [medicines, search, memberFilter, typeFilter, statusFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredMedicines.length / PAGE_SIZE));
  const pagedMedicines = useMemo(
    () => filteredMedicines.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filteredMedicines, page]
  );

  const handleSave = async (payload: any) => {
    try {
      if (editingMed) {
        await apiRequest(`/api/medicines/${editingMed.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        toast.success('Medicine updated');
      } else {
        await apiRequest('/api/medicines', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success('Medicine added');
      }
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save medicine.');
      throw err;
    }
  };

  const handleRestock = async (medicineId: string, quantityAdded: number, notes: string) => {
    try {
      await apiRequest(`/api/medicines/${medicineId}/restock`, {
        method: 'PATCH',
        body: JSON.stringify({ quantityAdded, notes }),
      });
      toast.success('Medicine stock updated');
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to restock medicine.');
      throw err;
    }
  };

  const handleDeleteOrArchive = async (mode: 'archive' | 'delete') => {
    if (!deleteTarget) return;
    setDeletingMode(mode);
    try {
      const res = await apiRequest<{ message: string }>(`/api/medicines/${deleteTarget.id}?mode=${mode}`, {
        method: 'DELETE',
      });
      toast.success(res.message || `${deleteTarget.medicineName} updated`);
      setDeleteTarget(null);
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to remove medicine.');
    } finally {
      setDeletingMode(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Prescription Inventory"
        title="Medicines & Prescriptions"
        description={
          isPatient
            ? 'Add prescriptions, configure daily dose schedules, and monitor unit inventory across family profiles.'
            : 'Read-only overview of prescribed medications and household stock levels.'
        }
        actions={
          isPatient ? (
            <button
              type="button"
              disabled={familyMembers.length === 0}
              onClick={() => {
                setEditingMed(null);
                setFormOpen(true);
              }}
              className="mm-btn-primary"
            >
              <Plus className="w-4 h-4" />
              <span>Add Medicine</span>
            </button>
          ) : undefined
        }
      />

      {/* Filters, Sort & View Switcher */}
      <div className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row flex-wrap gap-3 flex-1">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search medicine, generic, or member..."
                className="mm-input pl-10 pr-3 py-2 bg-white dark:bg-[#0D1829]"
              />
            </div>

            <select
              value={memberFilter}
              onChange={(e) => setMemberFilter(e.target.value)}
              aria-label="Filter by family member"
              className="mm-input w-auto px-3 py-2 bg-white dark:bg-[#0D1829]"
            >
              <option value="All">All Family Members</option>
              {familyMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              aria-label="Filter by medicine type"
              className="mm-input w-auto px-3 py-2 bg-white dark:bg-[#0D1829]"
            >
              {MEDICINE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t === 'All' ? 'All Medicine Types' : t}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              aria-label="Sort medicines"
              className="mm-input w-auto px-3 py-2 bg-white dark:bg-[#0D1829]"
            >
              <option value="name-asc">Sort: Name (A–Z)</option>
              <option value="stock-asc">Sort: Lowest Stock</option>
              <option value="newest">Sort: Newest Start Date</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100/90 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.06]">
              {[
                { id: 'all', label: 'All' },
                { id: 'active', label: 'Active' },
                { id: 'low', label: 'Low Stock' },
                { id: 'inactive', label: 'Paused' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id as any)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    statusFilter === tab.id
                      ? 'bg-white dark:bg-[#0D1829] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div
              role="group"
              aria-label="View layout"
              className="flex items-center gap-1 p-1 rounded-lg bg-slate-100/90 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.06]"
            >
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Card grid view"
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-white dark:bg-[#0D1829] text-teal-600 dark:text-teal-400 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label="Compact table view"
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white dark:bg-[#0D1829] text-teal-600 dark:text-teal-400 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <CardSkeleton key={i} rows={3} />
          ))}
        </div>
      ) : filteredMedicines.length === 0 ? (
        <EmptyState
          icon={Pill}
          title="No medicines found"
          description={
            familyMembers.length === 0
              ? 'Add a family member first before creating medication prescriptions.'
              : 'No medicines match your current filters. Start by adding your family’s first medicine.'
          }
          actionLabel={
            isPatient
              ? familyMembers.length > 0
                ? 'Add Medicine'
                : 'Add Family Member'
              : undefined
          }
          onAction={
            isPatient
              ? familyMembers.length > 0
                ? () => {
                    setEditingMed(null);
                    setFormOpen(true);
                  }
                : () => navigate('/family')
              : undefined
          }
        />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {pagedMedicines.map((med, idx) => {
            const pct =
              med.totalStock > 0
                ? Math.min(100, Math.round((med.remainingStock / med.totalStock) * 100))
                : 0;
            const alertLevel = med.stockInsight?.alertLevel || 'green';
            const barColor =
              alertLevel === 'red'
                ? 'bg-rose-500'
                : alertLevel === 'yellow'
                ? 'bg-amber-500'
                : 'bg-teal-500';
            const TypeIcon = getMedicineIcon(med.medicineType);

            return (
              <motion.div
                key={med.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: Math.min(idx * 0.03, 0.18) }}
                onClick={() => setDetailTarget(med)}
                className="mm-surface-interactive p-5 cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-600 dark:text-teal-400 shrink-0 mt-0.5">
                        <TypeIcon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white truncate">
                          {med.medicineName}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                          <span>{med.dosage}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{med.medicineType}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-medium text-slate-700 dark:text-slate-300">{med.familyMemberName}</span>
                        </p>
                      </div>
                    </div>

                    <span
                      className={`text-xs font-medium shrink-0 ${
                        med.isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                      }`}
                    >
                      {med.isActive ? 'Active' : 'Paused'}
                    </span>
                  </div>

                  <div className="mt-4 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                    <div className="flex justify-between gap-3">
                      <span>Schedule</span>
                      <span className="font-mono tabular-nums text-slate-900 dark:text-slate-200 text-right">
                        {med.doseTimes?.map(formatTime12h).join(', ')}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span>Next Dose</span>
                      <span className="font-mono tabular-nums text-slate-900 dark:text-slate-200">
                        {med.nextScheduledDose || 'Paused'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 dark:border-white/[0.06]">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-slate-500 dark:text-slate-400">
                      Stock: <strong className="font-mono tabular-nums text-slate-900 dark:text-white">{med.remainingStock}</strong> /{' '}
                      <span className="font-mono tabular-nums">{med.totalStock}</span>
                    </span>
                    <span
                      className={`font-medium ${
                        alertLevel === 'red'
                          ? 'text-rose-600 dark:text-rose-400'
                          : alertLevel === 'yellow'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {med.stockInsight?.statusLabel}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                    <div className={`h-full rounded-full transition-all duration-500 ${barColor}`} style={{ width: `${pct}%` }} />
                  </div>

                  <div
                    className="mt-4 flex items-center justify-between gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setDetailTarget(med)}
                        aria-label={`View details for ${med.medicineName}`}
                        title="View Details"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-teal-600 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`/history?medicineId=${med.id}`)}
                        aria-label={`View history for ${med.medicineName}`}
                        title="View Dose History"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-teal-600 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                      >
                        <History className="w-4 h-4" />
                      </button>
                    </div>

                    {isPatient && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setRestockTarget(med)}
                          className="mm-btn-secondary px-2.5 py-1.5 text-xs"
                        >
                          <PackagePlus className="w-3.5 h-3.5" />
                          <span>Restock</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Edit ${med.medicineName}`}
                          onClick={() => {
                            setEditingMed(med);
                            setFormOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${med.medicineName}`}
                          onClick={() => setDeleteTarget(med)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      ) : (
        <div className="mm-surface overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/[0.08] text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Medicine</th>
                <th className="py-3 px-4">Member</th>
                <th className="py-3 px-4">Dose Times</th>
                <th className="py-3 px-4">Stock</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06] text-sm">
              {pagedMedicines.map((med) => {
                const alertLevel = med.stockInsight?.alertLevel || 'green';
                return (
                  <tr
                    key={med.id}
                    onClick={() => setDetailTarget(med)}
                    className="hover:bg-slate-50/80 dark:hover:bg-white/[0.02] cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-900 dark:text-white">{med.medicineName}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {med.dosage} · {med.medicineType}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">{med.familyMemberName}</td>
                    <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                      {med.doseTimes?.map(formatTime12h).join(', ')}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-mono text-xs tabular-nums text-slate-900 dark:text-white">
                        {med.remainingStock}/{med.totalStock}
                      </p>
                      <p
                        className={`text-[11px] font-medium ${
                          alertLevel === 'red'
                            ? 'text-rose-600 dark:text-rose-400'
                            : alertLevel === 'yellow'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {med.stockInsight?.statusLabel}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`text-xs font-medium ${
                          med.isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                        }`}
                      >
                        {med.isActive ? 'Active' : 'Paused'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailTarget(med)}
                          aria-label={`View details for ${med.medicineName}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/history?medicineId=${med.id}`)}
                          aria-label={`View history for ${med.medicineName}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                        >
                          <History className="w-4 h-4" />
                        </button>
                        {isPatient && (
                          <>
                            <button
                              type="button"
                              onClick={() => setRestockTarget(med)}
                              className="mm-btn-secondary px-2.5 py-1 text-xs"
                            >
                              Restock
                            </button>
                            <button
                              type="button"
                              aria-label={`Edit ${med.medicineName}`}
                              onClick={() => {
                                setEditingMed(med);
                                setFormOpen(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${med.medicineName}`}
                              onClick={() => setDeleteTarget(med)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-4 pt-2">
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filteredMedicines.length)} of{' '}
            {filteredMedicines.length} medicines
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
            <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="mm-btn-secondary px-3 py-1.5 text-xs"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Medicine Detail Modal */}
      <AnimatePresence>
        {detailTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setDetailTarget(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg mm-surface p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-100 dark:border-white/[0.06]">
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {detailTarget.medicineName}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {detailTarget.genericName || detailTarget.medicineType} · {detailTarget.dosage}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailTarget(null)}
                  aria-label="Close prescription details"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <dl className="mt-4 divide-y divide-slate-100 dark:divide-white/[0.06] text-sm">
                <div className="flex justify-between py-2.5">
                  <dt className="text-slate-500 dark:text-slate-400">Assigned To</dt>
                  <dd className="font-medium text-slate-900 dark:text-white">{detailTarget.familyMemberName}</dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-slate-500 dark:text-slate-400">Frequency</dt>
                  <dd className="font-medium text-slate-900 dark:text-white">{detailTarget.frequency}</dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-slate-500 dark:text-slate-400">Dose Times</dt>
                  <dd className="font-mono tabular-nums text-slate-900 dark:text-white">
                    {detailTarget.doseTimes?.map(formatTime12h).join(', ')}
                  </dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-slate-500 dark:text-slate-400">Instructions</dt>
                  <dd className="text-right text-slate-900 dark:text-white">
                    {detailTarget.instructions || 'Take as prescribed'}
                  </dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-slate-500 dark:text-slate-400">Remaining Supply</dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                    {detailTarget.remainingStock} units ({detailTarget.stockInsight?.estimatedDaysRemaining ?? '—'} days est.)
                  </dd>
                </div>
                {detailTarget.notes && (
                  <div className="pt-3">
                    <dt className="text-slate-500 dark:text-slate-400 text-xs mb-1">Notes</dt>
                    <dd className="text-slate-700 dark:text-slate-300 text-sm leading-relaxed">{detailTarget.notes}</dd>
                  </div>
                )}
              </dl>
              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-white/[0.06] flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const id = detailTarget.id;
                    setDetailTarget(null);
                    navigate(`/history?medicineId=${id}`);
                  }}
                  className="mm-btn-secondary text-xs"
                >
                  <History className="w-3.5 h-3.5" />
                  <span>View History</span>
                </button>
                {isPatient && (
                  <button
                    type="button"
                    onClick={() => {
                      const med = detailTarget;
                      setDetailTarget(null);
                      setEditingMed(med);
                      setFormOpen(true);
                    }}
                    className="mm-btn-primary text-xs"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit Prescription</span>
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <MedicineModal
        open={formOpen}
        initialData={editingMed}
        familyMembers={familyMembers}
        onClose={() => setFormOpen(false)}
        onSave={handleSave}
      />

      <RestockModal
        open={Boolean(restockTarget)}
        medicine={restockTarget}
        onClose={() => setRestockTarget(null)}
        onRestock={handleRestock}
      />

      {/* Archive vs Permanent Delete Modal */}
      <AnimatePresence>
        {deleteTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => !deletingMode && setDeleteTarget(null)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md mm-surface p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                      Remove {deleteTarget.medicineName}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      Archive to preserve historical dose logs, or permanently delete this prescription and its records.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={Boolean(deletingMode)}
                  onClick={() => setDeleteTarget(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {(deleteTarget.doseLogsCount ?? 0) > 0 && (
                <div className="mt-4 p-3.5 rounded-lg bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                  <strong>Dose History Found:</strong>{' '}
                  <span className="font-mono tabular-nums">{deleteTarget.doseLogsCount}</span> logged dose entry(s) exist for this medicine.
                </div>
              )}

              <div className="mt-6 flex flex-col sm:flex-row sm:justify-end gap-2.5">
                <button
                  type="button"
                  disabled={Boolean(deletingMode)}
                  onClick={() => setDeleteTarget(null)}
                  className="mm-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={Boolean(deletingMode)}
                  onClick={() => handleDeleteOrArchive('archive')}
                  className="mm-btn-secondary border-teal-500/40 text-teal-700 dark:text-teal-300"
                >
                  <Archive className="w-4 h-4" />
                  <span>{deletingMode === 'archive' ? 'Archiving...' : 'Archive & Preserve Logs'}</span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(deletingMode)}
                  onClick={() => handleDeleteOrArchive('delete')}
                  className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-55"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{deletingMode === 'delete' ? 'Deleting...' : 'Delete Permanently'}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
