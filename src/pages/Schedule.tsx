import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  Moon,
  PauseCircle,
  SkipForward,
  Sun,
  Sunrise,
  Sunset,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { Avatar } from '../components/common/Avatar';
import { PageHeader } from '../components/common/PageHeader';
import { CardSkeleton, EmptyState } from '../components/common/EmptyState';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { formatReadableDate, formatTime12h } from '../utils/dateUtils';

const PERIODS: Array<{ key: 'Morning' | 'Afternoon' | 'Evening' | 'Night'; icon: React.ElementType; hint: string }> = [
  { key: 'Morning', icon: Sunrise, hint: '05:00 AM – 11:59 AM' },
  { key: 'Afternoon', icon: Sun, hint: '12:00 PM – 04:59 PM' },
  { key: 'Evening', icon: Sunset, hint: '05:00 PM – 08:59 PM' },
  { key: 'Night', icon: Moon, hint: '09:00 PM – 04:59 AM' },
];

const STATUS_STYLES: Record<string, { label: string; cls: string }> = {
  taken: { label: 'Taken', cls: 'text-emerald-600 dark:text-emerald-400 font-medium' },
  due: { label: 'Due Now', cls: 'text-amber-600 dark:text-amber-400 font-semibold' },
  upcoming: { label: 'Upcoming', cls: 'text-sky-600 dark:text-sky-400 font-medium' },
  missed: { label: 'Missed', cls: 'text-rose-600 dark:text-rose-400 font-semibold' },
  skipped: { label: 'Skipped', cls: 'text-slate-500 dark:text-slate-400' },
};

function isSlotPastOrNow(scheduledTime: string): boolean {
  const [hh, mm] = (scheduledTime || '00:00').split(':').map(Number);
  const now = new Date();
  return hh * 60 + mm <= now.getHours() * 60 + now.getMinutes();
}

