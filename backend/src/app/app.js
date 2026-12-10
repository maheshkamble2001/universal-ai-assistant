
import express from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";

import cryptoRoutes from "../modules/crypto/cryptoRoutes.js";
import authRoutes from "../modules/auth/authRoutes.js";
import authorizationTestRoutes from "../modules/admin/authorizationTestRoutes.js";
import adminRoutes from "../modules/admin/adminRoutes.js";
import aiRoutes from "../modules/ai/aiRoutes.js";
import approvalRoutes from "../modules/approvals/approvalRoutes.js";
import userSettingsRoutes from "../modules/user-settings/userSettingsRoutes.js";
import managementUtilitiesRoutes from "../modules/utilities/managementUtilitiesRoutes.js";
import aiUtilitiesRoutes from "../modules/utilities/aiUtilitiesRoutes.js";
import providerRegistryRoutes from "../modules/provider-registry/providerRegistryRoutes.js";
import storageRoutes from "../modules/storage/storageRoutes.js";
import databaseProviderRoutes from "../modules/database-providers/databaseProviderRoutes.js";
import databaseMigrationRoutes from "../modules/database-providers/databaseMigrationRoutes.js";

import { notFoundMiddleware } from "../middleware/notFoundMiddleware.js";
import { errorMiddleware } from "../middleware/errorMiddleware.js";
import { requestContextMiddleware } from "../middleware/requestContextMiddleware.js";
import { createTransportEncryptionMiddleware } from "../middleware/transportEncryptionMiddleware.js";

const app = express();

// Common middleware
app.use(requestContextMiddleware);
app.use(cors());

const transportEncryption = createTransportEncryptionMiddleware({
  enabled: process.env.ENCRYPTION_ENABLED === "true",
});
app.use("/api", transportEncryption.responseMiddleware);
app.use(express.json({ limit: "2mb" }));
app.use("/api", transportEncryption.requestMiddleware);

// Crypto session rate limiter
const cryptoSessionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many crypto session requests. Please try again later.",
  },
});

app.use("/api/crypto/session", cryptoSessionLimiter);

// API routes
app.use("/api/crypto", cryptoRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/test/authorization", authorizationTestRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/approvals", approvalRoutes);
app.use("/api/user-settings", userSettingsRoutes);
app.use("/api/management-utilities", managementUtilitiesRoutes);
app.use("/api/ai-utilities", aiUtilitiesRoutes);
app.use("/api/provider-registry", providerRegistryRoutes);
app.use("/api/storage", storageRoutes);
app.use("/api/database-providers", databaseProviderRoutes);
app.use("/api/database-migration", databaseMigrationRoutes);

// Health check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Universal AI Assistant API is running",
    encryptionEnabled: transportEncryption.enabled,
    timestamp: new Date().toISOString(),
  });
});

// Handle unknown routes
app.use(notFoundMiddleware);

// Centralized error handler (must be last)
app.use(errorMiddleware);

export default app;
