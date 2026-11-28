import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, PackagePlus } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { PageHeader } from '../components/common/PageHeader';
import { StatCard } from '../components/common/StatCard';
import { CardSkeleton, EmptyState } from '../components/common/EmptyState';
import { RestockModal } from '../components/medicines/RestockModal';

export function RefillAlerts() {
  const { user } = useAuth();
  const isPatient = user?.role === 'patient';

  const [insights, setInsights] = useState<any[]>([]);
  const [refillHistory, setRefillHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'red' | 'yellow' | 'green'>('all');
  const [restockTarget, setRestockTarget] = useState<any | null>(null);

  const loadAlerts = async () => {
    try {
      const res = await apiRequest<{ data: { insights: any[]; refillHistory: any[] } }>(
        '/api/medicines/refill-alerts'
      );
      setInsights(res.data.insights || []);
      setRefillHistory(res.data.refillHistory || []);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load refill alerts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAlerts();
  }, []);

  const handleRestock = async (medicineId: string, quantityAdded: number, notes: string) => {
    await apiRequest(`/api/medicines/${medicineId}/restock`, {
      method: 'PATCH',
      body: JSON.stringify({ quantityAdded, notes }),
    });
    toast.success('Medicine restocked successfully');
    await loadAlerts();
  };

  const filtered = insights.filter((i) => (filter === 'all' ? true : i.alertLevel === filter));

  const counts = {
    red: insights.filter((i) => i.alertLevel === 'red').length,
    yellow: insights.filter((i) => i.alertLevel === 'yellow').length,
    green: insights.filter((i) => i.alertLevel === 'green').length,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Inventory Forecasting"
        title="Smart Stock & Refill Alerts"
        description="Estimated remaining days computed automatically from daily consumption and active prescriptions."
        actions={
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100/90 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.06] overflow-x-auto">
            {[
              { id: 'all', label: `All (${insights.length})` },
              { id: 'red', label: `Critical (${counts.red})` },
              { id: 'yellow', label: `Approaching (${counts.yellow})` },
              { id: 'green', label: `Sufficient (${counts.green})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id as any)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === tab.id
                    ? 'bg-white dark:bg-[#0D1829] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        }
      />

      {/* Stock Health Summary */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Critical Low Stock"
          value={counts.red}
          description="Immediate pharmacy refill needed"
          icon={AlertTriangle}
          tone={counts.red > 0 ? 'rose' : 'slate'}
          onClick={() => setFilter(filter === 'red' ? 'all' : 'red')}
        />
        <StatCard
          label="Refill Approaching"
          value={counts.yellow}
          description="Under 7 days of supply left"
          icon={Clock}
          tone={counts.yellow > 0 ? 'amber' : 'slate'}
          onClick={() => setFilter(filter === 'yellow' ? 'all' : 'yellow')}
        />
        <StatCard
          label="Sufficient Supply"
          value={counts.green}
          description="Healthy household stock buffer"
          icon={CheckCircle2}
          tone="emerald"
          onClick={() => setFilter(filter === 'green' ? 'all' : 'green')}
        />
      </section>

      {loading ? (
        <CardSkeleton rows={5} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="No medicines in this refill category"
          description="Your family's medication inventory is up to date."
        />
      ) : (
        <div className="mm-surface overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/[0.08] text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Medicine</th>
                <th className="py-3 px-4">Family Member</th>
                <th className="py-3 px-4">Remaining Stock</th>
                <th className="py-3 px-4 text-right">Daily Usage</th>
                <th className="py-3 px-4 text-right">Est. Days Left</th>
                <th className="py-3 px-4">Refill Status</th>
                {isPatient && <th className="py-3 px-4 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06] text-sm">
              {filtered.map((item) => {
                const stockPct =
                  item.totalStock > 0
                    ? Math.min(100, Math.round((item.remainingStock / item.totalStock) * 100))
                    : item.alertLevel === 'red'
                    ? 15
                    : item.alertLevel === 'yellow'
                    ? 40
                    : 85;
                const barColor =
                  item.alertLevel === 'red'
                    ? 'bg-rose-500'
                    : item.alertLevel === 'yellow'
                    ? 'bg-amber-500'
                    : 'bg-emerald-500';

                return (
                  <tr key={item.medicineId} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02] transition-colors">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-900 dark:text-white">{item.medicineName}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{item.dosage}</p>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">{item.familyMemberName}</td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white w-10">
                          {item.remainingStock}
                        </span>
                        <div className="w-20 h-1.5 rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden shrink-0">
                          <div className={`h-full rounded-full ${barColor}`} style={{ width: `${stockPct}%` }} />
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {item.averageDailyConsumption}/day
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                      {item.estimatedDaysRemaining !== null ? `${item.estimatedDaysRemaining}d` : '—'}
                    </td>
                    <td className="py-3.5 px-4">
                      <p
                        className={`text-xs font-semibold ${
                          item.alertLevel === 'red'
                            ? 'text-rose-600 dark:text-rose-400'
                            : item.alertLevel === 'yellow'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {item.statusLabel}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{item.recommendationText}</p>
                    </td>
                    {isPatient && (
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setRestockTarget(item)}
                          className="mm-btn-primary px-3 py-1.5 text-xs"
                        >
                          <PackagePlus className="w-3.5 h-3.5" />
                          <span>Restock</span>
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Refill History */}
      <section className="mm-surface p-5">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-white/[0.06]">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-teal-500" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Recent Refill History
            </h2>
          </div>
          <span className="text-xs text-slate-400 font-mono tabular-nums">{refillHistory.length} transactions</span>
        </div>

        {refillHistory.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">No restock transactions recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
            {refillHistory.slice(0, 10).map((r) => (
              <div key={r.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                <div>
                  <p className="font-medium text-slate-900 dark:text-white">
                    {r.medicineName}{' '}
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                      ({r.familyMemberName})
                    </span>
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {r.notes || 'Inventory restock'}
                  </p>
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
        )}
      </section>

      <RestockModal
        open={Boolean(restockTarget)}
        medicine={restockTarget}
        onClose={() => setRestockTarget(null)}
        onRestock={handleRestock}
      />
    </div>
  );
}
