import bcrypt from 'bcryptjs';
import { env } from '../config/env.ts';
import { store } from '../services/store.ts';
import { formatDateYYYYMMDD } from '../services/scheduleService.ts';
import { isMongoConnected } from '../config/db.ts';
import { DoseLogModel } from '../models/DoseLog.ts';
import { loadLocalStore, persistLocalStoreSync, generateObjectId } from '../config/localStore.ts';

export async function seedDemoDataset(options: { force?: boolean } = {}): Promise<{ seeded: boolean; reason: string }> {
  if (env.isProduction && !options.force) {
    return { seeded: false, reason: 'Auto-seeding skipped in production.' };
  }

  const userCount = await store.countUsers();
  if (userCount > 0 && !options.force) {
    return { seeded: false, reason: 'Database already populated.' };
  }

  const demoPass = env.demoUserPassword || 'MediMate@2026';
  const passwordHash = await bcrypt.hash(demoPass, 12);

  // Seed Admin only if ADMIN_SEED_PASSWORD is explicitly configured in environment
  if (env.adminSeedPassword) {
    const existingAdmin = await store.findUserByEmail('admin@medimate.demo');
    if (!existingAdmin) {
      const adminHash = await bcrypt.hash(env.adminSeedPassword, 12);
      await store.createUser({
        name: 'Dr. Siddharth Verma',
        email: 'admin@medimate.demo',
        phone: '+91 98100 00001',
        password: adminHash,
        role: 'admin',
        isActive: true,
      });
    }
  }

  let patient = await store.findUserByEmail('maya@medimate.demo');
  if (!patient) {
    patient = await store.createUser({
      name: 'Maya Sharma',
      email: 'maya@medimate.demo',
      phone: '+91 98201 44120',
      password: passwordHash,
      role: 'patient',
      profileImage: '/src/assets/images/avatar_patient_maya_1795860260235.jpg',
      isActive: true,
      preferences: {
        theme: 'dark',
        browserNotifications: true,
        lowStockAlerts: true,
        doseReminders: true,
      },
    });
  }

  let caregiver1 = await store.findUserByEmail('ananya@medimate.demo');
  if (!caregiver1) {
    caregiver1 = await store.createUser({
      name: 'Ananya Rao',
      email: 'ananya@medimate.demo',
      phone: '+91 98450 88210',
      password: passwordHash,
      role: 'caregiver',
      profileImage: '/src/assets/images/avatar_caregiver_ananya_1795860261670.jpg',
      isActive: true,
    });
  }

  let caregiver2 = await store.findUserByEmail('vikram@medimate.demo');
  if (!caregiver2) {
    caregiver2 = await store.createUser({
      name: 'Vikram Nair',
      email: 'vikram@medimate.demo',
      phone: '+91 98112 77340',
      password: passwordHash,
      role: 'caregiver',
      isActive: true,
    });
  }

  // Caregiver connection & pending invitation
  await store.upsertCaregiverConnection(patient.id, caregiver1.id, 'Primary Family Caregiver');
  const existingInvites = await store.findCaregiverInvitations({
    patientId: patient.id,
    caregiverEmail: caregiver2.email,
  });
  if (existingInvites.length === 0) {
    await store.createCaregiverInvitation({
      patientId: patient.id,
      caregiverEmail: caregiver2.email,
      caregiverId: caregiver2.id,
      relationshipLabel: 'Secondary Caregiver (Brother)',
    });
  }

  // Family Members (3)
  const existingMembers = await store.findFamilyMembers([patient.id]);
  if (existingMembers.length === 0) {
    const mayaMember = await store.createFamilyMember({
      ownerId: patient.id,
      name: 'Maya Sharma',
      age: 36,
      relationship: 'Self',
      gender: 'Female',
      profileImage: '/src/assets/images/avatar_patient_maya_1795860260235.jpg',
      notes: 'Hypothyroidism maintenance and daily Vitamin D supplementation.',
      emergencyContact: { name: 'Ananya Rao', phone: '+91 98450 88210', relation: 'Sister / Caregiver' },
      healthInfo: { bloodGroup: 'O+', allergies: 'Penicillin', conditions: 'Hypothyroidism' },
    });

    const rajeshMember = await store.createFamilyMember({
      ownerId: patient.id,
      name: 'Rajesh Sharma',
      age: 68,
      relationship: 'Father',
      gender: 'Male',
      profileImage: '/src/assets/images/avatar_senior_rajesh_1795860260880.jpg',
      notes: 'Monitor morning fasting blood glucose and evening blood pressure readings.',
      emergencyContact: { name: 'Maya Sharma', phone: '+91 98201 44120', relation: 'Daughter' },
      healthInfo: { bloodGroup: 'B+', allergies: 'Sulfa drugs', conditions: 'Hypertension, Type 2 Diabetes' },
    });

    const aaravMember = await store.createFamilyMember({
      ownerId: patient.id,
      name: 'Aarav Sharma',
      age: 9,
      relationship: 'Son',
      gender: 'Male',
      profileImage: '/src/assets/images/avatar_child_aarav_1795860260787.jpg',
      notes: 'Evening pediatric chewable tablet for seasonal allergy control.',
      emergencyContact: { name: 'Maya Sharma', phone: '+91 98201 44120', relation: 'Mother' },
      healthInfo: { bloodGroup: 'O+', allergies: 'Dust mites', conditions: 'Seasonal Allergic Rhinitis' },
    });

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 14);

    // Medicines (6)
    const med1 = await store.createMedicine({
      ownerId: patient.id,
      familyMemberId: mayaMember.id,
      medicineName: 'Levothyroxine',
      genericName: 'Levothyroxine Sodium',
      dosage: '50 mcg',
      quantityPerDose: 1,
      medicineType: 'Tablet',
      instructions: 'Take on an empty stomach 30 minutes before breakfast',
      frequency: 'Once Daily',
      doseTimes: ['07:00'],
      startDate,
      totalStock: 30,
      remainingStock: 18,
      lowStockThreshold: 6,
      notes: 'Keep away from calcium or iron supplements for 4 hours.',
      isActive: true,
    });

    const med2 = await store.createMedicine({
      ownerId: patient.id,
      familyMemberId: mayaMember.id,
      medicineName: 'Vitamin D3',
      genericName: 'Cholecalciferol',
      dosage: '2000 IU',
      quantityPerDose: 1,
      medicineType: 'Capsule',
      instructions: 'Take after breakfast with water',
      frequency: 'Once Daily',
      doseTimes: ['09:00'],
      startDate,
      totalStock: 30,
      remainingStock: 21,
      lowStockThreshold: 5,
      isActive: true,
    });

    const med3 = await store.createMedicine({
      ownerId: patient.id,
      familyMemberId: rajeshMember.id,
      medicineName: 'Metformin XR',
      genericName: 'Metformin Hydrochloride',
      dosage: '500 mg',
      quantityPerDose: 1,
      medicineType: 'Tablet',
      instructions: 'Take immediately after morning and evening meals',
      frequency: 'Twice Daily',
      doseTimes: ['08:30', '20:30'],
      startDate,
      totalStock: 60,
      remainingStock: 26,
      lowStockThreshold: 10,
      isActive: true,
    });

    const med4 = await store.createMedicine({
      ownerId: patient.id,
      familyMemberId: rajeshMember.id,
      medicineName: 'Amlodipine',
      genericName: 'Amlodipine Besylate',
      dosage: '5 mg',
      quantityPerDose: 1,
      medicineType: 'Tablet',
      instructions: 'Take once daily at the same time every morning',
      frequency: 'Once Daily',
      doseTimes: ['09:30'],
      startDate,
      totalStock: 30,
      remainingStock: 4,
      lowStockThreshold: 7,
      notes: 'Refill approaching — blood pressure maintenance.',
      isActive: true,
    });

    const med5 = await store.createMedicine({
      ownerId: patient.id,
      familyMemberId: rajeshMember.id,
      medicineName: 'Atorvastatin',
      genericName: 'Atorvastatin Calcium',
      dosage: '20 mg',
      quantityPerDose: 1,
      medicineType: 'Tablet',
      instructions: 'Take at bedtime',
      frequency: 'Once Daily',
      doseTimes: ['22:00'],
      startDate,
      totalStock: 30,
      remainingStock: 2,
      lowStockThreshold: 6,
      notes: 'Critical low stock — schedule pharmacy refill.',
      isActive: true,
    });

    const med6 = await store.createMedicine({
      ownerId: patient.id,
      familyMemberId: aaravMember.id,
      medicineName: 'Montelukast Chewable',
      genericName: 'Montelukast Sodium',
      dosage: '5 mg',
      quantityPerDose: 1,
      medicineType: 'Tablet',
      instructions: 'Chew 1 tablet in the evening',
      frequency: 'Once Daily',
      doseTimes: ['19:00'],
      startDate,
      totalStock: 30,
      remainingStock: 14,
      lowStockThreshold: 5,
      isActive: true,
    });

    // Seed historical dose logs for past 6 days (realistic ~90% adherence)
    const allMeds = [med1, med2, med3, med4, med5, med6];
    const now = new Date();
    const logsToCreate: any[] = [];

    for (let offset = 6; offset >= 1; offset--) {
      const d = new Date(now);
      d.setDate(d.getDate() - offset);
      const dateStr = formatDateYYYYMMDD(d);

      for (const med of allMeds) {
        for (const time of med.doseTimes) {
          // Make 1 slot missed on offset 4 and 1 skipped on offset 2 for realistic analytics
          let status: 'taken' | 'missed' | 'skipped' = 'taken';
          if (offset === 4 && med.id === med5.id) {
            status = 'missed';
          } else if (offset === 2 && med.id === med2.id) {
            status = 'skipped';
          } else if (offset === 5 && med.id === med3.id && time === '20:30') {
            status = 'missed';
          }

          const [hh, mm] = time.split(':').map(Number);
          const takenDate = new Date(d);
          takenDate.setHours(hh, mm + 5, 0, 0);

          logsToCreate.push({
            ownerId: patient.id,
            familyMemberId: med.familyMemberId,
            medicineId: med.id,
            scheduledDate: dateStr,
            scheduledTime: time,
            status,
            takenAt: status === 'taken' ? takenDate.toISOString() : null,
            quantityDeducted: status === 'taken' ? 1 : 0,
            createdAt: takenDate.toISOString(),
            updatedAt: takenDate.toISOString(),
          });
        }
      }
    }

    // Also mark today's 07:00 Levothyroxine as already taken for immediate positive progress
    const todayStr = formatDateYYYYMMDD(now);
    logsToCreate.push({
      ownerId: patient.id,
      familyMemberId: med1.familyMemberId,
      medicineId: med1.id,
      scheduledDate: todayStr,
      scheduledTime: '07:00',
      status: 'taken',
      takenAt: new Date().toISOString(),
      quantityDeducted: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    if (isMongoConnected()) {
      await DoseLogModel.insertMany(logsToCreate, { ordered: false }).catch(() => {});
    } else {
      const localDb = loadLocalStore();
      for (const l of logsToCreate) {
        localDb.doseLogs.push({ _id: generateObjectId(), ...l });
      }
      localDb.refillHistory.push({
        _id: generateObjectId(),
        ownerId: patient.id,
        medicineId: med3.id,
        familyMemberId: rajeshMember.id,
        quantityAdded: 30,
        previousStock: 10,
        newStock: 40,
        notes: 'Monthly pharmacy pickup',
        refilledAt: new Date(Date.now() - 8 * 86400000).toISOString(),
        createdAt: new Date(Date.now() - 8 * 86400000).toISOString(),
      });
      persistLocalStoreSync();
    }

    // Notifications
    await store.createNotification({
      userId: patient.id,
      type: 'critical_refill',
      title: 'Critical Refill Alert: Atorvastatin',
      message: 'Atorvastatin 20 mg for Rajesh Sharma has only 2 units left (approx. 2 days remaining).',
      relatedId: med5.id,
    });
    await store.createNotification({
      userId: patient.id,
      type: 'low_stock',
      title: 'Low Stock: Amlodipine 5 mg',
      message: 'Amlodipine for Rajesh Sharma is down to 4 tablets. Refill recommended within 4 days.',
      relatedId: med4.id,
    });
    await store.createNotification({
      userId: caregiver2.id,
      type: 'caregiver_invite',
      title: 'Caregiver Invitation from Maya Sharma',
      message: 'Maya Sharma invited you to monitor family medication schedules (read-only access).',
    });

    await store.createAuditLog({
      actorId: patient.id,
      actorName: patient.name,
      actorRole: patient.role,
      action: 'DEMO_WORKSPACE_SEEDED',
      entityType: 'System',
      summary: 'Initialized Maya Sharma family healthcare workspace with 3 members and 6 prescriptions.',
    });
  }

  return { seeded: true, reason: 'Demo data seeded successfully.' };
}
