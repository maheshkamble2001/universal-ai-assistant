
import rateLimit from "express-rate-limit";

/**
 * Creates a reusable rate limiter.
 *
 * @param {object} options - express-rate-limit configuration
 * @returns {Function} Express middleware
 */
export const createRateLimiter = (options = {}) => {
  if (
    !options ||
    typeof options !== "object" ||
    Array.isArray(options)
  ) {
    throw new TypeError("Rate limiter options must be an object.");
  }

  if (!Number.isFinite(options.windowMs) || options.windowMs <= 0) {
    throw new TypeError("A valid windowMs value is required.");
  }

  if (!Number.isInteger(options.limit) || options.limit <= 0) {
    throw new TypeError("A valid positive limit is required.");
  }

  return rateLimit({
    standardHeaders: "draft-8",
    legacyHeaders: false,
    ...options,
  });
};

export default createRateLimiter;
