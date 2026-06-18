const API_BASE_URL = "http://localhost:5001";
const form = document.getElementById("forgotPasswordForm");
const resultEl = document.getElementById("resetResult");
const submitBtn = document.getElementById("submitBtn");

function setMessage(msg, ok) {
  resultEl.textContent = msg;
  resultEl.style.color = ok ? "#4ade80" : "#fca5a5";
}

form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = document.getElementById("email")?.value?.trim()?.toLowerCase();
  if (!email) {
    setMessage("Please enter your email.", false);
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "Generating...";
  setMessage("", true);
  try {
    const res = await fetch(`${API_BASE_URL}/api/user/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMessage(data.message || "Failed to generate reset link.", false);
      return;
    }

    const token = data?.resetToken || "";
    const resetLink = token
      ? `${window.location.origin}/Frontend/pages/reset-password.html?token=${encodeURIComponent(token)}`
      : "";

    if (resetLink) {
      setMessage(`Reset link generated. Open: ${resetLink}`, true);
    } else {
      setMessage(data.message || "If the email exists, reset instructions are generated.", true);
    }
  } catch (error) {
    setMessage("Network error. Please try again.", false);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Generate Reset Link";
  }
});
