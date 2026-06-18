import React, { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import CONFIG from "../config";

export default function DashboardLayout({ children, pageTitle = "" }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [isCollapsed, setIsCollapsed] = useState(() => {
    return localStorage.getItem("messmateSidebarCollapsed") === "1";
  });
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [noticeCount, setNoticeCount] = useState(0);

  // Set body class for dashboard theme
  useEffect(() => {
    document.body.className = "messmate-shell-page";
    return () => {
      document.body.className = "";
    };
  }, []);

  // Authenticate & load user details
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/login");
      return;
    }

    // Load from localStorage for immediate render
    try {
      const storedUser = JSON.parse(localStorage.getItem("user") || "null");
      if (storedUser) {
        setUser(storedUser);
      }
    } catch (e) {
      console.error(e);
    }

    // Fetch latest profile from backend to sync local state
    const fetchProfile = async () => {
      try {
        const res = await fetch(`${CONFIG.API_BASE_URL}/api/user/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const payload = await res.json();
          if (payload?.user) {
            const normalizedId = payload.user._id || payload.user.id || null;
            const updatedUser = {
              ...payload.user,
              _id: normalizedId,
              id: normalizedId,
            };
            setUser(updatedUser);
            localStorage.setItem("user", JSON.stringify(updatedUser));
          }
        }
      } catch (err) {
        console.error("Failed to sync profile:", err);
      }
    };

    fetchProfile();
  }, [navigate]);

  // Handle notice count badge
  useEffect(() => {
    if (!user || !user.messId) return;
    const token = localStorage.getItem("token");
    if (!token) return;

    const fetchNoticeCount = async () => {
      try {
        const res = await fetch(
          `${CONFIG.API_BASE_URL}/api/notice/mess/${encodeURIComponent(user.messId)}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        if (res.ok) {
          const payload = await res.json();
          const notices = Array.isArray(payload?.notices) ? payload.notices : [];
          const unread = notices.filter((n) => !n?.isRead).length;
          setNoticeCount(unread);
        }
      } catch (err) {
        console.error("Notice count load failed:", err);
      }
    };

    fetchNoticeCount();
    // Poll notice count every 30 seconds
    const interval = setInterval(fetchNoticeCount, 30000);
    return () => clearInterval(interval);
  }, [user]);

  // Persist sidebar collapsed pref
  const toggleSidebar = () => {
    const nextVal = !isCollapsed;
    setIsCollapsed(nextVal);
    localStorage.setItem("messmateSidebarCollapsed", nextVal ? "1" : "0");
  };

  const handleLogout = () => {
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    navigate("/login");
  };

  if (!user) {
    return <div style={{ color: "white", padding: "20px" }}>Loading session...</div>;
  }

  const isManager = user.role === "manager";
  const userInitials = (user.name || "U").trim()[0].toUpperCase();
  const userName = user.name || "User";

  const getNavLinkClass = (paths) => {
    const currentPath = location.pathname;
    const isActive = Array.isArray(paths) 
      ? paths.includes(currentPath)
      : currentPath === paths;
    return isActive ? "active" : "";
  };

  return (
    <div className={`app-shell ${isCollapsed ? "is-collapsed" : ""} ${isMobileOpen ? "is-mobile-open" : ""}`}>
      {/* Backdrop for mobile drawer */}
      <div 
        className="sidebar-backdrop" 
        aria-hidden="true" 
        onClick={() => setIsMobileOpen(false)}
      ></div>

      {/* Sidebar Navigation */}
      <aside className="sidebar" aria-label="Main navigation">
        <div>
          <div className="sidebar-brand" onClick={() => navigate("/mymess")} style={{ cursor: "pointer" }}>
            <span className="sidebar-brand-text">Messmate</span>
            <span className="sidebar-brand-mark" aria-hidden="true">M</span>
          </div>
          
          <ul className="sidebar-nav">
            <li>
              <Link to="/" className={getNavLinkClass("/")} onClick={() => setIsMobileOpen(false)}>
                <span>🌐</span>
                <span className="nav-text">Home</span>
              </Link>
            </li>
            <li>
              <Link to="/mymess" className={getNavLinkClass(["/mymess", "/create-mess", "/join-mess"])} onClick={() => setIsMobileOpen(false)}>
                <span>🏠</span>
                <span className="nav-text">My Mess</span>
              </Link>
            </li>
            <li>
              <Link to="/members" className={getNavLinkClass("/members")} onClick={() => setIsMobileOpen(false)}>
                <span>👥</span>
                <span className="nav-text">Members</span>
              </Link>
            </li>
            <li>
              <Link to="/daily-expenses" className={getNavLinkClass(["/daily-expenses", "/expense"])} onClick={() => setIsMobileOpen(false)}>
                <span>📋</span>
                <span className="nav-text">Expense Records</span>
              </Link>
            </li>
            <li>
              <Link to="/payment" className={getNavLinkClass("/payment")} onClick={() => setIsMobileOpen(false)}>
                <span>💳</span>
                <span className="nav-text">Payments & Dues</span>
              </Link>
            </li>

            {isManager && (
              <li>
                <Link to="/meal-entry" className={getNavLinkClass(["/meal-entry", "/meal-list"])} onClick={() => setIsMobileOpen(false)}>
                  <span>🍽️</span>
                  <span className="nav-text">Meal Entry</span>
                </Link>
              </li>
            )}
            {isManager && (
              <li>
                <Link to="/manager" className={getNavLinkClass("/manager")} onClick={() => setIsMobileOpen(false)}>
                  <span>🛠️</span>
                  <span className="nav-text">Manager Dashboard</span>
                </Link>
              </li>
            )}
            {isManager && (
              <li>
                <Link to="/manage-member" className={getNavLinkClass("/manage-member")} onClick={() => setIsMobileOpen(false)}>
                  <span>🔧</span>
                  <span className="nav-text">Manage Members</span>
                </Link>
              </li>
            )}

            <li>
              <Link to="/report" className={getNavLinkClass("/report")} onClick={() => setIsMobileOpen(false)}>
                <span>🚩</span>
                <span className="nav-text">Report Manager</span>
              </Link>
            </li>
            <li>
              <Link to="/notifications" className={getNavLinkClass(["/notifications", "/notice-upload"])} onClick={() => setIsMobileOpen(false)}>
                <span>🔔</span>
                <span className="nav-text">Notifications</span>
                {noticeCount > 0 && (
                  <span className="notice-nav-badge" style={{
                    marginLeft: "auto",
                    minWidth: "20px",
                    height: "20px",
                    padding: "0 6px",
                    borderRadius: "999px",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "0.72rem",
                    fontWeight: "700",
                    background: "var(--dash-cyan)",
                    color: "#0f172a",
                    opacity: 1
                  }}>
                    {noticeCount}
                  </span>
                )}
              </Link>
            </li>
            {isManager && (
              <li>
                <Link to="/settings" className={getNavLinkClass("/settings")} onClick={() => setIsMobileOpen(false)}>
                  <span>⚙️</span>
                  <span className="nav-text">Settings</span>
                </Link>
              </li>
            )}
          </ul>
        </div>
        
        <ul className="sidebar-footer">
          <li>
            <Link to="/profile" className={getNavLinkClass(["/profile", "/manage-profile"])} onClick={() => setIsMobileOpen(false)}>
              <span>👤</span>
              <span className="nav-text">Profile</span>
            </Link>
          </li>
          <li>
            <button id="logoutBtn" type="button" onClick={handleLogout}>
              <span>🚪</span>
              <span className="nav-text">Sign out</span>
            </button>
          </li>
        </ul>
      </aside>

      {/* Main Content Area */}
      <div className="main-area">
        <header className="top-bar">
          <div className="top-bar-left">
            <button 
              type="button" 
              className="sidebar-toggle" 
              onClick={() => {
                // On mobile, toggle mobile open. On desktop, toggle collapse
                if (window.matchMedia("(max-width: 900px)").matches) {
                  setIsMobileOpen(!isMobileOpen);
                } else {
                  toggleSidebar();
                }
              }}
              aria-label="Toggle sidebar"
            >
              <svg width="22" height="22" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16"/>
              </svg>
            </button>
            <h1 className="page-heading">{pageTitle}</h1>
          </div>
          
          <div className="user-chip">
            <Link className="user-chip-link" to="/profile" aria-label="Profile">
              <span className="avatar" id="headerAvatar">{userInitials}</span>
              <span id="headerUserName">{userName}</span>
            </Link>
          </div>
        </header>

        <main className="dashboard-main">
          {children}
        </main>
      </div>
    </div>
  );
}
