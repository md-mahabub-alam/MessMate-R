/** Resolve landing page URL (`home.html` next to `pages/`) from the current path. */
window.messmateHomePageHref = function messmateHomePageHref() {
  let path = window.location.pathname.replace(/\\/g, "/");
  const marker = "/pages/";
  const pagesIdx = path.lastIndexOf(marker);
  if (pagesIdx !== -1) {
    return path.slice(0, pagesIdx) + "/home.html";
  }
  if (path.toLowerCase().endsWith("home.html")) {
    return path;
  }
  const slash = path.lastIndexOf("/");
  const dir = slash >= 0 ? path.slice(0, slash + 1) : "/";
  return dir + "home.html";
};

/** Safely parse current user from localStorage. */
window.getMessmateUser = function getMessmateUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
};

/** Canonical user id accessor that supports both `_id` and legacy `id`. */
window.getMessmateUserId = function getMessmateUserId(userLike) {
  const source = userLike || window.getMessmateUser();
  const candidate = source?._id || source?.id || "";
  return String(candidate || "").trim();
};

/** Click / keyboard on `.sidebar-brand` goes to the public homepage. Safe to call multiple times. */
window.wireMessmateSidebarBrandHome = function wireMessmateSidebarBrandHome() {
  const href = messmateHomePageHref();
  document.querySelectorAll(".sidebar-brand").forEach((brand) => {
    if (brand.dataset.messmateHomeWired === "1") return;
    brand.dataset.messmateHomeWired = "1";
    brand.setAttribute("role", "link");
    brand.setAttribute("tabindex", "0");
    brand.setAttribute("aria-label", "Messmate home");
    brand.addEventListener("click", (e) => {
      e.preventDefault();
      window.location.href = href;
    });
    brand.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        window.location.href = href;
      }
    });
  });
};

/**
 * Collapsible sidebar + mobile drawer. Expects #appShell, #sidebar, #sidebarToggle, #sidebarBackdrop.
 * @param {string} storageKey localStorage key for desktop collapsed state ("1" = collapsed)
 */
window.initMessmateAppShell = function initMessmateAppShell(storageKey) {
  const app = document.getElementById("appShell");
  const sidebar = document.getElementById("sidebar");
  const sidebarToggle = document.getElementById("sidebarToggle");
  const sidebarBackdrop = document.getElementById("sidebarBackdrop");
  if (!app || !sidebar || !sidebarToggle || !sidebarBackdrop) {
    wireMessmateSidebarBrandHome();
    return;
  }

  const mq = window.matchMedia("(max-width: 900px)");
  const key = storageKey || "messmateSidebarCollapsed";

  function isMobile() {
    return mq.matches;
  }

  function applyPref() {
    app.classList.remove("is-mobile-open");
    if (isMobile()) {
      app.classList.remove("is-collapsed");
      sidebarToggle.setAttribute("aria-expanded", "false");
      return;
    }
    const collapsed = localStorage.getItem(key) === "1";
    app.classList.toggle("is-collapsed", collapsed);
    sidebarToggle.setAttribute("aria-expanded", String(!collapsed));
  }

  sidebarToggle.addEventListener("click", () => {
    if (isMobile()) {
      app.classList.toggle("is-mobile-open");
      sidebarToggle.setAttribute("aria-expanded", String(app.classList.contains("is-mobile-open")));
    } else {
      app.classList.toggle("is-collapsed");
      const collapsed = app.classList.contains("is-collapsed");
      localStorage.setItem(key, collapsed ? "1" : "0");
      sidebarToggle.setAttribute("aria-expanded", String(!collapsed));
    }
  });

  sidebarBackdrop.addEventListener("click", () => {
    app.classList.remove("is-mobile-open");
    sidebarToggle.setAttribute("aria-expanded", "false");
  });

  sidebar.addEventListener("click", (e) => {
    if (!isMobile()) return;
    const target = e.target.closest("a,button");
    if (!target) return;
    app.classList.remove("is-mobile-open");
    sidebarToggle.setAttribute("aria-expanded", "false");
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && app.classList.contains("is-mobile-open")) {
      app.classList.remove("is-mobile-open");
      sidebarToggle.setAttribute("aria-expanded", "false");
    }
  });

  mq.addEventListener("change", applyPref);
  applyPref();
  wireMessmateSidebarBrandHome();
};

