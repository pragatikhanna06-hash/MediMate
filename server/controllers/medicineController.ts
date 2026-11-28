import type { Request, Response } from 'express';
import { getReadableOwnerIds } from '../middleware/rbac.ts';
import { store } from '../services/store.ts';
import { computeStockInsights } from '../services/stockService.ts';
import { formatDateYYYYMMDD, timeToMinutes } from '../services/scheduleService.ts';

function getNextScheduledDose(doseTimes: string[]): string | null {
  if (!Array.isArray(doseTimes) || doseTimes.length === 0) return null;
  const sorted = [...doseTimes].sort();
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const upcoming = sorted.find((t) => timeToMinutes(t) >= nowMin);
  return upcoming ? `Today, ${upcoming}` : `Tomorrow, ${sorted[0]}`;
}

export async function listMedicines(req: Request, res: Response): Promise<void> {
  const ownerIds = await getReadableOwnerIds(req.user!);
  if (ownerIds.length === 0) {
    res.json({ success: true, data: { medicines: [] } });
    return;
  }

  const { familyMemberId, isActive } = req.query;
  const filters: { familyMemberId?: string; isActive?: boolean } = {};
  if (typeof familyMemberId === 'string' && familyMemberId) filters.familyMemberId = familyMemberId;
  if (isActive === 'true') filters.isActive = true;
  if (isActive === 'false') filters.isActive = false;

  const [medicines, members, allLogs] = await Promise.all([
    store.findMedicines(ownerIds, filters),
    store.findFamilyMembers(ownerIds),
    store.findDoseLogs(ownerIds),
  ]);

  const insights = computeStockInsights(medicines, members);
  const insightMap = new Map(insights.map((i) => [i.medicineId, i]));
  const memberMap = new Map(members.map((m) => [String(m.id || m._id), m]));

  const enriched = medicines.map((med) => {
    const id = String(med.id || med._id);
    const member = memberMap.get(String(med.familyMemberId));
    const insight = insightMap.get(id);
    const doseLogsCount = allLogs.filter((l) => String(l.medicineId) === id).length;
    return {
      ...med,
      familyMemberName: member?.name || 'Family Member',
      familyMemberRelationship: member?.relationship || '',
      nextScheduledDose: med.isActive ? getNextScheduledDose(med.doseTimes) : null,
      stockInsight: insight,
      doseLogsCount,
    };
  });

  res.json({ success: true, data: { medicines: enriched } });
}

export async function getMedicine(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const ownerIds = await getReadableOwnerIds(req.user!);
  const med = await store.findMedicineById(id);

  if (!med || !ownerIds.includes(String(med.ownerId))) {
    res.status(404).json({ success: false, message: 'Medicine not found.' });
    return;
  }

  const [members, logs, refills] = await Promise.all([
    store.findFamilyMembers([String(med.ownerId)]),
    store.findDoseLogs([String(med.ownerId)], { medicineId: id }),
    store.findRefillHistory([String(med.ownerId)]),
  ]);

  const [insight] = computeStockInsights([med], members);
  const member = members.find((m) => String(m.id || m._id) === String(med.familyMemberId));

  res.json({
    success: true,
    data: {
      medicine: {
        ...med,
        familyMemberName: member?.name || 'Family Member',
        nextScheduledDose: med.isActive ? getNextScheduledDose(med.doseTimes) : null,
        stockInsight: insight,
      },
      doseLogs: logs.slice(0, 30),
      refillHistory: refills.filter((r) => String(r.medicineId) === id),
    },
  });
}

export async function createMedicine(req: Request, res: Response): Promise<void> {
  const {
    familyMemberId,
    medicineName,
    genericName,
    dosage,
    quantityPerDose,
    medicineType,
    instructions,
    frequency,
    doseTimes,
    startDate,
    endDate,
    totalStock,
    remainingStock,
    lowStockThreshold,
    notes,
  } = req.body;

  const member = await store.findFamilyMemberById(familyMemberId);
  if (!member || member.isArchived || String(member.ownerId) !== req.user!.id) {
    res.status(404).json({ success: false, message: 'Selected family member does not exist in your household.' });
    return;
  }

  if (endDate && new Date(endDate) < new Date(startDate)) {
    res.status(400).json({ success: false, message: 'End date cannot be earlier than start date.' });
    return;
  }

  const initialTotal = Number(totalStock);
  const initialRemaining = remainingStock !== undefined ? Number(remainingStock) : initialTotal;

  const created = await store.createMedicine({
    ownerId: req.user!.id,
    familyMemberId,
    medicineName: String(medicineName).trim(),
    genericName: genericName ? String(genericName).trim() : '',
    dosage: String(dosage).trim(),
    quantityPerDose: Number(quantityPerDose || 1),
    medicineType,
    instructions: instructions ? String(instructions).trim() : '',
    frequency: String(frequency).trim(),
    doseTimes: [...new Set((doseTimes as string[]).map((t) => String(t).trim()))].sort(),
    startDate: new Date(startDate),
    endDate: endDate ? new Date(endDate) : null,
    totalStock: initialTotal,
    remainingStock: initialRemaining,
    lowStockThreshold: Number(lowStockThreshold ?? 5),
    notes: notes ? String(notes).trim() : '',
    isActive: true,
  });

  await store.createAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'MEDICINE_CREATED',
    entityType: 'Medicine',
    entityId: created.id,
    summary: `Added ${created.medicineName} (${created.dosage}) for ${member.name}.`,
  });

  res.status(201).json({
    success: true,
    message: 'Medicine added successfully.',
    data: { medicine: created },
  });
}

