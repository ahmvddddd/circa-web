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

export type TrackedDepositStatus =
  | "PENDING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED";

export type TrackedDeposit = {
  status: TrackedDepositStatus;
  created_at: string;
  updated_at?: string;
  group_name: string;
  account_name: string;
  bank_name: string;
  account_number: string;
};

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(
  /\/+$/,
  ""
);

export const transactionService = {
  async getDepositByToken(token: string): Promise<TrackedDeposit> {
    const cleanToken = token.trim();
    const path = ENDPOINTS.TRANSACTIONS.DEPOSIT_BY_TOKEN(cleanToken);
    const url = `${API_BASE_URL}${path}`;

    const response = await fetch(url, {
      method: "GET",
      cache: "no-store",
      headers: {
        Accept: "application/json",
      },
    });

    let json: unknown = null;
    try {
      json = await response.json();
    } catch {
      json = null;
    }

    if (!response.ok) {
      const record =
        json && typeof json === "object"
          ? (json as { message?: string; error?: string })
          : null;
      throw new ApiError(
        record?.message || record?.error || "Invalid or expired tracking token",
        response.status
      );
    }

    const body =
      json && typeof json === "object"
        ? (json as { data?: { deposit?: TrackedDeposit } | TrackedDeposit; deposit?: TrackedDeposit } & TrackedDeposit)
        : null;

    const deposit =
      (body?.data && "deposit" in body.data ? body.data.deposit : undefined) ??
      (body?.data as TrackedDeposit | undefined) ??
      body?.deposit ??
      (body as TrackedDeposit | null);

    if (!deposit || !deposit.status) {
      throw new ApiError(
        "Invalid or expired tracking token",
        response.status
      );
    }

    return deposit;
  },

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