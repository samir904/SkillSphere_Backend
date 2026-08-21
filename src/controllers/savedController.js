// SavedOpportunity controller: bookmark management for the logged-in user
const SavedOpportunity = require("../models/SavedOpportunity");
const Opportunity = require("../models/Opportunity");
const ErrorResponse = require("../utils/errorResponse");

exports.listSaved = async (req, res, next) => {
  try {
    const saved = await SavedOpportunity.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .populate("opportunity");
    res.json({ success: true, saved });
  } catch (err) {
    next(err);
  }
};

exports.saveOpportunity = async (req, res, next) => {
  try {
    const opp = await Opportunity.findById(req.params.id);
    if (!opp) return next(new ErrorResponse("Opportunity not found", 404));

    const existing = await SavedOpportunity.findOne({
      user: req.user.id,
      opportunity: req.params.id,
    });
    if (existing) return res.json({ success: true, saved: existing, alreadySaved: true });

    const saved = await SavedOpportunity.create({
      user: req.user.id,
      opportunity: req.params.id,
      note: req.body.note || "",
    });
    res.status(201).json({ success: true, saved });
  } catch (err) {
    next(err);
  }
};

exports.unsaveOpportunity = async (req, res, next) => {
  try {
    const result = await SavedOpportunity.findOneAndDelete({
      user: req.user.id,
      opportunity: req.params.id,
    });
    if (!result) return next(new ErrorResponse("Not in your saved list", 404));
    res.json({ success: true, message: "Removed from saved" });
  } catch (err) {
    next(err);
  }
};
