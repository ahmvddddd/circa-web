// src/app/groups/[groupId]/deposits/page.tsx
"use client";

import { useParams, useRouter } from "next/navigation";
import { useState, useEffect, useCallback, useRef } from "react";
import AppShell from "@/components/layout/AppShell";
import CreateAccountDialog from "@/components/deposit/CreateAccountDialog";
import { Copy, Check } from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/lib/hooks/useAuth";
import { useGroupAccess } from "@/lib/hooks/useGroupAccess";
import { transactionService } from "@/lib/services/transactionService";
import { ApiError } from "@/lib/api/error-handler";
import { GroupDepositAccount } from "@/types/transaction";

type DepositPageError = "UNAUTHENTICATED" | "NOT_MEMBER" | "FAILED" | null;

const InfoRow = ({
  label,
  value,
}: {
  label: string;
  value: string;
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3">
      <div>
        <p className="text-[10px] font-medium text-gray-500">{label}</p>
        <p className="text-xs font-semibold text-gray-900 dark:text-white">
          {value}
        </p>
      </div>

      <button
        type="button"
        onClick={handleCopy}
        className="text-gray-400 hover:text-gray-600 transition"
        title="Copy"
      >
        {copied ? <Check size={14} /> : <Copy size={14} />}
      </button>
    </div>
  );
};

