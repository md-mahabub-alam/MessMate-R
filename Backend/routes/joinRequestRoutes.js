const express = require("express");
const {
    createJoinRequest,
    authenticateJoinRequest,
    getJoinRequest,
    listJoinRequests,
    updateJoinRequest,
    deleteJoinRequest
} = require("../controllers/joinRequestController");

const router = express.Router();

// Create a new join request
router.post("/create", createJoinRequest);

// Authenticate join request (verify password & manager phone)
router.post("/authenticate", authenticateJoinRequest);

// Get specific join request details
router.get("/:requestId", getJoinRequest);

// List all join requests (with optional filters)
router.get("/", listJoinRequests);

// Approve or reject join request
router.put("/update", updateJoinRequest);

// Cancel/delete join request
router.delete("/:requestId", deleteJoinRequest);

module.exports = router;
