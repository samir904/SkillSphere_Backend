const express = require("express");
const router = express.Router();
const asyncHandler = require("../utils/asyncHandler");
const { auth } = require("../middleware/auth");
const { registerSchema, loginSchema } = require("../validators");
const ctrl = require("../controllers/authController");

router.post("/register", (req, res, next) => {
  const { error } = registerSchema.validate(req.body);
  if (error) return res.status(400).json({ success: false, error: error.message });
  next();
}, asyncHandler(ctrl.register));

router.post("/login", (req, res, next) => {
  const { error } = loginSchema.validate(req.body);
  if (error) return res.status(400).json({ success: false, error: error.message });
  next();
}, asyncHandler(ctrl.login));

router.post("/logout", asyncHandler(ctrl.logout));
router.get("/me", auth, asyncHandler(ctrl.me));

module.exports = router;
