
import { z } from "zod";

/**
 * Converts Zod validation issues into a consistent format.
 */
export const formatValidationErrors = (issues = []) => {
  return issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join(".") : "general",
    message: issue.message,
    code: issue.code,
  }));
};

/**
 * Validates data against a Zod schema.
 *
 * @param {import("zod").ZodType} schema
 * @param {*} data
 * @returns {{ success: boolean, data?: *, errors?: Array }}
 */
export const validateData = (schema, data) => {
  if (!schema || typeof schema.safeParse !== "function") {
    throw new TypeError("A valid Zod schema is required.");
  }

  const result = schema.safeParse(data);

  if (!result.success) {
    return {
      success: false,
      errors: formatValidationErrors(result.error.issues),
    };
  }

  return {
    success: true,
    data: result.data,
  };
};

export { z };
