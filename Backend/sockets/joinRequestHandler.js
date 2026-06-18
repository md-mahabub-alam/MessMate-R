const JoinRequest = require("../models/joinRequest");
const Mess = require("../models/mess");
const User = require("../models/user");
const bcrypt = require("bcryptjs");

module.exports = (socket, io) => {

  socket.on("join_request", async (data) => {

    try {

      const { messName, messPassword, managerPhone } = data;

      const userId = socket.data?.user?.userId;   // 🔐 From JWT middleware

      if (!userId) {
        return socket.emit("join_request_error", {
          message: "Unauthorized socket user",
        });
      }

      // 1️⃣ Basic validation
      if (!messName || !messPassword || !managerPhone) {
        return socket.emit("join_request_error", {
          message: "All fields are required",
        });
      }

      // 2️⃣ Find mess + populate manager
      const mess = await Mess.findOne({ messName })
        .populate("managerId", "phone");

      if (!mess) {
        return socket.emit("join_request_error", {
          message: "Mess not found",
        });
      }

      const admin = mess.managerId;

      // 3️⃣ Validate manager phone
      if (admin.phone !== managerPhone) {
        return socket.emit("join_request_error", {
          message: "Manager phone number is incorrect",
        });
      }

      // 4️⃣ Validate mess password
      const isPasswordValid = await bcrypt.compare(
        messPassword,
        mess.messPassword
      );

      if (!isPasswordValid) {
        return socket.emit("join_request_error", {
          message: "Mess password is incorrect",
        });
      }

      // 5️⃣ Prevent duplicate pending request
      const existingRequest = await JoinRequest.findOne({
        messId: mess._id,
        userId,
        status: "pending",
      });

      if (existingRequest) {
        return socket.emit("join_request_error", {
          message: "You already have a pending join request",
        });
      }

      // 6️⃣ Create join request
      const joinRequest = await JoinRequest.create({
        messId: mess._id,
        adminId: admin._id,
        userId,
        status: "pending",
        isAuthenticated: true,
      });

      const user = await User.findById(userId).select("name email phone");

      // 7️⃣ Notify admin (room-based architecture)
      io.to(admin._id.toString()).emit("new_join_request", {
        requestId: joinRequest._id.toString(),
        messName: mess.messName,
        userId: userId.toString(),
        userName: user?.name || "Unknown User",
        userEmail: user?.email || "",
        userPhone: user?.phone || "",
        status: joinRequest.status,
        message: joinRequest.message || "",
        createdAt: joinRequest.createdAt,
      });

      // 8️⃣ Acknowledge user
      socket.emit("join_request_received", {
        message: "Join request sent successfully",
        requestId: joinRequest._id.toString(),
      });

    } catch (err) {
      console.error(err);

      socket.emit("join_request_error", {
        message: "Server error",
      });
    }
  });

  socket.on("manage_join_request", async (data) => {
    try {
      const { requestId, action } = data || {};
      const adminUserId = socket.data?.user?.userId;

      if (!adminUserId) {
        return socket.emit("join_request_error", {
          message: "Unauthorized socket user",
        });
      }

      if (!requestId || !["approved", "rejected"].includes(action)) {
        return socket.emit("join_request_error", {
          message: "Invalid request payload",
        });
      }

      const joinRequest = await JoinRequest.findById(requestId)
        .populate("messId")
        .populate("userId");

      if (!joinRequest) {
        return socket.emit("join_request_error", {
          message: "Join request not found",
        });
      }

      if (joinRequest.adminId.toString() !== adminUserId.toString()) {
        return socket.emit("join_request_error", {
          message: "You are not authorized to process this request",
        });
      }

      if (joinRequest.status !== "pending") {
        return socket.emit("join_request_error", {
          message: `Request already ${joinRequest.status}`,
        });
      }

      joinRequest.status = action;
      await joinRequest.save();

      if (action === "approved") {
        const mess = joinRequest.messId;
        const user = joinRequest.userId;

        if (mess && user) {
          const isAlreadyMember = mess.members.some(
            (memberId) => memberId.toString() === user._id.toString()
          );

          if (!isAlreadyMember) {
            mess.members.push(user._id);
            if (typeof mess.availableSeats === "number") {
              mess.availableSeats = Math.max(0, mess.availableSeats - 1);
            }
            await mess.save();
          }

          user.role = "member";
          user.messId = mess._id;
          await user.save();
        }
      }

      io.to(joinRequest.userId._id.toString()).emit("join_request_response", {
        requestId: joinRequest._id.toString(),
        status: action,
        messId: joinRequest.messId._id.toString(),
        role: "member",
      });

      socket.emit("join_request_updated", {
        requestId: joinRequest._id.toString(),
        status: action,
      });
    } catch (err) {
      console.error(err);
      socket.emit("join_request_error", {
        message: "Unable to process join request",
      });
    }
  });
};