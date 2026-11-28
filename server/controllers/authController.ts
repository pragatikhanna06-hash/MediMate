import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import { store } from '../services/store.ts';
import {
  clearRefreshCookie,
  hashToken,
  setRefreshCookie,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../services/tokenService.ts';

export async function register(req: Request, res: Response): Promise<void> {
  const { name, email, phone, password, role } = req.body;
  const safeRole: 'patient' | 'caregiver' = role === 'caregiver' ? 'caregiver' : 'patient';

  const existing = await store.findUserByEmail(email);
  if (existing) {
    res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    return;
  }

  const hashedPassword = await bcrypt.hash(password, 12);
  const created = await store.createUser({
    name: String(name).trim(),
    email: String(email).toLowerCase().trim(),
    phone: String(phone).trim(),
    password: hashedPassword,
    role: safeRole,
    isActive: true,
  });

  const accessToken = signAccessToken({ id: created.id, role: created.role, email: created.email });
  const refreshToken = signRefreshToken(created.id);
  await store.updateUserById(created.id, { refreshTokenHash: hashToken(refreshToken) });
  setRefreshCookie(res, refreshToken);

  await store.createNotification({
    userId: created.id,
    type: 'account',
    title: 'Welcome to MediMate',
    message:
      safeRole === 'patient'
        ? 'Your family health workspace is ready. Start by adding family members and medicines.'
        : 'Your caregiver workspace is active. Accept invitations from patients to view their medication schedules.',
  });

  await store.createAuditLog({
    actorId: created.id,
    actorName: created.name,
    actorRole: created.role,
    action: 'USER_REGISTERED',
    entityType: 'User',
    entityId: created.id,
    summary: `${created.name} registered a ${created.role} account.`,
  });

  res.status(201).json({
    success: true,
    message: 'Account created successfully.',
    data: {
      user: created,
      accessToken,
    },
  });
}

export async function login(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body;
  const user = await store.findUserByEmail(String(email), true);
  if (!user) {
    res.status(401).json({ success: false, message: 'Invalid email or password.' });
    return;
  }

  if (!user.isActive) {
    res.status(403).json({
      success: false,
      message: 'This account has been deactivated by an administrator.',
    });
    return;
  }

  const valid = await bcrypt.compare(String(password), user.password);
  if (!valid) {
    res.status(401).json({ success: false, message: 'Invalid email or password.' });
    return;
  }

  const accessToken = signAccessToken({ id: user.id, role: user.role, email: user.email });
  const refreshToken = signRefreshToken(user.id);
  await store.updateUserById(user.id, { refreshTokenHash: hashToken(refreshToken) });
  setRefreshCookie(res, refreshToken);

  const sanitized = await store.findUserById(user.id);

  await store.createAuditLog({
    actorId: user.id,
    actorName: user.name,
    actorRole: user.role,
    action: 'USER_LOGIN',
    entityType: 'User',
    entityId: user.id,
    summary: `${user.name} signed in.`,
  });

  res.json({
    success: true,
    message: 'Signed in successfully.',
    data: {
      user: sanitized,
      accessToken,
    },
  });
}

export async function refresh(req: Request, res: Response): Promise<void> {
  const token = req.cookies?.medimate_rt;
  if (!token) {
    res.status(401).json({ success: false, message: 'Session expired. Please sign in again.' });
    return;
  }

  try {
    const payload = verifyRefreshToken(token);
    const user = await store.findUserById(payload.sub, true);
    if (!user || !user.isActive) {
      clearRefreshCookie(res);
      res.status(401).json({ success: false, message: 'Account unavailable.' });
      return;
    }

    const incomingHash = hashToken(token);
    if (!user.refreshTokenHash || user.refreshTokenHash !== incomingHash) {
      // Possible refresh token reuse — revoke active refresh session
      await store.updateUserById(user.id, { refreshTokenHash: null });
      clearRefreshCookie(res);
      res.status(401).json({ success: false, message: 'Session invalidated. Please sign in again.' });
      return;
    }

    // Rotate refresh token
    const nextRefreshToken = signRefreshToken(user.id);
    const nextAccessToken = signAccessToken({ id: user.id, role: user.role, email: user.email });
    await store.updateUserById(user.id, { refreshTokenHash: hashToken(nextRefreshToken) });
    setRefreshCookie(res, nextRefreshToken);

    const sanitized = await store.findUserById(user.id);
    res.json({
      success: true,
      data: {
        user: sanitized,
        accessToken: nextAccessToken,
      },
    });
  } catch {
    clearRefreshCookie(res);
    res.status(401).json({ success: false, message: 'Invalid refresh session.' });
  }
}

export async function logout(req: Request, res: Response): Promise<void> {
  const token = req.cookies?.medimate_rt;
  if (token) {
    try {
      const payload = verifyRefreshToken(token);
      await store.updateUserById(payload.sub, { refreshTokenHash: null });
    } catch {
      // ignore invalid token during logout
    }
  }
  clearRefreshCookie(res);
  res.json({ success: true, message: 'Logged out successfully.' });
}

export async function getMe(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return;
  }
  const user = await store.findUserById(req.user.id);
  res.json({ success: true, data: { user } });
}

