
/**
 * Wraps an async Express controller.
 * Automatically forwards rejected promises to Express error handling.
 *
 * @param {Function} handler
 * @returns {Function}
 */
export const asyncHandler = (handler) => {
  if (typeof handler !== "function") {
    throw new TypeError("asyncHandler requires a function.");
  }

  return function (req, res, next) {
    return Promise.resolve(handler(req, res, next)).catch(next);
  };
};

export default asyncHandler;
