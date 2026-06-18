const JoinRequest = require("../models/joinRequest");
const Mess = require("../models/mess");
const User = require("../models/user");
const bcrypt = require("bcryptjs");

// ====================================================================
// STEP 1: Create Join Request (User initiates request without authentication)
// ====================================================================
exports.createJoinRequest = async (req, res) => {
    try {
        const { messId, userId, message, isAuthenticated } = req.body;

        // Check if user exists
        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ success: false, message: "User not found." });

        // Check if user is already in a mess
        if (user.messId) {
            return res.status(409).json({ success: false, message: "You have already joined a mess." });
        }

        // Check if mess exists
        const mess = await Mess.findById(messId);
        if (!mess) return res.status(404).json({ success: false, message: "Mess not found." });

        // Check if a pending request already exists
        const existingRequest = await JoinRequest.findOne({ 
            messId, 
            userId, 
            status: "pending" 
        });
        if (existingRequest) {
            return res.status(409).json({ success: false, message: "You already have a pending request for this mess." });
        }

        // Create join request (can be pre-authenticated if requested from search details)
        const isAuthVal = isAuthenticated === true;
        const joinRequest = await JoinRequest.create({
            messId,
            userId,
            adminId: mess.managerId,
            status: "pending",
            message: message || "",
            isAuthenticated: isAuthVal,
            passwordVerified: isAuthVal,
            phoneVerified: isAuthVal
        });

        res.status(201).json({ 
            success: true, 
            message: isAuthVal ? "Join request sent to the manager successfully." : "Join request created. Please authenticate with mess password and manager's phone.", 
            requestId: joinRequest._id 
        });

    } catch (error) {
        res.status(500).json({ success: false, message: "Error creating join request", error: error.message });
    }
};

// ====================================================================
// STEP 2: Authenticate Join Request (Verify Password & Manager Phone)
// ====================================================================
exports.authenticateJoinRequest = async (req, res) => {
    try {
        const { requestId, messPassword, managerPhone } = req.body;

        // Validate input
        if (!requestId || !messPassword || !managerPhone) {
            return res.status(400).json({ success: false, message: "Missing required fields: requestId, messPassword, managerPhone." });
        }

        // Find join request
        const joinRequest = await JoinRequest.findById(requestId)
            .populate('messId')
            .populate('userId')
            .populate('adminId');

        if (!joinRequest) {
            return res.status(404).json({ success: false, message: "Join request not found." });
        }

        // Check if already authenticated
        if (joinRequest.isAuthenticated) {
            return res.status(409).json({ success: false, message: "This request has already been authenticated." });
        }

        // Check if request is still pending
        if (joinRequest.status !== "pending") {
            return res.status(409).json({ success: false, message: `Request has already been ${joinRequest.status}.` });
        }

        const mess = joinRequest.messId;
        const admin = joinRequest.adminId;

        let passwordMatch = false;
        let phoneMatch = false;

        // 1. Verify Password
        try {
            passwordMatch = await bcrypt.compare(messPassword, mess.messPassword);
        } catch (error) {
            return res.status(401).json({ success: false, message: "Invalid mess password." });
        }

        // 2. Verify Manager Phone
        phoneMatch = (managerPhone === admin.phone);

        // Update authentication flags
        joinRequest.passwordVerified = passwordMatch;
        joinRequest.phoneVerified = phoneMatch;

        // If both credentials are correct, mark as authenticated
        if (passwordMatch && phoneMatch) {
            joinRequest.isAuthenticated = true;
            await joinRequest.save();

            return res.status(200).json({ 
                success: true, 
                message: "Authentication successful! Your join request is now active.",
                requestId: joinRequest._id,
                isAuthenticated: true
            });
        } else {
            // If credentials don't match, provide specific feedback
            let errorMsg = "Authentication failed: ";
            if (!passwordMatch) errorMsg += "Invalid mess password. ";
            if (!phoneMatch) errorMsg += "Invalid manager phone. ";
            
            await joinRequest.save(); // Save partial verification flags for debugging
            
            return res.status(401).json({ 
                success: false, 
                message: errorMsg.trim(),
                passwordVerified: passwordMatch,
                phoneVerified: phoneMatch
            });
        }

    } catch (error) {
        res.status(500).json({ success: false, message: "Error authenticating join request", error: error.message });
    }
};

