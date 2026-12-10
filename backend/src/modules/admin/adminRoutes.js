
import express from "express";
import { Op } from "sequelize";
import authMiddleware from "../../middleware/authMiddleware.js";
import { requirePermission } from "../../middleware/permissionMiddleware.js";
import db from "../../config/database.js";
import { getApplicationModels } from "../../database/models/applicationModels.js";
import {
  getPagination,
  getPaginationMetadata,
} from "../../utils/pagination.js";
import {
  encryptApiKey,
} from "../../utils/aiProviderEncryption.js";
import { testAiProvider } from "../../utils/testAiProvider.js";
import { sendConfiguredProviderMessage } from "../../utils/configuredProviderRequest.js";
import { requireMasterAdmin } from "../../middleware/requireMasterAdmin.js";
import { recordAuditEvent } from "./services/auditLogService.js";
import { createGroundingReportSchedule, deleteReadAdminNotifications, getAdminNotificationDeliveryHealth, getAdminNotificationPreferences, getGroundingReportRun, listAdminNotifications, listGroundingReportSchedules, listGroundingReportRuns, markAdminNotificationRead, markAllAdminNotificationsRead, retryExhaustedAdminNotificationDeliveries, retryFailedAdminNotificationDeliveries, setGroundingReportNotificationPreference, setGroundingReportScheduleEnabled, updateAdminNotificationPreference } from "./services/groundingReportService.js";
import { getApprovalRequests } from "../approvals/services/approvalService.js";
import { approvalListQuerySchema, parseApprovalPayload } from "../approvals/approvalValidators.js";
import { BadRequestError } from "../../core/errors/AppError.js";
import { listAdminSettings, updateAdminSecuritySetting } from "./services/adminSettingsService.js";
import { createDatabaseBackup, getSystemMonitoringSnapshot, getUsageReport, listDatabaseBackups } from "./services/operationsService.js";
import { getAIRequestSummary } from "../ai/services/aiRequestTelemetry.js";
import { getDiagnosticEvents } from "./services/diagnosticService.js";
import { addEvaluationCase, compareEvaluationRuns, createEvaluationDataset, executeEvaluationRun, getEvaluationDataset, getEvaluationRun, listEvaluationDatasets } from "./services/aiEvaluationService.js";
import { archiveKnowledgeDocument, createKnowledgeDocument, getKnowledgeDocument, listKnowledgeDocuments, publishKnowledgeDocument, reviewKnowledgeDocument, searchPublishedKnowledge, submitKnowledgeForReview, updateKnowledgeDraft } from "./services/knowledgeService.js";
import { fetchUrlKnowledgeSource } from "./services/urlKnowledgeImportService.js";
import { createGeminiEmbeddingProvider, indexPublishedKnowledgeDocument, rebuildPublishedKnowledgeEmbeddings } from "../ai/services/knowledgeEmbeddingService.js";
import { evaluateKnowledgeRetrieval } from "../ai/services/knowledgeRetrievalEvaluationService.js";
import { evaluateAnswerGrounding } from "../ai/services/answerGroundingEvaluationService.js";
import { mergeKnowledgeMatches, retrievePublishedKnowledge } from "../ai/services/knowledgeRetrievalService.js";
import { retrieveSemanticPublishedKnowledge } from "../ai/services/knowledgeEmbeddingService.js";
import rateLimit from "express-rate-limit";
import { scanGeminiSetup } from "../ai/provider-setups/google-gemini/scanGeminiSetup.js";
import { scanAllProviderSetups, scanProviderSetupById } from "../ai/provider-setups/providerSetupScannerRegistry.js";
import { getExternalProviderSetupInventory, getExternalProviderSetupById } from "../ai/provider-setups/external/externalProviderSetupService.js";
import { testExternalProviderConnection } from "../ai/provider-setups/external/externalProviderSetupService.js";
import { testProviderSetupConnection, PROVIDER_SETUP_LIVE_TEST_IDS } from "../ai/provider-setups/providerSetupLiveTest.js";
import { getStorageOverview } from "../storage/storageDashboardService.js";
import { getRedisHealthSnapshot } from "../../services/redisHealthService.js";

const router = express.Router();

const knowledgeUrlImportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Too many website import requests. Please try again later." },
});


// All routes require authentication.
router.use(authMiddleware, requireMasterAdmin);

// Infrastructure monitoring. Redis remains optional for the legacy API runtime.
router.get(
  "/infrastructure/redis",
  requirePermission("users.read"),
  async (req, res, next) => {
    try {
      return res.status(200).json({
        success: true,
        message: "Redis infrastructure status retrieved successfully.",
        data: await getRedisHealthSnapshot(),
      });
    } catch (error) {
      return next(error);
    }
  }
);

// The legacy backend retains its existing encrypted chat transport.
// The global transport-encryption policy is exposed separately from its existing chat session flow.
router.get(
  "/infrastructure/security",
  requirePermission("users.read"),
  (req, res) => {
    const enabled = String(process.env.ENCRYPTION_ENABLED || "false").trim().toLowerCase() === "true";
    return res.status(200).json({
      success: true,
      data: {
        transportEncryptionEnabled: enabled,
        keyExchange: "ECDH P-256",
        keyDerivation: "HKDF-SHA-256",
        payloadCipher: "AES-256-GCM",
        sessionTtlSeconds: 300,
        scope: "Legacy encrypted chat endpoint",
      },
    });
  }
);

// Master Admin dashboard
router.get(
  "/dashboard",
  requirePermission("users.read"),
  (req, res) => {
    return res.status(200).json({
      success: true,
      message: "Master Admin dashboard access granted.",
      data: {
        adminId: req.user.id,
        roleId: req.user.roleId,
        isMasterAdmin: req.user.isMasterAdmin,
      },
    });
  }
);

