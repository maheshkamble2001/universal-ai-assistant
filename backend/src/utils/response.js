
/**
 * Sends a standardized successful API response.
 *
 * @param {object} res - Express response object
 * @param {object} options
 * @param {string} options.message
 * @param {*} options.data
 * @param {number} options.statusCode
 * @param {object|null} options.meta
 */
export const sendSuccess = (
  res,
  {
    message = "Request successful.",
    data = null,
    statusCode = 200,
    meta = null,
  } = {}
) => {
  const response = {
    success: true,
    message,
    data,
  };

  if (meta !== null) {
    response.meta = meta;
  }

  return res.status(statusCode).json(response);
};

/**
 * Sends a resource-created response.
 */
export const sendCreated = (
  res,
  {
    message = "Resource created successfully.",
    data = null,
    meta = null,
  } = {}
) => {
  return sendSuccess(res, {
    message,
    data,
    statusCode: 201,
    meta,
  });
};

/**
 * Sends an empty successful response.
 */
export const sendNoContent = (res) => {
  return res.status(204).send();
};
