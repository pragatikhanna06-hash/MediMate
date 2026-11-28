import type { Request, Response } from 'express';
import { getReadableOwnerIds } from '../middleware/rbac.ts';
import { store } from '../services/store.ts';
import {
  buildScheduleForDate,
  formatDateYYYYMMDD,
  isMedicineScheduledOnDate,
  timeToMinutes,
} from '../services/scheduleService.ts';
import { computeStockInsights } from '../services/stockService.ts';

export async function getTodaySchedule(req: Request, res: Response): Promise<void> {
  const ownerIds = await getReadableOwnerIds(req.user!);
  const todayStr = formatDateYYYYMMDD(new Date());

  if (ownerIds.length === 0) {
    res.json({ success: true, data: { date: todayStr, schedule: [] } });
    return;
  }

  const [medicines, members, doseLogs] = await Promise.all([
    store.findMedicines(ownerIds, { isActive: true }),
    store.findFamilyMembers(ownerIds),
    store.findDoseLogs(ownerIds, { startDate: todayStr, endDate: todayStr }),
  ]);

  const schedule = buildScheduleForDate({
    dateStr: todayStr,
    medicines,
    familyMembers: members,
    doseLogs,
  });

  res.json({
    success: true,
    data: {
      date: todayStr,
      schedule,
    },
  });
}

export async function getScheduleByRange(req: Request, res: Response): Promise<void> {
  const ownerIds = await getReadableOwnerIds(req.user!);
  const todayStr = formatDateYYYYMMDD(new Date());
  const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : todayStr;
  const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : startDate;
  const familyMemberId = typeof req.query.familyMemberId === 'string' ? req.query.familyMemberId : undefined;

  if (ownerIds.length === 0) {
    res.json({ success: true, data: { days: [] } });
    return;
  }

  const [medicines, members, doseLogs] = await Promise.all([
    store.findMedicines(ownerIds, { isActive: true, familyMemberId }),
    store.findFamilyMembers(ownerIds),
    store.findDoseLogs(ownerIds, { startDate, endDate, familyMemberId }),
  ]);

  const days: Array<{ date: string; doses: any[] }> = [];
  const cur = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  let guard = 0;

  while (cur <= end && guard < 45) {
    const dStr = formatDateYYYYMMDD(cur);
    const doses = buildScheduleForDate({
      dateStr: dStr,
      medicines,
      familyMembers: members,
      doseLogs,
    });
    days.push({ date: dStr, doses });
    cur.setDate(cur.getDate() + 1);
    guard++;
  }

  res.json({ success: true, data: { days } });
}

export async function markDoseTaken(req: Request, res: Response): Promise<void> {
  const medicineId = req.params.id;
  const scheduledDate = req.body.scheduledDate || formatDateYYYYMMDD(new Date());
  const scheduledTime = req.body.scheduledTime;

  const med = await store.findMedicineById(medicineId);
  if (!med || med.isArchived || String(med.ownerId) !== req.user!.id) {
    res.status(404).json({ success: false, message: 'Medicine not found in your household.' });
    return;
  }

  if (!isMedicineScheduledOnDate(med, scheduledDate)) {
    res.status(400).json({
      success: false,
      message: `${med.medicineName} is paused or not scheduled for ${scheduledDate}.`,
    });
    return;
  }

  if (!Array.isArray(med.doseTimes) || !med.doseTimes.includes(scheduledTime)) {
    res.status(400).json({
      success: false,
      message: `${scheduledTime} is not a configured schedule time for ${med.medicineName}.`,
    });
    return;
  }

  const result = await store.recordDoseTakenAtomic({
    ownerId: req.user!.id,
    medicineId,
    scheduledDate,
    scheduledTime,
  });

  if (!result) {
    res.status(404).json({ success: false, message: 'Medicine not found in your household.' });
    return;
  }

  if (result.duplicate) {
    res.status(409).json({
      success: false,
      message: 'This scheduled dose has already been logged.',
      data: result,
    });
    return;
  }

  if (result.insufficientStock) {
    res.status(400).json({
      success: false,
      message: `Insufficient stock for ${result.medicine.medicineName}. Please restock before logging this dose.`,
    });
    return;
  }

  const members = await store.findFamilyMembers([req.user!.id]);
  const [insight] = computeStockInsights([result.medicine], members);

  if (insight && (insight.alertLevel === 'red' || insight.alertLevel === 'yellow')) {
    await store.createNotification({
      userId: req.user!.id,
      type: insight.alertLevel === 'red' ? 'critical_refill' : 'low_stock',
      title: insight.alertLevel === 'red' ? 'Critical Refill Alert' : 'Low Stock Alert',
      message: insight.recommendationText,
      relatedId: medicineId,
    });
  }

  await store.createAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'DOSE_TAKEN',
    entityType: 'DoseLog',
    entityId: result.doseLog.id,
    summary: `Marked ${result.medicine.medicineName} (${scheduledTime}) as taken. Remaining stock: ${result.medicine.remainingStock}.`,
  });

  res.status(201).json({
    success: true,
    message: `${result.medicine.medicineName} marked as taken.`,
    data: {
      doseLog: result.doseLog,
      medicine: result.medicine,
      stockInsight: insight,
    },
  });
}

