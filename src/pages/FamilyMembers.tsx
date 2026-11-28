import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Archive,
  ArrowUpRight,
  Edit2,
  HeartPulse,
  Phone,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { Avatar } from '../components/common/Avatar';
import { PageHeader } from '../components/common/PageHeader';
import { CardSkeleton, EmptyState } from '../components/common/EmptyState';
import { FamilyMemberModal } from '../components/family/FamilyMemberModal';

export function FamilyMembers() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isPatient = user?.role === 'patient';

  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [relationFilter, setRelationFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'name-asc' | 'name-desc' | 'age-asc' | 'age-desc'>('name-asc');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [deletingMode, setDeletingMode] = useState<'archive' | 'delete' | null>(null);

  const loadMembers = async () => {
    try {
      const res = await apiRequest<{ data: { members: any[] } }>('/api/family');
      setMembers(res.data.members || []);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load family members.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMembers();
  }, []);

  const relationships = useMemo(() => {
    const set = new Set<string>(['All']);
    for (const m of members) {
      if (m.relationship) set.add(m.relationship);
    }
    return Array.from(set);
  }, [members]);

  const filteredMembers = useMemo(() => {
    const filtered = members.filter((m) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.relationship.toLowerCase().includes(q) ||
        (m.phone || '').toLowerCase().includes(q);
      const matchesRel = relationFilter === 'All' || m.relationship === relationFilter;
      return matchesSearch && matchesRel;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'name-asc') return a.name.localeCompare(b.name);
      if (sortBy === 'name-desc') return b.name.localeCompare(a.name);
      if (sortBy === 'age-asc') return (a.age ?? 0) - (b.age ?? 0);
      return (b.age ?? 0) - (a.age ?? 0);
    });
  }, [members, search, relationFilter, sortBy]);

  const handleSave = async (payload: any) => {
    try {
      if (editingMember) {
        await apiRequest(`/api/family/${editingMember.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        toast.success('Family member updated');
      } else {
        await apiRequest('/api/family', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success('Family member added');
      }
      await loadMembers();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save family member.');
      throw err;
    }
  };

  const handleDeleteOrArchive = async (mode: 'archive' | 'delete') => {
    if (!deleteTarget) return;
    setDeletingMode(mode);
    try {
      const res = await apiRequest<{ message: string }>(`/api/family/${deleteTarget.id}?mode=${mode}`, {
        method: 'DELETE',
      });
      toast.success(res.message || (mode === 'archive' ? `${deleteTarget.name} archived` : `${deleteTarget.name} removed`));
      setDeleteTarget(null);
      await loadMembers();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to remove family member.');
    } finally {
      setDeletingMode(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Household Directory"
        title="Family Members"
        description={
          isPatient
            ? 'Manage household care profiles, emergency contacts, and individual medication adherence.'
            : 'View linked patient household members and medication adherence summaries.'
        }
        actions={
          isPatient ? (
            <button
              type="button"
              onClick={() => {
                setEditingMember(null);
                setModalOpen(true);
              }}
              className="mm-btn-primary"
            >
              <Plus className="w-4 h-4" />
              <span>Add Family Member</span>
            </button>
          ) : undefined
        }
      />

      {/* Search, Sort & Relationship Filter */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, relationship, or phone..."
              className="mm-input pl-10 pr-3 py-2 bg-white dark:bg-[#0D1829]"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            aria-label="Sort family members"
            className="mm-input w-auto px-3 py-2 bg-white dark:bg-[#0D1829]"
          >
            <option value="name-asc">Sort: Name (A–Z)</option>
            <option value="name-desc">Sort: Name (Z–A)</option>
            <option value="age-asc">Sort: Age (Youngest first)</option>
            <option value="age-desc">Sort: Age (Oldest first)</option>
          </select>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100/90 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.06] overflow-x-auto">
          {relationships.map((rel) => (
            <button
              key={rel}
              type="button"
              onClick={() => setRelationFilter(rel)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                relationFilter === rel
                  ? 'bg-white dark:bg-[#0D1829] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {rel}
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 3 }).map((_, i) => (
            <CardSkeleton key={i} rows={3} />
          ))}
        </div>
      ) : filteredMembers.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No family members found"
          description={
            isPatient
              ? 'Add family members to organize their individual prescriptions, daily doses, and emergency contacts.'
              : 'No linked patient family members match your current filter.'
          }
          actionLabel={isPatient ? 'Add Family Member' : undefined}
          onAction={
            isPatient
              ? () => {
                  setEditingMember(null);
                  setModalOpen(true);
                }
              : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredMembers.map((member, index) => {
            const adherence = member.adherencePercentage ?? 100;
            const adherenceBarColor =
              adherence >= 85 ? 'bg-teal-500' : adherence >= 65 ? 'bg-amber-500' : 'bg-rose-500';
            const adherenceTextColor =
              adherence >= 85
                ? 'text-teal-600 dark:text-teal-400'
                : adherence >= 65
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-rose-600 dark:text-rose-400';

            return (
              <motion.div
                key={member.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: Math.min(index * 0.04, 0.2) }}
                onClick={() => navigate(`/family/${member.id}`)}
                className="group mm-surface-interactive p-5 cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <Avatar src={member.profileImage} name={member.name} size="lg" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white truncate group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors">
                            {member.name}
                          </h3>
                          <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          <span>{member.relationship}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="tabular-nums">{member.age} yrs</span>
                          {member.gender ? (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>{member.gender}</span>
                            </>
                          ) : null}
                        </p>
                      </div>
                    </div>

                    {isPatient && (
                      <div
                        className="flex items-center gap-0.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          aria-label={`Edit ${member.name}`}
                          onClick={() => {
                            setEditingMember(member);
                            setModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${member.name}`}
                          onClick={() => setDeleteTarget(member)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  {member.phone && (
                    <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{member.phone}</span>
                    </div>
                  )}

                  {(member.healthInfo?.bloodGroup || member.healthInfo?.conditions) && (
                    <div className="mt-2.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <HeartPulse className="w-3.5 h-3.5 text-teal-500 shrink-0" />
                      <span className="truncate">
                        {[
                          member.healthInfo?.bloodGroup ? `Blood ${member.healthInfo.bloodGroup}` : null,
                          member.healthInfo?.conditions || null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </div>
                  )}

                  {member.notes && (
                    <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {member.notes}
                    </p>
                  )}
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 dark:border-white/[0.06] space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-center divide-x divide-slate-100 dark:divide-white/[0.06]">
                    <div>
                      <p className="font-mono text-base font-semibold text-slate-900 dark:text-white tabular-nums">
                        {member.activeMedicinesCount ?? 0}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Active Meds</p>
                    </div>
                    <div>
                      <p className="font-mono text-base font-semibold text-slate-900 dark:text-white tabular-nums">
                        {member.todayCompletedDoses ?? 0}/{member.todayTotalDoses ?? 0}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Today Doses</p>
                    </div>
                    <div>
                      <p className={`font-mono text-base font-semibold tabular-nums ${adherenceTextColor}`}>
                        {adherence}%
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Adherence</p>
                    </div>
                  </div>

                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${adherenceBarColor}`}
                      style={{ width: `${Math.min(100, Math.max(0, adherence))}%` }}
                    />
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      <FamilyMemberModal
        open={modalOpen}
        initialData={editingMember}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
      />

      {/* Dependency-Aware Archive or Delete Modal */}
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
                      Remove {deleteTarget.name}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      Choose whether to archive this member while preserving medical records, or permanently erase all linked data.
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

              {(deleteTarget.totalMedicinesCount > 0 || deleteTarget.doseLogsCount > 0) && (
                <div className="mt-4 p-3.5 rounded-lg bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                  <strong>Linked Records Detected:</strong>{' '}
                  <span className="font-mono tabular-nums">{deleteTarget.totalMedicinesCount ?? 0}</span> prescription(s) and{' '}
                  <span className="font-mono tabular-nums">{deleteTarget.doseLogsCount ?? 0}</span> dose history log(s). Archiving stops active schedules while retaining history.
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
                  <span>{deletingMode === 'archive' ? 'Archiving...' : 'Archive & Preserve History'}</span>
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
