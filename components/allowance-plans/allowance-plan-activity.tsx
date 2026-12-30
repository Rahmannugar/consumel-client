"use client";

import { CaretDownIcon } from "@phosphor-icons/react";
import type { UseInfiniteQueryResult } from "@tanstack/react-query";
import Link from "next/link";
import type { ReactNode, Ref } from "react";
import { useProjectWorkspace } from "@/components/projects/project-workspace-client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { AllowancePlanRevision } from "@/lib/allowance-plans/allowance-plans.service";
import type { AllowancePlan } from "@/lib/allowance-plans/allowance-plans.types";
import {
  useAllowancePlanAssignments,
  useAllowancePlanRevisions,
} from "@/lib/allowance-plans/useAllowancePlans";
import { allowanceUTCDateTime } from "@/lib/balances/allowances.format";
import { AssignCustomers } from "./assign-customers";

export function AllowancePlanAssignments({
  plan,
  headingRef,
}: {
  plan: AllowancePlan;
  headingRef: Ref<HTMLHeadingElement>;
}) {
  const { project, environment } = useProjectWorkspace();
  const query = useAllowancePlanAssignments(
    { projectId: project.id, environment: environment.name },
    plan.key,
  );
  const assignments = query.data?.pages.flatMap((page) => page.assignments) ?? [];

  return (
    <section
      aria-labelledby="plan-assignments"
      className="mt-8 rounded-xl border border-border bg-card"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="min-w-0 flex-1 basis-72">
          <h2
            id="plan-assignments"
            ref={headingRef}
            tabIndex={-1}
            className="scroll-mt-20 text-sm font-semibold"
          >
            Customer assignments
          </h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            To archive this plan, wait for scheduled switches to finish and detach any remaining
            customers.
          </p>
        </div>
        <AssignCustomers plan={plan} />
      </header>
      <PlanActivityPage
        query={query}
        items="assignments"
        empty={
          assignments.length === 0
            ? "No customers are using or linked to this plan."
            : undefined
        }
      >
        <ul className="divide-y divide-border">
          {assignments.map((assignment) => (
            <li
              key={assignment.customerId}
              className="grid gap-2 px-5 py-3 text-xs sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:gap-4"
            >
              <div className="min-w-0">
                <Link
                  prefetch={false}
                  className="break-all text-sm font-medium text-primary underline-offset-4 hover:underline"
                  href={`/dashboard/${project.slug}/customers/${encodeURIComponent(assignment.customerId)}/balances/${encodeURIComponent(plan.meterKey)}`}
                >
                  {assignment.customerName || assignment.customerId}
                </Link>
                {assignment.customerName &&
                assignment.customerName !== assignment.customerId ? (
                  <p className="mt-1 break-all font-mono text-muted-foreground">
                    {assignment.customerId}
                  </p>
                ) : null}
              </div>
              <div className="space-y-1 sm:justify-self-end sm:text-right">
                {assignment.current ? <p>Currently inherits this plan</p> : null}
                {assignment.pending ? (
                  <p>
                    Scheduled to inherit
                    {assignment.pendingEffectiveAt ? (
                      <>
                        {" "}
                        ·{" "}
                        <time dateTime={assignment.pendingEffectiveAt}>
                          {allowanceUTCDateTime(assignment.pendingEffectiveAt)}
                        </time>
                      </>
                    ) : null}
                  </p>
                ) : null}
                {assignment.retained && !assignment.current && !assignment.pending ? (
                  <p>Plan kept for restoring inheritance</p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </PlanActivityPage>
    </section>
  );
}

export function AllowancePlanRevisions({
  plan,
  onReview,
}: {
  plan: AllowancePlan;
  onReview: (revision: AllowancePlanRevision, trigger: HTMLButtonElement) => void;
}) {
  const { project, environment } = useProjectWorkspace();
  const query = useAllowancePlanRevisions(
    { projectId: project.id, environment: environment.name },
    plan.key,
  );
  const revisions = query.data?.pages.flatMap((page) => page.revisions) ?? [];

  return (
    <section
      aria-labelledby="plan-revisions"
      className="mt-6 rounded-xl border border-border bg-card"
    >
      <header className="px-5 py-4">
        <h2 id="plan-revisions" className="text-sm font-semibold">
          Revision history
        </h2>
      </header>
      <PlanActivityPage
        query={query}
        items="revisions"
        empty={revisions.length === 0 ? "No revisions are available." : undefined}
      >
        <ol className="divide-y divide-border">
          {revisions.map((revision) => (
            <li key={revision.version}>
              <details>
                <summary className="group/revision flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 text-xs hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                  <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className="text-sm font-medium">Version {revision.version}</span>
                    {revision.version === plan.version ? (
                      <span className="rounded-sm bg-muted px-1.5 py-0.5 text-muted-foreground">
                        Current
                      </span>
                    ) : null}
                  </span>
                  <span className="flex items-center gap-3 text-right text-muted-foreground">
                    <time dateTime={revision.createdAt}>
                      {allowanceUTCDateTime(revision.createdAt)}
                    </time>
                    <CaretDownIcon
                      aria-hidden
                      className="size-3.5 shrink-0 group-open/revision:rotate-180"
                    />
                  </span>
                </summary>
                <div className="space-y-3 border-t border-border/60 px-5 py-4">
                  <dl className="grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-4">
                    <RevisionField label="Name">{revision.name}</RevisionField>
                    <RevisionField label="Units per renewal">
                      {revision.quantity.toLocaleString()}
                    </RevisionField>
                    <RevisionField label="Unused units">
                      {revision.rolloverCap
                        ? `Carry up to ${revision.rolloverCap.toLocaleString()} units`
                        : "Reset at renewal"}
                    </RevisionField>
                    <RevisionField label="Recurring grants">
                      {revision.enabled ? "Enabled" : "Stopped"}
                    </RevisionField>
                    <RevisionField label="Published by">
                      {revision.sourceType === "api_key" ? "API key" : "Dashboard user"}
                    </RevisionField>
                    <RevisionField label="Publisher ID" wide>
                      <code className="break-all">{revision.sourceId}</code>
                    </RevisionField>
                  </dl>
                  {revision.version < plan.version ? (
                    <Button
                      variant="secondary"
                      size="compact"
                      aria-label={`Use settings from version ${revision.version}`}
                      onClick={(event) => onReview(revision, event.currentTarget)}
                    >
                      Use these settings
                    </Button>
                  ) : null}
                </div>
              </details>
            </li>
          ))}
        </ol>
      </PlanActivityPage>
    </section>
  );
}

function RevisionField({
  label,
  children,
  wide = false,
}: {
  label: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={wide ? "col-span-2 min-w-0" : "min-w-0"}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words text-xs">{children}</dd>
    </div>
  );
}

function PlanActivityPage({
  query,
  items,
  empty,
  children,
}: {
  query: UseInfiniteQueryResult;
  items: "assignments" | "revisions";
  empty?: string;
  children: ReactNode;
}) {
  if (query.isPending) {
    return (
      <div className="px-5 pb-4" role="status">
        <span className="sr-only">Loading {items}…</span>
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }
  return (
    <div className="border-t border-border" aria-busy={query.isFetching}>
      {query.data ? (
        empty ? (
          <p className="px-5 py-4 text-sm text-muted-foreground">{empty}</p>
        ) : (
          children
        )
      ) : null}
      {query.isError && !query.isFetchNextPageError ? (
        <div className="flex flex-wrap items-center gap-2 px-5 py-3">
          <p className="text-xs text-destructive" role="alert">
            {query.data ? `Could not refresh ${items}.` : `Could not load ${items}.`}
          </p>
          <Button
            size="compact"
            variant="quiet"
            disabled={query.isFetching}
            onClick={() => query.refetch({ cancelRefetch: false })}
          >
            {query.isFetching ? "Retrying…" : "Try again"}
          </Button>
        </div>
      ) : null}
      {query.hasNextPage ? (
        <div className="flex flex-wrap items-center gap-2 border-t border-border px-5 py-2">
          {query.isFetchNextPageError ? (
            <p role="alert" className="text-xs text-destructive">
              Could not load more {items}.
            </p>
          ) : null}
          <Button
            size="compact"
            variant="quiet"
            disabled={query.isFetching}
            onClick={() => query.fetchNextPage({ cancelRefetch: false })}
          >
            {query.isFetchingNextPage ? `Loading ${items}…` : `Load more ${items}`}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
