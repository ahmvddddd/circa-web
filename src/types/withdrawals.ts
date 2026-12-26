// src/types/withdrawals.ts

export type BeneficiaryObject = {
  name?: string;
  bank_name?: string;
  account_number?: string;
  [key: string]: unknown;
};

export type WithdrawalBeneficiaryInput = {
  name: string;
  bank_name: string;
  account_number: string;
};

export type CreateWithdrawalRequestPayload = {
  groupId: string;
  amount: number;
  beneficiary: WithdrawalBeneficiaryInput;
  reason?: string | null;
};

export type CreateWithdrawalRequestResponse = {
  message: string;
  withdrawal: Withdrawal;
};

export type ExecuteWithdrawalPayload = {
  pin: string;
};

export type ExecuteWithdrawalResult = {
  success: boolean;
  withdrawal_id: string | number;
  status: WithdrawalStatus;
  is_executed: boolean;
  amount_kobo: number;
  previous_balance_kobo: number;
  new_balance_kobo: number;
  reference: string;
  executed_by: string;
  executed_at: string;
};

export type ExecuteWithdrawalResponse = {
  success?: boolean;
  message: string;
  data: ExecuteWithdrawalResult;
};

export type ApprovalStatus = "APPROVED" | "REJECTED" | "PENDING" | string;

export type WithdrawalStatus =
  | "PENDING"
  | "APPROVED"
  | "DECLINED"
  | "PAID"
  | "REJECTED"
  | "CANCELLED"
  | "COMPLETED"
  | string;

export type ApprovalHistoryItem = {
  approval_id?: string;
  approver_user_id?: string;
  approver_name?: string;
  approver_email?: string;
  name?: string;
  status?: ApprovalStatus;
  approved_at?: string;
  date?: string;
};

export type UserPermissions = {
  role: "OWNER" | "TREASURER" | "MEMBER";
  can_approve: boolean;
  has_already_approved: boolean;
  is_admin: boolean;
};

export type WithdrawalApprovals = {
  current: number;
  total: number;
  history?: ApprovalHistoryItem[];
};

export type Withdrawal = {
  id: string | number;
  group_id?: string;
  groupId?: string;
  group_name?: string;
  groupName?: string;
  amount_kobo?: number;
  amount?: number | string;
  beneficiary_name?: string | null;
  beneficiary?: string | BeneficiaryObject | null;
  reason?: string | null;
  title?: string;
  requested_by?: string;
  requestedBy?: string;
  requester_name?: string;
  requester_email?: string;
  created_at?: string;
  requestedAt?: string;
  expires_at?: string | null;
  executed_at?: string | null;
  executed_by?: string | null;
  reference?: string | null;
  approvals_required?: number;
  approvals_count?: number;
  status: WithdrawalStatus;
  user_permissions?: UserPermissions;
  approvals?: WithdrawalApprovals | ApprovalHistoryItem[];
};