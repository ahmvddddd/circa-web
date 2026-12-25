// src/app/groups/[groupId]/page.tsx
"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import AppShell from "@/components/layout/AppShell";
import WithdrawalRequestDialog from "@/components/withdrawals/WithdrawalRequestDialog";
import { groupsService } from "@/lib/services/groupService";
import { apiClient } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { ApiError } from "@/lib/api/error-handler";
import { useAuth } from "@/lib/hooks/useAuth";
import { useGroupAccess } from "@/lib/hooks/useGroupAccess";
import {
  GroupDetailsSummary,
  GroupMemberItem,
  GroupActivityItem,
  DetailsPageError,
} from "@/types/groups";
import Link from "next/link";
import { PlusCircle } from "lucide-react";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5000";

export default function GroupDetailsPage() {
  const router = useRouter();
  const params = useParams<{ groupId: string }>();
  const groupId = params?.groupId ?? "";

  const { isInitialized, isAuthenticated, initializationError } = useAuth();
  const {
    isLoading: isAccessLoading,
    isNotMember,
    isMember,
    canCreateWithdrawal,
    status: accessStatus,
  } = useGroupAccess(isInitialized && isAuthenticated && groupId ? groupId : null);

  const [summary, setSummary] = useState<GroupDetailsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<DetailsPageError>(null);

  const [members, setMembers] = useState<GroupMemberItem[]>([]);
  const [membersLoading, setMembersLoading] = useState(true);

  const [activity, setActivity] = useState<GroupActivityItem[]>([]);
  const [activityLoading, setActivityLoading] = useState(true);

  const [isWithdrawalDialogOpen, setIsWithdrawalDialogOpen] = useState(false);

  const summarySeqRef = useRef(0);
  const activitySeqRef = useRef(0);

  const loadSummary = useCallback(async () => {
    if (!groupId) return;

    const currentSeq = ++summarySeqRef.current;
    setLoading(true);
    setError(null);

    try {
      const raw = await groupsService.getGroupDetails(groupId);
      if (currentSeq !== summarySeqRef.current) return;

      const record = raw as unknown as Partial<GroupDetailsSummary> & {
        id?: string;
        counts?: Partial<GroupDetailsSummary["counts"]>;
      };

      const normalized: GroupDetailsSummary = {
        group_id: record.group_id ?? record.id ?? groupId,
        name: record.name ?? "Group",
        description: record.description ?? null,
        approvals_required: Number(record.approvals_required ?? 1),
        balance_kobo: Number(record.balance_kobo ?? 0),
        counts: {
          members: Number(record.counts?.members ?? 0),
          deposits: Number(record.counts?.deposits ?? 0),
          pending_withdrawals: Number(record.counts?.pending_withdrawals ?? 0),
          approved_unpaid: Number(record.counts?.approved_unpaid ?? 0),
          paid: Number(record.counts?.paid ?? 0),
        },
      };

      setSummary(normalized);
    } catch (err: unknown) {
      if (currentSeq !== summarySeqRef.current) return;
      if ((err as { isSuperseded?: boolean })?.isSuperseded) return;

      if (err instanceof ApiError) {
        if (err.status === 401) {
          setError("UNAUTHENTICATED");
          return;
        }
        if (err.status === 403) {
          setError("FORBIDDEN");
          return;
        }
        if (err.status === 404) {
          setError("NOT_FOUND");
          return;
        }
      }
      setError("FAILED");
    } finally {
      if (currentSeq === summarySeqRef.current) {
        setLoading(false);
      }
    }
  }, [groupId]);

  const loadActivity = useCallback(async () => {
    if (!groupId) return;

    const currentSeq = ++activitySeqRef.current;
    setActivityLoading(true);

    try {
      const res = await apiClient(
        `${API_BASE_URL}/api/v1/groups/${groupId}/activity?limit=10`,
        { method: "GET" }
      );

      if (currentSeq !== activitySeqRef.current) return;

      const json = await res.json();
      if (currentSeq !== activitySeqRef.current) return;
      setActivity(json?.data ?? []);
    } catch {
      if (currentSeq !== activitySeqRef.current) return;
    } finally {
      if (currentSeq === activitySeqRef.current) {
        setActivityLoading(false);
      }
    }
  }, [groupId]);

  // ───────── Auth & Group Access Gate ─────────
  useEffect(() => {
    if (!groupId) return;

    if (!isInitialized) {
      summarySeqRef.current++;
      if (initializationError) {
        setLoading(false);
        setError("FAILED");
      }
      return;
    }

    if (!isAuthenticated) {
      summarySeqRef.current++;
      setLoading(false);
      setError("UNAUTHENTICATED");
      return;
    }

    if (isAccessLoading || accessStatus === "idle") {
      return;
    }

    if (isNotMember || accessStatus === "not_member" || !isMember) {
      summarySeqRef.current++;
      setLoading(false);
      setError("FORBIDDEN");
      return;
    }

    if (accessStatus === "error") {
      summarySeqRef.current++;
      setLoading(false);
      setError("FAILED");
      return;
    }

    loadSummary();

    return () => {
      summarySeqRef.current++;
    };
  }, [
    groupId,
    isInitialized,
    isAuthenticated,
    initializationError,
    isAccessLoading,
    accessStatus,
    isNotMember,
    isMember,
    loadSummary,
  ]);

  // ───────── Load members ─────────
  useEffect(() => {
    let active = true;

    async function loadMembers() {
      if (
        !groupId ||
        !isInitialized ||
        !isAuthenticated ||
        isAccessLoading ||
        !isMember
      ) {
        return;
      }

      setMembersLoading(true);

      try {
        const res = await apiClient(
          ENDPOINTS.GROUPS.MEMBERSHIP(groupId).replace("/members/me", "/members"),
          { method: "GET" }
        );

        if (!active) return;

        const json = await res.json();
        if (active) {
          setMembers(json?.members ?? []);
        }
      } catch {
        if (!active) return;
      } finally {
        if (active) setMembersLoading(false);
      }
    }

    loadMembers();

    return () => {
      active = false;
    };
  }, [groupId, isInitialized, isAuthenticated, isAccessLoading, isMember]);

  // ───────── Load recent activity ─────────
  useEffect(() => {
    if (
      !groupId ||
      !isInitialized ||
      !isAuthenticated ||
      isAccessLoading ||
      !isMember
    ) {
      return;
    }

    loadActivity();

    return () => {
      activitySeqRef.current++;
    };
  }, [groupId, isInitialized, isAuthenticated, isAccessLoading, isMember, loadActivity]);

  // ───────── Redirects for Unauthenticated & Non-Members ─────────
  useEffect(() => {
    if (!groupId) return;

    if (error === "UNAUTHENTICATED") {
      router.push(`/login?next=/groups/${groupId}`);
      return;
    }

    if (error === "FORBIDDEN" && isAuthenticated) {
      router.push("/groups");
    }
  }, [error, isAuthenticated, router, groupId]);

  const handleWithdrawalSuccess = useCallback(async () => {
    await Promise.all([loadSummary(), loadActivity()]);
  }, [loadSummary, loadActivity]);

  if (error === "UNAUTHENTICATED") {
    return (
      <AppShell title="Authentication required">
        <p className="text-xs text-gray-500">Redirecting to sign in…</p>
      </AppShell>
    );
  }

  if (error === "FORBIDDEN") {
    return (
      <AppShell title="Group access">
        <p className="text-xs text-gray-500">
          You are not a member of this group. Redirecting to your groups…
        </p>
      </AppShell>
    );
  }

  if (error === "NOT_FOUND") {
    return (
      <AppShell title="Group not found">
        <p className="text-xs text-gray-500">
          We could not find this group. The link may be invalid or the group may have been removed.
        </p>
      </AppShell>
    );
  }

  if (error === "FAILED") {
    return (
      <AppShell title="Group details">
        <p className="text-xs text-red-500">
          Failed to load group details. Please try again later.
        </p>
      </AppShell>
    );
  }

  if (!isInitialized || isAccessLoading || loading || !summary) {
    return (
      <AppShell title="Group details">
        <p className="text-xs text-gray-500">Loading group…</p>
      </AppShell>
    );
  }

  const balanceNaira = (summary.balance_kobo || 0) / 100;

  const subtitle = `${summary.counts.members} member${
    summary.counts.members === 1 ? "" : "s"
  } • ${summary.counts.deposits} deposit${
    summary.counts.deposits === 1 ? "" : "s"
  }`;

  return (
    <AppShell title={summary.name} subtitle={subtitle}>
      {/* Top summary */}
      <section className="mb-4 grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl border border-border bg-muted p-4 space-y-2">
          <h2 className="text-sm font-semibold">About this group</h2>
          {summary.description ? (
            <p className="text-xs text-gray-600 dark:text-gray-400">
              {summary.description}
            </p>
          ) : (
            <p className="text-xs text-gray-500">
              No description has been added yet.
            </p>
          )}
          <p className="text-[11px] text-gray-500 mt-2">
            <span className="font-semibold">
              Approvals required for withdrawals:
            </span>{" "}
            {summary.approvals_required}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
          <h2 className="text-sm font-semibold">Group balance</h2>
          <p className="text-lg font-bold">
            ₦{balanceNaira.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </p>
          <p className="text-[11px] text-gray-500">
            Based on all confirmed deposits and withdrawals.
          </p>
        </div>
      </section>

      {/* Stats */}
      <section className="mb-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <StatCard label="Members" value={summary.counts.members.toString()} />

        <Link
          href={`/groups/${groupId}/deposit`}
          className="block hover:opacity-90 transition"
        >
          <StatCard label="Deposits" value={summary.counts.deposits.toString()} />
        </Link>

        <StatCard
          label="Pending withdrawals"
          value={summary.counts.pending_withdrawals.toString()}
        />

        <StatCard
          label="Approved (unpaid)"
          value={summary.counts.approved_unpaid.toString()}
        />
      </section>

      {/* Withdrawals summary */}
      <section className="mb-6 rounded-xl border border-border bg-muted p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <h2 className="text-sm font-semibold">Withdrawals summary</h2>

          {canCreateWithdrawal && (
            <button
              type="button"
              onClick={() => setIsWithdrawalDialogOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 transition active:scale-[0.99]"
            >
              <PlusCircle size={14} strokeWidth={2} />
              <span>Request Withdrawal</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <StatusBlock
            label="Pending approvals"
            value={summary.counts.pending_withdrawals}
            tone="amber"
          />

          <StatusBlock
            label="Approved, not yet paid"
            value={summary.counts.approved_unpaid}
            tone="blue"
          />

          <StatusBlock
            label="Paid withdrawals"
            value={summary.counts.paid}
            tone="green"
          />
        </div>
      </section>

      {/* Activity + Members */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Recent activity */}
        <div className="lg:col-span-2 rounded-xl border border-border bg-muted p-4">
          <h2 className="text-sm font-semibold mb-3">Recent activity</h2>

          {activityLoading && (
            <p className="text-xs text-gray-500">Loading activity…</p>
          )}

          {!activityLoading && activity.length === 0 && (
            <p className="text-xs text-gray-500">
              No recent activity yet for this group.
            </p>
          )}

          {!activityLoading && activity.length > 0 && (
            <div className="space-y-2">
              {activity.slice(0, 5).map((item) => (
                <div
                  key={`${item.type}-${item.id}`}
                  className="flex items-start justify-between rounded-lg bg-background px-3 py-3"
                >
                  <div>
                    <p className="text-xs font-semibold">{item.title}</p>
                    <p className="text-[10px] text-gray-500">{item.subtitle}</p>
                    <p className="text-[10px] text-gray-500 mt-1">
                      {new Date(item.created_at).toLocaleString()}
                    </p>
                  </div>

                  <div className="text-right">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        item.type === "DEPOSIT"
                          ? "bg-green-500/15 text-green-500"
                          : "bg-blue-500/15 text-blue-500"
                      }`}
                    >
                      {item.type}
                    </span>

                    <p className="mt-1 text-[10px] text-gray-500">
                      {formatStatus(item.status)}
                    </p>

                    {item.amount_kobo !== null && (
                      <p className="text-xs font-semibold mt-1">
                        ₦{(item.amount_kobo / 100).toLocaleString()}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Members preview */}
        <div className="rounded-xl border border-border bg-muted p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Members</h3>

            <div className="flex items-center gap-3">
              <p className="text-[10px] text-gray-500">
                {members.length} member{members.length === 1 ? "" : "s"}
              </p>

              <button
                type="button"
                onClick={() => router.push(`/groups/${groupId}/members`)}
                className="text-[11px] font-semibold text-primary hover:underline"
              >
                View all
              </button>
            </div>
          </div>

          {membersLoading && (
            <p className="text-[11px] text-gray-500">Loading members…</p>
          )}

          {!membersLoading && members.length === 0 && (
            <p className="text-[11px] text-gray-500">
              No members found yet for this group.
            </p>
          )}

          {!membersLoading && members.length > 0 && (
            <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {members.map((m) => (
                <div
                  key={m.user_id}
                  className="flex items-center justify-between rounded-lg bg-background px-3 py-2"
                >
                  <div>
                    <p className="text-xs font-semibold">
                      {m.name || m.email}
                    </p>
                    <p className="text-[10px] text-gray-500">
                      Joined {new Date(m.joined_at).toLocaleDateString()}
                    </p>
                  </div>

                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      m.role_in_group === "OWNER"
                        ? "bg-emerald-500/15 text-emerald-500"
                        : m.role_in_group === "TREASURER"
                        ? "bg-primary/15 text-primary"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {m.role_in_group}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {canCreateWithdrawal && (
        <WithdrawalRequestDialog
          isOpen={isWithdrawalDialogOpen}
          groupId={groupId}
          availableBalanceKobo={summary.balance_kobo}
          onClose={() => setIsWithdrawalDialogOpen(false)}
          onSuccess={handleWithdrawalSuccess}
        />
      )}
    </AppShell>
  );
}

function formatStatus(status: string) {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-background px-3 py-3">
      <p className="text-[10px] text-gray-500 mb-1">{label}</p>
      <p className="text-sm font-semibold">{value}</p>
    </div>
  );
}

function StatusBlock({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "amber" | "blue" | "green";
}) {
  const toneClasses =
    tone === "amber"
      ? "bg-amber-50 text-amber-700"
      : tone === "blue"
      ? "bg-blue-50 text-blue-700"
      : "bg-green-50 text-green-700";

  return (
    <div className={`rounded-lg border border-border px-3 py-3 ${toneClasses}`}>
      <p className="text-[10px] font-semibold mb-1">{label}</p>
      <p className="text-sm font-bold">{value}</p>
    </div>
  );
}