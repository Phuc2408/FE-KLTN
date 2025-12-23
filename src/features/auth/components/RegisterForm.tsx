"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRegisterForm } from "../hooks/useRegisterForm";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import {
    UserIcon, MailIcon, LockIcon,
    EyeIcon, EyeOffIcon, UserPlusIcon
} from "@/components/icons";

export default function SignupForm() {
    const { form, loading, statusMsg, handleChange, handleRegister } = useRegisterForm();
    const [showPassword, setShowPassword] = useState(false);

    return (
        <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8 space-y-6">
            {/* Header */}
            <div className="flex flex-col items-center space-y-4">
                <div className="p-3 bg-green-100 rounded-full"><UserPlusIcon /></div>
                <h1 className="text-2xl font-bold text-gray-800">Create an account</h1>
                <p className="text-gray-500 text-sm text-center">Join us to start creating your projects</p>
            </div>

            <form className="space-y-4" onSubmit={handleRegister}>
                <div className="flex gap-4">
                    <Input
                        label="First Name"
                        name="first_name"
                        required
                        value={form.first_name}
                        onChange={handleChange}
                        placeholder="John"
                    />
                    <Input
                        label="Last Name"
                        name="last_name"
                        required
                        value={form.last_name}
                        onChange={handleChange}
                        placeholder="Doe"
                    />
                </div>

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
                        className="absolute right-3 top-[38px] text-gray-500 hover:text-gray-700"
                    >
                        {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                    </button>
                </div>

                {statusMsg.text && (
                    <div className={`text-sm p-3 rounded-lg text-center border ${statusMsg.type === "success" ? "bg-green-50 text-green-700 border-green-200" : "bg-red-50 text-red-700 border-red-200"
                        }`}>
                        {statusMsg.text}
                    </div>
                )}

                <Button type="submit" loading={loading}>
                    {loading ? "Creating account..." : "Sign Up"}
                </Button>
            </form>

            <div className="text-center text-sm text-gray-500">
                Already a member?{" "}
                <Link href="/auth/login" className="text-green-600 font-bold hover:underline">
                    Sign In
                </Link>
            </div>
        </div>
    );
}