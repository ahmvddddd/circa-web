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

type FieldErrorKey =
  | "firstname"
  | "lastname"
  | "email"
  | "bvn"
  | "phonenumber"
  | "narration";

interface CreateAccountDialogProps {
  isOpen: boolean;
  groupId: string;
  onClose: () => void;
  onSuccess: () => Promise<void> | void;
}

const NAME_REGEX = /^[A-Za-zÀ-ÖØ-öø-ÿ' -]{2,60}$/;
const HAS_LETTER_REGEX = /[A-Za-zÀ-ÖØ-öø-ÿ]/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ELEVEN_DIGITS_REGEX = /^\d{11}$/;
const ALL_ZEROS_REGEX = /^0+$/;
const PHONE_REGEX = /^\+?[1-9]\d{6,14}$/;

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
  const [errorField, setErrorField] = useState<FieldErrorKey | null>(null);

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
      setErrorField(null);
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

  const setValidationError = useCallback(
    (field: FieldErrorKey | null, message: string) => {
      setErrorField(field);
      setFormError(message);
    },
    []
  );

  const clearFieldErrorIfActive = useCallback(
    (field: FieldErrorKey) => {
      if (errorField === field) {
        setErrorField(null);
        setFormError(null);
      }
    },
    [errorField]
  );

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
        setValidationError(
          null,
          "Only the group creator can generate a virtual account."
        );
        return;
      }

      const trimmedEmail = email.trim();
      const trimmedFirstname = firstname.trim();
      const trimmedLastname = lastname.trim();
      const trimmedPhone = phonenumber.trim();
      const trimmedNarration = narration.trim();
      const trimmedBvn = bvn.trim();

      if (
        !trimmedFirstname ||
        !NAME_REGEX.test(trimmedFirstname) ||
        !HAS_LETTER_REGEX.test(trimmedFirstname)
      ) {
        setValidationError(
          "firstname",
          "First name must be 2–60 letters and cannot contain numbers or symbols."
        );
        return;
      }

      if (
        !trimmedLastname ||
        !NAME_REGEX.test(trimmedLastname) ||
        !HAS_LETTER_REGEX.test(trimmedLastname)
      ) {
        setValidationError(
          "lastname",
          "Last name must be 2–60 letters and cannot contain numbers or symbols."
        );
        return;
      }

      if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
        setValidationError("email", "Please enter a valid email address.");
        return;
      }

      if (
        !ELEVEN_DIGITS_REGEX.test(trimmedBvn) ||
        ALL_ZEROS_REGEX.test(trimmedBvn)
      ) {
        setValidationError(
          "bvn",
          "BVN must be an 11-digit non-zero number."
        );
        return;
      }

      if (trimmedPhone) {
        const normalizedPhone = trimmedPhone.startsWith("0")
          ? `234${trimmedPhone.slice(1)}`
          : trimmedPhone;
        if (
          !PHONE_REGEX.test(normalizedPhone) ||
          ALL_ZEROS_REGEX.test(normalizedPhone.replace(/^\+/, ""))
        ) {
          setValidationError(
            "phonenumber",
            "Phone number must be a valid non-zero number (7–15 digits)."
          );
          return;
        }
      }

      if (trimmedNarration) {
        if (trimmedNarration.length < 3 || trimmedNarration.length > 200) {
          setValidationError(
            "narration",
            "Narration must be between 3 and 200 characters."
          );
          return;
        }
        if (!HAS_LETTER_REGEX.test(trimmedNarration)) {
          setValidationError(
            "narration",
            "Narration must include at least one letter."
          );
          return;
        }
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
      setErrorField(null);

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
          setValidationError(
            null,
            err.message || "Failed to create virtual account."
          );
          return;
        }

        setValidationError(
          null,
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
      setValidationError,
    ]
  );

  if (!isOpen) return null;

  const getInputClassName = (field: FieldErrorKey) =>
    clsx(
      "w-full h-9 rounded-lg border bg-muted/40 px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1",
      errorField === field
        ? "border-red-500 focus:border-red-500 focus:ring-red-500"
        : "border-border focus:ring-primary"
    );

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
                onChange={(e) => {
                  setFirstname(e.target.value);
                  clearFieldErrorIfActive("firstname");
                }}
                placeholder="First name"
                disabled={submitting}
                aria-invalid={errorField === "firstname"}
                className={getInputClassName("firstname")}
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
                onChange={(e) => {
                  setLastname(e.target.value);
                  clearFieldErrorIfActive("lastname");
                }}
                placeholder="Last name"
                disabled={submitting}
                aria-invalid={errorField === "lastname"}
                className={getInputClassName("lastname")}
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
              onChange={(e) => {
                setEmail(e.target.value);
                clearFieldErrorIfActive("email");
              }}
              placeholder="owner@example.com"
              disabled={submitting}
              aria-invalid={errorField === "email"}
              className={getInputClassName("email")}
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
                onChange={(e) => {
                  setBvn(e.target.value.replace(/\D/g, ""));
                  clearFieldErrorIfActive("bvn");
                }}
                placeholder="11-digit BVN"
                disabled={submitting}
                aria-invalid={errorField === "bvn"}
                className={getInputClassName("bvn")}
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
                onChange={(e) => {
                  setPhonenumber(e.target.value.replace(/[^0-9+]/g, ""));
                  clearFieldErrorIfActive("phonenumber");
                }}
                placeholder="e.g., 08012345678"
                disabled={submitting}
                aria-invalid={errorField === "phonenumber"}
                className={getInputClassName("phonenumber")}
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
              onChange={(e) => {
                setNarration(e.target.value);
                clearFieldErrorIfActive("narration");
              }}
              placeholder="Optional narration for the virtual account"
              disabled={submitting}
              aria-invalid={errorField === "narration"}
              className={getInputClassName("narration")}
            />
          </div>

          {isCheckingAccess && (
            <p className="text-xs text-muted-foreground">
              Verifying owner permissions...
            </p>
          )}

          {!isCheckingAccess && !hasOwnerAccess && (
            <div
              role="alert"
              className="rounded-lg border border-red-500 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400"
            >
              Only the group creator can generate a virtual account for this group.
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="rounded-lg border border-red-500 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400"
            >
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