import { z } from "zod";

const jsonObjectSchema = z.record(z.string(), z.unknown());

export const createApprovalSchema = z.object({
  requestType: z.string().trim().min(1).max(100),
  target: jsonObjectSchema,
  action: jsonObjectSchema,
  plan: jsonObjectSchema,
  planVersion: z.number().int().positive(),
  riskLevel: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  requiredPermissions: z.array(z.string().trim().min(1).max(150)).max(50),
  expiresInMinutes: z.number().int().min(1).max(1440).optional(),
}).strict();

export const decideApprovalSchema = z.object({
  decision: z.enum(["APPROVE", "REJECT"]),
  reason: z.string().max(2000).optional().default(""),
}).strict().superRefine((data, context) => {
  if (data.decision === "REJECT" && !data.reason.trim()) {
    context.addIssue({
      code: "custom",
      path: ["reason"],
      message: "A reason is required when rejecting an approval request.",
    });
  }
});

export const approvalListQuerySchema = z.object({
  requestType: z.string().trim().min(1).max(100).optional(),
  status: z.enum([
    "PENDING_APPROVAL",
    "APPROVED",
    "REJECTED",
    "EXPIRED",
    "INVALIDATED",
    "EXECUTION_AUTHORIZED",
    "EXECUTING",
    "SUCCEEDED",
    "FAILED",
    "CANCELLED",
  ]).optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
}).strict();

export function parseApprovalPayload(schema, payload) {
  const result = schema.safeParse(payload);

  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    }));

    return { success: false, details };
  }

  return { success: true, data: result.data };
}
