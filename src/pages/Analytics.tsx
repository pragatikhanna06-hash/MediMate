import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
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
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { PageHeader } from '../components/common/PageHeader';
import { ChartTooltip } from '../components/common/ChartTooltip';
import { CardSkeleton } from '../components/common/EmptyState';
import { formatDateISO } from '../utils/dateUtils';
import { exportAdherencePdfReport } from '../utils/pdfReport';

const BAR_COLORS = ['#14B8A6', '#0EA5E9', '#10B981', '#06B6D4', '#6366F1'];

export function Analytics() {
  const { user } = useAuth();

  const [preset, setPreset] = useState<'7d' | '30d' | 'custom'>('7d');
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return formatDateISO(d);
  });
  const [endDate, setEndDate] = useState(() => formatDateISO(new Date()));
  const [familyMemberId, setFamilyMemberId] = useState('');
  const [members, setMembers] = useState<any[]>([]);
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ data: { members: any[] } }>('/api/family')
      .then((res) => setMembers(res.data.members || []))
      .catch(() => {});
  }, []);

  const applyPreset = (next: '7d' | '30d' | 'custom') => {
    setPreset(next);
    const today = new Date();
    if (next === '7d') {
      const s = new Date(today);
      s.setDate(s.getDate() - 6);
      setStartDate(formatDateISO(s));
      setEndDate(formatDateISO(today));
    } else if (next === '30d') {
      const s = new Date(today);
      s.setDate(s.getDate() - 29);
      setStartDate(formatDateISO(s));
      setEndDate(formatDateISO(today));
    }
  };

  useEffect(() => {
    if (startDate && endDate && startDate > endDate) {
      toast.error('Start date cannot be later than end date.');
      return;
    }
    setLoading(true);
    const qs = new URLSearchParams({ startDate, endDate });
    if (familyMemberId) qs.set('familyMemberId', familyMemberId);

    apiRequest<{ data: any }>(`/api/analytics/weekly?${qs.toString()}`)
      .then((res) => setReport(res.data))
      .catch((err) => toast.error(err?.message || 'Unable to load analytics report.'))
      .finally(() => setLoading(false));
  }, [startDate, endDate, familyMemberId]);

  const handleDownloadPdf = () => {
    if (!report) return;
    exportAdherencePdfReport({
      userName: user?.name || 'Family Household',
      startDate,
      endDate,
      overallAdherence: report.overallAdherence,
      takenCount: report.takenCount,
      missedCount: report.missedCount,
      skippedCount: report.skippedCount,
      totalEligibleCount: report.totalEligibleCount,
      weeklySummaryText: report.weeklySummaryText,
      memberAdherence: report.memberAdherence || [],
      medicineAdherence: report.medicineAdherence || [],
    });
    toast.success('Adherence PDF report downloaded');
  };

  const pct = report?.overallAdherence ?? 100;
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (pct / 100) * circumference;

  const taken = report?.takenCount ?? 0;
  const missed = report?.missedCount ?? 0;
  const skipped = report?.skippedCount ?? 0;
  const totalDist = taken + missed + skipped;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Clinical Adherence Insights"
        title="Adherence Analytics"
        description="Track taken, missed, and skipped doses without penalizing future scheduled reminders."
        actions={
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={!report || loading}
            className="mm-btn-primary"
          >
            <Download className="w-4 h-4" />
            <span>Export PDF Report</span>
          </button>
        }
      />

      {/* Filters Bar */}
      <div className="mm-surface p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100/90 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.06]">
            {[
              { id: '7d', label: 'Last 7 Days' },
              { id: '30d', label: 'Last 30 Days' },
              { id: 'custom', label: 'Custom Range' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => applyPreset(tab.id as any)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  preset === tab.id
                    ? 'bg-white dark:bg-[#0D1829] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {preset === 'custom' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mm-input w-auto px-2.5 py-1.5 text-xs font-mono"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mm-input w-auto px-2.5 py-1.5 text-xs font-mono"
              />
            </div>
          )}
        </div>

        <select
          value={familyMemberId}
          onChange={(e) => setFamilyMemberId(e.target.value)}
          aria-label="Filter analytics by family member"
          className="mm-input w-auto px-3 py-2 text-sm"
        >
          <option value="">All Family Members</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <CardSkeleton rows={3} />
          <CardSkeleton rows={3} />
          <CardSkeleton rows={3} />
        </div>
      ) : (
        <>
          {/* Summary Banner + Animated Ring */}
          <section className="mm-surface p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-center gap-6">
              <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
                <svg className="w-28 h-28 -rotate-90" viewBox="0 0 112 112">
                  <circle
                    cx="56"
                    cy="56"
                    r={radius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="10"
                    className="text-slate-100 dark:text-white/[0.06]"
                  />
                  <motion.circle
                    cx="56"
                    cy="56"
                    r={radius}
                    fill="none"
                    stroke="#14B8A6"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    initial={{ strokeDashoffset: circumference }}
                    animate={{ strokeDashoffset }}
                    transition={{ duration: 0.7, ease: 'easeOut' }}
                  />
                </svg>
                <span className="absolute font-display text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                  {pct}%
                </span>
              </div>

              <div>
                <p className="text-xs font-medium text-teal-600 dark:text-teal-400">Adherence Report Summary</p>
                <h2 className="mt-1 font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white text-balance">
                  {report?.weeklySummaryText}
                </h2>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  Period: {startDate} to {endDate}
                </p>
              </div>
            </div>

            <div className="shrink-0 pt-4 lg:pt-0 border-t lg:border-t-0 border-slate-100 dark:border-white/[0.06] w-full lg:w-72 space-y-3">
              <div className="grid grid-cols-3 gap-4 text-center divide-x divide-slate-100 dark:divide-white/[0.06]">
                <div>
                  <p className="font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {taken}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Taken</p>
                </div>
                <div>
                  <p className="font-mono text-2xl font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                    {missed}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Missed</p>
                </div>
                <div>
                  <p className="font-mono text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                    {skipped}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Skipped</p>
                </div>
              </div>

              {totalDist > 0 && (
                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden flex">
                  <div className="bg-emerald-500 h-full" style={{ width: `${(taken / totalDist) * 100}%` }} />
                  <div className="bg-rose-500 h-full" style={{ width: `${(missed / totalDist) * 100}%` }} />
                  <div className="bg-amber-500 h-full" style={{ width: `${(skipped / totalDist) * 100}%` }} />
                </div>
              )}
            </div>
          </section>

          {/* Charts */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="mm-surface p-5">
              <div className="mb-4">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Daily Adherence Rate
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Daily completion trend across selected window
                </p>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={report?.dailyTrend || []}>
                    <defs>
                      <linearGradient id="analyticsTrendGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#14B8A6" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#14B8A6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} width={38} />
                    <Tooltip content={<ChartTooltip valueSuffix="%" />} />
                    <Area
                      type="monotone"
                      dataKey="adherence"
                      name="Adherence"
                      stroke="#14B8A6"
                      strokeWidth={2.5}
                      fill="url(#analyticsTrendGrad)"
                      activeDot={{ r: 5, fill: '#14B8A6', stroke: '#fff', strokeWidth: 2 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="mm-surface p-5">
              <div className="mb-4">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Member-Wise Adherence
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Completion rate comparison per family profile
                </p>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report?.memberAdherence || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} tickLine={false} width={38} />
                    <Tooltip content={<ChartTooltip valueSuffix="%" />} cursor={{ fill: 'rgba(148,163,184,0.08)' }} />
                    <Bar dataKey="adherence" name="Adherence" radius={[6, 6, 0, 0]} barSize={36}>
                      {(report?.memberAdherence || []).map((_: any, idx: number) => (
                        <Cell key={idx} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Medicine-Wise Adherence Table */}
          <section className="mm-surface overflow-x-auto">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-white/[0.06]">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Medicine-Wise Adherence Breakdown
              </h3>
            </div>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/[0.08] text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Medicine</th>
                  <th className="py-3 px-4">Family Member</th>
                  <th className="py-3 px-4 text-right">Taken</th>
                  <th className="py-3 px-4 text-right">Missed</th>
                  <th className="py-3 px-4 text-right">Skipped</th>
                  <th className="py-3 px-4 text-right">Adherence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06] text-sm">
                {(report?.medicineAdherence || []).map((med: any) => (
                  <tr key={med.medicineId} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02] transition-colors">
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">
                      {med.medicineName}{' '}
                      <span className="text-xs font-normal text-slate-400">({med.dosage})</span>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{med.familyMemberName}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      {med.taken}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400">
                      {med.missed}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400">
                      {med.skipped}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                      {med.adherence}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}
