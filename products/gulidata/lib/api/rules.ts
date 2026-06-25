"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiUrl } from "./url";

const API_BASE = apiUrl("/api/v1/rules");

export interface RuleCondition {
  file_type?: string;
  name_contains?: string;
  name_pattern?: string;
  size_min?: number;
  size_max?: number;
  created_within_days?: number;
}

export interface RuleAction {
  action: string;
  target_path?: string;
  tags?: string[];
  project_id?: string;
  client_id?: string;
}

export interface RuleItem {
  id: string;
  name: string;
  description?: string | null;
  conditions: RuleCondition;
  actions: RuleAction[];
  priority: number;
  enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface RuleCreateInput {
  name: string;
  description?: string;
  conditions: RuleCondition;
  actions: RuleAction[];
  priority?: number;
  enabled?: boolean;
}

export function useRules() {
  return useQuery({
    queryKey: ["rules"],
    queryFn: async () => {
      const res = await fetch(API_BASE);
      const data = await res.json();
      return (data.data?.rules || []) as RuleItem[];
    },
  });
}

export function useCreateRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: RuleCreateInput) => {
      const res = await fetch(API_BASE, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          priority: 0,
          enabled: true,
          ...input,
        }),
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rules"] });
    },
  });
}
