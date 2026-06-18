const User = require("../models/user");
const Mess = require("../models/mess");
const MemberTransaction = require("../models/memberTransaction");
const MessReport = require("../models/messReport");
const { getProfileMealSummaryForUser } = require("./messController");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

async function getMemberFinanceSummary(userDoc) {
  const totalDue = Number(userDoc.dueAmount) || 0;
  if (!userDoc.messId) {
    return {
      totalPaid: 0,
      totalDue,
      balance: Math.round((0 - totalDue) * 100) / 100,
      paymentHistory: [],
      dueHistory: [],
    };
  }

  const messId = userDoc.messId;
  const memberId = userDoc._id;

  const paidAgg = await MemberTransaction.aggregate([
    { $match: { messId, memberId, type: "payment" } },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]);
  const totalPaid = Number(paidAgg[0]?.total) || 0;
  const balance = Math.round((totalPaid - totalDue) * 100) / 100;

  const [paymentHistory, dueHistory] = await Promise.all([
    MemberTransaction.find({ messId, memberId, type: "payment" })
      .sort({ createdAt: -1 })
      .limit(25)
      .select("amount note paymentMethod createdAt")
      .lean(),
    MemberTransaction.find({ messId, memberId, type: "due" })
      .sort({ createdAt: -1 })
      .limit(25)
      .select("amount note createdAt")
      .lean(),
  ]);

  return { totalPaid, totalDue, balance, paymentHistory, dueHistory };
}

// ================= SIGNUP =================
exports.signup = async (req, res) => {
    try {
        const { name, email, phone, password } = req.body;

        const exist = await User.findOne({ email });
        if (exist) return res.status(400).json({ message: "Email already registered" });
        const phoneExists = await User.findOne({ phone });
        if (phoneExists) return res.status(400).json({ message: "Phone already registered" });

        const hashed = await bcrypt.hash(password, 10);

        const user = await User.create({
            name, email, phone, password: hashed
        });

        // Create JWT token after signup
        const token = jwt.sign(
            { id: user._id, email: user.email },
            process.env.JWT_SECRET,
            { expiresIn: "7d" }
        );

        return res.status(201).json({
            message: "Signup Successful",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone
            }
        });

    } catch (err) {
        console.error(err);
        if (err?.code === 11000) {
          if (err?.keyPattern?.email) {
            return res.status(400).json({ message: "Email already registered" });
          }
          if (err?.keyPattern?.phone) {
            return res.status(400).json({ message: "Phone already registered" });
          }
          return res.status(400).json({ message: "Duplicate value already exists" });
        }
        res.status(500).json({ message: "Server Error" });
    }
};


// ================= LOGIN =================
exports.login = async (req, res) => {
    const { email, password } = req.body;

    try {
        const user = await User.findOne({ email });
        if (!user) return res.status(400).json({ message: "Invalid credentials" });

        const match = await bcrypt.compare(password, user.password);
        if (!match) return res.status(400).json({ message: "Invalid credentials" });

        // Create JWT token
        const token = jwt.sign(
            { id: user._id, email: user.email },
            process.env.JWT_SECRET,
            { expiresIn: "7d" }
        );

        res.status(200).json({
            message: "Login successful",
            token,
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                messId: user.messId ? user.messId.toString() : null, // make sure it’s a string
                role : user.role
            }
        });

    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server error" });
    }
};

