export const isRequired = (value) => value !== null && value !== undefined && String(value).trim().length > 0;

export function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}

export function isValidUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function validateRequiredFields(values, fields) {
  return fields.reduce((errors, field) => {
    if (!isRequired(values?.[field])) errors[field] = "This field is required.";
    return errors;
  }, {});
}
