import type { Request, Response } from 'express';
import { getReadableOwnerIds } from '../middleware/rbac.ts';
import { store } from '../services/store.ts';
import { computeAdherenceAnalytics } from '../services/adherenceService.ts';
import { buildScheduleForDate, formatDateYYYYMMDD } from '../services/scheduleService.ts';
import { computeStockInsights } from '../services/stockService.ts';

export async function getOverview(req: Request, res: Response): Promise<void> {
  const ownerIds = await getReadableOwnerIds(req.user!);
  const now = new Date();
  const todayStr = formatDateYYYYMMDD(now);
  const sevenDaysAgo = new Date(now);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  const startDate = formatDateYYYYMMDD(sevenDaysAgo);

  if (ownerIds.length === 0) {
    res.json({
      success: true,
      data: {
        stats: {
          totalFamilyMembers: 0,
          activeMedicines: 0,
          todayScheduledDoses: 0,
          dosesTakenToday: 0,
          pendingDosesToday: 0,
          missedDosesToday: 0,
          lowStockMedicines: 0,
          weeklyAdherenceRate: 100,
          linkedPatientsCount: 0,
        },
        charts: {
          weeklyAdherence: [],
          dailyTakenVsMissed: [],
          stockOverview: [],
          memberAdherence: [],
        },
        upcomingDoses: [],
        missedDoses: [],
        lowStockAlerts: [],
        linkedPatients: [],
      },
    });
    return;
  }

  const [members, medicines, todayLogs, analytics] = await Promise.all([
    store.findFamilyMembers(ownerIds),
    store.findMedicines(ownerIds),
    store.findDoseLogs(ownerIds, { startDate: todayStr, endDate: todayStr }),
    computeAdherenceAnalytics({ ownerIds, startDate, endDate: todayStr }),
  ]);

  const activeMedicinesList = medicines.filter((m) => m.isActive);
  const todaySchedule = buildScheduleForDate({
    dateStr: todayStr,
    medicines: activeMedicinesList,
    familyMembers: members,
    doseLogs: todayLogs,
    now,
  });

  const stockInsights = computeStockInsights(activeMedicinesList, members);
  const lowStockAlerts = stockInsights.filter((s) => s.alertLevel === 'yellow' || s.alertLevel === 'red');

  const dosesTakenToday = todaySchedule.filter((d) => d.status === 'taken').length;
  const pendingDosesToday = todaySchedule.filter((d) => d.status === 'due' || d.status === 'upcoming').length;
  const missedDosesList = todaySchedule.filter((d) => d.status === 'missed');

  let linkedPatients: any[] = [];
  if (req.user!.role === 'caregiver') {
    const connections = await store.findCaregiverConnections({ caregiverId: req.user!.id, status: 'active' });
    linkedPatients = await Promise.all(
      connections.map(async (conn) => {
        const patient = await store.findUserById(conn.patientId);
        const pMembers = members.filter((m) => String(m.ownerId) === String(conn.patientId));
        const pMeds = activeMedicinesList.filter((m) => String(m.ownerId) === String(conn.patientId));
        const pToday = todaySchedule.filter((d) => String(d.ownerId) === String(conn.patientId));
        return {
          connectionId: conn.id,
          patientId: conn.patientId,
          patientName: patient?.name || 'Patient',
          patientEmail: patient?.email || '',
          relationshipLabel: conn.relationshipLabel,
          familyMembersCount: pMembers.length,
          activeMedicinesCount: pMeds.length,
          todayTaken: pToday.filter((d) => d.status === 'taken').length,
          todayTotal: pToday.length,
          missedToday: pToday.filter((d) => d.status === 'missed').length,
        };
      })
    );
  }

  res.json({
    success: true,
    data: {
      stats: {
        totalFamilyMembers: members.length,
        activeMedicines: activeMedicinesList.length,
        todayScheduledDoses: todaySchedule.length,
        dosesTakenToday,
        pendingDosesToday,
        missedDosesToday: missedDosesList.length,
        lowStockMedicines: lowStockAlerts.length,
        weeklyAdherenceRate: analytics.overallAdherence,
        linkedPatientsCount: linkedPatients.length,
      },
      charts: {
        weeklyAdherence: analytics.dailyTrend.map((d) => ({
          label: d.label.split(',')[0],
          date: d.date,
          adherence: d.adherence,
        })),
        dailyTakenVsMissed: analytics.dailyTrend.map((d) => ({
          label: d.label.split(',')[0],
          taken: d.taken,
          missed: d.missed,
          skipped: d.skipped,
        })),
        stockOverview: stockInsights.slice(0, 8).map((s) => ({
          name: s.medicineName,
          remaining: s.remainingStock,
          threshold: s.lowStockThreshold,
          daysLeft: s.estimatedDaysRemaining ?? 0,
          alertLevel: s.alertLevel,
        })),
        memberAdherence: analytics.memberAdherence.map((m) => ({
          name: m.name,
          adherence: m.adherence,
          taken: m.taken,
          missed: m.missed,
        })),
      },
      upcomingDoses: todaySchedule.filter((d) => d.status === 'due' || d.status === 'upcoming').slice(0, 6),
      missedDoses: missedDosesList.slice(0, 6),
      lowStockAlerts: lowStockAlerts.slice(0, 5),
      linkedPatients,
      weeklySummaryText: analytics.weeklySummaryText,
    },
  });
}

export async function getWeeklyAnalytics(req: Request, res: Response): Promise<void> {
  const ownerIds = await getReadableOwnerIds(req.user!);
  const now = new Date();
  const todayStr = formatDateYYYYMMDD(now);
  const defaultStart = new Date(now);
  defaultStart.setDate(defaultStart.getDate() - 6);

  const startDate =
    typeof req.query.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.startDate)
      ? req.query.startDate
      : formatDateYYYYMMDD(defaultStart);
  const endDate =
    typeof req.query.endDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.endDate)
      ? req.query.endDate
      : todayStr;
  const familyMemberId = typeof req.query.familyMemberId === 'string' ? req.query.familyMemberId : undefined;

  if (ownerIds.length === 0) {
    res.json({
      success: true,
      data: {
        range: { startDate, endDate },
        overallAdherence: 100,
        takenCount: 0,
        missedCount: 0,
        skippedCount: 0,
        totalEligibleCount: 0,
        dailyTrend: [],
        memberAdherence: [],
        medicineAdherence: [],
        weeklySummaryText: 'No linked patient data yet.',
      },
    });
    return;
  }

  const report = await computeAdherenceAnalytics({ ownerIds, startDate, endDate, familyMemberId });
  res.json({ success: true, data: report });
}

export async function getMemberAnalytics(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const ownerIds = await getReadableOwnerIds(req.user!);
  const member = await store.findFamilyMemberById(id);

  if (!member || !ownerIds.includes(String(member.ownerId))) {
    res.status(404).json({ success: false, message: 'Family member not found.' });
    return;
  }

  const now = new Date();
  const todayStr = formatDateYYYYMMDD(now);
  const start = new Date(now);
  start.setDate(start.getDate() - 6);

  const report = await computeAdherenceAnalytics({
    ownerIds: [String(member.ownerId)],
    startDate: formatDateYYYYMMDD(start),
    endDate: todayStr,
    familyMemberId: id,
  });

  res.json({ success: true, data: report });
}
