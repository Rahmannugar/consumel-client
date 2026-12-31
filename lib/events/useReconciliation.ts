"use client";

import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import type { EventsContext, UsageOperation } from "./events.types";
import { requestReconciliation } from "./reconciliation.service";

export function useReconciliation(context: EventsContext, operation: UsageOperation) {
  const client = useQueryClient();
  const submitting = useRef(false);
  const { projectId, environment } = context;
  const { id } = operation;
  const key = ["reconciliation", projectId, environment, id] as const;
  const status = useQuery({
    queryKey: key,
    queryFn: async () => {
      const result = await requestReconciliation(context, id);
      if (result.status === "reconciled" && !operation.reconciled && !submitting.current)
        invalidateUsage(client, context, operation);
      return result;
    },
    enabled: operation.status === "accepted",
    gcTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    retry: false,
    networkMode: "always",
  });
  const mutation = useMutation({
    mutationFn: (reason: string) => requestReconciliation(context, id, reason),
    retry: false,
    networkMode: "always",
    onSuccess: (receipt) => {
      client.setQueryData(key, receipt);
    },
    onError: async () => {
      // A lost response or a competing request can leave a receipt on the server.
      await status.refetch();
    },
    onSettled: () => {
      invalidateUsage(client, context, operation);
      submitting.current = false;
    },
  });
  function submit(reason: string) {
    const text = reason.trim();
    if (
      submitting.current ||
      mutation.isPending ||
      status.isFetching ||
      status.isError ||
      status.data?.status !== "eligible" ||
      !text ||
      Array.from(text).length > 240
    )
      return;
    submitting.current = true;
    mutation.mutate(text);
  }
  return { status, submit, pending: mutation.isPending, error: mutation.error };
}

export function invalidateUsage(
  client: QueryClient,
  { projectId, environment }: EventsContext,
  { customerId, meterKey }: UsageOperation,
) {
  void client.invalidateQueries({ queryKey: ["events", projectId, environment] });
  void client.invalidateQueries({
    queryKey: ["balances", projectId, environment, customerId],
  });
  for (const domain of ["balance", "balance-activity", "balance-grants"]) {
    void client.invalidateQueries({
      queryKey: [domain, projectId, environment, customerId, meterKey],
    });
  }
}
