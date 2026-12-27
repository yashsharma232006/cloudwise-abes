import { z } from "zod";
import type { ComputeOptionId } from "@/config/abesCloud";

export const workloadSchema = z.object({
  users: z.coerce
    .number({ invalid_type_error: "Users must be a number." })
    .int("Users must be a whole number.")
    .min(1, "At least 1 user is required.")
    .max(1_000_000, "Users cannot exceed 1,000,000."),
  trafficCurve: z
    .array(
      z.coerce
        .number({ invalid_type_error: "Each hourly traffic value must be a number." })
        .finite("Traffic value must be finite.")
        .min(0, "Requests per second cannot be negative.")
        .max(100_000, "Requests per second cannot exceed 100,000.")
    )
    .length(24, "Traffic curve must contain exactly 24 hourly values (hours 0 to 23)."),
  storageGb: z.coerce
    .number({ invalid_type_error: "Storage must be a number." })
    .finite()
    .min(0, "Storage cannot be negative.")
    .max(1_000_000, "Storage cannot exceed 1,000,000 GB."),
  dataOutGb: z.coerce
    .number({ invalid_type_error: "Data transfer out must be a number." })
    .finite()
    .min(0, "Data transfer out cannot be negative.")
    .max(10_000_000, "Data transfer out cannot exceed 10,000,000 GB."),
  needsOsControl: z.boolean().default(false),
  dataMustStayOnCampus: z.boolean().default(false),
  simulationOption: z
    .enum(["iaas_small", "iaas_medium", "iaas_large", "paas"])
    .optional(),
});

export type WorkloadInput = z.infer<typeof workloadSchema> & {
  simulationOption?: ComputeOptionId;
};

export const saveScenarioSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Scenario name must be at least 2 characters.")
    .max(80, "Scenario name must be 80 characters or fewer."),
  description: z.string().trim().max(400).optional().default(""),
  workload: workloadSchema,
});

export type SaveScenarioInput = z.infer<typeof saveScenarioSchema>;

export const parsePromptSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(8, "Please describe your workload in at least 8 characters.")
    .max(600, "Description must be 600 characters or fewer."),
});