// ====================================================================
// STEP 3: Get Join Request Details
// ====================================================================
exports.getJoinRequest = async (req, res) => {
    try {
        const { requestId } = req.params;

        const joinRequest = await JoinRequest.findById(requestId)
            .populate('messId', 'messName')
            .populate('userId', 'name email phone')
            .populate('adminId', 'name phone');

        if (!joinRequest) {
            return res.status(404).json({ success: false, message: "Join request not found." });
        }

        res.status(200).json({ success: true, joinRequest });

    } catch (error) {
        res.status(500).json({ success: false, message: "Error retrieving join request", error: error.message });
    }
};

// ====================================================================
// STEP 4: List All Join Requests (for a specific mess or user)
// ====================================================================
exports.listJoinRequests = async (req, res) => {
    try {
        const { messId, userId, adminId } = req.query;

        let filter = {};
        if (messId) filter.messId = messId;
        if (userId) filter.userId = userId;
        if (adminId) filter.adminId = adminId;

        const joinRequests = await JoinRequest.find(filter)
            .populate('messId', 'messName')
            .populate('userId', 'name email phone')
            .populate('adminId', 'name phone')
            .sort({ createdAt: -1 });

        res.status(200).json({ success: true, joinRequests });

    } catch (error) {
        res.status(500).json({ success: false, message: "Error listing join requests", error: error.message });
    }
};

// ====================================================================
// STEP 5: Approve/Reject Join Request (by admin)
// ====================================================================
exports.updateJoinRequest = async (req, res) => {
    try {
        const { requestId, action } = req.body; // action: "approved" or "rejected"

        // Validate action
        if (!["approved", "rejected"].includes(action)) {
            return res.status(400).json({ success: false, message: "Invalid action. Use 'approved' or 'rejected'." });
        }

        const joinRequest = await JoinRequest.findById(requestId)
            .populate('messId')
            .populate('userId');

        if (!joinRequest) {
            return res.status(404).json({ success: false, message: "Join request not found." });
        }

        // Check if request is authenticated (user must provide correct credentials)
        if (!joinRequest.isAuthenticated) {
            return res.status(401).json({ success: false, message: "Request must be authenticated before approval." });
        }

        // Check if already processed
        if (joinRequest.status !== "pending") {
            return res.status(409).json({ success: false, message: `Request has already been ${joinRequest.status}.` });
        }

        // Update status
        joinRequest.status = action;
        await joinRequest.save();

        // If approved, add user to mess
        if (action === "approved") {
            const mess = joinRequest.messId;
            const user = joinRequest.userId;

            // Add user to mess members
            mess.members.push(user._id);
            mess.availableSeats -= 1;
            await mess.save();

            // Update user role and messId
            user.role = "member";
            user.messId = mess._id;
            await user.save();
        }

        res.status(200).json({ 
            success: true, 
            message: `Join request ${action} successfully!`,
            joinRequest
        });

    } catch (error) {
        res.status(500).json({ success: false, message: "Error updating join request", error: error.message });
    }
};

// ====================================================================
// STEP 6: Cancel/Delete Join Request (by member)
// ====================================================================
exports.deleteJoinRequest = async (req, res) => {
    try {
        const { requestId } = req.params;

        const joinRequest = await JoinRequest.findById(requestId);
        if (!joinRequest) {
            return res.status(404).json({ success: false, message: "Join request not found." });
        }

        // Only allow deleting if it's pending
        if (joinRequest.status !== "pending") {
            return res.status(400).json({ success: false, message: "Cannot cancel a request that has already been processed." });
        }

        await JoinRequest.deleteOne({ _id: requestId });

        res.status(200).json({ 
            success: true, 
            message: "Join request cancelled successfully." 
        });

    } catch (error) {
        res.status(500).json({ success: false, message: "Error deleting join request", error: error.message });
    }
};

