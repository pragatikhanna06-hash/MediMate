import type { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../services/tokenService.ts';
import { store } from '../services/store.ts';

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'patient' | 'caregiver' | 'admin';
  profileImage?: string;
  isActive: boolean;
  preferences?: {
    theme: 'light' | 'dark';
    browserNotifications: boolean;
    lowStockAlerts: boolean;
    doseReminders: boolean;
  };
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export async function authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      res.status(401).json({ success: false, message: 'Authentication token missing.' });
      return;
    }

    const payload = verifyAccessToken(token);
    const user = await store.findUserById(payload.sub);
    if (!user) {
      res.status(401).json({ success: false, message: 'User account not found.' });
      return;
    }

    if (!user.isActive) {
      res.status(403).json({
        success: false,
        message: 'Your account has been deactivated. Please contact an administrator.',
      });
      return;
    }

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      profileImage: user.profileImage,
      isActive: user.isActive,
      preferences: user.preferences,
    };
    next();
  } catch {
    res.status(401).json({ success: false, message: 'Invalid or expired access token.' });
  }
}

export function verifyCookieOrigin(req: Request, res: Response, next: NextFunction): void {
  const origin = req.headers.origin;
  const forwardedHost = (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim();
  const host = forwardedHost || req.headers.host;

  if (origin) {
    if (host) {
      try {
        const originHost = new URL(origin).host;
        if (originHost === host) {
          next();
          return;
        }
      } catch {
        // invalid Origin URL
      }
    }
    res.status(403).json({ success: false, message: 'Origin verification failed.' });
    return;
  }

  if (host) {
    // Same-origin or direct server-side/curl request without cross-site Origin header
    next();
    return;
  }

  res.status(403).json({ success: false, message: 'Origin verification failed.' });
}

function stripOperators(value: any): any {
  if (Array.isArray(value)) {
    return value.map(stripOperators);
  }
  if (value !== null && typeof value === 'object') {
    const clean: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) {
      if (k.startsWith('$') || k.includes('.')) {
        continue;
      }
      clean[k] = stripOperators(v);
    }
    return clean;
  }
  return value;
}

export function sanitizeNoSql(req: Request, _res: Response, next: NextFunction): void {
  if (req.body && typeof req.body === 'object') {
    req.body = stripOperators(req.body);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = stripOperators(req.params);
  }
  next();
}