// Admin security settings and active session controls.
router.get(
  "/settings/security",
  requirePermission("users.read"),
  async (req, res, next) => {
    try {
      return res.status(200).json({
        success: true,
        message: "Security settings retrieved successfully.",
        data: await listAdminSettings(),
      });
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  "/settings/security/:settingKey",
  requirePermission("users.manage"),
  async (req, res, next) => {
    try {
      const updated = await updateAdminSecuritySetting(
        req.params.settingKey,
        req.body?.value,
        req.user.id
      );
      const { AuditLog } = getApplicationModels().supabase;
      await AuditLog.create({
        actor_user_id: req.user.id,
        action: "SECURITY_SETTING_UPDATED",
        entity_type: "ADMIN_SETTING",
        entity_id: updated.setting_key,
        outcome: "SUCCESS",
        metadata_json: JSON.stringify({
          settingKey: updated.setting_key,
          value: updated.setting_value,
        }),
        created_at: new Date().toISOString(),
      });
      return res.status(200).json({
        success: true,
        message: "Security setting updated. The new limit applies to subsequent authentication requests.",
        data: updated,
      });
    } catch (error) {
      if ([400, 404].includes(error.statusCode)) {
        return res.status(error.statusCode).json({ success: false, message: error.message });
      }
      next(error);
    }
  }
);

router.get(
  "/sessions",
  requirePermission("users.read"),
  (req, res, next) => {
    try {
      const sessions = db.prepare(`
        SELECT s.id, s.user_id, u.full_name, u.email,
               s.created_at, s.expires_at, s.is_active,
               CASE WHEN s.id = ? THEN 1 ELSE 0 END AS is_current
        FROM auth_sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.is_active = 1 AND s.expires_at > CURRENT_TIMESTAMP
        ORDER BY s.created_at DESC
        LIMIT 100
      `).all(req.user.sessionId,);
      return res.status(200).json({
        success: true,
        message: "Active sessions retrieved successfully.",
        data: sessions,
      });
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  "/sessions/:sessionId/revoke",
  requirePermission("users.manage"),
  (req, res, next) => {
    try {
      const sessionId = typeof req.params.sessionId === "string"
        ? req.params.sessionId.trim()
        : "";
      if (!sessionId || sessionId.length > 64) {
        return res.status(400).json({ success: false, message: "A valid session ID is required." });
      }
      if (sessionId === req.user.sessionId) {
        return res.status(409).json({ success: false, message: "You cannot revoke your current administrator session from this screen." });
      }
      const target = db.prepare(
        "SELECT id, user_id FROM auth_sessions WHERE id = ? AND is_active = 1"
      ).get(sessionId);
      if (!target) {
        return res.status(404).json({ success: false, message: "Active session not found." });
      }
      db.prepare(`
        UPDATE auth_sessions
        SET is_active = 0, revoked_at = CURRENT_TIMESTAMP
        WHERE id = ? AND is_active = 1
      `).run(sessionId);
      recordAuditEvent({
        actorUserId: req.user.id,
        action: "AUTH_SESSION_REVOKED",
        entityType: "AUTH_SESSION",
        entityId: sessionId,
        metadata: { targetUserId: target.user_id },
      });
      return res.status(200).json({
        success: true,
        message: "Session revoked. Its next authenticated request will be rejected.",
      });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  "/sessions/revoke-others",
  requirePermission("users.manage"),
  (req, res, next) => {
    try {
      const result = db.prepare(`
        UPDATE auth_sessions
        SET is_active = 0, revoked_at = CURRENT_TIMESTAMP
        WHERE is_active = 1 AND id != ?
      `).run(req.user.sessionId);
      recordAuditEvent({
        actorUserId: req.user.id,
        action: "OTHER_AUTH_SESSIONS_REVOKED",
        entityType: "AUTH_SESSION",
        metadata: { revokedCount: result.changes },
      });
      return res.status(200).json({
        success: true,
        message: "All other active sessions have been revoked.",
        data: { revokedCount: result.changes },
      });
    } catch (error) {
      next(error);
    }
  }
);

// AI Operations Center: request outcomes, latency and provider/model aggregates.
router.get(
  "/ai-operations",
  requirePermission("ai.providers.manage"),
  (req, res, next) => {
    try {
      const requestedDays = req.query.days === undefined ? 7 : Number(req.query.days);
      if (!Number.isInteger(requestedDays) || requestedDays < 1 || requestedDays > 90) {
        return res.status(400).json({
          success: false,
          message: "days must be an integer between 1 and 90.",
        });
      }
      return res.status(200).json({
        success: true,
        message: "AI operations summary retrieved successfully.",
        data: getAIRequestSummary(db, requestedDays),
      });
    } catch (error) {
      next(error);
    }
  }
);

// Debugging & Diagnostics: server-side failures with correlation IDs and no payloads.
router.get(
  "/diagnostics/events",
  requirePermission("audit_logs.read"),
  (req, res, next) => {
    try {
      const requestedDays = req.query.days === undefined ? 7 : Number(req.query.days);
      if (!Number.isInteger(requestedDays) || requestedDays < 1 || requestedDays > 90) {
        return res.status(400).json({
          success: false,
          message: "days must be an integer between 1 and 90.",
        });
      }
      return res.status(200).json({
        success: true,
        message: "System diagnostic events retrieved successfully.",
        data: getDiagnosticEvents(db, requestedDays),
      });
    } catch (error) {
      next(error);
    }
  }
);


// Read-only storage inventory and provider quota overview.
router.get(
  "/storage/overview",
  requirePermission("users.read"),
  (req, res, next) => {
    try {
      return res.status(200).json({
        success: true,
        message: "Storage overview retrieved successfully.",
        data: getStorageOverview(db),
      });
    } catch (error) {
      next(error);
    }
  }
);

// System monitoring, usage reports and safe SQLite backups.
router.get(
  "/system/monitoring",
  requirePermission("users.read"),
  (req, res, next) => {
    try {
      return res.status(200).json({
        success: true,
        message: "System monitoring snapshot retrieved successfully.",
        data: getSystemMonitoringSnapshot(),
      });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  "/reports/usage",
  requirePermission("users.read"),
  (req, res, next) => {
    try {
      const requestedDays = req.query.days === undefined ? 7 : Number(req.query.days);
      if (!Number.isInteger(requestedDays) || requestedDays < 1 || requestedDays > 90) {
        return res.status(400).json({
          success: false,
          message: "days must be an integer between 1 and 90.",
        });
      }
      return res.status(200).json({
        success: true,
        message: "Usage report generated successfully.",
        data: getUsageReport(requestedDays),
      });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  "/backups",
  requirePermission("users.read"),
  async (req, res, next) => {
    try {
      return res.status(200).json({
        success: true,
        message: "Backup inventory retrieved successfully.",
        data: await listDatabaseBackups(),
      });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  "/backups",
  requirePermission("users.manage"),
  async (req, res, next) => {
    try {
      const backup = await createDatabaseBackup();
      recordAuditEvent({
        actorUserId: req.user.id,
        action: "DATABASE_BACKUP_CREATED",
        entityType: "DATABASE_BACKUP",
        entityId: backup.filename,
        metadata: { sizeBytes: backup.sizeBytes, status: backup.status },
      });
      return res.status(201).json({
        success: true,
        message: "Database backup created successfully.",
        data: backup,
      });
    } catch (error) {
      next(error);
    }
  }
);

// User management permission check

router.get(
  "/users",
  requirePermission("users.read"),
  async (req, res, next) => {
    try {
      const { page, limit } = getPagination(req.query);
      const search = typeof req.query.search === "string"
        ? req.query.search.trim().slice(0, 100)
        : "";
      const role = ["admin", "user"].includes(req.query.role) ? req.query.role : "all";
      const status = ["active", "inactive"].includes(req.query.status) ? req.query.status : "all";

      const { User } = getApplicationModels().neon;
      const where = {};

      if (search) {
        where[Op.or] = [
          { full_name: { [Op.iLike]: `%${search}%` } },
          { email: { [Op.iLike]: `%${search}%` } },
        ];
      }
      if (role === "admin") {
        where[Op.and] = [...(where[Op.and] || []), {
          [Op.or]: [{ is_master_admin: 1 }, { role_id: 1 }],
        }];
      } else if (role === "user") {
        where[Op.and] = [...(where[Op.and] || []), {
          is_master_admin: 0,
          role_id: { [Op.ne]: 1 },
        }];
      }
      if (status === "active") where.is_active = 1;
      else if (status === "inactive") where.is_active = 0;

      const totalRecords = await User.count({ where });
      const totalPages = Math.ceil(totalRecords / limit);
      const currentPage = totalPages === 0 ? 1 : Math.min(page, totalPages);
      const users = await User.findAll({
        where,
        attributes: ["id", "full_name", "email", "role_id", "is_master_admin", "is_active", "created_at"],
        order: [["id", "DESC"]],
        limit,
        offset: (currentPage - 1) * limit,
      });
      const data = users.map((row) => row.get({ plain: true }));

      return res.status(200).json({
        success: true,
        message: "Users retrieved successfully.",
        data,
        pagination: getPaginationMetadata(currentPage, limit, totalRecords),
      });
    } catch (error) {
      next(error);
    }
  }
);


// Workspace management permission check
// Workspace management API

router.get(
  "/workspaces",
  requirePermission("workspaces.manage"),
  async (req, res, next) => {
    try {
      const { page, limit } = getPagination(req.query);
      const search = typeof req.query.search === "string"
        ? req.query.search.trim().slice(0, 100)
        : "";
      const { Workspace, User, WorkspaceMember } = getApplicationModels().neon;
      const where = {};
      if (search) {
        where[Op.or] = [
          { name: { [Op.iLike]: `%${search}%` } },
          { slug: { [Op.iLike]: `%${search}%` } },
          { "$owner.full_name$": { [Op.iLike]: `%${search}%` } },
          { "$owner.email$": { [Op.iLike]: `%${search}%` } },
        ];
      }

      const totalRecords = await Workspace.count({
        where,
        include: [{ model: User, as: "owner", attributes: [], required: false }],
        distinct: true,
      });
      const totalPages = Math.ceil(totalRecords / limit);
      const currentPage = totalPages === 0 ? 1 : Math.min(page, totalPages);
      const workspaces = await Workspace.findAll({
        where,
        attributes: ["id", "name", "slug", "owner_user_id", "created_at", "updated_at"],
        include: [
          {
            model: User,
            as: "owner",
            attributes: ["full_name", "email"],
            required: false,
          },
        ],
        order: [["id", "DESC"]],
        limit,
        offset: (currentPage - 1) * limit,
      });

      const data = await Promise.all(workspaces.map(async (row) => {
        const workspace = row.get({ plain: true });
        const memberCount = await WorkspaceMember.count({
          where: { workspace_id: workspace.id },
        });
        return {
          id: workspace.id,
          name: workspace.name,
          slug: workspace.slug,
          owner_user_id: workspace.owner_user_id,
          owner_name: workspace.owner?.full_name ?? null,
          owner_email: workspace.owner?.email ?? null,
          member_count: memberCount,
          created_at: workspace.created_at,
          updated_at: workspace.updated_at,
        };
      }));

      return res.status(200).json({
        success: true,
        message: "Workspaces retrieved successfully.",
        data,
        pagination: getPaginationMetadata(currentPage, limit, totalRecords),
      });
    } catch (error) {
      next(error);
    }
  }
);


/* Create workspace */
router.post(
  "/workspaces",
  requirePermission("workspaces.manage"),
  (req, res, next) => {
    try {
      const name =
        typeof req.body?.name === "string"
          ? req.body.name.trim()
          : "";

      if (!name) {
        return res.status(400).json({
          success: false,
          message: "Workspace name is required.",
        });
      }

      if (name.length < 3 || name.length > 100) {
        return res.status(400).json({
          success: false,
          message: "Workspace name must be between 3 and 100 characters.",
        });
      }

      const slugBase = name
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

      if (!slugBase) {
        return res.status(400).json({
          success: false,
          message: "Workspace name must contain letters or numbers.",
        });
      }

      const createWorkspace = db.transaction(() => {
        let slug = slugBase;
        let suffix = 1;

        while (
          db.prepare("SELECT id FROM workspaces WHERE slug = ?").get(slug)
        ) {
          slug = `${slugBase}-${suffix++}`;
        }

        const result = db.prepare(`
          INSERT INTO workspaces (
            name,
            slug,
            owner_user_id
          )
          VALUES (?, ?, ?)
        `).run(name, slug, req.user.id);

        const workspaceId = Number(result.lastInsertRowid);

        db.prepare(`
          INSERT INTO workspace_members (
            workspace_id,
            user_id,
            membership_role
          )
          VALUES (?, ?, 'OWNER')
        `).run(workspaceId, req.user.id);

        return db.prepare(`
          SELECT
            w.id,
            w.name,
            w.slug,
            w.owner_user_id,
            u.full_name AS owner_name,
            u.email AS owner_email,
            (
              SELECT COUNT(*)
              FROM workspace_members wm
              WHERE wm.workspace_id = w.id
            ) AS member_count,
            w.created_at,
            w.updated_at
          FROM workspaces w
          LEFT JOIN users u ON u.id = w.owner_user_id
          WHERE w.id = ?
        `).get(workspaceId);
      });

      const workspace = createWorkspace();

      return res.status(201).json({
        success: true,
        message: "Workspace created successfully.",
        data: workspace,
      });
    } catch (error) {
      if (
        error.code === "SQLITE_CONSTRAINT_UNIQUE" ||
        error.code === "SQLITE_CONSTRAINT_PRIMARYKEY"
      ) {
        return res.status(409).json({
          success: false,
          message: "A workspace with conflicting data already exists.",
        });
      }

      next(error);
    }
  }
);

// Aggregate provider setup diagnostics: read-only scans only, no live provider calls.
router.post(
  "/provider-setups/scan-all",
  requirePermission("ai.providers.manage"),
  async (req, res, next) => {
    try {
      const report = await scanAllProviderSetups();
      recordAuditEvent({
        actorUserId: req.user.id,
        action: "AI_PROVIDER_SETUP_INVENTORY_SCANNED",
        entityType: "AI_PROVIDER_SETUP",
        entityId: "all-active-free-setups",
        metadata: {
          total: report.summary.total,
          scanned: report.summary.scanned,
          failed: report.summary.failed,
          codeDetected: report.summary.codeDetected,
          configured: report.summary.configured,
          scanMode: report.scanMode,
        },
      });
      return res.status(200).json({
        success: true,
        message: "Read-only scan completed for all active provider setups. No live provider API calls were made.",
        data: report,
      });
    } catch (error) {
      return next(error);
    }
  }
);

// Dedicated external-provider inventory. Reuses existing scanners; never performs live network tests.
router.post(
  "/provider-setups/external/scan-all",
  requirePermission("ai.providers.manage"),
  async (req, res, next) => {
    try {
      const report = await getExternalProviderSetupInventory();
      recordAuditEvent({
        actorUserId: req.user.id,
        action: "EXTERNAL_AI_PROVIDER_SETUP_SCANNED",
        entityType: "EXTERNAL_AI_PROVIDER_SETUP",
        entityId: "all",
        metadata: {
          total: report.summary.total,
          scanned: report.summary.scanned,
          failed: report.summary.failed,
          codeDetected: report.summary.codeDetected,
          configured: report.summary.configured,
          connectionTested: report.summary.connectionTested,
          scanMode: report.scanMode,
        },
      });
      return res.status(200).json({
        success: true,
        message: "Read-only external provider scan completed. No provider network requests were made.",
        data: report,
      });
    } catch (error) {
      return next(error);
    }
  }
);

router.post(
  "/provider-setups/external/:providerId/scan",
  requirePermission("ai.providers.manage"),
  async (req, res, next) => {
    try {
      const providerId = String(req.params.providerId || "").trim().toLowerCase();
      const report = await getExternalProviderSetupById(providerId);
      recordAuditEvent({
        actorUserId: req.user.id,
        action: "EXTERNAL_AI_PROVIDER_SETUP_SCANNED",
        entityType: "EXTERNAL_AI_PROVIDER_SETUP",
        entityId: providerId,
        metadata: {
          codeDetected: report.status.codeDetected,
          configured: report.status.configured,
          connectionTested: report.status.connectionTested,
          scanStatus: report.scanStatus,
        },
      });
      return res.status(200).json({
        success: true,
        message: "Read-only external provider scan completed. No provider network request was made.",
        data: report,
      });
    } catch (error) {
      if (/not found/i.test(error?.message || "")) {
        return res.status(404).json({ success: false, message: "External provider scanner was not found." });
      }
      return next(error);
    }
  }
);

// Explicit external-provider connectivity test. Unlike scans, this action makes a live provider request.
router.post(
  "/provider-setups/external/:providerId/connection-test",
  requirePermission("ai.providers.manage"),
  async (req, res, next) => {
    try {
      const providerId = String(req.params.providerId || "").trim().toLowerCase();
      const result = await testExternalProviderConnection({
        providerId,
        apiKey: req.body?.apiKey,
        model: req.body?.model,
      });
      recordAuditEvent({
        actorUserId: req.user.id,
        action: result.success
          ? "EXTERNAL_AI_PROVIDER_CONNECTION_TESTED"
          : "EXTERNAL_AI_PROVIDER_CONNECTION_TEST_FAILED",
        entityType: "EXTERNAL_AI_PROVIDER_SETUP",
        entityId: providerId,
        metadata: {
          runningStatus: result.data?.runningStatus || "NOT_REACHABLE",
          model: result.data?.model || null,
          keySource: result.data?.keySource ||
            (typeof req.body?.apiKey === "string" && req.body.apiKey.trim()
              ? "temporary_request"
              : "backend_environment"),
        },
      });
      return res.status(result.status || 200).json({
        success: result.success,
        message: result.message,
        data: result.data || null,
      });
    } catch (error) {
      return next(error);
    }
  }
);

// Provider setup diagnostics: read-only local scan. No network calls and no secret values returned.
router.post(
  "/provider-setups/google-gemini/scan",
  requirePermission("ai.providers.manage"),
  async (req, res, next) => {
    try {
      const report = await scanGeminiSetup();
      recordAuditEvent({
        actorUserId: req.user.id,
        action: "AI_PROVIDER_SETUP_SCANNED",
        entityType: "AI_PROVIDER_SETUP",
        entityId: "google-gemini",
        metadata: {
          codeDetected: report.status.codeDetected,
          configured: report.status.configured,
          connectionTested: report.status.connectionTested,
          scanMode: report.scanMode,
        },
      });
      return res.status(200).json({
        success: true,
        message: "Read-only Gemini setup scan completed. No live API request was made.",
        data: report,
      });
    } catch (error) {
      return next(error);
    }
  }
);

// Explicit Master Admin action: verify Gemini API reachability and fetch model metadata.
router.post(
  "/provider-setups/google-gemini/connection-test",
  requirePermission("ai.providers.manage"),
  async (req, res, next) => {
    try {
      const suppliedApiKey = typeof req.body?.apiKey === "string" ? req.body.apiKey.trim() : "";
      const apiKey = suppliedApiKey || process.env.GEMINI_API_KEY?.trim();
      const suppliedModel = typeof req.body?.model === "string" ? req.body.model.trim() : "";
      const model = suppliedModel || process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
      if (suppliedApiKey.length > 4096 || suppliedModel.length > 200) {
        return res.status(400).json({ success: false, message: "API key or model value exceeds the allowed length." });
      }
      if (!apiKey) {
        return res.status(409).json({
          success: false,
          message: "Gemini API key is not configured. Enter a key or configure it in the backend environment.",
          data: { runningStatus: "NOT_CONFIGURED", providerVersion: null, model },
        });
      }

      const { GoogleGenAI } = await import("@google/genai");
      const client = new GoogleGenAI({ apiKey });
      const modelInfo = await Promise.race([
        client.models.get({ model }),
        new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error("Gemini connection test timed out."), { code: "ETIMEDOUT" })), 15000)),
      ]);

      const result = {
        runningStatus: "RUNNING",
        providerVersion: modelInfo?.version || null,
        model: modelInfo?.name || model,
        displayName: modelInfo?.displayName || null,
        supportedGenerationMethods: Array.isArray(modelInfo?.supportedActions)
          ? modelInfo.supportedActions
          : Array.isArray(modelInfo?.supportedGenerationMethods)
            ? modelInfo.supportedGenerationMethods
            : [],
        testedAt: new Date().toISOString(),
      };
      recordAuditEvent({
        actorUserId: req.user.id,
        action: "AI_PROVIDER_CONNECTION_TESTED",
        entityType: "AI_PROVIDER_SETUP",
        entityId: "google-gemini",
        metadata: { runningStatus: result.runningStatus, model: result.model, providerVersion: result.providerVersion, keySource: suppliedApiKey ? "temporary_request" : "environment" },
      });
      return res.status(200).json({
        success: true,
        message: "Gemini API is reachable and the configured model metadata was retrieved.",
        data: result,
      });
    } catch (error) {
      const statusCode = error.code === "ETIMEDOUT" ? 504 : 502;
      recordAuditEvent({
        actorUserId: req.user.id,
        action: "AI_PROVIDER_CONNECTION_TEST_FAILED",
        entityType: "AI_PROVIDER_SETUP",
        entityId: "google-gemini",
        metadata: { errorName: error.name || "Error", statusCode },
      });
      return res.status(statusCode).json({
        success: false,
        message: error.code === "ETIMEDOUT"
          ? "Gemini API connection test timed out."
          : "Gemini API is not reachable with the current configuration. Check key, model, quota and network.",
        data: { runningStatus: "NOT_REACHABLE", providerVersion: null },
      });
    }
  }
);

// Independent live test for the Gemini Knowledge Embeddings setup.
router.post(
  "/provider-setups/google-gemini/embedding-test",
  requirePermission("ai.providers.manage"),
  async (req, res) => {
    const suppliedApiKey = typeof req.body?.apiKey === "string" ? req.body.apiKey.trim() : "";
    const apiKey = suppliedApiKey || process.env.GEMINI_API_KEY?.trim();
    const model = typeof req.body?.model === "string" && req.body.model.trim()
      ? req.body.model.trim()
      : process.env.GEMINI_EMBEDDING_MODEL?.trim() || "gemini-embedding-001";
    const dimensions = Number(req.body?.dimensions ?? process.env.GEMINI_EMBEDDING_DIMENSIONS ?? 768);
    if (suppliedApiKey.length > 4096 || model.length > 200 || !Number.isSafeInteger(dimensions) || dimensions < 128 || dimensions > 3072) {
      return res.status(400).json({ success: false, message: "Invalid API key, embedding model, or dimensions." });
    }
    if (!apiKey) return res.status(409).json({ success: false, message: "Gemini API key is not configured.", data: { runningStatus: "NOT_CONFIGURED" } });
    try {
      const provider = createGeminiEmbeddingProvider({ enabled: true, apiKey, model, dimensions });
      const vector = await Promise.race([
        provider.embed("Provider setup test: generate a short sample embedding.", "RETRIEVAL_QUERY"),
        new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error("Embedding test timed out."), { code: "ETIMEDOUT" })), 20000)),
      ]);
      const data = { runningStatus: "RUNNING", model, dimensions: vector.length, vectorValid: vector.length === dimensions && vector.every(Number.isFinite), testedAt: new Date().toISOString() };
      recordAuditEvent({ actorUserId: req.user.id, action: "AI_PROVIDER_EMBEDDING_TESTED", entityType: "AI_PROVIDER_SETUP", entityId: "google-gemini-embeddings", metadata: { runningStatus: data.runningStatus, model, dimensions, keySource: suppliedApiKey ? "temporary_request" : "environment" } });
      return res.status(200).json({ success: true, message: "Gemini embedding generation succeeded.", data });
    } catch (error) {
      const statusCode = error.code === "ETIMEDOUT" ? 504 : 502;
      recordAuditEvent({ actorUserId: req.user.id, action: "AI_PROVIDER_EMBEDDING_TEST_FAILED", entityType: "AI_PROVIDER_SETUP", entityId: "google-gemini-embeddings", metadata: { errorName: error.name || "Error", statusCode } });
      return res.status(statusCode).json({ success: false, message: error.code === "ETIMEDOUT" ? "Gemini embedding test timed out." : "Gemini embedding generation failed. Check key, model, dimensions, quota and network.", data: { runningStatus: "NOT_REACHABLE" } });
    }
  }
);

// AI provider management permission check
router.get(
  "/ai-providers",
  requirePermission("ai.providers.manage"),
  (req, res, next) => {
    try {
      const { page, limit } = getPagination(req.query);

      const countResult = db.prepare(`
        SELECT COUNT(*) AS total
        FROM ai_providers
      `).get();

      const totalRecords = countResult.total;
      const totalPages = Math.ceil(totalRecords / limit);
      const currentPage =
        totalPages === 0 ? 1 : Math.min(page, totalPages);
      const offset = (currentPage - 1) * limit;

      const providers = db.prepare(`
        SELECT
          id,
          name,
          slug,
          provider_type,
          base_url,
          default_model,
          is_enabled,
          created_at,
          updated_at
        FROM ai_providers
        ORDER BY id DESC
        LIMIT ? OFFSET ?
      `).all(limit, offset);

      return res.status(200).json({
        success: true,
        message: "AI providers retrieved successfully.",
        data: providers,
        pagination: getPaginationMetadata(
          currentPage,
          limit,
          totalRecords
        ),
      });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  "/ai-providers",
  requirePermission("ai.providers.manage"),
  (req, res, next) => {
    try {
      const name =
        typeof req.body?.name === "string"
          ? req.body.name.trim()
          : "";

      const baseUrl =
        typeof req.body?.baseUrl === "string"
          ? req.body.baseUrl.trim()
          : "";

      const defaultModel =
        typeof req.body?.defaultModel === "string"
          ? req.body.defaultModel.trim()
          : "";

      const apiKey =
        typeof req.body?.apiKey === "string"
          ? req.body.apiKey.trim()
          : "";

      const providerType =
        typeof req.body?.providerType === "string"
          ? req.body.providerType.trim().toLowerCase()
          : "external";

      if (!name || name.length < 2 || name.length > 100) {
        return res.status(400).json({
          success: false,
          message: "Provider name must be between 2 and 100 characters.",
        });
      }

      if (!["external", "local"].includes(providerType)) {
        return res.status(400).json({
          success: false,
          message: "Provider type must be external or local.",
        });
      }

      if (!baseUrl || !defaultModel) {
        return res.status(400).json({
          success: false,
          message: "Base URL and default model are required.",
        });
      }

      if (apiKey.length > 4096) {
        return res.status(400).json({
          success: false,
          message: "API key is too long.",
        });
      }

      let parsedUrl;

      try {
        parsedUrl = new URL(baseUrl);
      } catch {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid base URL.",
        });
      }

      if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        return res.status(400).json({
          success: false,
          message: "Base URL must use HTTP or HTTPS.",
        });
      }

      if (
        providerType === "external" &&
        parsedUrl.protocol !== "https:"
      ) {
        return res.status(400).json({
          success: false,
          message: "External providers must use HTTPS.",
        });
      }

      if (
        providerType === "local" &&
        parsedUrl.protocol === "http:" &&
        !["localhost", "127.0.0.1", "::1"].includes(parsedUrl.hostname)
      ) {
        return res.status(400).json({
          success: false,
          message: "Local HTTP providers must use localhost.",
        });
      }

      if (parsedUrl.username || parsedUrl.password) {
        return res.status(400).json({
          success: false,
          message: "Credentials must not be included in the base URL.",
        });
      }

      if (providerType === "external" && !apiKey) {
        return res.status(400).json({
          success: false,
          message: "API key is required for external providers.",
        });
      }

      if (defaultModel.length > 200) {
        return res.status(400).json({
          success: false,
          message: "Default model must not exceed 200 characters.",
        });
      }

      const slug = name
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

      if (!slug) {
        return res.status(400).json({
          success: false,
          message: "Provider name must contain letters or numbers.",
        });
      }

      const existing = db.prepare(
        "SELECT id FROM ai_providers WHERE slug = ?"
      ).get(slug);

      if (existing) {
        return res.status(409).json({
          success: false,
          message: "A provider with this name already exists.",
        });
      }

      const encrypted = apiKey
        ? encryptApiKey(apiKey)
        : null;

      const result = db.prepare(`
        INSERT INTO ai_providers (
          name,
          slug,
          provider_type,
          base_url,
          encrypted_api_key,
          encryption_iv,
          encryption_auth_tag,
          default_model,
          is_enabled,
          created_by
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
      `).run(
        name,
        slug,
        providerType,
        parsedUrl.toString().replace(/\/$/, ""),
        encrypted?.encryptedApiKey ?? null,
        encrypted?.iv ?? null,
        encrypted?.authTag ?? null,
        defaultModel,
        req.user.id
      );

      const provider = db.prepare(`
        SELECT
          id,
          name,
          slug,
          provider_type,
          base_url,
          default_model,
          is_enabled,
          created_at,
          updated_at
        FROM ai_providers
        WHERE id = ?
      `).get(Number(result.lastInsertRowid));

      return res.status(201).json({
        success: true,
        message: "AI provider created successfully. It is disabled by default.",
        data: provider,
      });
    } catch (error) {
      if (
        error.code === "SQLITE_CONSTRAINT_UNIQUE" ||
        error.code === "SQLITE_CONSTRAINT_PRIMARYKEY"
      ) {
        return res.status(409).json({
          success: false,
          message: "A provider with conflicting data already exists.",
        });
      }

      next(error);
    }
  }
);


router.patch(
  "/ai-providers/:id/status",
  requirePermission("ai.providers.manage"),
  (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const isEnabled = req.body?.isEnabled;

      if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
          success: false,
          message: "A valid provider ID is required.",
        });
      }

      if (typeof isEnabled !== "boolean") {
        return res.status(400).json({
          success: false,
          message: "isEnabled must be a boolean value.",
        });
      }

      const provider = db.prepare(`
        SELECT id, name, is_enabled
        FROM ai_providers
        WHERE id = ?
      `).get(id);

      if (!provider) {
        return res.status(404).json({
          success: false,
          message: "AI provider not found.",
        });
      }

      db.prepare(`
        UPDATE ai_providers
        SET
          is_enabled = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(isEnabled ? 1 : 0, id);

      const updatedProvider = db.prepare(`
        SELECT
          id,
          name,
          slug,
          provider_type,
          base_url,
          default_model,
          is_enabled,
          created_at,
          updated_at
        FROM ai_providers
        WHERE id = ?
      `).get(id);

      return res.status(200).json({
        success: true,
        message: isEnabled
          ? "AI provider enabled successfully."
          : "AI provider disabled successfully.",
        data: updatedProvider,
      });
    } catch (error) {
      next(error);
    }
  }
);


router.put(
  "/ai-providers/:id",
  requirePermission("ai.providers.manage"),
  (req, res, next) => {
    try {
      const id = Number(req.params.id);

      if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
          success: false,
          message: "A valid provider ID is required.",
        });
      }

      const existing = db.prepare(`
        SELECT *
        FROM ai_providers
        WHERE id = ?
      `).get(id);

      if (!existing) {
        return res.status(404).json({
          success: false,
          message: "AI provider not found.",
        });
      }

      const name =
        typeof req.body?.name === "string"
          ? req.body.name.trim()
          : "";

      const baseUrl =
        typeof req.body?.baseUrl === "string"
          ? req.body.baseUrl.trim()
          : "";

      const defaultModel =
        typeof req.body?.defaultModel === "string"
          ? req.body.defaultModel.trim()
          : "";

      const apiKey =
        typeof req.body?.apiKey === "string"
          ? req.body.apiKey.trim()
          : "";

      if (name.length < 2 || name.length > 100) {
        return res.status(400).json({
          success: false,
          message: "Provider name must be between 2 and 100 characters.",
        });
      }

      if (!baseUrl || !defaultModel || defaultModel.length > 200) {
        return res.status(400).json({
          success: false,
          message: "A valid base URL and default model are required.",
        });
      }

      if (apiKey.length > 4096) {
        return res.status(400).json({
          success: false,
          message: "API key is too long.",
        });
      }

      let parsedUrl;

      try {
        parsedUrl = new URL(baseUrl);
      } catch {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid base URL.",
        });
      }

      if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        return res.status(400).json({
          success: false,
          message: "Base URL must use HTTP or HTTPS.",
        });
      }

      if (
        existing.provider_type === "external" &&
        parsedUrl.protocol !== "https:"
      ) {
        return res.status(400).json({
          success: false,
          message: "External providers must use HTTPS.",
        });
      }

      if (
        existing.provider_type === "local" &&
        parsedUrl.protocol === "http:" &&
        !["localhost", "127.0.0.1", "::1"].includes(parsedUrl.hostname)
      ) {
        return res.status(400).json({
          success: false,
          message: "Local HTTP providers must use localhost.",
        });
      }

      if (parsedUrl.username || parsedUrl.password) {
        return res.status(400).json({
          success: false,
          message: "Credentials must not be included in the base URL.",
        });
      }

      const slug = name
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

      if (!slug) {
        return res.status(400).json({
          success: false,
          message: "Provider name must contain letters or numbers.",
        });
      }

      const duplicate = db.prepare(`
        SELECT id
        FROM ai_providers
        WHERE slug = ? AND id != ?
      `).get(slug, id);

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: "Another provider already uses this name.",
        });
      }

      let encrypted = null;

      if (apiKey) {
        encrypted = encryptApiKey(apiKey);
      }

      db.prepare(`
        UPDATE ai_providers
        SET
          name = ?,
          slug = ?,
          base_url = ?,
          default_model = ?,
          encrypted_api_key = ?,
          encryption_iv = ?,
          encryption_auth_tag = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        name,
        slug,
        parsedUrl.toString().replace(/\/$/, ""),
        defaultModel,
        encrypted?.encryptedApiKey ?? existing.encrypted_api_key,
        encrypted?.iv ?? existing.encryption_iv,
        encrypted?.authTag ?? existing.encryption_auth_tag,
        id
      );

      const updated = db.prepare(`
        SELECT
          id,
          name,
          slug,
          provider_type,
          base_url,
          default_model,
          is_enabled,
          created_at,
          updated_at
        FROM ai_providers
        WHERE id = ?
      `).get(id);

      return res.status(200).json({
        success: true,
        message: "AI provider updated successfully.",
        data: updated,
      });
    } catch (error) {
      if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
        return res.status(409).json({
          success: false,
          message: "A provider with conflicting data already exists.",
        });
      }

      next(error);
    }
  }
);


