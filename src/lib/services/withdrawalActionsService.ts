// src/services/withdrawalActionsService.ts
import { apiClient } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { Withdrawal } from "@/types/withdrawals";

export interface ApproveWithdrawalResponse {
  status: string;
  current_approvals: number;
  approvals_required: number;
  withdrawal: Partial<Withdrawal> & {
    id: string;
    status: string;
  };
  message: string;
}

export interface DeclineWithdrawalResponse {
  status: string;
  withdrawal: Partial<Withdrawal> & {
    id: string;
    status: string;
  };
  message: string;
}

export const withdrawalActionsService = {
  async approveWithdrawal(withdrawalId: string): Promise<ApproveWithdrawalResponse> {
    const response = await apiClient(
      ENDPOINTS.TRANSACTIONS.APPROVE_WITHDRAWAL(withdrawalId),
      {
        method: "PATCH",
      }
    );

    const json: ApproveWithdrawalResponse = await response.json();
    return json;
  },

  async declineWithdrawal(withdrawalId: string): Promise<DeclineWithdrawalResponse> {
    const response = await apiClient(
      ENDPOINTS.TRANSACTIONS.DECLINE_WITHDRAWAL(withdrawalId),
      {
        method: "PATCH",
      }
    );

    const json: DeclineWithdrawalResponse = await response.json();
    return json;
  },
};