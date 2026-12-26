// src/lib/api/endpoints.ts

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5000";

export const ENDPOINTS = {
  AUTH: {
    REGISTER: `${API_BASE_URL}/api/v1/auth/register`,
    LOGIN: `${API_BASE_URL}/api/v1/auth/login`,
    REFRESH: `${API_BASE_URL}/api/v1/auth/refresh`,
    LOGOUT: `${API_BASE_URL}/api/v1/auth/logout`,
    LOGOUT_ALL: `${API_BASE_URL}/api/v1/auth/logout-all`,
    ME: `${API_BASE_URL}/api/v1/auth/me`,
  },
  GROUPS: {
    BASE: `${API_BASE_URL}/api/v1/groups`,
    CREATE: `${API_BASE_URL}/api/v1/groups/create-group`,
    MY_GROUPS: `${API_BASE_URL}/api/v1/groups/my-groups`,
    DETAILS: (groupId: string) => `${API_BASE_URL}/api/v1/groups/${groupId}/group-summary`,
    MEMBERSHIP: (groupId: string) => `${API_BASE_URL}/api/v1/groups/${groupId}/members/me`,
    WITHDRAWALS: (groupId: string) => `${API_BASE_URL}/api/v1/groups/${groupId}/withdrawals`,
    WITHDRAWAL_DETAILS: (groupId: string, withdrawalId: string) =>
      `${API_BASE_URL}/api/v1/groups/${groupId}/withdrawal-details/${withdrawalId}`,
    DEPOSIT_ACCOUNT: (groupId: string) =>
      `${API_BASE_URL}/api/v1/groups/${groupId}/deposit-account`,
  },
  ACCOUNT: {
    CREATE: (groupId: string) => `${API_BASE_URL}/api/v1/account/${groupId}/create-account`,
  },
  TRANSACTIONS: {
    WITHDRAWAL_REQUEST: `${API_BASE_URL}/api/v1/transactions/withdrawal-request`,
    WITHDRAW_EXECUTE: (id: string) =>
      `${API_BASE_URL}/api/v1/transactions/withdraw/${encodeURIComponent(id)}/execute`,
    APPROVE_WITHDRAWAL: (withdrawalId: string) =>
      `${API_BASE_URL}/api/v1/transactions/${withdrawalId}/approve`,
    DECLINE_WITHDRAWAL: (withdrawalId: string) =>
      `${API_BASE_URL}/api/v1/transactions/${withdrawalId}/decline`,
    GROUP_WITHDRAWALS: (groupId: string) =>
      `${API_BASE_URL}/api/v1/transactions/${groupId}/group-withdrawals`,
    WITHDRAWAL_DETAILS: (withdrawalId: string) =>
      `${API_BASE_URL}/api/v1/transactions/${withdrawalId}/withdrawal-details`,
    INIT_DEPOSIT: (groupId: string) =>
      `${API_BASE_URL}/api/v1/deposits/${groupId}/init`,
    DEPOSIT_BY_TOKEN: (token: string) =>
      `/api/v1/deposits/by-token/${encodeURIComponent(token)}`,
  },
} as const;