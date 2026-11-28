import React, { useEffect, useState } from 'react';
import { Lock, Save, User } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { apiRequest } from '../services/api';
import { Avatar } from '../components/common/Avatar';
import { PageHeader } from '../components/common/PageHeader';
import { requestBrowserNotificationPermission } from '../utils/browserNotifications';

const PRESET_AVATARS = [
  { label: 'Maya', url: '/src/assets/images/avatar_patient_maya_1795860260235.jpg' },
  { label: 'Ananya', url: '/src/assets/images/avatar_caregiver_ananya_1795860261670.jpg' },
  { label: 'Rajesh', url: '/src/assets/images/avatar_senior_rajesh_1795860260880.jpg' },
];

export function Settings() {
  const { user, setUserLocal } = useAuth();
  const { theme, setTheme } = useTheme();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [profileImage, setProfileImage] = useState(user?.profileImage || '');
  const [browserNotifications, setBrowserNotifications] = useState(
    user?.preferences?.browserNotifications ?? true
  );
  const [lowStockAlerts, setLowStockAlerts] = useState(user?.preferences?.lowStockAlerts ?? true);
  const [doseReminders, setDoseReminders] = useState(user?.preferences?.doseReminders ?? true);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (!user) return;
    setName(user.name || '');
    setPhone(user.phone || '');
    setProfileImage(user.profileImage || '');
    setBrowserNotifications(user.preferences?.browserNotifications ?? true);
    setLowStockAlerts(user.preferences?.lowStockAlerts ?? true);
    setDoseReminders(user.preferences?.doseReminders ?? true);
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      toast.error('Full name must be at least 2 characters.');
      return;
    }
    if (phone.trim().length < 7) {
      toast.error('Please enter a valid phone number.');
      return;
    }
    setSavingProfile(true);
    try {
      if (browserNotifications) {
        await requestBrowserNotificationPermission();
      }
      const res = await apiRequest<{ data: { user: any } }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          profileImage,
          preferences: {
            theme,
            browserNotifications,
            lowStockAlerts,
            doseReminders,
          },
        }),
      });
      setUserLocal(res.data.user);
      toast.success('Profile & preferences saved');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8 || !/[A-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      toast.error('New password must be 8+ characters and include an uppercase letter and a number.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      toast.error('New passwords do not match.');
      return;
    }
    setSavingPassword(true);
    try {
      await apiRequest('/api/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      toast.success('Password updated successfully');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update password.');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        kicker="Account & Preferences"
        title="Profile & Settings"
        description="Manage your personal details, appearance theme, notification preferences, and security."
      />

      {/* Profile & Preferences */}
      <form onSubmit={handleSaveProfile} className="mm-surface p-6 space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-white/[0.06]">
          <div className="w-8 h-8 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-600 dark:text-teal-400">
            <User className="w-4 h-4" />
          </div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Account Profile &amp; Preferences
          </h2>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <Avatar src={profileImage} name={name || user?.name || 'User'} size="xl" />
          <div>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mb-2">
              Choose Profile Avatar
            </p>
            <div className="flex flex-wrap gap-2">
              {PRESET_AVATARS.map((av) => (
                <button
                  key={av.url}
                  type="button"
                  onClick={() => setProfileImage(av.url)}
                  className={`px-3 py-1.5 rounded-lg border text-xs flex items-center gap-2 cursor-pointer transition-colors ${
                    profileImage === av.url
                      ? 'border-teal-500 bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 font-medium'
                      : 'border-slate-200 dark:border-white/[0.1] text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-white/[0.2]'
                  }`}
                >
                  <img
                    src={av.url}
                    alt={av.label}
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-full object-cover"
                  />
                  <span>{av.label}</span>
                </button>
              ))}
              {profileImage && (
                <button
                  type="button"
                  onClick={() => setProfileImage('')}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/[0.1] text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  Use Initials
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mm-input px-3.5 py-2.5"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Phone Number
            </label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mm-input px-3.5 py-2.5"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              disabled
              value={user?.email || ''}
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-100 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.06] text-sm text-slate-500 cursor-not-allowed"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Theme Preference
            </label>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100/90 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.06] w-fit">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`px-4 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                  theme === 'light'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Light Mode
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`px-4 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                  theme === 'dark'
                    ? 'bg-[#0D1829] text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Dark Mode
              </button>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-white/[0.06] space-y-3">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Notification Preferences</p>
          <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={doseReminders}
              onChange={(e) => setDoseReminders(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-700 text-teal-600 focus:ring-teal-500"
            />
            <span>In-app upcoming and due dose reminders</span>
          </label>
          <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={lowStockAlerts}
              onChange={(e) => setLowStockAlerts(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-700 text-teal-600 focus:ring-teal-500"
            />
            <span>Low stock and critical refill notifications</span>
          </label>
          <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={browserNotifications}
              onChange={(e) => setBrowserNotifications(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-700 text-teal-600 focus:ring-teal-500"
            />
            <span>Browser desktop notifications when tab is active</span>
          </label>
        </div>

        <div className="flex justify-end pt-1">
          <button type="submit" disabled={savingProfile} className="mm-btn-primary py-2.5">
            <Save className="w-4 h-4" />
            <span>{savingProfile ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </form>

      {/* Change Password */}
      <form onSubmit={handleChangePassword} className="mm-surface p-6 space-y-4">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-white/[0.06]">
          <div className="w-8 h-8 rounded-lg bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-600 dark:text-sky-400">
            <Lock className="w-4 h-4" />
          </div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">Update Password</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current Password"
            className="mm-input px-3.5 py-2.5"
          />
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New Password (8+ chars)"
            className="mm-input px-3.5 py-2.5"
          />
          <input
            type="password"
            required
            minLength={8}
            value={confirmNewPassword}
            onChange={(e) => setConfirmNewPassword(e.target.value)}
            placeholder="Confirm New Password"
            className="mm-input px-3.5 py-2.5"
          />
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          Password must be at least 8 characters and include at least one uppercase letter and one number.
        </p>

        <div className="flex justify-end">
          <button type="submit" disabled={savingPassword} className="mm-btn-secondary py-2.5">
            {savingPassword ? 'Updating...' : 'Change Password'}
          </button>
        </div>
      </form>
    </div>
  );
}