router.post(
  "/ai-providers/:id/test",
  requirePermission("ai.providers.manage"),
  async (req, res, next) => {
    try {
      const id = Number(req.params.id);

      if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
          success: false,
          message: "A valid provider ID is required.",
        });
      }

      const provider = db.prepare(`
        SELECT
          id,
          provider_type,
          base_url,
          encrypted_api_key,
          encryption_iv,
          encryption_auth_tag
        FROM ai_providers
        WHERE id = ?
      `).get(id);

      if (!provider) {
        return res.status(404).json({
          success: false,
          message: "AI provider not found.",
        });
      }

      if (!provider.base_url) {
        return res.status(400).json({
          success: false,
          message: "Provider base URL is missing.",
        });
      }

      const result = await testAiProvider(provider);

      return res.status(result.success ? 200 : 502).json(result);
    } catch (error) {
      next(error);
    }
  }
);




// Role and permission administration. The protected MASTER_ADMIN role is immutable.
router.get(
  "/roles",
  requirePermission("users.read"),
  (req, res, next) => {
    try {
      const roles = db.prepare(`
        SELECT r.id, r.name, r.description,
          CASE WHEN r.name = 'MASTER_ADMIN' THEN 1 ELSE 0 END AS is_protected
        FROM roles r
        ORDER BY r.id
      `).all().map((role) => ({
        ...role,
        permissions: db.prepare(`
          SELECT p.id, p.name, p.description
          FROM role_permissions rp
          JOIN permissions p ON p.id = rp.permission_id
          WHERE rp.role_id = ?
          ORDER BY p.name
        `).all(role.id),
      }));
      const permissions = db.prepare(
        "SELECT id, name, description FROM permissions ORDER BY name"
      ).all();
      return res.status(200).json({
        success: true,
        message: "Roles and permissions retrieved successfully.",
        data: { roles, permissions },
      });
    } catch (error) {
      next(error);
    }
  }
);

