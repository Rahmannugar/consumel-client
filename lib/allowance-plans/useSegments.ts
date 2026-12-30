"use client";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { BalanceContext } from "@/lib/balances/balances.types";
import type { AllowancePlan } from "./allowance-plans.types";
import {
  changeSegment,
  loadMembers,
  loadSegments,
  type SegmentChange,
} from "./segments.service";

export function useSegments(context: BalanceContext, plan: AllowancePlan) {
  const client = useQueryClient();
  const scope = [context.projectId, context.environment, plan.key];
  const query = useInfiniteQuery({
    queryKey: ["allowance-segments", ...scope],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => loadSegments(context, plan.key, pageParam),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const mutation = useMutation({
    mutationFn: (change: SegmentChange) => changeSegment(context, plan, change),
    retry: false,
    onSettled: async (_, error, change) => {
      const reads = ["allowance-segments", "allowance-plan-assignments"];
      if (error) reads.push("allowance-plan");
      const pending = reads.map((key) =>
        client.invalidateQueries({ queryKey: [key, ...scope] }),
      );
      if ("customerId" in change) {
        pending.push(
          client.invalidateQueries({
            queryKey: ["segment-members", ...scope, change.segment.id],
          }),
        );
        for (const key of [
          "allowance",
          "allowance-periods",
          "balances",
          "balance",
          "balance-grants",
          "balance-activity",
        ]) {
          pending.push(
            client.invalidateQueries({
              queryKey: [key, context.projectId, context.environment, change.customerId],
            }),
          );
        }
      }
      await Promise.all(pending);
    },
  });
  return { query, mutation };
}
export function useMembers(context: BalanceContext, key: string, id: string) {
  return useInfiniteQuery({
    queryKey: ["segment-members", context.projectId, context.environment, key, id],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => loadMembers(context, key, id, pageParam),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
}
