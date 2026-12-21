import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Pixelify_Sans, Silkscreen } from "next/font/google";

import { ICON_MODE_BOOT_SCRIPT } from "@/lib/icons/mode";
import { UI_THEME_BOOT_SCRIPT } from "@/lib/theme/mode";

import "./globals.css";

const pixelify = Pixelify_Sans({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-pixelify",
});

const silkscreen = Silkscreen({
  subsets: ["latin"],
  weight: ["700"],
  variable: "--font-silkscreen",
});

export const viewport: Viewport = {
  themeColor: "#a7b39b",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://via-mx.vercel.app"),
  title: "Via-MX",
  description: "Via-MX — trip maps and hometown guides your own AI can keep, search, and share.",
  applicationName: "Via-MX",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  appleWebApp: {
    capable: true,
    title: "Via-MX",
    statusBarStyle: "default",
    startupImage: [
      {
        url: "/apple-touch-startup.png",
        media: "(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3)",
      },
    ],
  },
  openGraph: {
    title: "Via-MX",
    description: "Trip maps and hometown guides your own AI can keep, search, and share.",
    images: [{ url: "/og.png", width: 1200, height: 630 }],
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-icon-mode="coloured" suppressHydrationWarning className={`${pixelify.variable} ${silkscreen.variable} h-full`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: ICON_MODE_BOOT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: UI_THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full bg-paper text-ink antialiased">{children}</body>
    </html>
  );
}