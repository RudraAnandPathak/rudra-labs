import type { Metadata, Viewport } from "next";
import { Geist, Newsreader, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const newsreader = Newsreader({ subsets: ["latin"], variable: "--font-newsreader", display: "swap", style: ["normal", "italic"] });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono-face", display: "swap", weight: ["400", "500"] });

export const metadata: Metadata = {
  title: { default: "SynBioX — Where Science Connects", template: "%s · SynBioX" },
  description:
    "An intelligent scientific platform connecting biomedical research, biological systems and discoveries into one interactive knowledge ecosystem. A Rudra Labs product.",
  applicationName: "SynBioX",
  authors: [{ name: "Rudra Labs" }],
};

export const viewport: Viewport = { themeColor: "#080D1B", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} ${newsreader.variable} ${mono.variable}`}>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:bg-cyan focus:text-navy focus:px-3 focus:py-2 focus:rounded">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
