import type { Metadata, Viewport } from "next";
import { Lora, Source_Sans_3 } from "next/font/google";

import "./globals.css";

const source = Source_Sans_3({
  subsets: ["latin"],
  variable: "--font-source",
});

const lora = Lora({
  subsets: ["latin"],
  variable: "--font-lora",
});

export const viewport: Viewport = {
  themeColor: "#f0f7fa",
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

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${source.variable} ${lora.variable} h-full`}>
      <body className="min-h-full bg-paper text-ink antialiased">{children}</body>
    </html>
  );
}