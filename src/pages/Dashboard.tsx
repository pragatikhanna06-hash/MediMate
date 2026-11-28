import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  HeartHandshake,
  Pill,
  Users,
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
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { StatCard } from '../components/common/StatCard';
import { Avatar } from '../components/common/Avatar';
import { ChartTooltip } from '../components/common/ChartTooltip';
import { CardSkeleton, EmptyState } from '../components/common/EmptyState';
import { formatReadableDate, formatTime12h, getGreeting } from '../utils/dateUtils';

export function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isCaregiver = user?.role === 'caregiver';

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [markingId, setMarkingId] = useState<string | null>(null);

  const loadOverview = async () => {
    try {
      const res = await apiRequest<{ data: any }>('/api/analytics/overview');
      setData(res.data);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load dashboard overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handleQuickMarkTaken = async (dose: any) => {
    if (user?.role !== 'patient') return;
    setMarkingId(dose.slotId);
    try {
      await apiRequest(`/api/schedule/${dose.medicineId}/taken`, {
        method: 'POST',
        body: JSON.stringify({
          scheduledDate: dose.scheduledDate,
          scheduledTime: dose.scheduledTime,
        }),
      });
      toast.success(`${dose.medicineName} marked as taken`);
      await loadOverview();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to mark dose as taken.');
    } finally {
      setMarkingId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-36 mm-surface animate-pulse" />
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <CardSkeleton key={i} rows={2} />
          ))}
        </div>
      </div>
    );
  }

  const stats = data?.stats || {
    totalFamilyMembers: 0,
    activeMedicines: 0,
    todayScheduledDoses: 0,
    dosesTakenToday: 0,
    pendingDosesToday: 0,
    missedDosesToday: 0,
    lowStockMedicines: 0,
    weeklyAdherenceRate: 100,
    linkedPatientsCount: 0,
  };

  const charts = data?.charts || {};
  const upcomingDoses = data?.upcomingDoses || [];
  const missedDoses = data?.missedDoses || [];
  const lowStockAlerts = data?.lowStockAlerts || [];
  const linkedPatients = data?.linkedPatients || [];
  const nextDose = upcomingDoses[0] || null;

  const todayCompletionPct =
    stats.todayScheduledDoses > 0
      ? Math.round((stats.dosesTakenToday / stats.todayScheduledDoses) * 100)
      : 100;
  const ringR = 26;
  const ringCirc = 2 * Math.PI * ringR;
  const ringOffset = ringCirc - (todayCompletionPct / 100) * ringCirc;

  return (
    <div className="space-y-6">
      {/* Hero Split: Welcome + Focal Next Dose / Daily Progress Spotlight */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-stretch">
        <div className="xl:col-span-2 mm-surface p-6 flex flex-col justify-between gap-5">
          <div>
            <p className="text-xs font-medium text-teal-600 dark:text-teal-400">
              {formatReadableDate()}
              {isCaregiver ? ' · Caregiver Read-Only Monitoring' : ''}
            </p>
            <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              {getGreeting()}, {user?.name}!
            </h1>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-xl">
              {isCaregiver
                ? 'Monitor linked patient households, track daily dose progress, and review adherence & refill alerts.'
                : "Here's your family's health overview for today."}{' '}
              {data?.weeklySummaryText ? (
                <span className="text-slate-700 dark:text-slate-300">{data.weeklySummaryText}</span>
              ) : null}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button type="button" onClick={() => navigate('/schedule')} className="mm-btn-primary">
              <Clock className="w-4 h-4" />
              <span>{isCaregiver ? "View Patient Schedules" : "Open Today's Schedule"}</span>
            </button>
            {isCaregiver ? (
              <button type="button" onClick={() => navigate('/caregivers')} className="mm-btn-secondary">
                <HeartHandshake className="w-4 h-4" />
                <span>Caregiver Hub</span>
              </button>
            ) : (
              <button type="button" onClick={() => navigate('/medicines')} className="mm-btn-secondary">
                <Pill className="w-4 h-4" />
                <span>Manage Medicines</span>
              </button>
            )}
          </div>
        </div>

        {/* Today's Progress & Next Dose Spotlight */}
        <div className="mm-surface p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Today&apos;s Progress</p>
              <p className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {stats.dosesTakenToday} of {stats.todayScheduledDoses} doses
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {stats.pendingDosesToday} pending · {stats.missedDosesToday ?? 0} missed
              </p>
            </div>

            <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
              <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
                <circle
                  cx="32"
                  cy="32"
                  r={ringR}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="6"
                  className="text-slate-100 dark:text-slate-800"
                />
                <circle
                  cx="32"
                  cy="32"
                  r={ringR}
                  fill="none"
                  stroke="#14B8A6"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={ringCirc}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <span className="absolute font-mono text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                {todayCompletionPct}%
              </span>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-white/[0.06]">
            {nextDose ? (
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                    {nextDose.status === 'due' ? 'Due Now' : 'Up Next'} · {formatTime12h(nextDose.scheduledTime)}
                  </p>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate mt-0.5">
                    {nextDose.medicineName} ({nextDose.dosage})
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{nextDose.familyMemberName}</p>
                </div>
                {user?.role === 'patient' && (
                  <button
                    type="button"
                    disabled={markingId === nextDose.slotId}
                    onClick={() => handleQuickMarkTaken(nextDose)}
                    className="mm-btn-primary px-3 py-1.5 text-xs"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{markingId === nextDose.slotId ? 'Saving' : 'Take'}</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>All scheduled doses for today are complete.</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {isCaregiver && linkedPatients.length === 0 && (
        <EmptyState
          icon={Users}
          title="No linked patients yet"
          description="Once a patient sends you a caregiver invitation and you accept it, their family members, medication schedules, and adherence reports will appear here."
          actionLabel="Open Caregiver Hub"
          onAction={() => navigate('/caregivers')}
        />
      )}

      {/* Compact KPI Strip */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {isCaregiver ? (
          <StatCard
            compact
            label="Linked Patients"
            value={stats.linkedPatientsCount ?? linkedPatients.length}
            description="Active care links"
            icon={HeartHandshake}
            tone="sky"
            onClick={() => navigate('/caregivers')}
          />
        ) : (
          <StatCard
            compact
            label="Family Members"
            value={stats.totalFamilyMembers}
            description="Active care profiles"
            icon={Users}
            tone="sky"
            onClick={() => navigate('/family')}
          />
        )}
        <StatCard
          compact
          label="Active Medicines"
          value={stats.activeMedicines}
          description="Current prescriptions"
          icon={Pill}
          tone="teal"
          onClick={() => navigate('/medicines')}
        />
        <StatCard
          compact
          label="Completed Doses"
          value={`${stats.dosesTakenToday}/${stats.todayScheduledDoses}`}
          description="Taken today"
          icon={CheckCircle2}
          tone="emerald"
          onClick={() => navigate('/schedule')}
        />
        <StatCard
          compact
          label="Pending Doses"
          value={stats.pendingDosesToday}
          description="Due or upcoming today"
          icon={CalendarClock}
          tone="slate"
          onClick={() => navigate('/schedule')}
        />
        <StatCard
          compact
          label="Low Stock Alerts"
          value={stats.lowStockMedicines}
          description="Refills recommended"
          icon={AlertTriangle}
          tone={stats.lowStockMedicines > 0 ? 'amber' : 'emerald'}
          onClick={() => navigate('/refills')}
        />
        <StatCard
          compact
          label="Weekly Adherence"
          value={`${stats.weeklyAdherenceRate}%`}
          description="7-day family score"
          icon={Activity}
          tone="teal"
          onClick={() => navigate('/analytics')}
        />
      </section>

      {/* Caregiver Linked Patients Overview */}
      {isCaregiver && linkedPatients.length > 0 && (
        <section className="mm-surface p-5">
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-100 dark:border-white/[0.06]">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Linked Patients
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Household summaries across patients who granted you read-only care access
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/family')}
              className="text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>View profiles</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-4">
            {linkedPatients.map((lp: any) => (
              <div
                key={lp.connectionId}
                onClick={() => navigate('/schedule')}
                className="p-4 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/50 dark:bg-[#091426] hover:border-teal-500/45 transition-colors cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {lp.patientName}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {lp.relationshipLabel} · {lp.patientEmail}
                    </p>
                  </div>
                  <span className="text-[11px] font-medium text-teal-600 dark:text-teal-400 shrink-0">
                    Read-only
                  </span>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-white/[0.06] grid grid-cols-3 gap-2 text-center">
                  <div>
                    <p className="font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                      {lp.familyMembersCount}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Members</p>
                  </div>
                  <div>
                    <p className="font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                      {lp.activeMedicinesCount}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Medicines</p>
                  </div>
                  <div>
                    <p className="font-mono text-sm font-semibold text-teal-600 dark:text-teal-400 tabular-nums">
                      {lp.todayTaken}/{lp.todayTotal}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {lp.missedToday > 0 ? `${lp.missedToday} missed` : 'Today'}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Charts Grid (2x2) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="mm-surface p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Weekly Medication Adherence
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">7-day completion percentage trend</p>
            </div>
            <span className="font-mono text-sm font-semibold text-teal-600 dark:text-teal-400 tabular-nums">
              {stats.weeklyAdherenceRate}% avg
            </span>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.weeklyAdherence || []}>
                <defs>
                  <linearGradient id="adherenceArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#14B8A6" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#14B8A6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} tickLine={false} unit="%" />
                <Tooltip content={<ChartTooltip valueSuffix="%" />} />
                <Area
                  type="monotone"
                  dataKey="adherence"
                  name="Adherence"
                  stroke="#14B8A6"
                  strokeWidth={2.5}
                  fill="url(#adherenceArea)"
                  activeDot={{ r: 5, strokeWidth: 0, fill: '#14B8A6' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="mm-surface p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Daily Doses Taken vs Missed
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Completed, missed, and skipped breakdown</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-xs bg-emerald-500" /> Taken
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-xs bg-rose-500" /> Missed
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-xs bg-amber-500" /> Skipped
              </span>
            </div>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.dailyTakenVsMissed || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="taken" name="Taken" fill="#10B981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="missed" name="Missed" fill="#EF4444" radius={[4, 4, 0, 0]} />
                <Bar dataKey="skipped" name="Skipped" fill="#F59E0B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="mm-surface p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Medicine Stock Overview
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Remaining units across active prescriptions</p>
            </div>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.stockOverview || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip valueSuffix=" units" />} />
                <Bar dataKey="remaining" name="Remaining" radius={[4, 4, 0, 0]}>
                  {(charts.stockOverview || []).map((entry: any, index: number) => (
                    <Cell
                      key={`stock-${index}`}
                      fill={
                        entry.alertLevel === 'red'
                          ? '#EF4444'
                          : entry.alertLevel === 'yellow'
                          ? '#F59E0B'
                          : '#14B8A6'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="mm-surface p-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Family Member Adherence Comparison
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">7-day adherence rate per member</p>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.memberAdherence || []} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={112}
                  tick={{ fontSize: 12, fill: '#94A3B8' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartTooltip valueSuffix="%" />} />
                <Bar dataKey="adherence" name="Adherence" fill="#0EA5E9" radius={[0, 4, 4, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Bottom Actionable Feeds */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="mm-surface p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {isCaregiver ? "Today's Patient Doses (Upcoming & Missed)" : 'Upcoming & Due Doses'}
            </h2>
            <button
              type="button"
              onClick={() => navigate('/schedule')}
              className="text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Full schedule</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {upcomingDoses.length === 0 && missedDoses.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              All scheduled doses for today are complete.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {missedDoses.map((dose: any) => (
                <div key={`missed-${dose.slotId}`} className="py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={dose.familyMemberAvatar} name={dose.familyMemberName} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {dose.medicineName}{' '}
                        <span className="font-normal font-mono text-xs text-slate-500 dark:text-slate-400">
                          {dose.dosage}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span>{dose.familyMemberName}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono">{formatTime12h(dose.scheduledTime)}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="text-rose-600 dark:text-rose-400 font-medium">Missed</span>
                      </p>
                    </div>
                  </div>
                </div>
              ))}

              {upcomingDoses.map((dose: any) => (
                <div key={dose.slotId} className="py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={dose.familyMemberAvatar} name={dose.familyMemberName} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {dose.medicineName}{' '}
                        <span className="font-normal font-mono text-xs text-slate-500 dark:text-slate-400">
                          {dose.dosage}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span>{dose.familyMemberName}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono">{formatTime12h(dose.scheduledTime)}</span>
                        <span aria-hidden="true"> · </span>
                        <span className={dose.status === 'due' ? 'text-amber-600 dark:text-amber-400 font-medium' : ''}>
                          {dose.status === 'due' ? 'Due now' : 'Upcoming'}
                        </span>
                      </p>
                    </div>
                  </div>
                  {user?.role === 'patient' && (
                    <button
                      type="button"
                      disabled={markingId === dose.slotId}
                      onClick={() => handleQuickMarkTaken(dose)}
                      className="mm-btn-primary px-3 py-1.5 text-xs"
                    >
                      {markingId === dose.slotId ? 'Saving...' : 'Mark Taken'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mm-surface p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Smart Refill Alerts
            </h2>
            <button
              type="button"
              onClick={() => navigate('/refills')}
              className="text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Refill center</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {lowStockAlerts.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              All medicines have sufficient stock levels.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {lowStockAlerts.map((item: any) => (
                <div key={item.medicineId} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {item.medicineName}{' '}
                      <span className="font-normal text-xs text-slate-500">· {item.familyMemberName}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                      {item.recommendationText}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`text-xs font-mono font-semibold tabular-nums ${
                        item.alertLevel === 'red'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {item.remainingStock} left
                    </span>
                    <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                      ~{item.estimatedDaysRemaining ?? 0}d supply
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
