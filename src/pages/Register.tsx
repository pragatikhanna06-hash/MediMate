import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  Eye,
  EyeOff,
  HeartHandshake,
  Lock,
  Mail,
  Moon,
  Phone,
  ShieldCheck,
  Sun,
  User,
  UserCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { BrandMark } from '../components/common/BrandMark';

function getPasswordStrength(password: string): { score: number; label: string; color: string } {
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  if (score <= 1) return { score, label: 'Weak', color: 'bg-rose-500' };
  if (score === 2) return { score, label: 'Fair', color: 'bg-amber-500' };
  if (score === 3) return { score, label: 'Good', color: 'bg-teal-500' };
  return { score, label: 'Strong', color: 'bg-emerald-500' };
}

type FieldErrors = {
  name?: string;
  email?: string;
  phone?: string;
  password?: string;
  confirmPassword?: string;
  terms?: string;
};

export function Register() {
  const { register } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<'patient' | 'caregiver'>('patient');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const strength = useMemo(() => getPasswordStrength(password), [password]);

  // Live 3-stage guided progress calculation
  const stepOneDone = Boolean(role);
  const stepTwoDone =
    name.trim().length >= 2 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) &&
    phone.replace(/\D/g, '').length >= 7;
  const stepThreeDone =
    password.length >= 8 &&
    /[A-Z]/.test(password) &&
    /[0-9]/.test(password) &&
    password === confirmPassword &&
    acceptedTerms;

  const progressPct = (stepOneDone ? 34 : 0) + (stepTwoDone ? 33 : 0) + (stepThreeDone ? 33 : 0);

  const validateAll = (): boolean => {
    const errors: FieldErrors = {};

    if (!name.trim()) {
      errors.name = 'Full name is required.';
    } else if (name.trim().length < 2) {
      errors.name = 'Full name must be at least 2 characters.';
    }

    if (!email.trim()) {
      errors.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = 'Please enter a valid email address.';
    }

    const digits = phone.replace(/\D/g, '');
    if (!phone.trim()) {
      errors.phone = 'Phone number is required.';
    } else if (digits.length < 7 || digits.length > 15) {
      errors.phone = 'Enter a valid phone number (7–15 digits).';
    }

    if (!password) {
      errors.password = 'Password is required.';
    } else if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      errors.password = 'Must be 8+ characters with at least 1 uppercase letter and 1 number.';
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your password.';
    } else if (password !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    if (!acceptedTerms) {
      errors.terms = 'You must accept the Terms and Conditions to continue.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const clearFieldError = (key: keyof FieldErrors) => {
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!validateAll()) return;

    setLoading(true);
    try {
      const created = await register({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        role,
      });
      toast.success(`Welcome to MediMate, ${created.name}!`);
      navigate('/dashboard', { replace: true });
    } catch (err: any) {
      const msg = err?.message || 'Registration failed. Please check your details.';
      setErrorMsg(msg);
      if (msg.toLowerCase().includes('email')) {
        setFieldErrors((prev) => ({ ...prev, email: msg }));
      }
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#070E1A]">
      {/* Left Brand Showcase Panel */}
      <aside className="hidden lg:flex lg:w-[44%] relative overflow-hidden bg-[#060D1A] text-white flex-col justify-between p-10 xl:p-14">
        <img
          src="/src/assets/images/medimate_auth_backdrop_1795860260693.jpg"
          alt="MediMate family healthcare background"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#060D1A]/95 via-[#08172D]/82 to-[#0A253A]/78" />

        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandMark inverted />
            <span className="text-xs font-semibold tracking-widest text-cyan-300/90 uppercase">
              MEDIMATE
            </span>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 my-auto space-y-7"
        >
          <div>
            <p className="text-xs font-semibold tracking-wider text-teal-300">
              Your Family&apos;s Health, Always in Sync.
            </p>
            <h2 className="mt-2.5 font-display text-3xl font-bold tracking-tight text-white text-balance leading-tight">
              Better Care Starts With Better Reminders.
            </h2>
            <p className="mt-3 text-sm text-slate-300 leading-relaxed">
              Manage medications, monitor adherence, and stay connected with your loved ones through one intelligent healthcare platform.
            </p>
          </div>

          <div className="rounded-2xl bg-slate-950/60 backdrop-blur-xl border border-white/[0.12] p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-7 h-7 rounded-lg bg-teal-500/20 border border-teal-400/30 text-teal-300 flex items-center justify-center shrink-0 mt-0.5">
                <Check className="w-3.5 h-3.5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Smart Medication Tracking</p>
                <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                  Organize family prescriptions, dose times, allergies, and daily adherence logs.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-7 h-7 rounded-lg bg-teal-500/20 border border-teal-400/30 text-teal-300 flex items-center justify-center shrink-0 mt-0.5">
                <Check className="w-3.5 h-3.5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Family Care Management</p>
                <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                  Share read-only schedules and compliance visibility with trusted family caregivers.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-7 h-7 rounded-lg bg-teal-500/20 border border-teal-400/30 text-teal-300 flex items-center justify-center shrink-0 mt-0.5">
                <Check className="w-3.5 h-3.5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Intelligent Refill Alerts</p>
                <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                  Automatic stock deduction and days-remaining forecasts prevent missed refills.
                </p>
              </div>
            </div>
          </div>
        </motion.div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-slate-400 border-t border-white/[0.08] pt-5">
          <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0" />
          <span>Public sign-up creates Patient or Caregiver accounts with strict role isolation.</span>
        </div>
      </aside>

      {/* Right Registration Form Panel */}
      <main className="flex-1 flex flex-col justify-between p-6 sm:p-10 lg:p-12 overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="lg:hidden">
            <BrandMark />
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="ml-auto p-2 rounded-lg border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0D1829] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-[520px] mx-auto my-auto py-6"
        >
          <div className="mm-surface p-6 sm:p-8">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold tracking-wider text-teal-600 dark:text-teal-400">
                  MEDIMATE
                </p>
                <h1 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                  Create Your MediMate Account
                </h1>
              </div>
              <span className="font-mono text-xs font-semibold text-teal-600 dark:text-teal-400 tabular-nums shrink-0">
                {progressPct}%
              </span>
            </div>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
              Start taking better care of your family&apos;s health today.
            </p>

            {/* Progress Indicator */}
            <div className="mt-4">
              <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-teal-500 to-cyan-500 transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span className={stepOneDone ? 'text-teal-600 dark:text-teal-400 font-medium' : ''}>
                  1. Account Role
                </span>
                <span className={stepTwoDone ? 'text-teal-600 dark:text-teal-400 font-medium' : ''}>
                  2. Profile &amp; Contact
                </span>
                <span className={stepThreeDone ? 'text-teal-600 dark:text-teal-400 font-medium' : ''}>
                  3. Security &amp; Terms
                </span>
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mt-4 p-3.5 rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-sm text-rose-700 dark:text-rose-300 flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
              {/* Role Selector (Patient / Caregiver only) */}
              <div>
                <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Account Role
                </span>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setRole('patient')}
                    className={`relative p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      role === 'patient'
                        ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-500/12 text-teal-900 dark:text-teal-100'
                        : 'border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-[#081120] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <HeartHandshake className="w-4 h-4 text-teal-500 shrink-0" />
                      <p className="font-display text-sm font-semibold">Patient</p>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Manage family &amp; medicines
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRole('caregiver')}
                    className={`relative p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      role === 'caregiver'
                        ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-500/12 text-teal-900 dark:text-teal-100'
                        : 'border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-[#081120] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-teal-500 shrink-0" />
                      <p className="font-display text-sm font-semibold">Caregiver</p>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Monitor linked patients
                    </p>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reg-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="reg-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        clearFieldError('name');
                      }}
                      placeholder="Maya Sharma"
                      className={`mm-input pl-9 pr-3 py-2.5 ${
                        fieldErrors.name ? 'border-rose-400 dark:border-rose-500/60' : ''
                      }`}
                    />
                  </div>
                  {fieldErrors.name && (
                    <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{fieldErrors.name}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="reg-phone" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Phone Number
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="reg-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        clearFieldError('phone');
                      }}
                      placeholder="+91 98201 44120"
                      className={`mm-input pl-9 pr-3 py-2.5 ${
                        fieldErrors.phone ? 'border-rose-400 dark:border-rose-500/60' : ''
                      }`}
                    />
                  </div>
                  {fieldErrors.phone && (
                    <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{fieldErrors.phone}</p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearFieldError('email');
                    }}
                    placeholder="you@example.com"
                    className={`mm-input pl-9 pr-3 py-2.5 ${
                      fieldErrors.email ? 'border-rose-400 dark:border-rose-500/60' : ''
                    }`}
                  />
                </div>
                {fieldErrors.email && (
                  <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{fieldErrors.email}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reg-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        clearFieldError('password');
                      }}
                      placeholder="8+ chars, A-Z, 0-9"
                      className={`mm-input pl-9 pr-9 py-2.5 ${
                        fieldErrors.password ? 'border-rose-400 dark:border-rose-500/60' : ''
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{fieldErrors.password}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="reg-confirm" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="reg-confirm"
                      type={showConfirm ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        clearFieldError('confirmPassword');
                      }}
                      placeholder="Repeat password"
                      className={`mm-input pl-9 pr-9 py-2.5 ${
                        fieldErrors.confirmPassword ? 'border-rose-400 dark:border-rose-500/60' : ''
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((v) => !v)}
                      aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {fieldErrors.confirmPassword && (
                    <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{fieldErrors.confirmPassword}</p>
                  )}
                </div>
              </div>

              {password && (
                <div>
                  <div className="flex gap-1.5 h-1.5">
                    {[1, 2, 3, 4].map((step) => (
                      <div
                        key={step}
                        className={`flex-1 rounded-full transition-colors ${
                          strength.score >= step ? strength.color : 'bg-slate-200 dark:bg-slate-800'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Password strength:{' '}
                    <span className="font-medium text-slate-700 dark:text-slate-200">{strength.label}</span>
                    <span aria-hidden="true"> · </span>
                    <span>Requires 8+ chars, 1 uppercase, 1 digit</span>
                  </p>
                </div>
              )}

              <div>
                <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400 pt-1 cursor-pointer leading-relaxed">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => {
                      setAcceptedTerms(e.target.checked);
                      clearFieldError('terms');
                    }}
                    className="mt-0.5 rounded border-slate-300 dark:border-slate-700 text-teal-600 focus:ring-teal-500"
                  />
                  <span>
                    I agree to the Terms and Conditions and acknowledge that MediMate reminders support—and do not replace—licensed medical care.
                  </span>
                </label>
                {fieldErrors.terms && (
                  <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{fieldErrors.terms}</p>
                )}
              </div>

              <button type="submit" disabled={loading} className="mm-btn-primary w-full py-2.5">
                {loading && (
                  <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                )}
                <span>{loading ? 'Creating Account...' : 'Create Account'}</span>
              </button>
            </form>
          </div>

          <p className="mt-5 text-center text-sm text-slate-500 dark:text-slate-400">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-teal-600 dark:text-teal-400 hover:underline">
              Sign In
            </Link>
          </p>
        </motion.div>

        <p className="text-xs text-slate-400 text-center lg:text-left">
          MediMate Smart Family Healthcare · Private household records &amp; encrypted sessions
        </p>
      </main>
    </div>
  );
}