export async function updateProfile(req: Request, res: Response): Promise<void> {
  if (!req.user) return;
  const { name, phone, profileImage, preferences } = req.body;
  const updates: Record<string, any> = {};
  if (typeof name === 'string' && name.trim().length >= 2) updates.name = name.trim();
  if (typeof phone === 'string' && phone.trim().length >= 7) updates.phone = phone.trim();
  if (typeof profileImage === 'string') {
    if (profileImage === '' || profileImage.startsWith('/src/') || profileImage.startsWith('data:image/')) {
      updates.profileImage = profileImage;
    }
  }
  if (preferences && typeof preferences === 'object') {
    updates.preferences = {
      theme: preferences.theme === 'light' ? 'light' : 'dark',
      browserNotifications: Boolean(preferences.browserNotifications),
      lowStockAlerts: Boolean(preferences.lowStockAlerts),
      doseReminders: Boolean(preferences.doseReminders),
    };
  }

  const updated = await store.updateUserById(req.user.id, updates);
  res.json({ success: true, message: 'Profile updated successfully.', data: { user: updated } });
}

export async function changePassword(req: Request, res: Response): Promise<void> {
  if (!req.user) return;
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword || String(newPassword).length < 8) {
    res.status(400).json({
      success: false,
      message: 'Please provide your current password and a new password of at least 8 characters.',
    });
    return;
  }

  const user = await store.findUserById(req.user.id, true);
  if (!user) {
    res.status(404).json({ success: false, message: 'User not found.' });
    return;
  }

  const valid = await bcrypt.compare(String(currentPassword), user.password);
  if (!valid) {
    res.status(400).json({ success: false, message: 'Current password is incorrect.' });
    return;
  }

  const hashedPassword = await bcrypt.hash(String(newPassword), 12);
  await store.updateUserById(user.id, { password: hashedPassword });
  await store.createAuditLog({
    actorId: user.id,
    actorName: user.name,
    actorRole: user.role,
    action: 'PASSWORD_CHANGED',
    entityType: 'User',
    entityId: user.id,
    summary: `${user.name} updated their account password.`,
  });

  res.json({ success: true, message: 'Password updated successfully.' });
}

export async function forgotPassword(req: Request, res: Response): Promise<void> {
  const { email } = req.body;
  if (!email) {
    res.status(400).json({ success: false, message: 'Email address is required.' });
    return;
  }
  const user = await store.findUserByEmail(String(email), true);
  if (user) {
    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = hashToken(rawToken);
    const expires = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    await store.updateUserById(user.id, { resetTokenHash: tokenHash, resetTokenExpires: expires });
    // In production, send via email service; never expose raw reset tokens in API responses
    res.json({
      success: true,
      message: 'If an account matches that email, a password reset link has been dispatched.',
    });
    return;
  }
  res.json({
    success: true,
    message: 'If an account matches that email, a password reset link has been dispatched.',
  });
}

