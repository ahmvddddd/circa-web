// src/components/withdrawals/WithdrawalRequestDialog.tsx
"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { X, Info, Send, Wallet, User, ChevronDown, Check } from "lucide-react";
import { banks } from "@/lib/banks";
import { ApiError } from "@/lib/api/error-handler";
import { useAuth } from "@/lib/hooks/useAuth";
import { useGroupAccess } from "@/lib/hooks/useGroupAccess";
import { withdrawalsService } from "@/lib/services/withdrawalsService";
import {
  CreateWithdrawalRequestPayload,
  Withdrawal,
} from "@/types/withdrawals";

interface WithdrawalRequestDialogProps {
  isOpen: boolean;
  groupId: string;
  availableBalanceKobo?: number | null;
  onClose: () => void;
  onSuccess?: (createdWithdrawal?: Withdrawal) => Promise<void> | void;
}

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 2,
  }).format(amount);

export default function WithdrawalRequestDialog({
  isOpen,
  groupId,
  availableBalanceKobo = null,
  onClose,
  onSuccess,
}: WithdrawalRequestDialogProps) {
  const router = useRouter();
  const { isInitialized, isAuthenticated, initializationError } = useAuth();
  const {
    isLoading: isAccessLoading,
    isNotMember,
    canReviewWithdrawal,
    status: accessStatus,
  } = useGroupAccess(isOpen && isInitialized && isAuthenticated ? groupId : null);

  const [amountInput, setAmountInput] = useState<string>("");
  const [beneficiaryName, setBeneficiaryName] = useState<string>("");
  const [bankName, setBankName] = useState<string>("");
  const [accountNumber, setAccountNumber] = useState<string>("");
  const [reason, setReason] = useState<string>("");

  const [isBankDropdownOpen, setIsBankDropdownOpen] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  const submitSeqRef = useRef<number>(0);
  const bankDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setAmountInput("");
      setBeneficiaryName("");
      setBankName("");
      setAccountNumber("");
      setReason("");
      setIsBankDropdownOpen(false);
      setFormError(null);
      setSubmitting(false);
    } else {
      submitSeqRef.current++;
      setIsBankDropdownOpen(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isBankDropdownOpen) return;

    const handleOutsideClick = (event: MouseEvent) => {
      if (
        bankDropdownRef.current &&
        !bankDropdownRef.current.contains(event.target as Node)
      ) {
        setIsBankDropdownOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsBankDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isBankDropdownOpen]);

  const isCheckingAccess =
    !isInitialized || isAccessLoading || accessStatus === "idle";

  const hasAdminAccess =
    isInitialized &&
    isAuthenticated &&
    !initializationError &&
    !isNotMember &&
    accessStatus === "success" &&
    canReviewWithdrawal;

  const parsedBalanceNaira =
    typeof availableBalanceKobo === "number" && !Number.isNaN(availableBalanceKobo)
      ? Math.max(0, availableBalanceKobo / 100)
      : null;

  const handleSubmit = useCallback(
    async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (submitting || !isInitialized) return;

      if (!isAuthenticated || initializationError) {
        onClose();
        router.push("/login");
        return;
      }

      if (!hasAdminAccess) {
        setFormError(
          "Access denied. Only group owners or treasurers can submit withdrawal requests."
        );
        return;
      }

      const trimmedGroupId = groupId.trim();
      const numericAmount = Number(amountInput);
      const trimmedBeneficiaryName = beneficiaryName.trim();
      const trimmedBankName = bankName.trim();
      const trimmedAccountNumber = accountNumber.trim();
      const trimmedReason = reason.trim();

      if (!trimmedGroupId) {
        setFormError("Group ID is missing.");
        return;
      }

      if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
        setFormError("Please enter a valid withdrawal amount greater than zero.");
        return;
      }

      const amountKobo = Math.round(numericAmount * 100);
      if (amountKobo <= 0) {
        setFormError("Amount must be greater than zero.");
        return;
      }

      if (
        typeof availableBalanceKobo === "number" &&
        !Number.isNaN(availableBalanceKobo) &&
        amountKobo > availableBalanceKobo
      ) {
        setFormError("Insufficient balance for this withdrawal amount.");
        return;
      }

      if (!trimmedBeneficiaryName) {
        setFormError("Beneficiary name is required.");
        return;
      }

      if (!trimmedBankName) {
        setFormError("Please select a bank name.");
        return;
      }

      if (!/^\d{10}$/.test(trimmedAccountNumber)) {
        setFormError("Account number must be exactly 10 digits.");
        return;
      }

      if (trimmedReason.length > 255) {
        setFormError("Reason cannot exceed 255 characters.");
        return;
      }

      const payload: CreateWithdrawalRequestPayload = {
        groupId: trimmedGroupId,
        amount: Number(numericAmount.toFixed(2)),
        beneficiary: {
          name: trimmedBeneficiaryName,
          bank_name: trimmedBankName,
          account_number: trimmedAccountNumber,
        },
        reason: trimmedReason || null,
      };

      const currentSeq = ++submitSeqRef.current;
      setSubmitting(true);
      setFormError(null);

      try {
        const res = await withdrawalsService.createWithdrawalRequest(payload);

        if (currentSeq !== submitSeqRef.current) return;

        if (onSuccess) {
          await onSuccess(res.withdrawal);
          if (currentSeq !== submitSeqRef.current) return;
        }

        onClose();
      } catch (err: unknown) {
        if (currentSeq !== submitSeqRef.current) return;
        if ((err as { isSuperseded?: boolean })?.isSuperseded) return;

        if (err instanceof ApiError) {
          if (err.status === 401) {
            onClose();
            router.push(`/login?next=/groups/${groupId}/withdrawals`);
            return;
          }
          setFormError(err.message || "Failed to submit withdrawal request.");
          return;
        }

        setFormError(
          "An unexpected error occurred while submitting the withdrawal request."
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
      hasAdminAccess,
      groupId,
      amountInput,
      beneficiaryName,
      bankName,
      accountNumber,
      reason,
      availableBalanceKobo,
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
      aria-labelledby="withdrawal-request-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 py-6 overflow-y-auto"
    >
      <div className="w-full max-w-4xl rounded-xl border border-border bg-background overflow-visible shadow-lg my-auto">
        {/* Dialog Header */}
        <div className="rounded-t-xl border-b border-border bg-muted/40 px-5 py-3.5 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Withdrawal Request
            </p>
            <h2
              id="withdrawal-request-dialog-title"
              className="text-sm font-bold text-foreground"
            >
              Request Withdrawal
            </h2>
            <p className="text-[11px] text-muted-foreground">
              Submit a withdrawal request for admin approval
            </p>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
          >
            <X size={16} />
          </button>
        </div>

        {/* Dialog Body */}
        <form onSubmit={handleSubmit} className="p-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* LEFT FORM */}
            <div className="lg:col-span-8 flex flex-col gap-4 order-2 lg:order-1">
              {/* Amount */}
              <section className="rounded-xl border border-border bg-muted p-4">
                <h3 className="flex items-center gap-2 text-xs font-bold text-foreground mb-3.5">
                  <Wallet size={16} className="text-primary" />
                  Withdrawal Amount
                </h3>

                <label className="flex flex-col gap-2">
                  <span className="text-[10px] font-medium text-muted-foreground">
                    Amount to withdraw (NGN)
                  </span>

                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    placeholder="0.00"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    disabled={submitting}
                    className="h-8 rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  />

                  <p className="text-[10px] text-muted-foreground">
                    Daily limit: {formatCurrency(5_000_000)}
                  </p>
                </label>
              </section>

              {/* Beneficiary */}
              <section className="rounded-xl border border-border bg-muted p-4">
                <h3 className="flex items-center gap-2 text-xs font-bold text-foreground mb-3.5">
                  <User size={16} className="text-primary" />
                  Beneficiary Details
                </h3>

                <div className="flex flex-col gap-4">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[10px] font-medium text-muted-foreground">
                      Beneficiary Name
                    </span>
                    <input
                      type="text"
                      placeholder="e.g. Jane Doe"
                      value={beneficiaryName}
                      onChange={(e) => setBeneficiaryName(e.target.value)}
                      disabled={submitting}
                      className="h-8 rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </label>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div ref={bankDropdownRef} className="relative flex flex-col gap-1.5">
                      <span className="text-[10px] font-medium text-muted-foreground">
                        Bank Name
                      </span>
                      <button
                        type="button"
                        disabled={submitting}
                        aria-haspopup="listbox"
                        aria-expanded={isBankDropdownOpen}
                        onClick={() => setIsBankDropdownOpen((prev) => !prev)}
                        className="h-8 w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground flex items-center justify-between focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
                      >
                        <span
                          className={clsx(
                            "truncate",
                            !bankName && "text-muted-foreground"
                          )}
                        >
                          {bankName || "Select bank"}
                        </span>
                        <ChevronDown
                          size={14}
                          className={clsx(
                            "text-muted-foreground transition-transform shrink-0 ml-2",
                            isBankDropdownOpen && "rotate-180"
                          )}
                        />
                      </button>

                      {isBankDropdownOpen && (
                        <div
                          role="listbox"
                          className="absolute left-0 right-0 top-full z-30 mt-1 rounded-xl border border-border bg-background p-1 shadow-lg max-h-48 overflow-y-auto"
                        >
                          {banks.map((bank) => {
                            const isSelected = bank === bankName;
                            return (
                              <button
                                key={bank}
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                onClick={() => {
                                  setBankName(bank);
                                  setIsBankDropdownOpen(false);
                                }}
                                className={clsx(
                                  "w-full rounded-lg px-2.5 py-1.5 text-left text-xs flex items-center justify-between transition-colors",
                                  isSelected
                                    ? "bg-muted font-semibold text-foreground"
                                    : "text-foreground hover:bg-muted/60"
                                )}
                              >
                                <span className="truncate">{bank}</span>
                                {isSelected && (
                                  <Check
                                    size={14}
                                    className="text-primary shrink-0 ml-2"
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <label className="flex flex-col gap-1.5">
                      <span className="text-[10px] font-medium text-muted-foreground">
                        Account Number
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={10}
                        placeholder="0123456789"
                        value={accountNumber}
                        onChange={(e) =>
                          setAccountNumber(e.target.value.replace(/\D/g, ""))
                        }
                        disabled={submitting}
                        className="h-8 rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                      <span className="text-[10px] text-muted-foreground">
                        10 digits
                      </span>
                    </label>
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-[10px] font-medium text-muted-foreground">
                      Reason for Withdrawal (Optional)
                    </span>
                    <textarea
                      placeholder="Briefly describe the purpose of this withdrawal..."
                      rows={3}
                      maxLength={255}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      disabled={submitting}
                      className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </label>
                </div>
              </section>
            </div>

            {/* RIGHT SIDEBAR */}
            <div className="lg:col-span-4 flex flex-col gap-4 order-1 lg:order-2">
              {parsedBalanceNaira !== null && (
                <div className="rounded-xl border border-border bg-muted p-4">
                  <p className="text-[10px] font-medium text-muted-foreground">
                    Available Balance
                  </p>
                  <p className="text-xl font-bold text-foreground mt-0.5">
                    {formatCurrency(parsedBalanceNaira)}
                  </p>
                  <div className="h-px bg-border my-3" />
                  <p className="text-[10px] text-muted-foreground">
                    Request status starts as <span className="font-semibold text-foreground">PENDING</span> until required approvals are reached.
                  </p>
                </div>
              )}

              <div className="rounded-xl border border-border bg-muted p-4">
                <h4 className="flex items-center gap-2 text-xs font-bold mb-2 text-foreground">
                  <Info size={15} className="text-primary shrink-0" />
                  Important Note
                </h4>
                <p className="text-[10px] text-muted-foreground leading-relaxed">
                  Withdrawals are processed within 24 hours on business days. Ensure
                  all beneficiary details are correct to avoid delays.
                </p>
              </div>
            </div>
          </div>

          {isCheckingAccess && (
            <p className="mt-4 text-xs text-muted-foreground">
              Verifying group membership and admin permissions...
            </p>
          )}

          {!isCheckingAccess && !hasAdminAccess && (
            <div className="mt-4 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              Only group owners or treasurers can submit withdrawal requests.
            </div>
          )}

          {formError && (
            <div className="mt-4 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {formError}
            </div>
          )}

          {/* Actions */}
          <div className="mt-5 pt-4 border-t border-border flex justify-end gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-5 py-2.5 rounded-lg border border-border bg-background text-xs font-bold text-foreground hover:bg-muted transition disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting || isCheckingAccess || !hasAdminAccess}
              className={clsx(
                "flex items-center gap-2 px-6 py-2.5 rounded-lg text-xs font-bold transition",
                submitting || isCheckingAccess || !hasAdminAccess
                  ? "bg-muted text-muted-foreground cursor-not-allowed border border-border"
                  : "bg-primary text-primary-foreground hover:bg-primary/90"
              )}
            >
              {submitting ? "Submitting..." : "Submit Request"}
              <Send size={14} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}