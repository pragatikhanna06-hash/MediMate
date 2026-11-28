import mongoose, { Schema, Document, Types } from 'mongoose';

export type DoseStatus = 'taken' | 'skipped' | 'missed';

export interface IDoseLog extends Document {
  ownerId: Types.ObjectId;
  familyMemberId: Types.ObjectId;
  medicineId: Types.ObjectId;
  scheduledDate: string; // YYYY-MM-DD
  scheduledTime: string; // HH:mm
  status: DoseStatus;
  takenAt?: Date | null;
  quantityDeducted: number;
  correctedAt?: Date | null;
  correctionNote?: string;
  isArchived?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const doseLogSchema = new Schema<IDoseLog>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    familyMemberId: { type: Schema.Types.ObjectId, ref: 'FamilyMember', required: true, index: true },
    medicineId: { type: Schema.Types.ObjectId, ref: 'Medicine', required: true, index: true },
    scheduledDate: { type: String, required: true, index: true },
    scheduledTime: { type: String, required: true },
    status: { type: String, enum: ['taken', 'skipped', 'missed'], required: true, index: true },
    takenAt: { type: Date, default: null },
    quantityDeducted: { type: Number, default: 0, min: 0 },
    correctedAt: { type: Date, default: null },
    correctionNote: { type: String, maxlength: 250, default: '' },
    isArchived: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

// Prevent duplicate dose logging and double stock deductions for the same scheduled slot
doseLogSchema.index({ medicineId: 1, scheduledDate: 1, scheduledTime: 1 }, { unique: true });
doseLogSchema.index({ ownerId: 1, scheduledDate: 1 });

export const DoseLogModel =
  mongoose.models.DoseLog || mongoose.model<IDoseLog>('DoseLog', doseLogSchema);