export async function resetPassword(req: Request, res: Response): Promise<void> {
  const { email, token, newPassword } = req.body;
  const pwd = String(newPassword || '');
  if (!email || !token || pwd.length < 8 || !/[A-Z]/.test(pwd) || !/[0-9]/.test(pwd)) {
    res.status(400).json({
      success: false,
      message: 'Valid email, reset token, and password (8+ chars, 1 uppercase, 1 number) are required.',
    });
    return;
  }
  const user = await store.findUserByEmail(String(email), true);
  if (!user || !user.resetTokenHash || !user.resetTokenExpires) {
    res.status(400).json({ success: false, message: 'Invalid or expired reset token.' });
    return;
  }
  if (new Date(user.resetTokenExpires).getTime() < Date.now()) {
    res.status(400).json({ success: false, message: 'Reset token has expired.' });
    return;
  }
  if (hashToken(String(token)) !== user.resetTokenHash) {
    res.status(400).json({ success: false, message: 'Invalid reset token.' });
    return;
  }

  const hashedPassword = await bcrypt.hash(pwd, 12);
  await store.updateUserById(user.id, {
    password: hashedPassword,
    resetTokenHash: null,
    resetTokenExpires: null,
    refreshTokenHash: null,
  });

  await store.createAuditLog({
    actorId: user.id,
    actorName: user.name,
    actorRole: user.role,
    action: 'PASSWORD_RESET',
    entityType: 'User',
    entityId: user.id,
    summary: `${user.name} completed a password reset.`,
  });

  res.json({ success: true, message: 'Password reset successfully. You may now log in.' });
}

export async function getAdminBootstrapStatus(_req: Request, res: Response): Promise<void> {
  const adminCount = await store.countUsers({ role: 'admin' });
  res.json({
    success: true,
    data: {
      adminClaimed: adminCount > 0,
    },
  });
}

export async function claimInitialAdmin(req: Request, res: Response): Promise<void> {
  const adminCount = await store.countUsers({ role: 'admin' });
  if (adminCount > 0) {
    res.status(403).json({
      success: false,
      message: 'An administrator account has already been initialized.',
    });
    return;
  }

  const { name, email, phone, password } = req.body;
  if (!name || !email || !password || String(password).length < 8) {
    res.status(400).json({
      success: false,
      message: 'Name, email, and an 8+ character password are required.',
    });
    return;
  }

  const existing = await store.findUserByEmail(email);
  if (existing) {
    res.status(409).json({ success: false, message: 'Email is already registered.' });
    return;
  }

  const hashedPassword = await bcrypt.hash(String(password), 12);
  const adminUser = await store.createUser({
    name: String(name).trim(),
    email: String(email).toLowerCase().trim(),
    phone: String(phone || '+1-555-0100').trim(),
    password: hashedPassword,
    role: 'admin',
    isActive: true,
  });

  const accessToken = signAccessToken({ id: adminUser.id, role: adminUser.role, email: adminUser.email });
  const refreshToken = signRefreshToken(adminUser.id);
  await store.updateUserById(adminUser.id, { refreshTokenHash: hashToken(refreshToken) });
  setRefreshCookie(res, refreshToken);

  await store.createAuditLog({
    actorId: adminUser.id,
    actorName: adminUser.name,
    actorRole: adminUser.role,
    action: 'ADMIN_INITIALIZED',
    entityType: 'User',
    entityId: adminUser.id,
    summary: `Initial administrator account (${adminUser.email}) claimed.`,
  });

  res.status(201).json({
    success: true,
    message: 'Administrator account created and signed in.',
    data: {
      user: adminUser,
      accessToken,
    },
  });
}
