const express = require("express");
const jwt = require("jsonwebtoken");
const {
  signup,
  login,
  getMyProfile,
  updateMyProfile,
  listMySubmittedReports,
  requestPasswordReset,
  resetPasswordWithToken,
} = require("../controllers/userController");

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

router.post("/signup", signup);
router.post("/login",login);
router.post("/forgot-password", requestPasswordReset);
router.post("/reset-password", resetPasswordWithToken);
router.get("/me", authMiddleware, getMyProfile);
router.get("/me/submitted-reports", authMiddleware, listMySubmittedReports);
router.patch("/me", authMiddleware, updateMyProfile);
// router.post("/logout",logout);

// Optional logout route (for client-side token removal)
router.post("/logout", (req, res) => {
  // For JWT, logout is handled client-side by deleting the token
  return res.json({ message: "Logged out successfully" });
});
module.exports = router;
