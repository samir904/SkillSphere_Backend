// Profile controller: get/update the current user's profile (one per user)
const Profile = require("../models/Profile");
const ErrorResponse = require("../utils/errorResponse");
const vectorService = require("../services/vectorService");

exports.getProfile = async (req, res, next) => {
  try {
    let profile = await Profile.findOne({ user: req.user.id });
    if (!profile) profile = { user: req.user.id, skills: [], interests: [] };
    res.json({ success: true, profile });
  } catch (err) {
    next(err);
  }
};

exports.upsertProfile = async (req, res, next) => {
  try {
    const data = { ...req.body, user: req.user.id };
    const profile = await Profile.findOneAndUpdate({ user: req.user.id }, data, {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    });
    // Fire-and-forget embedding refresh
    vectorService.embedProfile(profile).catch(() => {});
    res.json({ success: true, profile });
  } catch (err) {
    if (err.code === 11000) {
      return next(new ErrorResponse("Profile already exists", 409));
    }
    next(err);
  }
};