router.put(
  "/roles/:id/permissions",
  requirePermission("users.manage"),
  (req, res, next) => {
    try {
      const roleId = Number(req.params.id);
      const permissionIds = req.body?.permissionIds;
      if (!Number.isSafeInteger(roleId) || roleId <= 0) {
        return res.status(400).json({ success: false, message: "A valid role ID is required." });
      }
      if (!Array.isArray(permissionIds) || permissionIds.length > 100 ||
          permissionIds.some((id) => !Number.isSafeInteger(id) || id <= 0) ||
          new Set(permissionIds).size !== permissionIds.length) {
        return res.status(400).json({ success: false, message: "permissionIds must be a unique array of valid permission IDs." });
      }
      const role = db.prepare("SELECT id, name FROM roles WHERE id = ?").get(roleId);
      if (!role) return res.status(404).json({ success: false, message: "Role not found." });
      if (role.name === "MASTER_ADMIN") {
        return res.status(403).json({ success: false, message: "The protected MASTER_ADMIN role cannot be modified." });
      }
      const available = db.prepare(
        `SELECT id FROM permissions WHERE id IN (${permissionIds.map(() => "?").join(",") || "NULL"})`
      ).all(...permissionIds);
      if (available.length !== permissionIds.length) {
        return res.status(400).json({ success: false, message: "One or more permission IDs do not exist." });
      }
      const updatePermissions = db.transaction(() => {
        db.prepare("DELETE FROM role_permissions WHERE role_id = ?").run(roleId);
        const insert = db.prepare("INSERT INTO role_permissions (role_id, permission_id) VALUES (?, ?)");
        for (const permissionId of permissionIds) insert.run(roleId, permissionId);
      });
      updatePermissions();
      recordAuditEvent({
        actorUserId: req.user.id,
        action: "ROLE_PERMISSIONS_UPDATED",
        entityType: "ROLE",
        entityId: roleId,
        metadata: { roleName: role.name, permissionCount: permissionIds.length },
      });
      const assigned = db.prepare(`
        SELECT p.id, p.name, p.description
        FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id
        WHERE rp.role_id = ? ORDER BY p.name
      `).all(roleId);
      return res.status(200).json({
        success: true,
        message: "Role permissions updated. MASTER_ADMIN remains protected.",
        data: { roleId, roleName: role.name, permissions: assigned },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Feature registry management. Registry status is metadata only; it does not
// activate runtime capabilities or deploy generated resources.
router.get(
  "/features",
  requirePermission("features.manage"),
  (req, res, next) => {
    try {
      const { page, limit } = getPagination(req.query);
      const search = typeof req.query.search === "string"
        ? req.query.search.trim().slice(0, 100)
        : "";
      const status = ["PLANNED", "AVAILABLE", "DEPRECATED"].includes(req.query.status)
        ? req.query.status
        : "";
      const conditions = [];
      const params = [];
      if (search) {
        conditions.push("(feature_key LIKE ? OR name LIKE ? OR category LIKE ?)");
        const value = `%${search}%`;
        params.push(value, value, value);
      }
      if (status) {
        conditions.push("lifecycle_status = ?");
        params.push(status);
      }
      const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
      const total = db.prepare(
        `SELECT COUNT(*) AS total FROM feature_registry ${where}`
      ).get(...params).total;
      const pages = Math.ceil(total / limit);
      const currentPage = pages === 0 ? 1 : Math.min(page, pages);
      const offset = (currentPage - 1) * limit;
      const features = db.prepare(`
        SELECT id, feature_key, name, description, category,
               lifecycle_status, created_by, created_at, updated_at
        FROM feature_registry
        ${where}
        ORDER BY name COLLATE NOCASE ASC
        LIMIT ? OFFSET ?
      `).all(...params, limit, offset);
      return res.status(200).json({
        success: true,
        message: "Feature registry retrieved successfully.",
        data: features,
        pagination: getPaginationMetadata(currentPage, limit, total),
      });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  "/features",
  requirePermission("features.manage"),
  (req, res, next) => {
    try {
      const featureKey = typeof req.body?.featureKey === "string"
        ? req.body.featureKey.trim().toLowerCase()
        : "";
      const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
      const description = typeof req.body?.description === "string" ? req.body.description.trim() : "";
      const category = typeof req.body?.category === "string" ? req.body.category.trim() : "General";
      if (!/^[a-z0-9]+(?:[._-][a-z0-9]+)*$/.test(featureKey) || featureKey.length > 100) {
        return res.status(400).json({ success: false, message: "Feature key must use lowercase letters, numbers, dots, underscores or hyphens (max 100 characters)." });
      }
      if (name.length < 2 || name.length > 100) {
        return res.status(400).json({ success: false, message: "Feature name must be between 2 and 100 characters." });
      }
      if (description.length > 1000 || category.length < 2 || category.length > 60) {
        return res.status(400).json({ success: false, message: "Description must be at most 1000 characters and category between 2 and 60 characters." });
      }
      const result = db.prepare(`
        INSERT INTO feature_registry (feature_key, name, description, category, created_by)
        VALUES (?, ?, ?, ?, ?)
      `).run(featureKey, name, description, category, req.user.id);
      const feature = db.prepare(`
        SELECT id, feature_key, name, description, category, lifecycle_status, created_by, created_at, updated_at
        FROM feature_registry WHERE id = ?
      `).get(Number(result.lastInsertRowid));
      recordAuditEvent({
        actorUserId: req.user.id,
        action: "FEATURE_REGISTERED",
        entityType: "FEATURE",
        entityId: feature.id,
        metadata: { featureKey: feature.feature_key, lifecycleStatus: feature.lifecycle_status },
      });
      return res.status(201).json({ success: true, message: "Feature registered as PLANNED. Runtime activation is not performed.", data: feature });
    } catch (error) {
      if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
        return res.status(409).json({ success: false, message: "This feature key is already registered." });
      }
      next(error);
    }
  }
);

router.patch(
  "/features/:id/lifecycle",
  requirePermission("features.manage"),
  (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const lifecycleStatus = req.body?.lifecycleStatus;
      if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ success: false, message: "A valid feature ID is required." });
      }
      if (!["PLANNED", "AVAILABLE", "DEPRECATED"].includes(lifecycleStatus)) {
        return res.status(400).json({ success: false, message: "Lifecycle status must be PLANNED, AVAILABLE or DEPRECATED." });
      }
      const result = db.prepare(`
        UPDATE feature_registry
        SET lifecycle_status = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(lifecycleStatus, id);
      if (result.changes === 0) {
        return res.status(404).json({ success: false, message: "Feature not found." });
      }
      const feature = db.prepare(`
        SELECT id, feature_key, name, description, category, lifecycle_status, created_by, created_at, updated_at
        FROM feature_registry WHERE id = ?
      `).get(id);
      recordAuditEvent({
        actorUserId: req.user.id,
        action: "FEATURE_LIFECYCLE_UPDATED",
        entityType: "FEATURE",
        entityId: feature.id,
        metadata: { featureKey: feature.feature_key, lifecycleStatus: feature.lifecycle_status },
      });
      return res.status(200).json({
        success: true,
        message: "Feature registry lifecycle updated. This does not enable or disable runtime code.",
        data: feature,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Admin request queue reuses the approval domain service and lifecycle rules.
router.get(
  "/requests",
  requirePermission("requests.review"),
  async (req, res, next) => {
    try {
      const parsed = parseApprovalPayload(approvalListQuerySchema, req.query);
      if (!parsed.success) {
        throw new BadRequestError("Invalid request queue query.", parsed.details);
      }
      const result = await getApprovalRequests({ requester: req.user, ...parsed.data });
      return res.status(200).json({
        success: true,
        message: "Admin request queue retrieved successfully.",
        data: result.data,
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Grounding history exposes an immutable event timeline and the latest effective decision per sentence.
router.get(
  "/knowledge/answer-grounding/history",
  requirePermission("audit_logs.read"),
  (req, res, next) => {
    try {
      const { page, limit } = getPagination(req.query);
      const actions = [
        "KNOWLEDGE_ANSWER_GROUNDING_EVALUATED",
        "KNOWLEDGE_ANSWER_GROUNDING_DECISION_RECORDED",
        "KNOWLEDGE_ANSWER_GROUNDING_DECISION_REVISED",
      ];
      const placeholders = actions.map(() => "?").join(", ");
      const allRows = db.prepare(
        `SELECT id, actor_user_id, action, entity_type, entity_id, outcome, metadata_json, created_at
         FROM audit_logs
         WHERE entity_type = ? AND action IN (${placeholders})
         ORDER BY id DESC`
      ).all("KNOWLEDGE_ANSWER", ...actions).map((row) => {
        let metadata = {};
        try { metadata = JSON.parse(row.metadata_json || "{}"); } catch { metadata = {}; }
        return { ...row, metadata, metadata_json: undefined };
      });

      const latestBySentence = new Map();
      for (const row of allRows) {
        const evaluationAuditId = Number(row.metadata?.evaluationAuditId ?? row.entity_id);
        const sentenceNumber = Number(row.metadata?.sentenceNumber);
        const decision = row.metadata?.decision;
        if (!Number.isSafeInteger(evaluationAuditId) || evaluationAuditId < 1 ||
            !Number.isSafeInteger(sentenceNumber) || sentenceNumber < 1 ||
            !["APPROVED", "FLAGGED", "CORRECTION_REQUESTED"].includes(decision)) continue;
        const key = `${evaluationAuditId}:${sentenceNumber}`;
        if (!latestBySentence.has(key)) {
          latestBySentence.set(key, {
            evaluationAuditId, sentenceNumber, decision, auditId: row.id,
            actorUserId: row.actor_user_id, createdAt: row.created_at,
          });
        }
      }
      const latestDecisions = Array.from(latestBySentence.values());
      const summary = {
        evaluations: allRows.filter((row) => row.action === actions[0]).length,
        decisionSentences: latestDecisions.length,
        approved: latestDecisions.filter((row) => row.decision === "APPROVED").length,
        flagged: latestDecisions.filter((row) => row.decision === "FLAGGED").length,
        corrections: latestDecisions.filter((row) => row.decision === "CORRECTION_REQUESTED").length,
      };
      const total = allRows.length;
      const totalPages = Math.ceil(total / limit);
      const currentPage = totalPages === 0 ? 1 : Math.min(page, totalPages);
      const offset = (currentPage - 1) * limit;
      return res.status(200).json({
        success: true,
        message: "Grounding decision history retrieved successfully.",
        data: {
          events: allRows.slice(offset, offset + limit),
          latestDecisions: latestDecisions.sort((a, b) => a.evaluationAuditId - b.evaluationAuditId || a.sentenceNumber - b.sentenceNumber),
          summary,
        },
        pagination: getPaginationMetadata(currentPage, limit, total),
      });
    } catch (error) {
      return next(error);
    }
  }
);

// In-app notifications for the authenticated Master Admin.
router.get("/notifications/preferences", requirePermission("audit_logs.read"), (req, res) => {
  return res.status(200).json({ success: true, data: getAdminNotificationPreferences(req.user.id) });
});

router.patch("/notifications/preferences/:notificationType", requirePermission("audit_logs.read"), (req, res, next) => {
  try {
    const data = updateAdminNotificationPreference(req.user.id, req.params.notificationType, req.body || {});
    return res.status(200).json({ success: true, message: "Notification preference updated.", data });
  } catch (error) {
    if (error.statusCode === 400) return res.status(400).json({ success: false, message: error.message });
    next(error);
  }
});

router.get("/notifications/delivery-health", requirePermission("audit_logs.read"), (req, res) => {
  return res.status(200).json({ success: true, data: getAdminNotificationDeliveryHealth() });
});

router.get("/notifications/operational-alerts", requirePermission("audit_logs.read"), (req, res) => {
  const health = getAdminNotificationDeliveryHealth();
  return res.status(200).json({
    success: true,
    data: {
      status: health.operationalStatus,
      thresholds: health.alertThresholds,
      alerts: health.alerts,
      observedAt: new Date().toISOString(),
    },
  });
});

router.get("/notifications/recovery-history/export", requirePermission("audit_logs.read"), (req, res, next) => {
  try {
    const search = typeof req.query.search === "string"
      ? req.query.search.trim().slice(0, 100)
      : "";
    const action = "ADMIN_NOTIFICATION_EXHAUSTED_DELIVERY_MANUALLY_REQUEUED";
    const searchPattern = `%${search}%`;
    const rows = db.prepare(`
      SELECT a.id, a.actor_user_id, u.full_name AS actor_name,
             a.metadata_json, a.created_at
      FROM audit_logs a
      LEFT JOIN users u ON u.id = a.actor_user_id
      WHERE a.action = ?
        AND a.entity_type = 'ADMIN_NOTIFICATION_OUTBOX'
        AND (
          ? = ''
          OR COALESCE(u.full_name, '') LIKE ?
          OR COALESCE(a.metadata_json, '') LIKE ?
        )
      ORDER BY a.created_at DESC, a.id DESC
      LIMIT 10000
    `).all(action, search, searchPattern, searchPattern);

    const csvCell = (value) => {
      const text = String(value ?? "");
      const firstCharacter = text.charAt(0);
      const safe = ["=", "+", "-", "@", "\t", "\r"].includes(firstCharacter)
        ? "'" + text
        : text;
      return '"' + safe.replace(/"/g, '""') + '"';
    };
    const columns = [
      "Audit ID", "Administrator", "Administrator User ID",
      "Recovered Notification IDs", "Event Keys", "Recovery Reason", "Created At",
    ];
    const csvRows = rows.map((row) => {
      let metadata = {};
      try {
        const parsed = JSON.parse(row.metadata_json || "{}");
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) metadata = parsed;
      } catch {
        metadata = {};
      }
      return [
        row.id,
        row.actor_name || "Unknown administrator",
        row.actor_user_id ?? "",
        Array.isArray(metadata.notificationIds) ? metadata.notificationIds.join("; ") : "",
        Array.isArray(metadata.eventKeys) ? metadata.eventKeys.join("; ") : "",
        typeof metadata.reason === "string" ? metadata.reason : "",
        row.created_at,
      ];
    });
    const csv = [
      columns.map(csvCell).join(","),
      ...csvRows.map((row) => row.map(csvCell).join(",")),
    ].join("\r\n");
    recordAuditEvent({
      actorUserId: req.user.id,
      action: "ADMIN_NOTIFICATION_RECOVERY_HISTORY_EXPORTED",
      entityType: "ADMIN_NOTIFICATION_OUTBOX",
      metadata: { exportedCount: rows.length, searchApplied: Boolean(search), cappedAt: 10000 },
    });
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="notification-recovery-history-${Date.now()}.csv"`);
    return res.status(200).send("\uFEFF" + csv);
  } catch (error) {
    return next(error);
  }
});

router.get("/notifications/recovery-history", requirePermission("audit_logs.read"), (req, res, next) => {
  try {
    const { page, limit } = getPagination(req.query);
    const action = "ADMIN_NOTIFICATION_EXHAUSTED_DELIVERY_MANUALLY_REQUEUED";
    const search = typeof req.query.search === "string"
      ? req.query.search.trim().slice(0, 100)
      : "";
    const whereClause = `
      WHERE a.action = ?
        AND a.entity_type = 'ADMIN_NOTIFICATION_OUTBOX'
        AND (
          ? = ''
          OR COALESCE(u.full_name, '') LIKE ?
          OR COALESCE(a.metadata_json, '') LIKE ?
        )
    `;
    const searchPattern = `%${search}%`;
    const total = db.prepare(`
      SELECT COUNT(*) AS total
      FROM audit_logs a
      LEFT JOIN users u ON u.id = a.actor_user_id
      ${whereClause}
    `).get(action, search, searchPattern, searchPattern).total;
    const pages = Math.ceil(total / limit);
    const currentPage = pages === 0 ? 1 : Math.min(page, pages);
    const rows = db.prepare(`
      SELECT a.id, a.actor_user_id, u.full_name AS actor_name,
             a.metadata_json, a.created_at
      FROM audit_logs a
      LEFT JOIN users u ON u.id = a.actor_user_id
      ${whereClause}
      ORDER BY a.created_at DESC, a.id DESC
      LIMIT ? OFFSET ?
    `).all(action, search, searchPattern, searchPattern, limit, (currentPage - 1) * limit).map((row) => {
      let metadata = {};
      try {
        const parsed = JSON.parse(row.metadata_json || "{}");
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) metadata = parsed;
      } catch {
        metadata = {};
      }
      return {
        id: row.id,
        actorUserId: row.actor_user_id,
        actorName: row.actor_name || "Unknown administrator",
        notificationIds: Array.isArray(metadata.notificationIds) ? metadata.notificationIds : [],
        eventKeys: Array.isArray(metadata.eventKeys) ? metadata.eventKeys : [],
        reason: typeof metadata.reason === "string" ? metadata.reason : "",
        createdAt: row.created_at,
      };
    });
    return res.status(200).json({
      success: true,
      message: "Notification recovery history retrieved successfully.",
      data: rows,
      pagination: getPaginationMetadata(currentPage, limit, total),
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/notifications/retry-failed", requirePermission("audit_logs.read"), (req, res) => {
  const result = retryFailedAdminNotificationDeliveries(req.user.id);
  return res.status(200).json({
    success: true,
    message: `${result.queued} retryable failed notification(s) queued. ${result.exhaustedSkipped} exhausted item(s) require manual recovery.`,
    data: result
  });
});

router.post("/notifications/retry-exhausted", requirePermission("audit_logs.read"), (req, res, next) => {
  try {
    const result = retryExhaustedAdminNotificationDeliveries(req.user.id, req.body || {});
    return res.status(200).json({
      success: true,
      message: "Selected exhausted notification deliveries were manually requeued.",
      data: result,
    });
  } catch (error) {
    if ([400, 409].includes(error.statusCode)) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    return next(error);
  }
});

router.get("/notifications", requirePermission("audit_logs.read"), (req, res) => {
  const status = String(req.query.status || "all").toLowerCase();
  const type = typeof req.query.type === "string" ? req.query.type : "all";
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const page = Number(req.query.page || 1);
  const pageSize = Number(req.query.pageSize || 10);
  if (!["all", "unread", "read"].includes(status) ||
      !["all", "GROUNDING_REPORT_READY"].includes(type) ||
      search.length > 100 ||
      !Number.isSafeInteger(page) || page < 1 ||
      !Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 50) {
    return res.status(400).json({ success: false, message: "Invalid notification filter, search or pagination values." });
  }
  return res.status(200).json({
    success: true,
    data: listAdminNotifications(req.user.id, { status, type, search, page, pageSize })
  });
});

router.patch("/notifications/read-all", requirePermission("audit_logs.read"), (req, res) => {
  const result = markAllAdminNotificationsRead(req.user.id);
  return res.status(200).json({ success: true, message: "Unread notifications marked as read.", data: result });
});

router.delete("/notifications/read", requirePermission("audit_logs.read"), (req, res) => {
  const result = deleteReadAdminNotifications(req.user.id);
  return res.status(200).json({ success: true, message: "Read notifications cleared.", data: result });
});

router.patch("/notifications/:id/read", requirePermission("audit_logs.read"), (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ success: false, message: "Invalid notification ID." });
  const updated = markAdminNotificationRead(id, req.user.id);
  if (!updated) return res.status(404).json({ success: false, message: "Notification not found." });
  return res.status(200).json({ success: true, message: "Notification marked as read." });
});

router.patch("/knowledge/answer-grounding/reports/schedules/:id/notifications", requirePermission("audit_logs.read"), (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1 || typeof req.body?.enabled !== "boolean") {
    return res.status(400).json({ success: false, message: "Provide a valid schedule ID and enabled boolean." });
  }
  const schedule = setGroundingReportNotificationPreference(id, req.body.enabled, req.user.id);
  if (!schedule) return res.status(404).json({ success: false, message: "Report schedule not found." });
  return res.status(200).json({ success: true, data: schedule });
});

// Scheduled grounding review reports are generated and retained inside the application.
router.get("/knowledge/answer-grounding/reports/schedules", requirePermission("audit_logs.read"), (req, res) => {
  return res.status(200).json({ success: true, data: listGroundingReportSchedules() });
});

router.post("/knowledge/answer-grounding/reports/schedules", requirePermission("audit_logs.read"), (req, res, next) => {
  try {
    const schedule = createGroundingReportSchedule(req.body || {}, req.user.id);
    return res.status(201).json({ success: true, message: "Grounding report schedule created.", data: schedule });
  } catch (error) {
    if (error.statusCode === 400) return res.status(400).json({ success: false, message: error.message });
    return next(error);
  }
});

router.patch("/knowledge/answer-grounding/reports/schedules/:id/status", requirePermission("audit_logs.read"), (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1 || typeof req.body?.enabled !== "boolean") {
    return res.status(400).json({ success: false, message: "Provide a valid schedule ID and enabled boolean." });
  }
  const schedule = setGroundingReportScheduleEnabled(id, req.body.enabled, req.user.id);
  if (!schedule) return res.status(404).json({ success: false, message: "Report schedule not found." });
  return res.status(200).json({ success: true, data: schedule });
});

