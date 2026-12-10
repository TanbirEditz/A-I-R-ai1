'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowUp,
  Square,
  Plus,
  Paperclip,
  X,
  Copy,
  Check,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  FileText,
  Mic,
  MicOff,
  AudioLines,
  ChevronDown,
  Zap,
  Compass,
  Cpu,
  Ghost,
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
  temporaryMode: boolean;
}

function getTimestampMs(): number {
  return Date.now();
}

function getGreetingForHour(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

const MODEL_ORDER: ModelMode[] = ['fast', 'balanced', 'ultra'];

const MODEL_ICONS: Record<ModelMode, typeof Zap> = {
  fast: Zap,
  balanced: Compass,
  ultra: Cpu,
};

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function ChatWorkspace({ onNavigate, temporaryMode }: ChatWorkspaceProps) {
  const {
    user,
    profile,
    messages,
    setMessages,
    activeConversationId,
    recordTurnAndUsage,
    systemInstruction,
    setSystemInstruction,
    isUltraClaimed,
  } = useApp();

  const [input, setInput] = useState('');
  const [modelMode, setModelMode] = useState<ModelMode>('balanced');
  const [isStreaming, setIsStreaming] = useState(false);
  const [attachment, setAttachment] = useState<ChatAttachment | null>(null);
  const [showInstructions, setShowInstructions] = useState(false);
  const [showPlusMenu, setShowPlusMenu] = useState(false);
  const [showModelMenu, setShowModelMenu] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [greeting, setGreeting] = useState('Good afternoon');

  const abortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const modelMenuRef = useRef<HTMLDivElement | null>(null);
  const plusMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setGreeting(getGreetingForHour(new Date().getHours()));
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isStreaming]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }, [input]);

  // Close popovers on outside click
  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (modelMenuRef.current && !modelMenuRef.current.contains(e.target as Node)) {
        setShowModelMenu(false);
      }
      if (plusMenuRef.current && !plusMenuRef.current.contains(e.target as Node)) {
        setShowPlusMenu(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, []);

  const firstName = (() => {
    const raw = profile?.displayName || user?.displayName || '';
    const trimmed = raw.trim();
    if (!trimmed) return '';
    return trimmed.split(/\s+/)[0];
  })();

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

  const toggleVoiceInput = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecognitionCtor) {
      setErrorBanner('Voice dictation is not supported in this browser. Type your prompt below.');
      return;
    }

    try {
      const recognition = new RecognitionCtor();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      recognition.onerror = () => {
        setIsListening(false);
      };
      recognition.onend = () => {
        setIsListening(false);
      };
      recognitionRef.current = recognition;
      setIsListening(true);
      setErrorBanner(null);
      recognition.start();
    } catch {
      setIsListening(false);
      setErrorBanner('Could not access microphone.');
    }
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
    setShowModelMenu(false);
    setShowPlusMenu(false);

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

    if (!temporaryMode) {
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
    }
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

  const activeModel = MODEL_CATALOG[modelMode];
  const isEmpty = messages.length === 0;
  const hasDraft = Boolean(input.trim() || attachment);

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Main scrollable conversation or centered greeting canvas */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 flex flex-col">
        {isEmpty ? (
          <div className="flex-1 flex flex-col items-center justify-center max-w-2xl w-full mx-auto py-8 text-center">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col items-center space-y-6"
            >
              {/* Iconic warm terracotta sunburst mark */}
              <div className="text-[#D97757]">
                <Sun className="w-11 h-11 sm:w-12 sm:h-12" strokeWidth={1.65} />
              </div>

              {/* Editorial Fraunces serif greeting matching screenshot */}
              <h1 className="font-editorial text-[28px] sm:text-[36px] font-normal tracking-[-0.015em] text-[#1D1C19] dark:text-[#F0EFEA] leading-tight">
                {greeting}
                {firstName ? `, ${firstName}` : ''}
              </h1>

              {/* Interactive Plan / Upgrade button matching screenshot */}
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#EAE8E1] hover:bg-[#E1DED5] dark:bg-[#272724] dark:hover:bg-[#31312D] border border-[#DDDAD0] dark:border-[#34332F] text-[13px] transition-colors whitespace-nowrap"
              >
                <span className="text-[#6E6C64] dark:text-[#A8A69E]">
                  {isUltraClaimed ? 'AI Ultra pass' : 'Free plan'}
                </span>
                <span aria-hidden="true" className="text-[#9E9C94] dark:text-[#6E6C64]">
                  ·
                </span>
                <span className="font-medium text-[#1D1C19] dark:text-[#F4F3EE]">
                  {isUltraClaimed ? '15 Days Active' : 'Claim AI Ultra'}
                </span>
              </button>

              {temporaryMode && (
                <div className="inline-flex items-center gap-1.5 text-xs text-[#D97757]">
                  <Ghost className="w-3.5 h-3.5" />
                  <span>Temporary private chat · Not saved to history</span>
                </div>
              )}
            </motion.div>
          </div>
        ) : (
          <div className="max-w-3xl w-full mx-auto py-6 sm:py-8 space-y-7">
            {temporaryMode && (
              <div className="flex items-center justify-center gap-1.5 text-xs text-[#D97757]">
                <Ghost className="w-3.5 h-3.5" />
                <span>Temporary private chat · Not saved to history</span>
              </div>
            )}

            {messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              const isLast = idx === messages.length - 1;
              return (
                <div
                  key={msg.id}
                  className={isUser ? 'flex justify-end' : 'space-y-2.5'}
                >
                  {isUser ? (
                    <div className="max-w-[85%] sm:max-w-[78%] rounded-2xl bg-[#EAE8E1] dark:bg-[#2A2926] px-4 py-3 text-[15px] text-[#1D1C19] dark:text-[#F2F1EC] leading-relaxed">
                      {msg.attachmentName && (
                        <div className="mb-2 flex items-center gap-1.5 text-xs text-[#6E6C64] dark:text-[#A6A49B]">
                          <FileText className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{msg.attachmentName}</span>
                        </div>
                      )}
                      <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-xs text-[#737168] dark:text-[#9A9890]">
                        <Sun className="w-3.5 h-3.5 text-[#D97757] shrink-0" strokeWidth={1.8} />
                        <span className="font-medium text-[#2A2926] dark:text-[#DCDAD3]">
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
                        <div className="rounded-xl border border-red-300/70 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/25 px-4 py-3 text-sm text-red-700 dark:text-red-300">
                          {msg.error}
                        </div>
                      ) : msg.content ? (
                        <div className="pl-0.5">
                          <MarkdownRenderer content={msg.content} />
                        </div>
                      ) : (
                        <div className="py-2 flex items-center gap-2 text-sm text-[#85837A]">
                          <span className="inline-block w-2 h-4 bg-[#D97757]/80 animate-pulse rounded-xs" />
                          <span>Thinking…</span>
                        </div>
                      )}

                      {!msg.isStreaming && msg.content && (
                        <div className="flex items-center gap-3.5 pt-1">
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(msg)}
                            className="inline-flex items-center gap-1.5 text-xs text-[#737168] dark:text-[#9A9890] hover:text-[#1D1C19] dark:hover:text-[#F0EFEA] transition-colors"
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
                              className="inline-flex items-center gap-1.5 text-xs text-[#737168] dark:text-[#9A9890] hover:text-[#1D1C19] dark:hover:text-[#F0EFEA] transition-colors"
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

      {/* Bottom Floating Rounded Composer Card (Screenshot-faithful) */}
      <div className="shrink-0 px-3 sm:px-6 lg:px-8 pb-4 sm:pb-6 pt-2">
        <div className="max-w-3xl mx-auto space-y-2.5">
          {errorBanner && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-red-300/70 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-3.5 py-2 text-xs text-red-700 dark:text-red-300">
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
            <div className="rounded-2xl border border-[#DDDAD0] dark:border-[#34332F] bg-white dark:bg-[#232320] p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="workspace-instructions"
                  className="text-xs font-medium text-[#4A4842] dark:text-[#CFCDB8]"
                >
                  Workspace system instructions
                </label>
                <button
                  type="button"
                  onClick={() => setShowInstructions(false)}
                  className="text-xs text-[#737168] hover:text-[#1D1C19] dark:hover:text-[#F0EFEA]"
                >
                  Done
                </button>
              </div>
              <textarea
                id="workspace-instructions"
                rows={2}
                value={systemInstruction}
                onChange={(e) => setSystemInstruction(e.target.value)}
                placeholder="Guide tone, formatting, or coding preferences across replies…"
                className="w-full rounded-xl border border-[#E3E0D6] dark:border-[#34332F] bg-[#FAF9F5] dark:bg-[#191917] px-3 py-2 text-xs text-[#1D1C19] dark:text-[#F0EFEA] placeholder:text-[#8E8C84] focus:outline-none focus:ring-2 focus:ring-[#D97757]/35"
              />
            </div>
          )}

          {/* Composer Container */}
          <div className="relative rounded-[26px] border border-[#DDDAD0] dark:border-[#34332F] bg-white dark:bg-[#232320] shadow-xs focus-within:border-[#BEB9AB] dark:focus-within:border-[#4A4842] transition-colors">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.pdf,.txt,.md,.json,.csv"
              onChange={handleFileChange}
              className="hidden"
            />

            {attachment && (
              <div className="px-4 pt-3.5 flex items-center gap-2">
                <div className="inline-flex items-center gap-2 rounded-xl border border-[#E2DFD5] dark:border-[#383733] bg-[#F5F4EF] dark:bg-[#2C2C28] px-3 py-1.5 text-xs text-[#2B2A27] dark:text-[#E8E7E1] max-w-full">
                  <FileText className="w-3.5 h-3.5 text-[#D97757] shrink-0" />
                  <span className="truncate max-w-[200px]">{attachment.name}</span>
                  <button
                    type="button"
                    onClick={() => setAttachment(null)}
                    aria-label="Remove attachment"
                    className="text-[#85837A] hover:text-[#1D1C19] dark:hover:text-white"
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
              placeholder="Ask AIR"
              className="w-full resize-none bg-transparent px-5 pt-4 pb-2.5 text-[16px] text-[#1D1C19] dark:text-[#F2F1EC] placeholder:text-[#8E8C84] dark:placeholder:text-[#8C8A82] focus:outline-none max-h-[168px]"
            />

            {/* Bottom controls inside composer matching screenshot */}
            <div className="flex items-center justify-between gap-2 px-3 pb-3 pt-1">
              {/* Left: Circular + button + Model selector pill button */}
              <div className="flex items-center gap-2 min-w-0">
                {/* Circular + menu */}
                <div ref={plusMenuRef} className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setShowPlusMenu((prev) => !prev);
                      setShowModelMenu(false);
                    }}
                    aria-label="Add attachment or workspace instructions"
                    className="w-10 h-10 rounded-full bg-[#F0EFE9] hover:bg-[#E5E3DA] dark:bg-[#2F2F2B] dark:hover:bg-[#3A3A35] text-[#2B2A27] dark:text-[#ECEBE6] inline-flex items-center justify-center transition-colors"
                  >
                    <Plus className="w-5 h-5" strokeWidth={1.75} />
                  </button>

                  <AnimatePresence>
                    {showPlusMenu && (
                      <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 6, scale: 0.98 }}
                        transition={{ duration: 0.14 }}
                        className="absolute left-0 bottom-12 z-30 w-56 rounded-2xl border border-[#DDDAD0] dark:border-[#363531] bg-white dark:bg-[#262623] p-1.5 shadow-xl"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setShowPlusMenu(false);
                            fileInputRef.current?.click();
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-[#1D1C19] dark:text-[#ECEBE6] hover:bg-[#F3F2EC] dark:hover:bg-[#32322E] transition-colors text-left"
                        >
                          <Paperclip className="w-4 h-4 text-[#737168] dark:text-[#A4A29A]" />
                          <span>Attach image, PDF, or file</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowPlusMenu(false);
                            setShowInstructions((prev) => !prev);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-[#1D1C19] dark:text-[#ECEBE6] hover:bg-[#F3F2EC] dark:hover:bg-[#32322E] transition-colors text-left"
                        >
                          <SlidersHorizontal className="w-4 h-4 text-[#737168] dark:text-[#A4A29A]" />
                          <span>System instructions</span>
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Interactive Model Dropdown Button (matching "Sonnet 5 Medium") */}
                <div ref={modelMenuRef} className="relative min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setShowModelMenu((prev) => !prev);
                      setShowPlusMenu(false);
                    }}
                    aria-expanded={showModelMenu}
                    aria-haspopup="listbox"
                    className="h-10 px-3.5 sm:px-4 rounded-full bg-[#F0EFE9] hover:bg-[#E5E3DA] dark:bg-[#2C2C28] dark:hover:bg-[#363632] border border-[#E2DFD5] dark:border-[#393834] inline-flex items-center gap-1.5 text-[13px] transition-colors max-w-full"
                  >
                    <span className="font-medium text-[#1D1C19] dark:text-[#F2F1EC] truncate">
                      {activeModel.label}
                    </span>
                    <span className="text-[#78766E] dark:text-[#9A9890] whitespace-nowrap shrink-0">
                      {activeModel.shortLabel}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-[#78766E] dark:text-[#9A9890] shrink-0" />
                  </button>

                  <AnimatePresence>
                    {showModelMenu && (
                      <motion.div
                        role="listbox"
                        aria-label="Choose A I R model"
                        initial={{ opacity: 0, y: 6, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 6, scale: 0.98 }}
                        transition={{ duration: 0.14 }}
                        className="absolute left-0 bottom-12 z-30 w-[290px] sm:w-[320px] rounded-2xl border border-[#DDDAD0] dark:border-[#363531] bg-white dark:bg-[#242421] p-1.5 shadow-xl space-y-0.5"
                      >
                        <div className="px-3 py-1.5 text-[11px] font-medium text-[#85837A] dark:text-[#8E8C84]">
                          Select A I R model · Free Year-End Sale
                        </div>
                        {MODEL_ORDER.map((mode) => {
                          const opt = MODEL_CATALOG[mode];
                          const Icon = MODEL_ICONS[mode];
                          const selected = modelMode === mode;
                          return (
                            <button
                              key={mode}
                              type="button"
                              role="option"
                              aria-selected={selected}
                              onClick={() => {
                                setModelMode(mode);
                                setShowModelMenu(false);
                              }}
                              className={`w-full text-left px-3 py-2.5 rounded-xl flex items-start justify-between gap-3 transition-colors ${
                                selected
                                  ? 'bg-[#F0EFE9] dark:bg-[#31312D]'
                                  : 'hover:bg-[#F5F4EF] dark:hover:bg-[#2C2C28]'
                              }`}
                            >
                              <div className="flex items-start gap-2.5 min-w-0">
                                <Icon
                                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                                    selected
                                      ? 'text-[#D97757]'
                                      : 'text-[#78766E] dark:text-[#9A9890]'
                                  }`}
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[13px] font-medium text-[#1D1C19] dark:text-[#F2F1EC]">
                                      {opt.label}
                                    </span>
                                    <span className="text-[11px] text-[#78766E] dark:text-[#9A9890]">
                                      · {opt.shortLabel}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-[#78766E] dark:text-[#9A9890] leading-snug mt-0.5">
                                    {opt.description}
                                  </p>
                                </div>
                              </div>
                              {selected && (
                                <Check className="w-4 h-4 text-[#D97757] shrink-0 mt-0.5" />
                              )}
                            </button>
                          );
                        })}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Right: Voice Mic + High-Contrast Circular Send/Stop Button */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  title={isListening ? 'Stop voice dictation' : 'Voice dictation'}
                  aria-label={isListening ? 'Stop voice dictation' : 'Voice dictation'}
                  className={`w-10 h-10 rounded-full inline-flex items-center justify-center transition-colors ${
                    isListening
                      ? 'bg-[#D97757] text-white'
                      : 'bg-[#F0EFE9] hover:bg-[#E5E3DA] dark:bg-[#2F2F2B] dark:hover:bg-[#3A3A35] text-[#4A4842] dark:text-[#D5D3CB]'
                  }`}
                >
                  {isListening ? (
                    <MicOff className="w-4 h-4" />
                  ) : (
                    <Mic className="w-4 h-4" strokeWidth={1.75} />
                  )}
                </button>

                {isStreaming ? (
                  <button
                    type="button"
                    onClick={stopGeneration}
                    aria-label="Stop generating"
                    className="w-10 h-10 rounded-full bg-[#1D1C19] dark:bg-[#F5F4EF] text-[#FAF9F5] dark:text-[#141413] inline-flex items-center justify-center hover:opacity-90 transition-opacity shrink-0"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                  </button>
                ) : hasDraft ? (
                  <button
                    type="button"
                    onClick={() => sendMessage()}
                    aria-label="Send message"
                    className="w-10 h-10 rounded-full bg-[#1D1C19] dark:bg-[#F5F4EF] text-[#FAF9F5] dark:text-[#141413] inline-flex items-center justify-center hover:opacity-90 transition-opacity shrink-0"
                  >
                    <ArrowUp className="w-5 h-5" strokeWidth={2} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={toggleVoiceInput}
                    aria-label="Start voice prompt"
                    title="Start voice prompt"
                    className="w-10 h-10 rounded-full bg-[#1D1C19] dark:bg-[#F5F4EF] text-[#FAF9F5] dark:text-[#141413] inline-flex items-center justify-center hover:opacity-90 transition-opacity shrink-0"
                  >
                    <AudioLines className="w-5 h-5" strokeWidth={1.85} />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
