import React, { useState, useEffect } from "react";
import DashboardLayout from "../components/DashboardLayout";
import CONFIG from "../config";

export default function Members() {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [toast, setToast] = useState({ text: "", isError: false });

  // Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMember, setDrawerMember] = useState(null);

  const showToast = (text, isError = false) => {
    setToast({ text, isError });
    setTimeout(() => {
      setToast({ text: "", isError: false });
    }, 2200);
  };

  const parseNotes = (noteText) => {
    const clean = String(noteText || "").trim();
    if (!clean) return [];
    return clean
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((entry, idx) => ({ id: `${idx}-${entry}`, text: entry }));
  };

  useEffect(() => {
    const loadMembers = async () => {
      try {
        const token = localStorage.getItem("token");
        let user = null;

        try {
          user = JSON.parse(localStorage.getItem("user") || "null");
        } catch (error) {
          user = null;
        }

        if (token) {
          try {
            const profileResponse = await fetch(`${CONFIG.API_BASE_URL}/api/user/me`, {
              headers: { Authorization: `Bearer ${token}` },
            });

            if (profileResponse.ok) {
              const profilePayload = await profileResponse.json();
              if (profilePayload?.user) {
                user = profilePayload.user;
                localStorage.setItem("user", JSON.stringify(profilePayload.user));
              }
            }
          } catch (error) {
            console.error("Failed to refresh user profile:", error);
          }
        }

        if (!user || !user.messId) {
          setErrorMsg("You have not joined a mess yet.");
          showToast("You are not currently in a mess.", true);
          setLoading(false);
          return;
        }

        const response = await fetch(`${CONFIG.API_BASE_URL}/api/mess/${encodeURIComponent(user.messId)}/members`);
        if (!response.ok) {
          throw new Error("Failed to load members");
        }

        const payload = await response.json();
        const membersList = Array.isArray(payload?.members) ? payload.members : [];
        const normalizedMembers = membersList
          .filter((m) => m?._id || m?.name)
          .map((m) => ({
            id: m?._id || m?.id || "",
            name: m?.name || "Unknown",
            phone: m?.phone || "",
            email: m?.email || "",
            roleLabel: m?.role === "manager" ? "Manager" : "Member",
            dueAmount: Number(m?.dueAmount) || 0,
            memberNote: m?.memberNote || "",
            createdAt: m?.createdAt || null,
          }));

        // Deduplicate
        const seen = new Set();
        const deduped = normalizedMembers.filter((item) => {
          const key = item.id || item.name;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });

        setMembers(deduped);
      } catch (error) {
        console.error("Member list load failed:", error);
        setErrorMsg("Unable to load members right now.");
        showToast("Unable to load members right now.", true);
      } finally {
        setLoading(false);
      }
    };

    loadMembers();
  }, []);

  return (
    <DashboardLayout pageTitle="Members">
      <div className="member-wrap">
        <div className="member-card glass-card">
          <h2>
            <i className="fas fa-users"></i> Members List
          </h2>
          <div className="table-scroll">
            <table className="glass-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Contact</th>
                  <th>Role</th>
                  <th>Outstanding Due</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="4">Loading members...</td>
                  </tr>
                ) : errorMsg ? (
                  <tr>
                    <td colSpan="4">{errorMsg}</td>
                  </tr>
                ) : members.length === 0 ? (
                  <tr>
                    <td colSpan="4">No joined members found.</td>
                  </tr>
                ) : (
                  members.map((member, idx) => (
                    <tr
                      key={member.id || idx}
                      onClick={() => {
                        setDrawerMember(member);
                        setDrawerOpen(true);
                      }}
                      style={{ cursor: "pointer" }}
                      className="clickable-row"
                    >
                      <td>{member.name}</td>
                      <td>{member.phone || member.email || "N/A"}</td>
                      <td>{member.roleLabel}</td>
                      <td className={member.dueAmount > 0 ? "color-red" : "color-green"} style={{ fontWeight: "600" }}>
                        ৳ {member.dueAmount.toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Profile Drawer */}
      <div
        className={`drawer-overlay ${drawerOpen ? "open" : ""}`}
        id="memberDrawerOverlay"
        onClick={() => setDrawerOpen(false)}
      ></div>
      <aside className={`member-drawer ${drawerOpen ? "open" : ""}`} id="memberDrawer">
        <div className="drawer-header">
          <h2>{drawerMember?.name || "Member Details"}</h2>
          <button className="drawer-close-btn" type="button" onClick={() => setDrawerOpen(false)}>
            ✕
          </button>
        </div>
        {drawerMember && (
          <div className="drawer-content">
            <section className="drawer-section">
              <h3>Profile Details</h3>
              <div className="drawer-grid">
                <div>
                  <div className="drawer-key">Email</div>
                  <div className="drawer-value">{drawerMember.email || "N/A"}</div>
                </div>
                <div>
                  <div className="drawer-key">Phone</div>
                  <div className="drawer-value">{drawerMember.phone || "N/A"}</div>
                </div>
                <div>
                  <div className="drawer-key">Role</div>
                  <div className="drawer-value">{drawerMember.roleLabel}</div>
                </div>
                <div>
                  <div className="drawer-key">Join Date</div>
                  <div className="drawer-value">
                    {drawerMember.createdAt ? new Date(drawerMember.createdAt).toLocaleDateString() : "N/A"}
                  </div>
                </div>
                <div>
                  <div className="drawer-key">Current Due Balance</div>
                  <div className="drawer-value" style={{ color: drawerMember.dueAmount > 0 ? "#ff8c8c" : "#00ffb7", fontWeight: "bold" }}>
                    ৳ {drawerMember.dueAmount.toLocaleString()}
                  </div>
                </div>
              </div>
            </section>
            
            <section className="drawer-section">
              <h3>Notes & Payments Timeline</h3>
              <div className="timeline">
                {parseNotes(drawerMember.memberNote).length ? (
                  parseNotes(drawerMember.memberNote).map((n) => (
                    <div key={n.id} className="timeline-item">
                      <div className="timeline-meta">Activity Log</div>
                      <div className="timeline-note">{n.text}</div>
                    </div>
                  ))
                ) : (
                  <div className="timeline-item">
                    <div className="timeline-note">No notes or payments timeline recorded yet.</div>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </aside>

      {toast.text && (
        <div className="toast-container" style={{ position: "fixed", top: "20px", right: "20px", zIndex: 4000 }}>
          <div
            className={`toast ${toast.isError ? "error" : ""}`}
            style={{
              padding: "10px 14px",
              borderRadius: "8px",
              fontSize: "0.9em",
              fontWeight: "600",
              color: "#0a192f",
              boxShadow: "0 8px 20px rgba(0, 0, 0, 0.25)",
              background: toast.isError ? "#ff8c8c" : "var(--dash-cyan)",
              opacity: 1,
              transform: "translateY(0)",
              transition: "all 0.2s ease",
            }}
          >
            {toast.text}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
