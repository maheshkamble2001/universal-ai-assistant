export const DEFAULT_ADMIN_SETTINGS = [
  { settingKey: "security.login_attempt_limit", settingValue: "5", valueType: "INTEGER", category: "SECURITY" },
  { settingKey: "security.registration_attempt_limit", settingValue: "5", valueType: "INTEGER", category: "SECURITY" },
  { settingKey: "notifications.retention_days", settingValue: "90", valueType: "INTEGER", category: "NOTIFICATIONS" },
];

export function initializeAdminSettingsSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_settings (
      setting_key TEXT PRIMARY KEY,
      setting_value TEXT NOT NULL,
      value_type TEXT NOT NULL CHECK (value_type IN ('INTEGER', 'STRING', 'BOOLEAN')),
      category TEXT NOT NULL DEFAULT 'GENERAL',
      updated_by INTEGER,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
    );
  `);
  const insert = db.prepare(`
    INSERT OR IGNORE INTO admin_settings
      (setting_key, setting_value, value_type, category)
    VALUES (?, ?, ?, ?)
  `);
  for (const setting of DEFAULT_ADMIN_SETTINGS) {
    insert.run(setting.settingKey, setting.settingValue, setting.valueType, setting.category);
  }
}
export default initializeAdminSettingsSchema;
