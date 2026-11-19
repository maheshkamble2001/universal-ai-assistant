import db from "../../../config/database.js";

const ALLOWED_SETTINGS = Object.freeze({
  "security.login_attempt_limit": { min: 1, max: 20, category: "SECURITY" },
  "security.registration_attempt_limit": { min: 1, max: 20, category: "SECURITY" },
  "notifications.retention_days": { min: 1, max: 3650, category: "NOTIFICATIONS" },
});

export function getSecurityLimit(settingKey, fallback) {
  const rule = ALLOWED_SETTINGS[settingKey];
  if (!rule) return fallback;
  const row = db.prepare(
    "SELECT setting_value FROM admin_settings WHERE setting_key = ?"
  ).get(settingKey);
  const value = Number(row?.setting_value);
  return Number.isInteger(value) && value >= rule.min && value <= rule.max
    ? value
    : fallback;
}

export function listAdminSettings() {
  return db.prepare(`
    SELECT setting_key, setting_value, value_type, category, updated_by, updated_at
    FROM admin_settings
    WHERE setting_key IN ('security.login_attempt_limit', 'security.registration_attempt_limit', 'notifications.retention_days')
    ORDER BY setting_key
  `).all().map((row) => ({
    ...row,
    setting_value: Number(row.setting_value),
  }));
}

export function updateAdminSecuritySetting(settingKey, rawValue, actorUserId) {
  const rule = ALLOWED_SETTINGS[settingKey];
  if (!rule) {
    const error = new Error("This setting is not editable through the Admin Settings API.");
    error.statusCode = 400;
    throw error;
  }
  const value = Number(rawValue);
  if (!Number.isInteger(value) || value < rule.min || value > rule.max) {
    const error = new Error(`Value must be an integer between ${rule.min} and ${rule.max}.`);
    error.statusCode = 400;
    throw error;
  }
  db.prepare(`
    UPDATE admin_settings
    SET setting_value = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
    WHERE setting_key = ?
  `).run(String(value), actorUserId, settingKey);
  return listAdminSettings().find((item) => item.setting_key === settingKey);
}

export const ADMIN_SECURITY_SETTING_RULES = ALLOWED_SETTINGS;
