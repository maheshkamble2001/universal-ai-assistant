import express from "express";

import authMiddleware from "../../middleware/authMiddleware.js";
import { requireMasterAdmin } from "../../middleware/requireMasterAdmin.js";
import { BadRequestError } from "../../core/errors/AppError.js";
import {
  submitApprovalRequest,
  getApprovalRequest,
  getApprovalRequests,
  getApprovalRequestEvents,
  decideApprovalRequest,
} from "./services/approvalService.js";
import {
  createApprovalSchema,
  decideApprovalSchema,
  approvalListQuerySchema,
  parseApprovalPayload,
} from "./approvalValidators.js";

const router = express.Router();

router.use(authMiddleware);

router.get("/", async (req, res, next) => {
  try {
    const parsed = parseApprovalPayload(approvalListQuerySchema, req.query);

    if (!parsed.success) {
      throw new BadRequestError("Invalid approval list query.", parsed.details);
    }

    const result = await getApprovalRequests({
      requester: req.user,
      ...parsed.data,
    });

    return res.status(200).json({
      success: true,
      message: "Approval requests retrieved successfully.",
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const parsed = parseApprovalPayload(createApprovalSchema, req.body);

    if (!parsed.success) {
      throw new BadRequestError("Invalid approval request.", parsed.details);
    }

    const request = await submitApprovalRequest(parsed.data, req.user);

    return res.status(201).json({
      success: true,
      message: "Approval request submitted for Master Admin review.",
      data: request,
    });
  } catch (error) {
    return next(error);
  }
});

router.get("/:id/events", async (req, res, next) => {
  try {
    const events = await getApprovalRequestEvents(req.params.id, req.user);

    return res.status(200).json({
      success: true,
      message: "Approval events retrieved successfully.",
      data: events,
    });
  } catch (error) {
    return next(error);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const request = await getApprovalRequest(req.params.id, req.user);

    return res.status(200).json({
      success: true,
      message: "Approval request retrieved successfully.",
      data: request,
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/:id/decision", requireMasterAdmin, async (req, res, next) => {
  try {
    const parsed = parseApprovalPayload(decideApprovalSchema, req.body);

    if (!parsed.success) {
      throw new BadRequestError("Invalid approval decision.", parsed.details);
    }

    const request = await decideApprovalRequest(req.params.id, parsed.data, req.user);

    return res.status(200).json({
      success: true,
      message: parsed.data.decision === "APPROVE"
        ? "Approval request approved successfully."
        : "Approval request rejected successfully.",
      data: request,
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
