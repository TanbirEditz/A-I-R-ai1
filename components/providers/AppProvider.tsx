'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '@/lib/firebase';
import {
  claimUserUltraTrial,
  ensureUserProfile,
  fetchConversationMessages,
  fetchConversations,
  fetchUsageLogs,
  generateSafeId,
  getDateKey,
  persistConversationTurn,
  removeConversation,
  updateUserPreferences,
} from '@/lib/firestore-store';
import {
  ULTRA_TRIAL_MS,
  YEAR_END_OFFER_WINDOW_MS,
  type ChatMessage,
  type ConversationItem,
  type ModelMode,
  type ResolvedTheme,
  type ThemePreference,
  type UsageLogItem,
  type UserProfile,
} from '@/lib/types';

const THEME_STORAGE_KEY = 'lumina_theme_pref';
const OFFER_WINDOW_STORAGE_KEY = 'lumina_year_end_offer_ends_at';
const LOCAL_ULTRA_STORAGE_KEY = 'lumina_local_ultra_claim';

interface AuthActionResult {
  ok: boolean;
  message?: string;
  code?: string;
}

interface AppContextValue {
  // Auth
  user: User | null;
  authReady: boolean;
  isEmailVerified: boolean;
  profile: UserProfile | null;
  signInWithEmail: (email: string, password: string) => Promise<AuthActionResult>;
  signUpWithEmail: (
    email: string,
    password: string,
    displayName: string,
  ) => Promise<AuthActionResult>;
  signInWithGoogle: () => Promise<AuthActionResult>;
  sendPasswordReset: (email: string) => Promise<AuthActionResult>;
  resendVerificationEmail: () => Promise<AuthActionResult>;
  refreshVerificationStatus: () => Promise<boolean>;
  logOut: () => Promise<void>;
  updateDisplayName: (name: string) => Promise<void>;

  // Theme
  themePreference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setThemePreference: (pref: ThemePreference) => void;

  // Year-End Ultra Trial (15-day pass, 2-day limited window)
  offerWindowEndsAtMs: number;
  isOfferWindowOpen: boolean;
  isUltraClaimed: boolean;
  ultraExpiresAtMs: number | null;
  claimFreeUltraPass: () => Promise<AuthActionResult>;

  // Workspace Conversations & Usage
  conversations: ConversationItem[];
  activeConversationId: string | null;
  messages: ChatMessage[];
  usageLogs: UsageLogItem[];
  loadingData: boolean;
  systemInstruction: string;
  setSystemInstruction: (val: string) => void;
  selectConversation: (conversationId: string | null) => Promise<void>;
  startNewChat: () => void;
  deleteConversationById: (conversationId: string) => Promise<void>;
  recordTurnAndUsage: (params: {
    conversationId: string | null;
    modelMode: ModelMode;
    modelName: string;
    userMessage: ChatMessage;
    assistantMessage: ChatMessage;
    promptTokens: number;
    outputTokens: number;
    totalTokens: number;
    latencyMs: number;
    status: 'success' | 'error';
  }) => Promise<string>;
  setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
}

const AppContext = createContext<AppContextValue | null>(null);

function resolveSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'dark';
  // User requested "system mode (dark)" — follow OS light preference only if explicitly set, otherwise dark
  const prefersLight = window.matchMedia('(prefers-color-scheme: light)').matches;
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  if (prefersDark) return 'dark';
  if (prefersLight) return 'light';
  return 'dark';
}

function getOrCreateOfferWindowEndMs(): number {
  if (typeof window === 'undefined') {
    return Date.now() + YEAR_END_OFFER_WINDOW_MS;
  }
  const saved = window.localStorage.getItem(OFFER_WINDOW_STORAGE_KEY);
  if (saved) {
    const parsed = Date.parse(saved);
    if (!Number.isNaN(parsed)) {
      return parsed;
    }
  }
  const endMs = Date.now() + YEAR_END_OFFER_WINDOW_MS;
  window.localStorage.setItem(OFFER_WINDOW_STORAGE_KEY, new Date(endMs).toISOString());
  return endMs;
}

