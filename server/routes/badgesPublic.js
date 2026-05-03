const express = require("express");
const { BADGES } = require("../utils/badges");

const router = express.Router();

router.get("/", (_req, res) => res.json(BADGES));

module.exports = router;
