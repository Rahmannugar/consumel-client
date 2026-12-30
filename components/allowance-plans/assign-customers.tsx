"use client";

import { useRef, useState } from "react";
import { useProjectWorkspace } from "@/components/projects/project-workspace-client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  allowanceStartISO,
  assignmentCustomersSchema,
} from "@/lib/allowance-plans/allowance-plan.validation";
import {
  allowancePlanErrorMessage,
  type CustomerAssignmentResult,
} from "@/lib/allowance-plans/allowance-plans.service";
import type { AllowancePlan } from "@/lib/allowance-plans/allowance-plans.types";
import { useAssignPlanCustomers } from "@/lib/allowance-plans/useAllowancePlans";
import { AllowanceStartFields, useAllowanceStart } from "./allowance-start-fields";

const outcomes: Record<CustomerAssignmentResult["status"], string> = {
  assigned: "Assigned",
  already_assigned: "Already following",
  protected: "Existing settings kept",
  not_found: "Customer not found",
  conflict: "Review the plan or balance",
  retryable: "Try again",
};

export function AssignCustomers({ plan }: { plan: AllowancePlan }) {
  const [selected, setSelected] = useState<AllowancePlan | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <Button ref={trigger} size="compact" onClick={() => setSelected(plan)}>
        Assign customers
      </Button>
      {selected && (
        <AssignmentDialog
          plan={selected}
          close={() => {
            setSelected(null);
            trigger.current?.focus();
          }}
        />
      )}
    </>
  );
}

function AssignmentDialog({ plan, close }: { plan: AllowancePlan; close: () => void }) {
  const { project, environment } = useProjectWorkspace();
  const mutation = useAssignPlanCustomers(
    { projectId: project.id, environment: environment.name },
    plan.key,
  );
  const start = useAllowanceStart();
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [results, setResults] = useState<CustomerAssignmentResult[]>([]);
  const busy = useRef(false);
  const pending = mutation.isPending;
  const retry = results
    .filter((row) => row.status === "retryable")
    .map((row) => row.customerId);
  async function submit() {
    if (busy.current) return;
    const ids = assignmentCustomersSchema.safeParse(text);
    if (!ids.success) {
      setError(ids.error.issues[0].message);
      return;
    }
    const startsAt = allowanceStartISO(start.start, start.startTime);
    if (!startsAt) {
      setError("Choose a valid UTC start date and time.");
      return;
    }
    busy.current = true;
    setError("");
    try {
      const rows = await mutation.mutateAsync({
        customerIds: results.length ? retry : ids.data,
        startsAt,
        version: plan.version,
      });
      const updates = new Map(rows.map((row) => [row.customerId, row]));
      setResults((previous) =>
        previous.length ? previous.map((row) => updates.get(row.customerId) ?? row) : rows,
      );
    } catch (e) {
      setError(allowancePlanErrorMessage(e));
    } finally {
      busy.current = false;
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy.current) close();
      }}
    >
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto">
        <DialogTitle>{results.length ? "Assignment results" : "Assign customers"}</DialogTitle>
        <DialogDescription>
          {plan.name} · Version {plan.version} · {plan.meterKey}. Existing allowances and
          overrides stay unchanged.
        </DialogDescription>
        <form
          className="mt-5 space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          {results.length ? (
            <div aria-live="polite">
              <p className="text-sm">
                {results.filter((r) => r.status === "assigned").length} newly assigned out of{" "}
                {results.length} customers reviewed.
              </p>
              <ul className="mt-3 max-h-72 divide-y divide-border overflow-y-auto text-sm">
                {results.map((row) => (
                  <li
                    key={row.customerId}
                    className="flex flex-wrap justify-between gap-2 py-2"
                  >
                    <span className="break-all font-mono">{row.customerId}</span>
                    <span>{outcomes[row.status]}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <>
              <div>
                <Label htmlFor="batch-ids">
                  Customer IDs{" "}
                  <span aria-hidden="true" className="text-destructive">
                    *
                  </span>
                </Label>
                <p id="batch-help" className="my-2 text-xs text-muted-foreground">
                  Enter up to 50 IDs, one per line, from {environment.name}.
                </p>
                <textarea
                  id="batch-ids"
                  required
                  rows={5}
                  aria-describedby="batch-help"
                  disabled={pending}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  className="w-full rounded-lg border border-border bg-background p-3 font-mono text-sm focus-visible:outline-primary"
                />
              </div>
              <AllowanceStartFields {...start} pending={pending} />
            </>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" onClick={close} disabled={pending}>
              {results.length ? "Done" : "Cancel"}
            </Button>
            {(!results.length || retry.length > 0) && (
              <Button disabled={pending} type="submit">
                {pending
                  ? "Assigning…"
                  : retry.length
                    ? "Retry failed requests"
                    : "Assign plan"}
              </Button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
