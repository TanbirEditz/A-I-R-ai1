'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  MessageSquare,
  BarChart3,
  CreditCard,
  Settings,
  Plus,
  PanelLeftClose,
  AlignLeft,
  X,
  Trash2,
  Sun,
  Moon,
  Monitor,
  LogIn,
  Search,
  Ghost,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { useApp } from '@/components/providers/AppProvider';
import { ChatWorkspace } from '@/components/ChatWorkspace';
import type { ActiveSection, ThemePreference } from '@/lib/types';

const UsageDashboard = dynamic(
  () => import('@/components/UsageDashboard').then((m) => m.UsageDashboard),
  {
    ssr: false,
    loading: () => (
      <div className="h-full flex items-center justify-center text-xs text-[#8E8C84]">
        Loading usage dashboard…
      </div>
    ),
  },
);

const BillingView = dynamic(
  () => import('@/components/BillingView').then((m) => m.BillingView),
  {
    ssr: false,
    loading: () => (
      <div className="h-full flex items-center justify-center text-xs text-[#8E8C84]">
        Loading plans…
      </div>
    ),
  },
);

const SettingsView = dynamic(
  () => import('@/components/SettingsView').then((m) => m.SettingsView),
  {
    ssr: false,
    loading: () => (
      <div className="h-full flex items-center justify-center text-xs text-[#8E8C84]">
        Loading settings…
      </div>
    ),
  },
);

const AuthModal = dynamic(
  () => import('@/components/AuthModal').then((m) => m.AuthModal),
  { ssr: false },
);

