export const DEFAULT_USER_PREFERENCES = Object.freeze({
  responseStyle: "balanced",
  responseDetail: "standard",
  preferredModelProfile: "admin-managed",
  voiceOutput: false,
  voiceStyle: "natural",
  responseLanguage: "auto",
  emailNotifications: true,
  productNotifications: true,
  securityNotifications: true,
  reduceMotion: false,
});

const ENUMS = {
  responseStyle: ["balanced", "concise", "detailed", "friendly"],
  responseDetail: ["brief", "standard", "deep"],
  preferredModelProfile: ["admin-managed"],
  voiceStyle: ["natural", "futuristic"],
  responseLanguage: ["auto", "en", "mr", "hi"],
};
const BOOLEANS = new Set([
  "voiceOutput", "emailNotifications", "productNotifications",
  "securityNotifications", "reduceMotion",
]);

export function validateUserPreferences(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    const error = new Error("Preferences must be a JSON object.");
    error.statusCode = 400;
    throw error;
  }
  const entries = Object.entries(input);
  if (entries.length < 1 || entries.length > 20) {
    const error = new Error("Provide between 1 and 20 preference values.");
    error.statusCode = 400;
    throw error;
  }
  const patch = {};
  for (const [key, value] of entries) {
    if (Object.hasOwn(ENUMS, key)) {
      if (!ENUMS[key].includes(value)) {
        const error = new Error(`Invalid value for ${key}.`);
        error.statusCode = 400;
        throw error;
      }
      patch[key] = value;
    } else if (BOOLEANS.has(key)) {
      if (typeof value !== "boolean") {
        const error = new Error(`${key} must be true or false.`);
        error.statusCode = 400;
        throw error;
      }
      patch[key] = value;
    } else {
      const error = new Error(`Preference ${key} cannot be changed from personal settings.`);
      error.statusCode = 400;
      throw error;
    }
  }
  return patch;
}

