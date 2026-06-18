const PaymentRequest = require("../models/paymentRequest");
const User = require("../models/user");
const Mess = require("../models/mess");
const MemberTransaction = require("../models/memberTransaction");

// 1. Submit a payment/add balance request (by member)
exports.createPaymentRequest = async (req, res) => {
    try {
        const authUserId = req.user?.id;
        const { amount, paymentMethod, note } = req.body;

        if (!authUserId) {
            return res.status(401).json({ success: false, message: "Authentication required." });
        }

        const amtNum = Number(amount);
        if (Number.isNaN(amtNum) || amtNum <= 0) {
            return res.status(400).json({ success: false, message: "Payment amount must be a positive number." });
        }

        const method = typeof paymentMethod === "string" ? paymentMethod.trim().toLowerCase() : "cash";
        if (!["cash", "bkash", "nagad", "bank"].includes(method)) {
            return res.status(400).json({ success: false, message: "Invalid payment method." });
        }

        const user = await User.findById(authUserId);
        if (!user || !user.messId) {
            return res.status(403).json({ success: false, message: "You must belong to a mess to submit payments." });
        }

        const mess = await Mess.findById(user.messId);
        if (!mess) {
            return res.status(404).json({ success: false, message: "Associated mess not found." });
        }

        const request = await PaymentRequest.create({
            messId: mess._id,
            requesterId: user._id,
            managerId: mess.managerId,
            amount: amtNum,
            paymentMethod: method,
            note: typeof note === "string" ? note.trim() : "",
            status: "pending"
        });

        return res.status(201).json({
            success: true,
            message: "Payment request submitted successfully. It is pending manager verification.",
            request
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: "Failed to submit payment request.", error: error.message });
    }
};

// 2. List payment requests (supports query filters for managerId, requesterId, and status)
exports.listPaymentRequests = async (req, res) => {
    try {
        const { managerId, requesterId, status } = req.query;

        let filter = {};
        if (managerId) filter.managerId = managerId;
        if (requesterId) filter.requesterId = requesterId;
        if (status) filter.status = status;

        const requests = await PaymentRequest.find(filter)
            .populate("requesterId", "name email phone")
            .populate("messId", "messName")
            .sort({ createdAt: -1 });

        return res.status(200).json({ success: true, paymentRequests: requests });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: "Failed to load payment requests.", error: error.message });
    }
};

// 3. Approve or reject a payment request (by manager)
exports.updatePaymentRequest = async (req, res) => {
    try {
        const authUserId = req.user?.id;
        const { requestId, action } = req.body; // action: "approved" or "rejected"

        if (!authUserId) {
            return res.status(401).json({ success: false, message: "Authentication required." });
        }

        if (!["approved", "rejected"].includes(action)) {
            return res.status(400).json({ success: false, message: "Invalid action. Use 'approved' or 'rejected'." });
        }

        const request = await PaymentRequest.findById(requestId);
        if (!request) {
            return res.status(404).json({ success: false, message: "Payment request not found." });
        }

        if (String(request.managerId) !== String(authUserId)) {
            return res.status(403).json({ success: false, message: "Only the mess manager can verify payment requests." });
        }

        if (request.status !== "pending") {
            return res.status(409).json({ success: false, message: `This request has already been ${request.status}.` });
        }

        request.status = action;
        await request.save();

        if (action === "approved") {
            const member = await User.findById(request.requesterId);
            if (!member || !member.messId || member.messId.toString() !== request.messId.toString()) {
                return res.status(404).json({ success: false, message: "Associated member not found in this mess." });
            }

            const updatedDue = currentDue - request.amount;
            
            const newLog = `[${new Date().toLocaleDateString()}] payment (${request.paymentMethod}): ${request.amount}. ${request.note || "Verified payment request"}`.trim();
            const updatedNote = [member.memberNote || "", newLog].filter(Boolean).join("\n");

            member.dueAmount = updatedDue;
            member.memberNote = updatedNote;
            await member.save();

            // Create MemberTransaction log
            await MemberTransaction.create({
                messId: request.messId,
                memberId: request.requesterId,
                type: "payment",
                amount: request.amount,
                paymentMethod: request.paymentMethod,
                note: request.note || "Verified payment request",
                createdBy: authUserId
            });
        }

        return res.status(200).json({
            success: true,
            message: `Payment request ${action} successfully.`,
            request
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: "Failed to update payment request.", error: error.message });
    }
};
