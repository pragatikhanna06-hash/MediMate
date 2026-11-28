export function formatDateYYYYMMDD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getPeriodForTime(timeStr: string): 'Morning' | 'Afternoon' | 'Evening' | 'Night' {
  const [hStr] = timeStr.split(':');
  const hour = Number(hStr);
  if (hour >= 5 && hour < 12) return 'Morning';
  if (hour >= 12 && hour < 17) return 'Afternoon';
  if (hour >= 17 && hour < 21) return 'Evening';
  return 'Night';
}

export function timeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function isMedicineScheduledOnDate(med: any, dateStr: string): boolean {
  if (!med.isActive) return false;
  const startStr = formatDateYYYYMMDD(new Date(med.startDate));
  if (dateStr < startStr) return false;
  if (med.endDate) {
    const endStr = formatDateYYYYMMDD(new Date(med.endDate));
    if (dateStr > endStr) return false;
  }
  return true;
}

export interface ScheduledDoseItem {
  slotId: string; // `${medicineId}__${date}__${time}`
  medicineId: string;
  ownerId: string;
  familyMemberId: string;
  familyMemberName: string;
  familyMemberAvatar: string;
  medicineName: string;
  genericName: string;
  dosage: string;
  quantityPerDose: number;
  medicineType: string;
  instructions: string;
  remainingStock: number;
  lowStockThreshold: number;
  scheduledDate: string;
  scheduledTime: string;
  period: 'Morning' | 'Afternoon' | 'Evening' | 'Night';
  status: 'upcoming' | 'due' | 'taken' | 'missed' | 'skipped';
  takenAt: string | null;
  doseLogId: string | null;
}

export function buildScheduleForDate(params: {
  dateStr: string;
  medicines: any[];
  familyMembers: any[];
  doseLogs: any[];
  now?: Date;
}): ScheduledDoseItem[] {
  const { dateStr, medicines, familyMembers, doseLogs, now = new Date() } = params;
  const todayStr = formatDateYYYYMMDD(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const memberMap = new Map<string, any>();
  for (const m of familyMembers) {
    memberMap.set(String(m.id || m._id), m);
  }

  const logMap = new Map<string, any>();
  for (const log of doseLogs) {
    if (log.scheduledDate === dateStr) {
      logMap.set(`${String(log.medicineId)}__${log.scheduledTime}`, log);
    }
  }

  const items: ScheduledDoseItem[] = [];

  for (const med of medicines) {
    if (!isMedicineScheduledOnDate(med, dateStr)) continue;
    const medId = String(med.id || med._id);
    const member = memberMap.get(String(med.familyMemberId));
    const times: string[] = Array.isArray(med.doseTimes) ? med.doseTimes : [];

    for (const time of times) {
      const log = logMap.get(`${medId}__${time}`);
      let status: ScheduledDoseItem['status'] = 'upcoming';

      if (log) {
        status = log.status;
      } else if (dateStr < todayStr) {
        status = 'missed';
      } else if (dateStr === todayStr) {
        const slotMin = timeToMinutes(time);
        if (nowMinutes - slotMin > 90) {
          status = 'missed';
        } else if (nowMinutes >= slotMin - 45) {
          status = 'due';
        } else {
          status = 'upcoming';
        }
      } else {
        status = 'upcoming';
      }

      items.push({
        slotId: `${medId}__${dateStr}__${time}`,
        medicineId: medId,
        ownerId: String(med.ownerId),
        familyMemberId: String(med.familyMemberId),
        familyMemberName: member?.name || 'Family Member',
        familyMemberAvatar: member?.profileImage || '',
        medicineName: med.medicineName,
        genericName: med.genericName || '',
        dosage: med.dosage,
        quantityPerDose: Number(med.quantityPerDose || 1),
        medicineType: med.medicineType,
        instructions: med.instructions || 'Take as prescribed',
        remainingStock: Number(med.remainingStock),
        lowStockThreshold: Number(med.lowStockThreshold),
        scheduledDate: dateStr,
        scheduledTime: time,
        period: getPeriodForTime(time),
        status,
        takenAt: log?.takenAt ? new Date(log.takenAt).toISOString() : null,
        doseLogId: log ? String(log.id || log._id) : null,
      });
    }
  }

  items.sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
  return items;
}
