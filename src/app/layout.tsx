import type { Metadata, Viewport } from "next";
import { Inter, Public_Sans } from "next/font/google";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import { I18nProvider } from "@/lib/i18n/I18nProvider";
import { getServerT } from "@/lib/i18n/server";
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

export const metadata: Metadata = {
  // Without a metadataBase every Open Graph and canonical URL is emitted as a
  // relative path, which crawlers and link unfurlers discard.
  metadataBase: new URL(SITE_URL),
  title: {
    default: "LaTeX Studio · FTISU Research Lab",
    template: "%s · LaTeX Studio · FTISU",
  },
  description: SITE_DESCRIPTION,
  applicationName: "LaTeX Studio",
  authors: [{ name: "FTISU Research Lab" }],
  creator: "FTISU Research Lab",
  publisher: "FTISU Research Lab — University of Information Technology",
  keywords: [
    "LaTeX",
    "LaTeX editor",
    "online LaTeX editor",
    "browser LaTeX",
    "thesis writing",
    "academic writing",
    "FTISU",
    "FTISU Research Lab",
    "University of Information Technology",
    "UIT",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: "LaTeX Studio · FTISU Research Lab",
    description: SITE_DESCRIPTION,
    url: "/",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "LaTeX Studio · FTISU Research Lab",
    description: SITE_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large" },
  },
};

export const viewport: Viewport = {
  // Rule 68: declare the viewport explicitly rather than relying on a default.
  width: "device-width",
  initialScale: 1,
  // Zooming stays available — never set maximumScale/userScalable here.
  // One colour only: ftisu.vn ships a light scheme, and the app follows it.
  themeColor: "#fbf8ff",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // The interface language is a cookie, so the first paint is already in it.
  const { locale, t } = await getServerT();
  return (
    <html
      lang={locale}
      // globals.css scrolls smoothly, which makes Next misread the page position
      // on a route change and land on the page content instead of the top. This
      // lets it turn smoothing off for route changes and keep it for in-page links.
      data-scroll-behavior="smooth"
    >
      <body
        className={`${inter.variable} ${publicSans.variable} min-h-dvh bg-canvas font-sans text-ink antialiased`}
      >
        <a href="#main-content" className="skip-link">
          {t("Skip to main content")}
        </a>
        <I18nProvider initialLocale={locale}>{children}</I18nProvider>
      </body>
    </html>
  );
}
