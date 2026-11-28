import { jsPDF } from 'jspdf';

export function exportAdherencePdfReport(params: {
  userName: string;
  startDate: string;
  endDate: string;
  overallAdherence: number;
  takenCount: number;
  missedCount: number;
  skippedCount: number;
  totalEligibleCount: number;
  weeklySummaryText: string;
  memberAdherence: Array<{
    name: string;
    relationship: string;
    adherence: number;
    taken: number;
    eligible: number;
  }>;
  medicineAdherence: Array<{
    medicineName: string;
    familyMemberName: string;
    dosage: string;
    adherence: number;
    taken: number;
    eligible: number;
  }>;
}) {
  const doc = new jsPDF();

  // Header
  doc.setFillColor(10, 22, 40);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.text('MediMate', 16, 16);
  doc.setFontSize(10);
  doc.setTextColor(148, 163, 184);
  doc.text('Smart Family Healthcare — Medication Adherence Report', 16, 24);

  // Meta
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.text(`Prepared for: ${params.userName}`, 16, 46);
  doc.text(`Period: ${params.startDate} to ${params.endDate}`, 16, 53);
  doc.text(`Generated: ${new Date().toLocaleDateString('en-US', { dateStyle: 'medium' })}`, 140, 46);

  // Summary Block
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(16, 61, 178, 28, 3, 3, 'FD');

  doc.setFontSize(13);
  doc.setTextColor(13, 148, 136);
  doc.text(`Overall Adherence: ${params.overallAdherence}%`, 22, 72);
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Taken: ${params.takenCount}   |   Missed: ${params.missedCount}   |   Skipped: ${params.skippedCount}   |   Total Eligible: ${params.totalEligibleCount}`,
    22,
    80
  );
  doc.text(params.weeklySummaryText, 22, 86, { maxWidth: 166 });

  let y = 102;
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('Family Member Breakdown', 16, y);
  y += 7;

  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Member', 16, y);
  doc.text('Relationship', 72, y);
  doc.text('Doses Taken', 124, y);
  doc.text('Adherence', 168, y);
  y += 3;
  doc.line(16, y, 194, y);
  y += 6;

  doc.setTextColor(15, 23, 42);
  for (const m of params.memberAdherence) {
    if (y > 270) {
      doc.addPage();
      y = 20;
    }
    doc.text(m.name, 16, y);
    doc.text(m.relationship, 72, y);
    doc.text(`${m.taken} / ${m.eligible}`, 124, y);
    doc.text(`${m.adherence}%`, 168, y);
    y += 7;
  }

  y += 8;
  if (y > 250) {
    doc.addPage();
    y = 20;
  }
  doc.setFontSize(12);
  doc.text('Medicine Breakdown', 16, y);
  y += 7;

  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Medicine', 16, y);
  doc.text('Member', 76, y);
  doc.text('Doses Taken', 132, y);
  doc.text('Adherence', 168, y);
  y += 3;
  doc.line(16, y, 194, y);
  y += 6;

  doc.setTextColor(15, 23, 42);
  for (const med of params.medicineAdherence) {
    if (y > 270) {
      doc.addPage();
      y = 20;
    }
    doc.text(`${med.medicineName} (${med.dosage})`, 16, y, { maxWidth: 56 });
    doc.text(med.familyMemberName, 76, y);
    doc.text(`${med.taken} / ${med.eligible}`, 132, y);
    doc.text(`${med.adherence}%`, 168, y);
    y += 7;
  }

  doc.save(`MediMate-Adherence-Report-${params.startDate}-to-${params.endDate}.pdf`);
}
