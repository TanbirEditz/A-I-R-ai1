import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, DM_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { AppProvider } from '@/components/providers/AppProvider';
import { ErrorBoundary } from '@/components/ErrorBoundary';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-dm-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'AIR — Intelligent Workspace by A I R',
  description:
    'AIR by A I R — an Antigravity, Claude, and Gemini-inspired AI workspace with real-time streaming chat, usage analytics dashboard, email authentication, theme modes, and Year-End Ultra trial access.',
  openGraph: {
    title: 'AIR — Intelligent Workspace by A I R',
    description:
      'AIR by A I R — an Antigravity, Claude, and Gemini-inspired AI workspace with real-time streaming chat, usage analytics dashboard, email authentication, theme modes, and Year-End Ultra trial access.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AIR — Intelligent Workspace by A I R',
    description:
      'AIR by A I R — an Antigravity, Claude, and Gemini-inspired AI workspace with real-time streaming chat, usage analytics dashboard, email authentication, theme modes, and Year-End Ultra trial access.',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FAFAFA' },
    { media: '(prefers-color-scheme: dark)', color: '#0B0C0E' },
  ],
};

const themeInitScript = `
(function() {
  try {
    var pref = localStorage.getItem('lumina_theme_pref') || 'system';
    var isLight = false;
    if (pref === 'light') {
      isLight = true;
    } else if (pref === 'system') {
      var prefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
      var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      isLight = prefersLight && !prefersDark;
    }
    if (isLight) {
      document.documentElement.classList.remove('dark');
      document.documentElement.style.colorScheme = 'light';
    } else {
      document.documentElement.classList.add('dark');
      document.documentElement.style.colorScheme = 'dark';
    }
  } catch (e) {
    document.documentElement.classList.add('dark');
  }
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`dark ${plusJakarta.variable} ${dmSans.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body
        className="min-h-dvh bg-[#F9F9F8] text-neutral-900 dark:bg-[#0B0C0E] dark:text-neutral-100 antialiased selection:bg-blue-600/20 selection:text-blue-700 dark:selection:bg-blue-400/25 dark:selection:text-blue-200"
        suppressHydrationWarning
      >
        <ErrorBoundary>
          <AppProvider>{children}</AppProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
