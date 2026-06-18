const express = require("express");
const jwt = require("jsonwebtoken");
const {
  createMessNotice,
  getMessNotices,
  markNoticeRead,
} = require("../controllers/noticeController");

const router = express.Router();

const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;
  if (!token) {
    return res.status(401).json({ message: "Token missing" });
  }
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};

router.post("/mess/:messId", authMiddleware, createMessNotice);
router.get("/mess/:messId", authMiddleware, getMessNotices);
router.patch("/:noticeId/read", authMiddleware, markNoticeRead);

module.exports = router;
