import type { Metadata } from "next";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "TokenTrim by Meterline — find the waste in your LLM bill",
  description:
    "Free LLM cost audit: routing, model downgrades, prompt caching and batch pricing, calculated from published list prices. No login; results before email.",
  openGraph: {
    title: "TokenTrim by Meterline",
    description:
      "See what your LLM workload should cost — and which lever saves the most.",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
