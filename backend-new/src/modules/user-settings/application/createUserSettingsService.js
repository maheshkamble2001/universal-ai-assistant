import { DEFAULT_USER_PREFERENCES, validateUserPreferences } from "../domain/userSettingsValidation.js";

function httpError(message, code, statusCode) {
  return Object.assign(new Error(message), { code, statusCode });
}
function plain(record) {
  return record?.get ? record.get({ plain: true }) : record;
}
function parseJson(value, fallback) {
  try { return typeof value === "string" ? JSON.parse(value) : value ?? fallback; }
  catch { return fallback; }
}

export function createUserSettingsService({ models } = {}) {
  const UserSetting = models?.UserSetting;
  const UserSettingHistory = models?.UserSettingHistory;
  const AuditLog = models?.AuditLog ?? null;
  if (!UserSetting || !UserSettingHistory) throw new TypeError("User settings models are required.");

  async function read(userId, transaction) {
    const row = await UserSetting.findByPk(Number(userId), transaction ? { transaction } : undefined);
    const value = plain(row);
    return {
      preferences: { ...DEFAULT_USER_PREFERENCES, ...parseJson(value?.settings_json, {}) },
      version: Number(value?.version) || 0,
      updatedAt: value?.updated_at ?? null,
    };
  }

  return Object.freeze({
    get: read,

    async update(userId, input) {
      const id = Number(userId);
      if (!Number.isSafeInteger(id) || id < 1) throw httpError("Authentication is required.", "AUTH_REQUIRED", 401);
      const patch = validateUserPreferences(input);
      const sequelize = UserSetting.sequelize;
      const execute = async (transaction) => {
        const current = await read(id, transaction);
        const next = { ...current.preferences, ...patch };
        const changedKeys = Object.keys(patch).filter((key) => current.preferences[key] !== next[key]);
        if (!changedKeys.length) return { ...current, changedKeys: [] };
        const version = current.version + 1;
        const now = new Date().toISOString();
        const serialized = JSON.stringify(next);
        const existing = await UserSetting.findByPk(id, { transaction });
        if (existing) await existing.update({ settings_json: serialized, version, updated_at: now }, { transaction });
        else await UserSetting.create({ user_id: id, settings_json: serialized, version, created_at: now, updated_at: now }, { transaction });
        await UserSettingHistory.create({
          user_id: id, version, changed_keys_json: JSON.stringify(changedKeys),
          previous_settings_json: JSON.stringify(current.preferences),
          current_settings_json: serialized, created_at: now,
        }, { transaction });
        if (AuditLog) {
          for (const settingKey of changedKeys) {
            await AuditLog.create({
              actor_user_id: id,
              action: "user.settings.preference.updated",
              entity_type: "user_setting",
              entity_id: String(id) + ":" + settingKey,
              outcome: "SUCCESS",
              metadata_json: JSON.stringify({ version, settingKey }),
              created_at: now,
            }, { transaction });
          }
        }
        return { preferences: next, version, updatedAt: now, changedKeys };
      };
      return sequelize?.transaction ? sequelize.transaction(execute) : execute(undefined);
    },

    async history(userId, limit = 50) {
      const id = Number(userId);
      if (!Number.isSafeInteger(id) || id < 1) throw httpError("Authentication is required.", "AUTH_REQUIRED", 401);
      const safeLimit = Math.max(1, Math.min(100, Number(limit) || 50));
      const rows = await UserSettingHistory.findAll({ where: { user_id: id }, order: [["version", "DESC"]], limit: safeLimit });
      return rows.map((item) => {
        const row = plain(item);
        return {
          version: row.version,
          changedKeys: parseJson(row.changed_keys_json, []),
          previousPreferences: parseJson(row.previous_settings_json, {}),
          currentPreferences: parseJson(row.current_settings_json, {}),
          createdAt: row.created_at,
        };
      });
    },
  });
}
