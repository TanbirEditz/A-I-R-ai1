export type ThemePreference = 'system' | 'dark' | 'light';
export type ResolvedTheme = 'dark' | 'light';
export type ModelMode = 'fast' | 'balanced' | 'ultra';
export type PlanTier = 'year_end_free' | 'ultra_trial';
export type ActiveSection = 'chat' | 'dashboard' | 'billing' | 'settings';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  theme: ThemePreference;
  plan: PlanTier;
  ultraClaimedAt?: string;
  ultraExpiresAt?: string;
  offerWindowEndsAt?: string;
  totalRequests: number;
  totalPromptTokens: number;
  totalOutputTokens: number;
  totalTokens: number;
}

export interface ConversationItem {
  id: string;
  ownerId: string;
  title: string;
  modelMode: ModelMode;
  messageCount: number;
  lastPreview: string;
  updatedAtMs: number;
  createdAtMs: number;
}

export interface ChatAttachment {
  name: string;
  mimeType: string;
  base64Data: string;
  previewUrl?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  model: string;
  modelMode?: ModelMode;
  promptTokens: number;
  outputTokens: number;
  latencyMs: number;
  createdAtMs: number;
  attachmentName?: string;
  isStreaming?: boolean;
  error?: string;
}

export interface UsageLogItem {
  id: string;
  ownerId: string;
  model: string;
  modelMode: ModelMode;
  promptPreview: string;
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
  latencyMs: number;
  status: 'success' | 'error';
  dateKey: string;
  createdAtMs: number;
}

export interface ModelOption {
  mode: ModelMode;
  label: string;
  shortLabel: string;
  apiModel: string;
  tagline: string;
  description: string;
  contextWindow: string;
  speedProfile: string;
}

export const MODEL_CATALOG: Record<ModelMode, ModelOption> = {
  fast: {
    mode: 'fast',
    label: 'AIR Flash',
    shortLabel: 'Flash',
    apiModel: 'gemini-3.5-flash-lite',
    tagline: 'Instant responses & drafting',
    description: 'Sub-second streaming for quick synthesis, code snippets, and rapid iteration.',
    contextWindow: '1M context',
    speedProfile: 'Ultra-low latency',
  },
  balanced: {
    mode: 'balanced',
    label: 'AIR Studio',
    shortLabel: 'Studio',
    apiModel: 'gemini-4-hydrogen',
    tagline: 'Balanced reasoning & writing',
    description: 'Thoughtful prose, structured engineering, and multi-turn technical analysis.',
    contextWindow: '1M context',
    speedProfile: 'Balanced reasoning',
  },
  ultra: {
    mode: 'ultra',
    label: 'AIR Ultra',
    shortLabel: 'Ultra',
    apiModel: 'gemini-4-hydrogen',
    tagline: 'Maximum reasoning depth',
    description: 'Extended deep thinking for complex architecture, proofs, and multi-step research.',
    contextWindow: '1M context',
    speedProfile: 'Deep reasoning',
  },
};

export const YEAR_END_OFFER_WINDOW_MS = 2 * 24 * 60 * 60 * 1000; // 2 days (48 hours)
export const ULTRA_TRIAL_DAYS = 15;
export const ULTRA_TRIAL_MS = ULTRA_TRIAL_DAYS * 24 * 60 * 60 * 1000;
