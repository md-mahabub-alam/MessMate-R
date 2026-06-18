import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout";
import CONFIG from "../config";

export default function NoticeUpload() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  
  // Form state
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [priority, setPriority] = useState("normal");
  const [expiryDate, setExpiryDate] = useState("");
  
  const [isPublishing, setIsPublishing] = useState(false);
  const [statusAlert, setStatusAlert] = useState({ text: "", isOk: true });
  const [isDisabled, setIsDisabled] = useState(false);

  useEffect(() => {
    const init = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        navigate("/login");
        return;
      }

      let me = null;
      try {
        const res = await fetch(`${CONFIG.API_BASE_URL}/api/user/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          me = data.user;
          if (data.user) {
            localStorage.setItem("user", JSON.stringify(data.user));
          }
        }
      } catch (err) {
        console.error(err);
      }

      const localUser = me || JSON.parse(localStorage.getItem("user") || "null");
      setUser(localUser);

      if (!localUser) {
        setStatusAlert({ text: "Could not verify account.", isOk: false });
        setIsDisabled(true);
        return;
      }

      if (localUser.role !== "manager") {
        setStatusAlert({ text: "Only manager can publish notices.", isOk: false });
        setIsDisabled(true);
        return;
      }

      if (!localUser.messId) {
        setStatusAlert({ text: "Join/create a mess first.", isOk: false });
        setIsDisabled(true);
        return;
      }
    };

    init();
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatusAlert({ text: "", isOk: true });

    const cleanTitle = title.trim();
    const cleanContent = content.trim();

    if (!cleanTitle || !cleanContent) {
      setStatusAlert({ text: "Title and content are required.", isOk: false });
      return;
    }

    const token = localStorage.getItem("token");
    if (!token || !user?.messId) return;

    setIsPublishing(true);

    try {
      const res = await fetch(
        `${CONFIG.API_BASE_URL}/api/notice/mess/${encodeURIComponent(user.messId)}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            title: cleanTitle,
            content: cleanContent,
            priority,
            expiresAt: expiryDate || null,
          }),
        }
      );

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setStatusAlert({ text: data.message || "Failed to publish notice.", isOk: false });
      } else {
        setStatusAlert({
          text: "Notice published. Members can see it on Notifications page.",
          isOk: true,
        });
        setTitle("");
        setContent("");
        setPriority("normal");
        setExpiryDate("");
      }
    } catch (err) {
      console.error(err);
      setStatusAlert({ text: "Network error while publishing notice.", isOk: false });
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <DashboardLayout pageTitle="Upload Notice">
      <section className="wrap">
        <div className="notice-card glass-card">
          <div className="notice-head">
            <h2>Create New Mess Notice</h2>
            <p>This will appear on all members' notification pages for your mess.</p>
          </div>

          {statusAlert.text && (
            <div
              className={`status show ${statusAlert.isOk ? "ok" : "err"}`}
              style={{
                marginBottom: "15px",
                padding: "10px 12px",
                borderRadius: "10px",
                fontSize: "0.9rem",
                background: statusAlert.isOk ? "rgba(34, 197, 94, 0.16)" : "rgba(248, 113, 113, 0.14)",
                color: statusAlert.isOk ? "#4ade80" : "#fca5a5",
                border: statusAlert.isOk ? "1px solid rgba(34, 197, 94, 0.35)" : "1px solid rgba(248, 113, 113, 0.35)",
              }}
            >
              {statusAlert.text}
            </div>
          )}

          <form id="noticeForm" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="noticeTitle">Notice Title</label>
              <input
                id="noticeTitle"
                name="noticeTitle"
                type="text"
                required
                maxLength={240}
                placeholder="e.g. Monthly payment deadline"
                disabled={isDisabled}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="noticeDetails">Notice Content</label>
              <textarea
                id="noticeDetails"
                name="noticeDetails"
                required
                maxLength={8000}
                placeholder="Write complete notice details for all members."
                disabled={isDisabled}
                value={content}
                onChange={(e) => setContent(e.target.value)}
              ></textarea>
            </div>

            <div className="grid">
              <div className="field">
                <label htmlFor="priority">Priority</label>
                <select
                  id="priority"
                  name="priority"
                  disabled={isDisabled}
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                >
                  <option value="normal">Normal</option>
                  <option value="important">Important</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="expiryDate">Expiry Date (optional)</label>
                <input
                  id="expiryDate"
                  name="expiryDate"
                  type="date"
                  disabled={isDisabled}
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                />
              </div>
            </div>

            <button id="publishBtn" className="submit-btn" type="submit" disabled={isPublishing || isDisabled}>
              {isPublishing ? "Publishing..." : "Publish Notice"}
            </button>
          </form>
        </div>
      </section>
    </DashboardLayout>
  );
}
