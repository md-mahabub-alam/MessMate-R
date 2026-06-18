import React, { useState, useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import CONFIG from "../config";

export default function MessContact() {
  const navigate = useNavigate();
  const { messId } = useParams();
  
  const [mess, setMess] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  
  // Modal state for sending join request
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [requestMessage, setRequestMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    // Load local user session
    try {
      const storedUser = JSON.parse(localStorage.getItem("user") || "null");
      setUser(storedUser);
    } catch (e) {
      console.error(e);
    }

    const fetchMessDetails = async () => {
      try {
        const res = await fetch(`${CONFIG.API_BASE_URL}/api/mess/${encodeURIComponent(messId)}`);
        if (res.ok) {
          const data = await res.json();
          setMess(data);
        } else {
          const data = await res.json().catch(() => ({}));
          setError(data.message || "Failed to load mess details.");
        }
      } catch (err) {
        console.error("Error loading mess details:", err);
        setError("Network error. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    if (messId) {
      fetchMessDetails();
    } else {
      setError("No mess ID provided.");
      setLoading(false);
    }
  }, [messId]);

  const handleJoinClick = () => {
    const token = localStorage.getItem("token");
    if (!token) {
      alert("⚠️ You must be logged in to send a joining request.");
      navigate("/login");
      return;
    }
    if (user && user.messId) {
      alert("⚠️ You have already joined a mess.");
      return;
    }
    setIsModalOpen(true);
  };

  const handleRequestSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem("token");
    if (!token || !user) {
      navigate("/login");
      return;
    }

    setSubmitting(true);
    try {
      const uid = user._id || user.id;
      const response = await fetch(`${CONFIG.API_BASE_URL}/api/joinRequest/create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          messId,
          userId: uid,
          message: requestMessage.trim(),
          isAuthenticated: true // enables direct manager approval
        }),
      });

      const data = await response.json();

      if (response.ok || response.status === 201) {
        alert("✅ " + (data.message || "Join request sent successfully!"));
        setIsModalOpen(false);
        navigate("/mymess");
      } else {
        alert("❌ " + (data.message || "Failed to send request."));
      }
    } catch (err) {
      console.error("Submit request error:", err);
      alert("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100vh", color: "#00ffb7" }}>
        Loading mess details...
      </div>
    );
  }

  if (error || !mess) {
    return (
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", height: "100vh", color: "white" }}>
        <h2>Error</h2>
        <p>{error || "Mess details could not be found."}</p>
        <Link to="/" style={{ color: "#00ffb7", textDecoration: "none", marginTop: "15px" }}>← Back to Search</Link>
      </div>
    );
  }

  const hasSeats = mess.availableSeats > 0;
  const currentMealRate = Number(mess.avgMealRate || 0).toFixed(2);
  const locationStr = mess.location 
    ? `${mess.location.areaThana}, ${mess.location.district}, ${mess.location.division}`
    : "N/A";

  return (
    <>
      <header>
        <div className="navbar" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", maxWidth: "1200px", margin: "0 auto", padding: "10px 20px" }}>
          <Link to="/" className="back-link" style={{ color: "white", textDecoration: "none", fontWeight: "500" }}>
            <i className="fas fa-arrow-left"></i> Back to Search
          </Link>
          <Link to="/" className="logo">
            Mess<span className="logo-accent">Mate</span>
          </Link>
        </div>
      </header>

      <div className="container" style={{ width: "90%", maxWidth: "1000px", margin: "30px auto", padding: "30px", background: "rgba(255, 255, 255, 0.05)", borderRadius: "20px", boxShadow: "0 0 20px rgba(0, 255, 183, 0.2)", backdropFilter: "blur(10px)" }}>
        <h1 style={{ textAlign: "center", color: "#00ffb7", marginBottom: "30px", fontSize: "2.2em", borderBottom: "2px solid rgba(0, 255, 183, 0.1)", paddingBottom: "15px" }}>
          {mess.messName}
        </h1>

        <div className="content-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "40px" }}>
          
          <div className="main-info">
            <div className="overview-card" style={{ background: "rgba(255, 255, 255, 0.08)", padding: "25px", borderRadius: "15px", marginBottom: "30px" }}>
              <h2 style={{ color: "white", fontSize: "1.4em", marginTop: 0, marginBottom: "20px", borderBottom: "1px solid rgba(255, 255, 255, 0.1)", paddingBottom: "5px" }}>
                🏠 Mess Overview
              </h2>
              <ul className="info-list" style={{ listStyle: "none", padding: 0, margin: 0 }}>
                <li style={{ padding: "10px 0", display: "flex", justifyContent: "space-between", borderBottom: "1px dotted rgba(255, 255, 255, 0.05)", fontSize: "0.95em" }}>
                  <span>Location</span><strong style={{ color: "#00ffb7", fontWeight: "600" }}>{locationStr}</strong>
                </li>
                <li style={{ padding: "10px 0", display: "flex", justifyContent: "space-between", borderBottom: "1px dotted rgba(255, 255, 255, 0.05)", fontSize: "0.95em" }}>
                  <span>Total Seats</span><strong style={{ color: "#00ffb7", fontWeight: "600" }}>{mess.totalSeats}</strong>
                </li>
                <li style={{ padding: "10px 0", display: "flex", justifyContent: "space-between", borderBottom: "1px dotted rgba(255, 255, 255, 0.05)", fontSize: "0.95em" }}>
                  <span>Available Seats</span><strong style={{ color: "#00ffb7", fontWeight: "600" }}>{mess.availableSeats}</strong>
                </li>
                <li style={{ padding: "10px 0", display: "flex", justifyContent: "space-between", borderBottom: "1px dotted rgba(255, 255, 255, 0.05)", fontSize: "0.95em" }}>
                  <span>Joining Process</span><strong style={{ color: "#00ffb7", fontWeight: "600" }}>Requires Manager Approval</strong>
                </li>
              </ul>
            </div>
            
            <div className="pricing-card" style={{ background: "rgba(255, 255, 255, 0.08)", padding: "25px", borderRadius: "15px", marginBottom: "30px" }}>
              <h2 style={{ color: "white", fontSize: "1.4em", marginTop: 0, marginBottom: "20px", borderBottom: "1px solid rgba(255, 255, 255, 0.1)", paddingBottom: "5px" }}>
                💰 Cost Details
              </h2>
              <ul className="info-list" style={{ listStyle: "none", padding: 0, margin: 0 }}>
                <li style={{ padding: "10px 0", display: "flex", justifyContent: "space-between", borderBottom: "1px dotted rgba(255, 255, 255, 0.05)", fontSize: "0.95em" }}>
                  <span>Current Meal Rate</span><strong style={{ color: "#00ffb7", fontWeight: "600" }}>৳ {currentMealRate} per meal</strong>
                </li>
              </ul>
              <div 
                className="available-seats" 
                style={{ 
                  textAlign: "center", 
                  padding: "10px", 
                  borderRadius: "8px", 
                  fontWeight: "600", 
                  background: hasSeats ? "rgba(40, 255, 138, 0.15)" : "rgba(239, 68, 68, 0.15)", 
                  color: hasSeats ? "#28ff8a" : "#f87171", 
                  marginTop: "20px" 
                }}
              >
                ✨ <strong>{hasSeats ? `${mess.availableSeats} Seats Available!` : "Mess is currently full!"}</strong>
              </div>
            </div>
          </div>

          <div className="sidebar">
            <div className="contact-card" style={{ background: "rgba(255, 255, 255, 0.08)", padding: "25px", borderRadius: "15px", height: "fit-content" }}>
              <h2 style={{ color: "white", fontSize: "1.4em", marginTop: 0, marginBottom: "20px", borderBottom: "1px solid rgba(255, 255, 255, 0.1)", paddingBottom: "5px" }}>
                📞 Contact Manager
              </h2>
              <div className="contact-info" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "15px", padding: "12px", background: "rgba(0, 255, 183, 0.05)", borderRadius: "8px", color: "white" }}>
                  <i className="fas fa-user" style={{ color: "#00ffb7" }}></i>
                  <span>Manager: {mess.managerName || "N/A"}</span>
                </div>
                {mess.managerPhone && (
                  <a href={`tel:${mess.managerPhone}`} style={{ display: "flex", alignItems: "center", gap: "15px", padding: "12px", background: "rgba(0, 255, 183, 0.05)", borderRadius: "8px", color: "white", textDecoration: "none" }}>
                    <i className="fas fa-phone" style={{ color: "#28ff8a" }}></i>
                    <span>{mess.managerPhone}</span>
                  </a>
                )}
                {mess.managerEmail && (
                  <a href={`mailto:${mess.managerEmail}`} style={{ display: "flex", alignItems: "center", gap: "15px", padding: "12px", background: "rgba(0, 255, 183, 0.05)", borderRadius: "8px", color: "white", textDecoration: "none" }}>
                    <i className="fas fa-envelope" style={{ color: "#f4c430" }}></i>
                    <span>{mess.managerEmail}</span>
                  </a>
                )}
              </div>
            </div>
            
            <div className="contact-card" style={{ background: "rgba(255, 255, 255, 0.08)", padding: "25px", borderRadius: "15px", height: "fit-content", marginTop: "20px" }}>
              <h2 style={{ color: "white", fontSize: "1.4em", marginTop: 0, marginBottom: "20px", borderBottom: "1px solid rgba(255, 255, 255, 0.1)", paddingBottom: "5px" }}>
                Join Mess
              </h2>
              <p style={{ color: "#a3b3c9", fontSize: "0.9em", marginBottom: "15px", lineHeight: "1.4" }}>
                Ready to move in? Submit a joining request to wait for the manager's review.
              </p>
              <button 
                style={{ width: "100%", padding: "12px", background: "#00ffb7", border: "none", borderRadius: "10px", fontWeight: "600", cursor: "pointer", color: "#0b192c" }}
                onClick={handleJoinClick}
                disabled={!hasSeats}
              >
                {hasSeats ? "Send Join Request" : "Mess Full"}
              </button>
            </div>
          </div>
          
        </div>
      </div>

      {/* Join Request Custom Message Modal */}
      {isModalOpen && (
        <div 
          className="modal-overlay" 
          style={{ 
            position: "fixed", 
            top: 0, 
            left: 0, 
            right: 0, 
            bottom: 0, 
            background: "rgba(0,0,0,0.7)", 
            display: "flex", 
            justifyContent: "center", 
            alignItems: "center", 
            zIndex: 1000 
          }}
          onClick={(e) => { if (e.target.className === "modal-overlay") setIsModalOpen(false); }}
        >
          <div 
            className="modal-content" 
            style={{ 
              background: "#0f172a", 
              border: "1px solid rgba(0, 255, 183, 0.3)", 
              borderRadius: "15px", 
              padding: "25px", 
              width: "90%", 
              maxWidth: "450px" 
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
              <h3 style={{ margin: 0, color: "#00ffb7" }}>Join {mess.messName}</h3>
              <button 
                className="close-btn"
                onClick={() => setIsModalOpen(false)}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleRequestSubmit}>
              <div style={{ marginBottom: "20px" }}>
                <label style={{ display: "block", color: "#b9ffed", marginBottom: "8px", fontSize: "0.9em" }}>
                  Message to Manager (Optional)
                </label>
                <textarea
                  placeholder="e.g. Hi! I'm interested in renting a seat in your mess. Please accept my request."
                  value={requestMessage}
                  onChange={(e) => setRequestMessage(e.target.value)}
                  style={{
                    width: "100%",
                    height: "100px",
                    background: "rgba(255,255,255,0.08)",
                    border: "none",
                    borderRadius: "8px",
                    color: "white",
                    padding: "10px",
                    outline: "none",
                    resize: "none",
                    boxSizing: "border-box"
                  }}
                ></textarea>
              </div>
              <button 
                type="submit" 
                disabled={submitting}
                style={{ 
                  width: "100%", 
                  padding: "12px", 
                  background: "#00ffb7", 
                  border: "none", 
                  borderRadius: "10px", 
                  fontWeight: "600", 
                  cursor: "pointer", 
                  color: "#0b192c" 
                }}
              >
                {submitting ? "Sending..." : "Submit Join Request"}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
