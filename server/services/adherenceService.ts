import { buildScheduleForDate, formatDateYYYYMMDD } from './scheduleService.ts';
import { store } from './store.ts';

function enumerateDates(startDateStr: string, endDateStr: string): string[] {
  const dates: string[] = [];
  const current = new Date(`${startDateStr}T00:00:00`);
  const end = new Date(`${endDateStr}T00:00:00`);
  let guard = 0;
  while (current <= end && guard < 120) {
    dates.push(formatDateYYYYMMDD(current));
    current.setDate(current.getDate() + 1);
    guard++;
  }
  return dates;
}

export async function computeAdherenceAnalytics(params: {
  ownerIds: string[];
  startDate: string;
  endDate: string;
  familyMemberId?: string;
}) {
  const { ownerIds, startDate, endDate, familyMemberId } = params;
  const now = new Date();
  const todayStr = formatDateYYYYMMDD(now);

  const [allMembers, allMedicinesIncludingArchived, logs, aggregatedCounts] = await Promise.all([
    store.findFamilyMembers(ownerIds, true),
    store.findMedicines(ownerIds, {
      ...(familyMemberId ? { familyMemberId } : {}),
      includeArchived: true,
    }),
    store.findDoseLogs(ownerIds, { startDate, endDate, familyMemberId }),
    store.aggregateDoseLogsByStatus(ownerIds, startDate, endDate),
  ]);

  const activeMedicines = allMedicinesIncludingArchived.filter((m) => !m.isArchived);
  const activeMembers = allMembers.filter((m) => !m.isArchived);

  const members = familyMemberId
    ? activeMembers.filter((m) => String(m.id || m._id) === String(familyMemberId))
    : activeMembers;
  const memberLookup = familyMemberId
    ? allMembers.filter((m) => String(m.id || m._id) === String(familyMemberId))
    : allMembers;

  // Cap effective end date to today so future scheduled doses are never counted as missed
  const effectiveEnd = endDate > todayStr ? todayStr : endDate;
  const dates = startDate <= effectiveEnd ? enumerateDates(startDate, effectiveEnd) : [];

  let takenCount = 0;
  let missedCount = 0;
  let skippedCount = 0;
  let totalEligibleCount = 0;

  const dailyTrend: Array<{
    date: string;
    label: string;
    taken: number;
    missed: number;
    skipped: number;
    eligible: number;
    adherence: number;
  }> = [];

  const memberStats = new Map<
    string,
    {
      familyMemberId: string;
      name: string;
      relationship: string;
      profileImage: string;
      activeMedicines: number;
      taken: number;
      missed: number;
      skipped: number;
      eligible: number;
      adherence: number;
    }
  >();

  for (const m of members) {
    const id = String(m.id || m._id);
    const activeMeds = activeMedicines.filter((med) => String(med.familyMemberId) === id && med.isActive).length;
    memberStats.set(id, {
      familyMemberId: id,
      name: m.name,
      relationship: m.relationship,
      profileImage: m.profileImage || '',
      activeMedicines: activeMeds,
      taken: 0,
      missed: 0,
      skipped: 0,
      eligible: 0,
      adherence: 100,
    });
  }

  const medStats = new Map<
    string,
    {
      medicineId: string;
      medicineName: string;
      familyMemberId: string;
      familyMemberName: string;
      dosage: string;
      taken: number;
      missed: number;
      skipped: number;
      eligible: number;
      adherence: number;
    }
  >();

  for (const med of allMedicinesIncludingArchived) {
    const id = String(med.id || med._id);
    const m = memberLookup.find((mem) => String(mem.id || mem._id) === String(med.familyMemberId));
    medStats.set(id, {
      medicineId: id,
      medicineName: med.medicineName,
      familyMemberId: String(med.familyMemberId),
      familyMemberName: m?.name || 'Family Member',
      dosage: med.dosage,
      taken: 0,
      missed: 0,
      skipped: 0,
      eligible: 0,
      adherence: 100,
    });
  }

  for (const dateStr of dates) {
    const daySlots = buildScheduleForDate({
      dateStr,
      medicines: activeMedicines,
      familyMembers: members,
      doseLogs: logs,
      now,
    });

    const seenSlotKeys = new Set(daySlots.map((slot) => `${slot.medicineId}__${slot.scheduledTime}`));

    // Only count slots that are no longer strictly future upcoming (>45 min ahead)
    const eligibleSlots = daySlots.filter((slot) => slot.status !== 'upcoming');

    let dayTaken = 0;
    let dayMissed = 0;
    let daySkipped = 0;

    for (const slot of eligibleSlots) {
      totalEligibleCount++;
      const ms = memberStats.get(slot.familyMemberId);
      const mds = medStats.get(slot.medicineId);
      if (ms) ms.eligible++;
      if (mds) mds.eligible++;

      if (slot.status === 'taken') {
        takenCount++;
        dayTaken++;
        if (ms) ms.taken++;
        if (mds) mds.taken++;
      } else if (slot.status === 'skipped') {
        skippedCount++;
        daySkipped++;
        if (ms) ms.skipped++;
        if (mds) mds.skipped++;
      } else if (slot.status === 'missed' || slot.status === 'due') {
        // On past days, unlogged is 'missed'; on today, 'due' means not yet taken (only past due >90m is 'missed')
        if (slot.status === 'missed') {
          missedCount++;
          dayMissed++;
          if (ms) ms.missed++;
          if (mds) mds.missed++;
        } else {
          // 'due' slot right now: don't penalize as missed yet, exclude from denominator until taken/missed
          totalEligibleCount--;
          if (ms) ms.eligible--;
          if (mds) mds.eligible--;
        }
      }
    }

    // Fold in historical dose logs for archived/paused medicines that aren't in active daySlots
    for (const log of logs) {
      if (log.scheduledDate !== dateStr) continue;
      const key = `${String(log.medicineId)}__${log.scheduledTime}`;
      if (seenSlotKeys.has(key)) continue;
      seenSlotKeys.add(key);

      totalEligibleCount++;
      const ms = memberStats.get(String(log.familyMemberId));
      const mds = medStats.get(String(log.medicineId));
      if (ms) ms.eligible++;
      if (mds) mds.eligible++;

      if (log.status === 'taken') {
        takenCount++;
        dayTaken++;
        if (ms) ms.taken++;
        if (mds) mds.taken++;
      } else if (log.status === 'skipped') {
        skippedCount++;
        daySkipped++;
        if (ms) ms.skipped++;
        if (mds) mds.skipped++;
      } else if (log.status === 'missed') {
        missedCount++;
        dayMissed++;
        if (ms) ms.missed++;
        if (mds) mds.missed++;
      }
    }

    const dayEligible = dayTaken + dayMissed + daySkipped;
    const dObj = new Date(`${dateStr}T12:00:00`);
    const label = dObj.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    dailyTrend.push({
      date: dateStr,
      label,
      taken: dayTaken,
      missed: dayMissed,
      skipped: daySkipped,
      eligible: dayEligible,
      adherence: dayEligible > 0 ? Math.round((dayTaken / dayEligible) * 100) : 100,
    });
  }

  for (const ms of memberStats.values()) {
    ms.adherence = ms.eligible > 0 ? Math.round((ms.taken / ms.eligible) * 100) : 100;
  }
  for (const mds of medStats.values()) {
    mds.adherence = mds.eligible > 0 ? Math.round((mds.taken / mds.eligible) * 100) : 100;
  }

  const overallAdherence =
    totalEligibleCount > 0 ? Math.round((takenCount / totalEligibleCount) * 100) : 100;

  return {
    range: { startDate, endDate },
    overallAdherence,
    takenCount,
    missedCount,
    skippedCount,
    totalEligibleCount,
    aggregatedStatusCounts: aggregatedCounts,
    dailyTrend,
    memberAdherence: Array.from(memberStats.values()),
    medicineAdherence: Array.from(medStats.values()).filter(
      (m) => m.eligible > 0 || m.taken > 0 || m.skipped > 0 || m.missed > 0
    ),
    weeklySummaryText:
      totalEligibleCount > 0
        ? `Your family achieved ${overallAdherence}% medication adherence (${takenCount} of ${totalEligibleCount} eligible doses taken).`
        : 'No eligible scheduled doses recorded in this period yet.',
  };
}
