import type { Metadata } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import { Navbar } from "@/components/Navbar";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["vietnamese", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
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
    <html lang="vi" className={beVietnamPro.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-[var(--bg-page)] text-[var(--ink-primary)]">
        <Navbar />
        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
      </body>
    </html>
  );
}
