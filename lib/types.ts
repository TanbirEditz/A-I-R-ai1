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
    label: 'A I R 4 Argon',
    shortLabel: 'Flash',
    apiModel: 'gemini-3.5-flash-lite',
    tagline: 'Flash · Instant responses',
    description: 'Sub-second streaming for quick synthesis, drafting, and rapid everyday answers.',
    contextWindow: '1M context',
    speedProfile: 'Flash',
  },
  balanced: {
    mode: 'balanced',
    label: 'A I R 5 Horizon',
    shortLabel: 'Everyday',
    apiModel: 'gemini-4-hydrogen',
    tagline: 'Everyday use · Balanced intelligence',
    description: 'Thoughtful prose, clean engineering, and reliable everyday problem solving.',
    contextWindow: '1M context',
    speedProfile: 'Everyday',
  },
  ultra: {
    mode: 'ultra',
    label: 'A I R 5 Helium',
    shortLabel: 'Complex',
    apiModel: 'gemini-4-hydrogen',
    tagline: 'Complex · Maximum reasoning depth',
    description: 'Extended deep thinking for complex architecture, proofs, and multi-step research.',
    contextWindow: '1M context',
    speedProfile: 'Complex',
  },
};

export const YEAR_END_OFFER_WINDOW_MS = 2 * 24 * 60 * 60 * 1000; // 2 days (48 hours)
export const ULTRA_TRIAL_DAYS = 15;
export const ULTRA_TRIAL_MS = ULTRA_TRIAL_DAYS * 24 * 60 * 60 * 1000;
