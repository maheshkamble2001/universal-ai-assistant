import express from "express";
import authMiddleware from "../../middleware/authMiddleware.js";
import { requireMasterAdmin } from "../../middleware/requireMasterAdmin.js";
import { requirePermission } from "../../middleware/permissionMiddleware.js";
import db from "../../config/database.js";
import { recordAuditEvent } from "../admin/services/auditLogService.js";
import { STORAGE_PROVIDER_KEYS, testStorageProviderConnection } from "./storageProviderConnections.js";

const router = express.Router();
router.use(authMiddleware, requireMasterAdmin);

const DISPLAY_NAMES = {
  onedrive: "Microsoft OneDrive",
  dropbox: "Dropbox",
  "cloudflare-r2": "Cloudflare R2",
};

router.get("/providers", requirePermission("users.read"), (_req, res) => {
  return res.status(200).json({
    success: true,
    data: STORAGE_PROVIDER_KEYS.map((providerKey) => ({
      providerKey,
      displayName: DISPLAY_NAMES[providerKey],
      connectionConfigured: providerKey === "onedrive"
        ? Boolean(process.env.ONEDRIVE_CLIENT_ID && process.env.ONEDRIVE_CLIENT_SECRET && process.env.ONEDRIVE_REFRESH_TOKEN)
        : providerKey === "dropbox"
          ? Boolean(process.env.DROPBOX_APP_KEY && process.env.DROPBOX_APP_SECRET && process.env.DROPBOX_REFRESH_TOKEN)
          : Boolean(process.env.CLOUDFLARE_R2_ACCOUNT_ID && process.env.CLOUDFLARE_R2_ACCESS_KEY_ID && process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY && process.env.CLOUDFLARE_R2_BUCKET),
    })),
  });
});

router.post("/providers/:providerKey/test", requirePermission("users.manage"), async (req, res) => {
  const providerKey = String(req.params.providerKey || "");
  if (!STORAGE_PROVIDER_KEYS.includes(providerKey)) {
    return res.status(404).json({ success: false, message: "Unsupported storage provider." });
  }

  try {
    const result = await testStorageProviderConnection(providerKey);
    const accountId = `storage-${providerKey}`;
    const now = new Date().toISOString();
    const metadata = {
      accountContainer: result.accountContainer || null,
      driveType: result.driveType || null,
      accountType: result.accountType || null,
      bucket: result.bucket || null,
      quotaNote: result.quotaNote || null,
    };

    db.prepare(`
      INSERT INTO storage_provider_accounts (
        id, provider_key, display_name, storage_kind, connection_status,
        is_enabled, quota_bytes, used_bytes, quota_source, usage_source,
        last_checked_at, metadata_json, updated_at
      ) VALUES (?, ?, ?, 'object', 'connected', 1, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(id) DO UPDATE SET
        connection_status = excluded.connection_status,
        is_enabled = 1,
        quota_bytes = excluded.quota_bytes,
        used_bytes = excluded.used_bytes,
        quota_source = excluded.quota_source,
        usage_source = excluded.usage_source,
        last_checked_at = excluded.last_checked_at,
        metadata_json = excluded.metadata_json,
        updated_at = CURRENT_TIMESTAMP
    `).run(
      accountId,
      providerKey,
      DISPLAY_NAMES[providerKey],
      result.quotaBytes,
      result.usedBytes,
      result.quotaBytes === null ? null : result.usageSource,
      result.usageSource,
      now,
      JSON.stringify(metadata),
    );

    db.prepare(`
      INSERT INTO storage_usage_snapshots (
        provider_account_id, quota_bytes, used_bytes, connection_status, source, captured_at
      ) VALUES (?, ?, ?, 'connected', ?, ?)
    `).run(accountId, result.quotaBytes, result.usedBytes, result.usageSource || "provider_connection_check", now);

    recordAuditEvent({
      actorUserId: req.user.id,
      action: "STORAGE_PROVIDER_CONNECTION_TESTED",
      entityType: "STORAGE_PROVIDER",
      entityId: providerKey,
      metadata: {
        connected: true,
        quotaKnown: result.quotaBytes !== null,
        usageKnown: result.usedBytes !== null,
      },
    });

    return res.status(200).json({
      success: true,
      message: `${DISPLAY_NAMES[providerKey]} connection verified. No files or storage containers were created.`,
      data: result,
    });
  } catch (error) {
    const status = [400, 503].includes(error.statusCode) ? error.statusCode : 502;
    recordAuditEvent({
      actorUserId: req.user.id,
      action: "STORAGE_PROVIDER_CONNECTION_TEST_FAILED",
      entityType: "STORAGE_PROVIDER",
      entityId: providerKey,
      metadata: { errorCode: error.code || "STORAGE_CONNECTION_FAILED" },
    });
    return res.status(status).json({
      success: false,
      message: error.statusCode === 503
        ? error.message
        : `${DISPLAY_NAMES[providerKey]} connection could not be verified. Check backend credentials and provider permissions.`,
      data: { providerKey, connected: false, errorCode: error.code || "STORAGE_CONNECTION_FAILED" },
    });
  }
});

export default router;
