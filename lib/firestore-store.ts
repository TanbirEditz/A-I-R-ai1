'use client';

import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  increment,
  writeBatch,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  YEAR_END_OFFER_WINDOW_MS,
  type ChatMessage,
  type ConversationItem,
  type ModelMode,
  type ThemePreference,
  type UsageLogItem,
  type UserProfile,
} from './types';

function tsToMs(val: unknown): number {
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return Date.now();
}

export function generateSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function getDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function ensureUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  defaultTheme: ThemePreference;
  offerWindowEndsAt: string;
}): Promise<UserProfile> {
  const path = `users/${params.uid}`;
  const ref = doc(db, 'users', params.uid);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: String(data.uid || params.uid),
        email: String(data.email || params.email),
        displayName: String(data.displayName || params.displayName),
        theme: (data.theme as ThemePreference) || 'system',
        plan: data.plan === 'ultra_trial' ? 'ultra_trial' : 'year_end_free',
        ultraClaimedAt: typeof data.ultraClaimedAt === 'string' ? data.ultraClaimedAt : undefined,
        ultraExpiresAt: typeof data.ultraExpiresAt === 'string' ? data.ultraExpiresAt : undefined,
        offerWindowEndsAt:
          typeof data.offerWindowEndsAt === 'string'
            ? data.offerWindowEndsAt
            : params.offerWindowEndsAt,
        totalRequests: Number(data.totalRequests || 0),
        totalPromptTokens: Number(data.totalPromptTokens || 0),
        totalOutputTokens: Number(data.totalOutputTokens || 0),
        totalTokens: Number(data.totalTokens || 0),
      };
    }

    const safeName = (params.displayName.trim() || params.email.split('@')[0] || 'Member').slice(0, 100);
    const safeEmail = params.email.trim().slice(0, 254);
    const windowEnd =
      params.offerWindowEndsAt || new Date(Date.now() + YEAR_END_OFFER_WINDOW_MS).toISOString();

    await setDoc(ref, {
      uid: params.uid,
      email: safeEmail,
      displayName: safeName,
      theme: params.defaultTheme,
      plan: 'year_end_free',
      offerWindowEndsAt: windowEnd.slice(0, 40),
      totalRequests: 0,
      totalPromptTokens: 0,
      totalOutputTokens: 0,
      totalTokens: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      uid: params.uid,
      email: safeEmail,
      displayName: safeName,
      theme: params.defaultTheme,
      plan: 'year_end_free',
      offerWindowEndsAt: windowEnd,
      totalRequests: 0,
      totalPromptTokens: 0,
      totalOutputTokens: 0,
      totalTokens: 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: { theme?: ThemePreference; displayName?: string },
): Promise<void> {
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.theme) payload.theme = updates.theme;
  if (updates.displayName && updates.displayName.trim()) {
    payload.displayName = updates.displayName.trim().slice(0, 100);
  }

  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function claimUserUltraTrial(
  uid: string,
  claimedAtIso: string,
  expiresAtIso: string,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      plan: 'ultra_trial',
      ultraClaimedAt: claimedAtIso.slice(0, 40),
      ultraExpiresAt: expiresAtIso.slice(0, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchConversations(uid: string): Promise<ConversationItem[]> {
  const path = `users/${uid}/conversations`;
  try {
    const q = query(
      collection(db, 'users', uid, 'conversations'),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId || uid),
        title: String(data.title || 'New conversation'),
        modelMode: (data.modelMode as ModelMode) || 'balanced',
        messageCount: Number(data.messageCount || 0),
        lastPreview: String(data.lastPreview || ''),
        createdAtMs: tsToMs(data.createdAt),
        updatedAtMs: tsToMs(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchConversationMessages(
  uid: string,
  conversationId: string,
): Promise<ChatMessage[]> {
  const path = `users/${uid}/conversations/${conversationId}/messages`;
  try {
    const q = query(
      collection(db, 'users', uid, 'conversations', conversationId, 'messages'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'asc'),
      limit(80),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        role: data.role === 'assistant' ? 'assistant' : 'user',
        content: String(data.content || ''),
        model: String(data.model || 'gemini-4-hydrogen'),
        promptTokens: Number(data.promptTokens || 0),
        outputTokens: Number(data.outputTokens || 0),
        latencyMs: Number(data.latencyMs || 0),
        createdAtMs: tsToMs(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function persistConversationTurn(params: {
  uid: string;
  conversationId: string;
  isNewConversation: boolean;
  title: string;
  modelMode: ModelMode;
  modelName: string;
  userMessageId: string;
  userContent: string;
  assistantMessageId: string;
  assistantContent: string;
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
  latencyMs: number;
  status: 'success' | 'error';
  previousMessageCount: number;
}): Promise<void> {
  const convPath = `users/${params.uid}/conversations/${params.conversationId}`;
  const batch = writeBatch(db);

  const convRef = doc(db, 'users', params.uid, 'conversations', params.conversationId);
  const safeTitle = (params.title.trim() || 'Untitled thread').slice(0, 140);
  const safePreview = (params.assistantContent || params.userContent).replace(/\s+/g, ' ').trim().slice(0, 240);

  if (params.isNewConversation) {
    batch.set(convRef, {
      ownerId: params.uid,
      title: safeTitle,
      modelMode: params.modelMode,
      messageCount: 2,
      lastPreview: safePreview,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(convRef, {
      title: safeTitle,
      modelMode: params.modelMode,
      messageCount: params.previousMessageCount + 2,
      lastPreview: safePreview,
      updatedAt: serverTimestamp(),
    });
  }

  const userMsgRef = doc(
    db,
    'users',
    params.uid,
    'conversations',
    params.conversationId,
    'messages',
    params.userMessageId,
  );
  batch.set(userMsgRef, {
    ownerId: params.uid,
    conversationId: params.conversationId,
    role: 'user',
    content: params.userContent.slice(0, 32000) || 'Attachment',
    model: params.modelName.slice(0, 64),
    promptTokens: Math.max(0, Math.round(params.promptTokens)),
    outputTokens: 0,
    latencyMs: 0,
    createdAt: serverTimestamp(),
  });

  if (params.assistantContent.trim().length > 0) {
    const asstMsgRef = doc(
      db,
      'users',
      params.uid,
      'conversations',
      params.conversationId,
      'messages',
      params.assistantMessageId,
    );
    batch.set(asstMsgRef, {
      ownerId: params.uid,
      conversationId: params.conversationId,
      role: 'assistant',
      content: params.assistantContent.slice(0, 32000),
      model: params.modelName.slice(0, 64),
      promptTokens: Math.max(0, Math.round(params.promptTokens)),
      outputTokens: Math.max(0, Math.round(params.outputTokens)),
      latencyMs: Math.max(0, Math.round(params.latencyMs)),
      createdAt: serverTimestamp(),
    });
  }

  const logId = generateSafeId('log');
  const logRef = doc(db, 'users', params.uid, 'usageLogs', logId);
  batch.set(logRef, {
    ownerId: params.uid,
    model: params.modelName.slice(0, 64),
    modelMode: params.modelMode,
    promptPreview: (params.userContent.replace(/\s+/g, ' ').trim() || 'Prompt').slice(0, 200),
    promptTokens: Math.max(0, Math.round(params.promptTokens)),
    outputTokens: Math.max(0, Math.round(params.outputTokens)),
    totalTokens: Math.max(0, Math.round(params.totalTokens)),
    latencyMs: Math.max(0, Math.round(params.latencyMs)),
    status: params.status,
    dateKey: getDateKey(),
    createdAt: serverTimestamp(),
  });

  const userRef = doc(db, 'users', params.uid);
  batch.update(userRef, {
    totalRequests: increment(1),
    totalPromptTokens: increment(Math.max(0, Math.round(params.promptTokens))),
    totalOutputTokens: increment(Math.max(0, Math.round(params.outputTokens))),
    totalTokens: increment(Math.max(0, Math.round(params.totalTokens))),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, convPath);
  }
}

export async function removeConversation(uid: string, conversationId: string): Promise<void> {
  const path = `users/${uid}/conversations/${conversationId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'conversations', conversationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUsageLogs(uid: string): Promise<UsageLogItem[]> {
  const path = `users/${uid}/usageLogs`;
  try {
    const q = query(
      collection(db, 'users', uid, 'usageLogs'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(60),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId || uid),
        model: String(data.model || 'gemini-4-hydrogen'),
        modelMode: (data.modelMode as ModelMode) || 'balanced',
        promptPreview: String(data.promptPreview || ''),
        promptTokens: Number(data.promptTokens || 0),
        outputTokens: Number(data.outputTokens || 0),
        totalTokens: Number(data.totalTokens || 0),
        latencyMs: Number(data.latencyMs || 0),
        status: data.status === 'error' ? 'error' : 'success',
        dateKey: String(data.dateKey || getDateKey()),
        createdAtMs: tsToMs(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
