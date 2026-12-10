'use client';

import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy } from 'lucide-react';

function CodeBlock({
  className,
  children,
}: {
  className?: string;
  children?: React.ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  const rawText = String(children ?? '').replace(/\n$/, '');
  const match = /language-(\w+)/.exec(className || '');
  const lang = match?.[1] || 'text';
  const isInline = !className && !rawText.includes('\n');

  if (isInline) {
    return (
      <code className="px-1.5 py-0.5 rounded bg-[#EFECE5] dark:bg-[#2A2A27] text-[#1D1C19] dark:text-[#F0EFEA] font-mono text-[0.84em]">
        {children}
      </code>
    );
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="my-3.5 rounded-xl border border-[#E2DFD5] dark:border-[#2F2E2A] bg-[#F5F4EF] dark:bg-[#141413] overflow-hidden">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-[#E2DFD5] dark:border-[#2A2926] text-xs text-[#78766E] dark:text-[#9A9890]">
        <span className="font-mono">{lang}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 text-[#57554E] dark:text-[#C5C3BA] hover:text-[#1D1C19] dark:hover:text-white transition-colors"
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 text-emerald-500" />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[#1D1C19] dark:text-[#ECEBE6] bg-transparent m-0">
        <code className="font-mono text-[13px] leading-relaxed">{rawText}</code>
      </pre>
    </div>
  );
}

export function MarkdownRenderer({ content }: { content: string }) {
  return (
    <div className="lumina-markdown text-[#242320] dark:text-[#E5E4DE] break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          code: ({ className, children }) => (
            <CodeBlock className={className}>{children}</CodeBlock>
          ),
          pre: ({ children }) => <>{children}</>,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="text-[#C86443] dark:text-[#E58A6C] underline underline-offset-2 hover:opacity-80"
            >
              {children}
            </a>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
