import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout";
import CONFIG from "../config";

export default function MyMess() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [mess, setMess] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pendingRequest, setPendingRequest] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    try {
      const storedUser = JSON.parse(localStorage.getItem("user") || "null");
      setUser(storedUser);
    } catch (e) {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    if (!user) return;

    const fetchPendingRequest = async () => {
      const token = localStorage.getItem("token");
      if (!token) return;
      try {
        const uid = user._id || user.id;
        const res = await fetch(`${CONFIG.API_BASE_URL}/api/joinRequest?userId=${encodeURIComponent(uid)}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const payload = await res.json();
          const requests = Array.isArray(payload?.joinRequests) ? payload.joinRequests : [];
          // Find any pending request
          const pending = requests.find((r) => r.status === "pending");
          if (pending) {
            setPendingRequest(pending);
          }
        }
      } catch (err) {
        console.error("Failed to fetch pending requests:", err);
      } finally {
        setLoading(false);
      }
    };

    if (!user.messId) {
      fetchPendingRequest();
      return;
    }

    const fetchMessDetails = async () => {
      try {
        const res = await fetch(`${CONFIG.API_BASE_URL}/api/mess/${encodeURIComponent(user.messId)}`);
        if (res.ok) {
          const data = await res.json();
          setMess(data);
        }
      } catch (err) {
        console.error("Failed to fetch mess details:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchMessDetails();
  }, [user]);

  const handleCancelRequest = async (requestId) => {
    if (!requestId) return;
    const confirmCancel = window.confirm("Are you sure you want to cancel this join request?");
    if (!confirmCancel) return;

    setCancelling(true);
    const token = localStorage.getItem("token");
    try {
      const res = await fetch(`${CONFIG.API_BASE_URL}/api/joinRequest/${encodeURIComponent(requestId)}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (res.ok) {
        alert("Join request cancelled successfully.");
        setPendingRequest(null);
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.message || "Failed to cancel request.");
      }
    } catch (err) {
      console.error("Cancel request error:", err);
      alert("Network error. Please try again.");
    } finally {
      setCancelling(false);
    }
  };

  const formatAmount = (value) => {
    const numeric = Number(value) || 0;
    return numeric.toFixed(2);
  };

  const getPhoneHref = (phone) => {
    const raw = String(phone || "").trim();
    const digits = raw.replace(/\D/g, "");
    if (digits.length >= 8) {
      return `tel:${digits}`;
    }
    return null;
  };

  if (loading) {
    return (
      <DashboardLayout pageTitle="My Mess">
        <div style={{ color: "white", padding: "20px" }}>Loading mess details...</div>
      </DashboardLayout>
    );
  }

  // User has not joined a mess yet
  if (!user?.messId) {
    return (
      <DashboardLayout pageTitle="My Mess">
        <section className="mess-section">
          {pendingRequest ? (
            <div 
              className="mess-card glass-card pending-request-card" 
              style={{ 
                border: "1px solid var(--dash-cyan)",
                boxShadow: "0 0 25px rgba(34, 211, 238, 0.15)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                padding: "30px",
                borderRadius: "20px"
              }}
            >
              <div style={{ fontSize: "2.5rem", marginBottom: "15px" }}>⏳</div>
              <h2 className="mess-title" style={{ color: "var(--dash-cyan)", textAlign: "center", marginBottom: "10px" }}>
                Join Request Pending
              </h2>
              <p style={{ color: "#a3b3c9", textAlign: "center", marginBottom: "20px", maxWidth: "360px", lineHeight: "1.5" }}>
                Your request to join <strong>{pendingRequest.messId?.messName || "the mess"}</strong> is waiting for approval from the manager.
              </p>
              
              <div 
                className="request-details" 
                style={{ 
                  background: "rgba(255, 255, 255, 0.04)", 
                  padding: "15px 20px", 
                  borderRadius: "12px", 
                  marginBottom: "25px",
                  width: "100%",
                  maxWidth: "340px",
                  boxSizing: "border-box"
                }}
              >
                <div style={{ margin: "6px 0", color: "#e2e8f0" }}>
                  <strong>Mess Name:</strong> {pendingRequest.messId?.messName || "N/A"}
                </div>
                <div style={{ margin: "6px 0", color: "#e2e8f0" }}>
                  <strong>Manager:</strong> {pendingRequest.adminId?.name || "Unknown"}
                </div>
                {pendingRequest.adminId?.phone && (
                  <div style={{ margin: "6px 0", color: "#e2e8f0" }}>
                    <strong>Manager Phone:</strong> {pendingRequest.adminId.phone}
                  </div>
                )}
                <div style={{ margin: "6px 0", color: "#e2e8f0" }}>
                  <strong>Sent On:</strong> {new Date(pendingRequest.createdAt).toLocaleDateString()}
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "center", width: "100%" }}>
                <button 
                  onClick={() => handleCancelRequest(pendingRequest._id)}
                  disabled={cancelling}
                  style={{
                    background: "rgba(239, 68, 68, 0.15)",
                    border: "1px solid #ef4444",
                    color: "#f87171",
                    padding: "10px 24px",
                    borderRadius: "10px",
                    cursor: "pointer",
                    fontWeight: "600",
                    transition: "all 0.3s ease"
                  }}
                >
                  {cancelling ? "Cancelling..." : "Cancel Request"}
                </button>
              </div>
            </div>
          ) : (
            <div className="mess-card glass-card">
              <h2 className="mess-title">You Haven't Joined a Mess Yet</h2>
              <p style={{ color: "#b9ffed", marginBottom: "20px", textAlign: "center" }}>
                Create or join a mess to get started
              </p>
              <div className="links">
                <Link to="/create-mess">Create Mess</Link>
                <Link to="/join-mess">Join Mess</Link>
              </div>
            </div>
          )}
        </section>
      </DashboardLayout>
    );
  }

  const currentMealRate = mess ? formatAmount(mess.avgMealRate) : "0.00";
  const previousMealRate = mess ? formatAmount(mess.previousMealRate) : "0.00";

  return (
    <DashboardLayout pageTitle="My Mess">
      <section className="mess-section">
        {mess && (
          <div className="mess-card">
            <h2 className="mess-title">
              <i className="fas fa-hotel"></i> {mess.messName || "Mess"}
            </h2>
            <div className="mess-info">
              <table className="glass-table">
                <tbody>
                  <tr>
                    <th>Manager</th>
                    <td>{mess.managerName || "Unknown"}</td>
                  </tr>
                  <tr>
                    <th>Manager phone</th>
                    <td>
                      {mess.managerPhone ? (
                        getPhoneHref(mess.managerPhone) ? (
                          <a className="phone-link" href={getPhoneHref(mess.managerPhone)}>
                            {mess.managerPhone}
                          </a>
                        ) : (
                          mess.managerPhone
                        )
                      ) : (
                        <span style={{ color: "var(--dash-muted)" }}>Not on file</span>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <th>Available Seats</th>
                    <td>
                      {mess.availableSeats} / {mess.totalSeats}
                    </td>
                  </tr>
                  <tr>
                    <th>Current Meal Rate</th>
                    <td>৳ {currentMealRate}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="comparison">
              <h3>Previous Meal Rate Comparison</h3>
              <div className="rate-bar">
                <span>Previous: ৳{previousMealRate}</span>
                <div className="bar">
                  <div className="bar-fill previous" style={{ width: "80%" }}></div>
                </div>
              </div>
              <div className="rate-bar">
                <span>Current: ৳{currentMealRate}</span>
                <div className="bar">
                  <div className="bar-fill" style={{ width: "90%" }}></div>
                </div>
              </div>
            </div>

            <div className="links">
              <Link to="/members">Members</Link>
              <Link to="/daily-expenses">Expense List</Link>
            </div>
          </div>
        )}
      </section>
    </DashboardLayout>
  );
}
