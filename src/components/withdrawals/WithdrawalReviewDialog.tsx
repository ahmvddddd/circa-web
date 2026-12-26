// src/components/withdrawals/WithdrawalReviewDialog.tsx
"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { X } from "lucide-react";
import { ApiError } from "@/lib/api/error-handler";
import { useAuth } from "@/lib/hooks/useAuth";
import { useGroupAccess } from "@/lib/hooks/useGroupAccess";
import { withdrawalActionsService } from "@/lib/services/withdrawalActionsService";
import {
  ApprovalHistoryItem,
  BeneficiaryObject,
  Withdrawal,
  WithdrawalApprovals,
} from "@/types/withdrawals";

export type ReviewActionType = "approve" | "decline";

interface WithdrawalReviewDialogProps {
  isOpen: boolean;
  actionType: ReviewActionType | null;
  groupId: string;
  withdrawal: Withdrawal;
  onClose: () => void;
  onSuccess: () => Promise<void> | void;
}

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

function isApprovalHistoryArray(
  approvals: Withdrawal["approvals"]
): approvals is ApprovalHistoryItem[] {
  return Array.isArray(approvals);
}

function resolveApprovalCounts(withdrawal: Withdrawal): {
  current: number;
  total: number;
} {
  const approvals = withdrawal.approvals;

  if (approvals && !isApprovalHistoryArray(approvals)) {
    const structured: WithdrawalApprovals = approvals;
    return {
      current:
        typeof structured.current === "number"
          ? structured.current
          : typeof withdrawal.approvals_count === "number"
          ? withdrawal.approvals_count
          : 0,
      total:
        typeof structured.total === "number"
          ? structured.total
          : typeof withdrawal.approvals_required === "number"
          ? withdrawal.approvals_required
          : 1,
    };
  }

  const current =
    typeof withdrawal.approvals_count === "number"
      ? withdrawal.approvals_count
      : Array.isArray(approvals)
      ? approvals.length
      : 0;

  const total =
    typeof withdrawal.approvals_required === "number"
      ? withdrawal.approvals_required
      : 1;

  return { current, total };
}

