import React, { useEffect, useState } from 'react';
import { Check, PauseCircle, PlayCircle, RefreshCw, Send, Shield, UserCheck, UserX, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { Avatar } from '../components/common/Avatar';
import { PageHeader } from '../components/common/PageHeader';
import { CardSkeleton, EmptyState } from '../components/common/EmptyState';
import { ConfirmDialog } from '../components/common/ConfirmDialog';

export function Caregivers() {
  const { user } = useAuth();
  const isPatient = user?.role === 'patient';

  const [workspace, setWorkspace] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [inviteEmail, setInviteEmail] = useState('');
  const [relationshipLabel, setRelationshipLabel] = useState('Family Caregiver');
  const [inviting, setInviting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<any | null>(null);
  const [revoking, setRevoking] = useState(false);

  const loadWorkspace = async () => {
    try {
      const res = await apiRequest<{ data: any }>('/api/caregivers');
      setWorkspace(res.data);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load caregiver workspace.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWorkspace();
  }, []);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/caregivers/invite', {
        method: 'POST',
        body: JSON.stringify({
          caregiverEmail: inviteEmail.trim(),
          relationshipLabel: relationshipLabel.trim(),
        }),
      });
      toast.success(res.message);
      setInviteEmail('');
      await loadWorkspace();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to send caregiver invitation.');
    } finally {
      setInviting(false);
    }
  };

  const handleRespond = async (invitationId: string, action: 'accept' | 'reject') => {
    setBusyId(invitationId);
    try {
      const res = await apiRequest<{ message: string }>('/api/caregivers/accept', {
        method: 'POST',
        body: JSON.stringify({ invitationId, action }),
      });
      toast.success(res.message);
      await loadWorkspace();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to respond to invitation.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleConnectionStatus = async (conn: any) => {
    const nextStatus = conn.status === 'active' ? 'paused' : 'active';
    setBusyId(conn.id);
    try {
      const res = await apiRequest<{ message: string }>(`/api/caregivers/${conn.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      toast.success(res.message);
      await loadWorkspace();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to update caregiver access status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleResendInvitation = async (inv: any) => {
    setBusyId(inv.id);
    try {
      const res = await apiRequest<{ message: string }>(`/api/caregivers/${inv.id}/resend`, {
        method: 'POST',
      });
      toast.success(res.message);
      await loadWorkspace();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to resend invitation.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    setRevoking(true);
    try {
      const res = await apiRequest<{ message: string }>(`/api/caregivers/${revokeTarget.id}`, {
        method: 'DELETE',
      });
      toast.success(res.message || 'Caregiver access revoked');
      setRevokeTarget(null);
      await loadWorkspace();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to revoke caregiver access.');
    } finally {
      setRevoking(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <CardSkeleton rows={3} />
        <CardSkeleton rows={4} />
      </div>
    );
  }

  const invitations = workspace?.invitations || [];
  const connections = (workspace?.connections || []).filter((c: any) => c.status !== 'revoked');
  const activeCount = connections.filter((c: any) => c.status === 'active').length;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Shared Care Permissions"
        title={isPatient ? 'Caregiver Access Management' : 'Caregiver Hub & Linked Patients'}
        description={
          isPatient
            ? 'Invite trusted relatives to monitor schedules and refill alerts with pause, resume, and revoke controls.'
            : 'Accept patient invitations and monitor linked household medication schedules (read-only).'
        }
      />

      {/* Patient Invite Form */}
      {isPatient && (
        <section className="mm-surface p-5">
          <div className="pb-3 border-b border-slate-100 dark:border-white/[0.06]">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Invite a Caregiver
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Enter the email address of a registered Caregiver account. They will receive read-only access once accepted.
            </p>
          </div>
          <form onSubmit={handleInvite} className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="caregiver@example.com"
              className="mm-input px-3.5 py-2.5"
            />
            <input
              type="text"
              value={relationshipLabel}
              onChange={(e) => setRelationshipLabel(e.target.value)}
              placeholder="Relationship (e.g. Sister, Nurse)"
              className="mm-input px-3.5 py-2.5"
            />
            <button type="submit" disabled={inviting} className="mm-btn-primary py-2.5">
              <Send className="w-4 h-4" />
              <span>{inviting ? 'Sending...' : 'Send Invitation'}</span>
            </button>
          </form>
        </section>
      )}

      {/* Connections */}
      <section className="mm-surface p-5">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-white/[0.06] mb-1">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-600 dark:text-teal-400">
              <UserCheck className="w-3.5 h-3.5" />
            </div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {isPatient ? 'Connected Caregivers' : 'Linked Patients'}
            </h2>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-400">{activeCount} active</span>
        </div>

        {connections.length === 0 ? (
          <div className="pt-4">
            <EmptyState
              icon={Shield}
              title={isPatient ? 'No caregivers connected yet' : 'No linked patients yet'}
              description={
                isPatient
                  ? 'Send an invitation above to share read-only family schedule visibility.'
                  : 'Accept a pending invitation below to start monitoring a patient household.'
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
            {connections.map((conn: any) => (
              <div key={conn.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <Avatar
                    src={conn.caregiverAvatar}
                    name={isPatient ? conn.caregiverName : conn.patientName}
                    size="md"
                  />
                  <div className="min-w-0">
                    <p className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {isPatient ? conn.caregiverName : conn.patientName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      <span>{isPatient ? conn.caregiverEmail : conn.patientEmail}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{conn.relationshipLabel}</span>
                      <span aria-hidden="true"> · </span>
                      <span
                        className={`capitalize font-medium ${
                          conn.status === 'active'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {conn.status} ({conn.accessLevel})
                      </span>
                    </p>
                  </div>
                </div>

                {isPatient ? (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === conn.id}
                      onClick={() => handleToggleConnectionStatus(conn)}
                      className="mm-btn-secondary px-3 py-1.5 text-xs"
                    >
                      {conn.status === 'active' ? (
                        <>
                          <PauseCircle className="w-3.5 h-3.5" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <PlayCircle className="w-3.5 h-3.5" />
                          <span>Resume</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === conn.id}
                      onClick={() => setRevokeTarget(conn)}
                      className="px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      <UserX className="w-3.5 h-3.5" />
                      <span>Revoke Access</span>
                    </button>
                  </div>
                ) : (
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                    {conn.familyMembersCount} members · {conn.activeMedicinesCount} active meds
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Invitations */}
      <section className="mm-surface p-5">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-white/[0.06] mb-1">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            {isPatient ? 'Sent Invitations' : 'Incoming Invitations'}
          </h2>
          <span className="text-xs font-mono tabular-nums text-slate-400">{invitations.length} total</span>
        </div>

        {invitations.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">No invitations found.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
            {invitations.map((inv: any) => (
              <div key={inv.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {isPatient ? inv.caregiverEmail : inv.patientName}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    <span>{inv.relationshipLabel}</span>
                    <span aria-hidden="true"> · </span>
                    <span
                      className={`capitalize font-medium ${
                        inv.status === 'accepted'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : inv.status === 'pending'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-slate-500'
                      }`}
                    >
                      {inv.status}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono tabular-nums">{new Date(inv.createdAt).toLocaleDateString()}</span>
                  </p>
                </div>

                {!isPatient && inv.status === 'pending' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === inv.id}
                      onClick={() => handleRespond(inv.id, 'reject')}
                      className="mm-btn-secondary px-3 py-1.5 text-xs"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Decline</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === inv.id}
                      onClick={() => handleRespond(inv.id, 'accept')}
                      className="mm-btn-primary px-3 py-1.5 text-xs"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Accept</span>
                    </button>
                  </div>
                )}

                {isPatient && inv.status === 'pending' && (
                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === inv.id}
                      onClick={() => handleResendInvitation(inv)}
                      className="mm-btn-secondary px-2.5 py-1.5 text-xs"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Resend</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === inv.id}
                      onClick={() => setRevokeTarget(inv)}
                      className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                    >
                      Cancel invitation
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        title={revokeTarget?.caregiverEmail && !revokeTarget?.caregiverName ? 'Cancel Invitation' : 'Revoke Caregiver Access'}
        message={
          revokeTarget?.caregiverEmail && !revokeTarget?.caregiverName
            ? `Cancel pending caregiver invitation to ${revokeTarget.caregiverEmail}?`
            : 'This caregiver will immediately lose read-only access to your family medication schedules and reports.'
        }
        confirmLabel={revokeTarget?.caregiverEmail && !revokeTarget?.caregiverName ? 'Cancel Invitation' : 'Revoke Access'}
        loading={revoking}
        onConfirm={handleRevoke}
        onCancel={() => setRevokeTarget(null)}
      />
    </div>
  );
}
