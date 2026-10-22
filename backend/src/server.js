
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import db from "./config/database.js";
import cryptoRoutes from "./routes/cryptoRoutes.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json({ limit: "1mb" }));

// Health check API
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Universal AI Assistant API is running",
    timestamp: new Date().toISOString(),
  });
});

// Crypto session API
app.use("/api/crypto", cryptoRoutes);

// Start server
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
