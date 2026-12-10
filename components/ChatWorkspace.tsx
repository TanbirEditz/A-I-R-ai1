'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUp,
  Square,
  Paperclip,
  X,
  Copy,
  Check,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  FileText,
  ArrowRight,
} from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { MarkdownRenderer } from '@/components/MarkdownRenderer';
import { generateSafeId } from '@/lib/firestore-store';
import {
  MODEL_CATALOG,
  type ActiveSection,
  type ChatAttachment,
  type ChatMessage,
  type ModelMode,
} from '@/lib/types';

interface ChatWorkspaceProps {
  onNavigate: (section: ActiveSection) => void;
}

function getTimestampMs(): number {
  return Date.now();
}

const STARTER_PROMPTS: Array<{ title: string; subtitle: string; prompt: string; mode: ModelMode }> = [
  {
    title: 'Design a scalable API architecture',
    subtitle: 'System blueprint · Ultra Deep',
    prompt:
      'Design a low-latency, multi-region TypeScript API architecture for a real-time collaborative workspace. Include caching, rate limiting, and database partitioning trade-offs.',
    mode: 'ultra',
  },
  {
    title: 'Write clean production code',
    subtitle: 'Engineering · Studio',
    prompt:
      'Write a lightweight, zero-dependency TypeScript token bucket rate limiter with sliding window bursts and unit test cases.',
    mode: 'balanced',
  },
  {
    title: 'Draft a sharp product memo',
    subtitle: 'Writing & Strategy · Studio',
    prompt:
      'Draft a crisp 1-page internal product memo proposing a Year-End Free Access launch to drive developer adoption, including measurable success criteria.',
    mode: 'balanced',
  },
  {
    title: 'Explain a concept fast',
    subtitle: 'Rapid synthesis · Flash',
    prompt:
      'Compare WebSockets, Server-Sent Events (SSE), and HTTP/3 WebTransport in a concise decision table with concrete browser latency notes.',
    mode: 'fast',
  },
];

