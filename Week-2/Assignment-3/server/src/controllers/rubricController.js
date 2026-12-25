import { validateRubricBody } from "../utils/validation.js";

export function createRubricController({ RubricModel }) {
  return {
    async createRubric(req, res, next) {
      try {
        const data = validateRubricBody(req.body);
        const rubric = await RubricModel.create(data);
        return res.status(201).json(rubric);
      } catch (err) {
        return next(err);
      }
    },

    async listRubrics(_req, res, next) {
      try {
        const rubrics = await RubricModel.find().sort({ createdAt: -1 });
        return res.status(200).json({ rubrics });
      } catch (err) {
        return next(err);
      }
    },
  };
}
