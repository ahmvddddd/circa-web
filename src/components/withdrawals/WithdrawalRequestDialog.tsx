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

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value.replace(/,/g, "");
    if (/^\d*(\.\d{0,2})?$/.test(next)) {
      setAmountInput(next);
    }
  };

  const handleSubmit = useCallback(
    async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (submitting || !isInitialized) return;

      if (!isAuthenticated || initializationError) {
        onClose();
        router.push(`/login?next=/groups/${groupId}`);
        return;
      }

      if (!hasAdminAccess) {
        setFormError(
          "Access denied. Only group owners or treasurers can submit withdrawal requests."
        );
        return;
      }

      const trimmedGroupId = groupId.trim();
      const trimmedAmount = amountInput.replace(/,/g, "").trim();
      const numericAmount =
        trimmedAmount !== "" && !Number.isNaN(Number(trimmedAmount))
          ? Number(trimmedAmount)
          : NaN;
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
        setFormError("Withdrawal amount must be greater than zero.");
        return;
      }

      if (
        typeof availableBalanceKobo === "number" &&
        !Number.isNaN(availableBalanceKobo) &&
        amountKobo > availableBalanceKobo
      ) {
        setFormError("Withdrawal amount cannot be greater than the account balance.");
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
            router.push(`/login?next=/groups/${groupId}`);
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 py-4 overflow-hidden"
    >
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-xl border border-border bg-surface shadow-lg overflow-hidden">
        {/* Dialog Header */}
        <div className="shrink-0 border-b border-border bg-muted/40 px-4 py-2.5 flex items-center justify-between">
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
        <form
          onSubmit={handleSubmit}
          className="flex-1 min-h-0 flex flex-col overflow-hidden"
        >
          <div className="flex-1 min-h-0 overflow-y-auto p-4 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* LEFT FORM */}
              <div className="lg:col-span-8 flex flex-col gap-3 order-2 lg:order-1">
                {/* Amount */}
                <section className="rounded-xl border border-border bg-muted p-3.5">
                  <h3 className="flex items-center gap-2 text-xs font-bold text-foreground mb-2.5">
                    <Wallet size={15} className="text-primary" />
                    Withdrawal Amount
                  </h3>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-[10px] font-medium text-muted-foreground">
                      Amount to withdraw (NGN)
                    </span>

                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="0.00"
                      value={amountInput}
                      onChange={handleAmountChange}
                      disabled={submitting}
                      className="h-8 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                    />

                    {parsedBalanceNaira !== null && (
                      <p className="text-[10px] text-muted-foreground">
                        Available: {formatCurrency(parsedBalanceNaira)}
                      </p>
                    )}
                  </label>
                </section>

                {/* Beneficiary */}
                <section className="rounded-xl border border-border bg-muted p-3.5">
                  <h3 className="flex items-center gap-2 text-xs font-bold text-foreground mb-2.5">
                    <User size={15} className="text-primary" />
                    Beneficiary Details
                  </h3>

                  <div className="flex flex-col gap-3">
                    <label className="flex flex-col gap-1">
                      <span className="text-[10px] font-medium text-muted-foreground">
                        Beneficiary Name
                      </span>
                      <input
                        type="text"
                        placeholder="e.g. Jane Doe"
                        value={beneficiaryName}
                        onChange={(e) => setBeneficiaryName(e.target.value)}
                        disabled={submitting}
                        className="h-8 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </label>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div
                        ref={bankDropdownRef}
                        className="relative flex flex-col gap-1"
                      >
                        <span className="text-[10px] font-medium text-muted-foreground">
                          Bank Name
                        </span>
                        <button
                          type="button"
                          disabled={submitting}
                          aria-haspopup="listbox"
                          aria-expanded={isBankDropdownOpen}
                          onClick={() => setIsBankDropdownOpen((prev) => !prev)}
                          className="h-8 w-full rounded-md border border-border bg-background px-3 text-xs font-semibold text-foreground flex items-center justify-between hover:bg-muted focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
                        >
                          <span
                            className={clsx(
                              "truncate",
                              !bankName && "text-muted-foreground font-medium"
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
                            className="fixed z-50 mt-1 rounded-md border border-border bg-surface p-1 shadow-lg max-h-44 overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
                            style={{
                              top: bankDropdownRef.current
                                ? bankDropdownRef.current.getBoundingClientRect().bottom + 4
                                : undefined,
                              left: bankDropdownRef.current
                                ? bankDropdownRef.current.getBoundingClientRect().left
                                : undefined,
                              width: bankDropdownRef.current
                                ? bankDropdownRef.current.getBoundingClientRect().width
                                : undefined,
                            }}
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
                                    "w-full rounded-md px-2.5 py-1.5 text-left text-xs flex items-center justify-between transition-colors",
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

                      <label className="flex flex-col gap-1">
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
                          className="h-8 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                        <span className="text-[10px] text-muted-foreground">
                          10 digits
                        </span>
                      </label>
                    </div>

                    <label className="flex flex-col gap-1">
                      <span className="text-[10px] font-medium text-muted-foreground">
                        Reason for Withdrawal (Optional)
                      </span>
                      <textarea
                        placeholder="Briefly describe the purpose of this withdrawal..."
                        rows={2}
                        maxLength={255}
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        disabled={submitting}
                        className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </label>
                  </div>
                </section>
              </div>

              {/* RIGHT SIDEBAR */}
              <div className="lg:col-span-4 flex flex-col gap-3 order-1 lg:order-2">
                {parsedBalanceNaira !== null && (
                  <div className="rounded-xl border border-border bg-muted p-3.5">
                    <p className="text-[10px] font-medium text-muted-foreground">
                      Available Balance
                    </p>
                    <p className="text-lg font-bold text-foreground mt-0.5">
                      {formatCurrency(parsedBalanceNaira)}
                    </p>
                    <div className="h-px bg-border my-2.5" />
                    <p className="text-[10px] text-muted-foreground">
                      Request status starts as{" "}
                      <span className="font-semibold text-foreground">
                        PENDING
                      </span>{" "}
                      until required approvals are reached.
                    </p>
                  </div>
                )}

                <div className="rounded-xl border border-border bg-muted p-3.5">
                  <h4 className="flex items-center gap-2 text-xs font-bold mb-1.5 text-foreground">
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
              <p className="mt-3 text-xs text-muted-foreground">
                Verifying group membership and admin permissions...
              </p>
            )}

            {!isCheckingAccess && !hasAdminAccess && (
              <div className="mt-3 rounded-lg border border-red-500/50 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
                Only group owners or treasurers can submit withdrawal requests.
              </div>
            )}

            {formError && (
              <div className="mt-3 rounded-lg border border-red-500/50 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
                {formError}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="shrink-0 border-t border-border bg-muted/40 px-4 py-2.5 flex justify-end gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="h-8 px-3 rounded-md border border-border bg-background text-xs font-semibold text-foreground hover:bg-muted transition disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting || isCheckingAccess || !hasAdminAccess}
              className={clsx(
                "h-8 px-4 rounded-md text-xs font-semibold flex items-center gap-2 transition",
                submitting || isCheckingAccess || !hasAdminAccess
                  ? "bg-muted text-muted-foreground cursor-not-allowed border border-border"
                  : "bg-primary text-primary-foreground hover:opacity-90"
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