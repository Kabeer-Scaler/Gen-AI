import crypto from "node:crypto";
import { AppError } from "../utils/errors.js";
import {
  calculateStudySchedule,
  isValidObjectId,
  validateConfirmBody,
  validatePreviewBody,
} from "../utils/planValidation.js";

function toIsoVersion(dateValue) {
  const d = dateValue instanceof Date ? dateValue : new Date(dateValue);
  return d.toISOString();
}

export function createPlanController({
  StudyGoalModel,
  StudyPlanModel,
  plannerService,
  nowProvider = () => new Date(),
}) {
  return {
    async listPlans(req, res, next) {
      try {
        const filter = {};
        if (req.query.goalId) {
          if (!isValidObjectId(req.query.goalId)) {
            throw new AppError(400, "Invalid goalId query parameter.", "INVALID_GOAL_ID");
          }
          filter.goalId = req.query.goalId;
        }
        const plans = await StudyPlanModel.find(filter).sort({ createdAt: -1 });
        return res.status(200).json({ plans });
      } catch (err) {
        return next(err);
      }
    },

    /**
     * POST /api/plans/preview
     * Fetches the saved goal from MongoDB, computes inclusive UTC days and time budget,
     * invokes the AI planner WITHOUT writing to MongoDB, and returns a preview + goalVersion.
     */
    async previewPlan(req, res, next) {
      try {
        const { goalId } = validatePreviewBody(req.body);

        const goal = await StudyGoalModel.findById(goalId);
        if (!goal) {
          throw new AppError(404, "Study goal not found.", "GOAL_NOT_FOUND");
        }

        const schedule = calculateStudySchedule(
          goal.deadline,
          goal.hoursPerDay,
          nowProvider()
        );

        const generatedPlan = await plannerService.generateStudyPlan({
          goal,
          schedule,
        });

        const goalVersion = toIsoVersion(goal.updatedAt);
        const previewId = crypto.randomUUID();

        return res.status(200).json({
          goalId: String(goal._id),
          days: schedule.days,
          availableHours: schedule.availableHours,
          goalVersion,
          previewId,
          generatedPlan,
        });
      } catch (err) {
        return next(err);
      }
    },

    /**
     * POST /api/plans/confirm
     * Validates student-approved editable draft, revalidates goal version & deadline,
     * prevents duplicate saves via idempotency key (bonus), and persists WITHOUT calling Gemini.
     */
    async confirmPlan(req, res, next) {
      try {
        const { goalId, goalVersion, generatedPlan, previewId } =
          validateConfirmBody(req.body);

        const idempotencyKey =
          (typeof req.get === "function" && req.get("Idempotency-Key")?.trim()) ||
          previewId ||
          null;

        const goal = await StudyGoalModel.findById(goalId);
        if (!goal) {
          throw new AppError(404, "Study goal not found.", "GOAL_NOT_FOUND");
        }

        const currentVersion = toIsoVersion(goal.updatedAt);
        if (currentVersion !== goalVersion) {
          throw new AppError(
            409,
            "This study goal was modified after your preview was generated. Please generate a fresh preview before confirming.",
            "STALE_PREVIEW"
          );
        }

        // Revalidate date and hours constraints at confirmation time
        const schedule = calculateStudySchedule(
          goal.deadline,
          goal.hoursPerDay,
          nowProvider()
        );

        // Bonus: idempotency guard against accidental duplicate confirmation
        if (idempotencyKey) {
          const existing = await StudyPlanModel.findOne({ idempotencyKey });
          if (existing) {
            throw new AppError(
              409,
              "This preview has already been confirmed and saved.",
              "DUPLICATE_CONFIRMATION"
            );
          }
        }

        const planDoc = {
          goalId: goal._id,
          generatedPlan,
          source: "ai",
          days: schedule.days,
          availableHours: schedule.availableHours,
          goalVersion: currentVersion,
          ...(idempotencyKey ? { idempotencyKey } : {}),
        };

        const savedPlan = await StudyPlanModel.create(planDoc);
        return res.status(201).json(savedPlan);
      } catch (err) {
        if (err?.code === 11000 && err?.keyPattern?.idempotencyKey) {
          return next(
            new AppError(
              409,
              "This preview has already been confirmed and saved.",
              "DUPLICATE_CONFIRMATION"
            )
          );
        }
        return next(err);
      }
    },
  };
}