export default function GroupDepositPage() {
  const params = useParams();
  const router = useRouter();
  const groupId = (params?.groupId as string) ?? "";

  const { isInitialized, isAuthenticated, initializationError } = useAuth();
  const {
    isLoading: isAccessLoading,
    isNotMember,
    isOwner,
    canViewResources,
    status: accessStatus,
  } = useGroupAccess(isInitialized && isAuthenticated ? groupId : null);

  const [groupAccount, setGroupAccount] = useState<GroupDepositAccount | null>(null);
  const [loadingAccount, setLoadingAccount] = useState<boolean>(true);
  const [pageError, setPageError] = useState<DepositPageError>(null);
  const [accountErrorMessage, setAccountErrorMessage] = useState<string | null>(null);
  const [isCreateAccountOpen, setIsCreateAccountOpen] = useState<boolean>(false);

  const [loadingToken, setLoadingToken] = useState<boolean>(false);
  const [trackingToken, setTrackingToken] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [tokenError, setTokenError] = useState<string | null>(null);

  const requestSeqRef = useRef<number>(0);

  const fetchDepositAccount = useCallback(async () => {
    if (!groupId) return;

    const currentSeq = ++requestSeqRef.current;
    setLoadingAccount(true);
    setPageError(null);
    setAccountErrorMessage(null);

    try {
      const account = await transactionService.getGroupDepositAccount(groupId);
      if (currentSeq !== requestSeqRef.current) return;
      setGroupAccount(account);
    } catch (err: unknown) {
      if (currentSeq !== requestSeqRef.current) return;
      if ((err as { isSuperseded?: boolean })?.isSuperseded) return;

      if (err instanceof ApiError) {
        if (err.status === 401) {
          setPageError("UNAUTHENTICATED");
          return;
        }
        if (err.status === 403) {
          setPageError("NOT_MEMBER");
          return;
        }
        setAccountErrorMessage(err.message || "Failed to load deposit account");
        setPageError("FAILED");
        return;
      }

      setAccountErrorMessage("Unable to fetch deposit account");
      setPageError("FAILED");
    } finally {
      if (currentSeq === requestSeqRef.current) {
        setLoadingAccount(false);
      }
    }
  }, [groupId]);

  useEffect(() => {
    if (!isInitialized) {
      requestSeqRef.current++;
      if (initializationError) {
        setLoadingAccount(false);
        setAccountErrorMessage("Failed to initialize session.");
        setPageError("FAILED");
      }
      return;
    }

    if (!isAuthenticated) {
      requestSeqRef.current++;
      setLoadingAccount(false);
      setPageError("UNAUTHENTICATED");
      return;
    }

    if (isAccessLoading || accessStatus === "idle") {
      return;
    }

    if (isNotMember || accessStatus === "not_member") {
      requestSeqRef.current++;
      setLoadingAccount(false);
      setPageError("NOT_MEMBER");
      return;
    }

    if (accessStatus === "error" || !canViewResources) {
      requestSeqRef.current++;
      setLoadingAccount(false);
      setAccountErrorMessage("Unable to verify group membership.");
      setPageError("FAILED");
      return;
    }

    fetchDepositAccount();

    return () => {
      requestSeqRef.current++;
    };
  }, [
    isInitialized,
    isAuthenticated,
    initializationError,
    isAccessLoading,
    accessStatus,
    isNotMember,
    canViewResources,
    fetchDepositAccount,
  ]);

  useEffect(() => {
    if (pageError === "UNAUTHENTICATED") {
      router.push(`/login?next=/groups/${groupId}/deposits`);
      return;
    }

    if (pageError === "NOT_MEMBER" && isAuthenticated) {
      router.push("/groups");
    }
  }, [pageError, isAuthenticated, groupId, router]);

  if (!isInitialized || isAccessLoading || loadingAccount) {
    return (
      <AppShell title="Loading..." subtitle="Group Deposit Account">
        <p className="text-xs text-gray-500">Fetching deposit details...</p>
      </AppShell>
    );
  }

  if (pageError === "UNAUTHENTICATED") {
    return (
      <AppShell title="Authentication Required" subtitle="Redirecting to login...">
        <p className="text-xs text-gray-500">Redirecting to sign in...</p>
      </AppShell>
    );
  }

  if (pageError === "NOT_MEMBER") {
    return (
      <AppShell title="Access Denied" subtitle="Group Membership Required">
        <div className="rounded-xl border border-border bg-muted p-6 space-y-2">
          <p className="text-xs font-semibold text-red-500">
            You do not belong to this group.
          </p>
          <p className="text-xs text-gray-500">
            Redirecting you to your groups page...
          </p>
        </div>
      </AppShell>
    );
  }

  if (pageError === "FAILED") {
    return (
      <AppShell title="Deposit Account Unavailable" subtitle="">
        <p className="text-red-500 text-xs">
          {accountErrorMessage || "Failed to load deposit account"}
        </p>
      </AppShell>
    );
  }

  const hasAccount = Boolean(groupAccount && groupAccount.account_number);

  if (!hasAccount && isOwner) {
    return (
      <AppShell
        title="Create Deposit Account"
        subtitle="Set up a funding account for this group"
      >
        <div className="flex min-h-[55vh] items-center justify-center px-2 sm:px-4">
          <section className="w-full max-w-xl rounded-xl border border-border bg-muted p-6 sm:p-8 text-center flex flex-col items-center justify-between gap-6">
            <div className="space-y-2.5">
              <p className="text-xl sm:text-2xl font-bold text-foreground">
                No deposit account yet
              </p>
              <p className="text-sm sm:text-base text-muted-foreground max-w-md mx-auto">
                As the group owner, set up a deposit account so members can fund
                this group via bank transfer and generate tracking tokens.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsCreateAccountOpen(true)}
              className="w-full sm:w-auto min-w-[200px] h-11 px-7 rounded-lg bg-primary text-primary-foreground text-sm sm:text-base font-bold hover:opacity-90 transition active:scale-[0.99]"
            >
              Create Account
            </button>
          </section>
        </div>

        <CreateAccountDialog
          isOpen={isCreateAccountOpen}
          groupId={groupId}
          onClose={() => setIsCreateAccountOpen(false)}
          onSuccess={fetchDepositAccount}
        />
      </AppShell>
    );
  }

  if (!hasAccount) {
    return (
      <AppShell
        title="Group Deposits"
        subtitle="Deposit Account Status"
      >
        <div className="flex min-h-[55vh] items-center justify-center px-2 sm:px-4">
          <section className="w-full max-w-xl rounded-xl border border-border bg-muted p-6 sm:p-8 text-center space-y-2.5">
            <p className="text-xl sm:text-2xl font-extrabold text-foreground">
              No deposit account yet
            </p>
            <p className="text-sm sm:text-base text-muted-foreground max-w-md mx-auto">
              This group does not have a deposit account yet. Please check back
              once the group owner configures one.
            </p>
          </section>
        </div>
      </AppShell>
    );
  }

  const accountNumber = groupAccount?.account_number ?? "Not available yet";
  const bankName = groupAccount?.bank_name ?? "—";
  const accountName = groupAccount?.group_name
    ? `Circa - ${groupAccount.group_name}`
    : "—";

  const handleCopyToken = async () => {
    if (!trackingToken) return;

    try {
      await navigator.clipboard.writeText(trackingToken);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  const handleStartTracking = async () => {
    if (!groupAccount || loadingToken) return;

    setLoadingToken(true);
    setTokenError(null);

    try {
      const data = await transactionService.initDepositTracking(groupId, {
        account_number: groupAccount.account_number,
        account_name: accountName,
        bank_name: bankName,
      });

      if (!data?.public_read_token) {
        setTokenError("Failed to generate tracking token. Please try again.");
        return;
      }

      setTrackingToken(data.public_read_token);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        router.push(`/login?next=/groups/${groupId}/deposits`);
        return;
      }
      setTokenError("Failed to generate tracking token. Please try again.");
    } finally {
      setLoadingToken(false);
    }
  };

  return (
    <AppShell
      title={`Deposit to ${groupAccount?.group_name}`}
      subtitle="Fund the group via bank transfer"
    >
      <section className="mb-8">
        <div className="rounded-xl border border-border bg-muted p-6">
          <p className="text-[10px] text-gray-500">Group Name</p>
          <p className="text-xl">{groupAccount?.group_name}</p>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-muted p-6 w-full">
        <h3 className="text-sm font-semibold mb-4">
          Bank Transfer Details
        </h3>

        <div className="space-y-3">
          <InfoRow label="Bank Name" value={bankName} />
          <InfoRow label="Account Number" value={accountNumber} />
          <InfoRow label="Account Name" value={accountName} />
        </div>

        <div className="mt-4 text-[10px] text-gray-500 space-y-1">
          <p>• Transfer from any Nigerian bank or fintech app</p>
          <p>• Use your group name as narration</p>
          <p>• Funds reflect instantly after successful transfer</p>
        </div>
      </section>

      {trackingToken && (
        <section className="mt-8">
          <div className="rounded-xl border border-border bg-background p-6">
            <p className="text-xs font-semibold mb-2">
              Your tracking token
            </p>

            <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3">
              <p className="text-xs font-mono truncate">
                {trackingToken}
              </p>

              <button
                type="button"
                onClick={handleCopyToken}
                className="text-gray-400 hover:text-gray-600 transition"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
              </button>
            </div>

            <p className="mt-3 text-[10px] text-gray-500">
              Keep this safe. You’ll need it to track your deposit later.
            </p>

            <div className="mt-4">
              <Link
                href={`/deposit/tracking?token=${trackingToken}`}
                className="text-xs font-medium text-primary hover:underline"
              >
                Open in Deposit Tracking
              </Link>
            </div>
          </div>
        </section>
      )}

      {!trackingToken && (
        <div className="mt-10 flex flex-col items-center">
          {tokenError && (
            <p className="mb-4 text-xs text-red-500 text-center">
              {tokenError}
            </p>
          )}

          <button
            type="button"
            onClick={handleStartTracking}
            disabled={loadingToken || !groupAccount}
            className="inline-flex w-full sm:w-auto items-center justify-center rounded-lg bg-primary px-6 py-2 text-xs font-bold text-white hover:bg-primary/90 transition disabled:opacity-60"
          >
            {loadingToken
              ? "Generating tracking token..."
              : "Generate Tracking Token"}
          </button>
        </div>
      )}
    </AppShell>
  );
}