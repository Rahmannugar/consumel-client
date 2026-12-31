"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { APIError } from "@/lib/api/api-client";
import type { Reconciliation } from "@/lib/events/reconciliation.service";
import type { useReconciliation } from "@/lib/events/useReconciliation";

type Workflow = ReturnType<typeof useReconciliation>;
const reviewReasons = {
  allocation_missing: "Consumel cannot verify which grants funded this operation.",
  balance_reset: "The balance was reset after this operation.",
  overflow: "Restoring this quantity would exceed the balance limit.",
};

export function ReconciliationSection({ workflow }: { workflow: Workflow }) {
  const { status, pending, error } = workflow;
  const result = status.data;
  return (
    <section className="mt-4 text-sm" aria-label="Reconciliation" aria-live="polite">
      {status.isFetching && !pending ? (
        <p className="text-muted-foreground">Checking reconciliation…</p>
      ) : status.isError || !result ? (
        <div role="alert">
          <p>
            {status.error instanceof APIError && status.error.status === 403
              ? "You don’t have permission to view reconciliation."
              : "Could not verify reconciliation. Check the status before trying again."}
          </p>
          <Button
            className="mt-2"
            size="compact"
            variant="secondary"
            disabled={pending || status.isFetching}
            onClick={() => void status.refetch()}
          >
            Check status
          </Button>
        </div>
      ) : result.status === "reconciled" ? (
        <Receipt
          receipt={result}
          conflict={error instanceof APIError && error.code === "reconciliation_conflict"}
        />
      ) : result.status === "review_required" ? (
        <>
          <h3 className="font-semibold">Reconciliation needs review</h3>
          <p className="mt-1 text-muted-foreground">
            {reviewReasons[result.reviewCode]} Contact support with the operation ID.
          </p>
        </>
      ) : (
        <ReconciliationForm workflow={workflow} preview={result} />
      )}
    </section>
  );
}

function ReconciliationForm({
  workflow,
  preview,
}: {
  workflow: Workflow;
  preview: Reconciliation;
}) {
  const { submit, pending, error } = workflow;
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const length = Array.from(reason.trim()).length;
  const valid = length > 0 && length <= 240;
  return (
    <details>
      <summary className="cursor-pointer font-medium text-primary">Reconcile usage</summary>
      <form
        className="mt-3 space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (confirmed && valid && !pending) submit(reason);
        }}
      >
        <p className="text-muted-foreground">
          If the request outcome is uncertain, retry the original request with the same
          idempotency key.
        </p>
        <p>
          Reconciliation covers the full quantity. Only grants still valid when you confirm can
          be restored.
        </p>
        <Breakdown result={preview} />
        <p className="text-xs text-muted-foreground">
          Gross usage stays unchanged. Reconciliation adds no billable operation.
        </p>
        <label className="block">
          <span className="font-medium">
            Reason <span className="text-destructive">*</span>
          </span>
          <textarea
            className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60"
            rows={2}
            required
            disabled={pending}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            aria-invalid={length > 240}
          />
          <span
            className={
              length > 240 ? "text-xs text-destructive" : "text-xs text-muted-foreground"
            }
          >
            {length} / 240 characters
          </span>
        </label>
        <label className="flex items-start gap-2">
          <input
            className="mt-0.5 size-4 shrink-0 accent-primary"
            type="checkbox"
            required
            disabled={pending}
            checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)}
          />
          <span>
            I confirmed that my application failed to complete this action after usage was
            allowed. <span className="text-destructive">*</span>
          </span>
        </label>
        {error ? (
          <p className="text-destructive" role="alert">
            {error instanceof APIError && error.status === 403
              ? "You don’t have permission to reconcile usage."
              : "No receipt was found after checking the operation. Retry with the same reason."}
          </p>
        ) : null}
        <Button type="submit" size="compact" disabled={pending || !confirmed || !valid}>
          {pending ? "Reconciling…" : "Reconcile usage"}
        </Button>
      </form>
    </details>
  );
}

function Receipt({
  receipt,
  conflict,
}: {
  receipt: Extract<Reconciliation, { status: "reconciled" }>;
  conflict: boolean;
}) {
  return (
    <>
      <h3 className="font-semibold">Usage reconciled</h3>
      {conflict ? (
        <p role="alert" className="mt-1">
          This operation was already reconciled with a different reason. The original receipt is
          shown below.
        </p>
      ) : null}
      <p className="mt-1 text-muted-foreground">
        {new Date(receipt.reconciledAt).toLocaleString()} by{" "}
        {receipt.sourceType === "api_key" ? "API key" : "dashboard user"}{" "}
        <code className="break-all text-xs">{receipt.sourceId}</code>
      </p>
      <p className="my-3 whitespace-pre-wrap break-words">{receipt.reason}</p>
      <Breakdown result={receipt} />
      <p className="mt-2 text-xs text-muted-foreground">
        Gross usage is unchanged. Reconciliation added no billable operation.
      </p>
    </>
  );
}

function Breakdown({ result }: { result: Reconciliation }) {
  return (
    <dl className="divide-y divide-border border-y border-border">
      {[
        [
          result.status === "reconciled" ? "Restored to balance" : "Restorable now",
          result.restoredQuantity,
        ],
        ["Expired", result.expiredQuantity],
        ["Used without a grant", result.unfundedQuantity],
      ].map(([label, value]) => (
        <div key={label} className="flex flex-wrap justify-between gap-2 py-2">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="font-medium tabular-nums">{value.toLocaleString()}</dd>
        </div>
      ))}
    </dl>
  );
}
