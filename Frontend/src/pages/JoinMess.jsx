import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { io } from "socket.io-client";
import DashboardLayout from "../components/DashboardLayout";
import CONFIG from "../config";

export default function JoinMess() {
  const navigate = useNavigate();
  const [messName, setMessName] = useState("");
  const [messPassword, setMessPassword] = useState("");
  const [managerPhone, setManagerPhone] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  
  const socketRef = useRef(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      alert("⚠️ You must be logged in to join a mess");
      navigate("/login");
      return;
    }

    // Connect to backend socket server
    const socket = io(CONFIG.API_BASE_URL, { auth: { token } });
    socketRef.current = socket;

    socket.on("connect", () => {
      console.log("Connected with socket ID:", socket.id);
    });

    const onRequestSent = (data) => {
      alert("✅ Join request sent successfully!");
      console.log("Join request status:", data);
      setIsLoading(false);
    };

    socket.on("join_request_received", onRequestSent);
    socket.on("join_request_success", onRequestSent);

    socket.on("join_request_response", (data) => {
      if (data.status === "approved") {
        alert("🎉 Your join request has been APPROVED!");
        // Refresh local session
        const prev = JSON.parse(localStorage.getItem("user") || "{}");
        const merged = { 
          ...prev, 
          messId: data.messId,
          role: data.role || "member"
        };
        localStorage.setItem("user", JSON.stringify(merged));
        navigate("/mymess");
      } else if (data.status === "rejected") {
        alert("❌ Your join request was REJECTED.");
      }
    });

    socket.on("join_request_error", (error) => {
      alert("❌ " + (error.message || "An error occurred"));
      setIsLoading(false);
    });

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, [navigate]);

  const handleSendRequest = () => {
    const trimmedMessName = messName.trim();
    const trimmedMessPassword = messPassword.trim();
    const trimmedManagerPhone = managerPhone.trim();

    if (!trimmedMessName || !trimmedMessPassword || !trimmedManagerPhone) {
      alert("⚠️ Please fill in all fields");
      return;
    }

    if (socketRef.current) {
      setIsLoading(true);
      socketRef.current.emit("join_request", {
        messName: trimmedMessName,
        messPassword: trimmedMessPassword,
        managerPhone: trimmedManagerPhone,
      });
    } else {
      alert("Socket connection is not active. Please reload.");
    }
  };

  return (
    <DashboardLayout pageTitle="Join Mess">
      <div 
        className="glass-card"
        style={{
          maxWidth: "440px",
          margin: "40px auto",
        }}
      >
        <h2 style={{ textAlign: "center", marginBottom: "25px", marginTop: 0 }}>
          Join a Mess
        </h2>

        <div className="form-group">
          <label htmlFor="messName">
            Mess Name
          </label>
          <input
            type="text"
            placeholder="Enter mess name"
            id="messName"
            value={messName}
            onChange={(e) => setMessName(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label htmlFor="messPassword">
            Mess Password
          </label>
          <input
            type="password"
            placeholder="Enter mess password"
            id="messPassword"
            value={messPassword}
            onChange={(e) => setMessPassword(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label htmlFor="managerPhone">
            Manager Phone
          </label>
          <input
            type="text"
            placeholder="Enter manager phone number"
            id="managerPhone"
            value={managerPhone}
            onChange={(e) => setManagerPhone(e.target.value)}
          />
        </div>

        <button 
          className="submit-btn" 
          id="sendRequestBtn" 
          onClick={handleSendRequest}
          disabled={isLoading}
          style={{ width: "100%", marginTop: "15px" }}
        >
          {isLoading ? "Sending..." : "Send Join Request"}
        </button>

        <Link to="/mymess" className="back-link" style={{ textAlign: "center", marginTop: "20px", display: "block" }}>
          ← Back to My Mess
        </Link>
      </div>
    </DashboardLayout>
  );
}
