const express = require("express");
const router = express.Router();
const asyncHandler = require("../utils/asyncHandler");
const optionalAuth = require("../middleware/optionalAuth");
const { searchSchema } = require("../validators");
const ctrl = require("../controllers/searchController");

router.post("/", optionalAuth, (req, res, next) => {
  const { error } = searchSchema.validate(req.body);
  if (error) return res.status(400).json({ success: false, error: error.message });
  next();
}, asyncHandler(ctrl.search));

module.exports = router;
