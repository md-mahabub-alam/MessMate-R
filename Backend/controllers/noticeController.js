const Mess = require("../models/mess");
const User = require("../models/user");
const MessNotice = require("../models/messNotice");

const asDateOrNull = (value) => {
  if (!value) return null;
  const dt = new Date(value);
  return Number.isNaN(dt.getTime()) ? null : dt;
};

exports.createMessNotice = async (req, res) => {
  try {
    const authUserId = req.user?.id;
    const { messId } = req.params;
    const { title, content, priority, expiresAt } = req.body;
    if (!authUserId) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }

    const mess = await Mess.findById(messId).select("managerId");
    if (!mess) {
      return res.status(404).json({ success: false, message: "Mess not found." });
    }
    if (String(mess.managerId) !== String(authUserId)) {
      return res.status(403).json({ success: false, message: "Only the mess manager can post notices." });
    }

    const cleanTitle = String(title || "").trim();
    const cleanContent = String(content || "").trim();
    if (!cleanTitle || !cleanContent) {
      return res.status(400).json({ success: false, message: "Title and content are required." });
    }

    const nextPriority = ["normal", "important", "urgent"].includes(priority) ? priority : "normal";
    const parsedExpiry = asDateOrNull(expiresAt);

    const notice = await MessNotice.create({
      messId,
      title: cleanTitle.slice(0, 240),
      content: cleanContent.slice(0, 8000),
      priority: nextPriority,
      expiresAt: parsedExpiry,
      createdBy: authUserId,
    });

    return res.status(201).json({
      success: true,
      message: "Notice published successfully.",
      notice: {
        _id: notice._id,
        title: notice.title,
        content: notice.content,
        priority: notice.priority,
        expiresAt: notice.expiresAt,
        createdAt: notice.createdAt,
      },
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: "Failed to publish notice.", error: error.message });
  }
};

exports.getMessNotices = async (req, res) => {
  try {
    const authUserId = req.user?.id;
    const { messId } = req.params;
    if (!authUserId) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }

    const member = await User.findById(authUserId).select("messId role");
    if (!member || !member.messId || String(member.messId) !== String(messId)) {
      return res.status(403).json({ success: false, message: "You are not a member of this mess." });
    }

    const now = new Date();
    const notices = await MessNotice.find({
      messId,
      $and: [
        {
          $or: [
            { targetUserId: null },
            { targetUserId: authUserId }
          ]
        },
        {
          $or: [
            { expiresAt: null },
            { expiresAt: { $gte: now } }
          ]
        }
      ]
    })
      .sort({ createdAt: -1 })
      .limit(200)
      .populate("createdBy", "name")
      .lean();

    const data = notices.map((n) => {
      const reads = Array.isArray(n.readBy) ? n.readBy : [];
      const readEntry = reads.find((r) => String(r.userId) === String(authUserId));
      return {
        _id: n._id,
        title: n.title,
        content: n.content,
        priority: n.priority,
        expiresAt: n.expiresAt,
        createdAt: n.createdAt,
        createdByName: n.createdBy?.name || "Manager",
        isRead: !!readEntry,
        readAt: readEntry?.readAt || null,
      };
    });

    return res.status(200).json({ success: true, notices: data });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: "Failed to load notices.", error: error.message });
  }
};

exports.markNoticeRead = async (req, res) => {
  try {
    const authUserId = req.user?.id;
    const { noticeId } = req.params;
    if (!authUserId) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }

    const notice = await MessNotice.findById(noticeId).select("messId readBy");
    if (!notice) {
      return res.status(404).json({ success: false, message: "Notice not found." });
    }

    const member = await User.findById(authUserId).select("messId");
    if (!member || !member.messId || String(member.messId) !== String(notice.messId)) {
      return res.status(403).json({ success: false, message: "You cannot mark this notice." });
    }

    const alreadyRead = (notice.readBy || []).some((entry) => String(entry.userId) === String(authUserId));
    if (!alreadyRead) {
      notice.readBy.push({ userId: authUserId, readAt: new Date() });
      await notice.save();
    }

    return res.status(200).json({ success: true, message: "Notice marked as read." });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: "Failed to mark notice as read.", error: error.message });
  }
};
