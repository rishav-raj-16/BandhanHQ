import type { Metadata } from "next";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import "./globals.css";
import "./auth.css";
import "./wedding.css";
import "./dashboard.css";
import "./dashboard.css";

const outfit = localFont({ src: "./fonts/outfit.ttf", variable: "--font-outfit", weight: "100 900", display: "swap" });
const jakarta = localFont({ src: "./fonts/plus-jakarta-sans.ttf", variable: "--font-jakarta", weight: "200 800", display: "swap" });

export const metadata: Metadata = {
  title: "BandhanHQ — Where every wedding comes together",
  description: "Plan your multi-day wedding together. Bring events, guests, tasks, vendors, finances, invitations, and memories into one shared wedding workspace.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className={`${outfit.variable} ${jakarta.variable}`}>{children}</body>
    </html>
  );
}