router.get("/knowledge/answer-grounding/reports/schedules/:id/runs/:runId", requirePermission("audit_logs.read"), (req, res) => {
  const scheduleId = Number(req.params.id);
  const runId = Number(req.params.runId);
  if (!Number.isSafeInteger(scheduleId) || scheduleId < 1 || !Number.isSafeInteger(runId) || runId < 1) {
    return res.status(400).json({ success: false, message: "Invalid schedule or report ID." });
  }
  const reportRun = getGroundingReportRun(scheduleId, runId);
  if (!reportRun) return res.status(404).json({ success: false, message: "Report not found for this schedule." });
  return res.status(200).json({ success: true, data: reportRun });
});

router.get("/knowledge/answer-grounding/reports/schedules/:id/runs/:runId/export", requirePermission("audit_logs.read"), (req, res, next) => {
  try {
    const scheduleId = Number(req.params.id);
    const runId = Number(req.params.runId);
    const format = typeof req.query.format === "string" ? req.query.format.toLowerCase() : "json";
    if (!Number.isSafeInteger(scheduleId) || scheduleId < 1 || !Number.isSafeInteger(runId) || runId < 1) {
      return res.status(400).json({ success: false, message: "Invalid schedule or report ID." });
    }
    if (!["json", "csv"].includes(format)) {
      return res.status(400).json({ success: false, message: "Export format must be json or csv." });
    }
    const reportRun = getGroundingReportRun(scheduleId, runId);
    if (!reportRun) return res.status(404).json({ success: false, message: "Report not found for this schedule." });
    const csvCell = (value) => {
      const text = String(value ?? "");
      const firstCharacter = text.charAt(0);
      const safe = ["=", "+", "-", "@", "\t", "\r"].includes(firstCharacter) ? "'" + text : text;
      return '"' + safe.replace(/"/g, '""') + '"';
    };
    const rows = [
      ["Report ID", reportRun.id],
      ["Schedule ID", reportRun.scheduleId],
      ["Period Start", reportRun.periodStart],
      ["Period End", reportRun.periodEnd],
      ["Generated At", reportRun.createdAt],
      ["Event Count", reportRun.report.eventCount],
      ["Evaluation Count", reportRun.report.evaluationCount],
      ["Decision Sentence Count", reportRun.report.decisionSentenceCount],
      ["Approved Count", reportRun.report.approvedCount],
      ["Flagged Count", reportRun.report.flaggedCount],
      ["Correction Requested Count", reportRun.report.correctionRequestedCount],
    ];
    const filename = `grounding-report-${scheduleId}-${runId}.${format}`;
    recordAuditEvent({ actorUserId: req.user.id, action: "GROUNDING_REPORT_EXPORTED",
      entityType: "GROUNDING_REPORT_SCHEDULE", entityId: String(scheduleId),
      metadata: { reportRunId: runId, format } });
    if (format === "csv") {
      const csv = ["Field,Value", ...rows.map(([key, value]) => `${csvCell(key)},${csvCell(value)}`)].join("\r\n");
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      return res.status(200).send("\uFEFF" + csv);
    }
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    return res.status(200).send(JSON.stringify({ success: true, data: reportRun }, null, 2));
  } catch (error) {
    if (error.statusCode === 500) return res.status(500).json({ success: false, message: error.message });
    return next(error);
  }
});

router.get("/knowledge/answer-grounding/reports/schedules/:id/runs", requirePermission("audit_logs.read"), (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ success: false, message: "Invalid schedule ID." });
  const exists = db.prepare("SELECT id FROM grounding_report_schedules WHERE id = ?").get(id);
  if (!exists) return res.status(404).json({ success: false, message: "Report schedule not found." });
  return res.status(200).json({ success: true, data: listGroundingReportRuns(id, req.query.limit) });
});

// Export grounding review records without storing or exporting original prompts or answers.
router.get(
  "/knowledge/answer-grounding/history/export/preview",
  requirePermission("audit_logs.read"),
  (req, res, next) => {
    try {
      const startDate = typeof req.query.startDate === "string" ? req.query.startDate : "";
      const endDate = typeof req.query.endDate === "string" ? req.query.endDate : "";
      const evaluationAuditIdFilter = req.query.evaluationAuditId === undefined || req.query.evaluationAuditId === "" ? null : Number(req.query.evaluationAuditId);
      const decisionFilter = typeof req.query.decisionType === "string" ? req.query.decisionType.toUpperCase() : "ALL";
      const validDate = (value) => {
        if (!value) return true;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
        const parsed = new Date(value + "T00:00:00.000Z");
        return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
      };
      if (!validDate(startDate) || !validDate(endDate) || (startDate && endDate && startDate > endDate) ||
          (evaluationAuditIdFilter !== null && (!Number.isSafeInteger(evaluationAuditIdFilter) || evaluationAuditIdFilter < 1)) ||
          !["ALL", "APPROVED", "FLAGGED", "CORRECTION_REQUESTED"].includes(decisionFilter)) {
        return res.status(400).json({ success: false, message: "Invalid date range, evaluation ID, or decision type filter." });
      }
      const actions = ["KNOWLEDGE_ANSWER_GROUNDING_EVALUATED", "KNOWLEDGE_ANSWER_GROUNDING_DECISION_RECORDED", "KNOWLEDGE_ANSWER_GROUNDING_DECISION_REVISED"];
      const placeholders = actions.map(() => "?").join(", ");
      let events = db.prepare(
        `SELECT id, actor_user_id, action, entity_id, created_at, metadata_json
         FROM audit_logs WHERE entity_type = ? AND action IN (${placeholders}) ORDER BY id ASC`
      ).all("KNOWLEDGE_ANSWER", ...actions).map((row) => {
        let metadata = {};
        try { metadata = JSON.parse(row.metadata_json || "{}"); } catch { metadata = {}; }
        return { id: row.id, action: row.action, entityId: row.entity_id, createdAt: row.created_at, metadata };
      });
      if (startDate) events = events.filter((event) => String(event.createdAt).slice(0, 10) >= startDate);
      if (endDate) events = events.filter((event) => String(event.createdAt).slice(0, 10) <= endDate);
      if (evaluationAuditIdFilter !== null) events = events.filter((event) => Number(event.metadata?.evaluationAuditId ?? event.entityId) === evaluationAuditIdFilter);
      if (decisionFilter !== "ALL") events = events.filter((event) => event.action === actions[0] || event.metadata?.decision === decisionFilter);
      const latestBySentence = new Map();
      for (const event of events) {
        const evaluationAuditId = Number(event.metadata?.evaluationAuditId ?? event.entityId);
        const sentenceNumber = Number(event.metadata?.sentenceNumber);
        const decision = event.metadata?.decision;
        if (!Number.isSafeInteger(evaluationAuditId) || evaluationAuditId < 1 || !Number.isSafeInteger(sentenceNumber) || sentenceNumber < 1 || !["APPROVED", "FLAGGED", "CORRECTION_REQUESTED"].includes(decision)) continue;
        latestBySentence.set(`${evaluationAuditId}:${sentenceNumber}`, decision);
      }
      const decisions = Array.from(latestBySentence.values());
      return res.status(200).json({
        success: true,
        data: {
          filters: { startDate: startDate || null, endDate: endDate || null, evaluationAuditId: evaluationAuditIdFilter, decisionType: decisionFilter },
          eventCount: events.length,
          evaluationCount: events.filter((event) => event.action === actions[0]).length,
          decisionSentenceCount: decisions.length,
          approvedCount: decisions.filter((decision) => decision === "APPROVED").length,
          flaggedCount: decisions.filter((decision) => decision === "FLAGGED").length,
          correctionRequestedCount: decisions.filter((decision) => decision === "CORRECTION_REQUESTED").length,
        },
      });
    } catch (error) {
      return next(error);
    }
  }
);

