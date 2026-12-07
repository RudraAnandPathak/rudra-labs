import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "TenderLens: Understand Every Tender. Pursue Every Opportunity.", template: "%s | TenderLens" },
  description: "TenderLens reads government tender documents, pulls out the requirements, deadlines and risks with page references, and helps Indian businesses decide whether to bid. Built by Rudra Labs.",
  applicationName: "TenderLens",
  authors: [{ name: "Rudra Labs" }],
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0a1428" };

// Applies the saved theme before first paint so there is no flash of the wrong theme.
const THEME = `try{var t=localStorage.getItem("tenderlens.theme");document.documentElement.dataset.theme=t==="light"?"light":"dark"}catch(e){document.documentElement.dataset.theme="dark"}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME }} /></head>
      <body>{children}</body>
    </html>
  );
}
