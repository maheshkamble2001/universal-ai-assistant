
import bcrypt from "bcrypt";

import {
  createUser,
  findUserByEmail,
} from "../users/userModel.js";

import {
  signAccessToken,
  verifyAccessToken,
} from "../../utils/jwt.js";

import sequelize from "../../database/config/database.js";
import { AuthSession } from "../../database/models/index.js";

// REGISTER
export async function register(req, res) {
  try {
    const { name, email, password } = req.body ?? {};

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required.",
      });
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2 || cleanName.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Name must be between 2 and 100 characters.",
      });
    }

    if (
      cleanEmail.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    // bcrypt processes up to 72 bytes of password input.
    if (
      password.length < 12 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Password must be at least 12 characters and no more than 72 UTF-8 bytes.",
      });
    }

    const existingUser = await findUserByEmail(cleanEmail);

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    // createUser always assigns the normal USER role.
    // Never accept roleId or isMasterAdmin from public input.
    const result = await createUser({
      name: cleanName,
      email: cleanEmail,
      passwordHash,
    });

    return res.status(201).json({
      success: true,
      message: "Registration successful.",
      data: {
        id: result.id,
        name: cleanName,
        email: cleanEmail,
        role: "user",
      },
    });
  } catch (error) {
    if (
      error.name === "SequelizeUniqueConstraintError" ||
      error.code === "SQLITE_CONSTRAINT_UNIQUE"
    ) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    console.error("Registration failed:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to complete registration.",
    });
  }
}

// LOGIN
export const login = async (req, res) => {
  try {
    const { email, password } = req.body ?? {};

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }

    const user = await findUserByEmail(
      email.trim().toLowerCase()
    );

    // Same error for unknown email and incorrect password.
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (
      typeof user.password_hash !== "string" ||
      !user.password_hash
    ) {
      console.error(
        "Login failed: password hash is missing from user record."
      );

      return res.status(500).json({
        success: false,
        message: "Unable to verify account credentials.",
      });
    }

    const isPasswordValid = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (user.is_active !== 1) {
      return res.status(403).json({
        success: false,
        message: "Your account is inactive.",
      });
    }

    const { accessToken, sessionId } = signAccessToken(user);
    const decodedToken = verifyAccessToken(accessToken);

    if (!decodedToken?.exp || !decodedToken?.sid || !sessionId) {
      throw new Error("Invalid access token or session information.");
    }

    const expiresAt = new Date(
      decodedToken.exp * 1000
    ).toISOString();

    // Create login session using Sequelize.
    await AuthSession.create({
      id: sessionId,
      user_id: user.id,
      is_active: 1,
      created_at: sequelize.literal("CURRENT_TIMESTAMP"),
      expires_at: expiresAt,
      revoked_at: null,
    });

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      data: {
        accessToken,
        tokenType: "Bearer",
        expiresIn: process.env.JWT_EXPIRES_IN || "15m",
        user: {
          id: user.id,
          name: user.full_name,
          email: user.email,
          roleId: user.role_id,
          isMasterAdmin: user.is_master_admin === 1,
        },
      },
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      success: false,
      message: "An error occurred while logging in.",
    });
  }
};

// LOGOUT
export const logout = async (req, res) => {
  try {
    if (!req.user?.sessionId) {
      return res.status(401).json({
        success: false,
        message: "Authentication session is required.",
      });
    }

    const [updatedRows] = await AuthSession.update(
      {
        is_active: 0,
        revoked_at: sequelize.literal("CURRENT_TIMESTAMP"),
      },
      {
        where: {
          id: req.user.sessionId,
          user_id: req.user.id,
          is_active: 1,
        },
      }
    );

    if (updatedRows === 0) {
      return res.status(401).json({
        success: false,
        message: "Session is already invalid or revoked.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Logout successful.",
    });
  } catch (error) {
    console.error("Logout error:", error);

    return res.status(500).json({
      success: false,
      message: "An error occurred while logging out.",
    });
  }
};
