// src/types/transaction.ts

export type AccountStatus = "pending" | "active" | string;

export interface GroupAccount {
  id: string;
  group_id: string;
  virtual_account_number: string;
  provider_ref: string | null;
  bank_name: string;
  provider: string | null;
  status: AccountStatus;
  created_at: string;
}

export interface GroupDepositAccount {
  group_id: string;
  group_name: string;
  account_number: string;
  bank_name: string;
  provider_reference?: string | null;
  created_at?: string;
}

export interface InitDepositTrackingPayload {
  account_number: string;
  account_name: string;
  bank_name: string;
}

export interface InitDepositTrackingResponse {
  public_read_token: string;
}

export interface FlutterwavePayloadData {
  id?: string | number;
  note?: string;
  amount?: string;
  flw_ref?: string;
  bank_name?: string;
  frequency?: number;
  order_ref?: string;
  created_at?: string;
  expiry_date?: string;
  response_code?: string;
  account_number?: string;
  account_status?: string;
  response_message?: string;
  [key: string]: unknown;
}

export interface FlutterwaveRawPayload {
  status?: string;
  message?: string;
  data?: FlutterwavePayloadData;
  [key: string]: unknown;
}

export interface AccountMetadata {
  id: string;
  account_id: string;
  provider: string;
  raw_payload: string | FlutterwaveRawPayload | Partial<GroupAccount>;
  created_at: string;
}

export interface CreateGroupAccountPayload {
  email: string;
  firstname: string;
  lastname: string;
  phonenumber?: string;
  narration?: string;
  bvn: string;
}

export interface CreateGroupAccountResponse {
  status?: string;
  message: string;
  data: {
    account: GroupAccount;
    accountData?: AccountMetadata;
  };
}