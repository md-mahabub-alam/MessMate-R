import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout";
import CONFIG from "../config";

export default function Notifications() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [notices, setNotices] = useState([]);
  const [joinRequests, setJoinRequests] = useState([]);
  const [expenseRequests, setExpenseRequests] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  const loadNotices = async (messId, token) => {
    try {
      const res = await fetch(`${CONFIG.API_BASE_URL}/api/notice/mess/${encodeURIComponent(messId)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to load notices.");
      const data = await res.json();
      const loadedNotices = Array.isArray(data.notices) ? data.notices : [];
      setNotices(loadedNotices);
      setUnreadCount(loadedNotices.filter((n) => !n.isRead).length);
    } catch (err) {
      console.error(err);
      setErrorMsg("Could not load notifications.");
    } finally {
      setLoading(false);
    }
  };

  const loadJoinRequests = async (adminId, token) => {
    try {
      const res = await fetch(`${CONFIG.API_BASE_URL}/api/joinRequest?adminId=${encodeURIComponent(adminId)}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const payload = await res.json();
        const requests = Array.isArray(payload.joinRequests) ? payload.joinRequests : [];
        const pending = requests.filter((r) => r.status === "pending");
        setJoinRequests(pending);
      }
    } catch (err) {
      console.error("Failed to load join requests in notifications:", err);
    }
  };

  const loadExpenseRequests = async (adminId, token) => {
    try {
      const res = await fetch(`${CONFIG.API_BASE_URL}/api/expenseRequest?managerId=${encodeURIComponent(adminId)}&status=pending`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const payload = await res.json();
        const requests = Array.isArray(payload.expenseRequests) ? payload.expenseRequests : [];
        setExpenseRequests(requests);
      }
    } catch (err) {
      console.error("Failed to load expense requests in notifications:", err);
    }
  };

  useEffect(() => {
    const init = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        navigate("/login");
        return;
      }

      let me = null;
      try {
        const meRes = await fetch(`${CONFIG.API_BASE_URL}/api/user/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (meRes.ok) {
          const payload = await meRes.json();
          me = payload.user;
          if (me) {
            localStorage.setItem("user", JSON.stringify(me));
          }
        }
      } catch (err) {
        console.error(err);
      }

      const localUser = me || JSON.parse(localStorage.getItem("user") || "null");
      setUser(localUser);

      if (localUser?.role === "manager") {
        loadJoinRequests(localUser._id || localUser.id, token);
        loadExpenseRequests(localUser._id || localUser.id, token);
      }

      if (!localUser?.messId) {
        setLoading(false);
        return;
      }

      loadNotices(localUser.messId, token);
    };

    init();
  }, [navigate]);

  const handleMarkAsRead = async (noticeId) => {
    const token = localStorage.getItem("token");
    if (!token) return;

    // Optimistic UI update
    setNotices((prev) =>
      prev.map((n) => (n._id === noticeId ? { ...n, isRead: true } : n))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));

    try {
      const res = await fetch(`${CONFIG.API_BASE_URL}/api/notice/${encodeURIComponent(noticeId)}/read`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to update notice.");
    } catch (e) {
      console.error(e);
      // Revert if error
      if (user?.messId) {
        loadNotices(user.messId, token);
      }
    }
  };

  const handleJoinRequestAction = async (requestId, action) => {
    const token = localStorage.getItem("token");
    if (!token) return;

    const confirmAction = window.confirm(`Are you sure you want to ${action === "approved" ? "approve" : "decline"} this join request?`);
    if (!confirmAction) return;

    try {
      const res = await fetch(`${CONFIG.API_BASE_URL}/api/joinRequest/update`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ requestId, action })
      });

      if (res.ok) {
        alert(`Request ${action === "approved" ? "approved" : "declined"} successfully!`);
        // Remove from list
        setJoinRequests((prev) => prev.filter((r) => r._id !== requestId));
      } else {
        const payload = await res.json().catch(() => ({}));
        alert(payload.message || "Failed to update join request.");
      }
    } catch (err) {
      console.error(err);
      alert("Network error.");
    }
  };

  const handleExpenseRequestAction = async (requestId, action) => {
    const token = localStorage.getItem("token");
    if (!token) return;

    const confirmAction = window.confirm(`Are you sure you want to ${action === "approved" ? "approve" : "decline"} this expense request?`);
    if (!confirmAction) return;

    try {
      const res = await fetch(`${CONFIG.API_BASE_URL}/api/expenseRequest/update`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ requestId, action })
      });

      if (res.ok) {
        alert(`Expense request ${action === "approved" ? "approved" : "declined"} successfully!`);
        // Remove from list
        setExpenseRequests((prev) => prev.filter((r) => r._id !== requestId));
      } else {
        const payload = await res.json().catch(() => ({}));
        alert(payload.message || "Failed to update expense request.");
      }
    } catch (err) {
      console.error(err);
      alert("Network error.");
    }
  };

  const prettyDate = (v) => {
    if (!v) return "";
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleString();
  };

  const totalUnreadCount = unreadCount + (user?.role === "manager" ? (joinRequests.length + expenseRequests.length) : 0);

  return (
    <DashboardLayout pageTitle="Notifications">
      <section className="notice-wrap">
        <div id="noticeList">
          {/* Join Requests section for managers */}
          {user?.role === "manager" && joinRequests.length > 0 && (
            <div className="notification-section">
              <h2>
                <i className="fas fa-user-plus"></i> Pending Join Requests ({joinRequests.length})
              </h2>
              {joinRequests.map((req) => (
                <article key={req._id} className="notification-card unread request-card">
                  <div className="card-header-row">
                    <h3>Join Request from {req.userId?.name || "New Member"}</h3>
                    <span className="time-stamp">{prettyDate(req.createdAt)}</span>
                  </div>
                  <p className="card-details">
                    <strong>Email:</strong> {req.userId?.email || "N/A"} • <strong>Phone:</strong> {req.userId?.phone || "N/A"}
                  </p>
                  {req.message && (
                    <blockquote className="request-message">
                      "{req.message}"
                    </blockquote>
                  )}
                  <div className="btn-group">
                    <button className="btn-approve" onClick={() => handleJoinRequestAction(req._id, "approved")}>
                      Approve
                    </button>
                    <button className="btn-decline" onClick={() => handleJoinRequestAction(req._id, "rejected")}>
                      Decline
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Expense Verification Requests section for managers */}
          {user?.role === "manager" && expenseRequests.length > 0 && (
            <div className="notification-section">
              <h2>
                <i className="fas fa-receipt"></i> Pending Expense Verifications ({expenseRequests.length})
              </h2>
              {expenseRequests.map((req) => (
                <article key={req._id} className="notification-card unread expense-card">
                  <div className="card-header-row">
                    <h3>{req.expenseType === "daily_expense" ? "Daily Bazar" : "Monthly Utility"} Request</h3>
                    <span className="time-stamp">{prettyDate(req.createdAt)}</span>
                  </div>
                  <p className="card-details">
                    <strong>Requester:</strong> {req.requesterId?.name || "Member"} <br/>
                    <strong>Item/Utility:</strong> {req.name} • <strong>Amount:</strong> ৳{req.amount} • <strong>Date of Expense:</strong> {req.date ? new Date(req.date).toLocaleDateString() : ""}
                  </p>
                  <div className="btn-group">
                    <button className="btn-approve" onClick={() => handleExpenseRequestAction(req._id, "approved")}>
                      Approve
                    </button>
                    <button className="btn-decline" onClick={() => handleExpenseRequestAction(req._id, "rejected")}>
                      Decline
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Notices Section */}
          <div className="notification-section">
            <h2>
              <i className="fas fa-bullhorn"></i> Mess Notices
            </h2>
            {loading ? (
              <div className="notification-card info-card">
                <p>Loading notices...</p>
              </div>
            ) : !user?.messId ? (
              <div className="notification-card info-card">
                <p>You are not in a mess yet.</p>
              </div>
            ) : errorMsg ? (
              <div className="notification-card info-card error-card">
                <p>{errorMsg}</p>
              </div>
            ) : notices.length === 0 ? (
              <div className="notification-card info-card">
                <p>No notices yet.</p>
              </div>
            ) : (
              notices.map((n) => {
                const isUnread = !n.isRead;
                const priority = ["normal", "important", "urgent"].includes(n.priority) ? n.priority : "normal";

                return (
                  <article key={n._id} className={`notification-card ${isUnread ? "unread" : ""}`} data-id={n._id}>
                    <div className="card-header-row">
                      <h3>{n.title}</h3>
                      <span className={`priority ${priority}`}>{priority.toUpperCase()}</span>
                    </div>
                    <p>{n.content}</p>
                    <div className="meta">
                      <span><i className="fas fa-user"></i> By: {n.createdByName || "Manager"}</span>
                      <span><i className="fas fa-calendar-alt"></i> Posted: {prettyDate(n.createdAt)}</span>
                      {n.expiresAt && <span><i className="fas fa-clock"></i> Expires: {prettyDate(n.expiresAt)}</span>}
                    </div>
                    {isUnread ? (
                      <button className="mark-read" type="button" onClick={() => handleMarkAsRead(n._id)}>
                        Mark as Read
                      </button>
                    ) : (
                      <button className="mark-read read-state" type="button" disabled>
                        ✓ Read
                      </button>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </div>
      </section>
    </DashboardLayout>
  );
}
