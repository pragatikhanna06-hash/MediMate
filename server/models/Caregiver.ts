import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ICaregiverInvitation extends Document {
  patientId: Types.ObjectId;
  caregiverEmail: string;
  caregiverId?: Types.ObjectId | null;
  relationshipLabel: string;
  status: 'pending' | 'accepted' | 'rejected' | 'revoked';
  createdAt: Date;
  updatedAt: Date;
}

const caregiverInvitationSchema = new Schema<ICaregiverInvitation>(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    caregiverEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
    caregiverId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    relationshipLabel: { type: String, trim: true, default: 'Family Caregiver' },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected', 'revoked'],
      default: 'pending',
      index: true,
    },
  },
  { timestamps: true }
);

export const CaregiverInvitationModel =
  mongoose.models.CaregiverInvitation ||
  mongoose.model<ICaregiverInvitation>('CaregiverInvitation', caregiverInvitationSchema);

export interface ICaregiverConnection extends Document {
  patientId: Types.ObjectId;
  caregiverId: Types.ObjectId;
  relationshipLabel: string;
  accessLevel: 'read-only';
  status: 'active' | 'paused' | 'revoked';
  createdAt: Date;
  updatedAt: Date;
}

const caregiverConnectionSchema = new Schema<ICaregiverConnection>(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    caregiverId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    relationshipLabel: { type: String, trim: true, default: 'Family Caregiver' },
    accessLevel: { type: String, enum: ['read-only'], default: 'read-only' },
    status: { type: String, enum: ['active', 'paused', 'revoked'], default: 'active', index: true },
  },
  { timestamps: true }
);

caregiverConnectionSchema.index({ patientId: 1, caregiverId: 1 }, { unique: true });

export const CaregiverConnectionModel =
  mongoose.models.CaregiverConnection ||
  mongoose.model<ICaregiverConnection>('CaregiverConnection', caregiverConnectionSchema);
