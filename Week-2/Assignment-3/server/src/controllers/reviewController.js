import { AppError } from "../utils/errors.js";
import { isValidObjectId, validateApproveBody } from "../utils/validation.js";

export function createReviewController({ ReviewModel, SubmissionModel }) {
  return {
    /**
     * PATCH /api/reviews/:id/approve
     * Explicit instructor approval: saves finalFeedback separately from draftFeedback,
     * transitions review to "approved" (rejects repeat approval with 409),
     * and transitions parent submission status to "reviewed".
     */
    async approveReview(req, res, next) {
      try {
        const { id } = req.params;
        if (!isValidObjectId(id)) {
          throw new AppError(400, "Invalid review ID format.", "INVALID_REVIEW_ID");
        }

        const { finalFeedback } = validateApproveBody(req.body);

        const review = await ReviewModel.findById(id);
        if (!review) {
          throw new AppError(404, "Review not found.", "REVIEW_NOT_FOUND");
        }

        if (review.status === "approved") {
          throw new AppError(
            409,
            "This review has already been approved and cannot be approved again.",
            "ALREADY_APPROVED"
          );
        }

        const approvedReview = await ReviewModel.findByIdAndUpdate(
          id,
          {
            finalFeedback,
            status: "approved",
            approvedAt: new Date(),
          },
          { new: true, runValidators: true }
        );

        await SubmissionModel.findByIdAndUpdate(
          review.submissionId,
          { status: "reviewed" },
          { new: true }
        );

        return res.status(200).json(approvedReview);
      } catch (err) {
        return next(err);
      }
    },
  };
}
