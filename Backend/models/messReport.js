const mongoose = require("mongoose");

const REPORT_TYPES = [
    "manager_conduct",
    "meal_quality",
    "expense_discrepancy",
    "maintenance",
    "member_conflict",
    "other",
];

const messReportSchema = new mongoose.Schema(
    {
        messId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "mess",
            required: true,
            index: true,
        },
        managerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "user",
            required: true,
            index: true,
        },
        reporterId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "user",
            required: true,
            index: true,
        },
        reportType: {
            type: String,
            enum: REPORT_TYPES,
            required: true,
        },
        subject: {
            type: String,
            required: true,
            trim: true,
            maxlength: 240,
        },
        details: {
            type: String,
            required: true,
            trim: true,
            maxlength: 8000,
        },
        contact: {
            type: String,
            default: "",
            trim: true,
            maxlength: 320,
        },
        status: {
            type: String,
            enum: ["open", "read"],
            default: "open",
        },
    },
    { timestamps: true }
);

messReportSchema.index({ messId: 1, createdAt: -1 });

const MessReport = mongoose.model("MessReport", messReportSchema);
MessReport.REPORT_TYPES = REPORT_TYPES;
module.exports = MessReport;
