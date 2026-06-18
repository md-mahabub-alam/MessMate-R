import React, { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import CONFIG from "../config";

export default function ResetPassword() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState({ text: "", isOk: true });
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    document.body.className = "auth-page";
    return () => {
      document.body.className = "";
    };
  }, []);

  useEffect(() => {
    const t = searchParams.get("token");
    if (t) {
      setToken(t);
    }
  }, [searchParams]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanToken = token.trim();
    const passwordVal = newPassword;

    if (!cleanToken || !passwordVal) {
      setMessage({ text: "Token and new password are required.", isOk: false });
      return;
    }
    if (passwordVal.length < 8) {
      setMessage({ text: "Password must be at least 8 characters.", isOk: false });
      return;
    }

    setIsLoading(true);
    setMessage({ text: "", isOk: true });

    try {
      const res = await fetch(`${CONFIG.API_BASE_URL}/api/user/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: cleanToken, newPassword: passwordVal }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage({ text: data.message || "Failed to reset password.", isOk: false });
        return;
      }

      setMessage({
        text: data.message || "Password reset successful. Redirecting to login...",
        isOk: true,
      });

      setTimeout(() => {
        navigate("/login");
      }, 1500);
    } catch (error) {
      setMessage({ text: "Network error. Please try again.", isOk: false });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="auth-card fade-in" role="region" aria-labelledby="reset-title">
      <Link to="/" className="back-home-link">← Back to Home</Link>
      <h2 id="reset-title">Reset Password</h2>
      <p className="lead muted">Use your reset token and set a new password.</p>


      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <label htmlFor="token" className="form-note">
          Reset Token
        </label>
        <input
          id="token"
          className="input"
          name="token"
          type="text"
          placeholder="Paste reset token"
          required
          value={token}
          onChange={(e) => setToken(e.target.value)}
        />

        <label htmlFor="newPassword" className="form-note">
          New Password
        </label>
        <input
          id="newPassword"
          className="input"
          name="newPassword"
          type="password"
          placeholder="At least 8 characters"
          required
          minLength={8}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />

        <button className="btn" type="submit" id="submitBtn" disabled={isLoading}>
          {isLoading ? "Resetting..." : "Reset Password"}
        </button>
        <p className="link-row text-center muted">
          <Link to="/login">Back to Login</Link>
        </p>
      </form>

      {message.text && (
        <div
          id="resetStatus"
          className="form-note"
          style={{
            marginTop: "15px",
            color: message.isOk ? "#4ade80" : "#fca5a5",
          }}
        >
          {message.text}
        </div>
      )}
    </div>
  );
}
