'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { firebaseProjectId } from '@/lib/firebase';

type AuthMode = 'signin' | 'signup' | 'reset';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  initialMode?: AuthMode;
}

export function AuthModal({ open, onClose, initialMode = 'signin' }: AuthModalProps) {
  const { signInWithEmail, signUpWithEmail, signInWithGoogle, sendPasswordReset } = useApp();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrorMsg(null);
    setErrorCode(null);
    setSuccessMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setErrorCode(null);
    setSuccessMsg(null);

    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (mode !== 'reset' && password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signin') {
        const res = await signInWithEmail(email, password);
        if (!res.ok) {
          setErrorMsg(res.message || 'Sign in failed.');
          setErrorCode(res.code || null);
        } else {
          onClose();
        }
      } else if (mode === 'signup') {
        const res = await signUpWithEmail(email, password, displayName);
        if (!res.ok) {
          setErrorMsg(res.message || 'Could not create account.');
          setErrorCode(res.code || null);
        } else {
          setSuccessMsg(
            res.message || 'Account created. Check your inbox to verify your email address.',
          );
        }
      } else {
        const res = await sendPasswordReset(email);
        if (!res.ok) {
          setErrorMsg(res.message || 'Could not send reset email.');
          setErrorCode(res.code || null);
        } else {
          setSuccessMsg(res.message || 'Password reset email sent.');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setErrorMsg(null);
    setErrorCode(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const res = await signInWithGoogle();
      if (!res.ok) {
        setErrorMsg(res.message || 'Google sign-in failed.');
      } else {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#DDDAD0] dark:border-[#34332F] bg-[#FAF9F5] dark:bg-[#1E1E1C] p-6 sm:p-7 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 mb-6">
              <div>
                <h2
                  id="auth-modal-title"
                  className="font-editorial text-2xl font-normal tracking-tight text-[#1D1C19] dark:text-[#F0EFEA]"
                >
                  {mode === 'signin'
                    ? 'Sign in to AIR'
                    : mode === 'signup'
                      ? 'Create your A I R account'
                      : 'Reset your password'}
                </h2>
                <p className="mt-1 text-sm text-[#737168] dark:text-[#9A9890]">
                  {mode === 'signin'
                    ? 'Sync your AIR conversations, usage analytics, and Year-End Ultra pass.'
                    : mode === 'signup'
                      ? 'Start free with A I R during the Year-End Sale with full model access.'
                      : 'Enter your account email and we will send a recovery link.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close sign in dialog"
                className="p-2 -m-1 rounded-full text-[#78766E] hover:text-[#1D1C19] dark:text-[#9A9890] dark:hover:text-[#F0EFEA] hover:bg-[#EAE8E1] dark:hover:bg-[#2C2C28] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 mb-5 rounded-full bg-[#EFECE5] dark:bg-[#151514]">
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className={`py-2 px-3 text-xs font-medium rounded-full transition-colors whitespace-nowrap ${
                  mode === 'signin'
                    ? 'bg-white dark:bg-[#2A2A27] text-[#1D1C19] dark:text-[#F0EFEA] shadow-xs'
                    : 'text-[#737168] dark:text-[#9A9890] hover:text-[#1D1C19] dark:hover:text-[#E5E4DE]'
                }`}
              >
                Email Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`py-2 px-3 text-xs font-medium rounded-full transition-colors whitespace-nowrap ${
                  mode === 'signup'
                    ? 'bg-white dark:bg-[#2A2A27] text-[#1D1C19] dark:text-[#F0EFEA] shadow-xs'
                    : 'text-[#737168] dark:text-[#9A9890] hover:text-[#1D1C19] dark:hover:text-[#E5E4DE]'
                }`}
              >
                Create Account
              </button>
            </div>

            {errorMsg && (
              <div className="mb-4 rounded-xl border border-red-300/70 dark:border-red-900/60 bg-red-50/80 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
                {errorCode === 'auth/operation-not-allowed' && (
                  <a
                    href={`https://console.firebase.google.com/project/${firebaseProjectId}/authentication/providers`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 font-medium underline underline-offset-2 text-red-800 dark:text-red-200"
                  >
                    Open Firebase Authentication Providers
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            )}

            {successMsg && (
              <div className="mb-4 rounded-xl border border-emerald-300/60 dark:border-emerald-900/60 bg-emerald-50/80 dark:bg-emerald-950/30 p-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label
                    htmlFor="auth-name"
                    className="block text-xs font-medium text-[#4A4842] dark:text-[#CFCDB8] mb-1.5"
                  >
                    Full name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#8E8C84] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-name"
                      type="text"
                      autoComplete="name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Tanbir"
                      maxLength={100}
                      className="w-full h-11 pl-10 pr-3.5 text-sm rounded-xl border border-[#DDDAD0] dark:border-[#34332F] bg-white dark:bg-[#161614] text-[#1D1C19] dark:text-[#F0EFEA] placeholder:text-[#8E8C84] focus:outline-none focus:ring-2 focus:ring-[#D97757]/35 focus:border-[#D97757] transition-colors"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-medium text-[#4A4842] dark:text-[#CFCDB8] mb-1.5"
                >
                  Email address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#8E8C84] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    maxLength={254}
                    className="w-full h-11 pl-10 pr-3.5 text-sm rounded-xl border border-[#DDDAD0] dark:border-[#34332F] bg-white dark:bg-[#161614] text-[#1D1C19] dark:text-[#F0EFEA] placeholder:text-[#8E8C84] focus:outline-none focus:ring-2 focus:ring-[#D97757]/35 focus:border-[#D97757] transition-colors"
                  />
                </div>
              </div>

              {mode !== 'reset' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="auth-password"
                      className="text-xs font-medium text-[#4A4842] dark:text-[#CFCDB8]"
                    >
                      Password
                    </label>
                    {mode === 'signin' && (
                      <button
                        type="button"
                        onClick={() => switchMode('reset')}
                        className="text-xs text-[#D97757] hover:underline"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#8E8C84] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full h-11 pl-10 pr-10 text-sm rounded-xl border border-[#DDDAD0] dark:border-[#34332F] bg-white dark:bg-[#161614] text-[#1D1C19] dark:text-[#F0EFEA] placeholder:text-[#8E8C84] focus:outline-none focus:ring-2 focus:ring-[#D97757]/35 focus:border-[#D97757] transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#8E8C84] hover:text-[#1D1C19] dark:hover:text-[#F0EFEA]"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 px-4 rounded-full bg-[#D97757] hover:bg-[#C66647] disabled:opacity-60 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <span>
                      {mode === 'signin'
                        ? 'Sign in with Email'
                        : mode === 'signup'
                          ? 'Create Email Account'
                          : 'Send Reset Link'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {mode === 'reset' && (
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="mt-3 w-full text-center text-xs text-[#78766E] dark:text-[#9A9890] hover:text-[#1D1C19] dark:hover:text-[#F0EFEA]"
              >
                Back to sign in
              </button>
            )}

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-[#E2DFD5] dark:bg-[#2E2D29]" />
              <span className="text-xs text-[#8E8C84]">or</span>
              <div className="h-px flex-1 bg-[#E2DFD5] dark:bg-[#2E2D29]" />
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={handleGoogle}
              className="w-full h-11 px-4 rounded-full border border-[#DDDAD0] dark:border-[#34332F] bg-white dark:bg-[#262623] hover:bg-[#F3F2EC] dark:hover:bg-[#2F2F2B] text-[#1D1C19] dark:text-[#F0EFEA] text-sm font-medium inline-flex items-center justify-center gap-2.5 transition-colors whitespace-nowrap"
            >
              <span className="font-semibold text-[#D97757]">G</span>
              <span>Continue with Google</span>
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