router.get(
  "/knowledge/answer-grounding/history/export",
  requirePermission("audit_logs.read"),
  (req, res, next) => {
    try {
      const format = typeof req.query.format === "string" ? req.query.format.toLowerCase() : "json";
      if (!["json", "csv"].includes(format)) {
        return res.status(400).json({ success: false, message: "Export format must be json or csv." });
      }
      const startDate = typeof req.query.startDate === "string" ? req.query.startDate : "";
      const endDate = typeof req.query.endDate === "string" ? req.query.endDate : "";
      const evaluationAuditIdFilter = req.query.evaluationAuditId === undefined || req.query.evaluationAuditId === "" ? null : Number(req.query.evaluationAuditId);
      const decisionFilter = typeof req.query.decisionType === "string" ? req.query.decisionType.toUpperCase() : "ALL";
      const validDate = (value) => {
        if (!value) return true;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
        const parsed = new Date(value + "T00:00:00.000Z");
        return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
      };
      if (!validDate(startDate) || !validDate(endDate) || (startDate && endDate && startDate > endDate) ||
          (evaluationAuditIdFilter !== null && (!Number.isSafeInteger(evaluationAuditIdFilter) || evaluationAuditIdFilter < 1)) ||
          !["ALL", "APPROVED", "FLAGGED", "CORRECTION_REQUESTED"].includes(decisionFilter)) {
        return res.status(400).json({ success: false, message: "Invalid date range, evaluation ID, or decision type filter." });
      }
      const actions = [
        "KNOWLEDGE_ANSWER_GROUNDING_EVALUATED",
        "KNOWLEDGE_ANSWER_GROUNDING_DECISION_RECORDED",
        "KNOWLEDGE_ANSWER_GROUNDING_DECISION_REVISED",
      ];
      const placeholders = actions.map(() => "?").join(", ");
      let events = db.prepare(
        `SELECT id, actor_user_id, action, entity_type, entity_id, outcome, metadata_json, created_at
         FROM audit_logs WHERE entity_type = ? AND action IN (${placeholders})
         ORDER BY id ASC`
      ).all("KNOWLEDGE_ANSWER", ...actions).map((row) => {
        let metadata = {};
        try { metadata = JSON.parse(row.metadata_json || "{}"); } catch { metadata = {}; }
        return {
          id: row.id, actorUserId: row.actor_user_id, action: row.action,
          entityType: row.entity_type, entityId: row.entity_id, outcome: row.outcome,
          createdAt: row.created_at, metadata,
        };
      });
      if (startDate) events = events.filter((event) => String(event.createdAt).slice(0, 10) >= startDate);
      if (endDate) events = events.filter((event) => String(event.createdAt).slice(0, 10) <= endDate);
      if (evaluationAuditIdFilter !== null) {
        events = events.filter((event) => Number(event.metadata?.evaluationAuditId ?? event.entityId) === evaluationAuditIdFilter);
      }
      if (decisionFilter !== "ALL") {
        events = events.filter((event) => event.action === actions[0] || event.metadata?.decision === decisionFilter);
      }
      const latestBySentence = new Map();
      for (const event of events) {
        const evaluationAuditId = Number(event.metadata?.evaluationAuditId ?? event.entityId);
        const sentenceNumber = Number(event.metadata?.sentenceNumber);
        const decision = event.metadata?.decision;
        if (!Number.isSafeInteger(evaluationAuditId) || evaluationAuditId < 1 ||
            !Number.isSafeInteger(sentenceNumber) || sentenceNumber < 1 ||
            !["APPROVED", "FLAGGED", "CORRECTION_REQUESTED"].includes(decision)) continue;
        latestBySentence.set(`${evaluationAuditId}:${sentenceNumber}`, {
          evaluationAuditId, sentenceNumber, decision, auditId: event.id,
          actorUserId: event.actorUserId, createdAt: event.createdAt,
        });
      }
      const latestDecisions = Array.from(latestBySentence.values());
      const summary = {
        evaluations: events.filter((event) => event.action === actions[0]).length,
        decisionSentences: latestDecisions.length,
        approved: latestDecisions.filter((item) => item.decision === "APPROVED").length,
        flagged: latestDecisions.filter((item) => item.decision === "FLAGGED").length,
        corrections: latestDecisions.filter((item) => item.decision === "CORRECTION_REQUESTED").length,
      };
      const exportedAt = new Date().toISOString();
      recordAuditEvent({
        actorUserId: req.user.id,
        action: "KNOWLEDGE_ANSWER_GROUNDING_HISTORY_EXPORTED",
        entityType: "KNOWLEDGE_ANSWER",
        entityId: "GROUNDING_REVIEW_AUDIT",
        metadata: { format, eventCount: events.length, latestDecisionCount: latestDecisions.length, startDate: startDate || null, endDate: endDate || null, evaluationAuditId: evaluationAuditIdFilter, decisionType: decisionFilter },
      });
      const payload = { exportedAt, recordType: "GROUNDING_REVIEW_AUDIT", filters: { startDate: startDate || null, endDate: endDate || null, evaluationAuditId: evaluationAuditIdFilter, decisionType: decisionFilter }, summary, latestDecisions, events };
      if (format === "json") {
        res.setHeader("Content-Disposition", `attachment; filename="grounding-review-${Date.now()}.json"`);
        return res.status(200).json({ success: true, data: payload });
      }
      const columns = ["id", "actorUserId", "action", "entityType", "entityId", "outcome", "createdAt", "metadata"];
      const escapeCsv = (value) => {
        let text = typeof value === "string" ? value : JSON.stringify(value ?? "");
        if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
        return `"${text.replace(/"/g, '""')}"`;
      };
      const csv = [columns.join(","), ...events.map((event) => columns.map((column) => escapeCsv(event[column])).join(","))].join("\r\n");
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="grounding-review-${Date.now()}.csv"`);
      return res.status(200).send("\uFEFF" + csv);
    } catch (error) {
      return next(error);
    }
  }
);

// Audit log viewer. Stored metadata is deliberately limited to non-secret fields.
router.get(
  "/audit-logs",
  requirePermission("audit_logs.read"),
  (req, res, next) => {
    try {
      const { page, limit } = getPagination(req.query);
      const entityType = typeof req.query.entityType === "string"
        ? req.query.entityType.trim().slice(0, 100)
        : "";
      const conditions = [];
      const params = [];
      if (entityType) {
        conditions.push("entity_type = ?");
        params.push(entityType);
      }
      const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
      const total = db.prepare(`SELECT COUNT(*) AS total FROM audit_logs ${where}`).get(...params).total;
      const pages = Math.ceil(total / limit);
      const currentPage = pages === 0 ? 1 : Math.min(page, pages);
      const rows = db.prepare(`
        SELECT id, actor_user_id, action, entity_type, entity_id,
               outcome, metadata_json, created_at
        FROM audit_logs
        ${where}
        ORDER BY created_at DESC, id DESC
        LIMIT ? OFFSET ?
      `).all(...params, limit, (currentPage - 1) * limit).map((row) => ({
        ...row,
        metadata: JSON.parse(row.metadata_json || "{}"),
        metadata_json: undefined,
      }));
      return res.status(200).json({
        success: true,
        message: "Audit logs retrieved successfully.",
        data: rows,
        pagination: getPaginationMetadata(currentPage, limit, total),
      });
    } catch (error) {
      next(error);
    }
  }
);


/* AI Profile management */

// List AI profiles
router.get(
  "/ai-profiles",
  requirePermission("ai.providers.manage"),
  (req, res, next) => {
    try {
      const { page, limit } = getPagination(req.query);

      const search =
        typeof req.query.search === "string"
          ? req.query.search.trim().slice(0, 100)
          : "";

      const conditions = [];
      const params = [];

      if (search) {
        conditions.push(
          "(p.name LIKE ? OR p.model LIKE ? OR w.name LIKE ?)"
        );

        const value = `%${search}%`;
        params.push(value, value, value);
      }

      const whereClause = conditions.length
        ? `WHERE ${conditions.join(" AND ")}`
        : "";

      const count = db.prepare(`
        SELECT COUNT(*) AS total
        FROM ai_profiles p
        JOIN workspaces w ON w.id = p.workspace_id
        JOIN ai_providers ap ON ap.id = p.provider_id
        ${whereClause}
      `).get(...params);

      const totalRecords = count.total;
      const totalPages = Math.ceil(totalRecords / limit);
      const currentPage =
        totalPages === 0 ? 1 : Math.min(page, totalPages);
      const offset = (currentPage - 1) * limit;

      const profiles = db.prepare(`
        SELECT
          p.id,
          p.workspace_id,
          w.name AS workspace_name,
          p.name,
          p.provider_id,
          ap.name AS provider_name,
          p.model,
          p.system_instructions,
          p.is_enabled,
          p.created_by,
          p.created_at,
          p.updated_at
        FROM ai_profiles p
        JOIN workspaces w ON w.id = p.workspace_id
        JOIN ai_providers ap ON ap.id = p.provider_id
        ${whereClause}
        ORDER BY p.id DESC
        LIMIT ? OFFSET ?
      `).all(...params, limit, offset);

      return res.status(200).json({
        success: true,
        message: "AI profiles retrieved successfully.",
        data: profiles,
        pagination: getPaginationMetadata(
          currentPage,
          limit,
          totalRecords
        ),
      });
    } catch (error) {
      next(error);
    }
  }
);

// Create AI profile
router.post(
  "/ai-profiles",
  requirePermission("ai.providers.manage"),
  (req, res, next) => {
    try {
      const workspaceId = Number(req.body?.workspaceId);
      const providerId = Number(req.body?.providerId);

      const name =
        typeof req.body?.name === "string"
          ? req.body.name.trim()
          : "";

      const model =
        typeof req.body?.model === "string"
          ? req.body.model.trim()
          : "";

      const systemInstructions =
        typeof req.body?.systemInstructions === "string"
          ? req.body.systemInstructions.trim()
          : "";

      if (
        !Number.isSafeInteger(workspaceId) ||
        workspaceId <= 0
      ) {
        return res.status(400).json({
          success: false,
          message: "A valid workspace ID is required.",
        });
      }

      if (
        !Number.isSafeInteger(providerId) ||
        providerId <= 0
      ) {
        return res.status(400).json({
          success: false,
          message: "A valid provider ID is required.",
        });
      }

      if (name.length < 2 || name.length > 100) {
        return res.status(400).json({
          success: false,
          message: "Profile name must be between 2 and 100 characters.",
        });
      }

      if (model.length < 1 || model.length > 200) {
        return res.status(400).json({
          success: false,
          message: "Model must be between 1 and 200 characters.",
        });
      }

      if (systemInstructions.length > 10000) {
        return res.status(400).json({
          success: false,
          message: "System instructions must not exceed 10000 characters.",
        });
      }

      const workspace = db.prepare(`
        SELECT id
        FROM workspaces
        WHERE id = ?
      `).get(workspaceId);

      if (!workspace) {
        return res.status(404).json({
          success: false,
          message: "Workspace not found.",
        });
      }

      const provider = db.prepare(`
        SELECT id, name, default_model, is_enabled
        FROM ai_providers
        WHERE id = ?
      `).get(providerId);

      if (!provider) {
        return res.status(404).json({
          success: false,
          message: "AI provider not found.",
        });
      }

      if (provider.is_enabled !== 1) {
        return res.status(400).json({
          success: false,
          message: "Enable the AI provider before assigning it to a profile.",
        });
      }

      const duplicate = db.prepare(`
        SELECT id
        FROM ai_profiles
        WHERE workspace_id = ? AND name = ?
      `).get(workspaceId, name);

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: "A profile with this name already exists in this workspace.",
        });
      }

      const result = db.prepare(`
        INSERT INTO ai_profiles (
          workspace_id,
          name,
          provider_id,
          model,
          system_instructions,
          is_enabled,
          created_by
        )
        VALUES (?, ?, ?, ?, ?, 0, ?)
      `).run(
        workspaceId,
        name,
        providerId,
        model,
        systemInstructions,
        req.user.id
      );

      const profile = db.prepare(`
        SELECT
          p.id,
          p.workspace_id,
          w.name AS workspace_name,
          p.name,
          p.provider_id,
          ap.name AS provider_name,
          p.model,
          p.system_instructions,
          p.is_enabled,
          p.created_by,
          p.created_at,
          p.updated_at
        FROM ai_profiles p
        JOIN workspaces w ON w.id = p.workspace_id
        JOIN ai_providers ap ON ap.id = p.provider_id
        WHERE p.id = ?
      `).get(Number(result.lastInsertRowid));

      return res.status(201).json({
        success: true,
        message: "AI profile created successfully. It is disabled by default.",
        data: profile,
      });
    } catch (error) {
      if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
        return res.status(409).json({
          success: false,
          message: "A profile with this name already exists in this workspace.",
        });
      }

      next(error);
    }
  }
);


/* AI Profile status management */
router.patch(
  "/ai-profiles/:id/status",
  requirePermission("ai.providers.manage"),
  (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const isEnabled = req.body?.isEnabled;

      if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
          success: false,
          message: "A valid AI profile ID is required.",
        });
      }

      if (typeof isEnabled !== "boolean") {
        return res.status(400).json({
          success: false,
          message: "isEnabled must be a boolean value.",
        });
      }

      const profile = db.prepare(`
        SELECT id, name, provider_id
        FROM ai_profiles
        WHERE id = ?
      `).get(id);

      if (!profile) {
        return res.status(404).json({
          success: false,
          message: "AI profile not found.",
        });
      }

      if (isEnabled) {
        const provider = db.prepare(`
          SELECT id
          FROM ai_providers
          WHERE id = ? AND is_enabled = 1
        `).get(profile.provider_id);

        if (!provider) {
          return res.status(400).json({
            success: false,
            message: "Enable the associated AI provider first.",
          });
        }
      }

      db.prepare(`
        UPDATE ai_profiles
        SET is_enabled = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(isEnabled ? 1 : 0, id);

      const updated = db.prepare(`
        SELECT
          p.id,
          p.workspace_id,
          w.name AS workspace_name,
          p.name,
          p.provider_id,
          ap.name AS provider_name,
          p.model,
          p.system_instructions,
          p.is_enabled,
          p.created_by,
          p.created_at,
          p.updated_at
        FROM ai_profiles p
        JOIN workspaces w ON w.id = p.workspace_id
        JOIN ai_providers ap ON ap.id = p.provider_id
        WHERE p.id = ?
      `).get(id);

      return res.status(200).json({
        success: true,
        message: isEnabled
          ? "AI profile enabled successfully."
          : "AI profile disabled successfully.",
        data: updated,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Register a new AI model
router.post(
  "/ai-models",
  requirePermission("ai.providers.manage"),
  (req, res, next) => {
    try {
      const providerId = Number(req.body?.providerId);

      const modelKey =
        typeof req.body?.modelKey === "string"
          ? req.body.modelKey.trim()
          : "";

      const displayName =
        typeof req.body?.displayName === "string"
          ? req.body.displayName.trim()
          : "";

      const versionLabel =
        typeof req.body?.versionLabel === "string"
          ? req.body.versionLabel.trim()
          : "";

      if (!Number.isSafeInteger(providerId) || providerId <= 0) {
        return res.status(400).json({
          success: false,
          message: "A valid provider ID is required.",
        });
      }

      if (!modelKey || modelKey.length > 200) {
        return res.status(400).json({
          success: false,
          message: "Model key is required and must not exceed 200 characters.",
        });
      }

      if (!displayName || displayName.length > 100) {
        return res.status(400).json({
          success: false,
          message: "Display name is required and must not exceed 100 characters.",
        });
      }

      if (versionLabel.length > 100) {
        return res.status(400).json({
          success: false,
          message: "Version label must not exceed 100 characters.",
        });
      }

      const provider = db.prepare(`
        SELECT id, name, is_enabled
        FROM ai_providers
        WHERE id = ?
      `).get(providerId);

      if (!provider) {
        return res.status(404).json({
          success: false,
          message: "AI provider not found.",
        });
      }

      if (provider.is_enabled !== 1) {
        return res.status(400).json({
          success: false,
          message: "Enable the provider before registering its model.",
        });
      }

      const result = db.prepare(`
        INSERT INTO ai_models (
          provider_id,
          model_key,
          display_name,
          version_label,
          configuration_json,
          is_enabled,
          last_test_status,
          created_by
        )
        VALUES (?, ?, ?, ?, '{}', 0, 'unknown', ?)
      `).run(
        providerId,
        modelKey,
        displayName,
        versionLabel || null,
        req.user.id
      );

      const model = db.prepare(`
        SELECT
          id,
          provider_id,
          model_key,
          display_name,
          version_label,
          is_enabled,
          last_test_status,
          created_at
        FROM ai_models
        WHERE id = ?
      `).get(Number(result.lastInsertRowid));

      return res.status(201).json({
        success: true,
        message: "AI model registered successfully. It is disabled until tested and enabled by Master Admin.",
        data: model,
      });
    } catch (error) {
      if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
        return res.status(409).json({
          success: false,
          message: "This model is already registered for the selected provider.",
        });
      }

      next(error);
    }
  }
);

// AI Evaluation & Benchmark Center. The router is already Master Admin protected.
router.get('/ai-evaluation/datasets', requirePermission('ai.providers.manage'), (req, res, next) => {
  try { return res.status(200).json({ success: true, data: listEvaluationDatasets(db) }); }
  catch (error) { return next(error); }
});

router.post('/ai-evaluation/datasets', requirePermission('ai.providers.manage'), (req, res, next) => {
  try {
    const dataset = createEvaluationDataset(db, req.body, req.user.id);
    recordAuditEvent({ actorUserId: req.user.id, action: 'AI_EVALUATION_DATASET_CREATED', entityType: 'AI_EVALUATION_DATASET', entityId: dataset.id, metadata: { name: dataset.name } });
    return res.status(201).json({ success: true, message: 'Evaluation dataset created.', data: dataset });
  } catch (error) { if (error.statusCode === 400) return res.status(400).json({ success: false, message: error.message }); return next(error); }
});

router.get('/ai-evaluation/datasets/:datasetId', requirePermission('ai.providers.manage'), (req, res, next) => {
  try {
    const id = Number(req.params.datasetId);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ success: false, message: 'Invalid dataset ID.' });
    const dataset = getEvaluationDataset(db, id);
    if (!dataset) return res.status(404).json({ success: false, message: 'Evaluation dataset not found.' });
    return res.status(200).json({ success: true, data: dataset });
  } catch (error) { return next(error); }
});

router.post('/ai-evaluation/datasets/:datasetId/cases', requirePermission('ai.providers.manage'), (req, res, next) => {
  try {
    const id = Number(req.params.datasetId);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ success: false, message: 'Invalid dataset ID.' });
    const item = addEvaluationCase(db, id, req.body);
    recordAuditEvent({ actorUserId: req.user.id, action: 'AI_EVALUATION_CASE_CREATED', entityType: 'AI_EVALUATION_DATASET', entityId: id, metadata: { caseId: item.id } });
    return res.status(201).json({ success: true, message: 'Evaluation case added.', data: item });
  } catch (error) { if (error.statusCode === 400 || error.statusCode === 404 || error.statusCode === 409) return res.status(error.statusCode).json({ success: false, message: error.message }); return next(error); }
});

