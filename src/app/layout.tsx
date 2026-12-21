import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Aurum Vault — Savings, EMI & Expense Tracker",
  description:
    "Premium dark-mode personal wealth, salary, bank balance, EMI, bills, debt, home allowance & daily expense management.",
};

export const viewport: Viewport = {
  themeColor: "#242D35",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full bg-[#242D35] text-[#F5F6F7] font-sans selection:bg-[#0E33F3]/40 selection:text-[#A0CCF8]">
        {children}
      </body>
    </html>
  );
}
