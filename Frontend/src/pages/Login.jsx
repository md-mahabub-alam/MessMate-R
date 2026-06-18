import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import CONFIG from "../config";

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    document.body.className = "auth-page";
    return () => {
      document.body.className = "";
    };
  }, []);

  useEffect(() => {
    // If already logged in, redirect to profile
    if (localStorage.getItem("token")) {
      navigate("/profile");
    }
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      alert("Please enter both email and password.");
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(`${CONFIG.API_BASE_URL}/api/user/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.message || "Login failed. Please try again.");
        return;
      }

      const { token, user } = data;
      localStorage.setItem("token", token);
      const normalizedId = user._id || user.id || null;
      localStorage.setItem(
        "user",
        JSON.stringify({
          _id: normalizedId,
          id: normalizedId,
          name: user.name,
          email: user.email,
          messId: user.messId || null,
          role: user.role,
        })
      );

      navigate("/profile");
    } catch (err) {
      console.error("Login error:", err);
      alert("Server error. Please try again later.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="auth-card fade-in" role="region" aria-labelledby="login-title">
      <Link to="/" className="back-home-link">← Back to Home</Link>
      <h2 id="login-title">Welcome Back</h2>
      <p className="lead muted">Login to continue</p>


      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {/* Email */}
        <label htmlFor="email" className="form-note">Email</label>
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

        {/* Password */}
        <label htmlFor="password" className="form-note">Password</label>
        <input
          id="password"
          className="input"
          name="password"
          type="password"
          placeholder="Enter your password"
          required
          aria-required="true"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        {/* Submit */}
        <button className="btn" type="submit" disabled={isLoading}>
          {isLoading ? "Logging in..." : "Login"}
        </button>

        {/* Extra links */}
        <p className="link-row text-center muted">
          Don’t have an account? <Link to="/signup">Sign Up</Link>
        </p>
        <p className="link-row text-center muted">
          <Link to="/forgot-password">Forgot Password?</Link>
        </p>
      </form>
    </div>
  );
}
