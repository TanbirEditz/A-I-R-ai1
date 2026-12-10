import type { Metadata, Viewport } from 'next';
import { Fraunces, DM_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { AppProvider } from '@/components/providers/AppProvider';
import { ErrorBoundary } from '@/components/ErrorBoundary';

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-fraunces',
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
    'AIR by A I R — featuring A I R 4 Argon, A I R 5 Horizon, and A I R 5 Helium with real-time streaming chat, usage dashboard, email sign-in, and Year-End Ultra access.',
  openGraph: {
    title: 'AIR — Intelligent Workspace by A I R',
    description:
      'AIR by A I R — featuring A I R 4 Argon, A I R 5 Horizon, and A I R 5 Helium with real-time streaming chat, usage dashboard, email sign-in, and Year-End Ultra access.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AIR — Intelligent Workspace by A I R',
    description:
      'AIR by A I R — featuring A I R 4 Argon, A I R 5 Horizon, and A I R 5 Helium with real-time streaming chat, usage dashboard, email sign-in, and Year-End Ultra access.',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F5F4EF' },
    { media: '(prefers-color-scheme: dark)', color: '#141413' },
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
      className={`dark ${fraunces.variable} ${dmSans.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body
        className="min-h-dvh bg-[#F5F4EF] text-[#1D1C19] dark:bg-[#141413] dark:text-[#ECEBE6] antialiased selection:bg-[#D97757]/25 selection:text-[#A34B2D] dark:selection:bg-[#D97757]/30 dark:selection:text-[#F8D8CC]"
        suppressHydrationWarning
      >
        <ErrorBoundary>
          <AppProvider>{children}</AppProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
