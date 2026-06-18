import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import CONFIG from "../config";

export default function Signup() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    document.body.className = "auth-page";
    return () => {
      document.body.className = "";
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();
    const trimmedPassword = password.trim();

    if (!trimmedName || !trimmedEmail || !trimmedPassword || !trimmedPhone) {
      alert("All fields are required!");
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(`${CONFIG.API_BASE_URL}/api/user/signup`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          password: trimmedPassword,
          phone: trimmedPhone,
        }),
      });

      const data = await response.json();

      if (response.status === 201) {
        alert("Signup Successful 🎉");
        localStorage.setItem("token", data.token);
        const u = data.user || {};
        const normalizedId = u._id || u.id || null;
        localStorage.setItem(
          "user",
          JSON.stringify({
            ...u,
            _id: normalizedId,
            id: normalizedId,
          })
        );
        navigate("/login");
      } else {
        alert(data.message || "Signup failed");
      }
    } catch (error) {
      console.error("Error:", error);
      alert("Something went wrong. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="auth-card fade-in" role="region" aria-labelledby="auth-title">
      <Link to="/" className="back-home-link">← Back to Home</Link>
      <h2 id="auth-title">Create an account</h2>
      <p className="lead muted">Start your free trial — no credit card required.</p>


      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <label htmlFor="name" className="form-note">
          Name
        </label>
        <input
          id="name"
          className="input"
          name="name"
          type="text"
          placeholder="Your full name"
          required
          aria-required="true"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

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

        <label htmlFor="phone" className="form-note">
          Phone
        </label>
        <input
          id="phone"
          className="input"
          name="phone"
          type="tel"
          placeholder="+8801XXXXXXXXX"
          required
          aria-required="true"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />

        <label htmlFor="password" className="form-note">
          Password
        </label>
        <input
          id="password"
          className="input"
          name="password"
          type="password"
          placeholder="At least 8 characters"
          required
          aria-required="true"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <button id="signup-btn" className="btn" type="submit" disabled={isLoading}>
          {isLoading ? "Signing up..." : "Sign Up"}
        </button>
        <p className="link-row text-center muted">
          Already have an account? <Link to="/login">Login</Link>
        </p>
      </form>
    </div>
  );
}
