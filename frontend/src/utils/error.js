export function getErrorMessage(error, fallback = "Something went wrong. Please try again.") {
  if (typeof error === "string" && error.trim()) return error;
  return error?.response?.data?.message || error?.data?.message || error?.message || fallback;
}

export function isAbortError(error) {
  return error?.name === "AbortError";
}
