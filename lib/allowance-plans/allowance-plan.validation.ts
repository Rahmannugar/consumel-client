import { z } from "zod";
import { allowanceFormSchema } from "@/lib/balances/allowance.validation";
import { createCustomerSchema } from "@/lib/customers/customer.validation";

export const allowancePlanFormSchema = z
  .object({
    quantity: allowanceFormSchema.shape.quantity,
    rolloverCap: allowanceFormSchema.shape.rolloverCap,
    intervalUnit: allowanceFormSchema.shape.intervalUnit,
    intervalCount: allowanceFormSchema.shape.intervalCount,
    enabled: allowanceFormSchema.shape.enabled,
    key: z
      .string()
      .trim()
      .regex(
        /^[a-z][a-z0-9_-]{0,63}$/,
        "Use a lowercase letter followed by up to 63 lowercase letters, numbers, underscores, or hyphens.",
      ),
    name: z.string().trim().min(1, "Enter a name.").max(100, "Use 100 characters or fewer."),
    meterKey: z.string().min(1, "Select a meter."),
  })
  .refine((value) => Number.isSafeInteger(value.quantity + value.rolloverCap), {
    message: "The allowance plus rollover cap is too large to manage in the dashboard.",
    path: ["rolloverCap"],
  });

export const assignmentCustomersSchema = z
  .string()
  .transform((value) =>
    value
      .split(/\r?\n/)
      .map((id) => id.trim())
      .filter(Boolean),
  )
  .pipe(
    z
      .array(createCustomerSchema.shape.customerId)
      .min(1, "Enter at least one customer ID.")
      .max(50, "Assign up to 50 customers at a time.")
      .refine((ids) => new Set(ids).size === ids.length, "Remove duplicate customer IDs."),
  );

export function allowanceStartISO(start: Date, time: string) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const anchor = new Date(
    Date.UTC(
      start.getFullYear(),
      start.getMonth(),
      start.getDate(),
      Number(time.slice(0, 2)),
      Number(time.slice(3, 5)),
    ),
  );
  if (Number.isNaN(anchor.getTime())) return null;
  const valid = allowanceFormSchema.shape.startsAt.safeParse(anchor.toISOString());
  return valid.success ? valid.data : null;
}
