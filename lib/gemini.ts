import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { ModelMode } from './types';

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

export interface ResolvedModelConfig {
  model: string;
  thinkingLevel?: ThinkingLevel;
  systemInstruction: string;
}

const DEFAULT_SYSTEM_INSTRUCTION = `You are AIR, built by A I R, a calm, precise, and deeply capable AI assistant combining clear editorial prose with rigorous engineering depth.
- Give direct, well-structured answers with clean Markdown headings, concise lists, and properly fenced code blocks with language tags.
- Avoid fluff, filler preambles, or unnecessary apologies.
- When explaining complex topics or debugging code, reason methodically and present actionable next steps.`;

export function resolveModelConfig(
  mode: ModelMode,
  customInstruction?: string,
): ResolvedModelConfig {
  const trimmed = customInstruction?.trim();
  const systemInstruction = trimmed
    ? `${DEFAULT_SYSTEM_INSTRUCTION}\n\nUser workspace instructions:\n${trimmed.slice(0, 1500)}`
    : DEFAULT_SYSTEM_INSTRUCTION;

  if (mode === 'fast') {
    return {
      model: 'gemini-3.5-flash-lite',
      systemInstruction,
    };
  }

  if (mode === 'ultra') {
    return {
      model: 'gemini-4-hydrogen',
      thinkingLevel: ThinkingLevel.XHIGH,
      systemInstruction,
    };
  }

  return {
    model: 'gemini-4-hydrogen',
    thinkingLevel: ThinkingLevel.MEDIUM,
    systemInstruction,
  };
}
