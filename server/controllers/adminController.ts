import type { Request, Response } from 'express';
import { store } from '../services/store.ts';

export async function getAdminDashboard(_req: Request, res: Response): Promise<void> {
  const [users, familyCount, medicineCount, doseLogCount, recentActivity] = await Promise.all([
    store.findUsers(),
    store.countFamilyMembers(),
    store.countMedicines(),
    store.countDoseLogs(),
    store.findAuditLogs({}, 50),
  ]);

  const patientCount = users.filter((u) => u.role === 'patient').length;
  const caregiverCount = users.filter((u) => u.role === 'caregiver').length;
  const adminCount = users.filter((u) => u.role === 'admin').length;
  const activeUsers = users.filter((u) => u.isActive).length;

  // Build 7-day registration trend using real user createdAt timestamps
  const today = new Date();
  const registrationStats: Array<{ date: string; label: string; registrations: number; patients: number; caregivers: number }> = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const dayUsers = users.filter((u) => {
      if (!u.createdAt) return false;
      return new Date(u.createdAt).toISOString().slice(0, 10) === iso;
    });
    registrationStats.push({
      date: iso,
      label,
      registrations: dayUsers.length,
      patients: dayUsers.filter((u) => u.role === 'patient').length,
      caregivers: dayUsers.filter((u) => u.role === 'caregiver').length,
    });
  }

  res.json({
    success: true,
    data: {
      stats: {
        totalUsers: users.length,
        activeUsers,
        inactiveUsers: users.length - activeUsers,
        patientCount,
        caregiverCount,
        adminCount,
        totalFamilyMembers: familyCount,
        totalMedicines: medicineCount,
        totalDoseLogs: doseLogCount,
      },
      roleBreakdown: [
        { role: 'Patients', count: patientCount },
        { role: 'Caregivers', count: caregiverCount },
        { role: 'Admins', count: adminCount },
      ],
      registrationStats,
      recentActivity,
    },
  });
}

export async function listUsers(req: Request, res: Response): Promise<void> {
  const roleFilter = typeof req.query.role === 'string' ? req.query.role : '';
  const statusFilter = typeof req.query.status === 'string' ? req.query.status : '';
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));

  const filter: Record<string, any> = {};
  if (['patient', 'caregiver', 'admin'].includes(roleFilter)) {
    filter.role = roleFilter;
  }

  let users = await store.findUsers(filter);
  if (statusFilter === 'active') users = users.filter((u) => u.isActive);
  else if (statusFilter === 'inactive') users = users.filter((u) => !u.isActive);

  if (search) {
    users = users.filter(
      (u) =>
        u.name.toLowerCase().includes(search) ||
        u.email.toLowerCase().includes(search) ||
        (u.phone || '').toLowerCase().includes(search)
    );
  }

  const total = users.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const paged = users.slice((page - 1) * limit, page * limit);

  res.json({
    success: true,
    data: {
      users: paged,
      pagination: { total, page, limit, totalPages },
    },
  });
}

export async function getUserDetails(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const target = await store.findUserById(id);
  if (!target) {
    res.status(404).json({ success: false, message: 'User account not found.' });
    return;
  }

  const [activityLogs, familyMembers, medicines, caregiverConnections] = await Promise.all([
    store.findAuditLogs({ actorId: id }, 20),
    target.role === 'patient' ? store.findFamilyMembers([id]) : Promise.resolve([]),
    target.role === 'patient' ? store.findMedicines([id]) : Promise.resolve([]),
    target.role === 'caregiver'
      ? store.findCaregiverConnections({ caregiverId: id })
      : store.findCaregiverConnections({ patientId: id }),
  ]);

  res.json({
    success: true,
    data: {
      user: target,
      summary: {
        familyMembersCount: familyMembers.length,
        medicinesCount: medicines.length,
        caregiverLinksCount: caregiverConnections.length,
      },
      activityLogs,
    },
  });
}

export async function updateUserDetails(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const target = await store.findUserById(id);
  if (!target) {
    res.status(404).json({ success: false, message: 'User account not found.' });
    return;
  }

  const { name, phone, isActive } = req.body;
  const updates: Record<string, any> = {};
  if (typeof name === 'string' && name.trim().length >= 2) updates.name = name.trim();
  if (typeof phone === 'string' && phone.trim().length >= 7) updates.phone = phone.trim();
  if (typeof isActive === 'boolean') {
    if (id === req.user!.id && !isActive) {
      res.status(400).json({ success: false, message: 'You cannot deactivate your own administrator account.' });
      return;
    }
    updates.isActive = isActive;
    if (!isActive) updates.refreshTokenHash = null;
  }

  const updated = await store.updateUserById(id, updates);

  await store.createAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'ADMIN_USER_UPDATED',
    entityType: 'User',
    entityId: id,
    summary: `Administrator updated account details for ${target.email}.`,
  });

  res.json({
    success: true,
    message: 'User account details updated.',
    data: { user: updated },
  });
}

export async function updateUserRole(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const { role } = req.body;

  if (id === req.user!.id) {
    res.status(400).json({ success: false, message: 'You cannot change your own administrator role.' });
    return;
  }

  const target = await store.findUserById(id);
  if (!target) {
    res.status(404).json({ success: false, message: 'User account not found.' });
    return;
  }

  if (target.role === role) {
    res.json({ success: true, message: 'User already holds this role.', data: { user: target } });
    return;
  }

  const updated = await store.updateUserById(id, { role });

  await store.createAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'ADMIN_USER_ROLE_CHANGED',
    entityType: 'User',
    entityId: id,
    summary: `Administrator changed role for ${target.email} from ${target.role} to ${role}.`,
  });

  await store.createNotification({
    userId: id,
    type: 'account',
    title: 'Account Role Updated',
    message: `An administrator updated your MediMate account role to ${role}.`,
    relatedId: id,
  });

  res.json({
    success: true,
    message: `Account role updated to ${role}.`,
    data: { user: updated },
  });
}

export async function updateUserStatus(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const { isActive } = req.body;

  if (id === req.user!.id) {
    res.status(400).json({ success: false, message: 'You cannot deactivate your own administrator account.' });
    return;
  }

  const target = await store.findUserById(id);
  if (!target) {
    res.status(404).json({ success: false, message: 'User account not found.' });
    return;
  }

  const nextState = typeof isActive === 'boolean' ? isActive : !target.isActive;
  const updated = await store.updateUserById(id, {
    isActive: nextState,
    ...(nextState ? {} : { refreshTokenHash: null }),
  });

  await store.createAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: nextState ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
    entityType: 'User',
    entityId: id,
    summary: `Administrator ${nextState ? 'activated' : 'deactivated'} account ${target.email}.`,
  });

  res.json({
    success: true,
    message: `Account ${nextState ? 'activated' : 'deactivated'} successfully.`,
    data: { user: updated },
  });
}

export async function getSystemActivity(_req: Request, res: Response): Promise<void> {
  const logs = await store.findAuditLogs({}, 120);
  res.json({ success: true, data: { logs } });
}
