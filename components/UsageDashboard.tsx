'use client';

import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Download,
  Search,
  MessageSquarePlus,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { MODEL_CATALOG, type ActiveSection, type ModelMode } from '@/lib/types';

interface UsageDashboardProps {
  onNavigate: (section: ActiveSection) => void;
}

export function UsageDashboard({ onNavigate }: UsageDashboardProps) {
  const { usageLogs, profile, loadingData, resolvedTheme, isUltraClaimed, startNewChat } = useApp();

  const [rangeDays, setRangeDays] = useState<7 | 30>(7);
  const [metric, setMetric] = useState<'tokens' | 'requests'>('tokens');
  const [modelFilter, setModelFilter] = useState<'all' | ModelMode>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const totalRequests = profile?.totalRequests ?? usageLogs.length;
  const totalTokens =
    profile?.totalTokens ?? usageLogs.reduce((acc, l) => acc + l.totalTokens, 0);
  const avgLatencyMs = useMemo(() => {
    if (usageLogs.length === 0) return 0;
    const sum = usageLogs.reduce((acc, l) => acc + l.latencyMs, 0);
    return Math.round(sum / usageLogs.length);
  }, [usageLogs]);

  // Build continuous daily time series for 7D or 30D
  const chartData = useMemo(() => {
    const bucket = new Map<string, { tokens: number; requests: number }>();
    for (const log of usageLogs) {
      const prev = bucket.get(log.dateKey) ?? { tokens: 0, requests: 0 };
      prev.tokens += log.totalTokens;
      prev.requests += 1;
      bucket.set(log.dateKey, prev);
    }

    const days: Array<{ dateKey: string; label: string; tokens: number; requests: number }> = [];
    const now = new Date();
    for (let i = rangeDays - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${day}`;
      const found = bucket.get(key) ?? { tokens: 0, requests: 0 };
      days.push({
        dateKey: key,
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        tokens: found.tokens,
        requests: found.requests,
      });
    }
    return days;
  }, [usageLogs, rangeDays]);

  // Model distribution breakdown
  const modelBreakdown = useMemo(() => {
    const counts: Record<ModelMode, { requests: number; tokens: number }> = {
      fast: { requests: 0, tokens: 0 },
      balanced: { requests: 0, tokens: 0 },
      ultra: { requests: 0, tokens: 0 },
    };
    for (const log of usageLogs) {
      const key: ModelMode =
        log.modelMode === 'fast' || log.modelMode === 'ultra' ? log.modelMode : 'balanced';
      counts[key].requests += 1;
      counts[key].tokens += log.totalTokens;
    }
    const maxTokens = Math.max(
      1,
      counts.fast.tokens,
      counts.balanced.tokens,
      counts.ultra.tokens,
    );
    return (['ultra', 'balanced', 'fast'] as ModelMode[]).map((mode) => ({
      mode,
      label: MODEL_CATALOG[mode].label,
      apiModel: MODEL_CATALOG[mode].apiModel,
      requests: counts[mode].requests,
      tokens: counts[mode].tokens,
      pct: Math.round((counts[mode].tokens / maxTokens) * 100),
    }));
  }, [usageLogs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return usageLogs.filter((log) => {
      if (modelFilter !== 'all' && log.modelMode !== modelFilter) return false;
      if (q && !log.promptPreview.toLowerCase().includes(q) && !log.model.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [usageLogs, modelFilter, searchQuery]);

  const handleExportCsv = () => {
    const header = ['Timestamp', 'Model', 'Tier', 'Prompt', 'Prompt Tokens', 'Output Tokens', 'Total Tokens', 'Latency (ms)', 'Status'];
    const rows = filteredLogs.map((l) => [
      new Date(l.createdAtMs).toISOString(),
      l.model,
      l.modelMode,
      `"${l.promptPreview.replace(/"/g, '""')}"`,
      l.promptTokens,
      l.outputTokens,
      l.totalTokens,
      l.latencyMs,
      l.status,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `air-usage-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const isDark = resolvedTheme === 'dark';
  const gridColor = isDark ? '#232730' : '#E5E7EB';
  const axisColor = isDark ? '#8B92A0' : '#6B7280';

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header row */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
              Usage Dashboard
            </h1>
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              Monitor real-time API throughput, token consumption, and latency across models.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredLogs.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#131519] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-[#1B1E24] disabled:opacity-45 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* 4-column KPI strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#131519] p-5 space-y-1.5">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">Total Requests</p>
            <p className="text-2xl font-semibold font-mono tabular-nums text-neutral-900 dark:text-neutral-100">
              {totalRequests.toLocaleString()}
            </p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              All logged workspace turns
            </p>
          </div>

          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#131519] p-5 space-y-1.5">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">Tokens Consumed</p>
            <p className="text-2xl font-semibold font-mono tabular-nums text-neutral-900 dark:text-neutral-100">
              {totalTokens.toLocaleString()}
            </p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 font-mono tabular-nums">
              {((profile?.totalPromptTokens ?? 0)).toLocaleString()} in ·{' '}
              {((profile?.totalOutputTokens ?? 0)).toLocaleString()} out
            </p>
          </div>

          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#131519] p-5 space-y-1.5">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">Average Latency</p>
            <p className="text-2xl font-semibold font-mono tabular-nums text-neutral-900 dark:text-neutral-100">
              {avgLatencyMs > 0 ? `${(avgLatencyMs / 1000).toFixed(2)}s` : '—'}
            </p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Streaming end-to-end
            </p>
          </div>

          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#131519] p-5 space-y-1.5">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">Active Allowance</p>
            <p className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">
              {isUltraClaimed ? 'AI Ultra' : 'Year-End Free'}
            </p>
            <p className="text-xs text-emerald-600 dark:text-emerald-400">
              {isUltraClaimed ? '15-day pass active · $0.00' : 'All models unlocked · $0.00'}
            </p>
          </div>
        </div>

        {/* Chart + Model distribution split */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
          <div className="lg:col-span-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#131519] p-5 flex flex-col justify-between space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                  Daily Consumption
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  {metric === 'tokens' ? 'Total tokens processed per day' : 'API requests per day'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex items-center p-0.5 rounded-lg bg-neutral-100 dark:bg-[#1B1E24]">
                  <button
                    type="button"
                    onClick={() => setMetric('tokens')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      metric === 'tokens'
                        ? 'bg-white dark:bg-[#131519] text-neutral-900 dark:text-neutral-100 shadow-xs'
                        : 'text-neutral-500 dark:text-neutral-400'
                    }`}
                  >
                    Tokens
                  </button>
                  <button
                    type="button"
                    onClick={() => setMetric('requests')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      metric === 'requests'
                        ? 'bg-white dark:bg-[#131519] text-neutral-900 dark:text-neutral-100 shadow-xs'
                        : 'text-neutral-500 dark:text-neutral-400'
                    }`}
                  >
                    Requests
                  </button>
                </div>

                <div className="inline-flex items-center p-0.5 rounded-lg bg-neutral-100 dark:bg-[#1B1E24]">
                  <button
                    type="button"
                    onClick={() => setRangeDays(7)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors font-mono ${
                      rangeDays === 7
                        ? 'bg-white dark:bg-[#131519] text-neutral-900 dark:text-neutral-100 shadow-xs'
                        : 'text-neutral-500 dark:text-neutral-400'
                    }`}
                  >
                    7D
                  </button>
                  <button
                    type="button"
                    onClick={() => setRangeDays(30)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors font-mono ${
                      rangeDays === 30
                        ? 'bg-white dark:bg-[#131519] text-neutral-900 dark:text-neutral-100 shadow-xs'
                        : 'text-neutral-500 dark:text-neutral-400'
                    }`}
                  >
                    30D
                  </button>
                </div>
              </div>
            </div>

            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="luminaUsageGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="label"
                    stroke={axisColor}
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={20}
                  />
                  <YAxis
                    stroke={axisColor}
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#131519' : '#FFFFFF',
                      borderColor: isDark ? '#262A33' : '#E5E7EB',
                      borderRadius: '0.5rem',
                      fontSize: '12px',
                      color: isDark ? '#F3F4F6' : '#111827',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey={metric}
                    stroke="#2563EB"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#luminaUsageGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#131519] p-5 flex flex-col justify-between space-y-5">
            <div>
              <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                Model Distribution
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Tokens and requests by reasoning tier
              </p>
            </div>

            <div className="space-y-4">
              {modelBreakdown.map((row) => (
                <div key={row.mode} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-neutral-900 dark:text-neutral-100">
                      {row.label}
                    </span>
                    <span className="font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                      {row.tokens.toLocaleString()} tok · {row.requests} req
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-neutral-100 dark:bg-[#1E2128] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-blue-600 dark:bg-blue-500 transition-all duration-200"
                      style={{ width: `${row.tokens > 0 ? Math.max(4, row.pct) : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-xs">
              <span className="text-neutral-500 dark:text-neutral-400">Estimated Year-End Cost</span>
              <span className="font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                $0.00
              </span>
            </div>
          </div>
        </div>

        {/* Activity Log Table */}
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#131519] overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                Recent API Activity
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Inspect prompt previews, model routing, token usage, and status
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:flex-initial">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter prompts…"
                  className="h-9 w-full sm:w-48 pl-8 pr-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#0E1013] text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-600/35"
                />
              </div>
              <div className="inline-flex items-center p-0.5 rounded-lg bg-neutral-100 dark:bg-[#1B1E24]">
                {(['all', 'fast', 'balanced', 'ultra'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setModelFilter(tab)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      modelFilter === tab
                        ? 'bg-white dark:bg-[#131519] text-neutral-900 dark:text-neutral-100 shadow-xs'
                        : 'text-neutral-500 dark:text-neutral-400'
                    }`}
                  >
                    {tab === 'all' ? 'All' : MODEL_CATALOG[tab].shortLabel}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {loadingData ? (
            <div className="p-5 space-y-3">
              {[1, 2, 3, 4].map((row) => (
                <div
                  key={row}
                  className="h-10 rounded-lg bg-neutral-100 dark:bg-[#1B1E24] animate-pulse"
                />
              ))}
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="py-12 px-6 text-center space-y-3">
              <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                {usageLogs.length === 0 ? 'No API requests recorded yet' : 'No matching log entries'}
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-md mx-auto">
                {usageLogs.length === 0
                  ? 'Send your first message in the AI Workspace to see live streaming latency and token metrics appear here automatically.'
                  : 'Try clearing your search query or selecting All models.'}
              </p>
              {usageLogs.length === 0 && (
                <button
                  type="button"
                  onClick={() => {
                    startNewChat();
                    onNavigate('chat');
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  <span>Start First Conversation</span>
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 dark:border-neutral-800 text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                    <th className="py-3 px-4 sm:px-5">Time</th>
                    <th className="py-3 px-3">Model</th>
                    <th className="py-3 px-3">Prompt</th>
                    <th className="py-3 px-3 text-right">Tokens</th>
                    <th className="py-3 px-3 text-right">Latency</th>
                    <th className="py-3 px-4 sm:px-5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200/80 dark:divide-neutral-800/80 text-xs">
                  {filteredLogs.map((log) => (
                    <tr
                      key={log.id}
                      className="hover:bg-neutral-50 dark:hover:bg-[#191C22] transition-colors"
                    >
                      <td className="py-3 px-4 sm:px-5 font-mono tabular-nums text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                        {new Date(log.createdAtMs).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {' · '}
                        {log.dateKey.slice(5)}
                      </td>
                      <td className="py-3 px-3 text-neutral-900 dark:text-neutral-100 whitespace-nowrap font-medium">
                        {MODEL_CATALOG[log.modelMode]?.label || log.model}
                      </td>
                      <td className="py-3 px-3 text-neutral-600 dark:text-neutral-300 max-w-xs truncate">
                        {log.promptPreview}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-neutral-900 dark:text-neutral-100 whitespace-nowrap">
                        {log.totalTokens.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                        {(log.latencyMs / 1000).toFixed(2)}s
                      </td>
                      <td className="py-3 px-4 sm:px-5 text-right whitespace-nowrap">
                        {log.status === 'success' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Success</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400">
                            <AlertCircle className="w-3.5 h-3.5" />
                            <span>Error</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
