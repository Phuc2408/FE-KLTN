"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useLoginForm } from "../hooks/useLoginForm";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import {
    ClipboardIcon, MailIcon, LockIcon,
    EyeIcon, EyeOffIcon, GoogleLogo
} from "@/components/icons";

export default function LoginForm() {
    const { form, loading, statusMsg, handleChange, handleLogin } = useLoginForm();
    const [showPassword, setShowPassword] = useState(false);

    return (
        <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8 space-y-6">
            {/* Header */}
            <div className="flex flex-col items-center space-y-4">
                <div className="p-3 bg-green-100 rounded-full"><ClipboardIcon /></div>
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
                    value={form.email}
                    onChange={handleChange}
                    placeholder="you@example.com"
                />

                <div className="relative">
                    <Input
                        label="Password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        required
                        icon={LockIcon}
                        value={form.password}
                        onChange={handleChange}
                        placeholder="••••••••"
                    />
                    <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-[38px] text-gray-500 hover:text-gray-700 transition-colors"
                    >
                        {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                    </button>
                </div>

                <div className="flex items-center justify-between mt-1">
                    {/* Remember Me */}
                    <div className="flex items-center gap-2">
                        <input
                            id="isRemember"
                            name="isRemember"
                            type="checkbox"
                            checked={form.isRemember}
                            onChange={handleChange}
                            className="w-4 h-4 text-green-600 border-gray-300 accent-green-600 rounded focus:ring-green-500 cursor-pointer"
                        />
                        <label htmlFor="isRemember" className="text-sm text-gray-600 cursor-pointer select-none ">
                            Remember me
                        </label>
                    </div>

                    {/* Forgot Password */}
                    <Link
                        href="/forgot-password"
                        className="text-sm text-green-600 hover:underline font-medium"
                    >
                        Forgot password?
                    </Link>
                </div>

                {/* Thông báo từ Hook */}
                {statusMsg.text && (
                    <div className={`text-sm p-3 rounded-lg text-center border ${statusMsg.type === "success"
                        ? "bg-green-50 text-green-700 border-green-200"
                        : "bg-red-50 text-red-700 border-red-200"
                        }`}>
                        {statusMsg.text}
                    </div>
                )}

                {/* Sử dụng Component Button của bạn - Logic loading đã được bọc bên trong */}
                <Button type="submit" loading={loading}>
                    {loading ? "Signing in..." : "Sign In"}
                </Button>
            </form>

            <div className="relative py-2 text-center text-xs uppercase text-gray-400">
                <span className="bg-white px-2 relative z-10">Or continue with</span>
                <div className="absolute top-1/2 left-0 w-full border-t border-gray-200"></div>
            </div>

            {/* Bạn cũng có thể dùng Button component cho Google nếu muốn style khác đi một chút */}
            <button className="w-full py-2.5 border border-gray-300 rounded-lg flex items-center justify-center gap-2 hover:bg-gray-50 transition-colors">
                <GoogleLogo /> <span className="text-sm font-medium">Google</span>
            </button>

            <p className="text-center text-sm text-gray-500">
                Not a member? <Link href="/signup" className="text-green-600 font-bold hover:underline">Sign up now</Link>
            </p>
        </div>
    );
}