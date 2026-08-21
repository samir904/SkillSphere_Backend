const express = require("express");
const router = express.Router();
const asyncHandler = require("../utils/asyncHandler");
const { auth } = require("../middleware/auth");
const ctrl = require("../controllers/recommendationController");

router.get("/", auth, asyncHandler(ctrl.getRecommendations));
router.get("/history", auth, asyncHandler(ctrl.getSavedRecommendations));

module.exports = router;
