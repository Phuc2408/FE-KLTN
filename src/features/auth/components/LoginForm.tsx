"use client";
import Link from "next/link";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import {
    ClipboardIcon,
    MailIcon,
    LockIcon,
    GoogleLogo,
} from "@/components/icons";
import { authService } from "../services/auth.service";

const getErrorMessage = (error: unknown) => {
    if (typeof error === "object" && error !== null && "message" in error) {
        return String((error as { message?: unknown }).message || "Login failed");
    }

    return "Login failed";
};

export default function LoginForm() {
    const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        const loadingEl = document.getElementById("loadingIndicator");
        const errorEl = document.getElementById("errorMessage");

        errorEl!.textContent = "";
        errorEl!.classList.remove("text-green-600", "text-red-600");

        loadingEl?.classList.replace("hidden", "inline-block");

        const formData = new FormData(e.currentTarget);
        const email = String(formData.get("email") || "");
        const password = String(formData.get("password") || "");
        const isRemember = formData.get("isRemember") === "on";

        try {
            const result = await authService.login({
                email,
                password,
            });
            console.log("RAW RESULT:", result);
            if (!result.success) {
                throw new Error(result.message || "Login failed");
            }

            const storage = isRemember ? localStorage : sessionStorage;

            storage.setItem("access_token", result.accessToken);
            storage.setItem("refresh_token", result.refreshToken);
            localStorage.setItem("isRemember", String(isRemember));

            errorEl!.style.color = "#16a34a"; // green-600
            errorEl!.textContent = "Đăng nhập thành công.";


            // ✅ Redirect ngay sau login
            setTimeout(() => {
                window.location.href = "/dashboard";
            }, 800);
            console.log("LOGIN SUCCESS");
        } catch (err: unknown) {
            errorEl!.style.color = "#dc2626"; // red-600
            errorEl!.textContent = getErrorMessage(err);
            console.log("LOGIN ERROR");

        } finally {
            loadingEl?.classList.replace("inline-block", "hidden");
        }
    };

    return (
        <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8 space-y-6">
            {/* Header */}
            <div className="flex flex-col items-center space-y-4">
                <div className="p-3 bg-green-100 rounded-full">
                    <ClipboardIcon />
                </div>
                <h1 className="text-2xl font-bold text-gray-800">Welcome back</h1>
                <p className="text-gray-500 text-sm">Please sign in to continue</p>
            </div>

            <form className="space-y-4" onSubmit={handleLogin}>
                <Input
                    label="Email address"
                    name="email"
                    type="email"
                    required
                    icon={MailIcon}
                    placeholder="you@example.com"
                />

                <Input
                    label="Password"
                    name="password"
                    type="password"
                    required
                    icon={LockIcon}
                    placeholder="••••••••"
                />

                {/* Error message */}
                <div
                    id="errorMessage"
                    className="text-sm text-center min-h-[1.25rem]"
                />

                <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
                        <input
                            name="isRemember"
                            type="checkbox"
                            className="accent-green-600"
                        />
                        Remember me
                    </label>

                    <Link
                        href="/auth/forgot-password"
                        className="text-sm text-green-600 hover:underline font-medium"
                    >
                        Forgot password?
                    </Link>
                </div>

                <Button type="submit">
                    <span
                        id="loadingIndicator"
                        className="animate-spin hidden size-4 border-2 border-white border-t-transparent rounded-full mr-2"
                        aria-label="loading"
                    />
                    Sign In
                </Button>
            </form>

            <div className="relative py-2 text-center text-xs uppercase text-gray-400">
                <span className="bg-white px-2 relative z-10">
                    Or continue with
                </span>
                <div className="absolute top-1/2 left-0 w-full border-t border-gray-200" />
            </div>

            <button className="w-full py-2.5 border border-gray-300 rounded-lg flex items-center justify-center gap-2 hover:bg-gray-50">
                <GoogleLogo />
                <span className="text-sm font-medium">Google</span>
            </button>

            <p className="text-center text-sm text-gray-500">
                Not a member?{" "}
                <Link
                    href="/auth/register"
                    className="text-green-600 font-bold hover:underline"
                >
                    Sign up now
                </Link>
            </p>
        </div>
    );
}
