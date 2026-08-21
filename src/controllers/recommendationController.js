// Recommendation controller: generate content-based matches for the logged-in user
const Profile = require("../models/Profile");
const Opportunity = require("../models/Opportunity");
const Recommendation = require("../models/Recommendation");
const ErrorResponse = require("../utils/errorResponse");
const { scoreOpportunity } = require("../services/recommender");

exports.getRecommendations = async (req, res, next) => {
  try {
    const profile = await Profile.findOne({ user: req.user.id });
    if (!profile) {
      return next(new ErrorResponse("Please complete your profile first", 400));
    }

    const limit = parseInt(req.query.limit, 10) || 10;
    const opportunities = await Opportunity.find({ status: "active" });

    const scored = opportunities
      .map((opp) => {
        const { score, reason } = scoreOpportunity(profile, opp.toObject());
        return { opportunity: opp, score, reason };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    // Persist matches (ignore duplicate-key errors so this is idempotent)
    for (const item of scored) {
      try {
        await Recommendation.create({
          user: req.user.id,
          opportunity: item.opportunity._id,
          score: item.score,
          reason: item.reason,
        });
      } catch (e) {
        if (e.code !== 11000) throw e;
      }
    }

    res.json({
      success: true,
      count: scored.length,
      recommendations: scored.map((item) => ({
        ...item.opportunity.toObject(),
        matchScore: item.score,
        reason: item.reason,
      })),
    });
  } catch (err) {
    next(err);
  }
};

// List previously persisted recommendations for the user
exports.getSavedRecommendations = async (req, res, next) => {
  try {
    const recs = await Recommendation.find({ user: req.user.id })
      .sort({ score: -1 })
      .populate("opportunity");
    res.json({ success: true, recommendations: recs });
  } catch (err) {
    next(err);
  }
};
