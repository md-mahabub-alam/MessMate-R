/**
 * Auth helpers for protected routes. Use synchronous guards in <head> so pages do not flash before redirect.
 */

window.messmateLoginPageHref = function messmateLoginPageHref() {
  try {
    return new URL("login.html", window.location.href).href;
  } catch {
    return "/login.html";
  }
};

/**
 * Requires a stored token and user.role === "manager" (same as Settings in the app shell).
 * Redirects with location.replace if missing or wrong role.
 * @returns {boolean}
 */
window.requireMessmateManagerRoute = function requireMessmateManagerRoute() {
  const loginHref = messmateLoginPageHref();
  const token = localStorage.getItem("token");
  if (!token || String(token).trim() === "") {
    window.location.replace(loginHref);
    return false;
  }
  let user;
  try {
    user = JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    window.location.replace(loginHref);
    return false;
  }
  if (!user || user.role !== "manager") {
    window.location.replace(loginHref);
    return false;
  }
  return true;
};

/**
 * Any logged-in user (valid stored JWT). Use for Manage Profile and similar member pages.
 * @returns {boolean}
 */
window.requireMessmateSessionRoute = function requireMessmateSessionRoute() {
  const loginHref = messmateLoginPageHref();
  const token = localStorage.getItem("token");
  if (!token || String(token).trim() === "") {
    window.location.replace(loginHref);
    return false;
  }
  return true;
};
