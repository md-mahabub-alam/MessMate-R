const mongoose = require("mongoose");

const joinReqSchema = new mongoose.Schema(
  {
    messId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Mess",
      required: true,
      index: true,
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      required: true,
      index: true,
    },

    adminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      required: true,
      index: true,
    },

    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },

    isAuthenticated: {
      type: Boolean,
      default: false,
    },

    passwordVerified: {
      type: Boolean,
      default: false,
    },

    phoneVerified: {
      type: Boolean,
      default: false,
    },

    message: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

// 🚀 Prevent duplicate pending requests
joinReqSchema.index(
  { messId: 1, userId: 1 },
  { unique: true, partialFilterExpression: { status: "pending" } }
);

module.exports = mongoose.model("JoinRequest", joinReqSchema);
