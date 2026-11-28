import type { Request, Response } from 'express';
import { getReadableOwnerIds } from '../middleware/rbac.ts';
import { store } from '../services/store.ts';
import { buildScheduleForDate, formatDateYYYYMMDD } from '../services/scheduleService.ts';
import { computeAdherenceAnalytics } from '../services/adherenceService.ts';
import { computeStockInsights } from '../services/stockService.ts';

export async function listFamilyMembers(req: Request, res: Response): Promise<void> {
  const ownerIds = await getReadableOwnerIds(req.user!);
  if (ownerIds.length === 0) {
    res.json({ success: true, data: { members: [] } });
    return;
  }

  const todayStr = formatDateYYYYMMDD(new Date());
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  const startDate = formatDateYYYYMMDD(sevenDaysAgo);

  const [members, medicines, doseLogs, analytics] = await Promise.all([
    store.findFamilyMembers(ownerIds),
    store.findMedicines(ownerIds),
    store.findDoseLogs(ownerIds, { startDate: todayStr, endDate: todayStr }),
    computeAdherenceAnalytics({ ownerIds, startDate, endDate: todayStr }),
  ]);

  const todaySchedule = buildScheduleForDate({
    dateStr: todayStr,
    medicines,
    familyMembers: members,
    doseLogs,
  });

  const adherenceByMember = new Map<string, number>();
  for (const item of analytics.memberAdherence) {
    adherenceByMember.set(item.familyMemberId, item.adherence);
  }

  const allDoseLogs = await store.findDoseLogs(ownerIds);

  const enriched = members.map((member) => {
    const id = String(member.id || member._id);
    const memberMeds = medicines.filter((m) => String(m.familyMemberId) === id && m.isActive);
    const totalMedsCount = medicines.filter((m) => String(m.familyMemberId) === id).length;
    const doseLogsCount = allDoseLogs.filter((l) => String(l.familyMemberId) === id).length;
    const memberTodayDoses = todaySchedule.filter((d) => d.familyMemberId === id);
    const completedToday = memberTodayDoses.filter((d) => d.status === 'taken').length;
    return {
      ...member,
      activeMedicinesCount: memberMeds.length,
      totalMedicinesCount: totalMedsCount,
      doseLogsCount,
      todayTotalDoses: memberTodayDoses.length,
      todayCompletedDoses: completedToday,
      adherencePercentage: adherenceByMember.get(id) ?? 100,
    };
  });

  res.json({ success: true, data: { members: enriched } });
}

export async function getFamilyMember(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const ownerIds = await getReadableOwnerIds(req.user!);
  const member = await store.findFamilyMemberById(id);

  if (!member || !ownerIds.includes(String(member.ownerId))) {
    res.status(404).json({ success: false, message: 'Family member not found.' });
    return;
  }

  const todayStr = formatDateYYYYMMDD(new Date());
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  const startDate = formatDateYYYYMMDD(sevenDaysAgo);

  const [medicines, todayLogs, analytics] = await Promise.all([
    store.findMedicines([String(member.ownerId)], { familyMemberId: id }),
    store.findDoseLogs([String(member.ownerId)], { startDate: todayStr, endDate: todayStr, familyMemberId: id }),
    computeAdherenceAnalytics({
      ownerIds: [String(member.ownerId)],
      startDate,
      endDate: todayStr,
      familyMemberId: id,
    }),
  ]);

  const todaySchedule = buildScheduleForDate({
    dateStr: todayStr,
    medicines,
    familyMembers: [member],
    doseLogs: todayLogs,
  });

  const stockInsights = computeStockInsights(medicines, [member]);

  res.json({
    success: true,
    data: {
      member,
      medicines,
      stockInsights,
      todaySchedule,
      analytics,
    },
  });
}

export async function createFamilyMember(req: Request, res: Response): Promise<void> {
  const { name, age, relationship, gender, phone, profileImage, notes, emergencyContact, healthInfo } = req.body;

  const created = await store.createFamilyMember({
    ownerId: req.user!.id,
    name: String(name).trim(),
    age: Number(age),
    relationship: String(relationship).trim(),
    gender: gender ? String(gender).trim() : '',
    phone: phone ? String(phone).trim() : '',
    profileImage: profileImage ? String(profileImage) : '',
    notes: notes ? String(notes).trim() : '',
    emergencyContact: emergencyContact || {},
    healthInfo: healthInfo || {},
  });

  await store.createAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'FAMILY_MEMBER_CREATED',
    entityType: 'FamilyMember',
    entityId: created.id,
    summary: `Added family member ${created.name} (${created.relationship}).`,
  });

  res.status(201).json({
    success: true,
    message: 'Family member added successfully.',
    data: { member: created },
  });
}

export async function updateFamilyMember(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const existing = await store.findFamilyMemberById(id);
  if (!existing || String(existing.ownerId) !== req.user!.id) {
    res.status(404).json({ success: false, message: 'Family member not found.' });
    return;
  }

  const { name, age, relationship, gender, phone, profileImage, notes, emergencyContact, healthInfo } = req.body;
  const updates: Record<string, any> = {};
  if (name !== undefined) updates.name = String(name).trim();
  if (age !== undefined) updates.age = Number(age);
  if (relationship !== undefined) updates.relationship = String(relationship).trim();
  if (gender !== undefined) updates.gender = String(gender).trim();
  if (phone !== undefined) updates.phone = String(phone).trim();
  if (profileImage !== undefined) updates.profileImage = String(profileImage);
  if (notes !== undefined) updates.notes = String(notes).trim();
  if (emergencyContact !== undefined) updates.emergencyContact = emergencyContact;
  if (healthInfo !== undefined) updates.healthInfo = healthInfo;

  const updated = await store.updateFamilyMemberById(id, updates);

  await store.createAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'FAMILY_MEMBER_UPDATED',
    entityType: 'FamilyMember',
    entityId: id,
    summary: `Updated profile for ${updated.name}.`,
  });

  res.json({ success: true, message: 'Family member updated.', data: { member: updated } });
}

export async function deleteFamilyMember(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const mode = req.query.mode === 'archive' ? 'archive' : 'delete';
  const existing = await store.findFamilyMemberById(id);
  if (!existing || String(existing.ownerId) !== req.user!.id) {
    res.status(404).json({ success: false, message: 'Family member not found.' });
    return;
  }

  const deps = await store.getFamilyMemberDependencies(id);

  if (mode === 'archive') {
    await store.archiveFamilyMemberById(id);
    await store.createAuditLog({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'FAMILY_MEMBER_ARCHIVED',
      entityType: 'FamilyMember',
      entityId: id,
      summary: `Archived family member ${existing.name} (preserved ${deps.doseLogsCount} historical dose logs).`,
    });
    res.json({
      success: true,
      message: `${existing.name} archived. Historical dose logs have been preserved.`,
    });
    return;
  }

  await store.deleteFamilyMemberById(id);

  await store.createAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'FAMILY_MEMBER_DELETED',
    entityType: 'FamilyMember',
    entityId: id,
    summary: `Removed family member ${existing.name}.`,
  });

  res.json({ success: true, message: 'Family member removed successfully.' });
}
