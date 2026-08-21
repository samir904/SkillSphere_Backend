const express = require("express");
const router = express.Router();
const asyncHandler = require("../utils/asyncHandler");
const { auth } = require("../middleware/auth");
const { profileSchema } = require("../validators");
const ctrl = require("../controllers/profileController");

router.get("/", auth, asyncHandler(ctrl.getProfile));
router.put("/", auth, (req, res, next) => {
  const { error } = profileSchema.validate(req.body);
  if (error) return res.status(400).json({ success: false, error: error.message });
  next();
}, asyncHandler(ctrl.upsertProfile));

module.exports = router;
