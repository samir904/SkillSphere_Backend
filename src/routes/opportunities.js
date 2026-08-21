const express = require("express");
const router = express.Router();
const asyncHandler = require("../utils/asyncHandler");
const { auth, authorize } = require("../middleware/auth");
const { opportunitySchema } = require("../validators");
const ctrl = require("../controllers/opportunityController");

// Public listing & detail
router.get("/", asyncHandler(ctrl.listOpportunities));
router.get("/:id", asyncHandler(ctrl.getOpportunity));

// Admin-only writes
router.post("/", auth, authorize("admin"), (req, res, next) => {
  const { error } = opportunitySchema.validate(req.body);
  if (error) return res.status(400).json({ success: false, error: error.message });
  next();
}, asyncHandler(ctrl.createOpportunity));

router.put("/:id", auth, authorize("admin"), (req, res, next) => {
  const { error } = opportunitySchema.validate(req.body);
  if (error) return res.status(400).json({ success: false, error: error.message });
  next();
}, asyncHandler(ctrl.updateOpportunity));

router.delete("/:id", auth, authorize("admin"), asyncHandler(ctrl.deleteOpportunity));

module.exports = router;
