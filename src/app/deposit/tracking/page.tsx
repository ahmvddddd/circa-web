// src/app/deposit/tracking/page.tsx
"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import AppShell from "@/components/layout/AppShell";
import {
  transactionService,
  TrackedDeposit,
  TrackedDepositStatus,
} from "@/lib/services/transactionService";

/* ---------------- Status Helpers ---------------- */
function StatusBadge({ status }: { status: TrackedDepositStatus }) {
  const base =
    "inline-flex items-center rounded-full px-3 py-1 text-[10px] font-semibold border";

  switch (status) {
    case "COMPLETED":
      return (
        <span
          className={`${base} border-green-500/70 bg-green-500/15 text-green-700 dark:text-green-400`}
        >
          Completed
        </span>
      );
    case "FAILED":
      return (
        <span
          className={`${base} border-red-500/70 bg-red-500/15 text-red-700 dark:text-red-400`}
        >
          Failed
        </span>
      );
    case "CANCELLED":
      return (
        <span
          className={`${base} border-red-500/70 bg-red-500/15 text-red-700 dark:text-red-400`}
        >
          Cancelled
        </span>
      );
    default:
      return (
        <span
          className={`${base} border-yellow-500/70 bg-yellow-500/15 text-yellow-700 dark:text-yellow-300`}
        >
          Pending
        </span>
      );
  }
}

function getStatusMessage(status: TrackedDepositStatus) {
  switch (status) {
    case "COMPLETED":
      return "We’ve confirmed this deposit in the group ledger.";
    case "FAILED":
      return "This deposit could not be completed.";
    case "CANCELLED":
      return "This deposit was cancelled.";
    default:
      return "We’re still waiting to match your transfer.";
  }
}

/* ---------------- Detail Row ---------------- */
function DetailRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <p className="text-[10px] text-gray-500">{label}</p>
      <p className="break-all text-xs font-semibold text-gray-900 dark:text-white sm:break-normal sm:text-right">
        {value}
      </p>
    </div>
  );
}

/* ---------------- Page ---------------- */
export default function GlobalDepositTrackingPage() {
  const searchParams = useSearchParams();
  const initialToken = searchParams.get("token") ?? "";
  const [token, setToken] = useState(initialToken);
  const [deposit, setDeposit] = useState<TrackedDeposit | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function resetTracking() {
    setDeposit(null);
    setToken("");
    setError(null);
  }

  async function handleTrack() {
    const trimmedToken = token.trim();
    if (!trimmedToken) return;

    setLoading(true);
    setError(null);
    setDeposit(null);

    try {
      const trackedDeposit = await transactionService.getDepositByToken(
        trimmedToken
      );
      setDeposit(trackedDeposit);
    } catch (err: unknown) {
      console.error("Deposit tracking error:", err);
      setError("Invalid or expired tracking token");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell
      title="Deposit Tracking"
      subtitle="Track a deposit using a public read token"
    >
      <div className="mx-auto w-full max-w-2xl px-2 sm:px-6">
        {/* ---------------- Input / Error ---------------- */}
        {!deposit && (
          <section className="mb-8">
            <div className="rounded-xl border border-border bg-muted p-4 sm:p-6">
              <label className="mb-4 block text-xs font-medium sm:mb-8">
                Public Read Token
              </label>

              <input
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Enter tracking token"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />

              {error && (
                <>
                  <p className="mt-2 text-[10px] text-red-500">{error}</p>

                  <button
                    type="button"
                    onClick={resetTracking}
                    className="mt-2 text-[10px] font-medium text-primary hover:underline"
                  >
                    Track another deposit
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={handleTrack}
                disabled={loading || !token.trim()}
                className="mx-auto mt-6 block w-full max-w-[160px] rounded-lg bg-primary px-6 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {loading ? "Tracking..." : "Track Deposit"}
              </button>
            </div>
          </section>
        )}

        {/* ---------------- Tracking UI ---------------- */}
        {deposit && (
          <>
            {/* Status Card */}
            <section className="mb-8">
              <div className="rounded-xl border border-border bg-muted p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold">Deposit Status</p>
                  <StatusBadge status={deposit.status} />
                </div>

                <p className="mt-4 text-xs text-gray-600 dark:text-gray-400">
                  {getStatusMessage(deposit.status)}
                </p>

                <div className="mt-4 space-y-1 text-[10px] text-gray-500">
                  <p>
                    Created: {new Date(deposit.created_at).toLocaleString()}
                  </p>

                  {deposit.status === "COMPLETED" && deposit.updated_at && (
                    <p>
                      Completed: {new Date(deposit.updated_at).toLocaleString()}
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* Deposit Details */}
            <section>
              <div className="rounded-xl border border-border bg-muted p-4 sm:p-6">
                <h3 className="mb-4 text-sm font-semibold">Deposit Details</h3>

                <div className="space-y-3">
                  <DetailRow label="Group Name" value={deposit.group_name} />
                  <DetailRow label="Account Name" value={deposit.account_name} />
                  <DetailRow label="Bank Name" value={deposit.bank_name} />
                  <DetailRow
                    label="Account Number"
                    value={deposit.account_number}
                  />
                </div>

                <button
                  type="button"
                  onClick={resetTracking}
                  className="mt-6 text-xs font-medium text-primary hover:underline"
                >
                  Track another deposit
                </button>
              </div>
            </section>

            {/* What Next */}
            {deposit.status === "PENDING" && (
              <section className="mt-6">
                <div className="rounded-lg border border-border bg-background p-4">
                  <p className="text-xs text-gray-600 dark:text-gray-400">
                    <strong>What next?</strong>
                    <br />
                    If you’ve already made the transfer, please wait a few moments
                    while we confirm it automatically.
                  </p>
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}