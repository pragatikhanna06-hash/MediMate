import React, { useEffect, useMemo, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { apiRequest } from '../services/api';
import { formatDateISO, formatTime12h } from '../utils/dateUtils';
import { PageHeader } from '../components/common/PageHeader';
import { CardSkeleton } from '../components/common/EmptyState';

export function CalendarView() {
  const [currentMonth, setCurrentMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(() => formatDateISO(new Date()));
  const [daysData, setDaysData] = useState<Record<string, any[]>>({});
  const [loading, setLoading] = useState(true);

  const monthRange = useMemo(() => {
    const start = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
    const end = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);
    return {
      startStr: formatDateISO(start),
      endStr: formatDateISO(end),
      daysInMonth: end.getDate(),
      firstDayOfWeek: start.getDay(),
    };
  }, [currentMonth]);

  useEffect(() => {
    setLoading(true);
    apiRequest<{ data: { days: Array<{ date: string; doses: any[] }> } }>(
      `/api/schedule?startDate=${monthRange.startStr}&endDate=${monthRange.endStr}`
    )
      .then((res) => {
        const map: Record<string, any[]> = {};
        for (const day of res.data.days || []) {
          map[day.date] = day.doses;
        }
        setDaysData(map);
      })
      .catch((err) => toast.error(err?.message || 'Unable to load calendar schedule.'))
      .finally(() => setLoading(false));
  }, [monthRange]);

  const changeMonth = (delta: number) => {
    setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  const jumpToToday = () => {
    const now = new Date();
    setCurrentMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDate(formatDateISO(now));
  };

  const selectedDoses = daysData[selectedDate] || [];
  const todayStr = formatDateISO(new Date());

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Monthly Overview"
        title="Family Health Calendar"
        description="Select any date to inspect scheduled medications and completion history across your household."
        actions={
          <div className="flex items-center gap-2">
            <button type="button" onClick={jumpToToday} className="mm-btn-secondary px-3 py-2 text-xs">
              <CalendarIcon className="w-3.5 h-3.5 text-teal-500" />
              <span>Today</span>
            </button>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => changeMonth(-1)}
                aria-label="Previous month"
                className="mm-btn-secondary p-2"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="mm-surface px-4 py-2 font-display text-sm font-semibold min-w-[155px] text-center text-slate-900 dark:text-white">
                {currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
              </span>
              <button
                type="button"
                onClick={() => changeMonth(1)}
                aria-label="Next month"
                className="mm-btn-secondary p-2"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        }
      />

      {loading ? (
        <CardSkeleton rows={6} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Calendar Grid */}
          <div className="lg:col-span-2 mm-surface p-4 sm:p-5">
            <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-medium text-slate-400 pb-2.5">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: monthRange.firstDayOfWeek }).map((_, idx) => (
                <div key={`empty-${idx}`} className="h-20 rounded-lg bg-slate-50/50 dark:bg-white/[0.02]" />
              ))}

              {Array.from({ length: monthRange.daysInMonth }).map((_, idx) => {
                const dayNum = idx + 1;
                const dObj = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), dayNum);
                const dStr = formatDateISO(dObj);
                const doses = daysData[dStr] || [];
                const taken = doses.filter((x) => x.status === 'taken').length;
                const missed = doses.filter((x) => x.status === 'missed').length;
                const completionPct = doses.length > 0 ? Math.round((taken / doses.length) * 100) : 0;
                const isSelected = selectedDate === dStr;
                const isToday = dStr === todayStr;

                return (
                  <button
                    key={dStr}
                    type="button"
                    onClick={() => setSelectedDate(dStr)}
                    className={`h-20 p-2 rounded-lg border text-left flex flex-col justify-between transition-all cursor-pointer ${
                      isSelected
                        ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-500/[0.12] ring-1 ring-teal-500/30'
                        : 'border-slate-200/80 dark:border-white/[0.06] hover:border-teal-500/40 hover:bg-slate-50/50 dark:hover:bg-white/[0.02]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`font-mono text-xs font-semibold tabular-nums ${
                          isToday
                            ? 'text-teal-600 dark:text-teal-400'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {dayNum}
                      </span>
                      {isToday && (
                        <span className="text-[10px] text-teal-600 dark:text-teal-400 font-semibold">Today</span>
                      )}
                    </div>

                    {doses.length > 0 && (
                      <div className="space-y-1">
                        <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate">
                          {taken}/{doses.length}
                        </div>
                        <div className="h-1 w-full rounded-full bg-slate-200/70 dark:bg-white/[0.08] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              missed > 0 && completionPct < 100 ? 'bg-amber-500' : 'bg-teal-500'
                            }`}
                            style={{ width: `${completionPct}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Day Drawer */}
          <div className="mm-surface p-5 flex flex-col">
            <div className="pb-3 border-b border-slate-100 dark:border-white/[0.06]">
              <p className="text-xs font-medium text-teal-600 dark:text-teal-400">Daily Breakdown</p>
              <h2 className="mt-0.5 font-display text-base font-semibold text-slate-900 dark:text-white">
                Schedule for <span className="font-mono tabular-nums">{selectedDate}</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {selectedDoses.length} dose{selectedDoses.length === 1 ? '' : 's'} scheduled
              </p>
            </div>

            <div className="mt-2 divide-y divide-slate-100 dark:divide-white/[0.06] max-h-[460px] overflow-y-auto flex-1">
              {selectedDoses.length === 0 ? (
                <p className="py-10 text-sm text-slate-500 text-center">No doses scheduled on this date.</p>
              ) : (
                selectedDoses.map((dose) => (
                  <div key={dose.slotId} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {dose.medicineName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {dose.familyMemberName} ·{' '}
                        <span className="font-mono tabular-nums">{formatTime12h(dose.scheduledTime)}</span>
                      </p>
                    </div>
                    <span
                      className={`text-xs font-semibold capitalize shrink-0 ${
                        dose.status === 'taken'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : dose.status === 'missed'
                          ? 'text-rose-600 dark:text-rose-400'
                          : dose.status === 'due'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-slate-500'
                      }`}
                    >
                      {dose.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
