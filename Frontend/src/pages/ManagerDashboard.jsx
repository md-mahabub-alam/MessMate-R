import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { io } from "socket.io-client";
import DashboardLayout from "../components/DashboardLayout";
import CONFIG from "../config";

const REPORT_TYPE_LABELS = {
  manager_conduct: "Manager conduct",
  meal_quality: "Meal quality / hygiene",
  expense_discrepancy: "Expense / billing",
  maintenance: "Maintenance / facilities",
  member_conflict: "Member conflict",
  other: "Other",
};

export default function ManagerDashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [messId, setMessId] = useState("");
  const [accessDenied, setAccessDenied] = useState(false);
  const [loading, setLoading] = useState(true);

  // Sockets & Realtime Lists
  const socketRef = useRef(null);
  const [pendingRequests, setPendingRequests] = useState([]); // Array of request objects
  const [memberReports, setMemberReports] = useState([]); // Array of report objects
  const [pendingExpenses, setPendingExpenses] = useState([]); // Array of expense requests

  // Modals state
  const [showRequestsModal, setShowRequestsModal] = useState(false);
  const [showReportsModal, setShowReportsModal] = useState(false);
  const [showExpensesModal, setShowExpensesModal] = useState(false);

  // Toast notification state
  const [toast, setToast] = useState({ text: "", type: "success" });

  const showToast = (text, type = "success") => {
    setToast({ text, type });
    setTimeout(() => {
      setToast({ text: "", type: "success" });
    }, 2200);
  };

  useEffect(() => {
    const init = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        navigate("/login");
        return;
      }

      try {
        const storedUser = JSON.parse(localStorage.getItem("user") || "null");
        if (!storedUser) {
          navigate("/login");
          return;
        }

        // Verify manager role
        if (storedUser.role !== "manager") {
          setAccessDenied(true);
          setLoading(false);
          return;
        }

        setUser(storedUser);
        setMessId(storedUser.messId);
        setLoading(false);
      } catch (e) {
        navigate("/login");
      }
    };

    init();
  }, [navigate]);

  // Load join requests
  const loadPendingRequests = async () => {
    const token = localStorage.getItem("token");
    if (!token || !user) return;
    const adminId = user._id || user.id;

    try {
      const response = await fetch(
        `${CONFIG.API_BASE_URL}/api/joinRequest?adminId=${encodeURIComponent(adminId)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.ok) {
        const payload = await response.json();
        const requests = Array.isArray(payload.joinRequests) ? payload.joinRequests : [];
        const pending = requests
          .filter((req) => req.status === "pending")
          .map((req) => ({
            requestId: req._id,
            userName: req.userId?.name || "Unknown User",
            userEmail: req.userId?.email || "",
            userPhone: req.userId?.phone || "",
            message: req.message || "",
            createdAt: req.createdAt || new Date().toISOString(),
          }));
        setPendingRequests(pending);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Load pending expenses
  const loadPendingExpenses = async () => {
    const token = localStorage.getItem("token");
    if (!token || !user) return;
    const uid = user._id || user.id;

    try {
      const response = await fetch(
        `${CONFIG.API_BASE_URL}/api/expenseRequest?managerId=${encodeURIComponent(uid)}&status=pending`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.ok) {
        const payload = await response.json();
        const requests = Array.isArray(payload.expenseRequests) ? payload.expenseRequests : [];
        setPendingExpenses(requests);
      }
    } catch (err) {
      console.error("Failed to load pending expenses:", err);
    }
  };

  // Load member reports
  const loadMessMemberReports = async () => {
    const token = localStorage.getItem("token");
    if (!token || !user || !messId) return;
    const uid = user._id || user.id;

    try {
      const response = await fetch(
        `${CONFIG.API_BASE_URL}/api/mess/${encodeURIComponent(messId)}/reports?requesterId=${encodeURIComponent(uid)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.ok) {
        const payload = await response.json();
        const reports = Array.isArray(payload.reports) ? payload.reports : [];
        setMemberReports(reports);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Sockets initialization
  useEffect(() => {
    if (loading || accessDenied || !user) return;
    const token = localStorage.getItem("token");
    if (!token) return;

    const socket = io(CONFIG.API_BASE_URL, { auth: { token } });
    socketRef.current = socket;

    socket.on("connect", () => {
      console.log("Manager socket connected:", socket.id);
      loadPendingRequests();
    });

    socket.on("connect_error", (error) => {
      console.error("Manager socket connection failed:", error?.message || error);
      showToast("Realtime disconnected. Auto-refresh enabled.", "error");
    });

    socket.on("new_join_request", (request) => {
      if (!request?.requestId) return;
      setPendingRequests((prev) => {
        // Avoid duplicate
        if (prev.some((r) => r.requestId === request.requestId)) return prev;
        return [request, ...prev];
      });
    });

    socket.on("join_request_updated", ({ requestId }) => {
      if (!requestId) return;
      setPendingRequests((prev) => prev.filter((r) => r.requestId !== requestId));
      showToast("Join request updated.");
    });

    socket.on("join_request_error", (error) => {
      showToast(error?.message || "Failed to process join request", "error");
    });

    // Initial loads
    loadPendingRequests();
    loadMessMemberReports();
    loadPendingExpenses();

    // Polling fallbacks
    const reqInterval = setInterval(loadPendingRequests, 12000);
    const repInterval = setInterval(loadMessMemberReports, 25000);
    const expInterval = setInterval(loadPendingExpenses, 15000);

    return () => {
      clearInterval(reqInterval);
      clearInterval(repInterval);
      clearInterval(expInterval);
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, [loading, accessDenied, user]);

  const handleRequestAction = (requestId, action) => {
    if (socketRef.current) {
      socketRef.current.emit("manage_join_request", { requestId, action });
    }
  };

  const handleExpenseAction = async (requestId, action) => {
    const token = localStorage.getItem("token");
    if (!token) return;

    const confirmAction = window.confirm(`Are you sure you want to ${action === "approved" ? "approve" : "decline"} this expense request?`);
    if (!confirmAction) return;

    try {
      const response = await fetch(`${CONFIG.API_BASE_URL}/api/expenseRequest/update`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ requestId, action })
      });

      if (response.ok) {
        showToast(`Expense request ${action === "approved" ? "approved" : "declined"}!`);
        // Remove from local list
        setPendingExpenses((prev) => prev.filter((x) => x._id !== requestId));
      } else {
        const data = await response.json().catch(() => ({}));
        showToast(data.message || "Failed to update expense request.", "error");
      }
    } catch (err) {
      console.error(err);
      showToast("Network error.", "error");
    }
  };

  const handleMarkReportRead = async (reportId) => {
    const token = localStorage.getItem("token");
    const uid = user?._id || user?.id;
    if (!messId || !token || !reportId || !uid) return;

    try {
      const response = await fetch(
        `${CONFIG.API_BASE_URL}/api/mess/${encodeURIComponent(messId)}/reports/${encodeURIComponent(reportId)}/read`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ requesterId: uid }),
        }
      );

      if (!response.ok) {
        showToast("Could not update report.", "error");
        return;
      }

      await loadMessMemberReports();
      showToast("Report marked as read.");
    } catch (error) {
      console.error(error);
      showToast("Network error.", "error");
    }
  };

  const formatTimestamp = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString();
  };

  if (accessDenied) {
    return (
      <div className="denied-shell" style={{ display: "flex" }}>
        <div className="denied">
          <h2>Manager only</h2>
          <p>This dashboard is restricted to the mess manager.</p>
          <Link to="/mymess">Back to My Mess</Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <DashboardLayout pageTitle="Manager Dashboard">
        <div style={{ color: "white", padding: "20px" }}>Loading manager dashboard...</div>
      </DashboardLayout>
    );
  }

  const openReportsCount = memberReports.filter((r) => r.status === "open").length;

  return (
    <DashboardLayout pageTitle="Manager Dashboard">
      <div className="manager-dashboard-page" style={{ padding: 0 }}>
        {/* Upper nav triggers row for Sockets modals */}
        <div className="header" style={{ marginBottom: "20px", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
          <button
            type="button"
            className="action-btn"
            onClick={() => setShowRequestsModal(true)}
            style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: "rgba(34, 211, 238, 0.1)", border: "1px solid var(--dash-border)", borderRadius: "8px", padding: "8px 12px", color: "var(--dash-cyan)", cursor: "pointer", fontWeight: "600" }}
          >
            <i className="fas fa-user-plus"></i> Join Requests
            {pendingRequests.length > 0 && (
              <span className="badge" style={{ background: "var(--color-secondary)", borderRadius: "999px", padding: "1px 6px", fontSize: "0.72rem", color: "white", marginLeft: "4px" }}>
                {pendingRequests.length}
              </span>
            )}
          </button>

          <button
            type="button"
            className="action-btn"
            onClick={() => setShowReportsModal(true)}
            style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: "rgba(34, 211, 238, 0.1)", border: "1px solid var(--dash-border)", borderRadius: "8px", padding: "8px 12px", color: "var(--dash-cyan)", cursor: "pointer", fontWeight: "600" }}
          >
            <i className="fas fa-flag"></i> Member Reports
            {openReportsCount > 0 && (
              <span className="badge" style={{ background: "var(--color-secondary)", borderRadius: "999px", padding: "1px 6px", fontSize: "0.72rem", color: "white", marginLeft: "4px" }}>
                {openReportsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            className="action-btn"
            onClick={() => setShowExpensesModal(true)}
            style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: "rgba(34, 211, 238, 0.1)", border: "1px solid var(--dash-border)", borderRadius: "8px", padding: "8px 12px", color: "var(--dash-cyan)", cursor: "pointer", fontWeight: "600" }}
          >
            <i className="fas fa-receipt"></i> Verify Expenses
            {pendingExpenses.length > 0 && (
              <span className="badge" style={{ background: "var(--color-secondary)", borderRadius: "999px", padding: "1px 6px", fontSize: "0.72rem", color: "white", marginLeft: "4px" }}>
                {pendingExpenses.length}
              </span>
            )}
          </button>
        </div>

        {/* Quick Pending Join Requests Panel */}
        {pendingRequests.length > 0 && (
          <div 
            className="pending-requests-quick-panel glass-card"
            style={{ 
              marginBottom: "30px", 
              padding: "20px", 
              borderRadius: "15px", 
              border: "1px solid var(--dash-cyan)", 
              boxShadow: "0 0 20px rgba(34, 211, 238, 0.1)" 
            }}
          >
            <h2 style={{ fontSize: "1.3rem", color: "var(--dash-cyan)", marginTop: 0, marginBottom: "15px", display: "flex", alignItems: "center", gap: "8px" }}>
              <i className="fas fa-user-plus"></i> Pending Join Requests ({pendingRequests.length})
            </h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
              {pendingRequests.map((request) => (
                <div 
                  key={request.requestId} 
                  style={{ 
                    display: "flex", 
                    justifyContent: "space-between", 
                    alignItems: "center", 
                    padding: "15px", 
                    background: "rgba(255,255,255,0.03)", 
                    borderRadius: "10px", 
                    flexWrap: "wrap", 
                    gap: "15px" 
                  }}
                >
                  <div style={{ flex: "1 1 300px" }}>
                    <h3 style={{ margin: "0 0 5px 0", fontSize: "1.05rem" }}>{request.userName}</h3>
                    <p style={{ margin: "0 0 5px 0", color: "#a3b3c9", fontSize: "0.88rem" }}>
                      {request.userEmail} {request.userPhone ? `• ${request.userPhone}` : ""}
                    </p>
                    {request.message && (
                      <p style={{ margin: "5px 0 0 0", fontStyle: "italic", color: "#e2e8f0", fontSize: "0.85rem", background: "rgba(255,255,255,0.04)", padding: "6px 10px", borderRadius: "6px" }}>
                        "{request.message}"
                      </p>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: "10px" }}>
                    <button
                      onClick={() => handleRequestAction(request.requestId, "approved")}
                      style={{ 
                        border: "none", 
                        borderRadius: "8px", 
                        padding: "8px 16px", 
                        fontWeight: "600", 
                        cursor: "pointer", 
                        background: "var(--color-primary)", 
                        color: "#0a192f" 
                      }}
                    >
                      Accept
                    </button>
                    <button
                      onClick={() => handleRequestAction(request.requestId, "rejected")}
                      style={{ 
                        border: "none", 
                        borderRadius: "8px", 
                        padding: "8px 16px", 
                        fontWeight: "600", 
                        cursor: "pointer", 
                        background: "var(--color-secondary)", 
                        color: "#fff" 
                      }}
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Quick Pending Expense Verification Requests Panel */}
        {pendingExpenses.length > 0 && (
          <div 
            className="pending-requests-quick-panel glass-card"
            style={{ 
              marginBottom: "30px", 
              padding: "20px", 
              borderRadius: "15px", 
              border: "1px solid var(--dash-cyan)", 
              boxShadow: "0 0 20px rgba(34, 211, 238, 0.1)" 
            }}
          >
            <h2 style={{ fontSize: "1.3rem", color: "var(--dash-cyan)", marginTop: 0, marginBottom: "15px", display: "flex", alignItems: "center", gap: "8px" }}>
              <i className="fas fa-receipt"></i> Pending Expense Verifications ({pendingExpenses.length})
            </h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
              {pendingExpenses.map((req) => (
                <div 
                  key={req._id} 
                  style={{ 
                    display: "flex", 
                    justifyContent: "space-between", 
                    alignItems: "center", 
                    padding: "15px", 
                    background: "rgba(255,255,255,0.03)", 
                    borderRadius: "10px", 
                    flexWrap: "wrap", 
                    gap: "15px" 
                  }}
                >
                  <div style={{ flex: "1 1 300px" }}>
                    <h3 style={{ margin: "0 0 5px 0", fontSize: "1.05rem" }}>
                      {req.expenseType === "daily_expense" ? "Daily Bazar" : "Monthly Utility"} Request from {req.requesterId?.name || "Member"}
                    </h3>
                    <p style={{ margin: "0 0 5px 0", color: "#a3b3c9", fontSize: "0.88rem" }}>
                      <strong>Item/Utility:</strong> {req.name} • <strong>Amount:</strong> ৳{req.amount} • <strong>Date:</strong> {req.date ? new Date(req.date).toLocaleDateString() : ""}
                    </p>
                  </div>
                  <div style={{ display: "flex", gap: "10px" }}>
                    <button
                      onClick={() => handleExpenseAction(req._id, "approved")}
                      style={{ 
                        border: "none", 
                        borderRadius: "8px", 
                        padding: "8px 16px", 
                        fontWeight: "600", 
                        cursor: "pointer", 
                        background: "var(--color-primary)", 
                        color: "#0a192f" 
                      }}
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleExpenseAction(req._id, "rejected")}
                      style={{ 
                        border: "none", 
                        borderRadius: "8px", 
                        padding: "8px 16px", 
                        fontWeight: "600", 
                        cursor: "pointer", 
                        background: "var(--color-secondary)", 
                        color: "#fff" 
                      }}
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Dashboard Navigation Cards */}
        <div className="cards">
          <div className="card glass-card">
            <h2>
              <i className="fas fa-user-friends"></i> Manage Members
            </h2>
            <p>Add, update, or remove members, adjust roles, and view individual contributions.</p>
            <button onClick={() => navigate("/manage-member")}>Open</button>
          </div>

          <div className="card glass-card">
            <h2>
              <i className="fas fa-money-bill-wave"></i> Manage Expenses
            </h2>
            <p>Track, modify, and analyze daily or monthly expenses and split the costs.</p>
            <button onClick={() => navigate("/expense")}>Open</button>
          </div>

          <div className="card glass-card">
            <h2>
              <i className="fas fa-utensils"></i> Manage Meals
            </h2>
            <p>Adjust meal rates, update daily consumption records, and compare past data.</p>
            <button onClick={() => navigate("/meal-entry")}>Open</button>
          </div>

          <div className="card glass-card">
            <h2>
              <i className="fas fa-bullhorn"></i> Upload Notice
            </h2>
            <p>Create and post important announcements, rules, and updates for all mess members.</p>
            <button onClick={() => navigate("/notice-upload")}>Open</button>
          </div>

          <div className="card glass-card">
            <h2>
              <i className="fas fa-cog"></i> Mess Settings
            </h2>
            <p>Update mess information, manage admin roles, and configure system preferences.</p>
            <button onClick={() => navigate("/settings")}>Open</button>
          </div>
        </div>

        {/* Modal: Join Requests */}
        {showRequestsModal && (
          <div
            className="modal-overlay active"
            onClick={(e) => {
              if (e.target.classList.contains("modal-overlay")) setShowRequestsModal(false);
            }}
          >
            <div className="modal">
              <div className="modal-header">
                <h2>
                  <i className="fas fa-user-plus"></i> Join Requests
                </h2>
                <button type="button" className="close-btn" onClick={() => setShowRequestsModal(false)}>
                  <i className="fas fa-times"></i>
                </button>
              </div>
              <div className="modal-body">
                {pendingRequests.length === 0 ? (
                  <div className="empty-state">
                    <i className="fas fa-check-circle" style={{ fontSize: "2rem", color: "var(--dash-cyan)", marginBottom: "10px", display: "block", textAlign: "center" }}></i>
                    <p style={{ textAlign: "center" }}>No pending join requests</p>
                  </div>
                ) : (
                  pendingRequests.map((request) => (
                    <div key={request.requestId} className="request-item" id={`request-${request.requestId}`}>
                      <div className="request-header" style={{ display: "flex", justifyContent: "space-between", marginBottom: "10px" }}>
                        <div className="user-info" style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                          <div className="user-avatar" style={{ width: "40px", height: "40px", borderRadius: "50%", background: "#00ffb7", color: "#0a192f", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "700" }}>
                            {(request.userName || "U").slice(0, 2).toUpperCase()}
                          </div>
                          <div className="user-details">
                            <h3 style={{ margin: 0, fontSize: "1rem" }}>{request.userName}</h3>
                            <span className="timestamp" style={{ fontSize: "0.82rem", color: "var(--dash-muted)" }}>
                              {formatTimestamp(request.createdAt)}
                            </span>
                          </div>
                        </div>
                      </div>
                      <p style={{ marginBottom: "10px", color: "#a3b3c9" }}>
                        {request.userEmail} {request.userPhone ? `• ${request.userPhone}` : ""}
                      </p>
                      {request.message && (
                        <p style={{ margin: "5px 0 12px 0", padding: "10px 12px", background: "rgba(255,255,255,0.05)", borderRadius: "8px", color: "#e2e8f0", fontSize: "0.88rem", borderLeft: "3px solid var(--dash-cyan)", fontStyle: "italic" }}>
                          "{request.message}"
                        </p>
                      )}
                      <div className="request-actions" style={{ display: "flex", gap: "10px" }}>
                        <button
                          className="btn-accept"
                          onClick={() => handleRequestAction(request.requestId, "approved")}
                          style={{ border: "none", borderRadius: "8px", padding: "8px 14px", fontWeight: "600", cursor: "pointer", background: "var(--color-primary)", color: "#0a192f" }}
                        >
                          <i className="fas fa-check"></i> Accept
                        </button>
                        <button
                          className="btn-reject"
                          onClick={() => handleRequestAction(request.requestId, "rejected")}
                          style={{ border: "none", borderRadius: "8px", padding: "8px 14px", fontWeight: "600", cursor: "pointer", background: "var(--color-secondary)", color: "#fff" }}
                        >
                          <i className="fas fa-times"></i> Reject
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* Modal: Expense Requests */}
        {showExpensesModal && (
          <div
            className="modal-overlay active"
            onClick={(e) => {
              if (e.target.classList.contains("modal-overlay")) setShowExpensesModal(false);
            }}
          >
            <div className="modal">
              <div className="modal-header">
                <h2>
                  <i className="fas fa-receipt"></i> Expense Requests
                </h2>
                <button type="button" className="close-btn" onClick={() => setShowExpensesModal(false)}>
                  <i className="fas fa-times"></i>
                </button>
              </div>
              <div className="modal-body">
                {pendingExpenses.length === 0 ? (
                  <div className="empty-state">
                    <i className="fas fa-check-circle" style={{ fontSize: "2rem", color: "var(--dash-cyan)", marginBottom: "10px", display: "block", textAlign: "center" }}></i>
                    <p style={{ textAlign: "center" }}>No pending expense requests</p>
                  </div>
                ) : (
                  pendingExpenses.map((req) => (
                    <div key={req._id} className="request-item" id={`expense-${req._id}`}>
                      <div className="request-header" style={{ display: "flex", justifyContent: "space-between", marginBottom: "10px" }}>
                        <div className="user-info" style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                          <div className="user-avatar" style={{ width: "40px", height: "40px", borderRadius: "50%", background: "#00ffb7", color: "#0a192f", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "700" }}>
                            {(req.requesterId?.name || "M").slice(0, 2).toUpperCase()}
                          </div>
                          <div className="user-details">
                            <h3 style={{ margin: 0, fontSize: "1rem" }}>
                              {req.requesterId?.name || "Member"} ({req.expenseType === "daily_expense" ? "Daily Bazar" : "Monthly Utility"})
                            </h3>
                            <span className="timestamp" style={{ fontSize: "0.82rem", color: "var(--dash-muted)" }}>
                              {formatTimestamp(req.createdAt)}
                            </span>
                          </div>
                        </div>
                      </div>
                      <p style={{ marginBottom: "10px", color: "#a3b3c9" }}>
                        <strong>Item/Utility Name:</strong> {req.name} <br />
                        <strong>Amount:</strong> ৳{req.amount} <br />
                        <strong>Date of Expense:</strong> {req.date ? new Date(req.date).toLocaleDateString() : ""}
                      </p>
                      <div className="request-actions" style={{ display: "flex", gap: "10px" }}>
                        <button
                          className="btn-accept"
                          onClick={() => handleExpenseAction(req._id, "approved")}
                          style={{ border: "none", borderRadius: "8px", padding: "8px 14px", fontWeight: "600", cursor: "pointer", background: "var(--color-primary)", color: "#0a192f" }}
                        >
                          <i className="fas fa-check"></i> Approve
                        </button>
                        <button
                          className="btn-reject"
                          onClick={() => handleExpenseAction(req._id, "rejected")}
                          style={{ border: "none", borderRadius: "8px", padding: "8px 14px", fontWeight: "600", cursor: "pointer", background: "var(--color-secondary)", color: "#fff" }}
                        >
                          <i className="fas fa-times"></i> Decline
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* Modal: Member Reports */}
        {showReportsModal && (
          <div
            className="modal-overlay active"
            onClick={(e) => {
              if (e.target.classList.contains("modal-overlay")) setShowReportsModal(false);
            }}
          >
            <div className="modal">
              <div className="modal-header">
                <h2>
                  <i className="fas fa-flag"></i> Reports from members
                </h2>
                <button type="button" className="close-btn" onClick={() => setShowReportsModal(false)}>
                  <i className="fas fa-times"></i>
                </button>
              </div>
              <div className="modal-body">
                {memberReports.length === 0 ? (
                  <div className="empty-state">
                    <i className="fas fa-inbox" style={{ fontSize: "2rem", color: "var(--dash-cyan)", marginBottom: "10px", display: "block", textAlign: "center" }}></i>
                    <p style={{ textAlign: "center" }}>No member reports yet.</p>
                  </div>
                ) : (
                  memberReports.map((r) => {
                    const rep = r.reporter || {};
                    const label = REPORT_TYPE_LABELS[r.reportType] || r.reportType;
                    const when = r.createdAt ? new Date(r.createdAt).toLocaleString() : "";
                    const isReportOpen = r.status === "open";

                    return (
                      <div key={r._id} className="request-item" style={{ border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: "10px", padding: "14px", background: "rgba(255, 255, 255, 0.03)", marginBottom: "12px" }}>
                        <div
                          className="request-header"
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "flex-start",
                            gap: "10px",
                          }}
                        >
                          <div className="user-info" style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            <div className="user-avatar" style={{ width: "40px", height: "40px", borderRadius: "50%", background: "#00ffb7", color: "#0a192f", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "700" }}>
                              {(rep.name || "M").slice(0, 2).toUpperCase()}
                            </div>
                            <div className="user-details">
                              <h3 style={{ margin: 0, fontSize: "1rem" }}>{rep.name || "Member"}</h3>
                              <span className="timestamp" style={{ fontSize: "0.82rem", color: "var(--dash-muted)" }}>
                                {when} · {label}
                              </span>
                            </div>
                          </div>
                          {isReportOpen ? (
                            <button
                              type="button"
                              className="btn-mark-read"
                              onClick={() => handleMarkReportRead(r._id)}
                            >
                              Mark read
                            </button>
                          ) : (
                            <span className="timestamp">Read</span>
                          )}
                        </div>
                        <p style={{ margin: "10px 0 6px", fontWeight: "600", color: "#e2e8f0" }}>{r.subject}</p>
                        <p style={{ margin: 0, color: "#a3b3c9", fontSize: "0.88rem", whiteSpace: "pre-wrap" }}>
                          {r.details}
                        </p>
                        {r.contact && (
                          <p style={{ marginTop: "8px", color: "#94a3b8", fontSize: "0.82rem" }}>
                            Contact: {r.contact}
                          </p>
                        )}
                        {rep.email && (
                          <p style={{ marginTop: "4px", color: "#64748b", fontSize: "0.8rem" }}>
                            {rep.email} {rep.phone ? ` · ${rep.phone}` : ""}
                          </p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {/* Toast Notification Popup */}
        {toast.text && (
          <div className="toast-container" style={{ position: "fixed", top: "20px", right: "20px", zIndex: 4000 }}>
            <div
              className={`toast ${toast.type === "error" ? "error" : ""}`}
              style={{
                padding: "10px 14px",
                borderRadius: "8px",
                fontWeight: "600",
                fontSize: "0.9rem",
                color: "#0a192f",
                boxShadow: "0 8px 20px rgba(0,0,0,0.25)",
                background: toast.type === "error" ? "#ff8c8c" : "#00ffb7",
              }}
            >
              {toast.text}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
