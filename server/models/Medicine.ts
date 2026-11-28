import mongoose, { Schema, Document, Types } from 'mongoose';

export type MedicineType = 'Tablet' | 'Capsule' | 'Syrup' | 'Injection' | 'Drops' | 'Other';

export interface IMedicine extends Document {
  ownerId: Types.ObjectId;
  familyMemberId: Types.ObjectId;
  medicineName: string;
  genericName?: string;
  dosage: string;
  quantityPerDose: number;
  medicineType: MedicineType;
  instructions?: string;
  frequency: string;
  doseTimes: string[];
  startDate: Date;
  endDate?: Date | null;
  totalStock: number;
  remainingStock: number;
  lowStockThreshold: number;
  notes?: string;
  isActive: boolean;
  isArchived?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const medicineSchema = new Schema<IMedicine>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    familyMemberId: { type: Schema.Types.ObjectId, ref: 'FamilyMember', required: true, index: true },
    medicineName: { type: String, required: true, trim: true, maxlength: 120 },
    genericName: { type: String, trim: true, maxlength: 120, default: '' },
    dosage: { type: String, required: true, trim: true, maxlength: 60 },
    quantityPerDose: { type: Number, required: true, min: 0.25, max: 50, default: 1 },
    medicineType: {
      type: String,
      enum: ['Tablet', 'Capsule', 'Syrup', 'Injection', 'Drops', 'Other'],
      default: 'Tablet',
    },
    instructions: { type: String, trim: true, maxlength: 250, default: '' },
    frequency: { type: String, required: true, trim: true, default: 'Once Daily' },
    doseTimes: { type: [String], required: true, validate: (v: string[]) => Array.isArray(v) && v.length > 0 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, default: null },
    totalStock: { type: Number, required: true, min: 0 },
    remainingStock: { type: Number, required: true, min: 0 },
    lowStockThreshold: { type: Number, required: true, min: 0, default: 5 },
    notes: { type: String, maxlength: 500, default: '' },
    isActive: { type: Boolean, default: true, index: true },
    isArchived: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

medicineSchema.index({ ownerId: 1, isActive: 1 });
medicineSchema.index({ familyMemberId: 1, isActive: 1 });

export const MedicineModel =
  mongoose.models.Medicine || mongoose.model<IMedicine>('Medicine', medicineSchema);
