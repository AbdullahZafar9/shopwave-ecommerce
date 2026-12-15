import type { Metadata } from "next";

import { Toaster } from "@/components/ui/toaster";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "ShopWave — Everyday essentials, considered",
    template: "%s · ShopWave",
  },
  description:
    "ShopWave is a full-stack e-commerce storefront for electronics, fashion, home, beauty and fitness — with secure sandbox payments, order tracking and reviews.",
  keywords: ["ecommerce", "online shopping", "Pakistan", "ShopWave", "Stripe sandbox"],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body className="min-h-screen bg-slate-50 text-slate-950 antialiased">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
