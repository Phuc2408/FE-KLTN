"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { hasSession } from "@/lib/auth/session";

export function GuestGuard({ children }: { children: ReactNode }) {
    const router = useRouter();
    const [ready, setReady] = useState(false);

    useEffect(() => {
        if (hasSession()) {
            router.replace("/dashboard");
        } else {
            setReady(true);
        }
    }, [router]);

    return ready ? children : <div className="h-80" aria-hidden />;
}
