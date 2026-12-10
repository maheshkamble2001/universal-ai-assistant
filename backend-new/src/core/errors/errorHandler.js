import { AppError } from "./AppError.js";

export function errorHandler(logger) {
  return (error, req, res, _next) => {
    if (res.headersSent) return;

    const known = error instanceof AppError;
    const rawStatus = Number(error.statusCode);
    const status = known
      ? error.statusCode
      : rawStatus >= 400 && rawStatus < 600
        ? rawStatus
        : 500;
    const requestId = req.requestId || null;

    if (status >= 500) {
      logger?.error?.("request.failed", {
        requestId,
        code: error.code || "INTERNAL_ERROR",
        message: error.message,
      });
    }

    // Preserve safe application error codes for expected 4xx responses.
    // Unknown server errors remain intentionally generic to clients.
    const safeClientCode =
      status < 500 && typeof error.code === "string" && /^[A-Z][A-Z0-9_]{1,63}$/.test(error.code)
        ? error.code
        : "INTERNAL_ERROR";

    const body = {
      success: false,
      message: status >= 500 ? "Internal server error." : error.message,
      code: known ? error.code : safeClientCode,
      requestId,
    };

    if (known && error.details && status < 500) body.details = error.details;
    res.status(status).json(body);
  };
}
