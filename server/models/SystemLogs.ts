import mongoose, { Schema, Document, Types } from 'mongoose';

export type NotificationType =
  | 'upcoming_dose'
  | 'missed_dose'
  | 'low_stock'
  | 'critical_refill'
  | 'caregiver_invite'
  | 'account';

export interface INotification extends Document {
  userId: Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  relatedId?: string;
  createdAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: ['upcoming_dose', 'missed_dose', 'low_stock', 'critical_refill', 'caregiver_invite', 'account'],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    message: { type: String, required: true, trim: true, maxlength: 400 },
    isRead: { type: Boolean, default: false, index: true },
    relatedId: { type: String, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

notificationSchema.index({ userId: 1, createdAt: -1 });

export const NotificationModel =
  mongoose.models.Notification || mongoose.model<INotification>('Notification', notificationSchema);

export interface IRefillHistory extends Document {
  ownerId: Types.ObjectId;
  medicineId: Types.ObjectId;
  familyMemberId: Types.ObjectId;
  quantityAdded: number;
  previousStock: number;
  newStock: number;
  notes?: string;
  refilledAt: Date;
}

const refillHistorySchema = new Schema<IRefillHistory>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    medicineId: { type: Schema.Types.ObjectId, ref: 'Medicine', required: true, index: true },
    familyMemberId: { type: Schema.Types.ObjectId, ref: 'FamilyMember', required: true },
    quantityAdded: { type: Number, required: true, min: 1 },
    previousStock: { type: Number, required: true, min: 0 },
    newStock: { type: Number, required: true, min: 0 },
    notes: { type: String, maxlength: 250, default: '' },
    refilledAt: { type: Date, default: Date.now },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const RefillHistoryModel =
  mongoose.models.RefillHistory || mongoose.model<IRefillHistory>('RefillHistory', refillHistorySchema);

export interface IAuditLog extends Document {
  actorId?: Types.ObjectId | null;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    actorId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    actorName: { type: String, required: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true, index: true },
    entityType: { type: String, required: true },
    entityId: { type: String, default: '' },
    summary: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

auditLogSchema.index({ createdAt: -1 });

export const AuditLogModel =
  mongoose.models.AuditLog || mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
