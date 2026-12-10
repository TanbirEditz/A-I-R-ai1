'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  MessageSquare,
  BarChart3,
  CreditCard,
  Settings,
  Plus,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Trash2,
  Sun,
  Moon,
  Monitor,
  LogIn,
  Sparkles,
} from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { ChatWorkspace } from '@/components/ChatWorkspace';
import { UsageDashboard } from '@/components/UsageDashboard';
import { BillingView } from '@/components/BillingView';
import { SettingsView } from '@/components/SettingsView';
import { AuthModal } from '@/components/AuthModal';
import type { ActiveSection, ThemePreference } from '@/lib/types';

const NAV_ITEMS: Array<{ id: ActiveSection; label: string; icon: typeof MessageSquare }> = [
  { id: 'chat', label: 'Workspace', icon: MessageSquare },
  { id: 'dashboard', label: 'Usage Dashboard', icon: BarChart3 },
  { id: 'billing', label: 'Billing & Plans', icon: CreditCard },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const SECTION_BREADCRUMBS: Record<ActiveSection, string> = {
  chat: 'Workspace / Chat',
  dashboard: 'Console / Usage Dashboard',
  billing: 'Account / Billing & Plans',
  settings: 'Preferences / Settings',
};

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

  // Global keyboard shortcut: Cmd/Ctrl + K starts a new chat
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        startNewChat();
        setActiveSection('chat');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [startNewChat]);

  const handleNavigate = (section: ActiveSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
  };

  const handleSelectThread = async (id: string) => {
    await selectConversation(id);
    setActiveSection('chat');
    setMobileMenuOpen(false);
  };

  const handleNewChat = () => {
    startNewChat();
    setActiveSection('chat');
    setMobileMenuOpen(false);
  };

  const cycleTheme = () => {
    const order: ThemePreference[] = ['system', 'dark', 'light'];
    const idx = order.indexOf(themePreference);
    setThemePreference(order[(idx + 1) % order.length]);
  };

  const ThemeIcon =
    themePreference === 'light' ? Sun : themePreference === 'dark' ? Moon : Monitor;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#F3F3F1] dark:bg-[#101216] border-r border-neutral-200 dark:border-neutral-800/90 select-none">
      {/* Brand + Collapse */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-neutral-200/80 dark:border-neutral-800/80 shrink-0">
        <button
          type="button"
          onClick={handleNewChat}
          className="flex items-center gap-2 text-base font-semibold tracking-tight text-neutral-900 dark:text-neutral-100 whitespace-nowrap"
        >
          <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
          <span>AIR</span>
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
          className="p-2 rounded-lg text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 hover:bg-neutral-200/60 dark:hover:bg-neutral-800/60 transition-colors"
        >
          {mobileMenuOpen ? (
            <X className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Primary New Chat CTA */}
      <div className="p-3 shrink-0">
        <button
          type="button"
          onClick={handleNewChat}
          className="w-full h-10 px-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171A20] hover:bg-neutral-50 dark:hover:bg-[#1E222A] text-neutral-900 dark:text-neutral-100 text-xs font-medium flex items-center justify-between transition-colors"
        >
          <span className="inline-flex items-center gap-2">
            <Plus className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>New conversation</span>
          </span>
          <span className="font-mono text-[10px] text-neutral-400 dark:text-neutral-500">
            ⌘K
          </span>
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
              className={`w-full h-10 px-3 rounded-lg text-xs font-medium flex items-center gap-2.5 transition-colors whitespace-nowrap ${
                active
                  ? 'bg-neutral-200/80 dark:bg-[#1E222A] text-neutral-950 dark:text-white'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-200/40 dark:hover:bg-[#181B22]'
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
        <p className="px-3 pb-2 text-[11px] font-medium text-neutral-400 dark:text-neutral-500">
          Recent threads
        </p>
        <div className="flex-1 overflow-y-auto space-y-0.5 pr-0.5">
          {conversations.length === 0 ? (
            <p className="px-3 py-2 text-xs text-neutral-400 dark:text-neutral-500">
              Conversations appear here once you send a prompt.
            </p>
          ) : (
            conversations.map((conv) => {
              const isCurrent = activeSection === 'chat' && activeConversationId === conv.id;
              return (
                <div
                  key={conv.id}
                  className={`group flex items-center justify-between gap-1 rounded-lg px-3 py-2 text-xs transition-colors ${
                    isCurrent
                      ? 'bg-neutral-200/80 dark:bg-[#1E222A] text-neutral-950 dark:text-white font-medium'
                      : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/45 dark:hover:bg-[#181B22] hover:text-neutral-900 dark:hover:text-neutral-100'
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
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded text-neutral-400 hover:text-red-600 dark:hover:text-red-400 transition-opacity"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Bottom Footer: Theme quick cycle + Account */}
      <div className="p-3 border-t border-neutral-200/80 dark:border-neutral-800/80 space-y-2 shrink-0">
        {!isUltraClaimed && (
          <button
            type="button"
            onClick={() => handleNavigate('settings')}
            className="w-full text-left px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181E] hover:border-blue-500/60 transition-colors"
          >
            <p className="text-xs font-medium text-neutral-900 dark:text-neutral-100">
              15-Day Free AI Ultra
            </p>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
              Claim in Settings · 2 days left
            </p>
          </button>
        )}

        <div className="flex items-center justify-between gap-2">
          {user ? (
            <button
              type="button"
              onClick={() => handleNavigate('settings')}
              className="flex-1 min-w-0 flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-neutral-200/60 dark:hover:bg-[#1A1D24] transition-colors text-left"
            >
              <div className="w-7 h-7 rounded-full bg-blue-600/15 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 text-xs font-semibold flex items-center justify-center shrink-0">
                {(profile?.displayName || user.email || 'M').slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-neutral-900 dark:text-neutral-100 truncate">
                  {profile?.displayName || user.displayName || 'Account'}
                </p>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                  {isUltraClaimed ? 'AI Ultra Trial' : 'Year-End Free'}
                </p>
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="flex-1 h-9 px-3 rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 text-xs font-medium inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity whitespace-nowrap"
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
            className="h-9 w-9 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171A20] text-neutral-600 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white inline-flex items-center justify-center transition-colors shrink-0"
          >
            <ThemeIcon className="w-4 h-4" />
          </button>
        </div>

        <p className="px-1 text-[11px] text-neutral-400 dark:text-neutral-500">
          © {new Date().getFullYear()} A I R
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#F9F9F8] dark:bg-[#0B0C0E]">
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
              className="fixed inset-0 bg-black/50"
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

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col h-full">
        {/* Clean single-row top header (56px height — well within 15% mobile sticky cap) */}
        <header className="h-14 shrink-0 px-4 sm:px-6 border-b border-neutral-200/80 dark:border-neutral-800/80 bg-[#F9F9F8]/95 dark:bg-[#0B0C0E]/95 backdrop-blur-xs flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/60 dark:hover:bg-neutral-800/60"
            >
              <Menu className="w-5 h-5" />
            </button>

            {sidebarCollapsed && (
              <button
                type="button"
                onClick={() => setSidebarCollapsed(false)}
                aria-label="Expand sidebar"
                className="hidden lg:inline-flex p-2 -ml-2 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/60 dark:hover:bg-neutral-800/60"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}

            <span className="text-xs sm:text-sm font-medium text-neutral-700 dark:text-neutral-300 truncate">
              {SECTION_BREADCRUMBS[activeSection]}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => handleNavigate(activeSection === 'dashboard' ? 'chat' : 'dashboard')}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#131519] text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-[#1B1E24] transition-colors whitespace-nowrap shrink-0"
              >
                {activeSection === 'dashboard' ? 'Back to Chat' : 'View Usage'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            )}
          </div>
        </header>

        {/* Active Section Viewport */}
        <main className="flex-1 min-h-0 overflow-hidden">
          {activeSection === 'chat' && <ChatWorkspace onNavigate={handleNavigate} />}
          {activeSection === 'dashboard' && <UsageDashboard onNavigate={handleNavigate} />}
          {activeSection === 'billing' && <BillingView onNavigate={handleNavigate} />}
          {activeSection === 'settings' && (
            <SettingsView onOpenAuth={() => setAuthModalOpen(true)} />
          )}
        </main>
      </div>

      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  );
}
