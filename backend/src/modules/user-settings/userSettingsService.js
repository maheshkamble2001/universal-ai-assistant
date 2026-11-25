import db from "../../../config/database.js";
import { recordAuditEvent } from "../../admin/services/auditLogService.js";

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

export function getUserSettings(userId) {
  const row = db.prepare("SELECT settings_json, version, updated_at FROM user_settings WHERE user_id = ?").get(userId);
  let saved = {};
  try { saved = row ? JSON.parse(row.settings_json) : {}; } catch { saved = {}; }
  return {
    preferences: { ...DEFAULT_USER_PREFERENCES, ...saved },
    version: row?.version || 0,
    updatedAt: row?.updated_at || null,
  };
}

export function updateUserSettings(userId, input) {
  const patch = validateUserPreferences(input);
  const run = db.transaction(() => {
    const current = getUserSettings(userId);
    const next = { ...current.preferences, ...patch };
    const changedKeys = Object.keys(patch).filter((key) => current.preferences[key] !== next[key]);
    if (changedKeys.length === 0) return { ...current, changedKeys: [] };

    const version = current.version + 1;
    const serialized = JSON.stringify(next);
    db.prepare(`
      INSERT INTO user_settings (user_id, settings_json, version, updated_at)
      VALUES (?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(user_id) DO UPDATE SET
        settings_json = excluded.settings_json,
        version = excluded.version,
        updated_at = CURRENT_TIMESTAMP
    `).run(userId, serialized, version);
    db.prepare(`
      INSERT INTO user_settings_history (
        user_id, version, changed_keys_json, previous_settings_json, current_settings_json
      ) VALUES (?, ?, ?, ?, ?)
    `).run(userId, version, JSON.stringify(changedKeys), JSON.stringify(current.preferences), serialized);
    recordAuditEvent({
      actorUserId: userId,
      action: "USER_SETTINGS_UPDATED",
      entityType: "USER_SETTINGS",
      entityId: String(userId),
      metadata: { version, changedKeys },
    });
    return { preferences: next, version, updatedAt: new Date().toISOString(), changedKeys };
  });
  return run.immediate();
}

export function listUserSettingsHistory(userId, limit = 50) {
  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 50));
  return db.prepare(`
    SELECT version, changed_keys_json, previous_settings_json, current_settings_json, created_at
    FROM user_settings_history
    WHERE user_id = ?
    ORDER BY version DESC
    LIMIT ?
  `).all(userId, safeLimit).map((row) => ({
    version: row.version,
    changedKeys: JSON.parse(row.changed_keys_json),
    previousPreferences: JSON.parse(row.previous_settings_json),
    currentPreferences: JSON.parse(row.current_settings_json),
    createdAt: row.created_at,
  }));
}
