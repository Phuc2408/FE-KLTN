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
    default: "LaTeX Studio · FTISU Research Lab",
    template: "%s · LaTeX Studio · FTISU",
  },
  description:
    "Write, compile and preview LaTeX documents in the browser — the writing tool of the FTISU Research Lab at the University of Information Technology.",
};

export const viewport: Viewport = {
  // Rule 68: declare the viewport explicitly rather than relying on a default.
  width: "device-width",
  initialScale: 1,
  // Zooming stays available — never set maximumScale/userScalable here.
  // One colour only: ftisu.vn ships a light scheme, and the app follows it.
  themeColor: "#fbf8ff",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${inter.variable} ${publicSans.variable} ${geistMono.variable} min-h-dvh bg-canvas font-sans text-ink antialiased`}
      >
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