const NAV_ITEMS: Array<{ id: ActiveSection; label: string; icon: typeof MessageSquare }> = [
  { id: 'chat', label: 'Workspace', icon: MessageSquare },
  { id: 'dashboard', label: 'Usage Dashboard', icon: BarChart3 },
  { id: 'billing', label: 'Billing & Plans', icon: CreditCard },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function WorkspaceShell() {
  const {
    user,
    profile,
    conversations,
    activeConversationId,
    selectConversation,
    startNewChat,
    deleteConversationById,
    themePreference,
    setThemePreference,
    isUltraClaimed,
  } = useApp();

  const [activeSection, setActiveSection] = useState<ActiveSection>('chat');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [temporaryMode, setTemporaryMode] = useState(false);

  // Global keyboard shortcuts: Cmd/Ctrl + K opens search / new chat
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchModalOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setSearchModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const filteredConversations = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) || c.lastPreview.toLowerCase().includes(q),
    );
  }, [conversations, searchText]);

  const handleNavigate = (section: ActiveSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
    setSearchModalOpen(false);
  };

  const handleSelectThread = async (id: string) => {
    setTemporaryMode(false);
    await selectConversation(id);
    setActiveSection('chat');
    setMobileMenuOpen(false);
    setSearchModalOpen(false);
  };

  const handleNewChat = () => {
    startNewChat();
    setActiveSection('chat');
    setMobileMenuOpen(false);
    setSearchModalOpen(false);
  };

  const handleToggleTemporary = () => {
    setTemporaryMode((prev) => !prev);
    startNewChat();
    setActiveSection('chat');
  };

  const cycleTheme = () => {
    const order: ThemePreference[] = ['system', 'dark', 'light'];
    const idx = order.indexOf(themePreference);
    setThemePreference(order[(idx + 1) % order.length]);
  };

  const ThemeIcon =
    themePreference === 'light' ? Sun : themePreference === 'dark' ? Moon : Monitor;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#EFECE5] dark:bg-[#141413] border-r border-[#E2DFD5] dark:border-[#262522] select-none">
      {/* Brand + Collapse */}
      <div className="h-14 px-4 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={handleNewChat}
          className="flex items-center gap-2 text-base font-semibold tracking-tight text-[#1D1C19] dark:text-[#F0EFEA] whitespace-nowrap"
        >
          <Sun className="w-4 h-4 text-[#D97757] shrink-0" strokeWidth={1.9} />
          <span className="font-editorial text-lg tracking-wide">AIR</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (mobileMenuOpen) {
              setMobileMenuOpen(false);
            } else {
              setSidebarCollapsed(true);
            }
          }}
          aria-label="Collapse sidebar"
          className="p-2 rounded-full text-[#737168] hover:text-[#1D1C19] dark:text-[#9A9890] dark:hover:text-[#F0EFEA] hover:bg-[#E4E1D7] dark:hover:bg-[#242421] transition-colors"
        >
          {mobileMenuOpen ? (
            <X className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* New Chat Button */}
      <div className="px-3 pb-3 shrink-0">
        <button
          type="button"
          onClick={handleNewChat}
          className="w-full h-10 px-3.5 rounded-full border border-[#DDDAD0] dark:border-[#2E2D29] bg-[#FAF9F5] dark:bg-[#1F1F1D] hover:bg-white dark:hover:bg-[#272724] text-[#1D1C19] dark:text-[#F0EFEA] text-xs font-medium flex items-center justify-between transition-colors"
        >
          <span className="inline-flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#D97757]" />
            <span>New chat</span>
          </span>
          <span className="font-mono text-[10px] text-[#8E8C84]">⌘K</span>
        </button>
      </div>

      {/* Workspace Navigation */}
      <nav aria-label="Primary workspace navigation" className="px-3 space-y-0.5 shrink-0">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={`w-full h-10 px-3 rounded-xl text-xs font-medium flex items-center gap-2.5 transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#E4E1D7] dark:bg-[#252522] text-[#1D1C19] dark:text-[#F4F3EE]'
                  : 'text-[#66645C] dark:text-[#9E9C94] hover:text-[#1D1C19] dark:hover:text-[#F0EFEA] hover:bg-[#E7E4DC]/70 dark:hover:bg-[#1F1F1C]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Recent Threads */}
      <div className="mt-5 px-3 flex-1 min-h-0 flex flex-col">
        <p className="px-3 pb-2 text-[11px] font-medium text-[#8C8A82]">
          Recent chats
        </p>
        <div className="flex-1 overflow-y-auto space-y-0.5 pr-0.5">
          {conversations.length === 0 ? (
            <p className="px-3 py-2 text-xs text-[#8C8A82]">
              Your conversations appear here.
            </p>
          ) : (
            conversations.map((conv) => {
              const isCurrent = activeSection === 'chat' && activeConversationId === conv.id;
              return (
                <div
                  key={conv.id}
                  className={`group flex items-center justify-between gap-1 rounded-xl px-3 py-2 text-xs transition-colors ${
                    isCurrent
                      ? 'bg-[#E4E1D7] dark:bg-[#252522] text-[#1D1C19] dark:text-[#F4F3EE] font-medium'
                      : 'text-[#66645C] dark:text-[#9E9C94] hover:bg-[#E7E4DC]/70 dark:hover:bg-[#1F1F1C] hover:text-[#1D1C19] dark:hover:text-[#F0EFEA]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectThread(conv.id)}
                    className="flex-1 text-left truncate"
                  >
                    {conv.title}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteConversationById(conv.id);
                    }}
                    aria-label={`Delete ${conv.title}`}
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded text-[#8C8A82] hover:text-red-500 transition-opacity"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Bottom Footer: Ultra Offer + Account + Theme + Company */}
      <div className="p-3 border-t border-[#E2DFD5] dark:border-[#262522] space-y-2.5 shrink-0">
        {!isUltraClaimed && (
          <button
            type="button"
            onClick={() => handleNavigate('settings')}
            className="w-full text-left px-3.5 py-2.5 rounded-2xl border border-[#DDDAD0] dark:border-[#2F2E2A] bg-[#FAF9F5] dark:bg-[#1D1D1B] hover:border-[#D97757]/60 transition-colors"
          >
            <p className="text-xs font-medium text-[#1D1C19] dark:text-[#F0EFEA]">
              15-Day Free AI Ultra
            </p>
            <p className="text-[11px] text-[#78766E] dark:text-[#9A9890]">
              Claim in Settings · 2 days only
            </p>
          </button>
        )}

        <div className="flex items-center justify-between gap-2">
          {user ? (
            <button
              type="button"
              onClick={() => handleNavigate('settings')}
              className="flex-1 min-w-0 flex items-center gap-2.5 px-2 py-1.5 rounded-xl hover:bg-[#E4E1D7] dark:hover:bg-[#22221F] transition-colors text-left"
            >
              <div className="w-8 h-8 rounded-full bg-[#D97757]/18 text-[#C86443] dark:text-[#E58A6C] text-xs font-semibold flex items-center justify-center shrink-0">
                {(profile?.displayName || user.email || 'A').slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#1D1C19] dark:text-[#F0EFEA] truncate">
                  {profile?.displayName || user.displayName || 'Account'}
                </p>
                <p className="text-[11px] text-[#78766E] dark:text-[#9A9890] truncate">
                  {isUltraClaimed ? 'AI Ultra Pass' : 'Free Year-End'}
                </p>
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="flex-1 h-9 px-3 rounded-full bg-[#1D1C19] dark:bg-[#F2F1EC] text-[#FAF9F5] dark:text-[#141413] text-xs font-medium inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Email Sign In</span>
            </button>
          )}

          <button
            type="button"
            onClick={cycleTheme}
            title={`Theme: ${themePreference} (click to switch)`}
            aria-label={`Switch theme, current is ${themePreference}`}
            className="h-9 w-9 rounded-full border border-[#DDDAD0] dark:border-[#2E2D29] bg-[#FAF9F5] dark:bg-[#1F1F1D] text-[#66645C] dark:text-[#B5B3AB] hover:text-[#1D1C19] dark:hover:text-white inline-flex items-center justify-center transition-colors shrink-0"
          >
            <ThemeIcon className="w-4 h-4" />
          </button>
        </div>

        <p className="px-1 text-[11px] text-[#8E8C84]">
          © 2026 A I R
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#F5F4EF] dark:bg-[#141413]">
      {/* Desktop sidebar */}
      {!sidebarCollapsed && (
        <aside className="hidden lg:block w-[264px] shrink-0 h-full">
          {sidebarContent}
        </aside>
      )}

      {/* Mobile & Tablet drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/55"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-[280px] max-w-[85vw] h-full"
            >
              {sidebarContent}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Column: Screenshot-style minimalist top bar + curved elevated canvas */}
      <div className="flex-1 min-w-0 flex flex-col h-full bg-[#F5F4EF] dark:bg-[#141413]">
        <header className="h-14 shrink-0 px-3.5 sm:px-5 flex items-center justify-between gap-4">
          {/* Left circular menu/sidebar button (exact screenshot style) */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden w-10 h-10 rounded-full bg-[#EAE8E1] hover:bg-[#E1DED5] dark:bg-[#242421] dark:hover:bg-[#2E2E2A] text-[#1D1C19] dark:text-[#ECEBE6] inline-flex items-center justify-center transition-colors"
            >
              <AlignLeft className="w-[18px] h-[18px]" strokeWidth={1.85} />
            </button>

            {sidebarCollapsed && (
              <button
                type="button"
                onClick={() => setSidebarCollapsed(false)}
                aria-label="Expand sidebar"
                className="hidden lg:inline-flex w-10 h-10 rounded-full bg-[#EAE8E1] hover:bg-[#E1DED5] dark:bg-[#242421] dark:hover:bg-[#2E2E2A] text-[#1D1C19] dark:text-[#ECEBE6] items-center justify-center transition-colors"
              >
                <AlignLeft className="w-[18px] h-[18px]" strokeWidth={1.85} />
              </button>
            )}
          </div>

          {/* Right grouped Search + Temporary Ghost buttons (exact screenshot style) */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setSearchModalOpen(true)}
              aria-label="Search conversations"
              title="Search conversations (⌘K)"
              className="h-10 w-10 rounded-l-full rounded-r-xl bg-[#EAE8E1] hover:bg-[#E1DED5] dark:bg-[#242421] dark:hover:bg-[#2E2E2A] text-[#1D1C19] dark:text-[#ECEBE6] inline-flex items-center justify-center transition-colors"
            >
              <Search className="w-[18px] h-[18px]" strokeWidth={1.8} />
            </button>
            <button
              type="button"
              onClick={handleToggleTemporary}
              aria-label="Toggle temporary private chat"
              aria-pressed={temporaryMode}
              title={temporaryMode ? 'Temporary chat active' : 'Start temporary private chat'}
              className={`h-10 w-10 rounded-r-full rounded-l-xl inline-flex items-center justify-center transition-colors ${
                temporaryMode
                  ? 'bg-[#D97757] text-white'
                  : 'bg-[#EAE8E1] hover:bg-[#E1DED5] dark:bg-[#242421] dark:hover:bg-[#2E2E2A] text-[#1D1C19] dark:text-[#ECEBE6]'
              }`}
            >
              <Ghost className="w-[18px] h-[18px]" strokeWidth={1.8} />
            </button>
          </div>
        </header>

        {/* Curved Elevated Workspace Sheet (matches screenshot top rounded border) */}
        <main className="flex-1 min-h-0 overflow-hidden rounded-t-[26px] lg:rounded-tr-none border-t border-x lg:border-r-0 border-[#E2DFD5] dark:border-[#292825] bg-[#FAF9F5] dark:bg-[#1B1B19]">
          {activeSection === 'chat' && (
            <ChatWorkspace onNavigate={handleNavigate} temporaryMode={temporaryMode} />
          )}
          {activeSection === 'dashboard' && <UsageDashboard onNavigate={handleNavigate} />}
          {activeSection === 'billing' && <BillingView onNavigate={handleNavigate} />}
          {activeSection === 'settings' && (
            <SettingsView onOpenAuth={() => setAuthModalOpen(true)} />
          )}
        </main>
      </div>

      {/* Quick Search & Navigation Command Modal */}
      <AnimatePresence>
        {searchModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Search chats and workspace"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
              onClick={() => setSearchModalOpen(false)}
              className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.98, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: -6 }}
              transition={{ duration: 0.16 }}
              className="relative z-10 w-full max-w-lg rounded-2xl border border-[#DDDAD0] dark:border-[#34332F] bg-[#FAF9F5] dark:bg-[#1E1E1C] shadow-2xl overflow-hidden"
            >
              <div className="flex items-center gap-2.5 px-4 h-12 border-b border-[#E5E2D9] dark:border-[#2C2B28]">
                <Search className="w-4 h-4 text-[#85837A]" />
                <input
                  type="text"
                  autoFocus
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Search chats or jump to Usage, Settings…"
                  className="flex-1 bg-transparent text-sm text-[#1D1C19] dark:text-[#F0EFEA] placeholder:text-[#8E8C84] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setSearchModalOpen(false)}
                  className="p-1 text-[#85837A] hover:text-[#1D1C19] dark:hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-2 max-h-80 overflow-y-auto space-y-1">
                <button
                  type="button"
                  onClick={handleNewChat}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-[#1D1C19] dark:text-[#F0EFEA] hover:bg-[#EFECE5] dark:hover:bg-[#292926] transition-colors"
                >
                  <Plus className="w-4 h-4 text-[#D97757]" />
                  <span>Start a new AIR conversation</span>
                </button>
                <div className="flex flex-wrap gap-1.5 px-2 py-1">
                  {NAV_ITEMS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      className="px-3 py-1.5 rounded-full text-xs bg-[#EFECE5] dark:bg-[#282825] text-[#4A4842] dark:text-[#D5D3CB] hover:text-[#1D1C19] dark:hover:text-white transition-colors"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                {filteredConversations.length > 0 && (
                  <div className="pt-2 border-t border-[#E5E2D9] dark:border-[#2C2B28] space-y-0.5">
                    <p className="px-3 py-1 text-[11px] text-[#8E8C84]">Conversations</p>
                    {filteredConversations.slice(0, 8).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleSelectThread(c.id)}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs text-[#2B2A27] dark:text-[#DFDDD6] hover:bg-[#EFECE5] dark:hover:bg-[#292926] truncate transition-colors"
                      >
                        {c.title}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {authModalOpen && (
        <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
      )}
    </div>
  );
}
