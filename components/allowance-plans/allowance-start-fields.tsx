"use client";
import { CalendarBlankIcon } from "@phosphor-icons/react";
import { ByteDatePicker } from "byte-datepicker";
import { useState } from "react";
import { useApplicationTheme } from "@/components/application/application-theme";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function useAllowanceStart() {
  const [start, setStart] = useState(() => {
    const date = new Date();
    return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  });
  const [startTime, setStartTime] = useState(() => new Date().toISOString().slice(11, 16));
  return { start, setStart, startTime, setStartTime };
}
export function AllowanceStartFields({
  start,
  setStart,
  startTime,
  setStartTime,
  pending,
}: ReturnType<typeof useAllowanceStart> & { pending: boolean }) {
  const { resolvedTheme } = useApplicationTheme();
  return (
    <div>
      <Label htmlFor="source-start">
        Renewal start date (UTC){" "}
        <span aria-hidden="true" className="text-destructive">
          *
        </span>
      </Label>
      <ByteDatePicker
        value={start}
        onChange={(date) => {
          if (date) setStart(date);
        }}
        includeDays
        formatString="dd mmm yyyy"
        hideInput
        required
        disabled={pending}
        theme={resolvedTheme}
      >
        {({ open, isOpen, formattedValue }) => (
          <button
            id="source-start"
            type="button"
            className="mt-2 flex h-11 w-full items-center justify-between rounded-lg border border-border bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50"
            onClick={open}
            disabled={pending}
            aria-label="Renewal start date (UTC, required)"
            aria-haspopup="dialog"
            aria-expanded={isOpen}
          >
            <span>{formattedValue}</span>
            <CalendarBlankIcon aria-hidden="true" />
          </button>
        )}
      </ByteDatePicker>
      <Label className="mt-3" htmlFor="source-time">
        Start time (UTC){" "}
        <span aria-hidden="true" className="text-destructive">
          *
        </span>
      </Label>
      <Input
        id="source-time"
        type="time"
        step={60}
        className="mt-2"
        value={startTime}
        onChange={(event) => setStartTime(event.target.value)}
        required
        disabled={pending}
      />
      <p className="mt-2 text-xs text-muted-foreground">
        A past start grants the full current period without earlier credits or proration.
      </p>
    </div>
  );
}
