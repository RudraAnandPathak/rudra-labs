import type { Metadata, Viewport } from "next";
import "@fontsource-variable/manrope";
import "@fontsource-variable/noto-sans-devanagari";
import "./globals.css";
import { StoreProvider } from "../lib/client/store";

export const metadata: Metadata = {
  title: { default: "CivicResolve: Government Services, Made Simpler.", template: "%s | CivicResolve" },
  description: "CivicResolve by Rudra Labs helps people in India find government services, check stated eligibility, prepare documents, follow official steps and write grievances. Starting with Uttar Pradesh, in Hindi and English.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#101b35" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><StoreProvider>{children}</StoreProvider></body>
    </html>
  );
}
