import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  Eye,
  EyeOff,
  HeartPulse,
  Lock,
  Mail,
  Moon,
  Shield,
  Sun,
  Users,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { apiRequest } from '../services/api';
import { BrandMark } from '../components/common/BrandMark';

const FEATURE_HIGHLIGHTS = [
  {
    icon: HeartPulse,
    title: 'Smart Medication Tracking',
    description: 'Precision daily dose schedules with one-click logging and automatic inventory deductions.',
  },
  {
    icon: Users,
    title: 'Family Care Management',
    description: 'Coordinate prescriptions for every household member and share read-only caregiver visibility.',
  },
  {
    icon: BellRing,
    title: 'Intelligent Refill Alerts',
    description: 'Predictive days-remaining forecasts alert you before critical medications run out.',
  },
];

export function Login() {
  const { login, claimAdmin } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotTab, setForgotTab] = useState<'request' | 'reset'>('request');
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);

  const [adminClaimed, setAdminClaimed] = useState(true);
  const [claimModalOpen, setClaimModalOpen] = useState(false);
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPhone, setAdminPhone] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [claimLoading, setClaimLoading] = useState(false);

  useEffect(() => {
    try {
      const remembered = localStorage.getItem('medimate_remember_email');
      if (remembered) setEmail(remembered);
    } catch {
      // ignore storage errors
    }

    apiRequest<{ data: { adminClaimed: boolean } }>('/api/auth/admin-status', { skipAuthRefresh: true })
      .then((res) => setAdminClaimed(res.data.adminClaimed))
      .catch(() => {});
  }, []);

  const validate = () => {
    const errors: { email?: string; password?: string } = {};
    if (!email.trim()) {
      errors.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = 'Please enter a valid email address.';
    }
    if (!password) {
      errors.password = 'Password is required.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!validate()) return;

    setLoading(true);
    try {
      const loggedInUser = await login(email.trim(), password);
      try {
        if (rememberMe) {
          localStorage.setItem('medimate_remember_email', email.trim());
        } else {
          localStorage.removeItem('medimate_remember_email');
        }
      } catch {
        // ignore storage errors
      }
      toast.success(`Welcome back, ${loggedInUser.name}!`);
      navigate(loggedInUser.role === 'admin' ? '/admin' : '/dashboard', { replace: true });
    } catch (err: any) {
      const msg = err?.message || 'Unable to sign in. Please verify your credentials.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (forgotTab === 'request') {
      if (!forgotEmail.trim()) return;
      setForgotLoading(true);
      try {
        const res = await apiRequest<{ message: string }>('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email: forgotEmail.trim() }),
          skipAuthRefresh: true,
        });
        toast.success(res.message);
        setForgotTab('reset');
      } catch (err: any) {
        toast.error(err?.message || 'Unable to process reset request.');
      } finally {
        setForgotLoading(false);
      }
    } else {
      if (!forgotEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(forgotEmail.trim())) {
        toast.error('Please enter your registered email address.');
        return;
      }
      if (!resetToken.trim()) {
        toast.error('Please enter your password reset token.');
        return;
      }
      if (resetNewPassword.length < 8 || !/[A-Z]/.test(resetNewPassword) || !/[0-9]/.test(resetNewPassword)) {
        toast.error('New password must be 8+ characters and include an uppercase letter and a number.');
        return;
      }
      setForgotLoading(true);
      try {
        const res = await apiRequest<{ message: string }>('/api/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({
            email: forgotEmail.trim(),
            token: resetToken.trim(),
            newPassword: resetNewPassword,
          }),
          skipAuthRefresh: true,
        });
        toast.success(res.message || 'Password updated. You can now sign in.');
        setForgotOpen(false);
        setForgotTab('request');
        setResetToken('');
        setResetNewPassword('');
        setForgotEmail('');
      } catch (err: any) {
        toast.error(err?.message || 'Invalid or expired reset token.');
      } finally {
        setForgotLoading(false);
      }
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      adminName.trim().length < 2 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail.trim()) ||
      adminPassword.length < 8 ||
      !/[A-Z]/.test(adminPassword) ||
      !/[0-9]/.test(adminPassword)
    ) {
      toast.error('Please enter name, valid email, and an 8+ character password with uppercase & number.');
      return;
    }
    setClaimLoading(true);
    try {
      const adminUser = await claimAdmin({
        name: adminName.trim(),
        email: adminEmail.trim(),
        phone: adminPhone.trim() || '+1-555-0100',
        password: adminPassword,
      });
      toast.success(`Administrator account initialized for ${adminUser.name}`);
      setClaimModalOpen(false);
      navigate('/admin', { replace: true });
    } catch (err: any) {
      toast.error(err?.message || 'Failed to initialize admin account.');
    } finally {
      setClaimLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#070E1A]">
      {/* Left Brand & Healthcare Showcase Panel */}
      <aside className="hidden lg:flex lg:w-[50%] xl:w-[52%] relative overflow-hidden bg-[#060D1A] text-white flex-col justify-between p-10 xl:p-14">
        <img
          src="/src/assets/images/medimate_auth_backdrop_1795860260693.jpg"
          alt="MediMate smart family healthcare architecture"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#060D1A]/95 via-[#08172D]/82 to-[#0A253A]/78" />

        {/* Top Brand Row */}
        <div className="relative z-10 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <BrandMark inverted />
            <span className="text-xs font-semibold tracking-widest text-cyan-300/90 uppercase">
              MEDIMATE
            </span>
          </div>
          <p className="text-xs text-slate-300 font-medium">
            Your Family&apos;s Health, Always in Sync.
          </p>
        </div>

        {/* Center Hero Copy + Highlights */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 my-auto max-w-xl space-y-8"
        >
          <div>
            <p className="text-xs font-semibold tracking-wider text-teal-300">
              Your Family&apos;s Health, Always in Sync.
            </p>
            <h2 className="mt-3 font-display text-3xl xl:text-4xl font-bold tracking-tight text-white text-balance leading-[1.15]">
              Better Care Starts With Better Reminders.
            </h2>
            <p className="mt-3.5 text-sm xl:text-[15px] text-slate-300 leading-relaxed max-w-lg">
              Manage medications, monitor adherence, and stay connected with your loved ones through one intelligent healthcare platform.
            </p>
          </div>

          {/* Subtle Glass Feature Card */}
          <div className="rounded-2xl bg-slate-950/60 backdrop-blur-xl border border-white/[0.12] p-5 shadow-2xl divide-y divide-white/[0.08]">
            {FEATURE_HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="py-3.5 first:pt-0.5 last:pb-0.5 flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-teal-500/20 to-cyan-500/20 border border-teal-400/30 flex items-center justify-center text-teal-300 shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-sm font-semibold text-white">{item.title}</h3>
                    <p className="mt-0.5 text-xs text-slate-300/90 leading-relaxed">{item.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>

        {/* Bottom Snapshot Line */}
        <div className="relative z-10 flex items-center justify-between gap-4 text-xs text-slate-400 border-t border-white/[0.08] pt-5">
          <div className="flex items-center gap-2 text-slate-300">
            <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
            <span>Role-based access for Patients, Caregivers &amp; Administrators</span>
          </div>
          <span className="font-mono tabular-nums text-teal-300 shrink-0">JWT + HttpOnly</span>
        </div>
      </aside>

      {/* Right Authentication Form Panel */}
      <main className="flex-1 flex flex-col justify-between p-6 sm:p-10 lg:p-14">
        <div className="flex items-center justify-between gap-4">
          <div className="lg:hidden">
            <BrandMark />
          </div>
          <div className="ml-auto flex items-center gap-2.5">
            {!adminClaimed && (
              <button
                type="button"
                onClick={() => setClaimModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-teal-500/40 bg-teal-500/10 text-teal-700 dark:text-teal-300 text-xs font-medium hover:bg-teal-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Setup Initial Admin</span>
              </button>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0D1829] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-[440px] mx-auto my-auto py-8"
        >
          <div className="mm-surface p-6 sm:p-8">
            <p className="text-xs font-semibold tracking-wider text-teal-600 dark:text-teal-400">
              MEDIMATE
            </p>
            <h1 className="mt-1.5 font-display text-2xl sm:text-[26px] font-bold text-slate-900 dark:text-white tracking-tight">
              Welcome Back!
            </h1>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
              Sign in to continue managing your family&apos;s health.
            </p>

            {errorMsg && (
              <div
                role="alert"
                className="mt-5 p-3.5 rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-sm text-rose-700 dark:text-rose-300 flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
                    }}
                    placeholder="name@example.com"
                    className={`mm-input pl-10 pr-3.5 py-2.5 ${
                      fieldErrors.email ? 'border-rose-400 dark:border-rose-500/60 focus:border-rose-500' : ''
                    }`}
                  />
                </div>
                {fieldErrors.email && (
                  <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{fieldErrors.email}</p>
                )}
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
                    }}
                    placeholder="Enter your password"
                    className={`mm-input pl-10 pr-10 py-2.5 ${
                      fieldErrors.password ? 'border-rose-400 dark:border-rose-500/60 focus:border-rose-500' : ''
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{fieldErrors.password}</p>
                )}
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-700 text-teal-600 focus:ring-teal-500"
                  />
                  <span>Remember Me</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setForgotTab('request');
                    setResetToken('');
                    setResetNewPassword('');
                    setForgotEmail(email.trim());
                    setForgotOpen(true);
                  }}
                  className="text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>

              <button type="submit" disabled={loading} className="mm-btn-primary w-full py-2.5">
                {loading && (
                  <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                )}
                <span>{loading ? 'Signing in...' : 'Sign In'}</span>
              </button>
            </form>
          </div>

          <p className="mt-5 text-center text-sm text-slate-500 dark:text-slate-400">
            Don&apos;t have an account?{' '}
            <Link to="/register" className="font-semibold text-teal-600 dark:text-teal-400 hover:underline">
              Create Account
            </Link>
          </p>
        </motion.div>

        <p className="text-xs text-slate-400 text-center lg:text-left">
          MediMate Smart Family Healthcare · Encrypted JWT &amp; HTTP-only session protection
        </p>
      </main>

      {/* Forgot / Reset Password Modal */}
      {forgotOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-md mm-surface p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">Reset Password</h3>
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                aria-label="Close reset modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-3 flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-white/[0.05]">
              <button
                type="button"
                onClick={() => setForgotTab('request')}
                className={`flex-1 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                  forgotTab === 'request'
                    ? 'bg-white dark:bg-[#0D1829] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                1. Request Token
              </button>
              <button
                type="button"
                onClick={() => setForgotTab('reset')}
                className={`flex-1 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                  forgotTab === 'reset'
                    ? 'bg-white dark:bg-[#0D1829] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                2. Enter Token
              </button>
            </div>

            <form onSubmit={handleForgotSubmit} className="mt-4 space-y-4">
              {forgotTab === 'request' ? (
                <>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Enter your registered email address and we will issue a secure password reset instruction.
                  </p>
                  <input
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mm-input px-3.5 py-2.5"
                  />
                </>
              ) : (
                <>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Confirm your email, paste your reset token, and choose a new password (8+ characters, uppercase &amp; number).
                  </p>
                  <input
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="Registered email address"
                    className="mm-input px-3.5 py-2.5"
                  />
                  <input
                    type="text"
                    required
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    placeholder="Reset token"
                    className="mm-input px-3.5 py-2.5 font-mono text-xs"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={resetNewPassword}
                    onChange={(e) => setResetNewPassword(e.target.value)}
                    placeholder="New strong password"
                    className="mm-input px-3.5 py-2.5"
                  />
                </>
              )}

              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setForgotOpen(false)} className="mm-btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={forgotLoading} className="mm-btn-primary">
                  {forgotLoading
                    ? 'Submitting...'
                    : forgotTab === 'request'
                    ? 'Send Reset Link'
                    : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* First-Run Admin Claim Modal */}
      {claimModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-md mm-surface p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Initialize Administrator Account
              </h3>
              <button
                type="button"
                onClick={() => setClaimModalOpen(false)}
                aria-label="Close admin initialization modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Create the initial administrator account once — this bootstrap option locks automatically afterward.
            </p>
            <form onSubmit={handleClaimAdmin} className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                placeholder="Administrator Full Name"
                className="mm-input px-3.5 py-2.5"
              />
              <input
                type="email"
                required
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder="admin@yourdomain.com"
                className="mm-input px-3.5 py-2.5"
              />
              <input
                type="tel"
                value={adminPhone}
                onChange={(e) => setAdminPhone(e.target.value)}
                placeholder="Phone Number"
                className="mm-input px-3.5 py-2.5"
              />
              <input
                type="password"
                required
                minLength={8}
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Strong Password (8+ characters)"
                className="mm-input px-3.5 py-2.5"
              />
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setClaimModalOpen(false)} className="mm-btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={claimLoading} className="mm-btn-primary">
                  {claimLoading ? 'Creating...' : 'Create Admin Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
