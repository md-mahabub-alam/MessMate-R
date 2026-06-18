import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout";
import CONFIG from "../config";

export default function ManageProfile() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadProfile = async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/login");
      return;
    }

    try {
      const res = await fetch(`${CONFIG.API_BASE_URL}/api/user/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        if (res.status === 401) {
          navigate("/login");
        } else {
          const data = await res.json().catch(() => ({}));
          setErrorMsg(data.message || "Could not load profile.");
          fillFromLocalStorage();
        }
        return;
      }
      const data = await res.json();
      if (data.user) {
        setFormData({
          name: data.user.name || "",
          email: data.user.email || "",
          password: "",
        });
      }
    } catch (err) {
      setErrorMsg("Network error while loading profile.");
      fillFromLocalStorage();
    }
  };

  const fillFromLocalStorage = () => {
    try {
      const u = JSON.parse(localStorage.getItem("user") || "null");
      if (u) {
        setFormData({
          name: u.name || "",
          email: u.email || "",
          password: "",
        });
      }
    } catch (e) {
      // ignore
    }
  };

  useEffect(() => {
    loadProfile();
  }, [navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleCancel = () => {
    navigate("/profile");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/login");
      return;
    }

    const { name, email, password } = formData;
    if (!name.trim() || !email.trim()) {
      setErrorMsg("Name and Email are required.");
      return;
    }

    const body = { name: name.trim(), email: email.trim() };
    if (password) {
      body.password = password;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${CONFIG.API_BASE_URL}/api/user/me`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401) {
          navigate("/login");
        } else {
          setErrorMsg(data.message || "Could not save profile.");
        }
        return;
      }

      try {
        const prev = JSON.parse(localStorage.getItem("user") || "{}");
        const u = data.user || {};
        const merged = {
          ...prev,
          name: u.name,
          email: u.email,
          phone: u.phone !== undefined ? u.phone : prev.phone,
          role: u.role !== undefined ? u.role : prev.role,
          messId: u.messId !== undefined ? u.messId : prev.messId,
          _id: u._id ?? prev._id,
          id: u._id ?? prev.id ?? prev._id,
        };
        localStorage.setItem("user", JSON.stringify(merged));
      } catch (err) {
        console.error("Local storage sync error:", err);
      }

      navigate("/profile");
    } catch (err) {
      setErrorMsg("Network error. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout pageTitle="Manage Profile">
      <div className="manage-grid">
        <aside className="mp-panel mp-aside">
          <div className="mp-avatar-badge" aria-hidden="true">👤</div>
          <h2 class="mp-side-title">Personal workspace</h2>
          <p className="mp-muted">Update how you appear in Messmate. Changes here sync with your account profile.</p>
        </aside>
        
        <section className="mp-panel">
          <h1 className="mp-form-title">Edit profile</h1>
          {errorMsg && (
            <p className="mp-error" role="alert">
              {errorMsg}
            </p>
          )}
          <form onSubmit={handleSubmit}>
            <div className="mp-field">
              <label htmlFor="name">Full name</label>
              <input
                type="text"
                id="name"
                name="name"
                placeholder="Your name"
                required
                value={formData.name}
                onChange={handleChange}
                autoComplete="name"
              />
            </div>
            <div className="mp-field">
              <label htmlFor="email">Email</label>
              <input
                type="email"
                id="email"
                name="email"
                placeholder="you@example.com"
                required
                value={formData.email}
                onChange={handleChange}
                autoComplete="email"
              />
            </div>
            <div className="mp-field">
              <label htmlFor="password">New password</label>
              <input
                type="password"
                id="password"
                name="password"
                placeholder="Leave blank to keep current password"
                value={formData.password}
                onChange={handleChange}
                autoComplete="new-password"
              />
            </div>
            <div className="mp-actions">
              <button type="submit" className="mp-btn mp-btn-primary" disabled={submitting}>
                {submitting ? "Saving changes..." : "Save changes"}
              </button>
              <button type="button" className="mp-btn mp-btn-secondary" onClick={handleCancel}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      </div>
    </DashboardLayout>
  );
}
