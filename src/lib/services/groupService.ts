// src/services/groupsService.ts
import { apiClient } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";

export type GroupRole = "OWNER" | "TREASURER" | "MEMBER";

export interface CreateGroupPayload {
  groupName: string;
  description: string;
  rule_template: string;
  approvals_required: number;
  approvals_cap: number;
}

export interface Group {
  id: string;
  name: string;
  description?: string;
  rule_template?: string;
  approvals_required?: number;
  approvals_cap?: number;
  created_by?: string;
  created_at?: string;
  updated_at?: string;
}

export interface CreateGroupResponse {
  message: string;
  group: Group;
}

export interface GroupMembership {
  groupId: string;
  userId: string;
  role: GroupRole;
  status: string;
  joinedAt?: string;
}

export const groupsService = {
  async createGroup(payload: CreateGroupPayload): Promise<CreateGroupResponse> {
    const response = await apiClient(ENDPOINTS.GROUPS.CREATE, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();
    return {
      message: data?.message ?? "Group created successfully",
      group: data?.group ?? data,
    };
  },

  async getUserGroups(): Promise<Group[]> {
    const response = await apiClient(ENDPOINTS.GROUPS.MY_GROUPS, { method: "GET" });
    console.log(response);
    const data = await response.json();
    return data.groups || data;
  },

  async getGroupDetails(groupId: string): Promise<Group> {
    const response = await apiClient(ENDPOINTS.GROUPS.DETAILS(groupId), { method: "GET" });
    const data = await response.json();
    return data.group || data;
  },

  async getGroupMembership(groupId: string): Promise<GroupMembership> {
    const response = await apiClient(ENDPOINTS.GROUPS.MEMBERSHIP(groupId), {
      method: "GET",
    });
    const data = await response.json();
    return data.membership || data;
  },
};