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

const ENUMS = Object.freeze({
  responseStyle: ["balanced", "concise", "detailed", "friendly"],
  responseDetail: ["brief", "standard", "deep"],
  preferredModelProfile: ["admin-managed"],
  voiceStyle: ["natural", "futuristic"],
  responseLanguage: ["auto", "en", "mr", "hi"],
});
const BOOLEANS = new Set(["voiceOutput", "emailNotifications", "productNotifications", "securityNotifications", "reduceMotion"]);

function validationError(message) {
  return Object.assign(new Error(message), { code: "USER_SETTINGS_VALIDATION_FAILED", statusCode: 400 });
}

export function validateUserPreferences(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw validationError("Preferences must be a JSON object.");
  const entries = Object.entries(input);
  if (entries.length < 1 || entries.length > 20) throw validationError("Provide between 1 and 20 preference values.");
  const patch = {};
  for (const [key, value] of entries) {
    if (Object.hasOwn(ENUMS, key)) {
      if (!ENUMS[key].includes(value)) throw validationError(`Invalid value for ${key}.`);
      patch[key] = value;
    } else if (BOOLEANS.has(key)) {
      if (typeof value !== "boolean") throw validationError(`${key} must be true or false.`);
      patch[key] = value;
    } else {
      throw validationError(`Preference ${key} cannot be changed from personal settings.`);
    }
  }
  return patch;
}
