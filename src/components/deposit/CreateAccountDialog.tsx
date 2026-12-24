// src/components/deposits/CreateAccountDialog.tsx
"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { X } from "lucide-react";
import { ApiError } from "@/lib/api/error-handler";
import { useAuth } from "@/lib/hooks/useAuth";
import { useGroupAccess } from "@/lib/hooks/useGroupAccess";
import { transactionService } from "@/lib/services/transactionService";
import { CreateGroupAccountPayload } from "@/types/transaction";

interface CreateAccountDialogProps {
  isOpen: boolean;
  groupId: string;
  onClose: () => void;
  onSuccess: () => Promise<void> | void;
}

export default function CreateAccountDialog({
  isOpen,
  groupId,
  onClose,
  onSuccess,
}: CreateAccountDialogProps) {
  const router = useRouter();
  const { user, isInitialized, isAuthenticated, initializationError } = useAuth();
  const {
    isLoading: isAccessLoading,
    isNotMember,
    isOwner,
    status: accessStatus,
  } = useGroupAccess(isOpen && isInitialized && isAuthenticated ? groupId : null);

  const [email, setEmail] = useState<string>("");
  const [firstname, setFirstname] = useState<string>("");
  const [lastname, setLastname] = useState<string>("");
  const [phonenumber, setPhonenumber] = useState<string>("");
  const [narration, setNarration] = useState<string>("");
  const [bvn, setBvn] = useState<string>("");

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  const submitSeqRef = useRef<number>(0);

  useEffect(() => {
    if (isOpen) {
      const nameParts = (user?.name || "").trim().split(/\s+/).filter(Boolean);
      setEmail(user?.email || "");
      setFirstname(nameParts[0] || "");
      setLastname(nameParts.slice(1).join(" ") || "");
      setPhonenumber("");
      setNarration("");
      setBvn("");
      setFormError(null);
      setSubmitting(false);
    } else {
      submitSeqRef.current++;
    }
  }, [isOpen, user?.email, user?.name]);

  const isCheckingAccess =
    !isInitialized || isAccessLoading || accessStatus === "idle";

  const hasOwnerAccess =
    isInitialized &&
    isAuthenticated &&
    !initializationError &&
    !isNotMember &&
    accessStatus === "success" &&
    isOwner;

  const handleSubmit = useCallback(
    async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (submitting || !isInitialized) return;

      if (!isAuthenticated || initializationError) {
        onClose();
        router.push(`/login?next=/groups/${groupId}/deposits`);
        return;
      }

      if (!hasOwnerAccess) {
        setFormError("Only the group creator can generate a virtual account.");
        return;
      }

      const trimmedEmail = email.trim();
      const trimmedFirstname = firstname.trim();
      const trimmedLastname = lastname.trim();
      const trimmedPhone = phonenumber.trim();
      const trimmedNarration = narration.trim();
      const trimmedBvn = bvn.trim();

      if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        setFormError("Please enter a valid email address.");
        return;
      }

      if (!trimmedFirstname) {
        setFormError("First name is required.");
        return;
      }

      if (!trimmedLastname) {
        setFormError("Last name is required.");
        return;
      }

      if (trimmedPhone && !/^[0-9+]{7,15}$/.test(trimmedPhone)) {
        setFormError("Phone number must be 7 to 15 digits (optional '+' prefix).");
        return;
      }

      if (trimmedNarration.length > 200) {
        setFormError("Narration cannot exceed 200 characters.");
        return;
      }

      if (!/^\d{11}$/.test(trimmedBvn)) {
        setFormError("BVN must be exactly 11 digits.");
        return;
      }

      const payload: CreateGroupAccountPayload = {
        email: trimmedEmail,
        firstname: trimmedFirstname,
        lastname: trimmedLastname,
        bvn: trimmedBvn,
        ...(trimmedPhone ? { phonenumber: trimmedPhone } : {}),
        ...(trimmedNarration ? { narration: trimmedNarration } : {}),
      };

      const currentSeq = ++submitSeqRef.current;
      setSubmitting(true);
      setFormError(null);

      try {
        await transactionService.createGroupAccount(groupId, payload);

        if (currentSeq !== submitSeqRef.current) return;

        await onSuccess();
        if (currentSeq !== submitSeqRef.current) return;

        onClose();
      } catch (err: unknown) {
        if (currentSeq !== submitSeqRef.current) return;
        if ((err as { isSuperseded?: boolean })?.isSuperseded) return;

        if (err instanceof ApiError) {
          if (err.status === 401) {
            onClose();
            router.push(`/login?next=/groups/${groupId}/deposits`);
            return;
          }
          setFormError(err.message || "Failed to create virtual account.");
          return;
        }

        setFormError(
          "An unexpected error occurred while creating the virtual account."
        );
      } finally {
        if (currentSeq === submitSeqRef.current) {
          setSubmitting(false);
        }
      }
    },
    [
      submitting,
      isInitialized,
      isAuthenticated,
      initializationError,
      hasOwnerAccess,
      email,
      firstname,
      lastname,
      phonenumber,
      narration,
      bvn,
      groupId,
      onSuccess,
      onClose,
      router,
    ]
  );

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-account-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4"
    >
      <div className="w-full max-w-md rounded-xl border border-border bg-background overflow-hidden shadow-lg">
        {/* Header */}
        <div className="border-b border-border bg-muted/40 px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Group Funding Setup
            </p>
            <h2
              id="create-account-dialog-title"
              className="text-sm font-bold text-foreground"
            >
              Create Virtual Account
            </h2>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
          >
            <X size={16} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="px-4 py-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="va-firstname"
                className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1"
              >
                First Name
              </label>
              <input
                id="va-firstname"
                type="text"
                value={firstname}
                onChange={(e) => setFirstname(e.target.value)}
                placeholder="First name"
                disabled={submitting}
                className="w-full h-9 rounded-lg border border-border bg-muted/40 px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div>
              <label
                htmlFor="va-lastname"
                className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1"
              >
                Last Name
              </label>
              <input
                id="va-lastname"
                type="text"
                value={lastname}
                onChange={(e) => setLastname(e.target.value)}
                placeholder="Last name"
                disabled={submitting}
                className="w-full h-9 rounded-lg border border-border bg-muted/40 px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="va-email"
              className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1"
            >
              Email Address
            </label>
            <input
              id="va-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@example.com"
              disabled={submitting}
              className="w-full h-9 rounded-lg border border-border bg-muted/40 px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="va-bvn"
                className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1"
              >
                BVN (11 digits)
              </label>
              <input
                id="va-bvn"
                type="text"
                inputMode="numeric"
                maxLength={11}
                value={bvn}
                onChange={(e) => setBvn(e.target.value.replace(/\D/g, ""))}
                placeholder="11-digit BVN"
                disabled={submitting}
                className="w-full h-9 rounded-lg border border-border bg-muted/40 px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div>
              <label
                htmlFor="va-phonenumber"
                className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1"
              >
                Phone Number (Optional)
              </label>
              <input
                id="va-phonenumber"
                type="text"
                inputMode="tel"
                maxLength={15}
                value={phonenumber}
                onChange={(e) =>
                  setPhonenumber(e.target.value.replace(/[^0-9+]/g, ""))
                }
                placeholder="e.g., 08012345678"
                disabled={submitting}
                className="w-full h-9 rounded-lg border border-border bg-muted/40 px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="va-narration"
              className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1"
            >
              Narration (Optional)
            </label>
            <input
              id="va-narration"
              type="text"
              maxLength={200}
              value={narration}
              onChange={(e) => setNarration(e.target.value)}
              placeholder="Optional narration for the virtual account"
              disabled={submitting}
              className="w-full h-9 rounded-lg border border-border bg-muted/40 px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          {isCheckingAccess && (
            <p className="text-xs text-muted-foreground">
              Verifying owner permissions...
            </p>
          )}

          {!isCheckingAccess && !hasOwnerAccess && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              Only the group creator can generate a virtual account for this group.
            </div>
          )}

          {formError && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {formError}
            </div>
          )}

          {/* Footer */}
          <div className="pt-2 border-t border-border flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="h-8 px-3 rounded-md border border-border bg-background text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting || isCheckingAccess || !hasOwnerAccess}
              className={clsx(
                "h-8 px-3 rounded-md text-xs font-semibold transition-opacity",
                submitting || isCheckingAccess || !hasOwnerAccess
                  ? "bg-muted text-muted-foreground cursor-not-allowed border border-border"
                  : "bg-primary text-primary-foreground hover:opacity-90"
              )}
            >
              {submitting ? "Creating..." : "Create Account"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}