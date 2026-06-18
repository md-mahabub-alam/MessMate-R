const API_BASE_URL = "http://localhost:5001";
const form = document.getElementById("resetPasswordForm");
const submitBtn = document.getElementById("submitBtn");
const statusEl = document.getElementById("resetStatus");

function setStatus(msg, ok) {
  statusEl.textContent = msg;
  statusEl.style.color = ok ? "#4ade80" : "#fca5a5";
}

function prefillTokenFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token");
  if (token) {
    const tokenInput = document.getElementById("token");
    if (tokenInput) tokenInput.value = token;
  }
}

prefillTokenFromUrl();

form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const token = document.getElementById("token")?.value?.trim();
  const newPassword = document.getElementById("newPassword")?.value || "";

  if (!token || !newPassword) {
    setStatus("Token and new password are required.", false);
    return;
  }
  if (newPassword.length < 8) {
    setStatus("Password must be at least 8 characters.", false);
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "Resetting...";
  setStatus("", true);
  try {
    const res = await fetch(`${API_BASE_URL}/api/user/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, newPassword }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setStatus(data.message || "Failed to reset password.", false);
      return;
    }
    setStatus(data.message || "Password reset successful. Redirecting to login...", true);
    setTimeout(() => {
      window.location.href = "login.html";
    }, 1000);
  } catch (error) {
    setStatus("Network error. Please try again.", false);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Reset Password";
  }
});
