import type { Metadata } from "next";
import { Barlow_Condensed, Be_Vietnam_Pro } from "next/font/google";
import { Navbar } from "@/components/Navbar";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["vietnamese", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const barlowCondensed = Barlow_Condensed({
  subsets: ["vietnamese", "latin"],
  weight: ["700"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Soi Kèo TX Uy Tín | Xác suất Bóng đá & NBA",
  description:
    "Bảng xác suất trước trận và Fair Odds cho Top 5 giải bóng đá châu Âu (1X2, Tài/Xỉu, BTTS, Top 6 tỉ số) và NBA (Đội thắng, Chấp điểm, Tổng điểm).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${beVietnamPro.variable} ${barlowCondensed.variable}`}
      suppressHydrationWarning
    >
      <head>
        <meta name="color-scheme" content="dark light" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-screen flex-col bg-[var(--bg-page)] text-[var(--ink-primary)]">
        <Navbar />
        <main className="flex-1">{children}</main>
        <footer className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-4 text-xs text-[var(--ink-secondary)] sm:px-6 md:px-10 md:py-5">
          <span>Dữ liệu xác suất trước trận · Mô hình thống kê</span>
          <span className="tabular-nums">Giờ Việt Nam · UTC+7</span>
        </footer>
      </body>
    </html>
  );
}