function mapFirebaseAuthError(err: unknown): { code: string; message: string } {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
  switch (code) {
    case 'auth/operation-not-allowed':
      return {
        code,
        message:
          'Email/Password sign-in is not yet enabled in your Firebase project. Enable it in Firebase Console → Authentication → Sign-in method, or use Google Sign-In below right away.',
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return { code, message: 'Invalid email or password. Please check your credentials and try again.' };
    case 'auth/email-already-in-use':
      return { code, message: 'An account with this email already exists. Try signing in instead.' };
    case 'auth/weak-password':
      return { code, message: 'Password must be at least 6 characters long.' };
    case 'auth/invalid-email':
      return { code, message: 'Please enter a valid email address.' };
    case 'auth/too-many-requests':
      return { code, message: 'Too many attempts. Please wait a minute before trying again.' };
    case 'auth/popup-closed-by-user':
      return { code, message: 'Sign-in popup was closed before completing.' };
    default:
      return {
        code: code || 'auth/unknown',
        message: err instanceof Error ? err.message : 'Authentication failed. Please try again.',
      };
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>('system');
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>('dark');
  const [offerWindowEndsAtMs, setOfferWindowEndsAtMs] = useState<number>(
    () => Date.now() + YEAR_END_OFFER_WINDOW_MS,
  );
  const [localUltraClaim, setLocalUltraClaim] = useState<{
    claimedAt: string;
    expiresAt: string;
  } | null>(null);

  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [usageLogs, setUsageLogs] = useState<UsageLogItem[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [systemInstruction, setSystemInstruction] = useState('');

  const [isOfferWindowOpen, setIsOfferWindowOpen] = useState(true);

  // Load persisted theme, offer window, and local ultra fallback on mount asynchronously
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY) as ThemePreference | null;
      if (storedTheme === 'system' || storedTheme === 'dark' || storedTheme === 'light') {
        setThemePreferenceState(storedTheme);
      }

      const windowEnd = getOrCreateOfferWindowEndMs();
      setOfferWindowEndsAtMs(windowEnd);
      setIsOfferWindowOpen(Date.now() < windowEnd);

      const storedClaim = window.localStorage.getItem(LOCAL_ULTRA_STORAGE_KEY);
      if (storedClaim) {
        try {
          const parsed = JSON.parse(storedClaim) as { claimedAt?: string; expiresAt?: string };
          if (parsed.claimedAt && parsed.expiresAt) {
            setLocalUltraClaim({ claimedAt: parsed.claimedAt, expiresAt: parsed.expiresAt });
          }
        } catch {
          // ignore invalid local cache
        }
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const remaining = offerWindowEndsAtMs - Date.now();
    if (remaining <= 0) {
      const id = window.setTimeout(() => setIsOfferWindowOpen(false), 0);
      return () => window.clearTimeout(id);
    }
    const id = window.setTimeout(() => setIsOfferWindowOpen(false), Math.min(remaining, 2_147_483_647));
    return () => window.clearTimeout(id);
  }, [offerWindowEndsAtMs]);

  // Apply theme preference to <html> and react to OS changes when in system mode
  useEffect(() => {
    const applyTheme = () => {
      const next: ResolvedTheme =
        themePreference === 'system' ? resolveSystemTheme() : themePreference;
      setResolvedTheme(next);
      const root = document.documentElement;
      if (next === 'dark') {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
      root.style.colorScheme = next;
    };

    applyTheme();
    window.localStorage.setItem(THEME_STORAGE_KEY, themePreference);

    if (themePreference !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => applyTheme();
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [themePreference]);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid ?? null;
  const isEmailVerified = Boolean(user?.emailVerified);

  // Hydrate user profile, conversations, and usage logs when authenticated & verified
  useEffect(() => {
    if (!authReady || !uid || !user || !isEmailVerified) return;

    let cancelled = false;

    const hydrate = async () => {
      setLoadingData(true);
      try {
        const offerEndIso = new Date(getOrCreateOfferWindowEndMs()).toISOString();
        const loadedProfile = await ensureUserProfile({
          uid,
          email: user.email || `${uid}@air.local`,
          displayName: user.displayName || user.email?.split('@')[0] || 'Member',
          defaultTheme:
            (window.localStorage.getItem(THEME_STORAGE_KEY) as ThemePreference) || 'system',
          offerWindowEndsAt: offerEndIso,
        });

        if (cancelled) return;
        setProfile(loadedProfile);
        if (loadedProfile.theme) {
          setThemePreferenceState(loadedProfile.theme);
        }
        if (loadedProfile.offerWindowEndsAt) {
          const parsed = Date.parse(loadedProfile.offerWindowEndsAt);
          if (!Number.isNaN(parsed)) {
            setOfferWindowEndsAtMs(parsed);
          }
        }

        const [convs, logs] = await Promise.all([
          fetchConversations(uid),
          fetchUsageLogs(uid),
        ]);

        if (cancelled) return;
        setConversations(convs);
        setUsageLogs(logs);
      } catch (err) {
        console.error('Failed to hydrate workspace:', err);
      } finally {
        if (!cancelled) setLoadingData(false);
      }
    };

    hydrate();
    return () => {
      cancelled = true;
    };
    // Primitive dependencies only per React/Next.js guidelines
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, uid, isEmailVerified]);

  const setThemePreference = useCallback(
    (pref: ThemePreference) => {
      setThemePreferenceState(pref);
      if (uid && isEmailVerified) {
        updateUserPreferences(uid, { theme: pref }).catch((err) =>
          console.error('Theme sync failed:', err),
        );
      }
      setProfile((prev) => (prev ? { ...prev, theme: pref } : prev));
    },
    [uid, isEmailVerified],
  );

  const updateDisplayName = useCallback(
    async (name: string) => {
      const clean = name.trim().slice(0, 100);
      if (!clean) return;
      if (auth.currentUser) {
        await updateProfile(auth.currentUser, { displayName: clean });
      }
      if (uid && isEmailVerified) {
        await updateUserPreferences(uid, { displayName: clean });
      }
      setProfile((prev) => (prev ? { ...prev, displayName: clean } : prev));
    },
    [uid, isEmailVerified],
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      try {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        return { ok: true };
      } catch (err) {
        const mapped = mapFirebaseAuthError(err);
        return { ok: false, code: mapped.code, message: mapped.message };
      }
    },
    [],
  );

  const signUpWithEmail = useCallback(
    async (
      email: string,
      password: string,
      displayName: string,
    ): Promise<AuthActionResult> => {
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (displayName.trim()) {
          await updateProfile(cred.user, { displayName: displayName.trim().slice(0, 100) });
        }
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // Verification email might be rate-limited; user can resend from UI
        }
        return {
          ok: true,
          message: 'Account created! We sent a verification link to your email.',
        };
      } catch (err) {
        const mapped = mapFirebaseAuthError(err);
        return { ok: false, code: mapped.code, message: mapped.message };
      }
    },
    [],
  );

  const signInWithGoogle = useCallback(async (): Promise<AuthActionResult> => {
    try {
      await signInWithPopup(auth, googleProvider);
      return { ok: true };
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      return { ok: false, code: mapped.code, message: mapped.message };
    }
  }, []);

  const sendPasswordReset = useCallback(async (email: string): Promise<AuthActionResult> => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return {
        ok: true,
        message: 'Password reset link sent. Check your inbox and spam folder.',
      };
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      return { ok: false, code: mapped.code, message: mapped.message };
    }
  }, []);

  const resendVerificationEmail = useCallback(async (): Promise<AuthActionResult> => {
    if (!auth.currentUser) return { ok: false, message: 'No active session.' };
    try {
      await sendEmailVerification(auth.currentUser);
      return { ok: true, message: 'Verification email resent. Check your inbox.' };
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      return { ok: false, code: mapped.code, message: mapped.message };
    }
  }, []);

  const refreshVerificationStatus = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    const verified = Boolean(auth.currentUser.emailVerified);
    if (verified) {
      // Trigger state update with fresh user reference
      setUser({ ...auth.currentUser } as User);
    }
    return verified;
  }, []);

  const logOut = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setConversations([]);
    setUsageLogs([]);
    setActiveConversationId(null);
    setMessages([]);
  }, []);

  const effectiveProfile = useMemo<UserProfile | null>(() => {
    if (!user || !uid) return null;
    if (profile && profile.uid === uid) return profile;
    return {
      uid,
      email: user.email || '',
      displayName: user.displayName || user.email?.split('@')[0] || 'Member',
      theme: themePreference,
      plan: localUltraClaim ? 'ultra_trial' : 'year_end_free',
      ultraClaimedAt: localUltraClaim?.claimedAt,
      ultraExpiresAt: localUltraClaim?.expiresAt,
      offerWindowEndsAt: new Date(offerWindowEndsAtMs).toISOString(),
      totalRequests: usageLogs.length,
      totalPromptTokens: usageLogs.reduce((acc, l) => acc + l.promptTokens, 0),
      totalOutputTokens: usageLogs.reduce((acc, l) => acc + l.outputTokens, 0),
      totalTokens: usageLogs.reduce((acc, l) => acc + l.totalTokens, 0),
    };
  }, [user, uid, profile, themePreference, localUltraClaim, offerWindowEndsAtMs, usageLogs]);

  const isUltraClaimed = Boolean(
    effectiveProfile?.plan === 'ultra_trial' || localUltraClaim !== null,
  );
  const ultraExpiresAtIso = effectiveProfile?.ultraExpiresAt || localUltraClaim?.expiresAt || null;
  const ultraExpiresAtMs = ultraExpiresAtIso ? Date.parse(ultraExpiresAtIso) : null;

  const claimFreeUltraPass = useCallback(async (): Promise<AuthActionResult> => {
    if (isUltraClaimed) {
      return { ok: true, message: 'Your 15-day Free AI Ultra pass is already active.' };
    }
    if (Date.now() >= offerWindowEndsAtMs) {
      return {
        ok: false,
        message: 'The 2-day Year-End Ultra claim window has ended.',
      };
    }

    const now = Date.now();
    const claimedAtIso = new Date(now).toISOString();
    const expiresAtIso = new Date(now + ULTRA_TRIAL_MS).toISOString();

    if (uid && isEmailVerified) {
      try {
        await claimUserUltraTrial(uid, claimedAtIso, expiresAtIso);
      } catch (err) {
        return {
          ok: false,
          message: err instanceof Error ? err.message : 'Unable to save Ultra claim.',
        };
      }
    }

    const claimRecord = { claimedAt: claimedAtIso, expiresAt: expiresAtIso };
    setLocalUltraClaim(claimRecord);
    window.localStorage.setItem(LOCAL_ULTRA_STORAGE_KEY, JSON.stringify(claimRecord));
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            plan: 'ultra_trial',
            ultraClaimedAt: claimedAtIso,
            ultraExpiresAt: expiresAtIso,
          }
        : prev,
    );

    return {
      ok: true,
      message: '15-day Free AI Ultra pass activated! Enjoy unlimited Ultra Deep reasoning.',
    };
  }, [isUltraClaimed, offerWindowEndsAtMs, uid, isEmailVerified]);

  const selectConversation = useCallback(
    async (conversationId: string | null) => {
      setActiveConversationId(conversationId);
      if (!conversationId) {
        setMessages([]);
        return;
      }
      if (uid && isEmailVerified) {
        try {
          const loaded = await fetchConversationMessages(uid, conversationId);
          setMessages(loaded);
        } catch (err) {
          console.error('Failed to load messages:', err);
        }
      }
    },
    [uid, isEmailVerified],
  );

  const startNewChat = useCallback(() => {
    setActiveConversationId(null);
    setMessages([]);
  }, []);

  const deleteConversationById = useCallback(
    async (conversationId: string) => {
      setConversations((prev) => prev.filter((c) => c.id !== conversationId));
      if (activeConversationId === conversationId) {
        setActiveConversationId(null);
        setMessages([]);
      }
      if (uid && isEmailVerified) {
        try {
          await removeConversation(uid, conversationId);
        } catch (err) {
          console.error('Failed to delete conversation:', err);
        }
      }
    },
    [activeConversationId, uid, isEmailVerified],
  );

  const recordTurnAndUsage = useCallback(
    async (params: {
      conversationId: string | null;
      modelMode: ModelMode;
      modelName: string;
      userMessage: ChatMessage;
      assistantMessage: ChatMessage;
      promptTokens: number;
      outputTokens: number;
      totalTokens: number;
      latencyMs: number;
      status: 'success' | 'error';
    }): Promise<string> => {
      const isNew = !params.conversationId;
      const convId = params.conversationId || generateSafeId('conv');
      const existingConv = conversations.find((c) => c.id === convId);
      const title =
        existingConv?.title ||
        params.userMessage.content.replace(/\s+/g, ' ').trim().slice(0, 68) ||
        'New conversation';
      const nowMs = Date.now();
      const prevCount = existingConv?.messageCount ?? 0;

      const updatedConv: ConversationItem = {
        id: convId,
        ownerId: uid || 'local',
        title,
        modelMode: params.modelMode,
        messageCount: prevCount + 2,
        lastPreview: (params.assistantMessage.content || params.userMessage.content)
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 140),
        createdAtMs: existingConv?.createdAtMs ?? nowMs,
        updatedAtMs: nowMs,
      };

      setActiveConversationId(convId);
      setConversations((prev) => [updatedConv, ...prev.filter((c) => c.id !== convId)]);

      const newLog: UsageLogItem = {
        id: generateSafeId('log'),
        ownerId: uid || 'local',
        model: params.modelName,
        modelMode: params.modelMode,
        promptPreview: params.userMessage.content.replace(/\s+/g, ' ').trim().slice(0, 140),
        promptTokens: params.promptTokens,
        outputTokens: params.outputTokens,
        totalTokens: params.totalTokens,
        latencyMs: params.latencyMs,
        status: params.status,
        dateKey: getDateKey(),
        createdAtMs: nowMs,
      };

      setUsageLogs((prev) => [newLog, ...prev].slice(0, 60));
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              totalRequests: prev.totalRequests + 1,
              totalPromptTokens: prev.totalPromptTokens + params.promptTokens,
              totalOutputTokens: prev.totalOutputTokens + params.outputTokens,
              totalTokens: prev.totalTokens + params.totalTokens,
            }
          : prev,
      );

      if (uid && isEmailVerified) {
        try {
          await persistConversationTurn({
            uid,
            conversationId: convId,
            isNewConversation: isNew,
            title,
            modelMode: params.modelMode,
            modelName: params.modelName,
            userMessageId: params.userMessage.id,
            userContent: params.userMessage.content,
            assistantMessageId: params.assistantMessage.id,
            assistantContent: params.assistantMessage.content,
            promptTokens: params.promptTokens,
            outputTokens: params.outputTokens,
            totalTokens: params.totalTokens,
            latencyMs: params.latencyMs,
            status: params.status,
            previousMessageCount: prevCount,
          });
        } catch (err) {
          console.error('Failed to persist conversation turn:', err);
        }
      }

      return convId;
    },
    [conversations, uid, isEmailVerified],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      user,
      authReady,
      isEmailVerified,
      profile: effectiveProfile,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      sendPasswordReset,
      resendVerificationEmail,
      refreshVerificationStatus,
      logOut,
      updateDisplayName,
      themePreference,
      resolvedTheme,
      setThemePreference,
      offerWindowEndsAtMs,
      isOfferWindowOpen,
      isUltraClaimed,
      ultraExpiresAtMs,
      claimFreeUltraPass,
      conversations,
      activeConversationId,
      messages,
      usageLogs,
      loadingData,
      systemInstruction,
      setSystemInstruction,
      selectConversation,
      startNewChat,
      deleteConversationById,
      recordTurnAndUsage,
      setMessages,
    }),
    [
      user,
      authReady,
      isEmailVerified,
      effectiveProfile,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      sendPasswordReset,
      resendVerificationEmail,
      refreshVerificationStatus,
      logOut,
      updateDisplayName,
      themePreference,
      resolvedTheme,
      setThemePreference,
      offerWindowEndsAtMs,
      isOfferWindowOpen,
      isUltraClaimed,
      ultraExpiresAtMs,
      claimFreeUltraPass,
      conversations,
      activeConversationId,
      messages,
      usageLogs,
      loadingData,
      systemInstruction,
      selectConversation,
      startNewChat,
      deleteConversationById,
      recordTurnAndUsage,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
