import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout";
import CONFIG from "../config";

export default function DailyExpenses() {
  const [user, setUser] = useState(null);
  const [mess, setMess] = useState(null);
  const [dailyExpenses, setDailyExpenses] = useState([]);
  const [monthlyUtilities, setMonthlyUtilities] = useState([]);
  const [activeTab, setActiveTab] = useState("daily");
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().split("T")[0];
  });
  const [endDate, setEndDate] = useState(() => {
    return new Date().toISOString().split("T")[0];
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const fetchLatestUser = async () => {
      const token = localStorage.getItem("token");
      if (!token) return;
      try {
        const res = await fetch(`${CONFIG.API_BASE_URL}/api/user/me`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const payload = await res.json();
          if (payload?.user) {
            const normalizedId = payload.user._id || payload.user.id || null;
            const updatedUser = {
              ...payload.user,
              _id: normalizedId,
              id: normalizedId
            };
            setUser(updatedUser);
            localStorage.setItem("user", JSON.stringify(updatedUser));
          }
        }
      } catch (err) {
        console.error("Failed to sync profile in DailyExpenses:", err);
      }
    };

    try {
      const storedUser = JSON.parse(localStorage.getItem("user") || "null");
      if (storedUser) {
        setUser(storedUser);
      }
    } catch (e) {
      setUser(null);
    }

    fetchLatestUser();
  }, []);

  const loadExpenses = async () => {
    if (!user || !user.messId) {
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`${CONFIG.API_BASE_URL}/api/mess/${encodeURIComponent(user.messId)}`);
      if (!response.ok) {
        throw new Error("Failed to fetch expense data.");
      }

      const data = await response.json();
      setMess(data);
      setDailyExpenses(Array.isArray(data.dailyExpenses) ? data.dailyExpenses : []);
      setMonthlyUtilities(Array.isArray(data.monthlyUtilities) ? data.monthlyUtilities : []);
    } catch (error) {
      console.error(error);
      setErrorMsg("Could not load expense records.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadExpenses();
    }
  }, [user]);

  const formatCurrency = (amount) => {
    const numericAmount = Number(amount) || 0;
    return `BDT ${numericAmount.toLocaleString()}`;
  };

  const formatTxDate = (value) => {
    if (!value) return "Date unknown";
    try {
      return new Date(value).toLocaleString();
    } catch {
      return "Date unknown";
    }
  };

  const safeParseArray = (key) => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return [];
    }
  };

  const hasApiFinance =
    user &&
    typeof user.totalPaid === "number" &&
    typeof user.totalDue === "number";

  let dueLines = [];
  let paidLines = [];
  let dueTotalDisplay = formatCurrency(0);
  let paidTotalDisplay = formatCurrency(0);

  if (user) {
    if (hasApiFinance) {
      dueTotalDisplay = formatCurrency(user.totalDue);
      paidTotalDisplay = formatCurrency(user.totalPaid);

      dueLines = Array.isArray(user.dueHistory)
        ? user.dueHistory.map((row) => {
            const note = row.note ? String(row.note) : "Due updated";
            return `${formatTxDate(row.createdAt)} — ${note} — ${formatCurrency(row.amount)}`;
          })
        : [];

      paidLines = Array.isArray(user.paymentHistory)
        ? user.paymentHistory.map((row) => {
            const method = row.paymentMethod ? String(row.paymentMethod) : "payment";
            const note = row.note ? String(row.note) : "";
            const tail = note ? ` (${note})` : "";
            return `${formatTxDate(row.createdAt)} — ${method}${tail} — ${formatCurrency(row.amount)}`;
          })
        : [];
    } else {
      const dues = safeParseArray("memberDues");
      const paidHistory = safeParseArray("paymentHistory");

      if (dues.length || paidHistory.length) {
        const totalDue = dues.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
        const totalPaid = paidHistory.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
        dueTotalDisplay = formatCurrency(totalDue);
        paidTotalDisplay = formatCurrency(totalPaid);

        dueLines = dues.map((item) => `${item.cause || "Unspecified due"} - ${formatCurrency(item.amount)}`);
        paidLines = paidHistory.map(
          (item) => `${item.date || "Date unknown"} - ${item.cause || "Payment"} - ${formatCurrency(item.amount)}`
        );
      } else {
        dueLines = ["Sign in to load mess finance from the server."];
        paidLines = ["Sign in to load mess finance from the server."];
      }
    }
  }


  const formatDate = (value) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "-";
    return date.toISOString().split("T")[0];
  };

  const formatAmount = (value) => {
    return Number(value || 0).toFixed(2);
  };

  const getEntryDateKey = (value) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toISOString().split("T")[0];
  };

  const getFilteredRows = (rows) => {
    return rows.filter((row) => {
      const rowDateStr = getEntryDateKey(row.date);
      if (!rowDateStr) return false;
      const isAfterStart = !startDate || rowDateStr >= startDate;
      const isBeforeEnd = !endDate || rowDateStr <= endDate;
      return isAfterStart && isBeforeEnd;
    });
  };

  const getCurrentRows = () => {
    return activeTab === "daily" ? getFilteredRows(dailyExpenses) : getFilteredRows(monthlyUtilities);
  };

  const exportCsv = () => {
    const rows = getCurrentRows();
    if (!rows.length) {
      alert("No rows available to export.");
      return;
    }

    const label = activeTab === "daily" ? "item" : "utility";
    const getLabelValue = (row) => (activeTab === "daily" ? row.item : row.name) || "";
    const csvLines = [
      `date,${label},added_by,amount`,
      ...rows
        .slice()
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .map((row) => `${formatDate(row.date)},"${String(getLabelValue(row)).replace(/"/g, '""')}","${String(row.addedBy?.name || "Manager").replace(/"/g, '""')}",${Number(row.amount || 0)}`)
    ];

    const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const suffix = `${startDate || "start"}_to_${endDate || "end"}`;
    link.download = `${activeTab}-expenses-${suffix}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const currentRows = getCurrentRows();
  const isDaily = activeTab === "daily";

  return (
    <DashboardLayout pageTitle="Expense Records">
      <div className="records-wrap glass-card">
        <div className="header-row">
          <h2>
            <i className="fas fa-file-invoice-dollar"></i> Expense History
          </h2>
          <Link className="back-link screen-only" to="/expense">
            Manage Expense
          </Link>
        </div>

        {/* Print-only Report Metadata Header */}
        <div className="print-only report-header">
          <h2>Messmate Expense Report</h2>
          <div className="report-meta">
            <strong>Mess:</strong> {mess?.messName || "Your Mess"} <br />
            <strong>Type:</strong> {isDaily ? "Daily Bazar Expenses" : "Monthly Utilities"} <br />
            <strong>Date Range:</strong> {startDate || "Beginning"} to {endDate || "End"} <br />
            <strong>Generated On:</strong> {new Date().toLocaleDateString()}
          </div>
        </div>

        {mess && (
          <div className="summary-grid">
            <div className="summary-card">
              <p className="label">Current Month Expense</p>
              <p className="value" id="monthExpenseValue">
                ৳{formatAmount(mess.currentMonthExpense)}
              </p>
            </div>
            <div className="summary-card">
              <p className="label">Current Month Meal</p>
              <p className="value" id="monthMealValue">
                {formatAmount(mess.currentMonthMeal)}
              </p>
            </div>
            <div className="summary-card">
              <p className="label">Meal Rate</p>
              <p className="value" id="mealRateValue">
                ৳{formatAmount(mess.avgMealRate)}
              </p>
            </div>
          </div>
        )}

        {user && (
          <div className="panel finance screen-only">
            <div className="fin">
              <h3>Total Due</h3>
              <div className="amt">{dueTotalDisplay}</div>
              <ul>
                {dueLines.length ? (
                  dueLines.map((line, idx) => <li key={idx}>{line}</li>)
                ) : (
                  <li>No due records yet.</li>
                )}
              </ul>
            </div>
            <div className="fin">
              <h3>Paid to Date</h3>
              <div className="amt">{paidTotalDisplay}</div>
              <ul>
                {paidLines.length ? (
                  paidLines.map((line, idx) => <li key={idx}>{line}</li>)
                ) : (
                  <li>No payments recorded yet.</li>
                )}
              </ul>
            </div>
          </div>
        )}

        <div className="tabs screen-only">
          <button
            id="dailyTab"
            className={`tab-btn ${isDaily ? "active" : ""}`}
            type="button"
            onClick={() => setActiveTab("daily")}
          >
            Daily Expenses
          </button>
          <button
            id="utilitiesTab"
            className={`tab-btn ${!isDaily ? "active" : ""}`}
            type="button"
            onClick={() => setActiveTab("utilities")}
          >
            Monthly Utilities
          </button>
        </div>

        <div className="toolbar screen-only">
          <div className="toolbar-field">
            <span>From:</span>
            <input
              id="startDate"
              className="date-picker"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div className="toolbar-field">
            <span>To:</span>
            <input
              id="endDate"
              className="date-picker"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
          <button id="exportCsvBtn" className="action-btn" type="button" onClick={exportCsv}>
            Export CSV
          </button>
          <button id="exportPdfBtn" className="action-btn" type="button" onClick={() => window.print()}>
            Export PDF
          </button>
        </div>

        {loading ? (
          <p className="meta">Loading expenses...</p>
        ) : !user?.messId ? (
          <div className="muted">Join a mess first, then add expenses.</div>
        ) : errorMsg ? (
          <div className="muted">{errorMsg}</div>
        ) : currentRows.length === 0 ? (
          <div className="muted">No expense records found yet.</div>
        ) : (
          <>
            <p className="meta">
              Showing {currentRows.length} {isDaily ? "daily expense" : "monthly utility"} item(s).
            </p>
            <div id="tableWrap" className="table-scroll">
              <table className="glass-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>{isDaily ? "Item" : "Utility"}</th>
                    <th>Added By</th>
                    <th>Amount (৳)</th>
                  </tr>
                </thead>
                <tbody>
                  {currentRows
                    .slice()
                    .sort((a, b) => new Date(b.date) - new Date(a.date))
                    .map((row, idx) => (
                      <tr key={row._id || idx}>
                        <td>{formatDate(row.date)}</td>
                        <td>{(isDaily ? row.item : row.name) || "-"}</td>
                        <td>{row.addedBy?.name || "Manager"}</td>
                        <td>৳{formatAmount(row.amount)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
