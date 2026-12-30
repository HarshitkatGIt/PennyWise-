const dashboardService = require("../services/dashboardService");
const asyncHandler = require("../utils/asyncHandler");

const getDashboard = asyncHandler(async (req, res) => {
  const data = await dashboardService.getDashboard(req.user._id);
  res.json(data);
});

const getMonthlyChart = asyncHandler(async (req, res) => {
  const { year, month } = req.query;
  const data = await dashboardService.getMonthlyChart(
    req.user._id,
    year,
    month
  );
  res.json(data);
});

const getYearlyChart = asyncHandler(async (req, res) => {
  const { year } = req.query;
  const data = await dashboardService.getYearlyChart(req.user._id, year);
  res.json(data);
});

const getCompare = asyncHandler(async (req, res) => {
  const { type, period1, period2 } = req.query;
  const data = await dashboardService.getCompare(
    req.user._id,
    type,
    period1,
    period2
  );
  res.json(data);
});

module.exports = { getDashboard, getMonthlyChart, getYearlyChart, getCompare };
