export interface MedicineStockInsight {
  medicineId: string;
  medicineName: string;
  genericName: string;
  dosage: string;
  medicineType: string;
  familyMemberId: string;
  familyMemberName: string;
  remainingStock: number;
  totalStock: number;
  lowStockThreshold: number;
  quantityPerDose: number;
  dailyDosesCount: number;
  averageDailyConsumption: number;
  estimatedDaysRemaining: number | null;
  alertLevel: 'green' | 'yellow' | 'red';
  statusLabel: string;
  recommendationText: string;
  isActive: boolean;
}

export function computeStockInsights(medicines: any[], familyMembers: any[]): MedicineStockInsight[] {
  const memberMap = new Map<string, any>();
  for (const m of familyMembers) {
    memberMap.set(String(m.id || m._id), m);
  }

  return medicines.map((med) => {
    const qtyPerDose = Number(med.quantityPerDose || 1);
    const dailyDosesCount = Array.isArray(med.doseTimes) ? med.doseTimes.length : 1;
    const avgDaily = med.isActive ? Number((qtyPerDose * dailyDosesCount).toFixed(2)) : 0;
    const remaining = Number(med.remainingStock || 0);
    const threshold = Number(med.lowStockThreshold ?? 5);
    const estimatedDays = avgDaily > 0 ? Math.floor(remaining / avgDaily) : null;

    let alertLevel: 'green' | 'yellow' | 'red' = 'green';
    let statusLabel = 'Sufficient Stock';
    let recommendationText =
      estimatedDays !== null
        ? `Approximately ${estimatedDays} day${estimatedDays === 1 ? '' : 's'} of supply remaining.`
        : 'Inactive prescription.';

    if (med.isActive) {
      if (remaining === 0) {
        alertLevel = 'red';
        statusLabel = 'Out of Stock';
        recommendationText = `${med.medicineName} is out of stock. Immediate refill required.`;
      } else if (remaining <= Math.max(1, Math.floor(threshold / 2)) || (estimatedDays !== null && estimatedDays <= 2)) {
        alertLevel = 'red';
        statusLabel = 'Critical Stock';
        recommendationText = `${med.medicineName} — Refill urgently (${estimatedDays ?? 0} day${estimatedDays === 1 ? '' : 's'} left).`;
      } else if (remaining <= threshold || (estimatedDays !== null && estimatedDays <= 5)) {
        alertLevel = 'yellow';
        statusLabel = 'Refill Approaching';
        recommendationText = `${med.medicineName} — Refill recommended in ${estimatedDays ?? 3} day${estimatedDays === 1 ? '' : 's'}.`;
      }
    }

    const member = memberMap.get(String(med.familyMemberId));

    return {
      medicineId: String(med.id || med._id),
      medicineName: med.medicineName,
      genericName: med.genericName || '',
      dosage: med.dosage,
      medicineType: med.medicineType,
      familyMemberId: String(med.familyMemberId),
      familyMemberName: member?.name || 'Family Member',
      remainingStock: remaining,
      totalStock: Number(med.totalStock || remaining),
      lowStockThreshold: threshold,
      quantityPerDose: qtyPerDose,
      dailyDosesCount,
      averageDailyConsumption: avgDaily,
      estimatedDaysRemaining: estimatedDays,
      alertLevel,
      statusLabel,
      recommendationText,
      isActive: Boolean(med.isActive),
    };
  });
}
