import CONFIG from "../dev.js";

const token = localStorage.getItem("token");
if (!token) {
  window.location.href = "/login.html";
}

let socket = null;

const modalOverlay = document.getElementById("modalOverlay");
const closeModal = document.getElementById("closeModal");
const modalBody = document.getElementById("modalBody");
const requestBadge = document.getElementById("requestBadge");
const joinRequestsLink = document.getElementById("joinRequestsLink");
const reportsModalOverlay = document.getElementById("reportsModalOverlay");
const reportsModalClose = document.getElementById("reportsModalClose");
const reportsModalBody = document.getElementById("reportsModalBody");
const memberReportsLink = document.getElementById("memberReportsLink");
const reportsBadge = document.getElementById("reportsBadge");
const logoutBtn = document.getElementById("logoutBtn");

const REPORT_TYPE_LABELS = {
  manager_conduct: "Manager conduct",
  meal_quality: "Meal quality / hygiene",
  expense_discrepancy: "Expense / billing",
  maintenance: "Maintenance / facilities",
  member_conflict: "Member conflict",
  other: "Other",
};

function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function updateReportsBadge(openCount) {
  if (!reportsBadge) return;
  if (!openCount) {
    reportsBadge.style.display = "none";
    return;
  }
  reportsBadge.style.display = "inline-block";
  reportsBadge.textContent = String(openCount);
}

function renderMessMemberReports(reports) {
  if (!reportsModalBody) return;

  if (!reports.length) {
    reportsModalBody.innerHTML =
      '<div class="empty-state"><i class="fas fa-inbox"></i><p>No member reports yet.</p></div>';
    updateReportsBadge(0);
    return;
  }

  updateReportsBadge(reports.filter((r) => r.status === "open").length);

  reportsModalBody.innerHTML = reports
    .map((r) => {
      const rep = r.reporter || {};
      const label = REPORT_TYPE_LABELS[r.reportType] || r.reportType;
      const when = r.createdAt ? new Date(r.createdAt).toLocaleString() : "";
      const readCtrl =
        r.status === "open"
          ? `<button type="button" class="btn-mark-read" data-report-id="${escapeHtml(String(r._id))}">Mark read</button>`
          : '<span class="timestamp">Read</span>';

      return `
      <div class="request-item">
        <div class="request-header" style="justify-content:space-between;align-items:flex-start;gap:10px;">
          <div class="user-info">
            <div class="user-avatar">${escapeHtml((rep.name || "M").slice(0, 2).toUpperCase())}</div>
            <div class="user-details">
              <h3>${escapeHtml(rep.name || "Member")}</h3>
              <span class="timestamp">${escapeHtml(when)} · ${escapeHtml(label)}</span>
            </div>
          </div>
          ${readCtrl}
        </div>
        <p style="margin:10px 0 6px;font-weight:600;color:#e2e8f0;">${escapeHtml(r.subject || "")}</p>
        <p style="margin:0;color:#a3b3c9;font-size:0.88rem;white-space:pre-wrap;">${escapeHtml(r.details || "")}</p>
        ${
          r.contact
            ? `<p style="margin-top:8px;color:#94a3b8;font-size:0.82rem;">Contact: ${escapeHtml(r.contact)}</p>`
            : ""
        }
        ${
          rep.email
            ? `<p style="margin-top:4px;color:#64748b;font-size:0.8rem;">${escapeHtml(rep.email)}${
                rep.phone ? " · " + escapeHtml(rep.phone) : ""
              }</p>`
            : ""
        }
      </div>
    `;
    })
    .join("");

  reportsModalBody.querySelectorAll(".btn-mark-read").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-report-id");
      if (!id) return;
      await markMessReportRead(id);
    });
  });
}

