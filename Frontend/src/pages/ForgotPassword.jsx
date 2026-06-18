import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import CONFIG from "../config";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState({ text: "", isOk: true });
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    document.body.className = "auth-page";
    return () => {
      document.body.className = "";
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail) {
      setMessage({ text: "Please enter your email.", isOk: false });
      return;
    }

    setIsLoading(true);
    setMessage({ text: "", isOk: true });

    try {
      const res = await fetch(`${CONFIG.API_BASE_URL}/api/user/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage({
          text: data.message || "Failed to generate reset link.",
          isOk: false,
        });
        return;
      }

      const token = data?.resetToken || "";
      const resetLink = token
        ? `${window.location.origin}/reset-password?token=${encodeURIComponent(token)}`
        : "";

      if (resetLink) {
        setMessage({
          text: `Reset link generated. Click here to reset: ${resetLink}`,
          isOk: true,
          link: resetLink,
        });
      } else {
        setMessage({
          text: data.message || "If the email exists, reset instructions are generated.",
          isOk: true,
        });
      }
    } catch (error) {
      setMessage({ text: "Network error. Please try again.", isOk: false });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="auth-card fade-in" role="region" aria-labelledby="forgot-title">
      <Link to="/" className="back-home-link">← Back to Home</Link>
      <h2 id="forgot-title">Forgot Password</h2>
      <p className="lead muted">Enter your account email to generate a reset link.</p>


      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <label htmlFor="email" className="form-note">
          Email
        </label>
        <input
          id="email"
          className="input"
          name="email"
          type="email"
          placeholder="you@example.com"
          required
          aria-required="true"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button className="btn" type="submit" id="submitBtn" disabled={isLoading}>
          {isLoading ? "Generating..." : "Generate Reset Link"}
        </button>
        <p className="link-row text-center muted">
          Remembered password? <Link to="/login">Login</Link>
        </p>
      </form>

      {message.text && (
        <div
          id="resetResult"
          className="form-note"
          style={{
            marginTop: "15px",
            color: message.isOk ? "#4ade80" : "#fca5a5",
            wordBreak: "break-all",
          }}
        >
          {message.link ? (
            <>
              Reset link generated.{" "}
              <Link to={message.link.replace(window.location.origin, "")} style={{ color: "#00ffb7", textDecoration: "underline" }}>
                Click here to reset your password
              </Link>
            </>
          ) : (
            message.text
          )}
        </div>
      )}
    </div>
  );
}
