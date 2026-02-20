const express = require("express");
const { processOrder } = require("../controllers/controller");

const router = express.Router();

router.post("/process-order", processOrder);

module.exports = router;