// ================= FORGOT PASSWORD =================
exports.requestPasswordReset = async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!email) {
      return res.status(400).json({ message: "Email is required." });
    }

    const user = await User.findOne({ email });
    // Always return generic success (prevents account enumeration).
    const genericMessage = "If an account exists for this email, a reset link has been generated.";
    if (!user) {
      return res.status(200).json({ success: true, message: genericMessage });
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpiresAt = expiresAt;
    await user.save();

    return res.status(200).json({
      success: true,
      message: genericMessage,
      // TODO: Replace with email delivery integration. Returned for current frontend flow.
      resetToken: rawToken,
      resetExpiresAt: expiresAt,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Server error" });
  }
};

// ================= RESET PASSWORD =================
exports.resetPasswordWithToken = async (req, res) => {
  try {
    const token = String(req.body?.token || "").trim();
    const newPassword = String(req.body?.newPassword || "");

    if (!token || !newPassword) {
      return res.status(400).json({ message: "Token and new password are required." });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters." });
    }

    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpiresAt: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({ message: "Invalid or expired reset token." });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.resetPasswordToken = null;
    user.resetPasswordExpiresAt = null;
    await user.save();

    return res.status(200).json({ success: true, message: "Password reset successful. Please log in." });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Server error" });
  }
};
// exports.logout = async (req, res) => {
//   try {
//     // optional: add token to blacklist (requires DB setup)
//     return res.status(200).json({ message: "Logout successful" });
//   } catch (err) {
//     res.status(500).json({ message: "Server Error" });
//   }
// };

// ================= GET CURRENT USER PROFILE =================
exports.getMyProfile = async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const user = await User.findById(userId).select("-password");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    let messName = null;
    let mealsThisMonth = 0;
    let mealCostThisMonth = 0;
    let avgMealRate = 0;

    let sharedExpense = 0;

    if (user.messId) {
      const mealSummary = await getProfileMealSummaryForUser(user._id, user.messId);
      if (mealSummary) {
        messName = mealSummary.messName;
        mealsThisMonth = mealSummary.mealsThisMonth;
        mealCostThisMonth = mealSummary.mealCostThisMonth;
        avgMealRate = mealSummary.avgMealRate;
      }
      // Recalculate and split current month's expenses
      const messObj = await Mess.findById(user.messId).select("currentMonthExpense members");
      if (messObj) {
        const membersCount = Array.isArray(messObj.members) ? messObj.members.length : 1;
        const totalExpense = Number(messObj.currentMonthExpense) || 0;
        const splitVal = membersCount > 0 ? totalExpense / membersCount : 0;
        sharedExpense = Math.round(splitVal * 100) / 100;
      }
    }

    const finance = await getMemberFinanceSummary(user);

    return res.status(200).json({
      message: "Profile fetched successfully",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        messId: user.messId ? user.messId.toString() : null,
        messName,
        mealsThisMonth,
        mealCostThisMonth,
        avgMealRate,
        sharedExpense,
        dueAmount: finance.totalDue,
        totalPaid: finance.totalPaid,
        totalDue: finance.totalDue,
        balance: finance.balance,
        paymentHistory: finance.paymentHistory,
        dueHistory: finance.dueHistory,
      },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Server error" });
  }
};

// ================= MY SUBMITTED REPORTS (member → manager) =================
exports.listMySubmittedReports = async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const reports = await MessReport.find({ reporterId: userId })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate("messId", "messName")
      .lean();

    const formatted = reports.map((r) => ({
      _id: r._id,
      messName: r.messId?.messName || "Mess",
      messId: r.messId?._id ? r.messId._id.toString() : r.messId?.toString?.() || "",
      reportType: r.reportType,
      subject: r.subject,
      details: r.details,
      contact: r.contact || "",
      status: r.status,
      createdAt: r.createdAt,
    }));

    return res.status(200).json({ success: true, reports: formatted });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Server error" });
  }
};

// ================= UPDATE CURRENT USER PROFILE =================
exports.updateMyProfile = async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const { name, email, password, currentPassword } = req.body;
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (name !== undefined && name !== null) {
      const nextName = String(name).trim();
      if (!nextName) {
        return res.status(400).json({ message: "Name cannot be empty" });
      }
      user.name = nextName;
    }

    if (email !== undefined && email !== null) {
      const nextEmail = String(email).trim().toLowerCase();
      if (!nextEmail) {
        return res.status(400).json({ message: "Email cannot be empty" });
      }
      if (nextEmail !== user.email) {
        const taken = await User.findOne({ email: nextEmail });
        if (taken) {
          return res.status(400).json({ message: "Email already in use" });
        }
        user.email = nextEmail;
      }
    }

    if (password !== undefined && password !== null && String(password).trim() !== "") {
      if (!currentPassword || String(currentPassword).trim() === "") {
        return res.status(400).json({ message: "Current password is required to set a new password" });
      }
      const isCurrentValid = await bcrypt.compare(String(currentPassword), user.password);
      if (!isCurrentValid) {
        return res.status(400).json({ message: "Current password is incorrect" });
      }
      user.password = await bcrypt.hash(String(password), 10);
    }

    await user.save();

    let messName = null;
    if (user.messId) {
      const mess = await Mess.findById(user.messId).select("messName");
      messName = mess?.messName || null;
    }

    return res.status(200).json({
      message: "Profile updated successfully",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        messId: user.messId ? user.messId.toString() : null,
        messName,
      },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Server error" });
  }
};
