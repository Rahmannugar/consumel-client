import { z } from "zod";
import { apiRequest } from "@/lib/api/api-client";
import type { BalanceContext } from "@/lib/balances/balances.types";
import { allowancePlansPath } from "./allowance-plans.service";
import type { AllowancePlan } from "./allowance-plans.types";

const segment = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  version: z.number().int().positive(),
  memberCount: z.number().int().nonnegative(),
});
const cursor = z.string().uuid().nullable();
const segments = z.object({ segments: z.array(segment), nextCursor: cursor });
const members = z.object({
  members: z.array(z.object({ customerId: z.string().min(1), managed: z.boolean() })),
  nextCursor: cursor,
});
export type Segment = z.infer<typeof segment>;
export type SegmentChange =
  | { action: "create"; name: string }
  | { action: "archive"; segment: Segment }
  | { action: "join" | "leave"; segment: Segment; customerId: string };
function path(context: BalanceContext, key: string) {
  return `${allowancePlansPath(context)}/${encodeURIComponent(key)}/segments`;
}
function page(after: string | null) {
  return after ? `?cursor=${encodeURIComponent(after)}` : "";
}
export async function loadSegments(context: BalanceContext, key: string, after: string | null) {
  return segments.parse(await apiRequest(path(context, key) + page(after)));
}
export async function loadMembers(
  context: BalanceContext,
  key: string,
  id: string,
  after: string | null,
) {
  return members.parse(await apiRequest(`${path(context, key)}/${id}/members${page(after)}`));
}
export async function changeSegment(
  context: BalanceContext,
  plan: AllowancePlan,
  change: SegmentChange,
) {
  const base = path(context, plan.key);
  if (change.action === "create")
    return segment.parse(
      await apiRequest(base, {
        method: "POST",
        body: JSON.stringify({ name: change.name, version: plan.version }),
      }),
    );
  const { id, version } = change.segment;
  if (change.action === "archive") {
    await apiRequest(`${base}/${id}?version=${version}`, { method: "DELETE" });
    return null;
  }
  return segment.parse(
    await apiRequest(`${base}/${id}/members`, {
      method: "PUT",
      body: JSON.stringify({
        version,
        planVersion: plan.version,
        customerId: change.customerId,
        action: change.action,
      }),
    }),
  );
}
