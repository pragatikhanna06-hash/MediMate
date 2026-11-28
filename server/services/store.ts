import mongoose from 'mongoose';
import { isMongoConnected } from '../config/db.ts';
import { generateObjectId, loadLocalStore, persistLocalStoreSync } from '../config/localStore.ts';
import { UserModel } from '../models/User.ts';
import { FamilyMemberModel } from '../models/FamilyMember.ts';
import { MedicineModel } from '../models/Medicine.ts';
import { DoseLogModel } from '../models/DoseLog.ts';
import { CaregiverConnectionModel, CaregiverInvitationModel } from '../models/Caregiver.ts';
import { AuditLogModel, NotificationModel, RefillHistoryModel } from '../models/SystemLogs.ts';

function normalizeDoc(doc: any): any {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  if (plain._id) {
    plain.id = String(plain._id);
    plain._id = String(plain._id);
  }
  for (const key of ['ownerId', 'familyMemberId', 'medicineId', 'patientId', 'caregiverId', 'userId', 'actorId']) {
    if (plain[key] && typeof plain[key] === 'object' && plain[key]._id) {
      plain[key] = { ...plain[key], id: String(plain[key]._id), _id: String(plain[key]._id) };
    } else if (plain[key]) {
      plain[key] = String(plain[key]);
    }
  }
  return plain;
}

function sanitizeUser(user: any): any {
  if (!user) return null;
  const u = normalizeDoc(user);
  delete u.password;
  delete u.refreshTokenHash;
  delete u.resetTokenHash;
  delete u.resetTokenExpires;
  return u;
}