export function Schedule() {
  const { user } = useAuth();
  const isPatient = user?.role === 'patient';

  const [schedule, setSchedule] = useState<any[]>([]);
  const [dateStr, setDateStr] = useState('');
  const [loading, setLoading] = useState(true);
  const [memberFilter, setMemberFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'due' | 'upcoming' | 'taken' | 'missed' | 'skipped'>('all');
  const [busySlotId, setBusySlotId] = useState<string | null>(null);
  const [justTakenSlotId, setJustTakenSlotId] = useState<string | null>(null);
  const [detailDose, setDetailDose] = useState<any | null>(null);
  const [cancelTarget, setCancelTarget] = useState<any | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const loadSchedule = async () => {
    try {
      const res = await apiRequest<{ data: { date: string; schedule: any[] } }>('/api/schedule/today');
      setSchedule(res.data.schedule || []);
      setDateStr(res.data.date || '');
    } catch (err: any) {
      toast.error(err?.message || "Failed to load today's medication schedule.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSchedule();
  }, []);

  const memberNames = useMemo(() => {
    const names = new Set<string>(['All']);
    for (const d of schedule) names.add(d.familyMemberName);
    return Array.from(names);
  }, [schedule]);

  const filteredSchedule = useMemo(() => {
    return schedule.filter((d) => {
      const matchesMember = memberFilter === 'All' || d.familyMemberName === memberFilter;
      const matchesStatus = statusFilter === 'all' || d.status === statusFilter;
      return matchesMember && matchesStatus;
    });
  }, [schedule, memberFilter, statusFilter]);

  const handleMarkTaken = async (dose: any) => {
    setBusySlotId(dose.slotId);
    try {
      const res = await apiRequest<{ message: string; data: { stockInsight?: any } }>(
        `/api/schedule/${dose.medicineId}/taken`,
        {
          method: 'POST',
          body: JSON.stringify({
            scheduledDate: dose.scheduledDate,
            scheduledTime: dose.scheduledTime,
          }),
        }
      );
      setJustTakenSlotId(dose.slotId);
      setTimeout(() => setJustTakenSlotId(null), 1800);
      toast.success(res.message);
      if (res.data?.stockInsight?.alertLevel === 'red') {
        toast.error(res.data.stockInsight.recommendationText, { duration: 5000 });
      }
      await loadSchedule();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to log dose.');
    } finally {
      setBusySlotId(null);
    }
  };

  const handleSkipDose = async (dose: any) => {
    setBusySlotId(dose.slotId);
    try {
      await apiRequest(`/api/schedule/${dose.medicineId}/skip`, {
        method: 'POST',
        body: JSON.stringify({
          scheduledDate: dose.scheduledDate,
          scheduledTime: dose.scheduledTime,
        }),
      });
      toast('Dose marked as skipped (stock unchanged)', { icon: '⏭️' });
      await loadSchedule();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to skip dose.');
    } finally {
      setBusySlotId(null);
    }
  };

  const handleMarkMissed = async (dose: any) => {
    setBusySlotId(dose.slotId);
    try {
      const res = await apiRequest<{ message: string }>(`/api/schedule/${dose.medicineId}/missed`, {
        method: 'POST',
        body: JSON.stringify({
          scheduledDate: dose.scheduledDate,
          scheduledTime: dose.scheduledTime,
        }),
      });
      toast.success(res.message || 'Dose marked as missed');
      await loadSchedule();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to mark dose as missed.');
    } finally {
      setBusySlotId(null);
    }
  };

  const handleCancelSchedule = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const res = await apiRequest<{ message: string }>(`/api/schedule/${cancelTarget.medicineId}`, {
        method: 'DELETE',
      });
      toast.success(res.message || 'Future schedule paused');
      setCancelTarget(null);
      setDetailDose(null);
      await loadSchedule();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to pause schedule.');
    } finally {
      setCancelling(false);
    }
  };

  const takenCount = filteredSchedule.filter((d) => d.status === 'taken').length;
  const totalCount = filteredSchedule.length;
  const pct = totalCount > 0 ? Math.round((takenCount / totalCount) * 100) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker={`${formatReadableDate()} ${dateStr ? `· ${dateStr}` : ''}`}
        title="Today's Medication Schedule"
        description="Log doses as taken, skipped, or missed to keep inventory and family adherence synchronized."
        actions={
          <div className="mm-surface px-4 py-2.5 flex items-center gap-4">
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Daily Completion</p>
              <p className="font-mono text-base font-bold text-teal-600 dark:text-teal-400 tabular-nums">
                {takenCount} / {totalCount} ({pct}%)
              </p>
            </div>
            <div className="w-24 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-teal-500 rounded-full transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        }
      />

      {/* Member & Status Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        {memberNames.length > 1 ? (
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.06] w-fit overflow-x-auto max-w-full">
            {memberNames.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setMemberFilter(name)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  memberFilter === name
                    ? 'bg-white dark:bg-[#0D1829] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        ) : (
          <div />
        )}

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.06] w-fit overflow-x-auto max-w-full">
          {[
            { id: 'all', label: 'All' },
            { id: 'due', label: 'Due' },
            { id: 'upcoming', label: 'Upcoming' },
            { id: 'taken', label: 'Taken' },
            { id: 'missed', label: 'Missed' },
            { id: 'skipped', label: 'Skipped' },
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
      </div>

      {loading ? (
        <div className="space-y-4">
          <CardSkeleton rows={3} />
          <CardSkeleton rows={3} />
        </div>
      ) : filteredSchedule.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No doses match this filter"
          description="Active prescriptions scheduled for today will appear on this timeline."
        />
      ) : (
        <div className="space-y-5">
          {PERIODS.map(({ key, icon: PeriodIcon, hint }) => {
            const doses = filteredSchedule.filter((d) => d.period === key);
            if (doses.length === 0) return null;
            const periodTaken = doses.filter((d) => d.status === 'taken').length;

            return (
              <section key={key} className="mm-surface overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-100 dark:border-white/[0.06] flex items-center justify-between bg-slate-50/50 dark:bg-white/[0.02]">
                  <div className="flex items-center gap-2.5">
                    <PeriodIcon className="w-4 h-4 text-teal-500" />
                    <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">{key}</h2>
                    <span className="text-xs text-slate-400 hidden sm:inline">· {hint}</span>
                  </div>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    {periodTaken}/{doses.length} completed
                  </span>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                  {doses.map((dose) => {
                    const st = STATUS_STYLES[dose.status] || STATUS_STYLES.upcoming;
                    const canLog = isPatient && !dose.doseLogId;
                    const canMarkMissed = canLog && isSlotPastOrNow(dose.scheduledTime);
                    const isJustTaken = justTakenSlotId === dose.slotId;

                    return (
                      <div
                        key={dose.slotId}
                        className={`p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors ${
                          dose.status === 'due'
                            ? 'bg-amber-50/40 dark:bg-amber-500/[0.04]'
                            : 'hover:bg-slate-50/70 dark:hover:bg-white/[0.02]'
                        }`}
                      >
                        <div className="flex items-start sm:items-center gap-4 min-w-0">
                          <div className="w-20 shrink-0 hidden sm:block">
                            <p className="font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                              {formatTime12h(dose.scheduledTime)}
                            </p>
                            <p className={`text-[11px] ${st.cls}`}>{st.label}</p>
                          </div>

                          <Avatar src={dose.familyMemberAvatar} name={dose.familyMemberName} size="md" />

                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                                {dose.medicineName}
                              </h3>
                              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                                {dose.dosage}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              <span className="font-medium text-slate-700 dark:text-slate-300">
                                {dose.familyMemberName}
                              </span>
                              <span className="sm:hidden">
                                {' · '}
                                <span className="font-mono">{formatTime12h(dose.scheduledTime)}</span>
                              </span>
                              <span aria-hidden="true"> · </span>
                              <span>{dose.instructions}</span>
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 shrink-0">
                          <div className="text-left lg:text-right">
                            <span className={`sm:hidden text-xs block ${st.cls}`}>{st.label}</span>
                            <p className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                              {dose.remainingStock} units left
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => setDetailDose(dose)}
                            aria-label={`View details for ${dose.medicineName}`}
                            className="mm-btn-secondary px-2.5 py-1.5 text-xs"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Details</span>
                          </button>

                          <AnimatePresence mode="wait">
                            {isJustTaken || dose.status === 'taken' ? (
                              <motion.div
                                key="taken"
                                initial={{ scale: 0.85, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-medium"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                                <span>Taken</span>
                              </motion.div>
                            ) : canLog ? (
                              <div className="flex flex-wrap items-center gap-2">
                                {canMarkMissed && (
                                  <button
                                    type="button"
                                    disabled={busySlotId === dose.slotId}
                                    onClick={() => handleMarkMissed(dose)}
                                    className="px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                                  >
                                    <AlertCircle className="w-3.5 h-3.5" />
                                    <span>Mark Missed</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={busySlotId === dose.slotId}
                                  onClick={() => handleSkipDose(dose)}
                                  className="mm-btn-secondary px-2.5 py-1.5 text-xs"
                                >
                                  <SkipForward className="w-3.5 h-3.5" />
                                  <span>Skip</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={busySlotId === dose.slotId}
                                  onClick={() => handleMarkTaken(dose)}
                                  className="mm-btn-primary px-3 py-1.5 text-xs"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>{busySlotId === dose.slotId ? 'Logging...' : 'Mark as Taken'}</span>
                                </button>
                              </div>
                            ) : null}
                          </AnimatePresence>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Dose Details Modal */}
      <AnimatePresence>
        {detailDose && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setDetailDose(null)}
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
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-white/[0.06]">
                <div>
                  <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                    {detailDose.medicineName}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {detailDose.familyMemberName} · {formatTime12h(detailDose.scheduledTime)} ({detailDose.period})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailDose(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <dl className="mt-4 divide-y divide-slate-100 dark:divide-white/[0.06] text-sm">
                <div className="flex justify-between py-2.5">
                  <dt className="text-slate-500 dark:text-slate-400">Dosage &amp; Units</dt>
                  <dd className="font-mono font-medium text-slate-900 dark:text-white">
                    {detailDose.dosage} ({detailDose.quantityPerDose} per dose)
                  </dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-slate-500 dark:text-slate-400">Type</dt>
                  <dd className="font-medium text-slate-900 dark:text-white">{detailDose.medicineType}</dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-slate-500 dark:text-slate-400">Instructions</dt>
                  <dd className="text-right text-slate-900 dark:text-white">{detailDose.instructions}</dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-slate-500 dark:text-slate-400">Status</dt>
                  <dd className={`capitalize ${(STATUS_STYLES[detailDose.status] || STATUS_STYLES.upcoming).cls}`}>
                    {(STATUS_STYLES[detailDose.status] || STATUS_STYLES.upcoming).label}
                  </dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-slate-500 dark:text-slate-400">Remaining Stock</dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                    {detailDose.remainingStock} units
                  </dd>
                </div>
              </dl>

              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2.5">
                {isPatient ? (
                  <button
                    type="button"
                    onClick={() => setCancelTarget(detailDose)}
                    className="px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <PauseCircle className="w-3.5 h-3.5" />
                    <span>Pause Future Schedule</span>
                  </button>
                ) : (
                  <span />
                )}
                <button type="button" onClick={() => setDetailDose(null)} className="mm-btn-secondary text-xs">
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Pause Future Schedule"
        message={`Pause all future scheduled doses for ${cancelTarget?.medicineName}? Existing completed dose logs will be preserved in history.`}
        confirmLabel="Pause Schedule"
        destructive
        loading={cancelling}
        onConfirm={handleCancelSchedule}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