router.post('/ai-evaluation/runs', requirePermission('ai.providers.manage'), async (req, res, next) => {
  try {
    const datasetId = Number(req.body?.datasetId);
    const providerId = Number(req.body?.providerId);
    const modelName = typeof req.body?.modelName === 'string' ? req.body.modelName.trim() : '';
    if (!Number.isSafeInteger(datasetId) || datasetId < 1 || !Number.isSafeInteger(providerId) || providerId < 1) return res.status(400).json({ success: false, message: 'Valid dataset and provider IDs are required.' });
    if (req.body?.confirmRun !== true) return res.status(400).json({ success: false, message: 'Explicit confirmation is required before sending evaluation prompts to the selected provider.' });
    const run = await executeEvaluationRun(db, { datasetId, providerId, modelName, actorUserId: req.user.id, sendProviderMessage: sendConfiguredProviderMessage });
    recordAuditEvent({ actorUserId: req.user.id, action: 'AI_EVALUATION_RUN_COMPLETED', entityType: 'AI_EVALUATION_RUN', entityId: run.id, metadata: { datasetId, providerId, modelName: run.modelName, status: run.status, totalCases: run.totalCases, successfulCases: run.successfulCases, failedCases: run.failedCases, averageScore: run.averageScore } });
    return res.status(201).json({ success: true, message: 'AI evaluation run completed.', data: run });
  } catch (error) {
    if ([400, 404, 409].includes(error.statusCode)) return res.status(error.statusCode).json({ success: false, message: error.message });
    return next(error);
  }
});

router.get('/ai-evaluation/compare', requirePermission('ai.providers.manage'), (req, res, next) => {
  try {
    const baselineRunId = Number(req.query.baselineRunId);
    const candidateRunId = Number(req.query.candidateRunId);
    if (!Number.isSafeInteger(baselineRunId) || baselineRunId < 1 || !Number.isSafeInteger(candidateRunId) || candidateRunId < 1) {
      return res.status(400).json({ success: false, message: 'Valid baselineRunId and candidateRunId are required.' });
    }
    return res.status(200).json({ success: true, data: compareEvaluationRuns(db, baselineRunId, candidateRunId) });
  } catch (error) {
    if ([400, 404].includes(error.statusCode)) return res.status(error.statusCode).json({ success: false, message: error.message });
    return next(error);
  }
});

router.get('/ai-evaluation/runs/:runId', requirePermission('ai.providers.manage'), (req, res, next) => {
  try {
    const id = Number(req.params.runId);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ success: false, message: 'Invalid run ID.' });
    const run = getEvaluationRun(db, id);
    if (!run) return res.status(404).json({ success: false, message: 'Evaluation run not found.' });
    return res.status(200).json({ success: true, data: run });
  } catch (error) { return next(error); }
});


 // URL import only returns a preview; it never creates or publishes a knowledge document.
router.post("/knowledge/import-url", knowledgeUrlImportLimiter, requirePermission("ai.providers.manage"), async (req, res, next) => {
  try {
    const url = typeof req.body?.url === "string" ? req.body.url.trim() : "";
    if (!url || url.length > 2048) {
      return res.status(400).json({ success: false, message: "A website URL between 1 and 2048 characters is required." });
    }
    const result = await fetchUrlKnowledgeSource(url);
    recordAuditEvent({
      actorUserId: req.user.id,
      action: "KNOWLEDGE_SOURCE_FETCHED",
      entityType: "KNOWLEDGE_SOURCE",
      entityId: result.sourceName,
      metadata: { hostname: result.sourceName, contentType: result.contentType, bytesRead: result.bytesRead, redirectCount: result.redirectCount },
    });
    return res.status(200).json({
      success: true,
      message: "Website text extracted. Review it before saving as a knowledge draft.",
      data: result,
    });
  } catch (error) {
    if ([400, 413, 415, 422, 502].includes(error.statusCode)) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    return next(error);
  }
});

// Knowledge Management: content is never available to AI search until approved and explicitly published.
router.get("/knowledge/documents", requirePermission("ai.providers.manage"), (req, res, next) => {
  try {
    const page = req.query.page === undefined ? 1 : Number(req.query.page);
    const limit = req.query.limit === undefined ? 20 : Number(req.query.limit);
    if (!Number.isSafeInteger(page) || !Number.isSafeInteger(limit)) return res.status(400).json({ success: false, message: "Invalid pagination." });
    const result = listKnowledgeDocuments(db, { status: req.query.status, search: req.query.search, page, limit });
    return res.status(200).json({ success: true, data: result.data, pagination: result.pagination });
  } catch (error) { if (error.statusCode === 400) return res.status(400).json({ success: false, message: error.message }); return next(error); }
});

router.post("/knowledge/documents", requirePermission("ai.providers.manage"), (req, res, next) => {
  try {
    const document = createKnowledgeDocument(db, req.body, req.user.id);
    recordAuditEvent({ actorUserId: req.user.id, action: "KNOWLEDGE_DOCUMENT_CREATED", entityType: "KNOWLEDGE_DOCUMENT", entityId: document.id, metadata: { sourceType: document.sourceType, version: document.currentVersion } });
    return res.status(201).json({ success: true, message: "Knowledge draft created.", data: document });
  } catch (error) { if ([400, 409].includes(error.statusCode)) return res.status(error.statusCode).json({ success: false, message: error.message }); return next(error); }
});

router.get("/knowledge/documents/:documentId", requirePermission("ai.providers.manage"), (req, res, next) => {
  try {
    const id = Number(req.params.documentId);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ success: false, message: "Invalid document ID." });
    const document = getKnowledgeDocument(db, id);
    if (!document) return res.status(404).json({ success: false, message: "Knowledge document not found." });
    return res.status(200).json({ success: true, data: document });
  } catch (error) { return next(error); }
});

router.patch("/knowledge/documents/:documentId", requirePermission("ai.providers.manage"), (req, res, next) => {
  try {
    const id = Number(req.params.documentId);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ success: false, message: "Invalid document ID." });
    const document = updateKnowledgeDraft(db, id, req.body, req.user.id);
    recordAuditEvent({ actorUserId: req.user.id, action: "KNOWLEDGE_DRAFT_UPDATED", entityType: "KNOWLEDGE_DOCUMENT", entityId: id, metadata: { version: document.currentVersion } });
    return res.status(200).json({ success: true, message: "Knowledge draft updated.", data: document });
  } catch (error) { if ([400, 404, 409].includes(error.statusCode)) return res.status(error.statusCode).json({ success: false, message: error.message }); return next(error); }
});

router.post("/knowledge/documents/:documentId/submit", requirePermission("ai.providers.manage"), (req, res, next) => {
  try {
    const id = Number(req.params.documentId);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ success: false, message: "Invalid document ID." });
    const document = submitKnowledgeForReview(db, id, req.user.id);
    recordAuditEvent({ actorUserId: req.user.id, action: "KNOWLEDGE_SUBMITTED_FOR_REVIEW", entityType: "KNOWLEDGE_DOCUMENT", entityId: id, metadata: { version: document.currentVersion } });
    return res.status(200).json({ success: true, message: "Knowledge submitted for Master Admin review.", data: document });
  } catch (error) { if ([404, 409].includes(error.statusCode)) return res.status(error.statusCode).json({ success: false, message: error.message }); return next(error); }
});

router.post("/knowledge/documents/:documentId/review", requirePermission("ai.providers.manage"), (req, res, next) => {
  try {
    const id = Number(req.params.documentId);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ success: false, message: "Invalid document ID." });
    const document = reviewKnowledgeDocument(db, id, req.body?.decision, req.body?.note, req.user.id);
    recordAuditEvent({ actorUserId: req.user.id, action: document.status === "APPROVED" ? "KNOWLEDGE_APPROVED" : "KNOWLEDGE_REJECTED", entityType: "KNOWLEDGE_DOCUMENT", entityId: id, metadata: { version: document.currentVersion, status: document.status } });
    return res.status(200).json({ success: true, message: "Knowledge review decision saved.", data: document });
  } catch (error) { if ([400, 404, 409].includes(error.statusCode)) return res.status(error.statusCode).json({ success: false, message: error.message }); return next(error); }
});

router.post("/knowledge/documents/:documentId/publish", requirePermission("ai.providers.manage"), async (req, res, next) => {
  try {
    const id = Number(req.params.documentId);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ success: false, message: "Invalid document ID." });
    const document = publishKnowledgeDocument(db, id, req.user.id);
    let embeddingIndex = { indexed: 0, skipped: true, reason: "Embedding provider is not configured." };
    try {
      const provider = createGeminiEmbeddingProvider();
      embeddingIndex = await indexPublishedKnowledgeDocument(db, id, provider);
    } catch (error) {
      console.warn("Knowledge published, but semantic indexing failed:", { name: error?.name || "Error" });
      embeddingIndex = { indexed: 0, skipped: true, reason: "Semantic indexing failed. Use the Master Admin reindex action to retry." };
    }
    recordAuditEvent({ actorUserId: req.user.id, action: "KNOWLEDGE_PUBLISHED", entityType: "KNOWLEDGE_DOCUMENT", entityId: id, metadata: { version: document.currentVersion } });
    return res.status(200).json({ success: true, message: "Approved knowledge published.", data: { ...document, embeddingIndex } });
  } catch (error) { if ([404, 409].includes(error.statusCode)) return res.status(error.statusCode).json({ success: false, message: error.message }); return next(error); }
});

router.post("/knowledge/documents/:documentId/archive", requirePermission("ai.providers.manage"), (req, res, next) => {
  try {
    const id = Number(req.params.documentId);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ success: false, message: "Invalid document ID." });
    const document = archiveKnowledgeDocument(db, id);
    recordAuditEvent({ actorUserId: req.user.id, action: "KNOWLEDGE_ARCHIVED", entityType: "KNOWLEDGE_DOCUMENT", entityId: id });
    return res.status(200).json({ success: true, message: "Published knowledge archived.", data: document });
  } catch (error) {
    if ([404, 409].includes(error.statusCode)) return res.status(error.statusCode).json({ success: false, message: error.message });
    return next(error);
  }
});

