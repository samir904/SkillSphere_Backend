// Admin controller: maintenance operations
const mongoose = require("mongoose");
const Opportunity = require("../models/Opportunity");
const Recommendation = require("../models/Recommendation");
const SearchCache = require("../models/searchCache.model");
const User = require("../models/User");
const ErrorResponse = require("../utils/errorResponse");
const vectorService = require("../services/vectorService");

// POST /api/admin/reindex - recompute embeddings & vector-store upserts for all
exports.reindexOpportunities = async (req, res, next) => {
  try {
    const opportunities = await Opportunity.find({});
    let indexed = 0;
    let skipped = 0;
    for (const opportunity of opportunities) {
      const vector = await vectorService.embedOpportunity(opportunity, { force: true });
      if (vector) indexed += 1;
      else skipped += 1;
    }
    res.json({ success: true, indexed, skipped });
  } catch (err) {
    next(err);
  }
};

// GET /api/admin/users - paginated directory with optional name/email search
exports.listUsers = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));

    const filter = {};
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    if (search) {
      const safe = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const rx = new RegExp(safe, "i");
      filter.$or = [{ name: rx }, { email: rx }];
    }

    const total = await User.countDocuments(filter);
    const users = await User.find(filter)
      .select("_id name email role isActive emailVerified lastLogin createdAt")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    res.json({
      success: true,
      data: { users, total, page, pages: Math.ceil(total / limit), count: users.length },
    });
  } catch (err) {
    next(err);
  }
};

// PUT /api/admin/users/:id/role - change a user's role (never your own)
exports.updateUserRole = async (req, res, next) => {
  try {
    const targetId = req.params.id;
    if (!mongoose.isValidObjectId(targetId)) {
      return next(new ErrorResponse("Invalid user id", 400));
    }
    if (String(req.user.id) === String(targetId)) {
      return next(new ErrorResponse("cannot change your own role", 400));
    }

    const user = await User.findByIdAndUpdate(targetId, { $set: { role: req.body.role } }, { new: true });
    if (!user) {
      return next(new ErrorResponse("User not found", 404));
    }
    res.json({ success: true, data: { _id: user._id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    next(err);
  }
};

// GET /api/admin/stats - platform-wide document counts
exports.getStats = async (req, res, next) => {
  try {
    const [users, opportunities, opportunitiesActive, recommendations, cachedSearches] =
      await Promise.all([
        User.countDocuments({}),
        Opportunity.countDocuments({}),
        Opportunity.countDocuments({ status: "active" }),
        Recommendation.countDocuments({}),
        SearchCache.countDocuments({}),
      ]);
    res.json({ success: true, data: { users, opportunities, opportunitiesActive, recommendations, cachedSearches } });
  } catch (err) {
    next(err);
  }
};
