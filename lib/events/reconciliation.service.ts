import { z } from "zod";
import { APIError, apiRequest } from "@/lib/api/api-client";
import type { EventsContext } from "./events.types";

const quantities = z.object({
  eventId: z.uuid(),
  quantity: z.int().positive(),
  restoredQuantity: z.int().nonnegative(),
  expiredQuantity: z.int().nonnegative(),
  unfundedQuantity: z.int().nonnegative(),
});
const pending = quantities.extend({
  reason: z.null(),
  sourceType: z.null(),
  sourceId: z.null(),
  reconciledAt: z.null(),
});
const reconciliation = z.discriminatedUnion("status", [
  pending.extend({ status: z.literal("eligible"), reviewCode: z.null() }),
  pending.extend({
    status: z.literal("review_required"),
    reviewCode: z.enum(["allocation_missing", "balance_reset", "overflow"]),
  }),
  quantities.extend({
    status: z.literal("reconciled"),
    reviewCode: z.null(),
    reason: z.string().min(1),
    sourceType: z.enum(["api_key", "dashboard_user"]),
    sourceId: z.uuid(),
    reconciledAt: z.iso.datetime({ offset: true }),
  }),
]);

export type Reconciliation = z.infer<typeof reconciliation>;

export async function requestReconciliation(
  context: EventsContext,
  eventId: string,
  reason?: string,
): Promise<Reconciliation> {
  const response = await apiRequest(
    `/v1/projects/${encodeURIComponent(context.projectId)}/environments/${context.environment}/events/${encodeURIComponent(eventId)}/reconciliation`,
    reason === undefined
      ? {}
      : { method: "PUT", body: JSON.stringify({ reason: reason.trim() }) },
  );
  const result = reconciliation.safeParse(response);
  if (
    !result.success ||
    result.data.eventId !== eventId ||
    (reason !== undefined && result.data.status !== "reconciled")
  ) {
    throw new APIError(
      502,
      "invalid_response",
      "Consumel returned an invalid reconciliation response.",
    );
  }
  return result.data;
}
