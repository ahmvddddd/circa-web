// src/app/groups/page.tsx
"use client";

import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/layout/AppShell";
import GroupCard from "@/components/groups/GroupCard";
import CreateGroupDialog from "@/components/groups/CreateGroupDialog";
import EmptyState from "@/components/ui/EmptyState";
import { PlusCircle, Users } from "lucide-react";
import { groupsService, Group } from "@/lib/services/groupService";
import { GroupSummary, PageError } from "@/types/groups";
import { ApiError } from "@/lib/api/error-handler";
import { useAuth } from "@/lib/hooks/useAuth";

type RawGroupItem = Group & {
  group_id?: string;
  group_name?: string;
  role_in_group?: string;
  my_role?: string;
  joined_at?: string;
};

interface GroupsCtaProps {
  onOpenCreate: () => void;
}

const GroupsCta = ({ onOpenCreate }: GroupsCtaProps) => (
  <button
    type="button"
    onClick={onOpenCreate}
    className="flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-primary hover:bg-primary/90 text-white text-[10px] font-bold transition active:scale-95"
  >
    <PlusCircle size={12} strokeWidth={2} />
    <span className="hidden sm:inline">Create Group</span>
  </button>
);

export default function GroupsPage() {
  const router = useRouter();
  const { isInitialized, isAuthenticated, initializationError } = useAuth();

  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<PageError>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const requestSeqRef = useRef<number>(0);

  const fetchGroups = useCallback(async () => {
    const currentSeq = ++requestSeqRef.current;
    setLoading(true);
    setError(null);

    try {
      const rawGroups = await groupsService.getUserGroups();

      if (currentSeq !== requestSeqRef.current) return;

      const normalized: GroupSummary[] = Array.isArray(rawGroups)
        ? (rawGroups as RawGroupItem[]).map((g) => ({
            id: g.group_id || g.id,
            name: g.group_name || g.name,
            my_role: (g.role_in_group || g.my_role || "MEMBER") as GroupSummary["my_role"],
            joined_at: g.joined_at,
          }))
        : [];

      setGroups(normalized);
    } catch (err: unknown) {
      if (currentSeq !== requestSeqRef.current) return;
      if ((err as { isSuperseded?: boolean })?.isSuperseded) return;

      if (err instanceof ApiError) {
        if (err.status === 401) {
          setError("UNAUTHENTICATED");
          return;
        }
        if (err.status === 403) {
          setError("UNAUTHORIZED");
          return;
        }
      }
      setError("FAILED");
    } finally {
      if (currentSeq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!isInitialized) {
      requestSeqRef.current++;
      if (initializationError) {
        setLoading(false);
        setError("FAILED");
      }
      return;
    }

    if (!isAuthenticated) {
      requestSeqRef.current++;
      setLoading(false);
      setError("UNAUTHENTICATED");
      return;
    }

    fetchGroups();

    return () => {
      requestSeqRef.current++;
    };
  }, [isInitialized, isAuthenticated, initializationError, fetchGroups]);

  useEffect(() => {
    if (error === "UNAUTHENTICATED") {
      router.push("/login?next=/groups");
    }
  }, [error, router]);

  const filteredGroups = useMemo(() => {
    if (!Array.isArray(groups)) return [];

    const q = search.trim().toLowerCase();
    if (!q) return groups;

    return groups.filter((g) => g.name.toLowerCase().includes(q));
  }, [groups, search]);

  const isEmpty = !loading && !error && filteredGroups.length === 0;

  const subtitle = loading
    ? "Loading your groups..."
    : `You are a member of ${groups.length} group${groups.length === 1 ? "" : "s"}`;

  return (
    <AppShell
      title="My Groups"
      subtitle={subtitle}
      cta={<GroupsCta onOpenCreate={() => setIsCreateOpen(true)} />}
    >
      {/* Search */}
      <div className="w-full lg:w-96 mb-5">
        <input
          className="w-full h-8 rounded-lg bg-muted text-foreground text-[10px] placeholder:text-muted-foreground px-3"
          placeholder="Search for a group..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Error States */}
      {error === "FAILED" && (
        <p className="text-xs text-red-500 mb-4">
          Failed to load your groups. Please check your connection and try again.
        </p>
      )}

      {error === "UNAUTHORIZED" && (
        <p className="text-xs text-red-500 mb-4">
          You are not authorized to view these groups.
        </p>
      )}

      {/* Loading */}
      {loading && !error && (
        <p className="text-xs text-gray-500 mb-4">Loading your groups...</p>
      )}

      {/* Empty State (Guarded against showing alongside errors) */}
      {isEmpty ? (
        <EmptyState
          icon={Users}
          title="No groups yet"
          description="Create a group to start collaborating with others."
          actionLabel="Create your first group"
          onAction={() => setIsCreateOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pb-8">
          {filteredGroups.map((group) => (
            <GroupCard key={group.id} group={group} />
          ))}
        </div>
      )}

      <CreateGroupDialog
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSuccess={fetchGroups}
      />
    </AppShell>
  );
}