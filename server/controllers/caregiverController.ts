import type { Request, Response } from 'express';
import { store } from '../services/store.ts';

export async function listCaregiverWorkspace(req: Request, res: Response): Promise<void> {
  const user = req.user!;

  if (user.role === 'patient') {
    const [invitations, connections] = await Promise.all([
      store.findCaregiverInvitations({ patientId: user.id }),
      store.findCaregiverConnections({ patientId: user.id }),
    ]);

    const enrichedConnections = await Promise.all(
      connections.map(async (conn) => {
        const caregiver = await store.findUserById(conn.caregiverId);
        return {
          ...conn,
          caregiverName: caregiver?.name || 'Caregiver',
          caregiverEmail: caregiver?.email || '',
          caregiverPhone: caregiver?.phone || '',
          caregiverAvatar: caregiver?.profileImage || '',
        };
      })
    );

    res.json({
      success: true,
      data: {
        role: 'patient',
        invitations,
        connections: enrichedConnections,
      },
    });
    return;
  }

  if (user.role === 'caregiver') {
    const [invitations, connections] = await Promise.all([
      store.findCaregiverInvitations({ caregiverEmail: user.email }),
      store.findCaregiverConnections({ caregiverId: user.id, status: 'active' }),
    ]);

    const enrichedInvitations = await Promise.all(
      invitations.map(async (inv) => {
        const patient = await store.findUserById(inv.patientId);
        return {
          ...inv,
          patientName: patient?.name || 'Patient',
          patientEmail: patient?.email || '',
        };
      })
    );

    const enrichedConnections = await Promise.all(
      connections.map(async (conn) => {
        const patient = await store.findUserById(conn.patientId);
        const members = await store.findFamilyMembers([conn.patientId]);
        const meds = await store.findMedicines([conn.patientId], { isActive: true });
        return {
          ...conn,
          patientName: patient?.name || 'Patient',
          patientEmail: patient?.email || '',
          patientPhone: patient?.phone || '',
          familyMembersCount: members.length,
          activeMedicinesCount: meds.length,
        };
      })
    );

    res.json({
      success: true,
      data: {
        role: 'caregiver',
        invitations: enrichedInvitations,
        connections: enrichedConnections,
      },
    });
    return;
  }

  res.status(403).json({ success: false, message: 'Caregiver workspace is for patients and caregivers.' });
}

export async function inviteCaregiver(req: Request, res: Response): Promise<void> {
  const { caregiverEmail, relationshipLabel } = req.body;
  const email = String(caregiverEmail).toLowerCase().trim();

  if (email === req.user!.email) {
    res.status(400).json({ success: false, message: 'You cannot invite yourself as a caregiver.' });
    return;
  }

  const targetUser = await store.findUserByEmail(email);
  if (targetUser && targetUser.role !== 'caregiver') {
    res.status(400).json({
      success: false,
      message: 'The invited user must have a Caregiver account.',
    });
    return;
  }

  if (targetUser) {
    const activeConnections = await store.findCaregiverConnections({
      patientId: req.user!.id,
      caregiverId: targetUser.id,
      status: 'active',
    });
    if (activeConnections.length > 0) {
      res.status(409).json({
        success: false,
        message: 'This caregiver already has active access to your household.',
      });
      return;
    }
  }

  const existingInvites = await store.findCaregiverInvitations({
    patientId: req.user!.id,
    caregiverEmail: email,
    status: 'pending',
  });

  if (existingInvites.length > 0) {
    res.status(409).json({
      success: false,
      message: 'A pending invitation has already been sent to this email.',
    });
    return;
  }

  const invitation = await store.createCaregiverInvitation({
    patientId: req.user!.id,
    caregiverEmail: email,
    caregiverId: targetUser ? targetUser.id : null,
    relationshipLabel: relationshipLabel ? String(relationshipLabel).trim() : 'Family Caregiver',
  });

  if (targetUser) {
    await store.createNotification({
      userId: targetUser.id,
      type: 'caregiver_invite',
      title: 'New Caregiver Invitation',
      message: `${req.user!.name} invited you to monitor their family's medication schedule (read-only access).`,
      relatedId: invitation.id,
    });
  }

  await store.createAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'CAREGIVER_INVITED',
    entityType: 'CaregiverInvitation',
    entityId: invitation.id,
    summary: `Invited caregiver ${email}.`,
  });

  res.status(201).json({
    success: true,
    message: `Caregiver invitation sent to ${email}.`,
    data: { invitation },
  });
}

