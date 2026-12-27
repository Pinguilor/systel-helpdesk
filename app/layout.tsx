import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Caveat_Brush, Bricolage_Grotesque } from "next/font/google";
import "./globals.css";
import "./halloween.css";
import "./christmas.css";
import { ACTIVE_THEME } from "@/lib/theme";
import { HalloweenBackdrop } from "@/components/theme/HalloweenDecor";
import { ChristmasBackdrop } from "@/components/theme/ChristmasDecor";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const caveatBrush = Caveat_Brush({
  weight: "400",
  variable: "--font-marker",
  subsets: ["latin", "latin-ext"],
});

const bricolage = Bricolage_Grotesque({
  weight: ["600", "700", "800"],
  variable: "--font-display",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: "Systel Ltda",
  description: "Gestión para Empresas",
  icons: {
    icon: '/favicon.ico',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Systel App',
  },
};

export const viewport: Viewport = {
  themeColor: '#ffffff',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme={ACTIVE_THEME ?? undefined}>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${caveatBrush.variable} ${bricolage.variable} antialiased`}
        suppressHydrationWarning
      >
        <HalloweenBackdrop />
        <ChristmasBackdrop />
        {children}
      </body>
    </html>
  );
}
