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
      tier: MODEL_CATALOG[mode].shortLabel,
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
      MODEL_CATALOG[l.modelMode]?.label || l.model,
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
  const gridColor = isDark ? '#2D2C28' : '#E6E3DA';
  const axisColor = isDark ? '#9A9890' : '#737168';

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-editorial text-2xl sm:text-3xl font-normal tracking-tight text-[#1D1C19] dark:text-[#F0EFEA]">
              Usage Dashboard
            </h1>
            <p className="text-sm text-[#737168] dark:text-[#9A9890]">
              Track throughput, tokens, and latency across A I R 4 Argon, A I R 5 Horizon, and A I R 5 Helium.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredLogs.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-full border border-[#DDDAD0] dark:border-[#34332F] bg-white dark:bg-[#232320] text-[#2B2A27] dark:text-[#E8E7E1] hover:bg-[#F3F2EC] dark:hover:bg-[#2C2C28] disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>

        {/* 4-column KPI strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-[#E2DFD5] dark:border-[#2C2B28] bg-white dark:bg-[#22221F] p-5 space-y-1.5">
            <p className="text-xs text-[#737168] dark:text-[#9A9890]">Total Requests</p>
            <p className="text-2xl font-semibold font-mono tabular-nums text-[#1D1C19] dark:text-[#F0EFEA]">
              {totalRequests.toLocaleString()}
            </p>
            <p className="text-xs text-[#85837A]">All logged workspace turns</p>
          </div>

          <div className="rounded-2xl border border-[#E2DFD5] dark:border-[#2C2B28] bg-white dark:bg-[#22221F] p-5 space-y-1.5">
            <p className="text-xs text-[#737168] dark:text-[#9A9890]">Tokens Consumed</p>
            <p className="text-2xl font-semibold font-mono tabular-nums text-[#1D1C19] dark:text-[#F0EFEA]">
              {totalTokens.toLocaleString()}
            </p>
            <p className="text-xs text-[#85837A] font-mono tabular-nums">
              {(profile?.totalPromptTokens ?? 0).toLocaleString()} in ·{' '}
              {(profile?.totalOutputTokens ?? 0).toLocaleString()} out
            </p>
          </div>

          <div className="rounded-2xl border border-[#E2DFD5] dark:border-[#2C2B28] bg-white dark:bg-[#22221F] p-5 space-y-1.5">
            <p className="text-xs text-[#737168] dark:text-[#9A9890]">Average Latency</p>
            <p className="text-2xl font-semibold font-mono tabular-nums text-[#1D1C19] dark:text-[#F0EFEA]">
              {avgLatencyMs > 0 ? `${(avgLatencyMs / 1000).toFixed(2)}s` : '—'}
            </p>
            <p className="text-xs text-[#85837A]">Streaming end-to-end</p>
          </div>

          <div className="rounded-2xl border border-[#E2DFD5] dark:border-[#2C2B28] bg-white dark:bg-[#22221F] p-5 space-y-1.5">
            <p className="text-xs text-[#737168] dark:text-[#9A9890]">Active Plan</p>
            <p className="text-2xl font-semibold text-[#1D1C19] dark:text-[#F0EFEA]">
              {isUltraClaimed ? 'AI Ultra' : 'Year-End Free'}
            </p>
            <p className="text-xs text-[#D97757]">
              {isUltraClaimed ? '15-day pass active · $0.00' : 'All 3 models free · $0.00'}
            </p>
          </div>
        </div>

        {/* Chart + Model distribution */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
          <div className="lg:col-span-2 rounded-2xl border border-[#E2DFD5] dark:border-[#2C2B28] bg-white dark:bg-[#22221F] p-5 flex flex-col justify-between space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-medium text-[#1D1C19] dark:text-[#F0EFEA]">
                  Daily Consumption
                </h2>
                <p className="text-xs text-[#737168] dark:text-[#9A9890]">
                  {metric === 'tokens' ? 'Total tokens processed per day' : 'API requests per day'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex items-center p-0.5 rounded-full bg-[#F0EFE9] dark:bg-[#191917]">
                  <button
                    type="button"
                    onClick={() => setMetric('tokens')}
                    className={`px-3 py-1 text-xs font-medium rounded-full transition-colors whitespace-nowrap ${
                      metric === 'tokens'
                        ? 'bg-white dark:bg-[#2C2C28] text-[#1D1C19] dark:text-[#F0EFEA] shadow-xs'
                        : 'text-[#737168] dark:text-[#9A9890]'
                    }`}
                  >
                    Tokens
                  </button>
                  <button
                    type="button"
                    onClick={() => setMetric('requests')}
                    className={`px-3 py-1 text-xs font-medium rounded-full transition-colors whitespace-nowrap ${
                      metric === 'requests'
                        ? 'bg-white dark:bg-[#2C2C28] text-[#1D1C19] dark:text-[#F0EFEA] shadow-xs'
                        : 'text-[#737168] dark:text-[#9A9890]'
                    }`}
                  >
                    Requests
                  </button>
                </div>

                <div className="inline-flex items-center p-0.5 rounded-full bg-[#F0EFE9] dark:bg-[#191917]">
                  <button
                    type="button"
                    onClick={() => setRangeDays(7)}
                    className={`px-3 py-1 text-xs font-medium rounded-full transition-colors font-mono ${
                      rangeDays === 7
                        ? 'bg-white dark:bg-[#2C2C28] text-[#1D1C19] dark:text-[#F0EFEA] shadow-xs'
                        : 'text-[#737168] dark:text-[#9A9890]'
                    }`}
                  >
                    7D
                  </button>
                  <button
                    type="button"
                    onClick={() => setRangeDays(30)}
                    className={`px-3 py-1 text-xs font-medium rounded-full transition-colors font-mono ${
                      rangeDays === 30
                        ? 'bg-white dark:bg-[#2C2C28] text-[#1D1C19] dark:text-[#F0EFEA] shadow-xs'
                        : 'text-[#737168] dark:text-[#9A9890]'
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
                    <linearGradient id="airUsageGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#D97757" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#D97757" stopOpacity={0} />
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
                      backgroundColor: isDark ? '#22221F' : '#FFFFFF',
                      borderColor: isDark ? '#34332F' : '#E2DFD5',
                      borderRadius: '0.75rem',
                      fontSize: '12px',
                      color: isDark ? '#F0EFEA' : '#1D1C19',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey={metric}
                    stroke="#D97757"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#airUsageGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E2DFD5] dark:border-[#2C2B28] bg-white dark:bg-[#22221F] p-5 flex flex-col justify-between space-y-5">
            <div>
              <h2 className="text-base font-medium text-[#1D1C19] dark:text-[#F0EFEA]">
                Model Breakdown
              </h2>
              <p className="text-xs text-[#737168] dark:text-[#9A9890]">
                Tokens and requests by A I R tier
              </p>
            </div>

            <div className="space-y-4">
              {modelBreakdown.map((row) => (
                <div key={row.mode} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-medium text-[#1D1C19] dark:text-[#F0EFEA] truncate">
                      {row.label}
                    </span>
                    <span className="font-mono tabular-nums text-[#737168] dark:text-[#9A9890] whitespace-nowrap">
                      {row.tokens.toLocaleString()} · {row.requests} req
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#EFECE5] dark:bg-[#2E2D29] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#D97757] transition-all duration-200"
                      style={{ width: `${row.tokens > 0 ? Math.max(4, row.pct) : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[#E2DFD5] dark:border-[#2C2B28] flex items-center justify-between text-xs">
              <span className="text-[#737168] dark:text-[#9A9890]">Estimated Year-End Cost</span>
              <span className="font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                $0.00
              </span>
            </div>
          </div>
        </div>

        {/* Activity Log Table */}
        <div className="rounded-2xl border border-[#E2DFD5] dark:border-[#2C2B28] bg-white dark:bg-[#22221F] overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[#E2DFD5] dark:border-[#2C2B28] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-medium text-[#1D1C19] dark:text-[#F0EFEA]">
                Recent API Activity
              </h2>
              <p className="text-xs text-[#737168] dark:text-[#9A9890]">
                Inspect prompt previews, model routing, token usage, and status
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:flex-initial">
                <Search className="w-3.5 h-3.5 text-[#8E8C84] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter prompts…"
                  className="h-9 w-full sm:w-48 pl-8 pr-3 text-xs rounded-full border border-[#DDDAD0] dark:border-[#34332F] bg-[#FAF9F5] dark:bg-[#191917] text-[#1D1C19] dark:text-[#F0EFEA] placeholder:text-[#8E8C84] focus:outline-none focus:ring-2 focus:ring-[#D97757]/35"
                />
              </div>
              <div className="inline-flex items-center p-0.5 rounded-full bg-[#F0EFE9] dark:bg-[#191917]">
                {(['all', 'fast', 'balanced', 'ultra'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setModelFilter(tab)}
                    className={`px-3 py-1 text-xs font-medium rounded-full transition-colors whitespace-nowrap ${
                      modelFilter === tab
                        ? 'bg-white dark:bg-[#2C2C28] text-[#1D1C19] dark:text-[#F0EFEA] shadow-xs'
                        : 'text-[#737168] dark:text-[#9A9890]'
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
                  className="h-10 rounded-xl bg-[#F0EFE9] dark:bg-[#2B2B28] animate-pulse"
                />
              ))}
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="py-12 px-6 text-center space-y-3">
              <p className="text-sm font-medium text-[#1D1C19] dark:text-[#F0EFEA]">
                {usageLogs.length === 0 ? 'No API requests recorded yet' : 'No matching log entries'}
              </p>
              <p className="text-xs text-[#737168] dark:text-[#9A9890] max-w-md mx-auto">
                {usageLogs.length === 0
                  ? 'Send your first message in AIR to see live streaming latency and token metrics appear here automatically.'
                  : 'Try clearing your search query or selecting All models.'}
              </p>
              {usageLogs.length === 0 && (
                <button
                  type="button"
                  onClick={() => {
                    startNewChat();
                    onNavigate('chat');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium rounded-full bg-[#1D1C19] dark:bg-[#F5F4EF] text-[#FAF9F5] dark:text-[#141413] hover:opacity-90 transition-opacity"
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
                  <tr className="border-b border-[#E2DFD5] dark:border-[#2C2B28] text-[11px] font-medium text-[#78766E] dark:text-[#9A9890]">
                    <th className="py-3 px-4 sm:px-5">Time</th>
                    <th className="py-3 px-3">Model</th>
                    <th className="py-3 px-3">Prompt</th>
                    <th className="py-3 px-3 text-right">Tokens</th>
                    <th className="py-3 px-3 text-right">Latency</th>
                    <th className="py-3 px-4 sm:px-5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE7DE] dark:divide-[#2A2926] text-xs">
                  {filteredLogs.map((log) => (
                    <tr
                      key={log.id}
                      className="hover:bg-[#FAF9F5] dark:hover:bg-[#282824] transition-colors"
                    >
                      <td className="py-3 px-4 sm:px-5 font-mono tabular-nums text-[#78766E] dark:text-[#9A9890] whitespace-nowrap">
                        {new Date(log.createdAtMs).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {' · '}
                        {log.dateKey.slice(5)}
                      </td>
                      <td className="py-3 px-3 text-[#1D1C19] dark:text-[#F0EFEA] whitespace-nowrap font-medium">
                        {MODEL_CATALOG[log.modelMode]?.label || log.model}
                      </td>
                      <td className="py-3 px-3 text-[#57554E] dark:text-[#C5C3BA] max-w-xs truncate">
                        {log.promptPreview}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#1D1C19] dark:text-[#F0EFEA] whitespace-nowrap">
                        {log.totalTokens.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#78766E] dark:text-[#9A9890] whitespace-nowrap">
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