export async function respondToInvitation(req: Request, res: Response): Promise<void> {
  const { invitationId, action } = req.body;
  if (!invitationId || !['accept', 'reject'].includes(action)) {
    res.status(400).json({ success: false, message: 'Invitation ID and valid action (accept/reject) are required.' });
    return;
  }

  const invitation = await store.findCaregiverInvitationById(invitationId);
  if (!invitation || invitation.caregiverEmail !== req.user!.email) {
    res.status(404).json({ success: false, message: 'Caregiver invitation not found.' });
    return;
  }

  if (invitation.status !== 'pending') {
    res.status(400).json({ success: false, message: `Invitation has already been ${invitation.status}.` });
    return;
  }

  const nextStatus = action === 'accept' ? 'accepted' : 'rejected';
  const updated = await store.updateCaregiverInvitation(invitationId, {
    status: nextStatus,
    caregiverId: req.user!.id,
  });

  let connection = null;
  if (action === 'accept') {
    connection = await store.upsertCaregiverConnection(
      invitation.patientId,
      req.user!.id,
      invitation.relationshipLabel
    );

    await store.createNotification({
      userId: invitation.patientId,
      type: 'caregiver_invite',
      title: 'Caregiver Connected',
      message: `${req.user!.name} accepted your caregiver invitation and now has read-only access.`,
      relatedId: connection.id,
    });
  }

  await store.createAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: action === 'accept' ? 'CAREGIVER_ACCEPTED' : 'CAREGIVER_REJECTED',
    entityType: 'CaregiverInvitation',
    entityId: invitationId,
    summary: `${req.user!.name} ${nextStatus} caregiver invitation.`,
  });

  res.json({
    success: true,
    message: action === 'accept' ? 'Invitation accepted. Patient records are now linked.' : 'Invitation declined.',
    data: { invitation: updated, connection },
  });
}

export async function revokeCaregiverAccess(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const revokedConn = await store.revokeCaregiverConnection(id, req.user!.id);
  if (revokedConn) {
    await store.createAuditLog({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'CAREGIVER_REVOKED',
      entityType: 'CaregiverConnection',
      entityId: id,
      summary: `Revoked caregiver access connection ${id}.`,
    });
    res.json({ success: true, message: 'Caregiver access revoked.' });
    return;
  }

  const inv = await store.findCaregiverInvitationById(id);
  if (inv && String(inv.patientId) === req.user!.id) {
    await store.updateCaregiverInvitation(id, { status: 'revoked' });
    res.json({ success: true, message: 'Pending caregiver invitation cancelled.' });
    return;
  }

  res.status(404).json({ success: false, message: 'Caregiver connection or invitation not found.' });
}

export async function updateCaregiverStatus(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const { status } = req.body;

  const updated = await store.updateCaregiverConnectionStatus(id, req.user!.id, status);
  if (!updated) {
    res.status(404).json({ success: false, message: 'Caregiver connection not found.' });
    return;
  }

  await store.createAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: status === 'paused' ? 'CAREGIVER_PAUSED' : 'CAREGIVER_RESUMED',
    entityType: 'CaregiverConnection',
    entityId: id,
    summary: `Set caregiver connection ${id} status to ${status}.`,
  });

  res.json({
    success: true,
    message: status === 'paused' ? 'Caregiver read-only access paused.' : 'Caregiver read-only access resumed.',
    data: { connection: updated },
  });
}

export async function resendCaregiverInvitation(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const inv = await store.findCaregiverInvitationById(id);
  if (!inv || String(inv.patientId) !== req.user!.id) {
    res.status(404).json({ success: false, message: 'Caregiver invitation not found.' });
    return;
  }
  if (inv.status !== 'pending') {
    res.status(400).json({ success: false, message: 'Only pending invitations can be resent.' });
    return;
  }

  const targetUser = await store.findUserByEmail(inv.caregiverEmail);
  const updated = await store.updateCaregiverInvitation(id, {
    caregiverId: targetUser ? targetUser.id : inv.caregiverId || null,
  });

  if (targetUser) {
    await store.createNotification({
      userId: targetUser.id,
      type: 'caregiver_invite',
      title: 'Caregiver Invitation Reminder',
      message: `${req.user!.name} resent a caregiver invitation for read-only medication monitoring.`,
      relatedId: inv.id,
    });
  }

  await store.createAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'CAREGIVER_INVITE_RESENT',
    entityType: 'CaregiverInvitation',
    entityId: id,
    summary: `Resent caregiver invitation to ${inv.caregiverEmail}.`,
  });

  res.json({
    success: true,
    message: `Invitation resent to ${inv.caregiverEmail}.`,
    data: { invitation: updated },
  });
}
