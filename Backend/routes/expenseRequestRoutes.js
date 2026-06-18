const express = require("express");
const jwt = require("jsonwebtoken");
const {
    createExpenseRequest,
    listExpenseRequests,
    updateExpenseRequest
} = require("../controllers/expenseRequestController");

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

// Create a new expense request
router.post("/create", authMiddleware, createExpenseRequest);

// List expense requests (supports managerId & status query filters)
router.get("/", authMiddleware, listExpenseRequests);

// Approve or reject expense request
router.put("/update", authMiddleware, updateExpenseRequest);

module.exports = router;
