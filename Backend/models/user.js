const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true
    },
    email: {
        type: String,
        required: true,
        unique: true
    },
    phone: {
        type: String,
        required: true,
        unique: true
    },
    password: {
        type: String,
        required: true
    },

    // ⭐ NEW FIELD → whether user is manager or member
    role: {
        type: String,
        enum: ["manager", "member", "none"],
        default: "none"
    },

    // ⭐ NEW FIELD → which mess the user belongs to
    messId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "mess",
        default: null
    },

    dueAmount: {
        type: Number,
        default: 0
    },

    memberNote: {
        type: String,
        default: "",
        trim: true
    },

    resetPasswordToken: {
        type: String,
        default: null,
        index: true
    },
    resetPasswordExpiresAt: {
        type: Date,
        default: null
    }
});

module.exports = mongoose.model("user", userSchema);
