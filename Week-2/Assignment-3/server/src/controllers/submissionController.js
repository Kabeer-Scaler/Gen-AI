import { AppError } from "../utils/errors.js";
import {
  isValidObjectId,
  validateSubmissionBody,
} from "../utils/validation.js";

export function createSubmissionController({
  RubricModel,
  SubmissionModel,
  ReviewModel,
  reviewService,
}) {
  return {
    async createSubmission(req, res, next) {
      try {
        const data = validateSubmissionBody(req.body);
        const rubric = await RubricModel.findById(data.rubricId);
        if (!rubric) {
          throw new AppError(404, "Referenced rubric not found.", "RUBRIC_NOT_FOUND");
        }

        const submission = await SubmissionModel.create({
          ...data,
          status: "pending",
        });
        return res.status(201).json(submission);
      } catch (err) {
        return next(err);
      }
    },

    async listSubmissions(_req, res, next) {
      try {
        const submissions = await SubmissionModel.find().sort({ createdAt: -1 });
        return res.status(200).json({ submissions });
      } catch (err) {
        return next(err);
      }
    },

    /**
     * POST /api/submissions/:id/reviews
     * Fetches submission + rubric, generates a draft review, and persists it with status "draft".
     * Never auto-approves or overwrites an existing approved review (supports multi-draft comparison bonus).
     */
    async generateReviewDraft(req, res, next) {
      try {
        const { id } = req.params;
        if (!isValidObjectId(id)) {
          throw new AppError(400, "Invalid submission ID format.", "INVALID_SUBMISSION_ID");
        }

        const submission = await SubmissionModel.findById(id);
        if (!submission) {
          throw new AppError(404, "Submission not found.", "SUBMISSION_NOT_FOUND");
        }

        const rubric = await RubricModel.findById(submission.rubricId);
        if (!rubric) {
          throw new AppError(404, "Rubric for this submission was not found.", "RUBRIC_NOT_FOUND");
        }

        const draftFeedback = await reviewService.generateDraftFeedback({
          rubric,
          submission,
        });

        const review = await ReviewModel.create({
          submissionId: submission._id,
          draftFeedback,
          status: "draft",
        });

        return res.status(201).json(review);
      } catch (err) {
        return next(err);
      }
    },

    async listSubmissionReviews(req, res, next) {
      try {
        const { id } = req.params;
        if (!isValidObjectId(id)) {
          throw new AppError(400, "Invalid submission ID format.", "INVALID_SUBMISSION_ID");
        }

        const submission = await SubmissionModel.findById(id);
        if (!submission) {
          throw new AppError(404, "Submission not found.", "SUBMISSION_NOT_FOUND");
        }

        const reviews = await ReviewModel.find({ submissionId: id }).sort({
          createdAt: -1,
        });
        return res.status(200).json({ submissionId: id, reviews });
      } catch (err) {
        return next(err);
      }
    },
  };
}
