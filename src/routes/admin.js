const express = require("express");
const router = express.Router();
const Joi = require("joi");
const asyncHandler = require("../utils/asyncHandler");
const { auth, authorize } = require("../middleware/auth");
const ctrl = require("../controllers/adminController");

// Recompute embeddings + Qdrant upserts for every opportunity
router.post("/reindex", auth, authorize("admin"), asyncHandler(ctrl.reindexOpportunities));

const roleSchema = Joi.object({
  role: Joi.string().valid("user", "admin").required(),
});

router.get("/users", auth, authorize("admin"), asyncHandler(ctrl.listUsers));

router.put("/users/:id/role", auth, authorize("admin"), (req, res, next) => {
  const { error } = roleSchema.validate(req.body);
  if (error) return res.status(400).json({ success: false, error: error.message });
  next();
}, asyncHandler(ctrl.updateUserRole));

router.get("/stats", auth, authorize("admin"), asyncHandler(ctrl.getStats));

module.exports = router;
