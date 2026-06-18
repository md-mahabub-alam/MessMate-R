import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout";
import CONFIG from "../config";

export default function Profile() {
  const navigate = useNavigate();
  const [profileUser, setProfileUser] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [toast, setToast] = useState({ text: "", isError: false });

  const showToast = (text, isError = false) => {
    setToast({ text, isError });
    setTimeout(() => {
      setToast({ text: "", isError: false });
    }, 2200);
  };

  const decodeToken = (token) => {
    try {
      const payload = token.split(".")[1];
      const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
      const decoded = atob(normalized);
      return JSON.parse(decoded);
    } catch (error) {
      return null;
    }
  };

  const getStoredUser = () => {
    try {
      const raw = localStorage.getItem("user");
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  };

  const formatCurrency = (amount) => {
    const numericAmount = Number(amount) || 0;
    return `BDT ${numericAmount.toLocaleString()}`;
  };

  const formatTxDate = (value) => {
    if (!value) return "Date unknown";
    try {
      return new Date(value).toLocaleString();
    } catch {
      return "Date unknown";
    }
  };

  const safeParseArray = (key) => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return [];
    }
  };

  const loadProfile = async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/login");
      return;
    }

    let user = null;
    try {
      const response = await fetch(`${CONFIG.API_BASE_URL}/api/user/me`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        user = data.user || null;
        if (user) {
          localStorage.setItem("user", JSON.stringify(user));
        }
      }
    } catch (error) {
      console.error("Profile fetch failed:", error);
    }

    if (!user) {
      const tokenPayload = decodeToken(token) || {};
      const storedUser = getStoredUser() || {};
      user = {
        name: storedUser.name || tokenPayload.email?.split("@")[0] || "Member",
        email: tokenPayload.email || storedUser.email || "Not available",
        phone: storedUser.phone || "Not available",
        messName: storedUser.messName || "No Mess Joined",
        messId: storedUser.messId || null,
        role: storedUser.role || "none",
        mealsThisMonth: storedUser.mealsThisMonth || 0,
        mealCostThisMonth: storedUser.mealCostThisMonth || 0,
        sharedExpense: storedUser.sharedExpense || 0,
        balance: storedUser.balance || 0,
        totalPaid: storedUser.totalPaid || 0,
        totalDue: storedUser.totalDue || 0,
        dueHistory: storedUser.dueHistory || [],
        paymentHistory: storedUser.paymentHistory || [],
      };
    }

    setProfileUser(user);
  };

  useEffect(() => {
    loadProfile();
  }, [navigate]);

  const handleLogout = async () => {
    const shouldLogout = window.confirm("Log out from your account now?");
    if (!shouldLogout) return;

    const token = localStorage.getItem("token");
    try {
      await fetch(`${CONFIG.API_BASE_URL}/api/user/logout`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    } catch (error) {
      console.error("Logout request failed:", error);
    } finally {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      showToast("Logged out successfully");
      setTimeout(() => {
        navigate("/");
      }, 750);
    }
  };

  if (!profileUser) {
    return (
      <DashboardLayout pageTitle="Profile">
        <div style={{ color: "white", padding: "20px" }}>Loading profile details...</div>
      </DashboardLayout>
    );
  }

  const hasApiFinance =
    typeof profileUser.totalPaid === "number" &&
    typeof profileUser.totalDue === "number";

  let dueLines = [];
  let paidLines = [];
  let dueTotalDisplay = formatCurrency(0);
  let paidTotalDisplay = formatCurrency(0);

  if (hasApiFinance) {
    dueTotalDisplay = formatCurrency(profileUser.totalDue);
    paidTotalDisplay = formatCurrency(profileUser.totalPaid);

    dueLines = Array.isArray(profileUser.dueHistory)
      ? profileUser.dueHistory.map((row) => {
          const note = row.note ? String(row.note) : "Due updated";
          return `${formatTxDate(row.createdAt)} — ${note} — ${formatCurrency(row.amount)}`;
        })
      : [];

    paidLines = Array.isArray(profileUser.paymentHistory)
      ? profileUser.paymentHistory.map((row) => {
          const method = row.paymentMethod ? String(row.paymentMethod) : "payment";
          const note = row.note ? String(row.note) : "";
          const tail = note ? ` (${note})` : "";
          return `${formatTxDate(row.createdAt)} — ${method}${tail} — ${formatCurrency(row.amount)}`;
        })
      : [];
  } else {
    const dues = safeParseArray("memberDues");
    const paidHistory = safeParseArray("paymentHistory");

    if (dues.length || paidHistory.length) {
      const totalDue = dues.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
      const totalPaid = paidHistory.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
      dueTotalDisplay = formatCurrency(totalDue);
      paidTotalDisplay = formatCurrency(totalPaid);

      dueLines = dues.map((item) => `${item.cause || "Unspecified due"} - ${formatCurrency(item.amount)}`);
      paidLines = paidHistory.map(
        (item) => `${item.date || "Date unknown"} - ${item.cause || "Payment"} - ${formatCurrency(item.amount)}`
      );
    } else {
      dueLines = ["Sign in to load mess finance from the server."];
      paidLines = ["Sign in to load mess finance from the server."];
    }
  }

  const isBalanceNegative = typeof profileUser.balance === "number" && profileUser.balance < 0;
  const isBalancePositive = typeof profileUser.balance === "number" && profileUser.balance >= 0;

  return (
    <DashboardLayout pageTitle="Profile">
      <div className="profile-grid">
        <aside className="panel identity">
          <div style={{ cursor: "pointer" }} onClick={() => setIsModalOpen(true)}>
            <div className="identity-badge" aria-hidden="true">👤</div>
          </div>
          <div className="title">{profileUser.name || "Not available"}</div>
          <div className="muted">
            Member of <strong>{profileUser.messName || "No Mess Joined"}</strong>
          </div>
          <div className="stats">
            <div className="stat">
              <div className="val">
                {profileUser.messId ? String(Number(profileUser.mealsThisMonth) || 0) : "—"}
              </div>
              <div className="lbl">Meals (month)</div>
            </div>
            <div className="stat">
              <div className="val">
                {profileUser.messId ? formatCurrency(Number(profileUser.mealCostThisMonth) || 0) : "—"}
              </div>
              <div className="lbl">Meal cost</div>
            </div>
            <div className="stat">
              <div className="val">
                {profileUser.messId ? formatCurrency(Number(profileUser.sharedExpense) || 0) : "—"}
              </div>
              <div className="lbl">Shared cost</div>
            </div>
            <div className="stat">
              <div
                className={`val ${isBalanceNegative ? "balance-negative" : ""} ${
                  isBalancePositive ? "balance-positive" : ""
                }`}
              >
                {typeof profileUser.balance === "number" ? formatCurrency(profileUser.balance) : "—"}
              </div>
              <div className="lbl">Balance</div>
            </div>
          </div>
          <div className="actions">
            <Link className="btn" to="/manage-profile">Manage Profile</Link>
            <Link className="btn" to="/mymess">My Mess</Link>
          </div>
        </aside>

        <section style={{ display: "grid", gap: "16px" }}>
          <div className="panel">
            <div className="title">Profile Details</div>
            <div className="kv">
              <div className="row">
                <div className="k">Email</div>
                <div className="v">{profileUser.email || "Not available"}</div>
              </div>
              <div className="row">
                <div className="k">Phone</div>
                <div className="v">{profileUser.phone || "Not available"}</div>
              </div>
              <div className="row">
                <div className="k">Mess Name</div>
                <div className="v">{profileUser.messName || "No Mess Joined"}</div>
              </div>
              <div className="row">
                <div className="k">Last Login</div>
                <div className="v">{new Date().toLocaleString()}</div>
              </div>
            </div>
          </div>

          <div className="panel finance">
            <div className="fin">
              <h3>Total Due</h3>
              <div className="amt">{dueTotalDisplay}</div>
              <ul>
                {dueLines.length ? (
                  dueLines.map((line, idx) => <li key={idx}>{line}</li>)
                ) : (
                  <li>No due records yet.</li>
                )}
              </ul>
            </div>
            <div className="fin">
              <h3>Paid to Date</h3>
              <div className="amt">{paidTotalDisplay}</div>
              <ul>
                {paidLines.length ? (
                  paidLines.map((line, idx) => <li key={idx}>{line}</li>)
                ) : (
                  <li>No payments recorded yet.</li>
                )}
              </ul>
            </div>
          </div>
        </section>
      </div>

      {isModalOpen && (
        <div className="profile-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <button className="modal-close" onClick={() => setIsModalOpen(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="title">{profileUser.name || "Not available"}</div>
              <div className="muted">{profileUser.email || "Not available"}</div>
              <div className="modal-actions">
                <Link className="btn" to="/manage-profile" onClick={() => setIsModalOpen(false)}>
                  Manage Profile
                </Link>
                <button className="btn" onClick={handleLogout} type="button">Log out</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast.text && (
        <div className="toast-container" style={{ position: "fixed", bottom: "20px", right: "20px", zIndex: 4000 }}>
          <div
            className={`toast ${toast.isError ? "error" : ""}`}
            style={{
              padding: "10px 14px",
              borderRadius: "8px",
              fontSize: "0.9em",
              fontWeight: "600",
              color: "#0a192f",
              boxShadow: "0 8px 20px rgba(0, 0, 0, 0.25)",
              background: toast.isError ? "#ff8c8c" : "#00ffb7",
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