export function ChatWorkspace({ onNavigate }: ChatWorkspaceProps) {
  const {
    messages,
    setMessages,
    activeConversationId,
    recordTurnAndUsage,
    systemInstruction,
    setSystemInstruction,
    isUltraClaimed,
    isOfferWindowOpen,
  } = useApp();

  const [input, setInput] = useState('');
  const [modelMode, setModelMode] = useState<ModelMode>('balanced');
  const [isStreaming, setIsStreaming] = useState(false);
  const [attachment, setAttachment] = useState<ChatAttachment | null>(null);
  const [showInstructions, setShowInstructions] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isStreaming]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setErrorBanner('File exceeds the 5 MB attachment limit.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : '';
      if (!base64) return;
      setAttachment({
        name: file.name,
        mimeType: file.type || 'text/plain',
        base64Data: base64,
        previewUrl: file.type.startsWith('image/') ? result : undefined,
      });
      setErrorBanner(null);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const stopGeneration = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  };

  const sendMessage = async (overridePrompt?: string, overrideMode?: ModelMode) => {
    const promptText = (overridePrompt ?? input).trim();
    if (!promptText && !attachment) return;
    if (isStreaming) return;

    const chosenMode = overrideMode ?? modelMode;
    if (overrideMode) setModelMode(overrideMode);
    setErrorBanner(null);

    const activeCatalog = MODEL_CATALOG[chosenMode];
    const userMsgId = generateSafeId('msg');
    const asstMsgId = generateSafeId('msg');
    const nowMs = getTimestampMs();

    const userMsg: ChatMessage = {
      id: userMsgId,
      role: 'user',
      content: promptText || `Analyze attached file: ${attachment?.name ?? 'file'}`,
      model: activeCatalog.apiModel,
      modelMode: chosenMode,
      promptTokens: 0,
      outputTokens: 0,
      latencyMs: 0,
      createdAtMs: nowMs,
      attachmentName: attachment?.name,
    };

    const placeholderAssistant: ChatMessage = {
      id: asstMsgId,
      role: 'assistant',
      content: '',
      model: activeCatalog.apiModel,
      modelMode: chosenMode,
      promptTokens: 0,
      outputTokens: 0,
      latencyMs: 0,
      createdAtMs: nowMs + 1,
      isStreaming: true,
    };

    const priorTurns = messages
      .filter((m) => !m.error && m.content.trim().length > 0)
      .map((m) => ({ role: m.role, content: m.content }));

    const currentAttachment = attachment;
    setMessages((prev) => [...prev, userMsg, placeholderAssistant]);
    setInput('');
    setAttachment(null);
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    let accumulated = '';
    let finalModel = activeCatalog.apiModel;
    let promptTokens = 0;
    let outputTokens = 0;
    let totalTokens = 0;
    let latencyMs = 0;
    let streamError: string | null = null;

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          messages: [...priorTurns, { role: 'user', content: userMsg.content }],
          modelMode: chosenMode,
          systemInstruction,
          attachment: currentAttachment
            ? {
                mimeType: currentAttachment.mimeType,
                base64Data: currentAttachment.base64Data,
              }
            : null,
        }),
      });

      if (!res.ok || !res.body) {
        const errBody = await res.json().catch(() => ({ error: 'Request failed.' }));
        throw new Error(errBody.error || `AI request failed (${res.status}).`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n\n');
        buffer = lines.pop() ?? '';

        for (const chunk of lines) {
          const dataLine = chunk
            .split('\n')
            .find((l) => l.startsWith('data: '));
          if (!dataLine) continue;

          try {
            const payload = JSON.parse(dataLine.slice(6)) as {
              type: 'delta' | 'done' | 'error';
              text?: string;
              model?: string;
              usage?: { promptTokens: number; outputTokens: number; totalTokens: number };
              latencyMs?: number;
              error?: string;
            };

            if (payload.type === 'delta' && payload.text) {
              accumulated += payload.text;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === asstMsgId ? { ...m, content: accumulated, isStreaming: true } : m,
                ),
              );
            } else if (payload.type === 'done') {
              finalModel = payload.model || finalModel;
              promptTokens = payload.usage?.promptTokens ?? 0;
              outputTokens = payload.usage?.outputTokens ?? 0;
              totalTokens = payload.usage?.totalTokens ?? promptTokens + outputTokens;
              latencyMs = payload.latencyMs ?? getTimestampMs() - nowMs;
            } else if (payload.type === 'error') {
              streamError = payload.error || 'AI generation interrupted.';
              latencyMs = payload.latencyMs ?? getTimestampMs() - nowMs;
            }
          } catch {
            // ignore partial JSON frames
          }
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        latencyMs = getTimestampMs() - nowMs;
      } else {
        streamError = err instanceof Error ? err.message : 'Unable to complete AI request.';
        latencyMs = getTimestampMs() - nowMs;
      }
    } finally {
      abortRef.current = null;
      setIsStreaming(false);
    }

    const completedAssistant: ChatMessage = {
      ...placeholderAssistant,
      content: accumulated || (streamError ? '' : 'No output returned.'),
      model: finalModel,
      promptTokens,
      outputTokens,
      latencyMs,
      isStreaming: false,
      error: streamError ?? undefined,
    };

    setMessages((prev) =>
      prev.map((m) => (m.id === asstMsgId ? completedAssistant : m)),
    );

    await recordTurnAndUsage({
      conversationId: activeConversationId,
      modelMode: chosenMode,
      modelName: finalModel,
      userMessage: userMsg,
      assistantMessage: completedAssistant,
      promptTokens,
      outputTokens,
      totalTokens,
      latencyMs,
      status: streamError ? 'error' : 'success',
    });
  };

  const handleCopyMessage = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const handleRegenerateLast = () => {
    if (isStreaming || messages.length < 2) return;
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (!lastUser) return;
    sendMessage(lastUser.content, modelMode);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const isEmpty = messages.length === 0;

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Main scrollable conversation viewport */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8">
        {isEmpty ? (
          <div className="max-w-3xl mx-auto pt-10 sm:pt-16 pb-8">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-8"
            >
              <div className="space-y-3">
                <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  {isUltraClaimed
                    ? 'AI Ultra 15-Day Pass active · Unlimited deep reasoning'
                    : 'Year-End Sale · All models free right now'}
                </p>
                <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100 leading-[1.15]">
                  What would you like to build or explore today?
                </h1>
                <p className="text-[15px] text-neutral-600 dark:text-neutral-400 max-w-2xl leading-relaxed">
                  Switch seamlessly between ultra-fast synthesis, balanced writing, and deep
                  reasoning — with live token telemetry tracked in your Usage Dashboard.
                </p>
              </div>

              {!isUltraClaimed && isOfferWindowOpen && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#131519] px-5 py-4">
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                      Year-End Offer: Claim 15 Days of Free AI Ultra
                    </p>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      Available for 2 days only in Settings. No credit card required.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('settings')}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Open Settings Offer</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Curated editorial starter grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {STARTER_PROMPTS.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => sendMessage(item.prompt, item.mode)}
                    className="group text-left rounded-xl border border-neutral-200 dark:border-neutral-800/90 bg-white dark:bg-[#131519] hover:border-neutral-300 dark:hover:border-neutral-700 p-4 transition-colors"
                  >
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-1.5">
                      {item.subtitle}
                    </p>
                    <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {item.title}
                    </p>
                    <p className="mt-1.5 text-xs text-neutral-500 dark:text-neutral-400 line-clamp-2 leading-relaxed">
                      {item.prompt}
                    </p>
                  </button>
                ))}
              </div>
            </motion.div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto py-6 sm:py-8 space-y-6">
            {messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              const isLast = idx === messages.length - 1;
              return (
                <div
                  key={msg.id}
                  className={isUser ? 'flex justify-end' : 'space-y-2'}
                >
                  {isUser ? (
                    <div className="max-w-[85%] sm:max-w-[78%] rounded-2xl bg-neutral-200/75 dark:bg-[#1E2128] px-4 py-3 text-[15px] text-neutral-900 dark:text-neutral-100 leading-relaxed">
                      {msg.attachmentName && (
                        <div className="mb-2 flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-400">
                          <FileText className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{msg.attachmentName}</span>
                        </div>
                      )}
                      <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                        <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                        <span className="font-medium text-neutral-700 dark:text-neutral-300">
                          {msg.modelMode ? MODEL_CATALOG[msg.modelMode].label : 'AIR'}
                        </span>
                        {msg.isStreaming && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Generating…</span>
                          </>
                        )}
                        {!msg.isStreaming && !msg.error && msg.latencyMs > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {(msg.latencyMs / 1000).toFixed(2)}s
                            </span>
                            {msg.outputTokens > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  {(msg.promptTokens + msg.outputTokens).toLocaleString()} tokens
                                </span>
                              </>
                            )}
                          </>
                        )}
                      </div>

                      {msg.error ? (
                        <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/25 px-4 py-3 text-sm text-red-700 dark:text-red-300">
                          {msg.error}
                        </div>
                      ) : msg.content ? (
                        <div className="pl-0.5">
                          <MarkdownRenderer content={msg.content} />
                        </div>
                      ) : (
                        <div className="py-2 flex items-center gap-2 text-sm text-neutral-400 dark:text-neutral-500">
                          <span className="inline-block w-2 h-4 bg-blue-500/70 animate-pulse rounded-xs" />
                          <span>Thinking…</span>
                        </div>
                      )}

                      {!msg.isStreaming && msg.content && (
                        <div className="flex items-center gap-3 pt-1">
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(msg)}
                            className="inline-flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors"
                          >
                            {copiedId === msg.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                          </button>
                          {isLast && (
                            <button
                              type="button"
                              onClick={handleRegenerateLast}
                              className="inline-flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Regenerate</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            <div ref={scrollEndRef} />
          </div>
        )}
      </div>

      {/* Bottom pinned Claude + Gemini composer dock */}
      <div className="shrink-0 px-4 sm:px-6 lg:px-8 pb-4 pt-2 bg-gradient-to-t from-[#F9F9F8] via-[#F9F9F8] to-transparent dark:from-[#0B0C0E] dark:via-[#0B0C0E]">
        <div className="max-w-3xl mx-auto space-y-2">
          {errorBanner && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-3.5 py-2 text-xs text-red-700 dark:text-red-300">
              <span>{errorBanner}</span>
              <button
                type="button"
                onClick={() => setErrorBanner(null)}
                aria-label="Dismiss error"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {showInstructions && (
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#131519] p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="workspace-instructions"
                  className="text-xs font-medium text-neutral-700 dark:text-neutral-300"
                >
                  Workspace system instructions
                </label>
                <button
                  type="button"
                  onClick={() => setShowInstructions(false)}
                  className="text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100"
                >
                  Done
                </button>
              </div>
              <textarea
                id="workspace-instructions"
                rows={2}
                value={systemInstruction}
                onChange={(e) => setSystemInstruction(e.target.value)}
                placeholder="e.g., Always respond with concise TypeScript examples and bulleted trade-offs."
                className="w-full rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#0B0C0E] px-3 py-2 text-xs text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-600/35"
              />
            </div>
          )}

          <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#131519] shadow-xs focus-within:border-neutral-400 dark:focus-within:border-neutral-600 transition-colors">
            {attachment && (
              <div className="px-4 pt-3 flex items-center gap-2">
                <div className="inline-flex items-center gap-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#1B1E24] px-2.5 py-1.5 text-xs text-neutral-700 dark:text-neutral-200 max-w-full">
                  <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span className="truncate max-w-[200px]">{attachment.name}</span>
                  <button
                    type="button"
                    onClick={() => setAttachment(null)}
                    aria-label="Remove attachment"
                    className="text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-100"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={`Ask ${MODEL_CATALOG[modelMode].label} anything…`}
              className="w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[15px] text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none max-h-[180px]"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-3 pt-1">
              {/* Left controls: Attach, Instructions, Model segmented picker */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.pdf,.txt,.md,.json,.csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Attach image, PDF, or text file"
                  aria-label="Attach file"
                  className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#1E2128] transition-colors"
                >
                  <Paperclip className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowInstructions((prev) => !prev)}
                  title="Workspace system instructions"
                  aria-label="Workspace system instructions"
                  className={`h-9 w-9 inline-flex items-center justify-center rounded-lg transition-colors ${
                    showInstructions || systemInstruction.trim()
                      ? 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40'
                      : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#1E2128]'
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                </button>

                <div
                  className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-neutral-100 dark:bg-[#1B1E24]"
                  role="tablist"
                  aria-label="Select AI model mode"
                >
                  {(['fast', 'balanced', 'ultra'] as ModelMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      role="tab"
                      aria-selected={modelMode === mode}
                      onClick={() => setModelMode(mode)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        modelMode === mode
                          ? 'bg-white dark:bg-[#131519] text-neutral-900 dark:text-neutral-100 shadow-xs'
                          : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                      }`}
                    >
                      {MODEL_CATALOG[mode].shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              {/* Right control: Send / Stop */}
              {isStreaming ? (
                <button
                  type="button"
                  onClick={stopGeneration}
                  aria-label="Stop generating"
                  className="h-9 px-3.5 rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => sendMessage()}
                  disabled={!input.trim() && !attachment}
                  aria-label="Send message"
                  className="h-9 w-9 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-neutral-200 dark:disabled:bg-neutral-800 disabled:text-neutral-400 dark:disabled:text-neutral-600 text-white inline-flex items-center justify-center transition-colors shrink-0"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <p className="text-center text-[11px] text-neutral-400 dark:text-neutral-500">
            {MODEL_CATALOG[modelMode].label} ({MODEL_CATALOG[modelMode].apiModel}) ·{' '}
            {MODEL_CATALOG[modelMode].speedProfile} · Free during the A I R Year-End Sale
          </p>
        </div>
      </div>
    </div>
  );
}