export async function updateMedicine(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const existing = await store.findMedicineById(id);
  if (!existing || String(existing.ownerId) !== req.user!.id) {
    res.status(404).json({ success: false, message: 'Medicine not found.' });
    return;
  }

  const allowedFields = [
    'familyMemberId',
    'medicineName',
    'genericName',
    'dosage',
    'quantityPerDose',
    'medicineType',
    'instructions',
    'frequency',
    'doseTimes',
    'startDate',
    'endDate',
    'totalStock',
    'remainingStock',
    'lowStockThreshold',
    'notes',
    'isActive',
  ];

  const updates: Record<string, any> = {};
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  }

  if (updates.familyMemberId) {
    const member = await store.findFamilyMemberById(updates.familyMemberId);
    if (!member || member.isArchived || String(member.ownerId) !== req.user!.id) {
      res.status(404).json({ success: false, message: 'Selected family member not found.' });
      return;
    }
  }
  if (Array.isArray(updates.doseTimes)) {
    updates.doseTimes = [...new Set(updates.doseTimes.map((t: string) => String(t).trim()))].sort();
  }
  if (updates.endDate === '') updates.endDate = null;

  const effectiveStart = updates.startDate ? new Date(updates.startDate) : new Date(existing.startDate);
  const effectiveEnd =
    updates.endDate === null
      ? null
      : updates.endDate
      ? new Date(updates.endDate)
      : existing.endDate
      ? new Date(existing.endDate)
      : null;

  if (effectiveEnd && effectiveEnd < effectiveStart) {
    res.status(400).json({ success: false, message: 'End date cannot be earlier than start date.' });
    return;
  }

  const updated = await store.updateMedicineById(id, updates);

  await store.createAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'MEDICINE_UPDATED',
    entityType: 'Medicine',
    entityId: id,
    summary: `Updated prescription details for ${updated.medicineName}.`,
  });

  res.json({ success: true, message: 'Medicine updated successfully.', data: { medicine: updated } });
}

export async function deleteMedicine(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const mode = req.query.mode === 'archive' ? 'archive' : 'delete';
  const existing = await store.findMedicineById(id);
  if (!existing || String(existing.ownerId) !== req.user!.id) {
    res.status(404).json({ success: false, message: 'Medicine not found.' });
    return;
  }

  const logCount = await store.getMedicineDoseLogCount(id);

  if (mode === 'archive') {
    await store.archiveMedicineById(id);
    await store.createAuditLog({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'MEDICINE_ARCHIVED',
      entityType: 'Medicine',
      entityId: id,
      summary: `Archived medicine ${existing.medicineName} (preserved ${logCount} historical dose logs).`,
    });
    res.json({
      success: true,
      message: `${existing.medicineName} archived. Historical dose logs preserved.`,
    });
    return;
  }

  await store.deleteMedicineById(id);

  await store.createAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'MEDICINE_DELETED',
    entityType: 'Medicine',
    entityId: id,
    summary: `Deleted medicine ${existing.medicineName}.`,
  });

  res.json({ success: true, message: 'Medicine removed successfully.' });
}

export async function restockMedicine(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const { quantityAdded, notes } = req.body;

  const result = await store.restockMedicineAtomic(id, req.user!.id, Number(quantityAdded), notes || '');
  if (!result) {
    res.status(404).json({ success: false, message: 'Medicine not found.' });
    return;
  }

  await store.createAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'MEDICINE_RESTOCKED',
    entityType: 'Medicine',
    entityId: id,
    summary: `Restocked ${result.medicine.medicineName} (+${quantityAdded} units, total ${result.medicine.remainingStock}).`,
  });

  await store.createNotification({
    userId: req.user!.id,
    type: 'account',
    title: 'Medicine Restocked',
    message: `${result.medicine.medicineName} restocked with +${quantityAdded} units. Current stock: ${result.medicine.remainingStock}.`,
    relatedId: id,
  });

  res.json({
    success: true,
    message: `Restocked ${result.medicine.medicineName} (+${quantityAdded} units).`,
    data: result,
  });
}

