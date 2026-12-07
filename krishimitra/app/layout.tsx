import type { Metadata, Viewport } from "next";
import "@fontsource-variable/manrope";
import "@fontsource-variable/noto-sans-devanagari";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { StoreProvider } from "../lib/client/store";

export const metadata: Metadata = {
  title: { default: "KrishiMitra: Smarter Farming. Better Decisions. Stronger Futures.", template: "%s | KrishiMitra" },
  description: "KrishiMitra by Rudra Labs is an agricultural intelligence platform for Indian farmers: crop advice, soil reports, weather, irrigation, fertiliser calculation, mandi prices, schemes and an AI assistant in Hindi and English.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#123c2d" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><StoreProvider>{children}</StoreProvider></body>
    </html>
  );
}
