import { msg } from "@/lib/i18n";
/**
 * Absolute origin of the deployment. Canonical URLs, Open Graph tags,
 * robots.txt and the sitemap all need it, and a crawler that receives a
 * localhost URL will simply drop the page.
 *
 * Set NEXT_PUBLIC_SITE_URL in the deployment environment; the fallback only
 * keeps local builds valid.
 */
export const SITE_URL = (
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:5173"
).replace(/\/$/, "");

export const SITE_NAME = msg("LaTeX Studio · FTISU Research Lab");

export const SITE_DESCRIPTION =
    msg("Write, compile and preview LaTeX in the browser — the writing tool of the FTISU Research Lab at the University of Information Technology. No local TeX install, live outline, autosave and a review pass over your draft.");
