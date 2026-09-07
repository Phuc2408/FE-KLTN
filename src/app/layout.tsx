import type { Metadata, Viewport } from "next";
import { Geist_Mono, Inter, Public_Sans } from "next/font/google";
import "./globals.css";

// ftisu.vn's type pairing: Inter for body/UI, Public Sans for headings. The
// `vietnamese` subset carries the tone marks the UI copy needs.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "vietnamese"],
  display: "swap",
});

const publicSans = Public_Sans({
  variable: "--font-public-sans",
  subsets: ["latin", "vietnamese"],
  display: "swap",
});

// Kept for the LaTeX editor — ftisu.vn has no branded monospace face.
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
    { media: "(prefers-color-scheme: light)", color: "#fbf8ff" },
    { media: "(prefers-color-scheme: dark)", color: "#111219" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body
        className={`${inter.variable} ${publicSans.variable} ${geistMono.variable} min-h-dvh bg-canvas font-sans text-ink antialiased`}
      >
        <a href="#main-content" className="skip-link">
          Bỏ qua điều hướng, tới nội dung chính
        </a>
        {children}
      </body>
    </html>
  );
}