window.initMessmateShellUserChip = function initMessmateShellUserChip() {
  const nameEl = document.getElementById("headerUserName");
  const avatarEl = document.getElementById("headerAvatar");
  if (!nameEl || !avatarEl) return;
  try {
    const user = JSON.parse(localStorage.getItem("user") || "null");
    const name = user?.name || "User";
    nameEl.textContent = name;
    avatarEl.textContent = (name.trim()[0] || "?").toUpperCase();
  } catch {
    nameEl.textContent = "User";
    avatarEl.textContent = "?";
  }
};

window.initMessmateShellRoleNav = function initMessmateShellRoleNav() {
  const managerNavItem = document.getElementById("managerNavItem");
  const mealEntryNavItem = document.getElementById("mealEntryNavItem");
  const settingsNavItem = document.getElementById("settingsNavItem");
  try {
    const user = JSON.parse(localStorage.getItem("user") || "null");
    const isManager = user?.role === "manager";
    if (managerNavItem) managerNavItem.style.display = isManager ? "" : "none";
    if (mealEntryNavItem) mealEntryNavItem.style.display = isManager ? "" : "none";
    if (settingsNavItem) settingsNavItem.style.display = isManager ? "" : "none";
  } catch {
    if (managerNavItem) managerNavItem.style.display = "none";
    if (mealEntryNavItem) mealEntryNavItem.style.display = "none";
    if (settingsNavItem) settingsNavItem.style.display = "none";
  }
  if (typeof window.wireMessmateNoticeSidebarBadge === "function") {
    window.wireMessmateNoticeSidebarBadge();
  }
};

window.wireMessmateShellLogout = function wireMessmateShellLogout() {
  const btn = document.getElementById("logoutBtn");
  if (!btn) return;
  btn.addEventListener("click", () => {
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    window.location.href = "login.html";
  });
};

/**
 * Show unread notice count beside sidebar "Notifications" entry.
 * Safe to call multiple times.
 */
window.wireMessmateNoticeSidebarBadge = function wireMessmateNoticeSidebarBadge() {
  const token = localStorage.getItem("token");
  const noticeLink = document.querySelector('.sidebar-nav a[href="notice.html"]');
  if (!noticeLink) return;

  let badge = noticeLink.querySelector(".notice-nav-badge");
  if (!badge) {
    badge = document.createElement("span");
    badge.className = "notice-nav-badge";
    badge.style.marginLeft = "auto";
    badge.style.minWidth = "20px";
    badge.style.height = "20px";
    badge.style.padding = "0 6px";
    badge.style.borderRadius = "999px";
    badge.style.display = "inline-flex";
    badge.style.alignItems = "center";
    badge.style.justifyContent = "center";
    badge.style.fontSize = "0.72rem";
    badge.style.fontWeight = "700";
    badge.style.background = "var(--dash-cyan)";
    badge.style.color = "#0f172a";
    badge.style.opacity = "0.65";
    badge.textContent = "0";
    noticeLink.appendChild(badge);
  }

  if (!token) {
    badge.textContent = "0";
    badge.style.opacity = "0.55";
    return;
  }

  const API_BASE_URL = "http://localhost:5001";
  (async () => {
    try {
      let user = null;
      try {
        user = JSON.parse(localStorage.getItem("user") || "null");
      } catch {
        user = null;
      }

      // Refresh identity if messId is missing or stale.
      if (!user?.messId) {
        const meRes = await fetch(`${API_BASE_URL}/api/user/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (meRes.ok) {
          const meData = await meRes.json();
          user = meData?.user || null;
          if (user) localStorage.setItem("user", JSON.stringify(user));
        }
      }

      if (!user?.messId) {
        badge.textContent = "0";
        badge.style.opacity = "0.55";
        return;
      }

      const res = await fetch(`${API_BASE_URL}/api/notice/mess/${encodeURIComponent(user.messId)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        badge.textContent = "0";
        badge.style.opacity = "0.55";
        return;
      }

      const payload = await res.json();
      const notices = Array.isArray(payload?.notices) ? payload.notices : [];
      const unread = notices.filter((n) => !n?.isRead).length;
      badge.textContent = String(unread);
      badge.style.opacity = unread > 0 ? "1" : "0.55";
    } catch {
      badge.textContent = "0";
      badge.style.opacity = "0.55";
    }
  })();
};
