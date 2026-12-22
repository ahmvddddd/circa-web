// src/app/(auth)/login/page.tsx
"use client";

import React, { useState, useEffect, useCallback } from "react";
import AuthShell from "@/components/layout/AuthShell";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/lib/hooks/useAuth";

type PageError = "INVALID_CREDENTIALS" | "FAILED" | null;

export default function LoginPage() {
  const router = useRouter();
  const { login, initializeAuth } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<PageError>(null);

  // Ensure authentication bootstrap completes if arriving directly on login page
  useEffect(() => {
    initializeAuth();
  }, [initializeAuth]);

  const togglePasswordVisibility = useCallback(() => {
    setShowPassword((prev) => !prev);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    setError(null);

    try {
      // Delegate authentication, token storage, and profile fetch to useAuth()
      await login({ email, password });
      router.push("/groups");
    } catch (err: unknown) {
      const status =
        typeof err === "object" && err !== null
          ? ("status" in err ? err.status : undefined) ??
            ("statusCode" in err ? err.statusCode : undefined)
          : undefined;

      if (status === 401) {
        setError("INVALID_CREDENTIALS");
      } else {
        setError("FAILED");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell>
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-background px-4 py-10">
        <div className="w-full max-w-md rounded-xl border border-border bg-surface overflow-hidden shadow-sm">
          <div className="border-b border-border bg-muted/40 px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Circa
            </p>
            <h1 className="text-lg font-bold text-foreground">Welcome Back</h1>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Log in to manage your group transactions.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="px-5 py-5 space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1"
              >
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                disabled={isSubmitting}
                style={{
                  backgroundColor: "var(--background)",
                  borderColor: "var(--primary)",
                  color: "var(--foreground)",
                  boxShadow: "0 0 0 1000px var(--background) inset",
                  WebkitTextFillColor: "var(--foreground)",
                }}
                className="w-full h-9 rounded-lg border px-3 text-xs placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="login-password"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  Password
                </label>
                <Link
                  href="#"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative flex items-center">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  disabled={isSubmitting}
                  style={{
                    backgroundColor: "var(--background)",
                    borderColor: "var(--primary)",
                    color: "var(--foreground)",
                    boxShadow: "0 0 0 1000px var(--background) inset",
                    WebkitTextFillColor: "var(--foreground)",
                  }}
                  className="w-full h-9 rounded-lg border pl-3 pr-8 text-xs placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
                <button
                  type="button"
                  onClick={togglePasswordVisibility}
                  disabled={isSubmitting}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 text-muted-foreground hover:text-foreground focus:outline-none disabled:opacity-50"
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {error === "INVALID_CREDENTIALS" && (
              <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                Invalid email or password.
              </div>
            )}

            {error === "FAILED" && (
              <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                Login failed. Please try again later.
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className={clsx(
                "w-full h-9 rounded-md text-xs font-semibold transition-opacity",
                isSubmitting
                  ? "bg-muted text-muted-foreground cursor-not-allowed border border-border"
                  : "bg-primary text-primary-foreground hover:opacity-90"
              )}
            >
              {isSubmitting ? "Signing in..." : "Login"}
            </button>

            <p className="text-xs text-center text-muted-foreground pt-1">
              Don’t have an account?{" "}
              <Link
                href="/signup"
                className="font-semibold text-primary hover:underline"
              >
                Sign up
              </Link>
            </p>
          </form>
        </div>
      </div>
    </AuthShell>
  );
}