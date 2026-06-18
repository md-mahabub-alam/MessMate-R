import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout";
import CONFIG from "../config";

const REPORT_TYPE_LABELS = {
  manager_conduct: "Manager conduct",
  meal_quality: "Meal quality / hygiene",
  expense_discrepancy: "Expense / billing",
  maintenance: "Maintenance / facilities",
  member_conflict: "Member conflict",
  other: "Other",
};

export default function ReportManager() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  
  // Recent reports list state
  const [myReports, setMyReports] = useState([]);
  const [recentLoading, setRecentLoading] = useState(true);

  // Form state
  const [reportType, setReportType] = useState("");
  const [subject, setSubject] = useState("");
  const [details, setDetails] = useState("");
  const [contact, setContact] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Report status alert
  const [statusAlert, setStatusAlert] = useState({ text: "", isOk: true });

  const loadMyReports = async (token) => {
    try {
      const res = await fetch(`${CONFIG.API_BASE_URL}/api/user/me/submitted-reports`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setMyReports(Array.isArray(data.reports) ? data.reports : []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setRecentLoading(false);
    }
  };

  useEffect(() => {
    const checkUser = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        navigate("/login");
        return;
      }

      let fetchedUser = null;
      try {
        const res = await fetch(`${CONFIG.API_BASE_URL}/api/user/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          fetchedUser = data.user;
          if (data.user) {
            localStorage.setItem("user", JSON.stringify(data.user));
          }
        }
      } catch (err) {
        console.error(err);
      }

      const localUser = fetchedUser || JSON.parse(localStorage.getItem("user") || "null");
      setUser(localUser);

      if (localUser?.messId) {
        loadMyReports(token);
      } else {
        setRecentLoading(false);
      }
    };

    checkUser();
  }, [navigate]);

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    setStatusAlert({ text: "", isOk: true });

    if (!reportType || !subject.trim() || !details.trim()) {
      setStatusAlert({ text: "Please fill category, subject, and details.", isOk: false });
      return;
    }

    const token = localStorage.getItem("token");
    if (!token || !user?.messId) {
      setStatusAlert({ text: "Join a mess first.", isOk: false });
      return;
    }

    setIsSubmitting(true);
    const uid = user._id || user.id || "";
    const body = {
      requesterId: uid,
      reportType,
      subject: subject.trim(),
      details: details.trim(),
      contact: contact.trim(),
    };

    try {
      const res = await fetch(
        `${CONFIG.API_BASE_URL}/api/mess/${encodeURIComponent(user.messId)}/reports`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        }
      );

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setStatusAlert({ text: data.message || "Could not submit report.", isOk: false });
      } else {
        setStatusAlert({ text: data.message || "Report sent to your mess manager.", isOk: true });
        setReportType("");
        setSubject("");
        setDetails("");
        setContact("");
        // Reload list
        loadMyReports(token);
      }
    } catch (err) {
      console.error(err);
      setStatusAlert({ text: "Network error. Try again.", isOk: false });
    } finally {
      setIsSubmitting(false);
    }
  };

  const isFormDisabled = !user?.messId;

  return (
    <DashboardLayout pageTitle="Report Manager">
      <div className="report-section">
        {user?.messId && (
          <div className="my-reports-panel glass-card">
            <h2>
              <i className="fas fa-inbox"></i> Your Recent Reports
            </h2>
            <div id="myReportsList">
              {recentLoading ? (
                <p className="muted">
                  Loading…
                </p>
              ) : myReports.length === 0 ? (
                <p className="muted">
                  No submissions yet.
                </p>
              ) : (
                myReports.slice(0, 8).map((r) => {
                  const label = REPORT_TYPE_LABELS[r.reportType] || r.reportType;
                  const when = r.createdAt ? new Date(r.createdAt).toLocaleDateString() : "";
                  const isRead = r.status === "read";
                  return (
                    <div key={r._id} className="my-report-row">
                      <strong>{label}</strong>
                      <span className="report-subject">{r.subject}</span>
                      <div className="sub">
                        <span>{when}</span>
                        <span className={`status-pill ${isRead ? "seen" : "sent"}`}>
                          {isRead ? "Seen" : "Sent"}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        <div className="report-card glass-card">
          <h2>
            <i className="fas fa-exclamation-triangle"></i> Submit a Report / Complaint
          </h2>
          <p className="card-desc">
            Reports go directly to your mess manager for this mess only.
          </p>

          {statusAlert.text && (
            <div
              className={`report-status show ${statusAlert.isOk ? "ok" : "err"}`}
              role="status"
            >
              {statusAlert.text}
            </div>
          )}

          {!user?.messId && !recentLoading && (
            <div
              className="report-status show err"
              role="status"
            >
              You need to join a mess before you can report to its manager.
            </div>
          )}

          <form id="reportForm" onSubmit={handleSubmitReport}>
            <div className="form-group">
              <label htmlFor="messName">Mess Name</label>
              <input
                type="text"
                id="messName"
                name="messName"
                value={user?.messId ? user.messName || "Your mess" : "Join a mess first"}
                readOnly
                required
                disabled={isFormDisabled}
              />
            </div>

            <div className="form-group">
              <label htmlFor="reportType">Complaint Category</label>
              <select
                id="reportType"
                name="reportType"
                required
                disabled={isFormDisabled}
                value={reportType}
                onChange={(e) => setReportType(e.target.value)}
              >
                <option value="" disabled>
                  Select the type of issue
                </option>
                <option value="manager_conduct">Manager/Asst. Manager Conduct</option>
                <option value="meal_quality">Meal Quality/Hygiene</option>
                <option value="expense_discrepancy">Expense/Billing Discrepancy</option>
                <option value="maintenance">Maintenance/Facilities Issue</option>
                <option value="member_conflict">Conflict with Other Members</option>
                <option value="other">Other General Issue</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="subject">Short Subject/Title</label>
              <input
                type="text"
                id="subject"
                name="subject"
                placeholder="e.g., Late meals, Unjust expense calculation"
                required
                disabled={isFormDisabled}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label htmlFor="details">Detailed Description of the Complaint</label>
              <textarea
                id="details"
                name="details"
                placeholder="Please provide specific dates, times, and facts related to your complaint."
                required
                disabled={isFormDisabled}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
              ></textarea>
            </div>

            <div className="form-group">
              <label htmlFor="contact">Preferred Contact (Email/Phone)</label>
              <input
                type="text"
                id="contact"
                name="contact"
                placeholder="For follow-up, optional."
                disabled={isFormDisabled}
                value={contact}
                onChange={(e) => setContact(e.target.value)}
              />
            </div>

            <button type="submit" className="btn-submit" disabled={isSubmitting || isFormDisabled}>
              {isSubmitting ? (
                <>
                  <i className="fas fa-spinner fa-spin"></i> Sending…
                </>
              ) : (
                <>
                  <i className="fas fa-paper-plane"></i> Submit Report
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
}