export async function getRefillAlerts(req: Request, res: Response): Promise<void> {
  const ownerIds = await getReadableOwnerIds(req.user!);
  if (ownerIds.length === 0) {
    res.json({ success: true, data: { insights: [], refillHistory: [] } });
    return;
  }

  const [medicines, members, refillHistory] = await Promise.all([
    store.findMedicines(ownerIds),
    store.findFamilyMembers(ownerIds),
    store.findRefillHistory(ownerIds),
  ]);

  const insights = computeStockInsights(medicines, members);
  const medMap = new Map(medicines.map((m) => [String(m.id || m._id), m]));
  const memberMap = new Map(members.map((m) => [String(m.id || m._id), m]));

  const enrichedHistory = refillHistory.map((r) => ({
    ...r,
    medicineName: medMap.get(String(r.medicineId))?.medicineName || 'Medicine',
    familyMemberName: memberMap.get(String(r.familyMemberId))?.name || 'Family Member',
  }));

  res.json({
    success: true,
    data: {
      insights,
      refillHistory: enrichedHistory,
    },
  });
}

export async function getMedicineHistory(req: Request, res: Response): Promise<void> {
  const ownerIds = await getReadableOwnerIds(req.user!);
  if (ownerIds.length === 0) {
    res.json({
      success: true,
      data: {
        doseLogs: [],
        refillHistory: [],
        auditLogs: [],
        medicines: [],
        familyMembers: [],
        pagination: { total: 0, page: 1, limit: 25, totalPages: 1 },
      },
    });
    return;
  }

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const defaultStart = formatDateYYYYMMDD(thirtyDaysAgo);
  const defaultEnd = formatDateYYYYMMDD(new Date());

  const startDate =
    typeof req.query.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.startDate)
      ? req.query.startDate
      : defaultStart;
  const endDate =
    typeof req.query.endDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.endDate)
      ? req.query.endDate
      : defaultEnd;
  const medicineId = typeof req.query.medicineId === 'string' && req.query.medicineId ? req.query.medicineId : undefined;
  const familyMemberId =
    typeof req.query.familyMemberId === 'string' && req.query.familyMemberId ? req.query.familyMemberId : undefined;
  const status =
    typeof req.query.status === 'string' && ['taken', 'skipped', 'missed'].includes(req.query.status)
      ? req.query.status
      : undefined;

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));

  const [medicines, members, doseLogs, refillHistory, auditLogs] = await Promise.all([
    store.findMedicines(ownerIds, { includeArchived: true }),
    store.findFamilyMembers(ownerIds, true),
    store.findDoseLogs(ownerIds, { startDate, endDate, medicineId, familyMemberId, status }),
    store.findRefillHistory(ownerIds),
    store.findAuditLogs(
      { actorIds: ownerIds, entityTypes: ['FamilyMember', 'Medicine', 'DoseLog'] },
      80
    ),
  ]);

  const medMap = new Map(medicines.map((m) => [String(m.id || m._id), m]));
  const memberMap = new Map(members.map((m) => [String(m.id || m._id), m]));

  const total = doseLogs.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const pagedLogs = doseLogs.slice((page - 1) * limit, page * limit);

  res.json({
    success: true,
    data: {
      doseLogs: pagedLogs.map((l) => ({
        ...l,
        medicineName: medMap.get(String(l.medicineId))?.medicineName || 'Medicine',
        dosage: medMap.get(String(l.medicineId))?.dosage || '',
        familyMemberName: memberMap.get(String(l.familyMemberId))?.name || 'Family Member',
      })),
      refillHistory: refillHistory
        .filter((r) => {
          if (medicineId && String(r.medicineId) !== medicineId) return false;
          if (familyMemberId && String(r.familyMemberId) !== familyMemberId) return false;
          const refDate = formatDateYYYYMMDD(new Date(r.refilledAt));
          if (typeof req.query.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.startDate) && refDate < startDate) {
            return false;
          }
          if (typeof req.query.endDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.endDate) && refDate > endDate) {
            return false;
          }
          return true;
        })
        .map((r) => ({
          ...r,
          medicineName: medMap.get(String(r.medicineId))?.medicineName || 'Medicine',
          familyMemberName: memberMap.get(String(r.familyMemberId))?.name || 'Family Member',
        })),
      auditLogs,
      medicines: medicines.map((m) => ({
        id: m.id,
        medicineName: m.medicineName,
        dosage: m.dosage,
        familyMemberId: m.familyMemberId,
        isArchived: Boolean(m.isArchived),
      })),
      familyMembers: members.map((m) => ({
        id: m.id,
        name: m.name,
        relationship: m.relationship,
        isArchived: Boolean(m.isArchived),
      })),
      pagination: { total, page, limit, totalPages },
    },
  });
}
