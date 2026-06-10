import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ThumbmarkJS Device Fingerprint",
  description:
    "Fully client-side browser/device fingerprinting demo using ThumbmarkJS — no server, no IP, no storage.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 text-slate-900 antialiased dark:from-slate-950 dark:to-slate-900 dark:text-slate-100">
        {children}
      </body>
    </html>
  );
}
