"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { useProjectWorkspace } from "@/components/projects/project-workspace-client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { allowancePlanErrorMessage } from "@/lib/allowance-plans/allowance-plans.service";
import type { AllowancePlan } from "@/lib/allowance-plans/allowance-plans.types";
import type { Segment, SegmentChange } from "@/lib/allowance-plans/segments.service";
import { useMembers, useSegments } from "@/lib/allowance-plans/useSegments";
import type { BalanceContext } from "@/lib/balances/balances.types";

export function PlanSegments({ plan }: { plan: AllowancePlan }) {
  const { project, environment } = useProjectWorkspace();
  const context = { projectId: project.id, environment: environment.name };
  const { query, mutation } = useSegments(context, plan);
  const [expanded, setExpanded] = useState("");
  const [selection, setSelection] = useState<SegmentChange | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const segments = query.data?.pages.flatMap((page) => page.segments);
  function open(button: HTMLButtonElement, change: SegmentChange) {
    trigger.current = button;
    mutation.reset();
    setSelection(change);
  }
  return (
    <section
      aria-labelledby="segments"
      className="mt-8 rounded-xl border border-border bg-card text-sm"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="min-w-0 flex-1 basis-72">
          <h2 ref={heading} tabIndex={-1} id="segments" className="font-semibold">
            Customer segments
          </h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Group customers who follow this plan. New members receive the plan’s allowance.
            Leaving stops segment grants at renewal.
          </p>
        </div>
        <Button
          size="compact"
          variant="secondary"
          onClick={(e) => open(e.currentTarget, { action: "create", name: "" })}
        >
          Create segment
        </Button>
      </header>
      <div className="border-t border-border">
        {query.isPending ? (
          <p role="status" className="p-5">
            Loading segments…
          </p>
        ) : query.isError ? (
          <p role="alert" className="p-5">
            Could not load segments.{" "}
            <Button
              size="compact"
              variant="quiet"
              disabled={query.isFetching}
              onClick={() => query.refetch()}
            >
              {query.isFetching ? "Loading…" : "Try again"}
            </Button>
          </p>
        ) : segments?.length === 0 ? (
          <p className="p-5 text-muted-foreground">
            No segments yet. Create one to manage membership over time.
          </p>
        ) : (
          segments?.map((s) => (
            <div key={s.id} className="border-b border-border px-5 py-3 last:border-0">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="break-all font-medium">{s.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {s.memberCount} {s.memberCount === 1 ? "member" : "members"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="quiet"
                    size="compact"
                    aria-expanded={expanded === s.id}
                    onClick={() => setExpanded(expanded === s.id ? "" : s.id)}
                  >
                    {expanded === s.id ? "Hide members" : "View members"}
                  </Button>
                  <Button
                    size="compact"
                    variant="secondary"
                    onClick={(e) =>
                      open(e.currentTarget, { action: "join", segment: s, customerId: "" })
                    }
                  >
                    Add member
                  </Button>
                </div>
              </div>
              {expanded === s.id && (
                <MemberList context={context} planKey={plan.key} segment={s} open={open} />
              )}
            </div>
          ))
        )}
        {query.hasNextPage && (
          <Button
            className="m-4"
            size="compact"
            variant="quiet"
            disabled={query.isFetching}
            onClick={() => query.fetchNextPage()}
          >
            {query.isFetching ? "Loading…" : "Load more segments"}
          </Button>
        )}
      </div>
      {selection && (
        <SegmentDialog
          change={selection}
          pending={mutation.isPending}
          error={mutation.error}
          close={() => {
            setSelection(null);
            (trigger.current?.isConnected ? trigger.current : heading.current)?.focus();
          }}
          save={async (change) => {
            const result = await mutation.mutateAsync(change);
            if (result) setExpanded(result.id);
            toast.success(
              {
                create: "Segment created",
                join: "Member added",
                leave: "Member removed",
                archive: "Segment archived",
              }[change.action],
            );
          }}
        />
      )}
    </section>
  );
}

function MemberList({
  context,
  planKey,
  segment,
  open,
}: {
  context: BalanceContext;
  planKey: string;
  segment: Segment;
  open: (button: HTMLButtonElement, change: SegmentChange) => void;
}) {
  const query = useMembers(context, planKey, segment.id);
  if (query.isPending)
    return (
      <p className="py-3" role="status">
        Loading members…
      </p>
    );
  if (query.isError)
    return (
      <p role="alert">
        Could not load members.{" "}
        <Button
          variant="quiet"
          size="compact"
          disabled={query.isFetching}
          onClick={() => query.refetch()}
        >
          {query.isFetching ? "Loading…" : "Try again"}
        </Button>
      </p>
    );
  const rows = query.data.pages.flatMap((page) => page.members);
  return (
    <div className="mt-3 border-t border-border">
      {rows.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
          <p className="text-muted-foreground">This segment has no members.</p>
          <Button
            variant="quiet"
            size="compact"
            onClick={(e) => open(e.currentTarget, { action: "archive", segment })}
          >
            Archive segment
          </Button>
        </div>
      )}
      {rows.map((row) => (
        <div
          key={row.customerId}
          className="flex flex-wrap items-center justify-between gap-2 pt-3"
        >
          <div className="min-w-0">
            <p className="break-all font-mono text-xs">{row.customerId}</p>
            <p className="text-xs text-muted-foreground">
              {row.managed ? "Follows segment" : "Customer settings take precedence"}
            </p>
          </div>
          <Button
            variant="quiet"
            size="compact"
            aria-label={`Remove ${row.customerId}`}
            onClick={(e) =>
              open(e.currentTarget, { action: "leave", segment, customerId: row.customerId })
            }
          >
            Remove
          </Button>
        </div>
      ))}
      {query.hasNextPage && (
        <Button
          size="compact"
          variant="quiet"
          disabled={query.isFetching}
          onClick={() => query.fetchNextPage()}
        >
          {query.isFetching ? "Loading…" : "Load more members"}
        </Button>
      )}
    </div>
  );
}

function SegmentDialog({
  change,
  pending,
  error,
  close,
  save,
}: {
  change: SegmentChange;
  pending: boolean;
  error: unknown;
  close: () => void;
  save: (change: SegmentChange) => Promise<void>;
}) {
  const [value, setValue] = useState("");
  const busy = useRef(false);
  const action = change.action;
  const title = {
    create: "Create segment",
    archive: "Archive segment",
    join: "Add member",
    leave: "Remove member",
  }[action];
  const field = action === "create" || action === "join";
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy.current) close();
      }}
    >
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="wrap-anywhere">
          {change.action === "create"
            ? "Choose a unique name for this group within the plan. You can add members after creating it."
            : change.action === "archive"
              ? `Archive ${change.segment.name}? Only empty segments can be archived.`
              : change.action === "join"
                ? `Add a customer to ${change.segment.name}. A new allowance starts this UTC minute. Existing plans and overrides are protected. Returning customers resume at renewal.`
                : `Remove ${change.customerId} from ${change.segment.name}? Segment grants stop at the next renewal. Current credits and customer-specific settings are preserved.`}
        </DialogDescription>
        <form
          className="mt-5 space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy.current) return;
            busy.current = true;
            try {
              await save(
                change.action === "create"
                  ? { ...change, name: value.trim() }
                  : change.action === "join"
                    ? { ...change, customerId: value.trim() }
                    : change,
              );
              close();
            } catch {
              /* The mutation error stays visible for correction. */
            } finally {
              busy.current = false;
            }
          }}
        >
          {field && (
            <div>
              <Label htmlFor="segment-value">
                {action === "create" ? "Segment name" : "Customer ID"}{" "}
                <span className="text-destructive" aria-hidden="true">
                  *
                </span>
              </Label>
              <Input
                className="mt-2"
                id="segment-value"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                required
                disabled={pending}
                maxLength={action === "create" ? 100 : 255}
              />
            </div>
          )}
          {error != null && (
            <p className="text-sm text-destructive" role="alert">
              {allowancePlanErrorMessage(error)} Close and reopen to review the latest state.
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" disabled={pending} onClick={close}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending || (field && !value.trim())}>
              {pending
                ? {
                    create: "Creating…",
                    archive: "Archiving…",
                    join: "Adding…",
                    leave: "Removing…",
                  }[action]
                : title}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