export const store = {
  // ---------------- USERS ----------------
  async countUsers(filter: Record<string, any> = {}): Promise<number> {
    if (isMongoConnected()) {
      return UserModel.countDocuments(filter);
    }
    const db = loadLocalStore();
    return db.users.filter((u) => Object.entries(filter).every(([k, v]) => u[k] === v)).length;
  },

  async findUsers(filter: Record<string, any> = {}): Promise<any[]> {
    if (isMongoConnected()) {
      const docs = await UserModel.find(filter).sort({ createdAt: -1 }).lean();
      return docs.map(sanitizeUser);
    }
    const db = loadLocalStore();
    return db.users
      .filter((u) => Object.entries(filter).every(([k, v]) => u[k] === v))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map(sanitizeUser);
  },

  async findUserByEmail(email: string, includeSensitive = false): Promise<any | null> {
    const normalized = email.toLowerCase().trim();
    if (isMongoConnected()) {
      const query = UserModel.findOne({ email: normalized });
      if (includeSensitive) {
        query.select('+password +refreshTokenHash +resetTokenHash +resetTokenExpires');
      }
      const doc = await query.lean();
      return includeSensitive ? normalizeDoc(doc) : sanitizeUser(doc);
    }
    const db = loadLocalStore();
    const user = db.users.find((u) => u.email === normalized);
    if (!user) return null;
    return includeSensitive ? normalizeDoc(user) : sanitizeUser(user);
  },

  async findUserById(id: string, includeSensitive = false): Promise<any | null> {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const query = UserModel.findById(id);
      if (includeSensitive) {
        query.select('+password +refreshTokenHash +resetTokenHash +resetTokenExpires');
      }
      const doc = await query.lean();
      return includeSensitive ? normalizeDoc(doc) : sanitizeUser(doc);
    }
    const db = loadLocalStore();
    const user = db.users.find((u) => String(u._id) === String(id));
    if (!user) return null;
    return includeSensitive ? normalizeDoc(user) : sanitizeUser(user);
  },

  async createUser(data: any): Promise<any> {
    if (isMongoConnected()) {
      const doc = await UserModel.create(data);
      return sanitizeUser(doc);
    }
    const db = loadLocalStore();
    const now = new Date().toISOString();
    const user = {
      _id: generateObjectId(),
      name: data.name,
      email: data.email.toLowerCase().trim(),
      phone: data.phone,
      password: data.password,
      role: data.role || 'patient',
      profileImage: data.profileImage || '',
      isActive: data.isActive !== undefined ? data.isActive : true,
      refreshTokenHash: data.refreshTokenHash || null,
      resetTokenHash: null,
      resetTokenExpires: null,
      preferences: {
        theme: data.preferences?.theme || 'dark',
        browserNotifications: data.preferences?.browserNotifications ?? true,
        lowStockAlerts: data.preferences?.lowStockAlerts ?? true,
        doseReminders: data.preferences?.doseReminders ?? true,
      },
      createdAt: now,
      updatedAt: now,
    };
    db.users.push(user);
    persistLocalStoreSync();
    return sanitizeUser(user);
  },

  async updateUserById(id: string, updates: Record<string, any>): Promise<any | null> {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await UserModel.findByIdAndUpdate(id, { $set: updates }, { new: true }).lean();
      return sanitizeUser(doc);
    }
    const db = loadLocalStore();
    const idx = db.users.findIndex((u) => String(u._id) === String(id));
    if (idx === -1) return null;
    const current = db.users[idx];
    const next = { ...current };
    for (const [k, v] of Object.entries(updates)) {
      if (k === 'preferences' && typeof v === 'object' && v !== null) {
        next.preferences = { ...current.preferences, ...v };
      } else {
        next[k] = v;
      }
    }
    next.updatedAt = new Date().toISOString();
    db.users[idx] = next;
    persistLocalStoreSync();
    return sanitizeUser(next);
  },

  // ---------------- FAMILY MEMBERS ----------------
  async findFamilyMembers(ownerIds: string[], includeArchived = false): Promise<any[]> {
    if (isMongoConnected()) {
      const query: any = { ownerId: { $in: ownerIds } };
      if (!includeArchived) query.isArchived = { $ne: true };
      const docs = await FamilyMemberModel.find(query).sort({ createdAt: 1 }).lean();
      return docs.map(normalizeDoc);
    }
    const db = loadLocalStore();
    return db.familyMembers
      .filter((m) => ownerIds.includes(String(m.ownerId)) && (includeArchived || !m.isArchived))
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      .map(normalizeDoc);
  },

  async countFamilyMembers(): Promise<number> {
    if (isMongoConnected()) return FamilyMemberModel.countDocuments({ isArchived: { $ne: true } });
    return loadLocalStore().familyMembers.filter((m) => !m.isArchived).length;
  },

  async findFamilyMemberById(id: string): Promise<any | null> {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await FamilyMemberModel.findById(id).lean();
      return normalizeDoc(doc);
    }
    const m = loadLocalStore().familyMembers.find((item) => String(item._id) === String(id));
    return normalizeDoc(m);
  },

  async getFamilyMemberDependencies(id: string): Promise<{ medicinesCount: number; doseLogsCount: number }> {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return { medicinesCount: 0, doseLogsCount: 0 };
      const [medicinesCount, doseLogsCount] = await Promise.all([
        MedicineModel.countDocuments({ familyMemberId: id, isArchived: { $ne: true } }),
        DoseLogModel.countDocuments({ familyMemberId: id, isArchived: { $ne: true } }),
      ]);
      return { medicinesCount, doseLogsCount };
    }
    const db = loadLocalStore();
    return {
      medicinesCount: db.medicines.filter((m) => String(m.familyMemberId) === String(id) && !m.isArchived).length,
      doseLogsCount: db.doseLogs.filter((l) => String(l.familyMemberId) === String(id) && !l.isArchived).length,
    };
  },

  async createFamilyMember(data: any): Promise<any> {
    if (isMongoConnected()) {
      const doc = await FamilyMemberModel.create(data);
      return normalizeDoc(doc);
    }
    const db = loadLocalStore();
    const now = new Date().toISOString();
    const member = {
      _id: generateObjectId(),
      ownerId: String(data.ownerId),
      name: data.name,
      age: Number(data.age),
      relationship: data.relationship,
      gender: data.gender || '',
      phone: data.phone || '',
      profileImage: data.profileImage || '',
      notes: data.notes || '',
      isArchived: false,
      emergencyContact: data.emergencyContact || { name: '', phone: '', relation: '' },
      healthInfo: data.healthInfo || { bloodGroup: '', allergies: '', conditions: '' },
      createdAt: now,
      updatedAt: now,
    };
    db.familyMembers.push(member);
    persistLocalStoreSync();
    return normalizeDoc(member);
  },

  async updateFamilyMemberById(id: string, updates: any): Promise<any | null> {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await FamilyMemberModel.findByIdAndUpdate(id, { $set: updates }, { new: true }).lean();
      return normalizeDoc(doc);
    }
    const db = loadLocalStore();
    const idx = db.familyMembers.findIndex((m) => String(m._id) === String(id));
    if (idx === -1) return null;
    db.familyMembers[idx] = { ...db.familyMembers[idx], ...updates, updatedAt: new Date().toISOString() };
    persistLocalStoreSync();
    return normalizeDoc(db.familyMembers[idx]);
  },

  async archiveFamilyMemberById(id: string): Promise<boolean> {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return false;
      const res = await FamilyMemberModel.findByIdAndUpdate(id, { $set: { isArchived: true } });
      if (res) {
        await MedicineModel.updateMany({ familyMemberId: id }, { $set: { isActive: false, isArchived: true } });
      }
      return Boolean(res);
    }
    const db = loadLocalStore();
    const idx = db.familyMembers.findIndex((m) => String(m._id) === String(id));
    if (idx === -1) return false;
    const now = new Date().toISOString();
    db.familyMembers[idx] = { ...db.familyMembers[idx], isArchived: true, updatedAt: now };
    db.medicines = db.medicines.map((med) =>
      String(med.familyMemberId) === String(id) ? { ...med, isActive: false, isArchived: true, updatedAt: now } : med
    );
    persistLocalStoreSync();
    return true;
  },

  async deleteFamilyMemberById(id: string): Promise<boolean> {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return false;
      const res = await FamilyMemberModel.findByIdAndDelete(id);
      if (res) {
        await MedicineModel.deleteMany({ familyMemberId: id });
        await DoseLogModel.deleteMany({ familyMemberId: id });
      }
      return Boolean(res);
    }
    const db = loadLocalStore();
    const before = db.familyMembers.length;
    db.familyMembers = db.familyMembers.filter((m) => String(m._id) !== String(id));
    if (db.familyMembers.length === before) return false;
    db.medicines = db.medicines.filter((med) => String(med.familyMemberId) !== String(id));
    db.doseLogs = db.doseLogs.filter((log) => String(log.familyMemberId) !== String(id));
    persistLocalStoreSync();
    return true;
  },

  // ---------------- MEDICINES ----------------
  async findMedicines(
    ownerIds: string[],
    filters: { familyMemberId?: string; isActive?: boolean; includeArchived?: boolean } = {}
  ): Promise<any[]> {
    if (isMongoConnected()) {
      const query: any = { ownerId: { $in: ownerIds } };
      if (!filters.includeArchived) query.isArchived = { $ne: true };
      if (filters.familyMemberId) query.familyMemberId = filters.familyMemberId;
      if (filters.isActive !== undefined) query.isActive = filters.isActive;
      const docs = await MedicineModel.find(query).sort({ createdAt: -1 }).lean();
      return docs.map(normalizeDoc);
    }
    const db = loadLocalStore();
    return db.medicines
      .filter((med) => {
        if (!ownerIds.includes(String(med.ownerId))) return false;
        if (!filters.includeArchived && med.isArchived) return false;
        if (filters.familyMemberId && String(med.familyMemberId) !== String(filters.familyMemberId)) return false;
        if (filters.isActive !== undefined && Boolean(med.isActive) !== filters.isActive) return false;
        return true;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map(normalizeDoc);
  },

  async countMedicines(): Promise<number> {
    if (isMongoConnected()) return MedicineModel.countDocuments({ isArchived: { $ne: true } });
    return loadLocalStore().medicines.filter((m) => !m.isArchived).length;
  },

  async findMedicineById(id: string): Promise<any | null> {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await MedicineModel.findById(id).lean();
      return normalizeDoc(doc);
    }
    const med = loadLocalStore().medicines.find((m) => String(m._id) === String(id));
    return normalizeDoc(med);
  },

  async getMedicineDoseLogCount(id: string): Promise<number> {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return 0;
      return DoseLogModel.countDocuments({ medicineId: id, isArchived: { $ne: true } });
    }
    return loadLocalStore().doseLogs.filter((l) => String(l.medicineId) === String(id) && !l.isArchived).length;
  },

  async createMedicine(data: any): Promise<any> {
    if (isMongoConnected()) {
      const doc = await MedicineModel.create(data);
      return normalizeDoc(doc);
    }
    const db = loadLocalStore();
    const now = new Date().toISOString();
    const med = {
      _id: generateObjectId(),
      ownerId: String(data.ownerId),
      familyMemberId: String(data.familyMemberId),
      medicineName: data.medicineName,
      genericName: data.genericName || '',
      dosage: data.dosage,
      quantityPerDose: Number(data.quantityPerDose) || 1,
      medicineType: data.medicineType || 'Tablet',
      instructions: data.instructions || '',
      frequency: data.frequency || 'Once Daily',
      doseTimes: data.doseTimes,
      startDate: new Date(data.startDate).toISOString(),
      endDate: data.endDate ? new Date(data.endDate).toISOString() : null,
      totalStock: Number(data.totalStock),
      remainingStock: Number(data.remainingStock),
      lowStockThreshold: Number(data.lowStockThreshold ?? 5),
      notes: data.notes || '',
      isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    };
    db.medicines.push(med);
    persistLocalStoreSync();
    return normalizeDoc(med);
  },

  async updateMedicineById(id: string, updates: any): Promise<any | null> {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await MedicineModel.findByIdAndUpdate(id, { $set: updates }, { new: true }).lean();
      return normalizeDoc(doc);
    }
    const db = loadLocalStore();
    const idx = db.medicines.findIndex((m) => String(m._id) === String(id));
    if (idx === -1) return null;
    db.medicines[idx] = { ...db.medicines[idx], ...updates, updatedAt: new Date().toISOString() };
    persistLocalStoreSync();
    return normalizeDoc(db.medicines[idx]);
  },

  async archiveMedicineById(id: string): Promise<boolean> {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return false;
      const res = await MedicineModel.findByIdAndUpdate(id, { $set: { isActive: false, isArchived: true } });
      return Boolean(res);
    }
    const db = loadLocalStore();
    const idx = db.medicines.findIndex((m) => String(m._id) === String(id));
    if (idx === -1) return false;
    db.medicines[idx] = {
      ...db.medicines[idx],
      isActive: false,
      isArchived: true,
      updatedAt: new Date().toISOString(),
    };
    persistLocalStoreSync();
    return true;
  },

  async deleteMedicineById(id: string): Promise<boolean> {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return false;
      const res = await MedicineModel.findByIdAndDelete(id);
      if (res) {
        await DoseLogModel.deleteMany({ medicineId: id });
      }
      return Boolean(res);
    }
    const db = loadLocalStore();
    const before = db.medicines.length;
    db.medicines = db.medicines.filter((m) => String(m._id) !== String(id));
    if (db.medicines.length === before) return false;
    db.doseLogs = db.doseLogs.filter((l) => String(l.medicineId) !== String(id));
    persistLocalStoreSync();
    return true;
  },

  async restockMedicineAtomic(
    medicineId: string,
    ownerId: string,
    quantityAdded: number,
    notes = ''
  ): Promise<{ medicine: any; refill: any } | null> {
    if (isMongoConnected()) {
      const existing = await MedicineModel.findOne({ _id: medicineId, ownerId, isArchived: { $ne: true } }).lean();
      if (!existing) return null;
      const previousStock = existing.remainingStock;
      const nextTotal = Math.max(Number(existing.totalStock || 0), previousStock + quantityAdded);
      const updated = await MedicineModel.findOneAndUpdate(
        { _id: medicineId, ownerId, isArchived: { $ne: true } },
        {
          $inc: { remainingStock: quantityAdded },
          $max: { totalStock: nextTotal },
        },
        { new: true }
      ).lean();
      if (!updated) return null;
      const refill = await RefillHistoryModel.create({
        ownerId,
        medicineId,
        familyMemberId: existing.familyMemberId,
        quantityAdded,
        previousStock,
        newStock: updated.remainingStock,
        notes,
        refilledAt: new Date(),
      });
      return { medicine: normalizeDoc(updated), refill: normalizeDoc(refill) };
    }

    const db = loadLocalStore();
    const idx = db.medicines.findIndex(
      (m) => String(m._id) === String(medicineId) && String(m.ownerId) === String(ownerId) && !m.isArchived
    );
    if (idx === -1) return null;
    const prev = db.medicines[idx];
    const previousStock = Number(prev.remainingStock);
    const newStock = previousStock + quantityAdded;
    db.medicines[idx] = {
      ...prev,
      remainingStock: newStock,
      totalStock: Math.max(Number(prev.totalStock), newStock),
      updatedAt: new Date().toISOString(),
    };
    const refill = {
      _id: generateObjectId(),
      ownerId: String(ownerId),
      medicineId: String(medicineId),
      familyMemberId: String(prev.familyMemberId),
      quantityAdded,
      previousStock,
      newStock,
      notes,
      refilledAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    db.refillHistory.unshift(refill);
    persistLocalStoreSync();
    return { medicine: normalizeDoc(db.medicines[idx]), refill: normalizeDoc(refill) };
  },

  // ---------------- DOSE LOGS & ATOMIC TRANSACTIONS ----------------
  async findDoseLogs(
    ownerIds: string[],
    filters: { startDate?: string; endDate?: string; familyMemberId?: string; medicineId?: string; status?: string } = {}
  ): Promise<any[]> {
    if (isMongoConnected()) {
      const query: any = { ownerId: { $in: ownerIds }, isArchived: { $ne: true } };
      if (filters.familyMemberId) query.familyMemberId = filters.familyMemberId;
      if (filters.medicineId) query.medicineId = filters.medicineId;
      if (filters.status) query.status = filters.status;
      if (filters.startDate || filters.endDate) {
        query.scheduledDate = {};
        if (filters.startDate) query.scheduledDate.$gte = filters.startDate;
        if (filters.endDate) query.scheduledDate.$lte = filters.endDate;
      }
      const docs = await DoseLogModel.find(query).sort({ scheduledDate: -1, scheduledTime: 1 }).lean();
      return docs.map(normalizeDoc);
    }
    const db = loadLocalStore();
    return db.doseLogs
      .filter((log) => {
        if (!ownerIds.includes(String(log.ownerId))) return false;
        if (log.isArchived) return false;
        if (filters.familyMemberId && String(log.familyMemberId) !== String(filters.familyMemberId)) return false;
        if (filters.medicineId && String(log.medicineId) !== String(filters.medicineId)) return false;
        if (filters.status && log.status !== filters.status) return false;
        if (filters.startDate && log.scheduledDate < filters.startDate) return false;
        if (filters.endDate && log.scheduledDate > filters.endDate) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.scheduledDate !== b.scheduledDate) return b.scheduledDate.localeCompare(a.scheduledDate);
        return a.scheduledTime.localeCompare(b.scheduledTime);
      })
      .map(normalizeDoc);
  },

  async findDoseLogById(id: string): Promise<any | null> {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      return normalizeDoc(await DoseLogModel.findById(id).lean());
    }
    return normalizeDoc(loadLocalStore().doseLogs.find((l) => String(l._id) === String(id)));
  },

  async countDoseLogs(): Promise<number> {
    if (isMongoConnected()) return DoseLogModel.countDocuments({ isArchived: { $ne: true } });
    return loadLocalStore().doseLogs.filter((l) => !l.isArchived).length;
  },

  async recordDoseTakenAtomic(params: {
    ownerId: string;
    medicineId: string;
    scheduledDate: string;
    scheduledTime: string;
  }): Promise<{ doseLog: any; medicine: any; duplicate?: boolean; insufficientStock?: boolean } | null> {
    const { ownerId, medicineId, scheduledDate, scheduledTime } = params;

    if (isMongoConnected()) {
      const med = await MedicineModel.findOne({ _id: medicineId, ownerId }).lean();
      if (!med) return null;
      const existing = await DoseLogModel.findOne({ medicineId, scheduledDate, scheduledTime }).lean();
      if (existing) {
        return { doseLog: normalizeDoc(existing), medicine: normalizeDoc(med), duplicate: true };
      }
      const qty = med.quantityPerDose || 1;
      const updatedMed = await MedicineModel.findOneAndUpdate(
        { _id: medicineId, ownerId, remainingStock: { $gte: qty } },
        { $inc: { remainingStock: -qty } },
        { new: true }
      ).lean();
      if (!updatedMed) {
        return { doseLog: null, medicine: normalizeDoc(med), insufficientStock: true };
      }
      try {
        const log = await DoseLogModel.create({
          ownerId,
          familyMemberId: med.familyMemberId,
          medicineId,
          scheduledDate,
          scheduledTime,
          status: 'taken',
          takenAt: new Date(),
          quantityDeducted: qty,
        });
        return { doseLog: normalizeDoc(log), medicine: normalizeDoc(updatedMed) };
      } catch (err: any) {
        await MedicineModel.updateOne({ _id: medicineId }, { $inc: { remainingStock: qty } });
        if (err?.code === 11000) {
          const dup = await DoseLogModel.findOne({ medicineId, scheduledDate, scheduledTime }).lean();
          const currentMed = await MedicineModel.findById(medicineId).lean();
          return { doseLog: normalizeDoc(dup), medicine: normalizeDoc(currentMed), duplicate: true };
        }
        throw err;
      }
    }

    const db = loadLocalStore();
    const medIdx = db.medicines.findIndex(
      (m) => String(m._id) === String(medicineId) && String(m.ownerId) === String(ownerId)
    );
    if (medIdx === -1) return null;
    const med = db.medicines[medIdx];
    const existing = db.doseLogs.find(
      (l) =>
        String(l.medicineId) === String(medicineId) &&
        l.scheduledDate === scheduledDate &&
        l.scheduledTime === scheduledTime
    );
    if (existing) {
      return { doseLog: normalizeDoc(existing), medicine: normalizeDoc(med), duplicate: true };
    }
    const qty = Number(med.quantityPerDose || 1);
    if (Number(med.remainingStock) < qty) {
      return { doseLog: null, medicine: normalizeDoc(med), insufficientStock: true };
    }
    const now = new Date().toISOString();
    const updatedMed = {
      ...med,
      remainingStock: Number((Number(med.remainingStock) - qty).toFixed(2)),
      updatedAt: now,
    };
    const log = {
      _id: generateObjectId(),
      ownerId: String(ownerId),
      familyMemberId: String(med.familyMemberId),
      medicineId: String(medicineId),
      scheduledDate,
      scheduledTime,
      status: 'taken',
      takenAt: now,
      quantityDeducted: qty,
      correctedAt: null,
      correctionNote: '',
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    };
    db.medicines[medIdx] = updatedMed;
    db.doseLogs.push(log);
    persistLocalStoreSync();
    return { doseLog: normalizeDoc(log), medicine: normalizeDoc(updatedMed) };
  },

  async recordDoseStatusAtomic(params: {
    ownerId: string;
    medicineId: string;
    scheduledDate: string;
    scheduledTime: string;
    status: 'skipped' | 'missed';
  }): Promise<{ doseLog: any; medicine: any; duplicate?: boolean } | null> {
    const { ownerId, medicineId, scheduledDate, scheduledTime, status } = params;
    if (isMongoConnected()) {
      const med = await MedicineModel.findOne({ _id: medicineId, ownerId }).lean();
      if (!med) return null;
      const existing = await DoseLogModel.findOne({ medicineId, scheduledDate, scheduledTime }).lean();
      if (existing) {
        return { doseLog: normalizeDoc(existing), medicine: normalizeDoc(med), duplicate: true };
      }
      const log = await DoseLogModel.create({
        ownerId,
        familyMemberId: med.familyMemberId,
        medicineId,
        scheduledDate,
        scheduledTime,
        status,
        takenAt: null,
        quantityDeducted: 0,
      });
      return { doseLog: normalizeDoc(log), medicine: normalizeDoc(med) };
    }

    const db = loadLocalStore();
    const med = db.medicines.find(
      (m) => String(m._id) === String(medicineId) && String(m.ownerId) === String(ownerId)
    );
    if (!med) return null;
    const existing = db.doseLogs.find(
      (l) =>
        String(l.medicineId) === String(medicineId) &&
        l.scheduledDate === scheduledDate &&
        l.scheduledTime === scheduledTime
    );
    if (existing) {
      return { doseLog: normalizeDoc(existing), medicine: normalizeDoc(med), duplicate: true };
    }
    const now = new Date().toISOString();
    const log = {
      _id: generateObjectId(),
      ownerId: String(ownerId),
      familyMemberId: String(med.familyMemberId),
      medicineId: String(medicineId),
      scheduledDate,
      scheduledTime,
      status,
      takenAt: null,
      quantityDeducted: 0,
      correctedAt: null,
      correctionNote: '',
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    };
    db.doseLogs.push(log);
    persistLocalStoreSync();
    return { doseLog: normalizeDoc(log), medicine: normalizeDoc(med) };
  },

  async recordDoseSkippedAtomic(params: {
    ownerId: string;
    medicineId: string;
    scheduledDate: string;
    scheduledTime: string;
  }): Promise<{ doseLog: any; medicine: any; duplicate?: boolean } | null> {
    return this.recordDoseStatusAtomic({ ...params, status: 'skipped' });
  },

  async recordDoseMissedAtomic(params: {
    ownerId: string;
    medicineId: string;
    scheduledDate: string;
    scheduledTime: string;
  }): Promise<{ doseLog: any; medicine: any; duplicate?: boolean } | null> {
    return this.recordDoseStatusAtomic({ ...params, status: 'missed' });
  },

  async correctDoseLogAtomic(params: {
    logId: string;
    ownerId: string;
    nextStatus: 'taken' | 'skipped' | 'missed';
    correctionNote?: string;
  }): Promise<{ doseLog: any; medicine: any; previousStatus: string; insufficientStock?: boolean } | null> {
    const { logId, ownerId, nextStatus, correctionNote = '' } = params;

    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(logId)) return null;
      const existing = await DoseLogModel.findOne({ _id: logId, ownerId }).lean();
      if (!existing) return null;
      const med = await MedicineModel.findOne({ _id: existing.medicineId, ownerId }).lean();
      if (!med) return null;

      const previousStatus = existing.status;
      let nextQtyDeducted = existing.quantityDeducted || 0;
      let nextTakenAt = existing.takenAt;
      let updatedMed = med;

      if (previousStatus === 'taken' && nextStatus !== 'taken') {
        const refund = Number(existing.quantityDeducted || 0);
        if (refund > 0) {
          updatedMed =
            (await MedicineModel.findOneAndUpdate(
              { _id: med._id, ownerId },
              { $inc: { remainingStock: refund } },
              { new: true }
            ).lean()) || med;
        }
        nextQtyDeducted = 0;
        nextTakenAt = null;
      } else if (previousStatus !== 'taken' && nextStatus === 'taken') {
        const qty = Number(med.quantityPerDose || 1);
        const decremented = await MedicineModel.findOneAndUpdate(
          { _id: med._id, ownerId, remainingStock: { $gte: qty } },
          { $inc: { remainingStock: -qty } },
          { new: true }
        ).lean();
        if (!decremented) {
          return {
            doseLog: normalizeDoc(existing),
            medicine: normalizeDoc(med),
            previousStatus,
            insufficientStock: true,
          };
        }
        updatedMed = decremented;
        nextQtyDeducted = qty;
        nextTakenAt = new Date();
      }

      const updatedLog = await DoseLogModel.findByIdAndUpdate(
        logId,
        {
          $set: {
            status: nextStatus,
            quantityDeducted: nextQtyDeducted,
            takenAt: nextTakenAt,
            correctedAt: new Date(),
            correctionNote: correctionNote.trim(),
          },
        },
        { new: true }
      ).lean();

      return {
        doseLog: normalizeDoc(updatedLog),
        medicine: normalizeDoc(updatedMed),
        previousStatus,
      };
    }

    const db = loadLocalStore();
    const logIdx = db.doseLogs.findIndex(
      (l) => String(l._id) === String(logId) && String(l.ownerId) === String(ownerId)
    );
    if (logIdx === -1) return null;
    const existing = db.doseLogs[logIdx];
    const medIdx = db.medicines.findIndex(
      (m) => String(m._id) === String(existing.medicineId) && String(m.ownerId) === String(ownerId)
    );
    if (medIdx === -1) return null;
    const med = db.medicines[medIdx];

    const previousStatus = existing.status;
    let nextQtyDeducted = Number(existing.quantityDeducted || 0);
    let nextTakenAt = existing.takenAt;
    let updatedMed = med;
    const now = new Date().toISOString();

    if (previousStatus === 'taken' && nextStatus !== 'taken') {
      const refund = Number(existing.quantityDeducted || 0);
      updatedMed = {
        ...med,
        remainingStock: Number((Number(med.remainingStock) + refund).toFixed(2)),
        updatedAt: now,
      };
      nextQtyDeducted = 0;
      nextTakenAt = null;
    } else if (previousStatus !== 'taken' && nextStatus === 'taken') {
      const qty = Number(med.quantityPerDose || 1);
      if (Number(med.remainingStock) < qty) {
        return {
          doseLog: normalizeDoc(existing),
          medicine: normalizeDoc(med),
          previousStatus,
          insufficientStock: true,
        };
      }
      updatedMed = {
        ...med,
        remainingStock: Number((Number(med.remainingStock) - qty).toFixed(2)),
        updatedAt: now,
      };
      nextQtyDeducted = qty;
      nextTakenAt = now;
    }

    db.medicines[medIdx] = updatedMed;
    db.doseLogs[logIdx] = {
      ...existing,
      status: nextStatus,
      quantityDeducted: nextQtyDeducted,
      takenAt: nextTakenAt,
      correctedAt: now,
      correctionNote: correctionNote.trim(),
      updatedAt: now,
    };
    persistLocalStoreSync();
    return {
      doseLog: normalizeDoc(db.doseLogs[logIdx]),
      medicine: normalizeDoc(updatedMed),
      previousStatus,
    };
  },

  async aggregateDoseLogsByStatus(
    ownerIds: string[],
    startDate: string,
    endDate: string
  ): Promise<Array<{ _id: string; count: number }>> {
    if (isMongoConnected()) {
      return DoseLogModel.aggregate([
        {
          $match: {
            ownerId: { $in: ownerIds.map((id) => new mongoose.Types.ObjectId(id)) },
            scheduledDate: { $gte: startDate, $lte: endDate },
            isArchived: { $ne: true },
          },
        },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]);
    }
    const db = loadLocalStore();
    const counts: Record<string, number> = {};
    for (const log of db.doseLogs) {
      if (
        !log.isArchived &&
        ownerIds.includes(String(log.ownerId)) &&
        log.scheduledDate >= startDate &&
        log.scheduledDate <= endDate
      ) {
        counts[log.status] = (counts[log.status] || 0) + 1;
      }
    }
    return Object.entries(counts).map(([k, v]) => ({ _id: k, count: v }));
  },

  // ---------------- CAREGIVERS ----------------
  async findCaregiverConnections(filter: { patientId?: string; caregiverId?: string; status?: string }): Promise<any[]> {
    if (isMongoConnected()) {
      const docs = await CaregiverConnectionModel.find(filter).sort({ createdAt: -1 }).lean();
      return docs.map(normalizeDoc);
    }
    const db = loadLocalStore();
    return db.caregiverConnections
      .filter((c) => {
        if (filter.patientId && String(c.patientId) !== String(filter.patientId)) return false;
        if (filter.caregiverId && String(c.caregiverId) !== String(filter.caregiverId)) return false;
        if (filter.status && c.status !== filter.status) return false;
        return true;
      })
      .map(normalizeDoc);
  },

  async findCaregiverInvitations(filter: { patientId?: string; caregiverEmail?: string; status?: string }): Promise<any[]> {
    if (isMongoConnected()) {
      const docs = await CaregiverInvitationModel.find(filter).sort({ createdAt: -1 }).lean();
      return docs.map(normalizeDoc);
    }
    const db = loadLocalStore();
    return db.caregiverInvitations
      .filter((inv) => {
        if (filter.patientId && String(inv.patientId) !== String(filter.patientId)) return false;
        if (filter.caregiverEmail && inv.caregiverEmail !== filter.caregiverEmail.toLowerCase()) return false;
        if (filter.status && inv.status !== filter.status) return false;
        return true;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map(normalizeDoc);
  },

  async findCaregiverInvitationById(id: string): Promise<any | null> {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      return normalizeDoc(await CaregiverInvitationModel.findById(id).lean());
    }
    return normalizeDoc(loadLocalStore().caregiverInvitations.find((i) => String(i._id) === String(id)));
  },

  async createCaregiverInvitation(data: any): Promise<any> {
    if (isMongoConnected()) {
      const doc = await CaregiverInvitationModel.create(data);
      return normalizeDoc(doc);
    }
    const db = loadLocalStore();
    const now = new Date().toISOString();
    const inv = {
      _id: generateObjectId(),
      patientId: String(data.patientId),
      caregiverEmail: data.caregiverEmail.toLowerCase().trim(),
      caregiverId: data.caregiverId ? String(data.caregiverId) : null,
      relationshipLabel: data.relationshipLabel || 'Family Caregiver',
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };
    db.caregiverInvitations.unshift(inv);
    persistLocalStoreSync();
    return normalizeDoc(inv);
  },

  async updateCaregiverInvitation(id: string, updates: any): Promise<any | null> {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      return normalizeDoc(
        await CaregiverInvitationModel.findByIdAndUpdate(id, { $set: updates }, { new: true }).lean()
      );
    }
    const db = loadLocalStore();
    const idx = db.caregiverInvitations.findIndex((i) => String(i._id) === String(id));
    if (idx === -1) return null;
    db.caregiverInvitations[idx] = {
      ...db.caregiverInvitations[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    persistLocalStoreSync();
    return normalizeDoc(db.caregiverInvitations[idx]);
  },

  async upsertCaregiverConnection(patientId: string, caregiverId: string, relationshipLabel: string): Promise<any> {
    if (isMongoConnected()) {
      const doc = await CaregiverConnectionModel.findOneAndUpdate(
        { patientId, caregiverId },
        { $set: { relationshipLabel, accessLevel: 'read-only', status: 'active' } },
        { new: true, upsert: true }
      ).lean();
      return normalizeDoc(doc);
    }
    const db = loadLocalStore();
    const idx = db.caregiverConnections.findIndex(
      (c) => String(c.patientId) === String(patientId) && String(c.caregiverId) === String(caregiverId)
    );
    const now = new Date().toISOString();
    if (idx !== -1) {
      db.caregiverConnections[idx] = {
        ...db.caregiverConnections[idx],
        relationshipLabel,
        status: 'active',
        updatedAt: now,
      };
      persistLocalStoreSync();
      return normalizeDoc(db.caregiverConnections[idx]);
    }
    const conn = {
      _id: generateObjectId(),
      patientId: String(patientId),
      caregiverId: String(caregiverId),
      relationshipLabel,
      accessLevel: 'read-only',
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };
    db.caregiverConnections.push(conn);
    persistLocalStoreSync();
    return normalizeDoc(conn);
  },

  async updateCaregiverConnectionStatus(
    connectionId: string,
    patientId: string,
    status: 'active' | 'paused'
  ): Promise<any | null> {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(connectionId)) return null;
      const doc = await CaregiverConnectionModel.findOneAndUpdate(
        { _id: connectionId, patientId, status: { $in: ['active', 'paused'] } },
        { $set: { status } },
        { new: true }
      ).lean();
      return normalizeDoc(doc);
    }
    const db = loadLocalStore();
    const idx = db.caregiverConnections.findIndex(
      (c) =>
        String(c._id) === String(connectionId) &&
        String(c.patientId) === String(patientId) &&
        (c.status === 'active' || c.status === 'paused')
    );
    if (idx === -1) return null;
    db.caregiverConnections[idx].status = status;
    db.caregiverConnections[idx].updatedAt = new Date().toISOString();
    persistLocalStoreSync();
    return normalizeDoc(db.caregiverConnections[idx]);
  },

  async revokeCaregiverConnection(connectionId: string, patientId: string): Promise<boolean> {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(connectionId)) return false;
      const res = await CaregiverConnectionModel.findOneAndUpdate(
        { _id: connectionId, patientId },
        { $set: { status: 'revoked' } },
        { new: true }
      );
      return Boolean(res);
    }
    const db = loadLocalStore();
    const idx = db.caregiverConnections.findIndex(
      (c) => String(c._id) === String(connectionId) && String(c.patientId) === String(patientId)
    );
    if (idx === -1) return false;
    db.caregiverConnections[idx].status = 'revoked';
    db.caregiverConnections[idx].updatedAt = new Date().toISOString();
    persistLocalStoreSync();
    return true;
  },

  // ---------------- NOTIFICATIONS ----------------
  async findNotifications(userId: string, typeFilter?: string): Promise<any[]> {
    const stockTypes = ['low_stock', 'critical_refill', 'critical_stock'];
    const doseTypes = ['upcoming_dose', 'missed_dose', 'dose_reminder', 'due_dose'];
    const caregiverTypes = ['caregiver_invite', 'caregiver_accepted'];

    if (isMongoConnected()) {
      const query: any = { userId };
      if (typeFilter && typeFilter !== 'all') {
        if (typeFilter === 'stock') query.type = { $in: stockTypes };
        else if (typeFilter === 'dose') query.type = { $in: doseTypes };
        else if (typeFilter === 'caregiver_invite') query.type = { $in: caregiverTypes };
        else query.type = typeFilter;
      }
      const docs = await NotificationModel.find(query).sort({ createdAt: -1 }).limit(100).lean();
      return docs.map(normalizeDoc);
    }
    return loadLocalStore()
      .notifications.filter((n) => {
        if (String(n.userId) !== String(userId)) return false;
        if (typeFilter && typeFilter !== 'all') {
          if (typeFilter === 'stock') return stockTypes.includes(n.type);
          if (typeFilter === 'dose') return doseTypes.includes(n.type);
          if (typeFilter === 'caregiver_invite') return caregiverTypes.includes(n.type);
          return n.type === typeFilter;
        }
        return true;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 100)
      .map(normalizeDoc);
  },

  async createNotification(data: {
    userId: string;
    type: string;
    title: string;
    message: string;
    relatedId?: string;
  }): Promise<any> {
    if (isMongoConnected()) {
      const doc = await NotificationModel.create(data);
      return normalizeDoc(doc);
    }
    const db = loadLocalStore();
    const notif = {
      _id: generateObjectId(),
      userId: String(data.userId),
      type: data.type,
      title: data.title,
      message: data.message,
      isRead: false,
      relatedId: data.relatedId || '',
      createdAt: new Date().toISOString(),
    };
    db.notifications.unshift(notif);
    persistLocalStoreSync();
    return normalizeDoc(notif);
  },

  async markNotificationRead(id: string, userId: string): Promise<any | null> {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      return normalizeDoc(
        await NotificationModel.findOneAndUpdate({ _id: id, userId }, { $set: { isRead: true } }, { new: true }).lean()
      );
    }
    const db = loadLocalStore();
    const idx = db.notifications.findIndex(
      (n) => String(n._id) === String(id) && String(n.userId) === String(userId)
    );
    if (idx === -1) return null;
    db.notifications[idx].isRead = true;
    persistLocalStoreSync();
    return normalizeDoc(db.notifications[idx]);
  },

  async markNotificationUnread(id: string, userId: string): Promise<any | null> {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      return normalizeDoc(
        await NotificationModel.findOneAndUpdate({ _id: id, userId }, { $set: { isRead: false } }, { new: true }).lean()
      );
    }
    const db = loadLocalStore();
    const idx = db.notifications.findIndex(
      (n) => String(n._id) === String(id) && String(n.userId) === String(userId)
    );
    if (idx === -1) return null;
    db.notifications[idx].isRead = false;
    persistLocalStoreSync();
    return normalizeDoc(db.notifications[idx]);
  },

  async markAllNotificationsRead(userId: string): Promise<void> {
    if (isMongoConnected()) {
      await NotificationModel.updateMany({ userId, isRead: false }, { $set: { isRead: true } });
      return;
    }
    const db = loadLocalStore();
    let changed = false;
    for (const n of db.notifications) {
      if (String(n.userId) === String(userId) && !n.isRead) {
        n.isRead = true;
        changed = true;
      }
    }
    if (changed) persistLocalStoreSync();
  },

  async deleteNotificationById(id: string, userId: string): Promise<boolean> {
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return false;
      const res = await NotificationModel.findOneAndDelete({ _id: id, userId });
      return Boolean(res);
    }
    const db = loadLocalStore();
    const before = db.notifications.length;
    db.notifications = db.notifications.filter(
      (n) => !(String(n._id) === String(id) && String(n.userId) === String(userId))
    );
    if (db.notifications.length === before) return false;
    persistLocalStoreSync();
    return true;
  },

  async clearNotificationsByUser(userId: string): Promise<number> {
    if (isMongoConnected()) {
      const res = await NotificationModel.deleteMany({ userId });
      return res.deletedCount || 0;
    }
    const db = loadLocalStore();
    const before = db.notifications.length;
    db.notifications = db.notifications.filter((n) => String(n.userId) !== String(userId));
    const deleted = before - db.notifications.length;
    if (deleted > 0) persistLocalStoreSync();
    return deleted;
  },

  // ---------------- REFILL HISTORY & AUDIT LOGS ----------------
  async findRefillHistory(ownerIds: string[]): Promise<any[]> {
    if (isMongoConnected()) {
      const docs = await RefillHistoryModel.find({ ownerId: { $in: ownerIds } })
        .sort({ refilledAt: -1 })
        .limit(100)
        .lean();
      return docs.map(normalizeDoc);
    }
    return loadLocalStore()
      .refillHistory.filter((r) => ownerIds.includes(String(r.ownerId)))
      .sort((a, b) => new Date(b.refilledAt).getTime() - new Date(a.refilledAt).getTime())
      .slice(0, 100)
      .map(normalizeDoc);
  },

  async createAuditLog(data: {
    actorId?: string | null;
    actorName: string;
    actorRole: string;
    action: string;
    entityType: string;
    entityId?: string;
    summary: string;
  }): Promise<any> {
    if (isMongoConnected()) {
      const doc = await AuditLogModel.create(data);
      return normalizeDoc(doc);
    }
    const db = loadLocalStore();
    const entry = {
      _id: generateObjectId(),
      actorId: data.actorId ? String(data.actorId) : null,
      actorName: data.actorName,
      actorRole: data.actorRole,
      action: data.action,
      entityType: data.entityType,
      entityId: data.entityId || '',
      summary: data.summary,
      createdAt: new Date().toISOString(),
    };
    db.auditLogs.unshift(entry);
    if (db.auditLogs.length > 500) db.auditLogs.length = 500;
    persistLocalStoreSync();
    return normalizeDoc(entry);
  },

  async findAuditLogs(
    filter: { actorId?: string; actorIds?: string[]; entityTypes?: string[] } = {},
    limit = 100
  ): Promise<any[]> {
    if (isMongoConnected()) {
      const query: Record<string, any> = {};
      if (filter.actorIds && filter.actorIds.length > 0) {
        query.actorId = { $in: filter.actorIds };
      } else if (filter.actorId) {
        query.actorId = filter.actorId;
      }
      if (filter.entityTypes && filter.entityTypes.length > 0) {
        query.entityType = { $in: filter.entityTypes };
      }
      const docs = await AuditLogModel.find(query).sort({ createdAt: -1 }).limit(limit).lean();
      return docs.map(normalizeDoc);
    }
    return loadLocalStore()
      .auditLogs.filter((a) => {
        if (filter.actorIds && filter.actorIds.length > 0) {
          if (!a.actorId || !filter.actorIds.includes(String(a.actorId))) return false;
        } else if (filter.actorId && String(a.actorId) !== String(filter.actorId)) {
          return false;
        }
        if (filter.entityTypes && filter.entityTypes.length > 0) {
          if (!filter.entityTypes.includes(a.entityType)) return false;
        }
        return true;
      })
      .slice(0, limit)
      .map(normalizeDoc);
  },
};
