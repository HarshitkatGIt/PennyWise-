const { Router } = require("express");
const dashboardController = require("../controllers/dashboardController");
const auth = require("../middleware/auth");

const router = Router();

router.use(auth);

router.get("/", dashboardController.getDashboard);
router.get("/monthly-chart", dashboardController.getMonthlyChart);
router.get("/yearly-chart", dashboardController.getYearlyChart);
router.get("/compare", dashboardController.getCompare);

module.exports = router;
