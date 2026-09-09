import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import { AuthGuard } from "@/features/auth/components/AuthGuard";

/**
 * The monospace face is loaded here rather than in the root layout: it is only
 * ever read inside CodeMirror, so the public pages should not pay for it.
 */
const geistMono = Geist_Mono({
    variable: "--font-geist-mono",
    subsets: ["latin"],
    display: "swap",
});

export const metadata: Metadata = {
    title: "Editor",
    // A per-project workspace behind a login has nothing to offer a crawler.
    robots: { index: false, follow: false },
};

export default function EditorLayout({ children }: { children: React.ReactNode }) {
    // `contents` so the wrapper carries the font variable without adding a box
    // to the editor's full-height flex layout.
    return (
        <AuthGuard>
            <div className={`${geistMono.variable} contents`}>{children}</div>
        </AuthGuard>
    );
}
