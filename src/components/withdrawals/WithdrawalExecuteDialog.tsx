// src/components/withdrawals/WithdrawalExecuteDialog.tsx
"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { X, ShieldCheck, KeyRound } from "lucide-react";
import { ApiError } from "@/lib/api/error-handler";
import { useAuth } from "@/lib/hooks/useAuth";
import { useGroupAccess } from "@/lib/hooks/useGroupAccess";
import { withdrawalsService } from "@/lib/services/withdrawalsService";
import {
  BeneficiaryObject,
  ExecuteWithdrawalResult,
  Withdrawal,
} from "@/types/withdrawals";

interface WithdrawalExecuteDialogProps {
  isOpen: boolean;
  groupId: string;
  withdrawal: Withdrawal;
  onClose: () => void;
  onSuccess?: (result?: ExecuteWithdrawalResult) => Promise<void> | void;
}

const PIN_LENGTH = 4;

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 2,
  }).format(amount);

const formatBeneficiary = (
  beneficiary?: string | BeneficiaryObject | null
): string => {
  if (!beneficiary) return "—";
  if (typeof beneficiary === "string") return beneficiary;
  if (typeof beneficiary === "object") {
    const { name, bank_name, account_number } = beneficiary;
    if (name && bank_name) return `${name} (${bank_name})`;
    if (name) return name;
    if (account_number && bank_name) return `${account_number} - ${bank_name}`;
    if (account_number) return account_number;
  }
  return "—";
};

