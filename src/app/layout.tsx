import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Providers } from "./providers";
import { MobileTabBar, SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";

const pretendard = localFont({
  src: "../fonts/PretendardVariable.woff2",
  variable: "--font-pretendard",
  weight: "45 920",
  display: "swap",
});

const plex = localFont({
  src: [
    { path: "../fonts/ibm-plex-sans-latin-400-normal.woff2", weight: "400" },
    { path: "../fonts/ibm-plex-sans-latin-500-normal.woff2", weight: "500" },
    { path: "../fonts/ibm-plex-sans-latin-600-normal.woff2", weight: "600" },
  ],
  variable: "--font-plex",
  display: "swap",
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL;
const DESCRIPTION = "매일 아침 5분, 간밤의 시장과 오늘의 주도 섹터를 PB의 생각으로 정리합니다. 종목별 매수·보유·매도 관점까지, 누구나 무료로.";

export const metadata: Metadata = {
  ...(SITE_URL ? { metadataBase: new URL(SITE_URL) } : {}),
  title: { default: "MY PB — 누구나 무료로 쓰는 나만의 PB", template: "%s · MY PB" },
  icons: { apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "MY PB", statusBarStyle: "default" },
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: "MY PB",
    title: "MY PB — 누구나 무료로 쓰는 나만의 PB",
    description: DESCRIPTION,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "MY PB 모닝 브리핑" }],
    locale: "ko_KR",
  },
  twitter: { card: "summary_large_image", title: "MY PB", description: DESCRIPTION, images: ["/og.png"] },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#08111f" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" suppressHydrationWarning className={`${pretendard.variable} ${plex.variable}`}>
      <body className="min-h-screen antialiased">
        <Providers>
          <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:text-sm">
            본문으로 바로가기
          </a>
          <SiteHeader />
          <main id="main" className="mx-auto max-w-[1440px] px-4 pt-6 lg:px-6">
            {children}
          </main>
          <SiteFooter />
          <MobileTabBar />
        </Providers>
      </body>
    </html>
  );
}
