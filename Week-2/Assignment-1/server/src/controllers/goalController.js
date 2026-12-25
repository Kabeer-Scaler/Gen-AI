import { AppError } from "../utils/errors.js";
import {
  isValidObjectId,
  validateGoalPayload,
} from "../utils/planValidation.js";

export function createGoalController({ StudyGoalModel }) {
  return {
    async listGoals(req, res, next) {
      try {
        const goals = await StudyGoalModel.find().sort({ updatedAt: -1 });
        return res.status(200).json({ goals });
      } catch (err) {
        return next(err);
      }
    },

    async getGoal(req, res, next) {
      try {
        const { id } = req.params;
        if (!isValidObjectId(id)) {
          throw new AppError(400, "Invalid goal ID format.", "INVALID_GOAL_ID");
        }
        const goal = await StudyGoalModel.findById(id);
        if (!goal) {
          throw new AppError(404, "Study goal not found.", "GOAL_NOT_FOUND");
        }
        return res.status(200).json({ goal });
      } catch (err) {
        return next(err);
      }
    },

    async createGoal(req, res, next) {
      try {
        const data = validateGoalPayload(req.body, { partial: false });
        const goal = await StudyGoalModel.create(data);
        return res.status(201).json({ goal });
      } catch (err) {
        return next(err);
      }
    },

    async updateGoal(req, res, next) {
      try {
        const { id } = req.params;
        if (!isValidObjectId(id)) {
          throw new AppError(400, "Invalid goal ID format.", "INVALID_GOAL_ID");
        }
        const updates = validateGoalPayload(req.body, { partial: true });
        const goal = await StudyGoalModel.findByIdAndUpdate(id, updates, {
          new: true,
          runValidators: true,
        });
        if (!goal) {
          throw new AppError(404, "Study goal not found.", "GOAL_NOT_FOUND");
        }
        return res.status(200).json({ goal });
      } catch (err) {
        return next(err);
      }
    },
  };
}
