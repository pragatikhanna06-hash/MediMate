import type { Request, Response } from 'express';
import { store } from '../services/store.ts';

export async function listNotifications(req: Request, res: Response): Promise<void> {
  const typeFilter = typeof req.query.type === 'string' ? req.query.type : undefined;
  const [allNotifications, filtered] = await Promise.all([
    store.findNotifications(req.user!.id),
    typeFilter && typeFilter !== 'all' ? store.findNotifications(req.user!.id, typeFilter) : Promise.resolve(null),
  ]);
  const unreadCount = allNotifications.filter((n) => !n.isRead).length;
  res.json({
    success: true,
    data: {
      notifications: filtered ?? allNotifications,
      unreadCount,
    },
  });
}

export async function markNotificationRead(req: Request, res: Response): Promise<void> {
  const updated = await store.markNotificationRead(req.params.id, req.user!.id);
  if (!updated) {
    res.status(404).json({ success: false, message: 'Notification not found.' });
    return;
  }
  res.json({ success: true, data: { notification: updated } });
}

export async function markNotificationUnread(req: Request, res: Response): Promise<void> {
  const updated = await store.markNotificationUnread(req.params.id, req.user!.id);
  if (!updated) {
    res.status(404).json({ success: false, message: 'Notification not found.' });
    return;
  }
  res.json({ success: true, data: { notification: updated } });
}

export async function markAllNotificationsRead(req: Request, res: Response): Promise<void> {
  await store.markAllNotificationsRead(req.user!.id);
  res.json({ success: true, message: 'All notifications marked as read.' });
}

export async function deleteNotification(req: Request, res: Response): Promise<void> {
  const removed = await store.deleteNotificationById(req.params.id, req.user!.id);
  if (!removed) {
    res.status(404).json({ success: false, message: 'Notification not found.' });
    return;
  }
  res.json({ success: true, message: 'Notification deleted.' });
}

export async function clearAllNotifications(req: Request, res: Response): Promise<void> {
  const deletedCount = await store.clearNotificationsByUser(req.user!.id);
  res.json({
    success: true,
    message: deletedCount > 0 ? `Cleared ${deletedCount} notifications.` : 'Notification history cleared.',
    data: { deletedCount },
  });
}