async function loadMessMemberReports() {
  if (!token) return;

  let user = null;
  try {
    user = JSON.parse(localStorage.getItem("user") || "null");
  } catch (error) {
    user = null;
  }

  const messId = user?.messId;
  const uid = user?._id || decodeJwtUserId(token);

  if (!messId || !uid) {
    updateReportsBadge(0);
    if (reportsModalBody && reportsModalOverlay?.classList.contains("active")) {
      reportsModalBody.innerHTML =
        '<div class="empty-state">Mess context missing. Reload after selecting your mess.</div>';
    }
    return;
  }

  try {
    const response = await fetch(
      `${CONFIG.API_BASE_URL}/api/mess/${encodeURIComponent(messId)}/reports?requesterId=${encodeURIComponent(uid)}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const payload = response.ok ? await response.json() : {};
    const reports = Array.isArray(payload.reports) ? payload.reports : [];

    if (!response.ok) {
      updateReportsBadge(0);
      if (reportsModalOverlay?.classList.contains("active") && reportsModalBody) {
        reportsModalBody.innerHTML = `<div class="empty-state">${escapeHtml(
          payload.message || "Could not load reports."
        )}</div>`;
      }
      return;
    }

    renderMessMemberReports(reports);
  } catch (error) {
    console.error(error);
    updateReportsBadge(0);
    if (reportsModalOverlay?.classList.contains("active") && reportsModalBody) {
      reportsModalBody.innerHTML = '<div class="empty-state">Failed to load reports.</div>';
    }
  }
}

async function markMessReportRead(reportId) {
  let user = null;
  try {
    user = JSON.parse(localStorage.getItem("user") || "null");
  } catch (error) {
    user = null;
  }
  const messId = user?.messId;
  const uid = user?._id || decodeJwtUserId(token);
  if (!messId || !token || !reportId) return;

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
    showToast("Marked as read.");
  } catch (error) {
    console.error(error);
    showToast("Network error.", "error");
  }
}

const pendingRequests = new Map();

function ensureToastUi() {
  if (!document.getElementById("toastContainer")) {
    const toastContainer = document.createElement("div");
    toastContainer.id = "toastContainer";
    toastContainer.style.position = "fixed";
    toastContainer.style.top = "20px";
    toastContainer.style.right = "20px";
    toastContainer.style.zIndex = "2000";
    toastContainer.style.display = "flex";
    toastContainer.style.flexDirection = "column";
    toastContainer.style.gap = "10px";
    document.body.appendChild(toastContainer);
  }
}

function showToast(message, type = "success") {
  ensureToastUi();
  const container = document.getElementById("toastContainer");
  if (!container) return;

  const toast = document.createElement("div");
  toast.textContent = message;
  toast.style.padding = "10px 14px";
  toast.style.borderRadius = "8px";
  toast.style.fontWeight = "600";
  toast.style.fontSize = "0.9rem";
  toast.style.color = "#0a192f";
  toast.style.boxShadow = "0 8px 20px rgba(0,0,0,0.25)";
  toast.style.opacity = "0";
  toast.style.transform = "translateY(-6px)";
  toast.style.transition = "all 0.2s ease";
  toast.style.background = type === "error" ? "#ff8c8c" : "#00ffb7";

  container.appendChild(toast);

  requestAnimationFrame(() => {
    toast.style.opacity = "1";
    toast.style.transform = "translateY(0)";
  });

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(-6px)";
    setTimeout(() => toast.remove(), 220);
  }, 2200);
}

function decodeJwtUserId(jwtToken) {
  try {
    const payload = jwtToken.split(".")[1];
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const decoded = atob(normalized);
    const parsed = JSON.parse(decoded);
    return parsed.userId || parsed.id || null;
  } catch (error) {
    console.error("Failed to decode token:", error);
    return null;
  }
}

function formatTimestamp(timestamp) {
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
}

function updateBadge() {
  if (!requestBadge) return;

  const count = pendingRequests.size;
  if (count === 0) {
    requestBadge.style.display = "none";
    return;
  }

  requestBadge.style.display = "inline-block";
  requestBadge.textContent = String(count);
}

function renderRequests() {
  if (!modalBody) {
    updateBadge();
    return;
  }

  const requests = Array.from(pendingRequests.values()).sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );

  if (requests.length === 0) {
    modalBody.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-check-circle"></i>
        <p>No pending join requests</p>
      </div>
    `;
    updateBadge();
    return;
  }

  modalBody.innerHTML = requests
    .map(
      (request) => `
      <div class="request-item" id="request-${request.requestId}">
        <div class="request-header">
          <div class="user-info">
            <div class="user-avatar">${(request.userName || "U").slice(0, 2).toUpperCase()}</div>
            <div class="user-details">
              <h3>${request.userName || "Unknown User"}</h3>
              <span class="timestamp">${formatTimestamp(request.createdAt)}</span>
            </div>
          </div>
        </div>
        <p style="margin-bottom:10px;color:#a3b3c9;">
          ${request.userEmail || ""} ${request.userPhone ? `• ${request.userPhone}` : ""}
        </p>
        <div class="request-actions">
          <button class="btn-accept" onclick="handleRequest('${request.requestId}', 'approved')">
            <i class="fas fa-check"></i> Accept
          </button>
          <button class="btn-reject" onclick="handleRequest('${request.requestId}', 'rejected')">
            <i class="fas fa-times"></i> Reject
          </button>
        </div>
      </div>
    `
    )
    .join("");

  updateBadge();
}

async function loadPendingRequests() {
  const adminId = decodeJwtUserId(token);
  if (!adminId) return;

  try {
    const response = await fetch(
      `${CONFIG.API_BASE_URL}/api/joinRequest?adminId=${encodeURIComponent(adminId)}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!response.ok) {
      throw new Error("Failed to fetch pending join requests");
    }

    const payload = await response.json();
    const requests = Array.isArray(payload.joinRequests) ? payload.joinRequests : [];

    pendingRequests.clear();
    requests
      .filter((req) => req.status === "pending")
      .forEach((req) => {
        pendingRequests.set(req._id, {
          requestId: req._id,
          userName: req.userId?.name || "Unknown User",
          userEmail: req.userId?.email || "",
          userPhone: req.userId?.phone || "",
          createdAt: req.createdAt || new Date().toISOString(),
        });
      });

    renderRequests();
  } catch (error) {
    console.error(error);
  }
}

window.handleRequest = function handleRequest(requestId, action) {
  if (!socket) return;
  socket.emit("manage_join_request", { requestId, action });
};

function bindSocketListeners() {
  if (!socket) return;
  socket.on("connect", () => {
    console.log("Manager connected:", socket.id);
    loadPendingRequests();
  });

  socket.on("connect_error", (error) => {
    console.error("Manager socket connection failed:", error?.message || error);
    showToast("Realtime disconnected. Using auto-refresh.", "error");
  });

  socket.on("disconnect", () => {
    console.warn("Manager socket disconnected");
  });

  socket.on("new_join_request", (request) => {
    if (!request?.requestId) return;
    pendingRequests.set(request.requestId, request);
    renderRequests();
  });

  socket.on("join_request_updated", ({ requestId }) => {
    if (!requestId) return;
    pendingRequests.delete(requestId);
    renderRequests();
    showToast("Join request updated.");
  });

  socket.on("join_request_error", (error) => {
    showToast(error?.message || "Failed to process join request", "error");
  });
}

async function ensureManagerAccess() {
  let storedUser = null;
  try {
    storedUser = JSON.parse(localStorage.getItem("user") || "null");
  } catch (error) {
    storedUser = null;
  }

  if (storedUser?.role === "manager") return true;

  try {
    const response = await fetch(`${CONFIG.API_BASE_URL}/api/user/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      throw new Error("Unable to verify role");
    }

    const payload = await response.json();
    const role = payload?.user?.role;

    if (payload?.user) {
      localStorage.setItem("user", JSON.stringify(payload.user));
    }

    return role === "manager";
  } catch (error) {
    console.error("Manager role verification failed:", error);
    return false;
  }
}

async function initManagerPage() {
  if (!token) return;

  const isManager = await ensureManagerAccess();
  if (!isManager) {
    showToast("Access denied. Manager account required.", "error");
    setTimeout(() => {
      window.location.href = "/pages/mymess.html";
    }, 900);
    return;
  }

  if (typeof io !== "function") {
    console.error("Socket.IO client is not loaded on this page.");
    return;
  }

  socket = io(CONFIG.API_BASE_URL, { auth: { token } });
  bindSocketListeners();
  loadPendingRequests();
  setInterval(loadPendingRequests, 10000);
  loadMessMemberReports();
  setInterval(loadMessMemberReports, 25000);
}

async function handleLogout() {
  const currentToken = localStorage.getItem("token");
  const confirmed = window.confirm("Log out from manager dashboard?");
  if (!confirmed) return;

  if (logoutBtn) {
    logoutBtn.disabled = true;
    logoutBtn.textContent = "Logging out...";
  }

  try {
    await fetch(`${CONFIG.API_BASE_URL}/api/user/logout`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${currentToken || ""}`,
      },
    });
  } catch (error) {
    console.error("Logout failed:", error);
  } finally {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.href = "/home.html";
  }
}

if (joinRequestsLink) {
  joinRequestsLink.addEventListener("click", (event) => {
    event.preventDefault();
    if (modalOverlay) {
      modalOverlay.classList.add("active");
    }
    loadPendingRequests();
  });
}

if (memberReportsLink) {
  memberReportsLink.addEventListener("click", (event) => {
    event.preventDefault();
    if (reportsModalOverlay) {
      reportsModalOverlay.classList.add("active");
    }
    loadMessMemberReports();
  });
}

if (reportsModalClose && reportsModalOverlay) {
  reportsModalClose.addEventListener("click", () => {
    reportsModalOverlay.classList.remove("active");
  });
}

if (reportsModalOverlay) {
  reportsModalOverlay.addEventListener("click", (event) => {
    if (event.target === reportsModalOverlay) {
      reportsModalOverlay.classList.remove("active");
    }
  });
}

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (reportsModalOverlay?.classList.contains("active")) {
    reportsModalOverlay.classList.remove("active");
  }
});

if (closeModal && modalOverlay) {
  closeModal.addEventListener("click", () => {
    modalOverlay.classList.remove("active");
  });
}

if (modalOverlay) {
  modalOverlay.addEventListener("click", (event) => {
    if (event.target === modalOverlay) {
      modalOverlay.classList.remove("active");
    }
  });
}

if (logoutBtn) {
  logoutBtn.addEventListener("click", handleLogout);
}

function initManagerHeaderUser() {
  const nameEl = document.getElementById("headerUserName");
  const avatarEl = document.getElementById("headerAvatar");
  if (!nameEl || !avatarEl) return;
  try {
    const u = JSON.parse(localStorage.getItem("user") || "null");
    const name = u?.name || "Manager";
    nameEl.textContent = name;
    avatarEl.textContent = name.trim().charAt(0).toUpperCase() || "?";
  } catch {
    nameEl.textContent = "Manager";
    avatarEl.textContent = "?";
  }
}

function wireManagerSidebar() {
  const app = document.getElementById("managerApp");
  const sidebar = document.getElementById("sidebar");
  const sidebarToggle = document.getElementById("sidebarToggle");
  const sidebarBackdrop = document.getElementById("sidebarBackdrop");
  if (!app || !sidebarToggle || !sidebarBackdrop || !sidebar) return;

  const KEY = "managerSidebarCollapsed";
  const mq = window.matchMedia("(max-width: 900px)");

  function isMobile() {
    return mq.matches;
  }

  function applyPreference() {
    app.classList.remove("is-mobile-open");
    if (isMobile()) {
      app.classList.remove("is-collapsed");
      sidebarToggle.setAttribute("aria-expanded", "false");
      return;
    }
    const collapsed = localStorage.getItem(KEY) === "1";
    if (collapsed) {
      app.classList.add("is-collapsed");
      sidebarToggle.setAttribute("aria-expanded", "false");
    } else {
      app.classList.remove("is-collapsed");
      sidebarToggle.setAttribute("aria-expanded", "true");
    }
  }

  sidebarToggle.addEventListener("click", () => {
    if (isMobile()) {
      app.classList.toggle("is-mobile-open");
      sidebarToggle.setAttribute(
        "aria-expanded",
        String(app.classList.contains("is-mobile-open"))
      );
    } else {
      app.classList.toggle("is-collapsed");
      const collapsed = app.classList.contains("is-collapsed");
      localStorage.setItem(KEY, collapsed ? "1" : "0");
      sidebarToggle.setAttribute("aria-expanded", String(!collapsed));
    }
  });

  sidebarBackdrop.addEventListener("click", () => {
    app.classList.remove("is-mobile-open");
    sidebarToggle.setAttribute("aria-expanded", "false");
  });

  mq.addEventListener("change", applyPreference);

  sidebar.addEventListener("click", (e) => {
    if (!isMobile()) return;
    const t = e.target.closest("a, button");
    if (!t || !sidebar.contains(t)) return;
    app.classList.remove("is-mobile-open");
    sidebarToggle.setAttribute("aria-expanded", "false");
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && app.classList.contains("is-mobile-open")) {
      app.classList.remove("is-mobile-open");
      sidebarToggle.setAttribute("aria-expanded", "false");
    }
  });

  applyPreference();
}

initManagerHeaderUser();
wireManagerSidebar();
if (typeof window.wireMessmateSidebarBrandHome === "function") {
  window.wireMessmateSidebarBrandHome();
}
initManagerPage();
