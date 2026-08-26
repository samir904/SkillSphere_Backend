// Opportunity controller: CRUD + listing with filters
const Opportunity = require("../models/Opportunity");
const ErrorResponse = require("../utils/errorResponse");
const vectorService = require("../services/vectorService");

// GET /api/opportunities?type=&domain=&location=&remote=&search=&page=&limit=
exports.listOpportunities = async (req, res, next) => {
  try {
    const { type, domain, location, remote, search, page = 1, limit = 20 } = req.query;
    const filter = { status: "active" };

    if (type) filter.type = type;
    if (domain) filter.domain = new RegExp(domain, "i");
    if (location) filter.location = new RegExp(location, "i");
    if (remote === "true") filter.remote = true;

    if (search) {
      filter.$text = { $search: search };
    }

    const skip = (Math.max(1, parseInt(page, 10)) - 1) * parseInt(limit, 10);
    const query = Opportunity.find(filter).sort({ createdAt: -1 }).skip(skip).limit(parseInt(limit, 10));
    if (search) query.select({ score: { $meta: "textScore" } }).sort({ score: { $meta: "textScore" } });

    const [items, total] = await Promise.all([
      query,
      Opportunity.countDocuments(filter),
    ]);

    res.json({
      success: true,
      count: items.length,
      total,
      page: parseInt(page, 10),
      pages: Math.ceil(total / parseInt(limit, 10)) || 1,
      opportunities: items,
    });
  } catch (err) {
    next(err);
  }
};

exports.getOpportunity = async (req, res, next) => {
  try {
    const opportunity = await Opportunity.findById(req.params.id);
    if (!opportunity) return next(new ErrorResponse("Opportunity not found", 404));
    res.json({ success: true, opportunity });
  } catch (err) {
    next(err);
  }
};

exports.createOpportunity = async (req, res, next) => {
  try {
    const opportunity = await Opportunity.create(req.body);
    // Fire-and-forget embedding + vector upsert
    vectorService.embedOpportunity(opportunity).catch(() => {});
    res.status(201).json({ success: true, opportunity });
  } catch (err) {
    next(err);
  }
};

exports.updateOpportunity = async (req, res, next) => {
  try {
    const opportunity = await Opportunity.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!opportunity) return next(new ErrorResponse("Opportunity not found", 404));
    // Re-embed in the background since the content changed
    vectorService.embedOpportunity(opportunity, { force: true }).catch(() => {});
    res.json({ success: true, opportunity });
  } catch (err) {
    next(err);
  }
};

exports.deleteOpportunity = async (req, res, next) => {
  try {
    const opportunity = await Opportunity.findByIdAndDelete(req.params.id);
    if (!opportunity) return next(new ErrorResponse("Opportunity not found", 404));
    res.json({ success: true, message: "Deleted" });
  } catch (err) {
    next(err);
  }
};
