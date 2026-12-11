import type { Metadata, Viewport } from "next";
import { PwaRegistrar } from "@/components/PwaRegistrar";
import "./globals.css";

export const metadata: Metadata = {
  title: "Peykrun — Koşu & Ultra Maraton Antrenman Motoru | peykrun.com",
  description:
    "Sıfır sohbet, anında kişiselleştirilmiş koşu ve ultra maraton antrenman planı. Dinamik 10K tempo bölgeleri, 2.000m+ irtifa uyarlaması, 5 haftalık yokuş bloğu, GPX profili, yarış beslenme ve Strava yüklenme uyarlaması.",
  manifest: "/manifest.json",
  icons: {
    icon: "/logo.png",
    apple: "/logo.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Peykrun",
  },
};

export const viewport: Viewport = {
  themeColor: "#0A2463",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <body className="min-h-screen bg-[#F8FAFC] text-slate-900 antialiased font-sans transition-colors duration-200 selection:bg-[#FF6B00] selection:text-white dark:bg-slate-950 dark:text-slate-100">
        <PwaRegistrar />
        {children}
      </body>
    </html>
  );
}