export async function markDoseSkipped(req: Request, res: Response): Promise<void> {
  const medicineId = req.params.id;
  const scheduledDate = req.body.scheduledDate || formatDateYYYYMMDD(new Date());
  const scheduledTime = req.body.scheduledTime;

  const med = await store.findMedicineById(medicineId);
  if (!med || med.isArchived || String(med.ownerId) !== req.user!.id) {
    res.status(404).json({ success: false, message: 'Medicine not found in your household.' });
    return;
  }

  if (!isMedicineScheduledOnDate(med, scheduledDate)) {
    res.status(400).json({
      success: false,
      message: `${med.medicineName} is paused or not scheduled for ${scheduledDate}.`,
    });
    return;
  }

  if (!Array.isArray(med.doseTimes) || !med.doseTimes.includes(scheduledTime)) {
    res.status(400).json({
      success: false,
      message: `${scheduledTime} is not a configured schedule time for ${med.medicineName}.`,
    });
    return;
  }

  const result = await store.recordDoseSkippedAtomic({
    ownerId: req.user!.id,
    medicineId,
    scheduledDate,
    scheduledTime,
  });

  if (!result) {
    res.status(404).json({ success: false, message: 'Medicine not found in your household.' });
    return;
  }

  if (result.duplicate) {
    res.status(409).json({
      success: false,
      message: 'This scheduled dose has already been logged.',
    });
    return;
  }

  await store.createAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'DOSE_SKIPPED',
    entityType: 'DoseLog',
    entityId: result.doseLog.id,
    summary: `Marked ${result.medicine.medicineName} (${scheduledTime}) as skipped (stock unchanged).`,
  });

  res.status(201).json({
    success: true,
    message: `${result.medicine.medicineName} marked as skipped.`,
    data: { doseLog: result.doseLog },
  });
}

export async function markDoseMissed(req: Request, res: Response): Promise<void> {
  const medicineId = req.params.id;
  const now = new Date();
  const todayStr = formatDateYYYYMMDD(now);
  const scheduledDate = req.body.scheduledDate || todayStr;
  const scheduledTime = req.body.scheduledTime;

  const med = await store.findMedicineById(medicineId);
  if (!med || med.isArchived || String(med.ownerId) !== req.user!.id) {
    res.status(404).json({ success: false, message: 'Medicine not found in your household.' });
    return;
  }

  if (!isMedicineScheduledOnDate(med, scheduledDate)) {
    res.status(400).json({
      success: false,
      message: `${med.medicineName} is paused or not scheduled for ${scheduledDate}.`,
    });
    return;
  }

  if (!Array.isArray(med.doseTimes) || !med.doseTimes.includes(scheduledTime)) {
    res.status(400).json({
      success: false,
      message: `${scheduledTime} is not a configured schedule time for ${med.medicineName}.`,
    });
    return;
  }

  // Only allow marking missed if the dose date is in the past or the scheduled time today has passed
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  if (scheduledDate > todayStr || (scheduledDate === todayStr && timeToMinutes(scheduledTime) > nowMinutes)) {
    res.status(400).json({
      success: false,
      message: 'Future scheduled doses cannot be marked as missed.',
    });
    return;
  }

  const result = await store.recordDoseMissedAtomic({
    ownerId: req.user!.id,
    medicineId,
    scheduledDate,
    scheduledTime,
  });

  if (!result) {
    res.status(404).json({ success: false, message: 'Medicine not found in your household.' });
    return;
  }

  if (result.duplicate) {
    res.status(409).json({
      success: false,
      message: 'This scheduled dose has already been logged.',
    });
    return;
  }

  await store.createNotification({
    userId: req.user!.id,
    type: 'missed_dose',
    title: 'Missed Dose Recorded',
    message: `${result.medicine.medicineName} scheduled for ${scheduledTime} on ${scheduledDate} was marked as missed.`,
    relatedId: medicineId,
  });

  await store.createAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'DOSE_MISSED',
    entityType: 'DoseLog',
    entityId: result.doseLog.id,
    summary: `Marked ${result.medicine.medicineName} (${scheduledDate} ${scheduledTime}) as missed.`,
  });

  res.status(201).json({
    success: true,
    message: `${result.medicine.medicineName} marked as missed.`,
    data: { doseLog: result.doseLog },
  });
}

export async function correctDoseLog(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const { status, correctionNote } = req.body;

  const result = await store.correctDoseLogAtomic({
    logId: id,
    ownerId: req.user!.id,
    nextStatus: status,
    correctionNote: correctionNote || '',
  });

  if (!result) {
    res.status(404).json({ success: false, message: 'Dose log entry not found.' });
    return;
  }

  if (result.insufficientStock) {
    res.status(400).json({
      success: false,
      message: `Insufficient stock for ${result.medicine.medicineName} to change this entry to Taken.`,
    });
    return;
  }

  await store.createAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'DOSE_LOG_CORRECTED',
    entityType: 'DoseLog',
    entityId: id,
    summary: `Corrected ${result.medicine.medicineName} (${result.doseLog.scheduledDate} ${result.doseLog.scheduledTime}) from ${result.previousStatus} to ${status}.${correctionNote ? ` Note: ${correctionNote}` : ''}`,
  });

  res.json({
    success: true,
    message: 'Dose entry updated with audit record.',
    data: result,
  });
}

export async function cancelMedicineSchedule(req: Request, res: Response): Promise<void> {
  const medicineId = req.params.id;
  const existing = await store.findMedicineById(medicineId);
  if (!existing || String(existing.ownerId) !== req.user!.id) {
    res.status(404).json({ success: false, message: 'Medicine schedule not found.' });
    return;
  }

  const updated = await store.updateMedicineById(medicineId, { isActive: false });

  await store.createAuditLog({
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorRole: req.user!.role,
    action: 'SCHEDULE_CANCELLED',
    entityType: 'Medicine',
    entityId: medicineId,
    summary: `Cancelled future schedule for ${existing.medicineName} while preserving completed dose history.`,
  });

  res.json({
    success: true,
    message: `Future doses for ${existing.medicineName} cancelled. Past dose history preserved.`,
    data: { medicine: updated },
  });
}
