const express = require("express");
const jwt = require("jsonwebtoken");
const {
    createPaymentRequest,
    listPaymentRequests,
    updatePaymentRequest
} = require("../controllers/paymentRequestController");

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

// Create a new payment/add balance request
router.post("/create", authMiddleware, createPaymentRequest);

// List payment requests (supports status, managerId, requesterId filters)
router.get("/", authMiddleware, listPaymentRequests);

// Approve or reject payment request
router.put("/update", authMiddleware, updatePaymentRequest);

module.exports = router;
