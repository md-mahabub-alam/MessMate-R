import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout";
import CONFIG from "../config";

export default function Settings() {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(null);
  const [messName, setMessName] = useState("");
  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [savingMessName, setSavingMessName] = useState(false);
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [deletingMess, setDeletingMess] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/login");
      return;
    }

    try {
      const u = JSON.parse(localStorage.getItem("user") || "null");
      if (!u) {
        navigate("/login");
        return;
      }
      setCurrentUser(u);
      
      const savedName = localStorage.getItem("messName") || "";
      setMessName(savedName);

      if (u.messId) {
        hydrateMessName(u.messId);
      }
    } catch (err) {
      navigate("/login");
    }
  }, [navigate]);

  const hydrateMessName = async (messId) => {
    try {
      const res = await fetch(`${CONFIG.API_BASE_URL}/api/mess/${encodeURIComponent(messId)}`);
      if (!res.ok) return;
      const data = await res.json().catch(() => ({}));
      if (data?.messName) {
        setMessName(String(data.messName));
        localStorage.setItem("messName", String(data.messName));
      }
    } catch (err) {
      console.error("Hydrating mess name failed:", err);
    }
  };

  const handleMessNameSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem("token");
    if (!token) {
      alert("Session expired. Please log in again.");
      navigate("/login");
      return;
    }

    const newName = messName.trim();
    if (newName.length < 3) {
      alert("Mess name must be at least 3 characters long.");
      return;
    }

    const messId = currentUser?.messId;
    const requesterId = currentUser?._id || currentUser?.id;
    if (!messId || !requesterId) {
      alert("Missing mess context. Please log in again.");
      return;
    }

    setSavingMessName(true);
    try {
      const res = await fetch(`${CONFIG.API_BASE_URL}/api/mess/${encodeURIComponent(messId)}/name`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ requesterId, messName: newName }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        alert("Session expired. Please log in again.");
        navigate("/login");
        return;
      }

      if (!res.ok || !data.success) {
        throw new Error(data.message || "Could not update mess name.");
      }

      const actualName = data?.mess?.messName || newName;
      setMessName(actualName);
      localStorage.setItem("messName", actualName);
      
      // Update local storage user object
      const updatedUser = { ...currentUser, messName: actualName };
      localStorage.setItem("user", JSON.stringify(updatedUser));
      setCurrentUser(updatedUser);

      alert("Mess name updated successfully.");
    } catch (err) {
      alert(err.message || "Error: Could not update mess name.");
    } finally {
      setSavingMessName(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem("token");
    const { currentPassword, newPassword, confirmPassword } = passwords;

    if (!token) {
      alert("You are not logged in. Please log in again.");
      navigate("/login");
      return;
    }

    if (!currentPassword || !newPassword || !confirmPassword) {
      alert("Please fill in all password fields.");
      return;
    }

    if (newPassword.length < 6) {
      alert("New password must be at least 6 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      alert("New passwords do not match.");
      return;
    }

    setUpdatingPassword(true);
    try {
      const res = await fetch(`${CONFIG.API_BASE_URL}/api/user/me`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword,
          password: newPassword,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401) {
          alert("Session expired. Please log in again.");
          navigate("/login");
          return;
        }
        throw new Error(data.message || "Could not update password.");
      }

      alert("Password successfully changed.");
      setPasswords({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    } catch (err) {
      alert(err.message || "Could not update password.");
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleDeleteMess = async () => {
    const token = localStorage.getItem("token");
    const messId = currentUser?.messId;
    const requesterId = currentUser?._id || currentUser?.id;

    if (!token || !messId || !requesterId) {
      alert("Missing mess context. Please log in again.");
      return;
    }

    const currentName = messName.trim();
    if (!currentName) {
      alert("Mess name is unavailable. Reload the page and try again.");
      return;
    }

    if (!confirm("This will permanently delete the mess and remove all members. Continue?")) return;
    const confirmName = prompt(`Type "${currentName}" to confirm deletion.`);
    if (confirmName !== currentName) {
      alert("Deletion cancelled. Name did not match.");
      return;
    }

    setDeletingMess(true);
    try {
      const res = await fetch(`${CONFIG.API_BASE_URL}/api/mess/${encodeURIComponent(messId)}`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ requesterId }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        alert("Session expired. Please log in again.");
        navigate("/login");
        return;
      }

      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to delete mess.");
      }

      localStorage.removeItem("messName");
      
      const prev = JSON.parse(localStorage.getItem("user") || "null");
      if (prev) {
        prev.messId = null;
        prev.role = "none";
        prev.messName = "";
        localStorage.setItem("user", JSON.stringify(prev));
      }

      alert("Mess deleted successfully.");
      navigate("/mymess");
    } catch (err) {
      alert(err.message || "Failed to delete mess.");
    } finally {
      setDeletingMess(false);
    }
  };

  return (
    <DashboardLayout pageTitle="Settings">
      <div className="settings-container">
        <div className="settings-card">
          <h2>Manage Mess</h2>
          <form onSubmit={handleMessNameSubmit}>
            <div className="form-group">
              <label htmlFor="messName">Mess Name</label>
              <input
                type="text"
                id="messName"
                name="messName"
                value={messName}
                onChange={(e) => setMessName(e.target.value)}
              />
            </div>
            <button
              type="submit"
              className="primary-btn"
              disabled={savingMessName}
              style={{
                opacity: savingMessName ? 0.7 : 1,
                cursor: savingMessName ? "not-allowed" : "pointer",
              }}
            >
              {savingMessName ? "Saving..." : "Save Mess Name"}
            </button>
          </form>
        </div>

        <div className="settings-card">
          <h2>Change Password</h2>
          <form onSubmit={handlePasswordSubmit}>
            <div className="form-group">
              <label htmlFor="currentPassword">Current Password</label>
              <input
                type="password"
                id="currentPassword"
                name="currentPassword"
                value={passwords.currentPassword}
                onChange={(e) =>
                  setPasswords((prev) => ({ ...prev, currentPassword: e.target.value }))
                }
              />
            </div>
            <div className="form-group">
              <label htmlFor="newPassword">New Password</label>
              <input
                type="password"
                id="newPassword"
                name="newPassword"
                value={passwords.newPassword}
                onChange={(e) =>
                  setPasswords((prev) => ({ ...prev, newPassword: e.target.value }))
                }
              />
            </div>
            <div className="form-group">
              <label htmlFor="confirmPassword">Confirm New Password</label>
              <input
                type="password"
                id="confirmPassword"
                name="confirmPassword"
                value={passwords.confirmPassword}
                onChange={(e) =>
                  setPasswords((prev) => ({ ...prev, confirmPassword: e.target.value }))
                }
              />
            </div>
            <button
              type="submit"
              className="primary-btn"
              disabled={updatingPassword}
              style={{
                opacity: updatingPassword ? 0.7 : 1,
                cursor: updatingPassword ? "not-allowed" : "pointer",
              }}
            >
              {updatingPassword ? "Updating..." : "Update Password"}
            </button>
          </form>
        </div>

        <div className="settings-card danger-zone">
          <h2>Danger Zone</h2>
          <p>Deleting your mess is permanent. All member data, expenses, and meal records will be permanently erased.</p>
          <button
            onClick={handleDeleteMess}
            className="danger-btn"
            disabled={deletingMess}
            style={{
              opacity: deletingMess ? 0.7 : 1,
              cursor: deletingMess ? "not-allowed" : "pointer",
            }}
          >
            {deletingMess ? "Deleting..." : "Delete This Mess"}
          </button>
        </div>
      </div>
    </DashboardLayout>
  );
}
