// src/types/groups.ts
export type GroupRole = "OWNER" | "TREASURER" | "MEMBER";

export interface ApiGroup {
  group_id: string;
  group_name: string;
  role_in_group: GroupRole;
  joined_at: string;
}

export interface GroupSummary {
  id: string;
  name: string;
  my_role?: GroupRole;
  joined_at?: string;
}

export interface GroupSummaryCounts {
  members: number;
  deposits: number;
  pending_withdrawals: number;
  approved_unpaid: number;
  paid: number;
}

export interface GroupDetailsSummary {
  group_id: string;
  name: string;
  description: string | null;
  approvals_required: number;
  balance_kobo: number;
  counts: GroupSummaryCounts;
}

export interface GroupMemberItem {
  user_id: string;
  name: string;
  email: string;
  role_in_group: GroupRole;
  joined_at: string;
}

export interface GroupActivityItem {
  id: string;
  type: "DEPOSIT" | "WITHDRAWAL";
  status: string;
  amount_kobo: number | null;
  title: string;
  subtitle: string;
  created_at: string;
}

export type DetailsPageError =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "FAILED"
  | null;

export type PageError = "UNAUTHENTICATED" | "UNAUTHORIZED" | "FAILED" | null;