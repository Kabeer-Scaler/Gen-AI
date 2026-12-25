import { AppError } from "../utils/errors.js";
import { isValidObjectId, validateProfileBody } from "../utils/validation.js";

export function createProfileController({
  InterviewProfileModel,
  AnswerReviewModel,
  PracticeSetModel,
}) {
  return {
    async createProfile(req, res, next) {
      try {
        const data = validateProfileBody(req.body);
        const profile = await InterviewProfileModel.create(data);
        return res.status(201).json(profile);
      } catch (err) {
        return next(err);
      }
    },

    async listProfiles(_req, res, next) {
      try {
        const profiles = await InterviewProfileModel.find().sort({ createdAt: -1 });
        return res.status(200).json({ profiles });
      } catch (err) {
        return next(err);
      }
    },

    async listProfileReviews(req, res, next) {
      try {
        const { id } = req.params;
        if (!isValidObjectId(id)) {
          throw new AppError(400, "Invalid profile ID format.", "INVALID_PROFILE_ID");
        }
        const profile = await InterviewProfileModel.findById(id);
        if (!profile) {
          throw new AppError(404, "Interview profile not found.", "PROFILE_NOT_FOUND");
        }
        const reviews = await AnswerReviewModel.find({ profileId: id }).sort({
          createdAt: -1,
        });
        return res.status(200).json({ profileId: id, reviews });
      } catch (err) {
        return next(err);
      }
    },

    async listProfilePracticeSets(req, res, next) {
      try {
        const { id } = req.params;
        if (!isValidObjectId(id)) {
          throw new AppError(400, "Invalid profile ID format.", "INVALID_PROFILE_ID");
        }
        const profile = await InterviewProfileModel.findById(id);
        if (!profile) {
          throw new AppError(404, "Interview profile not found.", "PROFILE_NOT_FOUND");
        }
        const practiceSets = await PracticeSetModel.find({ profileId: id }).sort({
          createdAt: -1,
        });
        return res.status(200).json({ profileId: id, practiceSets });
      } catch (err) {
        return next(err);
      }
    },
  };
}
