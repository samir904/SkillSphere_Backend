const express = require("express");
const router = express.Router();
const asyncHandler = require("../utils/asyncHandler");
const { auth } = require("../middleware/auth");
const ctrl = require("../controllers/savedController");

router.get("/", auth, asyncHandler(ctrl.listSaved));
router.post("/:id", auth, asyncHandler(ctrl.saveOpportunity));
router.delete("/:id", auth, asyncHandler(ctrl.unsaveOpportunity));

module.exports = router;
