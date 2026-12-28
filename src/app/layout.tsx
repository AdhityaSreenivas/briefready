import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "./globals.css";

export const metadata: Metadata = {
  title: "BriefReady: turn a vague request into a clear brief",
  description: "Paste a project request. See what the client confirmed, what is unclear and what to ask before you start.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f3f7f8" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
