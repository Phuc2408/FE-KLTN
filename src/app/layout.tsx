import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "LaTeX Studio",
    template: "%s · LaTeX Studio",
  },
  description:
    "Write, compile and preview LaTeX documents in the browser — no local TeX installation required.",
};

export const viewport: Viewport = {
  // Rule 68: declare the viewport explicitly rather than relying on a default.
  width: "device-width",
  initialScale: 1,
  // Zooming stays available — never set maximumScale/userScalable here.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7f9" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0e14" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} min-h-dvh bg-canvas font-sans text-ink antialiased`}
      >
        <a href="#main-content" className="skip-link">
          Bỏ qua điều hướng, tới nội dung chính
        </a>
        {children}
      </body>
    </html>
  );
}
