
/**
 * Handles requests to routes that do not exist.
 * Register after all API routes and before errorMiddleware.
 */
export const notFoundMiddleware = (req, res, next) => {
  const error = new Error(
    `Route not found: ${req.method} ${req.originalUrl}`
  );

  error.status = 404;
  error.code = "ROUTE_NOT_FOUND";

  return next(error);
};

export default notFoundMiddleware;
