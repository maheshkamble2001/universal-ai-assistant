import { getApplicationModels } from "../../../database/models/applicationModels.js";

const ALLOWED_SETTINGS = Object.freeze({
  "security.login_attempt_limit": { min: 1, max: 20, category: "SECURITY" },
  "security.registration_attempt_limit": { min: 1, max: 20, category: "SECURITY" },
  "notifications.retention_days": { min: 1, max: 3650, category: "NOTIFICATIONS" },
});

export async function getSecurityLimit(settingKey, fallback) {
  const rule = ALLOWED_SETTINGS[settingKey];
  if (!rule) return fallback;

  const { AdminSetting } = getApplicationModels().supabase;
  const row = await AdminSetting.findByPk(settingKey, {
    attributes: ["setting_value"],
    raw: true,
  });
  const value = Number(row?.setting_value);
  return Number.isInteger(value) && value >= rule.min && value <= rule.max
    ? value
    : fallback;
}

export async function listAdminSettings() {
  const { AdminSetting } = getApplicationModels().supabase;
  const rows = await AdminSetting.findAll({
    where: {
      setting_key: Object.keys(ALLOWED_SETTINGS),
    },
    attributes: ["setting_key", "setting_value", "value_type", "category", "updated_by", "updated_at"],
    order: [["setting_key", "ASC"]],
    raw: true,
  });

  return rows.map((row) => ({
    ...row,
    setting_value: Number(row.setting_value),
  }));
}

export async function updateAdminSecuritySetting(settingKey, rawValue, actorUserId) {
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

  const { AdminSetting } = getApplicationModels().supabase;
  const [updatedRows] = await AdminSetting.update(
    {
      setting_value: String(value),
      updated_by: actorUserId,
      updated_at: new Date().toISOString(),
    },
    { where: { setting_key: settingKey } },
  );

  if (updatedRows === 0) {
    const error = new Error("The requested security setting does not exist in Supabase settings.");
    error.statusCode = 404;
    throw error;
  }

  return (await listAdminSettings()).find((item) => item.setting_key === settingKey);
}

export const ADMIN_SECURITY_SETTING_RULES = ALLOWED_SETTINGS;
