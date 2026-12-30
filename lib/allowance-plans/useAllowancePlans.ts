"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { APIError } from "@/lib/api/api-client";
import type { BalanceContext } from "@/lib/balances/balances.types";
import {
  archiveAllowancePlan,
  assignPlanCustomers,
  createAllowancePlan,
  loadAllowancePlan,
  loadAllowancePlanAssignments,
  loadAllowancePlanRevisions,
  loadAllowancePlans,
  saveAllowanceSource,
  updateAllowancePlan,
} from "./allowance-plans.service";
import type {
  AllowancePlan,
  AllowanceSourceInput,
  AssignCustomersInput,
  CreateAllowancePlanInput,
  UpdateAllowancePlanInput,
} from "./allowance-plans.types";

export function useAllowancePlans(context: BalanceContext, meterKey = "", enabled = true) {
  return useInfiniteQuery({
    queryKey: ["allowance-plans", context.projectId, context.environment, meterKey],
    queryFn: ({ pageParam }) => loadAllowancePlans(context, pageParam, meterKey),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled,
  });
}
export function useAllowancePlan(context: BalanceContext, key: string, enabled = true) {
  return useQuery({
    queryKey: ["allowance-plan", context.projectId, context.environment, key],
    queryFn: () => loadAllowancePlan(context, key),
    enabled,
  });
}
export function useAllowancePlanAssignments(context: BalanceContext, key: string) {
  return useInfiniteQuery({
    queryKey: ["allowance-plan-assignments", context.projectId, context.environment, key],
    queryFn: ({ pageParam }) => loadAllowancePlanAssignments(context, key, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
}
export function useAllowancePlanRevisions(context: BalanceContext, key: string) {
  return useInfiniteQuery({
    queryKey: ["allowance-plan-revisions", context.projectId, context.environment, key],
    queryFn: ({ pageParam }) => loadAllowancePlanRevisions(context, key, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
}
export function useAllowancePlanMutations(context: BalanceContext) {
  const client = useQueryClient();
  async function refresh() {
    await Promise.all(
      ["allowance-plans", "allowance-plan", "allowance-plan-revisions", "allowance"].map(
        (key) =>
          client.invalidateQueries({ queryKey: [key, context.projectId, context.environment] }),
      ),
    );
  }
  async function onError(error: unknown) {
    if (error instanceof APIError && error.code === "allowance_plan_version_conflict")
      await refresh();
  }
  return {
    create: useMutation({
      mutationFn: (input: CreateAllowancePlanInput) => createAllowancePlan(context, input),
      onSuccess: refresh,
      onError,
    }),
    update: useMutation({
      mutationFn: ({ key, input }: { key: string; input: UpdateAllowancePlanInput }) =>
        updateAllowancePlan(context, key, input),
      onSuccess: refresh,
      onError,
    }),
    archive: useMutation({
      mutationFn: (plan: AllowancePlan) => archiveAllowancePlan(context, plan),
      onSuccess: refresh,
      onError: async (error, plan) => {
        if (error instanceof APIError && error.code === "allowance_plan_in_use") {
          await Promise.all(
            ["allowance-plan-assignments", "allowance-segments"].map((key) =>
              client.invalidateQueries({
                queryKey: [key, context.projectId, context.environment, plan.key],
              }),
            ),
          );
        } else {
          await onError(error);
        }
      },
    }),
  };
}
export function useSaveAllowanceSource(
  context: BalanceContext,
  customerId: string,
  meterKey: string,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: AllowanceSourceInput) =>
      saveAllowanceSource(context, customerId, meterKey, input),
    onSuccess: async () => {
      await Promise.all([
        ...[
          "allowance",
          "allowance-periods",
          "balances",
          "balance",
          "balance-grants",
          "balance-activity",
        ].map((key) =>
          client.invalidateQueries({
            queryKey: [key, context.projectId, context.environment, customerId],
          }),
        ),
        client.invalidateQueries({
          queryKey: ["segment-members", context.projectId, context.environment],
        }),
        client.invalidateQueries({
          queryKey: ["allowance-plan-assignments", context.projectId, context.environment],
        }),
      ]);
    },
    onError: async (error) => {
      if (error instanceof APIError && error.code === "allowance_version_conflict")
        await client.invalidateQueries({
          queryKey: ["allowance", context.projectId, context.environment, customerId, meterKey],
        });
    },
  });
}

export function useAssignPlanCustomers(context: BalanceContext, planKey: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: AssignCustomersInput) => assignPlanCustomers(context, planKey, input),
    retry: false,
    onSettled: async (_, error, input) => {
      // A lost response may follow a partial commit. Refresh affected reads even on error.
      const ids = new Set(input.customerIds);
      const customerReads = new Set([
        "allowance",
        "allowance-periods",
        "balances",
        "balance",
        "balance-grants",
        "balance-activity",
      ]);
      await client.invalidateQueries({
        predicate: ({ queryKey: [resource, project, environment, subject] }) => {
          if (
            project !== context.projectId ||
            environment !== context.environment ||
            typeof subject !== "string"
          )
            return false;
          if (resource === "allowance-plan-assignments") return subject === planKey;
          if (resource === "allowance-plan") return !!error && subject === planKey;
          return (
            typeof resource === "string" && customerReads.has(resource) && ids.has(subject)
          );
        },
      });
    },
  });
}