export default function WithdrawalReviewDialog({
  isOpen,
  actionType,
  groupId,
  withdrawal,
  onClose,
  onSuccess,
}: WithdrawalReviewDialogProps) {
  const router = useRouter();
  const { isInitialized, isAuthenticated, initializationError } = useAuth();

  const {
    isLoading: isAccessLoading,
    isNotMember,
    canViewResources,
    canReviewWithdrawal,
    status: accessStatus,
  } = useGroupAccess(
    isOpen && isInitialized && isAuthenticated ? groupId : null
  );

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const submitSeqRef = useRef<number>(0);

  useEffect(() => {
    if (isOpen) {
      setActionError(null);
      setSubmitting(false);
    } else {
      submitSeqRef.current++;
    }
  }, [isOpen, actionType]);

  const isCheckingAccess =
    !isInitialized || isAccessLoading || accessStatus === "idle";

  const hasAuthorizedAccess =
    isInitialized &&
    isAuthenticated &&
    !initializationError &&
    !isNotMember &&
    accessStatus === "success" &&
    canViewResources &&
    canReviewWithdrawal;

  const canBackendApprove = withdrawal.user_permissions?.can_approve ?? false;
  const isActionAllowed =
    hasAuthorizedAccess && (actionType === "decline" || canBackendApprove);

  const handleConfirm = useCallback(async () => {
    if (!actionType || submitting) return;

    if (!isInitialized) return;

    if (!isAuthenticated) {
      onClose();
      router.push(
        `/login?next=/groups/${groupId}/withdrawals/${String(withdrawal.id)}`
      );
      return;
    }

    if (!hasAuthorizedAccess) {
      setActionError(
        "Access denied. Only group owners or treasurers can review withdrawals."
      );
      return;
    }

    if (actionType === "approve" && !canBackendApprove) {
      setActionError("You are not eligible to approve this withdrawal.");
      return;
    }

    const currentSeq = ++submitSeqRef.current;
    setSubmitting(true);
    setActionError(null);

    try {
      const withdrawalIdStr = String(withdrawal.id);
      if (actionType === "approve") {
        await withdrawalActionsService.approveWithdrawal(withdrawalIdStr);
      } else {
        await withdrawalActionsService.declineWithdrawal(withdrawalIdStr);
      }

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
          router.push(
            `/login?next=/groups/${groupId}/withdrawals/${String(withdrawal.id)}`
          );
          return;
        }
        setActionError(
          err.message ||
            (actionType === "approve"
              ? "Failed to approve withdrawal request."
              : "Failed to decline withdrawal request.")
        );
        return;
      }

      setActionError("An unexpected error occurred while processing your action.");
    } finally {
      if (currentSeq === submitSeqRef.current) {
        setSubmitting(false);
      }
    }
  }, [
    actionType,
    submitting,
    isInitialized,
    isAuthenticated,
    hasAuthorizedAccess,
    canBackendApprove,
    withdrawal.id,
    onSuccess,
    onClose,
    router,
    groupId,
  ]);

  if (!isOpen || !actionType) return null;

  const isApproveMode = actionType === "approve";
  const rawAmount =
    typeof withdrawal.amount_kobo === "number"
      ? withdrawal.amount_kobo / 100
      : typeof withdrawal.amount === "string"
      ? parseFloat(withdrawal.amount) || 0
      : withdrawal.amount || 0;

  const beneficiaryText = formatBeneficiary(withdrawal.beneficiary);
  const { current: approvalsCurrent, total: approvalsTotal } =
    resolveApprovalCounts(withdrawal);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="withdrawal-review-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 py-4 sm:px-6 sm:py-6 overflow-hidden"
    >
      <div className="w-full max-w-md sm:max-w-lg max-h-[88vh] flex flex-col rounded-xl border border-border bg-surface overflow-hidden shadow-lg">
        {/* Header */}
        <div className="shrink-0 border-b border-border bg-muted/40 px-4 py-3 sm:px-5 sm:py-3.5 flex items-start justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {isApproveMode ? "Approve Withdrawal" : "Decline Withdrawal"}
            </p>
            <h2
              id="withdrawal-review-dialog-title"
              className="text-sm sm:text-base font-bold text-foreground"
            >
              {isApproveMode
                ? "Confirm Withdrawal Approval"
                : "Confirm Withdrawal Decline"}
            </h2>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close dialog"
            className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition disabled:opacity-50"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-5 sm:py-5 space-y-4 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          <p className="text-xs sm:text-[13px] text-muted-foreground leading-relaxed">
            {isApproveMode
              ? "You are about to record your approval for this withdrawal request."
              : "You are about to decline this pending withdrawal request. This action updates the request status."}
          </p>

          <div className="rounded-xl border border-border bg-muted/40 p-3.5 sm:p-4 space-y-3 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <span className="text-muted-foreground">Amount</span>
              <span className="font-bold text-foreground sm:text-right">
                {formatCurrency(rawAmount)}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <span className="text-muted-foreground">Beneficiary</span>
              <span className="font-medium text-foreground sm:text-right break-words">
                {beneficiaryText}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <span className="text-muted-foreground">Approvals</span>
              <span className="font-medium text-foreground sm:text-right">
                {approvalsCurrent} / {approvalsTotal}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <span className="text-muted-foreground">Request ID</span>
              <span className="font-mono text-[11px] text-foreground sm:text-right break-all">
                #{String(withdrawal.id)}
              </span>
            </div>
          </div>

          {isCheckingAccess && (
            <p className="text-xs text-muted-foreground">
              Verifying group membership and admin permissions...
            </p>
          )}

          {!isCheckingAccess && !hasAuthorizedAccess && (
            <div className="rounded-lg border border-red-500/50 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-400 leading-relaxed">
              You do not have permission to review withdrawals for this group. Only
              owners and treasurers can perform this action.
            </div>
          )}

          {actionError && (
            <div className="rounded-lg border border-red-500/50 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-400 leading-relaxed">
              {actionError}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 border-t border-border bg-muted/40 px-4 py-3 sm:px-5 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="h-8 w-full sm:w-auto px-3.5 rounded-md border border-border bg-background text-xs font-semibold text-foreground hover:bg-muted transition disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={submitting || isCheckingAccess || !isActionAllowed}
            onClick={handleConfirm}
            className={clsx(
              "h-8 w-full sm:w-auto px-3.5 rounded-md text-xs font-semibold transition-opacity",
              submitting || isCheckingAccess || !isActionAllowed
                ? "bg-muted text-muted-foreground cursor-not-allowed border border-border"
                : isApproveMode
                ? "bg-primary text-primary-foreground hover:opacity-90"
                : "bg-destructive text-destructive-foreground hover:opacity-90"
            )}
          >
            {submitting
              ? isApproveMode
                ? "Approving..."
                : "Declining..."
              : isApproveMode
              ? "Confirm Approve"
              : "Confirm Decline"}
          </button>
        </div>
      </div>
    </div>
  );
}