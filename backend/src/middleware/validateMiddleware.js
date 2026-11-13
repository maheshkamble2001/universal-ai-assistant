
import { BadRequestError } from "../core/errors/AppError.js";
import { formatValidationErrors } from "../utils/validation.js";

/**
 * Validates request data using a Zod schema.
 *
 * @param {import("zod").ZodType} schema
 * @param {"body" | "query" | "params"} source
 * @returns {Function} Express middleware
 */
export const validateMiddleware = (schema, source = "body") => {
  if (!schema || typeof schema.safeParse !== "function") {
    throw new TypeError("A valid Zod schema is required.");
  }

  const allowedSources = ["body", "query", "params"];

  if (!allowedSources.includes(source)) {
    throw new TypeError(
      "Validation source must be body, query, or params."
    );
  }

  return (req, res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      return next(
        new BadRequestError(
          "Request validation failed.",
          formatValidationErrors(result.error.issues)
        )
      );
    }

    // Store validated and parsed data separately.
    // Original request data remains unchanged.
    req.validated = {
      ...req.validated,
      [source]: result.data,
    };

    return next();
  };
};

export default validateMiddleware;
