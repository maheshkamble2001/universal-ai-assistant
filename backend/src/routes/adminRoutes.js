
import express from "express";
import { authenticateToken } from "../middleware/authMiddleware.js";
import { requirePermission } from "../middleware/permissionMiddleware.js";
import db from "../config/database.js";
import {
  getPagination,
  getPaginationMetadata,
} from "../utils/pagination.js";
import {
  encryptApiKey,
} from "../utils/aiProviderEncryption.js";
import { testAiProvider } from "../utils/testAiProvider.js";
import { requireMasterAdmin } from "../middleware/requireMasterAdmin.js";

const router = express.Router();

// All routes require authentication.
router.use(authenticateToken, requireMasterAdmin);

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

// User management permission check

router.get(
  "/users",
  requirePermission("users.read"),
  (req, res, next) => {
    try {
      const { page, limit } = getPagination(req.query);

      const search =
        typeof req.query.search === "string"
          ? req.query.search.trim().slice(0, 100)
          : "";

      const role =
        ["admin", "user"].includes(req.query.role)
          ? req.query.role
          : "all";

      const status =
        ["active", "inactive"].includes(req.query.status)
          ? req.query.status
          : "all";

      const conditions = [];
      const params = [];

      if (search) {
        conditions.push(
          "(full_name LIKE ? OR email LIKE ?)"
        );
        const searchValue = `%${search}%`;
        params.push(searchValue, searchValue);
      }

      if (role === "admin") {
        conditions.push(
          "(is_master_admin = 1 OR role_id = 1)"
        );
      } else if (role === "user") {
        conditions.push(
          "(is_master_admin = 0 AND role_id != 1)"
        );
      }

      if (status === "active") {
        conditions.push("is_active = 1");
      } else if (status === "inactive") {
        conditions.push("is_active = 0");
      }

      const whereClause = conditions.length
        ? `WHERE ${conditions.join(" AND ")}`
        : "";

      const countResult = db.prepare(`
        SELECT COUNT(*) AS total
        FROM users
        ${whereClause}
      `).get(...params);

      const totalRecords = countResult.total;
      const totalPages = Math.ceil(totalRecords / limit);
      const currentPage =
        totalPages === 0 ? 1 : Math.min(page, totalPages);
      const offset = (currentPage - 1) * limit;

      const users = db.prepare(`
        SELECT
          id,
          full_name,
          email,
          role_id,
          is_master_admin,
          is_active,
          created_at
        FROM users
        ${whereClause}
        ORDER BY id DESC
        LIMIT ? OFFSET ?
      `).all(...params, limit, offset);

      return res.status(200).json({
        success: true,
        message: "Users retrieved successfully.",
        data: users,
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


// Workspace management permission check
// Workspace management API

router.get(
  "/workspaces",
  requirePermission("workspaces.manage"),
  (req, res, next) => {
    try {
      const { page, limit } = getPagination(req.query);

      const search =
        typeof req.query.search === "string"
          ? req.query.search.trim().slice(0, 100)
          : "";

      const whereClause = search
        ? `WHERE (
            w.name LIKE ?
            OR w.slug LIKE ?
            OR u.full_name LIKE ?
            OR u.email LIKE ?
          )`
        : "";

      const searchValue = `%${search}%`;
      const params = search
        ? [searchValue, searchValue, searchValue, searchValue]
        : [];

      const countResult = db.prepare(`
        SELECT COUNT(*) AS total
        FROM workspaces w
        LEFT JOIN users u ON u.id = w.owner_user_id
        ${whereClause}
      `).get(...params);

      const totalRecords = countResult.total;
      const totalPages = Math.ceil(totalRecords / limit);
      const currentPage =
        totalPages === 0 ? 1 : Math.min(page, totalPages);
      const offset = (currentPage - 1) * limit;

      const workspaces = db.prepare(`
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
        ${whereClause}
        ORDER BY w.id DESC
        LIMIT ? OFFSET ?
      `).all(...params, limit, offset);

      return res.status(200).json({
        success: true,
        message: "Workspaces retrieved successfully.",
        data: workspaces,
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




// Feature management permission check
router.get(
  "/features",
  requirePermission("features.manage"),
  (req, res) => {
    return res.status(200).json({
      success: true,
      message: "Feature management access granted.",
      data: {
        requestedBy: req.user.id,
        permission: "features.manage",
      },
    });
  }
);

// Feature and access request review permission check
router.get(
  "/requests",
  requirePermission("requests.review"),
  (req, res) => {
    return res.status(200).json({
      success: true,
      message: "Request review access granted.",
      data: {
        requestedBy: req.user.id,
        permission: "requests.review",
      },
    });
  }
);

// Audit log permission check
router.get(
  "/audit-logs",
  requirePermission("audit_logs.read"),
  (req, res) => {
    return res.status(200).json({
      success: true,
      message: "Audit log access granted.",
      data: {
        requestedBy: req.user.id,
        permission: "audit_logs.read",
      },
    });
  }
);



export default router;
