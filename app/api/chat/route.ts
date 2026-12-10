import { NextRequest, NextResponse } from 'next/server';
import { getGeminiClient, resolveModelConfig } from '@/lib/gemini';
import type { ModelMode } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface IncomingTurn {
  role: 'user' | 'assistant';
  content: string;
}

interface IncomingAttachment {
  mimeType: string;
  base64Data: string;
}

interface ChatRequestBody {
  messages: IncomingTurn[];
  modelMode?: ModelMode;
  systemInstruction?: string;
  attachment?: IncomingAttachment | null;
}

const ALLOWED_MODES = new Set<ModelMode>(['fast', 'balanced', 'ultra']);
const ALLOWED_MIME_PREFIXES = ['image/', 'text/', 'application/pdf'];

export async function POST(req: NextRequest) {
  const startedAt = Date.now();

  let body: ChatRequestBody;
  try {
    body = (await req.json()) as ChatRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request payload.' }, { status: 400 });
  }

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return NextResponse.json({ error: 'At least one message is required.' }, { status: 400 });
  }

  const mode: ModelMode =
    body.modelMode && ALLOWED_MODES.has(body.modelMode) ? body.modelMode : 'balanced';

  const recentTurns = body.messages
    .slice(-24)
    .filter(
      (m): m is IncomingTurn =>
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.content === 'string' &&
        m.content.trim().length > 0,
    );

  if (recentTurns.length === 0) {
    return NextResponse.json({ error: 'Message content cannot be empty.' }, { status: 400 });
  }

  // Validate optional attachment
  let validAttachment: IncomingAttachment | null = null;
  if (body.attachment && typeof body.attachment.base64Data === 'string') {
    const mime = String(body.attachment.mimeType || '');
    const isAllowedMime = ALLOWED_MIME_PREFIXES.some((prefix) => mime.startsWith(prefix));
    if (!isAllowedMime) {
      return NextResponse.json(
        { error: 'Unsupported attachment format. Upload an image, PDF, or text file.' },
        { status: 400 },
      );
    }
    if (body.attachment.base64Data.length > 8_000_000) {
      return NextResponse.json(
        { error: 'Attachment exceeds the 6 MB upload limit.' },
        { status: 400 },
      );
    }
    validAttachment = {
      mimeType: mime,
      base64Data: body.attachment.base64Data,
    };
  }

  let ai;
  try {
    ai = getGeminiClient();
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI service is not configured.';
    return NextResponse.json({ error: message }, { status: 500 });
  }

  const { model, thinkingLevel, systemInstruction } = resolveModelConfig(
    mode,
    body.systemInstruction,
  );

  // Build multi-turn contents array
  const contents = recentTurns.map((turn, idx) => {
    const isLastUserTurn = idx === recentTurns.length - 1 && turn.role === 'user';
    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

    if (isLastUserTurn && validAttachment) {
      parts.push({
        inlineData: {
          mimeType: validAttachment.mimeType,
          data: validAttachment.base64Data,
        },
      });
    }

    parts.push({ text: turn.content.slice(0, 28000) });

    return {
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts,
    };
  });

  const config: {
    systemInstruction: string;
    thinkingConfig?: { thinkingLevel: NonNullable<typeof thinkingLevel> };
  } = {
    systemInstruction,
  };

  if (thinkingLevel) {
    config.thinkingConfig = { thinkingLevel };
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (payload: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      let fullText = '';
      let promptTokens = 0;
      let outputTokens = 0;
      let totalTokens = 0;

      try {
        const responseStream = await ai.models.generateContentStream({
          model,
          contents,
          config,
        });

        for await (const chunk of responseStream) {
          const textDelta = chunk.text;
          if (textDelta) {
            fullText += textDelta;
            sendEvent({ type: 'delta', text: textDelta });
          }

          if (chunk.usageMetadata) {
            promptTokens = chunk.usageMetadata.promptTokenCount ?? promptTokens;
            outputTokens = chunk.usageMetadata.candidatesTokenCount ?? outputTokens;
            totalTokens =
              chunk.usageMetadata.totalTokenCount ?? promptTokens + outputTokens;
          }
        }

        const latencyMs = Math.max(1, Date.now() - startedAt);
        if (totalTokens === 0 && fullText.length > 0) {
          const approxPrompt = Math.max(
            1,
            Math.ceil(recentTurns.reduce((acc, t) => acc + t.content.length, 0) / 4),
          );
          const approxOutput = Math.max(1, Math.ceil(fullText.length / 4));
          promptTokens = approxPrompt;
          outputTokens = approxOutput;
          totalTokens = approxPrompt + approxOutput;
        }

        sendEvent({
          type: 'done',
          model,
          modelMode: mode,
          usage: {
            promptTokens,
            outputTokens,
            totalTokens,
          },
          latencyMs,
        });
      } catch (err) {
        const rawMessage =
          err instanceof Error ? err.message : 'Unable to reach AI model right now.';
        let friendlyMessage = rawMessage;
        if (rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('PERMISSION_DENIED')) {
          friendlyMessage =
            'API authentication failed. Verify your Gemini API key in Settings > Secrets.';
        } else if (rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')) {
          friendlyMessage =
            'Rate limit reached for the current API quota. Wait a moment or switch to A I R 4 Argon.';
        }
        sendEvent({
          type: 'error',
          error: friendlyMessage,
          latencyMs: Math.max(1, Date.now() - startedAt),
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
