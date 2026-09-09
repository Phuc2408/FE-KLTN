import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** Only the three public routes; the workspace is disallowed in robots.txt. */
export default function sitemap(): MetadataRoute.Sitemap {
    const lastModified = new Date();

    return [
        {
            url: `${SITE_URL}/`,
            lastModified,
            changeFrequency: "monthly",
            priority: 1,
        },
        {
            url: `${SITE_URL}/auth/login`,
            lastModified,
            changeFrequency: "yearly",
            priority: 0.5,
        },
        {
            url: `${SITE_URL}/auth/register`,
            lastModified,
            changeFrequency: "yearly",
            priority: 0.5,
        },
    ];
}
