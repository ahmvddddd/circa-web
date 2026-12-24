// src/services/transactionService.ts
import { apiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error-handler";
import { ENDPOINTS } from "@/lib/api/endpoints";
import {
  CreateGroupAccountPayload,
  CreateGroupAccountResponse,
  GroupAccount,
  AccountMetadata,
  GroupDepositAccount,
  InitDepositTrackingPayload,
  InitDepositTrackingResponse,
} from "@/types/transaction";

export const transactionService = {
  async getGroupDepositAccount(groupId: string): Promise<GroupDepositAccount | null> {
    try {
      const response = await apiClient(ENDPOINTS.GROUPS.DEPOSIT_ACCOUNT(groupId), {
        method: "GET",
      });
      const json = await response.json();
      return json?.data?.account ?? json?.account ?? json ?? null;
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 404) {
        return null;
      }
      throw err;
    }
  },

  async initDepositTracking(
    groupId: string,
    payload: InitDepositTrackingPayload
  ): Promise<InitDepositTrackingResponse> {
    const response = await apiClient(ENDPOINTS.TRANSACTIONS.INIT_DEPOSIT(groupId), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const json = await response.json();
    return {
      public_read_token: json?.public_read_token ?? json?.data?.public_read_token ?? "",
    };
  },

  async createGroupAccount(
    groupId: string,
    payload: CreateGroupAccountPayload
  ): Promise<CreateGroupAccountResponse> {
    const cleanPayload: CreateGroupAccountPayload = {
      email: payload.email.trim(),
      firstname: payload.firstname.trim(),
      lastname: payload.lastname.trim(),
      bvn: payload.bvn.trim(),
      ...(payload.phonenumber?.trim()
        ? { phonenumber: payload.phonenumber.trim() }
        : {}),
      ...(payload.narration?.trim()
        ? { narration: payload.narration.trim() }
        : {}),
    };

    const response = await apiClient(ENDPOINTS.ACCOUNT.CREATE(groupId), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(cleanPayload),
    });

    const json = await response.json();

    const account: GroupAccount = json?.data?.account ?? json?.account;
    const accountData: AccountMetadata | undefined =
      json?.data?.accountData ?? json?.accountData;

    return {
      status: json?.status,
      message: json?.message ?? "Virtual account created successfully",
      data: {
        account,
        ...(accountData ? { accountData } : {}),
      },
    };
  },
};