
import { AppError } from "../core/errors/AppError.js";

/**
 * Centralized Express error handler.
 * Must be registered after all API routes.
 */
export const errorMiddleware = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  // Request body size limit
  if (err?.type === "entity.too.large" || err?.status === 413) {
    return res.status(413).json({
      success: false,
      message: "Request body is too large.",
      code: "PAYLOAD_TOO_LARGE",
    });
  }

  // Expected application errors
  if (err instanceof AppError) {
    const response = {
      success: false,
      message: err.message,
      code: err.code,
    };

    if (err.details !== null) {
      response.details = err.details;
    }

    return res.status(err.statusCode).json(response);
  }

  // Unexpected errors
  console.error("Express middleware error:", {
    name: err?.name,
    message: err?.message,
    stack: err?.stack,
  });

  // Preserve existing behavior for other client errors
  const statusCode =
    Number.isInteger(err?.status) &&
    err.status >= 400 &&
    err.status < 500
      ? err.status
      : 500;

  return res.status(statusCode).json({
    success: false,
    message:
      statusCode < 500
        ? "Invalid request."
        : "Internal server error.",
  });
};

export default errorMiddleware;
