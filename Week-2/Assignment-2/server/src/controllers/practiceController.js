import { AppError } from "../utils/errors.js";
import { validateGenerateBody, validateReviewBody } from "../utils/validation.js";

export function createPracticeController({
  InterviewProfileModel,
  PracticeSetModel,
  AnswerReviewModel,
  interviewService,
}) {
  return {
    async generatePracticeSet(req, res, next) {
      try {
        const { profileId, questionCount, rubricMode } = validateGenerateBody(req.body);

        const profile = await InterviewProfileModel.findById(profileId);
        if (!profile) {
          throw new AppError(404, "Interview profile not found.", "PROFILE_NOT_FOUND");
        }

        const questionsText = await interviewService.generateQuestions({
          profile,
          questionCount,
          rubricMode,
        });

        const practiceSet = await PracticeSetModel.create({
          profileId: profile._id,
          questionCount,
          rubricMode,
          questionsText,
        });

        return res.status(201).json(practiceSet);
      } catch (err) {
        return next(err);
      }
    },

    async reviewAnswer(req, res, next) {
      try {
        const { profileId, question, answer, rubricMode } = validateReviewBody(req.body);

        const profile = await InterviewProfileModel.findById(profileId);
        if (!profile) {
          throw new AppError(404, "Interview profile not found.", "PROFILE_NOT_FOUND");
        }

        const feedback = await interviewService.evaluateAnswer({
          profile,
          question,
          answer,
          rubricMode,
        });

        const review = await AnswerReviewModel.create({
          profileId: profile._id,
          question,
          answer,
          rubricMode,
          feedback,
        });

        return res.status(201).json(review);
      } catch (err) {
        return next(err);
      }
    },
  };
}
