
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import rateLimit from "express-rate-limit";

import "./config/database.js";
import "./config/initDatabase.js";
import "./models/userModel.js";

import cryptoRoutes from "./routes/cryptoRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import authorizationTestRoutes from "./routes/authorizationTestRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json({ limit: "100kb" }));

// Rate limiter for crypto session creation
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

// Health check API
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Universal AI Assistant API is running",
    timestamp: new Date().toISOString(),
  });
});

// Global error handler
app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  if (err?.type === "entity.too.large" || err?.status === 413) {
    return res.status(413).json({
      success: false,
      message: "Request body is too large.",
    });
  }

  console.error("Express middleware error:", {
    name: err?.name,
    message: err?.message,
  });

  return res.status(err?.status || 500).json({
    success: false,
    message:
      err?.status && err.status < 500
        ? "Invalid request."
        : "Internal server error.",
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
