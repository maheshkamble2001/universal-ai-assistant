function flattenClassNames(value, result) {
  if (!value) return;
  if (typeof value === "string" || typeof value === "number") {
    result.push(String(value));
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item) => flattenClassNames(item, result));
    return;
  }
  if (typeof value === "object") {
    Object.entries(value).forEach(([name, enabled]) => {
      if (enabled) result.push(name);
    });
  }
}

export function cn(...values) {
  const result = [];
  values.forEach((value) => flattenClassNames(value, result));
  return result.join(" ");
}
