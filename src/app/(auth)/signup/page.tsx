// src/app/signup/page.tsx
"use client";

import React, { useState, useCallback, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Eye, EyeOff } from "lucide-react";
import { ApiError } from "@/lib/api/error-handler";
import { useAuth } from "@/lib/hooks/useAuth";

export default function SignUpPage() {
  const router = useRouter();
  const { register, isLoading: isAuthLoading } = useAuth();

  const [name, setName] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [confirmPassword, setConfirmPassword] = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState<boolean>(false);

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const submitSeqRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      submitSeqRef.current++;
    };
  }, []);

  const togglePasswordVisibility = useCallback(() => {
    setShowPassword((prev) => !prev);
  }, []);

  const toggleConfirmPasswordVisibility = useCallback(() => {
    setShowConfirmPassword((prev) => !prev);
  }, []);

  const handleSubmit = useCallback(
    async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (submitting || isAuthLoading) return;

      const trimmedName = name.trim();
      const trimmedEmail = email.trim().toLowerCase();

      if (!trimmedName) {
        setErrorMessage("Full name is required.");
        return;
      }

      if (!trimmedEmail || !trimmedEmail.includes("@")) {
        setErrorMessage("Please enter a valid email address.");
        return;
      }

      if (password.length < 6) {
        setErrorMessage("Password must be at least 6 characters long.");
        return;
      }

      if (password !== confirmPassword) {
        setErrorMessage("Passwords do not match.");
        return;
      }

      const currentSeq = ++submitSeqRef.current;
      setSubmitting(true);
      setErrorMessage(null);
      setSuccessMessage(null);

      try {
        const res = await register({
          name: trimmedName,
          email: trimmedEmail,
          password,
        });

        if (currentSeq !== submitSeqRef.current) return;

        setSuccessMessage(
          res?.message || "Account created successfully. Redirecting to sign in..."
        );

        router.push("/groups");
      } catch (err: unknown) {
        if (currentSeq !== submitSeqRef.current) return;
        if ((err as { isSuperseded?: boolean })?.isSuperseded) return;

        if (err instanceof ApiError) {
          if (err.status === 409) {
            setErrorMessage(
              err.message || "An account with this email already exists."
            );
            return;
          }
          setErrorMessage(err.message || "Registration failed. Please try again.");
          return;
        }

        setErrorMessage("An unexpected error occurred while creating your account.");
      } finally {
        if (currentSeq === submitSeqRef.current) {
          setSubmitting(false);
        }
      }
    },
    [
      submitting,
      isAuthLoading,
      name,
      email,
      password,
      confirmPassword,
      register,
      router,
    ]
  );

  const isBusy = submitting || isAuthLoading;

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md rounded-xl border border-border bg-surface overflow-hidden shadow-sm">
        <div className="border-b border-border bg-muted/40 px-5 py-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Get Started
          </p>
          <h1 className="text-lg font-bold text-foreground">Create an Account</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Sign up to manage group wallets and transparent withdrawals.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="px-5 py-5 space-y-4">
          <div>
            <label
              htmlFor="signup-name"
              className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1"
            >
              Full Name
            </label>
            <input
              id="signup-name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your full name"
              disabled={isBusy}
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
            <label
              htmlFor="signup-email"
              className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1"
            >
              Email Address
            </label>
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              disabled={isBusy}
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
            <label
              htmlFor="signup-password"
              className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1"
            >
              Password
            </label>
            <div className="relative flex items-center">
              <input
                id="signup-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a password"
                disabled={isBusy}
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
                disabled={isBusy}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 text-muted-foreground hover:text-foreground focus:outline-none disabled:opacity-50"
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="signup-confirm-password"
              className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1"
            >
              Confirm Password
            </label>
            <div className="relative flex items-center">
              <input
                id="signup-confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                disabled={isBusy}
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
                onClick={toggleConfirmPasswordVisibility}
                disabled={isBusy}
                aria-label={
                  showConfirmPassword ? "Hide confirm password" : "Show confirm password"
                }
                className="absolute right-2.5 text-muted-foreground hover:text-foreground focus:outline-none disabled:opacity-50"
              >
                {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          {errorMessage && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {errorMessage}
            </div>
          )}

          {successMessage && (
            <div className="rounded-lg border border-green-500/40 bg-green-500/10 px-3 py-2 text-xs text-green-600">
              {successMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={isBusy}
            className={clsx(
              "w-full h-9 rounded-md text-xs font-semibold transition-opacity",
              isBusy
                ? "bg-muted text-muted-foreground cursor-not-allowed border border-border"
                : "bg-primary text-primary-foreground hover:opacity-90"
            )}
          >
            {submitting ? "Creating account..." : "Create Account"}
          </button>

          <p className="text-xs text-center text-muted-foreground pt-1">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-semibold text-primary hover:underline"
            >
              Sign In
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}