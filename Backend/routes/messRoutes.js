const express = require("express");
const jwt = require("jsonwebtoken");
const messController = require("../controllers/messController");

const router = express.Router();

const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.split(" ")[1]
    : null;

  if (!token) {
    return res.status(401).json({ message: "Token missing" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};

// Create a mess
router.post("/create", messController.createMess);

// Join a mess
router.post("/join", messController.joinMess);

// Member reports → routed to the mess's manager (managerId stored on each document)
router.post("/:messId/reports", authMiddleware, messController.submitMessReport);
router.get("/:messId/reports", authMiddleware, messController.getMessReportsForManager);
router.patch("/:messId/reports/:reportId/read", authMiddleware, messController.markMessReportRead);

// Get all messes list
router.get("/list", messController.getAllMesses);

// Get mess details
router.get("/:messId", messController.getMessDetails);
router.get("/:messId/members", messController.getMessMembers);
router.get("/:messId/meal-entries/day", authMiddleware, messController.getMealEntriesForDay);
router.post("/:messId/meal-entries", authMiddleware, messController.submitMealEntry);
router.patch("/:messId/name", authMiddleware, messController.updateMessName);
router.patch("/:messId/monthly-totals", authMiddleware, messController.updateMonthlyTotals);
router.patch("/:messId/members/:memberId/role", authMiddleware, messController.updateMessMemberRole);
router.patch("/:messId/members/:memberId/balance-note", authMiddleware, messController.updateMemberBalanceAndNote);
router.post("/:messId/members/:memberId/transactions", authMiddleware, messController.addMemberTransaction);
router.get("/:messId/members/:memberId/transactions", authMiddleware, messController.getMemberTransactions);
router.delete("/:messId/members/:memberId", authMiddleware, messController.removeMessMember);
router.delete("/:messId", authMiddleware, messController.deleteMess);

// Direct member addition by manager
router.post("/:messId/members", authMiddleware, messController.addMessMemberDirectly);

// Calculate & apply monthly dues
router.post("/:messId/calculate-dues", authMiddleware, messController.calculateAndApplyDues);

module.exports = router;
