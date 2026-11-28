import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IFamilyMember extends Document {
  ownerId: Types.ObjectId;
  name: string;
  age: number;
  relationship: string;
  gender?: string;
  phone?: string;
  profileImage?: string;
  notes?: string;
  isArchived?: boolean;
  emergencyContact?: {
    name?: string;
    phone?: string;
    relation?: string;
  };
  healthInfo?: {
    bloodGroup?: string;
    allergies?: string;
    conditions?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const familyMemberSchema = new Schema<IFamilyMember>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    age: { type: Number, required: true, min: 0, max: 130 },
    relationship: { type: String, required: true, trim: true, maxlength: 50 },
    gender: { type: String, trim: true, default: '' },
    phone: { type: String, trim: true, maxlength: 25, default: '' },
    profileImage: { type: String, default: '' },
    notes: { type: String, maxlength: 500, default: '' },
    isArchived: { type: Boolean, default: false, index: true },
    emergencyContact: {
      name: { type: String, default: '' },
      phone: { type: String, default: '' },
      relation: { type: String, default: '' },
    },
    healthInfo: {
      bloodGroup: { type: String, default: '' },
      allergies: { type: String, default: '' },
      conditions: { type: String, default: '' },
    },
  },
  { timestamps: true }
);

familyMemberSchema.index({ ownerId: 1, name: 1 });

export const FamilyMemberModel =
  mongoose.models.FamilyMember || mongoose.model<IFamilyMember>('FamilyMember', familyMemberSchema);