router.post("/knowledge/answer-grounding/evaluate", requirePermission("ai.providers.manage"), (req, res, next) => {
  try {
    const query = typeof req.body?.query === "string" ? req.body.query.trim() : "";
    const answer = typeof req.body?.answer === "string" ? req.body.answer : "";
    if (!query || !answer.trim()) {
      return res.status(400).json({ success: false, message: "Both query and answer are required." });
    }

    const evidence = retrievePublishedKnowledge(db, query, 10);
    const result = evaluateAnswerGrounding({
      query,
      answer,
      evidence: evidence.map((item) => ({
        documentId: item.documentId,
        title: item.title,
        content: item.content,
        versionNumber: item.versionNumber,
        chunkIndex: item.chunkIndex,
      })),
    });
    const evaluationAuditId = recordAuditEvent({
      actorUserId: req.user.id,
      action: "KNOWLEDGE_ANSWER_GROUNDING_EVALUATED",
      entityType: "KNOWLEDGE_ANSWER",
      metadata: {
        evidenceChunkCount: result.evidenceChunkCount,
        sentenceCount: result.sentenceCount,
        needsReviewCount: result.needsReviewCount,
        method: result.method,
      },
    });
    return res.status(200).json({
      success: true,
      message: "Answer grounding heuristic evaluation completed. Manual fact review is still required.",
      data: { ...result, evaluationAuditId },
    });
  } catch (error) {
    if (error.statusCode === 400) return res.status(400).json({ success: false, message: error.message });
    return next(error);
  }
});

router.post("/knowledge/answer-grounding/decisions", requirePermission("ai.providers.manage"), (req, res, next) => {
  try {
    const evaluationAuditId = Number(req.body?.evaluationAuditId);
    const sentenceNumber = Number(req.body?.sentenceNumber);
    const decision = typeof req.body?.decision === "string" ? req.body.decision : "";
    const note = typeof req.body?.note === "string" ? req.body.note.trim() : "";

    if (!Number.isSafeInteger(evaluationAuditId) || evaluationAuditId < 1 ||
        !Number.isSafeInteger(sentenceNumber) || sentenceNumber < 1 ||
        !["APPROVED", "FLAGGED", "CORRECTION_REQUESTED"].includes(decision) ||
        note.length > 500) {
      return res.status(400).json({ success: false, message: "Provide a valid evaluation, sentence number, decision, and a note up to 500 characters." });
    }

    const evaluation = db.prepare("SELECT id, metadata_json FROM audit_logs WHERE id = ? AND action = ? AND entity_type = ?").get(
      evaluationAuditId, "KNOWLEDGE_ANSWER_GROUNDING_EVALUATED", "KNOWLEDGE_ANSWER"
    );
    if (!evaluation) {
      return res.status(404).json({ success: false, message: "Grounding evaluation record was not found." });
    }
    let evaluationMetadata = {};
    try { evaluationMetadata = JSON.parse(evaluation.metadata_json || "{}"); } catch { evaluationMetadata = {}; }
    if (!Number.isSafeInteger(evaluationMetadata.sentenceCount) || sentenceNumber > evaluationMetadata.sentenceCount) {
      return res.status(400).json({ success: false, message: "Sentence number is outside the selected evaluation." });
    }

    const decisionAuditId = db.transaction(() => {
      const priorDecisions = db.prepare(
        "SELECT metadata_json FROM audit_logs WHERE action = ? AND entity_type = ? AND entity_id = ?"
      ).all("KNOWLEDGE_ANSWER_GROUNDING_DECISION_RECORDED", "KNOWLEDGE_ANSWER", String(evaluationAuditId));
      const alreadyDecided = priorDecisions.some((row) => {
        try {
          const metadata = JSON.parse(row.metadata_json || "{}");
          return Number(metadata.evaluationAuditId) === evaluationAuditId && Number(metadata.sentenceNumber) === sentenceNumber;
        } catch {
          return false;
        }
      });
      if (alreadyDecided) {
        const error = new Error("A review decision has already been recorded for this sentence. Create a new evaluation if you need to review it again.");
        error.statusCode = 409;
        throw error;
      }
      return recordAuditEvent({
        actorUserId: req.user.id,
        action: "KNOWLEDGE_ANSWER_GROUNDING_DECISION_RECORDED",
        entityType: "KNOWLEDGE_ANSWER",
        entityId: String(evaluationAuditId),
        metadata: { evaluationAuditId, sentenceNumber, decision, note: note || null },
      });
    }).immediate();

    return res.status(201).json({
      success: true,
      message: "Grounding review decision recorded in the audit log.",
      data: { decisionAuditId, evaluationAuditId, sentenceNumber, decision },
    });
  } catch (error) {
    if (error.statusCode === 409) return res.status(409).json({ success: false, message: error.message });
    return next(error);
  }
});

router.post("/knowledge/answer-grounding/decisions/revise", requirePermission("ai.providers.manage"), (req, res, next) => {
  try {
    const evaluationAuditId = Number(req.body?.evaluationAuditId);
    const sentenceNumber = Number(req.body?.sentenceNumber);
    const previousDecisionAuditId = Number(req.body?.previousDecisionAuditId);
    const decision = typeof req.body?.decision === "string" ? req.body.decision : "";
    const note = typeof req.body?.note === "string" ? req.body.note.trim() : "";
    if (!Number.isSafeInteger(evaluationAuditId) || evaluationAuditId < 1 ||
        !Number.isSafeInteger(sentenceNumber) || sentenceNumber < 1 ||
        !Number.isSafeInteger(previousDecisionAuditId) || previousDecisionAuditId < 1 ||
        !["APPROVED", "FLAGGED", "CORRECTION_REQUESTED"].includes(decision) || note.length > 500) {
      return res.status(400).json({ success: false, message: "Provide valid evaluation, sentence, previous decision, new decision, and a note up to 500 characters." });
    }

    const evaluation = db.prepare("SELECT id, metadata_json FROM audit_logs WHERE id = ? AND action = ? AND entity_type = ?").get(
      evaluationAuditId, "KNOWLEDGE_ANSWER_GROUNDING_EVALUATED", "KNOWLEDGE_ANSWER"
    );
    if (!evaluation) return res.status(404).json({ success: false, message: "Grounding evaluation record was not found." });
    let evaluationMetadata = {};
    try { evaluationMetadata = JSON.parse(evaluation.metadata_json || "{}"); } catch { evaluationMetadata = {}; }
    if (!Number.isSafeInteger(evaluationMetadata.sentenceCount) || sentenceNumber > evaluationMetadata.sentenceCount) {
      return res.status(400).json({ success: false, message: "Sentence number is outside the selected evaluation." });
    }

    const revised = db.transaction(() => {
      const rows = db.prepare("SELECT id, action, metadata_json FROM audit_logs WHERE entity_type = ? AND entity_id = ? AND action IN (?, ?) ORDER BY id DESC").all(
        "KNOWLEDGE_ANSWER", String(evaluationAuditId),
        "KNOWLEDGE_ANSWER_GROUNDING_DECISION_RECORDED", "KNOWLEDGE_ANSWER_GROUNDING_DECISION_REVISED"
      );
      const history = rows.map((row) => {
        try { return { ...row, metadata: JSON.parse(row.metadata_json || "{}") }; } catch { return { ...row, metadata: {} }; }
      }).filter((row) => Number(row.metadata.evaluationAuditId) === evaluationAuditId && Number(row.metadata.sentenceNumber) === sentenceNumber);
      const latest = history[0];
      if (!latest) {
        const error = new Error("No existing decision was found for this sentence. Record an initial decision first.");
        error.statusCode = 404;
        throw error;
      }
      if (Number(latest.id) !== previousDecisionAuditId) {
        const error = new Error("The decision has changed since it was loaded. Refresh the audit history and try again.");
        error.statusCode = 409;
        throw error;
      }
      if (latest.metadata.decision === decision) {
        const error = new Error("The new decision must be different from the current decision.");
        error.statusCode = 400;
        throw error;
      }
      const revisionAuditId = recordAuditEvent({
        actorUserId: req.user.id,
        action: "KNOWLEDGE_ANSWER_GROUNDING_DECISION_REVISED",
        entityType: "KNOWLEDGE_ANSWER",
        entityId: String(evaluationAuditId),
        metadata: { evaluationAuditId, sentenceNumber, previousDecisionAuditId: latest.id, previousDecision: latest.metadata.decision, decision, note: note || null },
      });
      return { revisionAuditId, previousDecision: latest.metadata.decision };
    }).immediate();

    return res.status(201).json({
      success: true,
      message: "Grounding review decision revision recorded. Previous audit history remains unchanged.",
      data: { revisionAuditId: revised.revisionAuditId, evaluationAuditId, sentenceNumber, previousDecision: revised.previousDecision, decision },
    });
  } catch (error) {
    if ([400, 404, 409].includes(error.statusCode)) return res.status(error.statusCode).json({ success: false, message: error.message });
    return next(error);
  }
});

router.post("/knowledge/retrieval/evaluate", requirePermission("ai.providers.manage"), async (req, res, next) => {
  try {
    const cases = req.body?.cases;
    const k = req.body?.k;
    const provider = createGeminiEmbeddingProvider();
    if (provider && req.body?.confirmExternalEmbedding !== true) {
      return res.status(400).json({
        success: false,
        message: "Explicit confirmation is required before sending evaluation queries to the configured embedding provider.",
      });
    }
    const result = await evaluateKnowledgeRetrieval(cases, async (query, limit) => {
      const keywordMatches = retrievePublishedKnowledge(db, query, limit);
      let semanticMatches = [];
      if (provider) {
        try {
          semanticMatches = await retrieveSemanticPublishedKnowledge(db, query, provider, limit);
        } catch (error) {
          console.warn("Semantic retrieval evaluation unavailable; using keyword retrieval:", {
            name: error?.name || "Error",
          });
        }
      }
      return mergeKnowledgeMatches(keywordMatches, semanticMatches, limit);
    }, k);
    recordAuditEvent({
      actorUserId: req.user.id,
      action: "KNOWLEDGE_RETRIEVAL_EVALUATED",
      entityType: "KNOWLEDGE_RETRIEVAL",
      metadata: { caseCount: result.caseCount, k: result.k, metrics: result.metrics },
    });
    return res.status(200).json({
      success: true,
      message: "Published knowledge retrieval evaluation completed.",
      data: result,
    });
  } catch (error) {
    if (error.statusCode === 400) return res.status(400).json({ success: false, message: error.message });
    return next(error);
  }
});

router.post("/knowledge/embeddings/rebuild", requirePermission("ai.providers.manage"), async (req, res, next) => {
  try {
    const provider = createGeminiEmbeddingProvider();
    if (!provider) {
      return res.status(503).json({
        success: false,
        message: "Enable KNOWLEDGE_EMBEDDINGS_ENABLED=true and configure GEMINI_API_KEY before rebuilding semantic knowledge embeddings.",
      });
    }
    const result = await rebuildPublishedKnowledgeEmbeddings(db, provider);
    recordAuditEvent({
      actorUserId: req.user.id,
      action: "KNOWLEDGE_EMBEDDINGS_REBUILT",
      entityType: "KNOWLEDGE_EMBEDDINGS",
      entityId: provider.model,
      metadata: { indexed: result.indexed, documents: result.documents, provider: provider.provider, model: provider.model },
    });
    return res.status(200).json({
      success: true,
      message: "Published knowledge embedding rebuild completed.",
      data: { ...result, provider: provider.provider, model: provider.model, dimensions: provider.dimensions },
    });
  } catch (error) {
    if (error.statusCode === 400) return res.status(400).json({ success: false, message: error.message });
    return next(error);
  }
});

router.get("/knowledge/search", requirePermission("ai.providers.manage"), (req, res, next) => {
  try {
    const results = searchPublishedKnowledge(db, req.query.q, Number(req.query.limit || 10));
    return res.status(200).json({ success: true, data: results });
  } catch (error) { if (error.statusCode === 400) return res.status(400).json({ success: false, message: error.message }); return next(error); }
});

// Individual scan and explicit live chat verification for supported hosted setups.
router.post("/provider-setups/:providerId/scan", requirePermission("ai.providers.manage"), async (req, res, next) => {
  try {
    const providerId = String(req.params.providerId || "");
    if (!PROVIDER_SETUP_LIVE_TEST_IDS.includes(providerId)) {
      return res.status(404).json({ success: false, message: "Individual setup scanning is not enabled for this provider." });
    }
    const report = await scanProviderSetupById(providerId);
    recordAuditEvent({
      actorUserId: req.user.id,
      action: "AI_PROVIDER_SETUP_SCANNED",
      entityType: "AI_PROVIDER_SETUP",
      entityId: providerId,
      metadata: { codeDetected: report?.status?.codeDetected === true, scanMode: report?.scanMode || "read-only" },
    });
    return res.status(200).json({ success: true, message: "Read-only provider setup scan completed.", data: report });
  } catch (error) { return next(error); }
});

router.post("/provider-setups/:providerId/connection-test", requirePermission("ai.providers.manage"), async (req, res, next) => {
  try {
    const providerId = String(req.params.providerId || "");
    if (!PROVIDER_SETUP_LIVE_TEST_IDS.includes(providerId)) {
      return res.status(404).json({ success: false, message: "Individual live testing is not enabled for this provider." });
    }
    const result = await testProviderSetupConnection({
      providerId,
      apiKey: req.body?.apiKey,
      model: req.body?.model,
    });
    recordAuditEvent({
      actorUserId: req.user.id,
      action: result.success ? "AI_PROVIDER_CONNECTION_TESTED" : "AI_PROVIDER_CONNECTION_TEST_FAILED",
      entityType: "AI_PROVIDER_SETUP",
      entityId: providerId,
      metadata: {
        runningStatus: result.data?.runningStatus || "NOT_REACHABLE",
        model: result.data?.model || null,
        keySource: result.data?.keySource || (req.body?.apiKey ? "temporary_request" : "backend_environment"),
      },
    });
    return res.status(result.status || 200).json({
      success: result.success,
      message: result.message,
      data: result.data || null,
    });
  } catch (error) { return next(error); }
});

export default router;
