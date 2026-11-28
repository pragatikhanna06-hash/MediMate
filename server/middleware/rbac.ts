import type { Request, Response, NextFunction } from 'express';
import { store } from '../services/store.ts';

export function authorizeRoles(...allowedRoles: Array<'patient' | 'caregiver' | 'admin'>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        message: 'You do not have permission to perform this action.',
      });
      return;
    }
    next();
  };
}

export function ensurePatientWriteAccess(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return;
  }
  if (req.user.role === 'caregiver') {
    res.status(403).json({
      success: false,
      message: 'Caregivers have read-only access to patient medication records.',
    });
    return;
  }
  if (req.user.role !== 'patient') {
    res.status(403).json({
      success: false,
      message: 'Only patients can modify family medication records.',
    });
    return;
  }
  next();
}

export async function getReadableOwnerIds(user: {
  id: string;
  role: 'patient' | 'caregiver' | 'admin';
}): Promise<string[]> {
  if (user.role === 'patient') {
    return [user.id];
  }
  if (user.role === 'caregiver') {
    const connections = await store.findCaregiverConnections({
      caregiverId: user.id,
      status: 'active',
    });
    return connections.map((c) => String(c.patientId));
  }
  return [];
}
