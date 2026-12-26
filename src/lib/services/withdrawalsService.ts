// src/services/withdrawalsService.ts
import { apiClient } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import {
  Withdrawal,
  CreateWithdrawalRequestPayload,
  CreateWithdrawalRequestResponse,
  ExecuteWithdrawalPayload,
  ExecuteWithdrawalResponse,
  ExecuteWithdrawalResult,
} from "@/types/withdrawals";

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface WithdrawalsResponse {
  withdrawals: Withdrawal[];
  pagination: PaginationMeta;
}

export const withdrawalsService = {
  async createWithdrawalRequest(
    payload: CreateWithdrawalRequestPayload
  ): Promise<CreateWithdrawalRequestResponse> {
    const trimmedReason =
      typeof payload.reason === "string" ? payload.reason.trim() : "";

    const cleanPayload: CreateWithdrawalRequestPayload = {
      groupId: payload.groupId.trim(),
      amount: Number(Number(payload.amount).toFixed(2)),
      beneficiary: {
        name: payload.beneficiary.name.trim(),
        bank_name: payload.beneficiary.bank_name.trim(),
        account_number: payload.beneficiary.account_number.trim(),
      },
      reason: trimmedReason.length > 0 ? trimmedReason : null,
    };

    const response = await apiClient(ENDPOINTS.TRANSACTIONS.WITHDRAWAL_REQUEST, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(cleanPayload),
    });

    const json = await response.json();
    const withdrawal: Withdrawal =
      json?.withdrawal ?? json?.data?.withdrawal ?? json?.data;

    return {
      message: json?.message ?? "Withdrawal request successfully created",
      withdrawal,
    };
  },

  async executeWithdrawal(
    withdrawalId: string,
    payload: ExecuteWithdrawalPayload
  ): Promise<ExecuteWithdrawalResponse> {
    const cleanPayload: ExecuteWithdrawalPayload = {
      pin: payload.pin.trim(),
    };

    const response = await apiClient(
      ENDPOINTS.TRANSACTIONS.WITHDRAW_EXECUTE(withdrawalId.trim()),
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(cleanPayload),
      }
    );
    console.log(response);

    const json = await response.json();
    const result: ExecuteWithdrawalResult = json?.data ?? json;
    console.log(response);

    return {
      success: json?.success ?? true,
      message: json?.message ?? "Simulated withdrawal executed successfully.",
      data: result,
    };
  },

  async getGroupWithdrawals(
    groupId: string,
    page: number = 1,
    pageSize: number = 20,
    status?: string | null
  ): Promise<WithdrawalsResponse> {
    let url = `${ENDPOINTS.GROUPS.WITHDRAWALS(groupId)}?page=${page}&pageSize=${pageSize}`;
    if (status) {
      url += `&status=${encodeURIComponent(status)}`;
    }

    const response = await apiClient(url, { method: "GET" });
    const json = await response.json();

    return {
      withdrawals: json?.data?.withdrawals ?? [],
      pagination: json?.data?.pagination ?? {
        page,
        pageSize,
        total: 0,
        totalPages: 1,
      },
    };
  },

  async getGroupWithdrawalDetails(
    groupId: string,
    withdrawalId: string
  ): Promise<Withdrawal | null> {
    const response = await apiClient(
      ENDPOINTS.GROUPS.WITHDRAWAL_DETAILS(groupId, withdrawalId),
      { method: "GET" }
    );
    const json = await response.json();
    return json?.data?.withdrawal ?? json?.data ?? null;
  },

  async approveWithdrawal(withdrawalId: string): Promise<void> {
    await apiClient(ENDPOINTS.TRANSACTIONS.APPROVE_WITHDRAWAL(withdrawalId), {
      method: "PATCH",
    });
  },

  async declineWithdrawal(withdrawalId: string): Promise<void> {
    await apiClient(ENDPOINTS.TRANSACTIONS.DECLINE_WITHDRAWAL(withdrawalId), {
      method: "PATCH",
    });
  },
};