export default function WithdrawalExecuteDialog({
  isOpen,
  groupId,
  withdrawal,
  onClose,
  onSuccess,
}: WithdrawalExecuteDialogProps) {
  const router = useRouter();
  const { isInitialized, isAuthenticated, initializationError } = useAuth();
  const {
    isLoading: isAccessLoading,
    isNotMember,
    canViewResources,
    canReviewWithdrawal,
    status: accessStatus,
  } = useGroupAccess(isOpen && isInitialized && isAuthenticated ? groupId : null);

  const [pinDigits, setPinDigits] = useState<string[]>(() =>
    Array.from({ length: PIN_LENGTH }, () => "")
  );
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  const pinInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const submitSeqRef = useRef<number>(0);

  const pin = pinDigits.join("");
  const isPinComplete = /^\d{4}$/.test(pin);

  useEffect(() => {
    if (isOpen) {
      setPinDigits(Array.from({ length: PIN_LENGTH }, () => ""));
      setFormError(null);
      setSubmitting(false);
    } else {
      submitSeqRef.current++;
    }
  }, [isOpen, withdrawal.id]);

  const isCheckingAccess =
    !isInitialized || isAccessLoading || accessStatus === "idle";

  const roleFromPermissions = withdrawal.user_permissions?.role;
  const hasAdminRole =
    canReviewWithdrawal ||
    withdrawal.user_permissions?.is_admin === true ||
    roleFromPermissions === "OWNER" ||
    roleFromPermissions === "TREASURER";

  const hasAuthorizedAccess =
    isInitialized &&
    isAuthenticated &&
    !initializationError &&
    !isNotMember &&
    accessStatus === "success" &&
    canViewResources &&
    hasAdminRole;

  const isAlreadyExecuted = Boolean(withdrawal.executed_at);
  const statusUpper = (withdrawal.status || "").toUpperCase();
  const isExecutableStatus = statusUpper === "APPROVED";

  const handleDigitChange = (
    index: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const raw = e.target.value.replace(/\D/g, "");
    if (!raw) {
      setPinDigits((prev) => {
        const next = [...prev];
        next[index] = "";
        return next;
      });
      if (formError) setFormError(null);
      return;
    }

    const chars = raw.slice(0, PIN_LENGTH - index).split("");
    setPinDigits((prev) => {
      const next = [...prev];
      chars.forEach((digit, offset) => {
        next[index + offset] = digit;
      });
      return next;
    });

    if (formError) {
      setFormError(null);
    }

    const focusTarget = Math.min(index + chars.length, PIN_LENGTH - 1);
    pinInputRefs.current[focusTarget]?.focus();
  };

  const handleDigitKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Backspace") {
      if (pinDigits[index]) {
        setPinDigits((prev) => {
          const next = [...prev];
          next[index] = "";
          return next;
        });
        if (formError) setFormError(null);
      } else if (index > 0) {
        pinInputRefs.current[index - 1]?.focus();
        setPinDigits((prev) => {
          const next = [...prev];
          next[index - 1] = "";
          return next;
        });
        if (formError) setFormError(null);
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      pinInputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < PIN_LENGTH - 1) {
      e.preventDefault();
      pinInputRefs.current[index + 1]?.focus();
    }
  };

  const handleDigitPaste = (
    index: number,
    e: React.ClipboardEvent<HTMLInputElement>
  ) => {
    const pastedDigits = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, PIN_LENGTH - index)
      .split("");

    if (!pastedDigits.length) return;
    e.preventDefault();

    setPinDigits((prev) => {
      const next = [...prev];
      pastedDigits.forEach((digit, offset) => {
        next[index + offset] = digit;
      });
      return next;
    });

    if (formError) {
      setFormError(null);
    }

    const focusTarget = Math.min(index + pastedDigits.length, PIN_LENGTH - 1);
    pinInputRefs.current[focusTarget]?.focus();
  };

  const handleSubmit = useCallback(
    async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (submitting || !isInitialized) return;

      if (!isAuthenticated || initializationError) {
        onClose();
        router.push(
          `/login?next=/groups/${groupId}/withdrawals/${String(withdrawal.id)}`
        );
        return;
      }

      if (!hasAuthorizedAccess) {
        setFormError(
          "Access denied. Only group owners or treasurers can execute withdrawals."
        );
        return;
      }

      if (!isExecutableStatus) {
        setFormError(
          `Withdrawal cannot be executed while status is ${statusUpper || "UNKNOWN"}.`
        );
        return;
      }

      if (isAlreadyExecuted) {
        setFormError("This withdrawal has already been executed.");
        return;
      }

      const trimmedPin = pin.trim();
      if (!/^\d{4}$/.test(trimmedPin)) {
        setFormError("Enter your 4-digit numeric transaction PIN.");
        return;
      }

      const currentSeq = ++submitSeqRef.current;
      setSubmitting(true);
      setFormError(null);

      try {
        const res = await withdrawalsService.executeWithdrawal(
          String(withdrawal.id),
          { pin: trimmedPin }
        );

        if (currentSeq !== submitSeqRef.current) return;

        if (onSuccess) {
          await onSuccess(res.data);
          if (currentSeq !== submitSeqRef.current) return;
        }

        onClose();
      } catch (err: unknown) {
        if (currentSeq !== submitSeqRef.current) return;
        if ((err as { isSuperseded?: boolean })?.isSuperseded) return;

        if (err instanceof ApiError) {
          if (err.status === 401) {
            onClose();
            router.push(
              `/login?next=/groups/${groupId}/withdrawals/${String(withdrawal.id)}`
            );
            return;
          }
          setFormError(err.message || "Failed to execute withdrawal.");
          return;
        }

        setFormError(
          "An unexpected error occurred while executing the withdrawal."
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
      onClose,
      router,
      groupId,
      withdrawal.id,
      hasAuthorizedAccess,
      isExecutableStatus,
      statusUpper,
      isAlreadyExecuted,
      pin,
      onSuccess,
    ]
  );

  if (!isOpen) return null;

  const rawAmount =
    typeof withdrawal.amount_kobo === "number"
      ? withdrawal.amount_kobo / 100
      : typeof withdrawal.amount === "string"
      ? parseFloat(withdrawal.amount) || 0
      : withdrawal.amount || 0;

  const beneficiaryText = formatBeneficiary(withdrawal.beneficiary);
  const canSubmit =
    !submitting &&
    !isCheckingAccess &&
    hasAuthorizedAccess &&
    isExecutableStatus &&
    !isAlreadyExecuted &&
    isPinComplete;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="withdrawal-execute-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 px-4 py-6 sm:px-6"
    >
      <div className="my-auto w-full max-w-md max-h-[calc(100dvh-3rem)] rounded-xl border border-border bg-surface overflow-y-auto shadow-lg">
        {/* Header */}
        <div className="border-b border-border bg-muted/40 px-4 py-3.5 sm:px-6 sm:py-4 flex items-start justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Execute Withdrawal
            </p>
            <h2
              id="withdrawal-execute-dialog-title"
              className="text-sm sm:text-base font-bold text-foreground leading-snug"
            >
              Confirm Withdrawal Execution
            </h2>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close dialog"
            className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
          >
            <X size={16} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit}>
          <div className="px-4 py-5 sm:px-6 sm:py-6 space-y-5">
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              This will debit the group wallet ledger and mark the approved
              withdrawal as executed. Enter your 4-digit transaction PIN to
              confirm.
            </p>

            <div className="rounded-lg border border-border bg-muted/40 p-3.5 sm:p-4 space-y-3 text-xs sm:text-sm">
              <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <span className="text-muted-foreground shrink-0">Amount</span>
                <span className="font-bold text-foreground">
                  {formatCurrency(rawAmount)}
                </span>
              </div>

              <div className="flex flex-col gap-0.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <span className="text-muted-foreground shrink-0">
                  Beneficiary
                </span>
                <span className="font-medium text-foreground sm:text-right break-words">
                  {beneficiaryText}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="flex items-center gap-1.5 text-xs sm:text-sm font-medium text-foreground">
                <KeyRound size={14} className="text-primary shrink-0" />
                Transaction PIN (4 digits)
              </span>
              <div
                role="group"
                aria-label="Transaction PIN (4 digits)"
                className="grid grid-cols-4 gap-2.5 sm:gap-3"
              >
                {pinDigits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      pinInputRefs.current[index] = el;
                    }}
                    type="password"
                    inputMode="numeric"
                    autoComplete={index === 0 ? "one-time-code" : "off"}
                    maxLength={1}
                    aria-label={`PIN digit ${index + 1}`}
                    value={digit}
                    onChange={(e) => handleDigitChange(index, e)}
                    onKeyDown={(e) => handleDigitKeyDown(index, e)}
                    onPaste={(e) => handleDigitPaste(index, e)}
                    disabled={submitting || !hasAuthorizedAccess}
                    className={clsx(
                      "h-11 w-full rounded-lg border bg-background text-center text-base font-semibold text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 disabled:opacity-50",
                      formError && !isPinComplete
                        ? "border-red-500 focus:ring-red-500"
                        : "border-border focus:ring-primary"
                    )}
                  />
                ))}
              </div>
            </div>

            {isCheckingAccess && (
              <p className="text-xs text-muted-foreground leading-relaxed">
                Verifying group membership and admin permissions...
              </p>
            )}

            {!isCheckingAccess && !hasAuthorizedAccess && (
              <div className="rounded-lg border border-red-500 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-600 dark:text-red-400 leading-relaxed">
                Only group owners or treasurers can execute withdrawals.
              </div>
            )}

            {!isCheckingAccess &&
              hasAuthorizedAccess &&
              (!isExecutableStatus || isAlreadyExecuted) && (
                <div className="rounded-lg border border-red-500 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-600 dark:text-red-400 leading-relaxed">
                  {isAlreadyExecuted
                    ? "This withdrawal has already been executed."
                    : "Only approved withdrawals can be executed."}
                </div>
              )}

            {formError && (
              <div className="rounded-lg border border-red-500 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-600 dark:text-red-400 leading-relaxed">
                {formError}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-border bg-muted/40 px-4 py-3.5 sm:px-6 sm:py-4 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="w-full sm:w-auto h-9 px-3.5 rounded-md border border-border bg-background text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={!canSubmit}
              className={clsx(
                "w-full sm:w-auto h-9 px-3.5 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-opacity",
                !canSubmit
                  ? "bg-muted text-muted-foreground cursor-not-allowed border border-border"
                  : "bg-primary text-primary-foreground hover:opacity-90"
              )}
            >
              <ShieldCheck size={14} />
              {submitting ? "Executing..." : "Execute Withdrawal"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}