import Image from "next/image";
import Link from "next/link";

/* The closing band of a lab page: mark and mission line on the left, a flat row
   of underlined links on the right, over a slate ground. */
const LINKS = [
    { label: "Overview", href: "/" },
    { label: "Editor", href: "/#editor" },
    { label: "Research tools", href: "/#research-tools" },
    { label: "Sign in", href: "/auth/login" },
    { label: "Create an account", href: "/auth/register" },
] as const;

export const SiteFooter = () => (
    <footer className="mt-auto border-t border-chrome-line bg-band">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-8 px-6 py-16 text-sm leading-relaxed md:grid-cols-2 md:px-12">
            <div>
                <div className="mb-4">
                    <Image
                        src="/ftisu-logo.jpg"
                        alt="FTISU Research Lab"
                        width={453}
                        height={176}
                        className="h-10 w-auto"
                    />
                </div>

                <p className="mb-6 max-w-sm text-chrome-ink-subtle">
                    Dedicated to pioneering research and fostering innovation in the field of
                    Information Technology.
                </p>

                <p className="text-chrome-ink-subtle">
                    © {new Date().getFullYear()} FTISU Research Lab - University of Information
                    Technology. All rights reserved.
                </p>
            </div>

            <div className="flex flex-wrap items-start gap-x-8 gap-y-4 pt-2 md:justify-end">
                {LINKS.map(({ label, href }) => (
                    <Link
                        key={label}
                        href={href}
                        scroll={!href.startsWith("/auth/")}
                        className="text-chrome-ink-subtle underline transition-opacity hover:text-brand hover:opacity-80"
                    >
                        {label}
                    </Link>
                ))}
            </div>
        </div>
    </footer>
);
