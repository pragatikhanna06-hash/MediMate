import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Edit3,
  History,
  PackagePlus,
  RotateCcw,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { PageHeader } from '../components/common/PageHeader';
import { CardSkeleton, EmptyState } from '../components/common/EmptyState';
import { formatTime12h } from '../utils/dateUtils';

export function MedicineHistory() {
  const { user } = useAuth();
  const isPatient = user?.role === 'patient';
  const [searchParams, setSearchParams] = useSearchParams();

  const [tab, setTab] = useState<'doses' | 'refills' | 'audit'>('doses');
  const [medicineFilter, setMedicineFilter] = useState(() => searchParams.get('medicineId') || '');
  const [memberFilter, setMemberFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const [data, setData] = useState<{
    doseLogs: any[];
    refillHistory: any[];
    auditLogs: any[];
    medicines: any[];
    familyMembers: any[];
    pagination: { total: number; page: number; limit: number; totalPages: number };
  }>({
    doseLogs: [],
    refillHistory: [],
    auditLogs: [],
    medicines: [],
    familyMembers: [],
    pagination: { total: 0, page: 1, limit: 20, totalPages: 1 },
  });
  const [loading, setLoading] = useState(true);

  const [correctTarget, setCorrectTarget] = useState<any | null>(null);
  const [nextStatus, setNextStatus] = useState<'taken' | 'skipped' | 'missed'>('taken');
  const [correctionNote, setCorrectionNote] = useState('');
  const [savingCorrection, setSavingCorrection] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      qs.set('page', String(page));
      qs.set('limit', '20');
      if (medicineFilter) qs.set('medicineId', medicineFilter);
      if (memberFilter) qs.set('familyMemberId', memberFilter);
      if (statusFilter) qs.set('status', statusFilter);
      if (startDate) qs.set('startDate', startDate);
      if (endDate) qs.set('endDate', endDate);

      const res = await apiRequest<{ data: any }>(`/api/medicines/history?${qs.toString()}`);
      setData(res.data);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load medicine history.');
    } finally {
      setLoading(false);
    }
  }, [page, medicineFilter, memberFilter, statusFilter, startDate, endDate]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleResetFilters = () => {
    setMedicineFilter('');
    setMemberFilter('');
    setStatusFilter('');
    setStartDate('');
    setEndDate('');
    setPage(1);
    setSearchParams({});
  };

  const openCorrectModal = (log: any) => {
    setCorrectTarget(log);
    setNextStatus(log.status);
    setCorrectionNote(log.correctionNote || '');
  };

  const handleSubmitCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctTarget) return;
    setSavingCorrection(true);
    try {
      const res = await apiRequest<{ message: string }>(`/api/schedule/logs/${correctTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus, correctionNote: correctionNote.trim() }),
      });
      toast.success(res.message || 'Dose log corrected');
      setCorrectTarget(null);
      await loadHistory();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to correct dose log.');
    } finally {
      setSavingCorrection(false);
    }
  };

  const pagination = data.pagination || { total: data.doseLogs.length, page: 1, limit: 20, totalPages: 1 };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Audit & Compliance"
        title="Medicine & Dose History"
        description="Filterable historical record of logged doses, stock refills, and prescription audit events."
        actions={
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100/90 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.06]">
            {[
              { id: 'doses', label: `Dose Logs (${pagination.total})` },
              { id: 'refills', label: `Refills (${data.refillHistory.length})` },
              { id: 'audit', label: `Activity (${data.auditLogs.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as any)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === t.id
                    ? 'bg-white dark:bg-[#0D1829] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        }
      />

      {/* Server-Backed Filters */}
      <div className="mm-surface p-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
            Medicine
          </label>
          <select
            value={medicineFilter}
            onChange={(e) => {
              const v = e.target.value;
              setMedicineFilter(v);
              setPage(1);
              if (v) setSearchParams({ medicineId: v });
              else setSearchParams({});
            }}
            aria-label="Filter by medicine"
            className="mm-input w-auto px-3 py-2 text-xs bg-white dark:bg-[#0D1829]"
          >
            <option value="">All Medicines</option>
            {(data.medicines || []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.medicineName} ({m.dosage}){m.isArchived ? ' · Archived' : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
            Family Member
          </label>
          <select
            value={memberFilter}
            onChange={(e) => {
              setMemberFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by family member"
            className="mm-input w-auto px-3 py-2 text-xs bg-white dark:bg-[#0D1829]"
          >
            <option value="">All Members</option>
            {(data.familyMembers || []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}{m.isArchived ? ' · Archived' : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
            Status
          </label>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by dose status"
            className="mm-input w-auto px-3 py-2 text-xs bg-white dark:bg-[#0D1829]"
          >
            <option value="">All Statuses</option>
            <option value="taken">Taken</option>
            <option value="skipped">Skipped</option>
            <option value="missed">Missed</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
            From Date
          </label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            className="mm-input w-auto px-3 py-1.5 text-xs font-mono bg-white dark:bg-[#0D1829]"
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
            To Date
          </label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            className="mm-input w-auto px-3 py-1.5 text-xs font-mono bg-white dark:bg-[#0D1829]"
          />
        </div>

        {(medicineFilter || memberFilter || statusFilter || startDate || endDate) && (
          <button type="button" onClick={handleResetFilters} className="mm-btn-secondary px-3 py-2 text-xs">
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {loading ? (
        <CardSkeleton rows={6} />
      ) : tab === 'doses' ? (
        data.doseLogs.length === 0 ? (
          <EmptyState
            icon={History}
            title="No dose logs match your filters"
            description="Logged doses for the selected date range and filters will appear here."
          />
        ) : (
          <div className="space-y-4">
            <div className="mm-surface overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-white/[0.08] text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Date &amp; Time</th>
                    <th className="py-3 px-4">Medicine</th>
                    <th className="py-3 px-4">Family Member</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Stock Impact</th>
                    {isPatient && <th className="py-3 px-4 text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06] text-sm">
                  {data.doseLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                        {log.scheduledDate} · {formatTime12h(log.scheduledTime)}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-slate-900 dark:text-white">
                          {log.medicineName}{' '}
                          <span className="text-xs font-normal text-slate-400">{log.dosage}</span>
                        </p>
                        {log.correctionNote && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            Correction note: {log.correctionNote}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">{log.familyMemberName}</td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`text-xs font-semibold capitalize ${
                            log.status === 'taken'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : log.status === 'missed'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {log.status}
                        </span>
                        {log.correctedAt && (
                          <span className="ml-1.5 text-[11px] text-slate-400">(Corrected)</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {log.quantityDeducted > 0 ? `-${log.quantityDeducted}` : '0'}
                      </td>
                      {isPatient && (
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openCorrectModal(log)}
                            className="mm-btn-secondary px-2.5 py-1 text-xs"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Correct</span>
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between gap-4">
                <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  Page {pagination.page} of {pagination.totalPages} ({pagination.total} entries)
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
          </div>
        )
      ) : tab === 'refills' ? (
        data.refillHistory.length === 0 ? (
          <EmptyState icon={PackagePlus} title="No refill records yet" description="Stock replenishments will appear here." />
        ) : (
          <div className="mm-surface divide-y divide-slate-100 dark:divide-white/[0.06]">
            {data.refillHistory.map((r) => (
              <div key={r.id} className="p-4 sm:px-5 flex items-center justify-between gap-4 text-sm">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                    <PackagePlus className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-white truncate">
                      {r.medicineName}{' '}
                      <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                        ({r.familyMemberName})
                      </span>
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {r.notes || 'Stock replenishment'}
                    </p>
                  </div>
                </div>
                <div className="text-right font-mono text-xs tabular-nums shrink-0">
                  <p className="text-emerald-600 dark:text-emerald-400 font-semibold">+{r.quantityAdded} units</p>
                  <p className="text-slate-400 mt-0.5">
                    {r.previousStock} → {r.newStock} · {new Date(r.refilledAt).toLocaleDateString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )
      ) : data.auditLogs.length === 0 ? (
        <EmptyState icon={Activity} title="No activity recorded yet" description="Prescription changes will appear here." />
      ) : (
        <div className="mm-surface divide-y divide-slate-100 dark:divide-white/[0.06]">
          {data.auditLogs.map((a) => (
            <div key={a.id} className="p-4 sm:px-5 flex items-center justify-between gap-4 text-sm">
              <div className="min-w-0">
                <p className="font-medium text-slate-900 dark:text-white">{a.summary}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {a.action} · {a.actorName}
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
                {new Date(a.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Correct Dose Log Modal */}
      <AnimatePresence>
        {correctTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setCorrectTarget(null)}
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
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/[0.06]">
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Correct Dose Entry
                </h3>
                <button
                  type="button"
                  onClick={() => setCorrectTarget(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Updating <strong>{correctTarget.medicineName}</strong> ({correctTarget.scheduledDate} ·{' '}
                {formatTime12h(correctTarget.scheduledTime)}) automatically adjusts stock levels if transitioning to or from Taken.
              </p>

              <form onSubmit={handleSubmitCorrection} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Corrected Status
                  </label>
                  <select
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as any)}
                    className="mm-input px-3 py-2"
                  >
                    <option value="taken">Taken (deducts dose quantity from stock)</option>
                    <option value="skipped">Skipped (restores deducted stock)</option>
                    <option value="missed">Missed (restores deducted stock)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Correction Note (optional)
                  </label>
                  <input
                    type="text"
                    value={correctionNote}
                    onChange={(e) => setCorrectionNote(e.target.value)}
                    placeholder="e.g. Logged late after evening meal"
                    className="mm-input px-3 py-2"
                  />
                </div>

                <div className="flex justify-end gap-2.5 pt-2">
                  <button type="button" onClick={() => setCorrectTarget(null)} className="mm-btn-secondary">
                    Cancel
                  </button>
                  <button type="submit" disabled={savingCorrection} className="mm-btn-primary">
                    {savingCorrection ? 'Saving...' : 'Save Correction'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
