import mongoose, { Schema, Document } from 'mongoose';

export type UserRole = 'patient' | 'caregiver' | 'admin';

export interface IUser extends Document {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: UserRole;
  profileImage?: string;
  isActive: boolean;
  refreshTokenHash?: string | null;
  resetTokenHash?: string | null;
  resetTokenExpires?: Date | null;
  preferences: {
    theme: 'light' | 'dark';
    browserNotifications: boolean;
    lowStockAlerts: boolean;
    doseReminders: boolean;
  };
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    phone: { type: String, required: true, trim: true, maxlength: 25 },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ['patient', 'caregiver', 'admin'], default: 'patient', index: true },
    profileImage: { type: String, default: '' },
    isActive: { type: Boolean, default: true, index: true },
    refreshTokenHash: { type: String, default: null, select: false },
    resetTokenHash: { type: String, default: null, select: false },
    resetTokenExpires: { type: Date, default: null, select: false },
    preferences: {
      theme: { type: String, enum: ['light', 'dark'], default: 'dark' },
      browserNotifications: { type: Boolean, default: true },
      lowStockAlerts: { type: Boolean, default: true },
      doseReminders: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

export const UserModel = mongoose.models.User || mongoose.model<IUser>('User', userSchema);
