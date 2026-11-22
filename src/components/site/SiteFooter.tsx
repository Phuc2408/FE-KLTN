import Image from "next/image";
import Link from "next/link";
import { msg } from "@/lib/i18n";
import { getServerT } from "@/lib/i18n/server";

/* The closing band of a lab page: mark and mission line on the left, a flat row
   of underlined links on the right, over a slate ground. */
const LINKS = [
    { label: msg("Overview"), href: "/" },
    { label: msg("Editor"), href: "/#editor" },
    { label: msg("Research tools"), href: "/#research-tools" },
    { label: msg("Sign in"), href: "/auth/login" },
    { label: msg("Create an account"), href: "/auth/register" },
] as const;

export const SiteFooter = async () => {
    const { t } = await getServerT();
    return (
    <footer className="mt-auto border-t border-chrome-line bg-band">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-8 px-6 py-16 text-sm leading-relaxed md:grid-cols-2 md:px-12">
            <div>
                <div className="mb-4">
                    <Image
                        src="/ftisu-logo.jpg"
                        alt={t("FTISU Research Lab")}
                        width={453}
                        height={176}
                        className="h-10 w-auto"
                    />
                </div>

                <p className="mb-6 max-w-sm text-chrome-ink-subtle">{t("Dedicated to pioneering research and fostering innovation in the field of Information Technology.")}</p>

                <p className="text-chrome-ink-subtle">{t("© {value} FTISU Research Lab - University of Information Technology. All rights reserved.", { value: new Date().getFullYear() })}</p>
            </div>

            <div className="flex flex-wrap items-start gap-x-8 gap-y-4 pt-2 md:justify-end">
                {LINKS.map(({ label, href }) => (
                    <Link
                        key={label}
                        href={href}
                        scroll={!href.startsWith("/auth/")}
                        className="text-chrome-ink-subtle underline transition-opacity hover:text-brand hover:opacity-80"
                    >
                        {t(label)}
                    </Link>
                ))}
            </div>
        </div>
    </footer>
);
};
