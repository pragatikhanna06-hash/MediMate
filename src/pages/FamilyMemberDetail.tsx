import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, HeartPulse, PhoneCall, Pill } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import toast from 'react-hot-toast';
import { apiRequest } from '../services/api';
import { Avatar } from '../components/common/Avatar';
import { ChartTooltip } from '../components/common/ChartTooltip';
import { CardSkeleton } from '../components/common/EmptyState';
import { formatTime12h } from '../utils/dateUtils';

export function FamilyMemberDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    apiRequest<{ data: any }>(`/api/family/${id}`)
      .then((res) => setDetail(res.data))
      .catch((err) => {
        toast.error(err?.message || 'Unable to load family member profile.');
        navigate('/family');
      })
      .finally(() => setLoading(false));
  }, [id, navigate]);

  if (loading) {
    return (
      <div className="space-y-6">
        <CardSkeleton rows={3} />
        <CardSkeleton rows={4} />
      </div>
    );
  }

  if (!detail?.member) return null;

  const { member, stockInsights, todaySchedule, analytics } = detail;
  const activeCount = stockInsights?.filter((s: any) => s.isActive).length ?? 0;

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={() => navigate('/family')}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-teal-600 dark:hover:text-teal-400 transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Family Members</span>
      </button>

      {/* Member Header */}
      <section className="mm-surface p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <Avatar src={member.profileImage} name={member.name} size="xl" />
          <div>
            <p className="text-xs font-medium text-teal-600 dark:text-teal-400">Member Care Profile</p>
            <h1 className="mt-0.5 font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              {member.name}
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              <span>{member.relationship}</span>
              <span aria-hidden="true"> · </span>
              <span className="tabular-nums">{member.age} years old</span>
              {member.gender ? (
                <>
                  <span aria-hidden="true"> · </span>
                  <span>{member.gender}</span>
                </>
              ) : null}
              {member.phone ? (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums">{member.phone}</span>
                </>
              ) : null}
            </p>
            {member.notes && (
              <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                {member.notes}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-6 shrink-0 pt-4 md:pt-0 border-t md:border-t-0 border-slate-100 dark:border-white/[0.06] divide-x divide-slate-100 dark:divide-white/[0.06]">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">7-Day Adherence</p>
            <p className="mt-0.5 font-display text-2xl font-bold text-teal-600 dark:text-teal-400 tabular-nums">
              {analytics?.overallAdherence ?? 100}%
            </p>
          </div>
          <div className="pl-6">
            <p className="text-xs text-slate-500 dark:text-slate-400">Active Prescriptions</p>
            <p className="mt-0.5 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {activeCount}
            </p>
          </div>
        </div>
      </section>

      {/* Emergency & Health Info */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="mm-surface p-5">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-white/[0.06]">
            <div className="w-8 h-8 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-600 dark:text-teal-400">
              <HeartPulse className="w-4 h-4" />
            </div>
            <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">Medical Profile</h2>
          </div>
          <dl className="mt-3 divide-y divide-slate-100 dark:divide-white/[0.06] text-sm">
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">Blood Group</dt>
              <dd className="font-mono font-medium text-slate-900 dark:text-white">
                {member.healthInfo?.bloodGroup || 'Not recorded'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">Allergies</dt>
              <dd className="font-medium text-slate-900 dark:text-white text-right">
                {member.healthInfo?.allergies || 'None recorded'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">Chronic Conditions</dt>
              <dd className="font-medium text-slate-900 dark:text-white text-right">
                {member.healthInfo?.conditions || 'None recorded'}
              </dd>
            </div>
          </dl>
        </div>

        <div className="mm-surface p-5">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-white/[0.06]">
            <div className="w-8 h-8 rounded-lg bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-600 dark:text-sky-400">
              <PhoneCall className="w-4 h-4" />
            </div>
            <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">Emergency Contact</h2>
          </div>
          <dl className="mt-3 divide-y divide-slate-100 dark:divide-white/[0.06] text-sm">
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">Contact Name</dt>
              <dd className="font-medium text-slate-900 dark:text-white">
                {member.emergencyContact?.name || 'Not set'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">Phone</dt>
              <dd className="font-mono font-medium text-slate-900 dark:text-white tabular-nums">
                {member.emergencyContact?.phone || 'Not set'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">Relation</dt>
              <dd className="font-medium text-slate-900 dark:text-white">
                {member.emergencyContact?.relation || 'Not set'}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Adherence Chart + Today's Doses */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="mm-surface p-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              7-Day Adherence Trend
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Daily percentage of scheduled doses taken
            </p>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics?.dailyTrend || []}>
                <defs>
                  <linearGradient id="memberAdherenceGrad" x1="0" y1="0" x2="0" y2="1">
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
                  fill="url(#memberAdherenceGrad)"
                  activeDot={{ r: 5, fill: '#14B8A6', stroke: '#fff', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="mm-surface p-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Assigned Medicines &amp; Today&apos;s Doses
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Active inventory and dose timing status
            </p>
          </div>
          {stockInsights?.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No medicines assigned yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {stockInsights.map((med: any) => {
                const medDoses = todaySchedule.filter((d: any) => d.medicineId === med.medicineId);
                return (
                  <div key={med.medicineId} className="py-3 flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-600 dark:text-teal-400 shrink-0 mt-0.5">
                        <Pill className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {med.medicineName}{' '}
                          <span className="font-normal text-slate-500 dark:text-slate-400">({med.dosage})</span>
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          <span
                            className={
                              med.alertLevel === 'red'
                                ? 'text-rose-600 dark:text-rose-400 font-medium'
                                : med.alertLevel === 'yellow'
                                ? 'text-amber-600 dark:text-amber-400 font-medium'
                                : 'text-emerald-600 dark:text-emerald-400 font-medium'
                            }
                          >
                            {med.statusLabel}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">{med.remainingStock}</span> units left
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 space-y-1">
                      {medDoses.length === 0 ? (
                        <span className="text-xs text-slate-400">No doses today</span>
                      ) : (
                        medDoses.map((d: any) => (
                          <p key={d.slotId} className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {formatTime12h(d.scheduledTime)}{' '}
                            <span
                              className={`capitalize font-sans font-medium ${
                                d.status === 'taken'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : d.status === 'due'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : d.status === 'missed'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-slate-500'
                              }`}
                            >
                              · {d.status}
                            </span>
                          </p>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
