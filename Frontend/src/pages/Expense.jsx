import React, { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout";
import CONFIG from "../config";

export default function Expense() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);

  // Monthly Expenses State
  const [electricity, setElectricity] = useState("");
  const [gas, setGas] = useState("");
  const [rent, setRent] = useState("");
  const [water, setWater] = useState("");

  // Custom Monthly Expenses State
  const [customName, setCustomName] = useState("");
  const [customAmount, setCustomAmount] = useState("");
  const [customList, setCustomList] = useState([]);

  // Bazar Expenses State
  const [bazarItem, setBazarItem] = useState("");
  const [bazarCost, setBazarCost] = useState("");
  const [bazarDate, setBazarDate] = useState(() => {
    return new Date().toISOString().split("T")[0];
  });
  const [bazarList, setBazarList] = useState([]);
  const [isBazarLoading, setIsBazarLoading] = useState(false);
  const [isUtilityLoading, setIsUtilityLoading] = useState(false);

  // Verification lists for manager
  const [pendingRequests, setPendingRequests] = useState([]);
  const [isActionLoading, setIsActionLoading] = useState(false);

  const loadPendingRequests = async (currentUser) => {
    const token = localStorage.getItem("token");
    if (!token || !currentUser || currentUser.role !== "manager") return;
    const uid = currentUser._id || currentUser.id;

    try {
      const response = await fetch(
        `${CONFIG.API_BASE_URL}/api/expenseRequest?managerId=${encodeURIComponent(uid)}&status=pending`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.ok) {
        const payload = await response.json();
        setPendingRequests(Array.isArray(payload.expenseRequests) ? payload.expenseRequests : []);
      }
    } catch (err) {
      console.error("Failed to load pending expenses in Expense page:", err);
    }
  };

  const handleExpenseAction = async (requestId, action) => {
    const token = localStorage.getItem("token");
    if (!token) return;

    const confirmAction = window.confirm(
      `Are you sure you want to ${action === "approved" ? "approve" : "decline"} this expense request?`
    );
    if (!confirmAction) return;

    setIsActionLoading(true);
    try {
      const response = await fetch(`${CONFIG.API_BASE_URL}/api/expenseRequest/update`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ requestId, action })
      });

      if (response.ok) {
        alert(`✅ Expense request ${action === "approved" ? "approved" : "declined"}!`);
        // Remove from pending list
        setPendingRequests((prev) => prev.filter((x) => x._id !== requestId));
      } else {
        const data = await response.json().catch(() => ({}));
        alert(`❌ ${data.message || "Failed to update expense request."}`);
      }
    } catch (err) {
      console.error(err);
      alert("❌ Network error.");
    } finally {
      setIsActionLoading(false);
    }
  };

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
            if (updatedUser.role === "manager") {
              loadPendingRequests(updatedUser);
            }
          }
        }
      } catch (err) {
        console.error("Failed to sync profile in Expense:", err);
      }
    };

    try {
      const storedUser = JSON.parse(localStorage.getItem("user") || "null");
      if (storedUser) {
        setUser(storedUser);
        if (storedUser.role === "manager") {
          loadPendingRequests(storedUser);
        }
      }
    } catch (e) {
      setUser(null);
    }

    fetchLatestUser();
  }, []);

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


  const pushExpenseEntry = async (payload) => {
    const messId = user?.messId;
    const token = localStorage.getItem("token");
    if (!messId) {
      throw new Error("No mess selected for this user.");
    }
    if (!token) {
      navigate("/login");
      throw new Error("Session expired. Please log in again.");
    }

    const response = await fetch(
      `${CONFIG.API_BASE_URL}/api/mess/${encodeURIComponent(messId)}/monthly-totals`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      }
    );

    if (response.status === 401) {
      navigate("/login");
      throw new Error("Session expired. Please log in again.");
    }

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.message || "Failed to update expense.");
    }
  };

  const submitExpenseRequest = async (payload) => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/login");
      throw new Error("Session expired. Please log in again.");
    }

    const response = await fetch(
      `${CONFIG.API_BASE_URL}/api/expenseRequest/create`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      }
    );

    if (response.status === 401) {
      navigate("/login");
      throw new Error("Session expired. Please log in again.");
    }

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.message || "Failed to submit expense request.");
    }
  };

  const handleAddCustomExpense = () => {
    const name = customName.trim();
    const amount = Number(customAmount || 0);

    if (!name || !amount) {
      alert("⚠️ Enter both custom expense name and amount.");
      return;
    }

    if (amount < 0) {
      alert("⚠️ Custom expense cannot be negative!");
      return;
    }

    setCustomList([...customList, { name, amount }]);
    setCustomName("");
    setCustomAmount("");
  };

  const handleAddMonthlyExpense = async () => {
    const electricityVal = Number(electricity || 0);
    const gasVal = Number(gas || 0);
    const rentVal = Number(rent || 0);
    const waterVal = Number(water || 0);
    const utilityItems = [];

    if (electricityVal > 0) utilityItems.push({ name: "Electricity Bill", amount: electricityVal });
    if (gasVal > 0) utilityItems.push({ name: "Gas Bill", amount: gasVal });
    if (rentVal > 0) utilityItems.push({ name: "Rent", amount: rentVal });
    if (waterVal > 0) utilityItems.push({ name: "Water Bill", amount: waterVal });

    customList.forEach((entry) => {
      if (entry.amount > 0) utilityItems.push({ name: entry.name, amount: entry.amount });
    });

    const total = utilityItems.reduce((sum, item) => sum + item.amount, 0);

    if ([electricityVal, gasVal, rentVal, waterVal].some((value) => value < 0)) {
      alert("⚠️ Expense values cannot be negative!");
      return;
    }

    if (total <= 0) {
      alert("⚠️ Enter at least one monthly expense amount.");
      return;
    }

    setIsUtilityLoading(true);
    try {
      const isManager = user?.role === "manager";
      if (isManager) {
        await pushExpenseEntry({
          expenseDelta: total,
          mealDelta: 0,
          expenseType: "monthly_utility",
          monthlyUtilities: utilityItems,
        });
        alert("✅ Monthly expense added and total updated!");
      } else {
        for (const item of utilityItems) {
          await submitExpenseRequest({
            expenseType: "monthly_utility",
            name: item.name,
            amount: item.amount,
            date: new Date()
          });
        }
        alert("✅ Monthly expense verification request submitted to manager!");
      }
      setCustomList([]);
      setElectricity("");
      setGas("");
      setRent("");
      setWater("");
    } catch (error) {
      alert(`❌ ${error.message}`);
    } finally {
      setIsUtilityLoading(false);
    }
  };

  const handleAddBazarItem = async (e) => {
    e.preventDefault();
    const item = bazarItem.trim();
    const cost = Number(bazarCost || 0);
    const date = bazarDate;

    if (!item || !cost || !date) {
      alert("⚠️ Please fill all fields!");
      return;
    }

    if (cost < 0) {
      alert("⚠️ Cost cannot be negative!");
      return;
    }

    setIsBazarLoading(true);
    const tempBazar = { date, item, amount: cost };
    setBazarList([...bazarList, tempBazar]);

    try {
      const isManager = user?.role === "manager";
      if (isManager) {
        await pushExpenseEntry({
          expenseDelta: cost,
          mealDelta: 0,
          expenseType: "daily_expense",
          dailyExpense: {
            item,
            amount: cost,
            date,
          },
        });
        alert("✅ Bazar expense added and monthly total updated!");
      } else {
        await submitExpenseRequest({
          expenseType: "daily_expense",
          name: item,
          amount: cost,
          date
        });
        alert("✅ Bazar expense verification request submitted to manager!");
      }
      setBazarItem("");
      setBazarCost("");
    } catch (error) {
      alert(`❌ ${error.message}`);
      // Remove the failed bazar item from the preview list
      setBazarList((prev) => prev.filter((x) => x !== tempBazar));
    } finally {
      setIsBazarLoading(false);
    }
  };

  const setQuickBazarItem = (itemName) => {
    setBazarItem(itemName);
    // Focus cost field
    const costInput = document.getElementById("bazarCost");
    if (costInput) costInput.focus();
  };

  return (
    <DashboardLayout pageTitle="Expense Records">
      <div className="expense-page-inner">
        <div className="header-row">
          <h2>
            <i className="fas fa-wallet"></i> Manage Expenses
          </h2>
          <Link className="back-link screen-only" to="/daily-expenses">
            View Expense Records
          </Link>
        </div>
        <div className="expense-container">
          {!user?.messId ? (
            <div className="card glass-card" style={{ textAlign: "center", padding: "40px" }}>
              <h2 style={{ color: "var(--color-secondary)", marginBottom: "15px" }}>⚠️ No Mess Joined</h2>
              <p style={{ color: "var(--text-soft)", marginBottom: "25px", fontSize: "0.95rem" }}>
                You must join or create a mess before you can submit or manage expenses.
              </p>
              <button 
                className="action-btn" 
                onClick={() => navigate("/mymess")}
                style={{
                  background: "var(--color-primary)",
                  color: "#0a192f",
                  padding: "10px 20px",
                  borderRadius: "8px",
                  border: "none",
                  fontWeight: "bold",
                  cursor: "pointer"
                }}
              >
                Go to My Mess
              </button>
            </div>
          ) : (
            <>
              {/* Personal Finance Summary Panel */}
              <div className="panel finance">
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

              {/* Verification Panel for Managers */}
              {user?.role === "manager" && pendingRequests.length > 0 && (
                <div 
                  className="card glass-card" 
                  style={{ 
                    border: "1px solid var(--dash-cyan)", 
                    boxShadow: "0 0 20px rgba(34, 211, 238, 0.15)", 
                    marginBottom: "30px" 
                  }}
                >
                  <h2 style={{ color: "var(--dash-cyan)", display: "flex", alignItems: "center", gap: "8px", margin: "0 0 15px 0" }}>
                    <i className="fas fa-receipt"></i> Pending Expense Requests ({pendingRequests.length})
                  </h2>
                  <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
                    {pendingRequests.map((req) => (
                      <div
                        key={req._id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "15px",
                          background: "rgba(255, 255, 255, 0.03)",
                          borderRadius: "10px",
                          flexWrap: "wrap",
                          gap: "15px",
                          border: "1px solid var(--dash-border)"
                        }}
                      >
                        <div style={{ flex: "1 1 300px" }}>
                          <h3 style={{ margin: "0 0 5px 0", fontSize: "1.05rem", color: "var(--text-main)" }}>
                            {req.expenseType === "daily_expense" ? "🛒 Daily Bazar" : "🏠 Monthly Utility"} Request from <span style={{ color: "var(--dash-cyan)" }}>{req.requesterId?.name || "Member"}</span>
                          </h3>
                          <p style={{ margin: "0", color: "#a3b3c9", fontSize: "0.88rem" }}>
                            <strong>Item/Utility:</strong> {req.name} • <strong>Amount:</strong> ৳{req.amount} • <strong>Date:</strong> {req.date ? new Date(req.date).toLocaleDateString() : ""}
                          </p>
                        </div>
                        <div style={{ display: "flex", gap: "10px" }}>
                          <button
                            type="button"
                            onClick={() => handleExpenseAction(req._id, "approved")}
                            disabled={isActionLoading}
                            style={{
                              border: "none",
                              borderRadius: "8px",
                              padding: "8px 16px",
                              fontWeight: "600",
                              cursor: "pointer",
                              background: "var(--color-primary)",
                              color: "#0a192f"
                            }}
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExpenseAction(req._id, "rejected")}
                            disabled={isActionLoading}
                            style={{
                              border: "none",
                              borderRadius: "8px",
                              padding: "8px 16px",
                              fontWeight: "600",
                              cursor: "pointer",
                              background: "var(--color-secondary)",
                              color: "#fff"
                            }}
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="card glass-card">
                <h2>🏠 Monthly Expenses</h2>
                <form onSubmit={(e) => e.preventDefault()}>
                  <div className="monthly-grid">
                    <div className="field">
                      <label htmlFor="electricity">Electricity Bill (৳)</label>
                      <input
                        type="number"
                        id="electricity"
                        placeholder="Enter amount"
                        value={electricity}
                        onChange={(e) => setElectricity(e.target.value)}
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="gas">Gas Bill (৳)</label>
                      <input
                        type="number"
                        id="gas"
                        placeholder="Enter amount"
                        value={gas}
                        onChange={(e) => setGas(e.target.value)}
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="rent">Rent (৳)</label>
                      <input
                        type="number"
                        id="rent"
                        placeholder="Enter amount"
                        value={rent}
                        onChange={(e) => setRent(e.target.value)}
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="water">Water Bill (৳)</label>
                      <input
                        type="number"
                        id="water"
                        placeholder="Enter amount"
                        value={water}
                        onChange={(e) => setWater(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="custom-expense-box">
                    <h3>Customize Monthly Expense</h3>
                    <p>Add any extra monthly cost here (e.g., Internet, Cleaner, Maintenance).</p>

                    <div className="monthly-grid">
                      <div className="field">
                        <label htmlFor="customExpenseName">Expense Name</label>
                        <input
                          type="text"
                          id="customExpenseName"
                          placeholder="e.g., Internet Bill"
                          value={customName}
                          onChange={(e) => setCustomName(e.target.value)}
                        />
                      </div>

                      <div className="field">
                        <label htmlFor="customExpenseAmount">Amount (৳)</label>
                        <input
                          type="number"
                          id="customExpenseAmount"
                          placeholder="Enter amount"
                          value={customAmount}
                          onChange={(e) => setCustomAmount(e.target.value)}
                        />
                      </div>
                    </div>

                    <button type="button" onClick={handleAddCustomExpense}>
                      Add Custom Item
                    </button>
                    {customList.length > 0 && (
                      <div className="table-scroll" style={{ marginTop: "15px" }}>
                        <table id="customExpenseTable" className="glass-table">
                          <thead>
                            <tr>
                              <th>Expense</th>
                              <th>Amount (৳)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {customList.map((entry, idx) => (
                              <tr key={idx}>
                                <td>{entry.name}</td>
                                <td>৳{entry.amount.toFixed(2)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  <button type="button" onClick={handleAddMonthlyExpense} disabled={isUtilityLoading}>
                    {isUtilityLoading 
                      ? (user?.role === "manager" ? "Adding..." : "Submitting...") 
                      : (user?.role === "manager" ? "Add Monthly Expense" : "Request Monthly Expense")}
                  </button>
                </form>
              </div>

              <div className="card glass-card">
                <h2>🛒 Daily Bazar Expenses</h2>
                <form id="bazarForm" onSubmit={handleAddBazarItem}>
                  <p className="quick-entry-note">Fast entry: choose a quick item, enter cost, then press Enter.</p>

                  <div className="quick-item-wrap">
                    <span>Quick Items</span>
                    <div className="quick-item-list">
                      <button type="button" className="quick-item-btn" onClick={() => setQuickBazarItem("Rice")}>
                        Rice
                      </button>
                      <button type="button" className="quick-item-btn" onClick={() => setQuickBazarItem("Vegetables")}>
                        Vegetables
                      </button>
                      <button type="button" className="quick-item-btn" onClick={() => setQuickBazarItem("Fish")}>
                        Fish
                      </button>
                      <button type="button" className="quick-item-btn" onClick={() => setQuickBazarItem("Chicken")}>
                        Chicken
                      </button>
                      <button type="button" className="quick-item-btn" onClick={() => setQuickBazarItem("Oil")}>
                        Oil
                      </button>
                    </div>
                  </div>

                  <div className="bazar-grid">
                    <div className="field">
                      <label htmlFor="bazarItem">Item</label>
                      <input
                        type="text"
                        id="bazarItem"
                        placeholder="e.g., Vegetables, Rice, Oil"
                        required
                        value={bazarItem}
                        onChange={(e) => setBazarItem(e.target.value)}
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="bazarCost">Cost (৳)</label>
                      <input
                        type="number"
                        id="bazarCost"
                        placeholder="Enter cost"
                        min="0"
                        step="1"
                        required
                        value={bazarCost}
                        onChange={(e) => setBazarCost(e.target.value)}
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="bazarDate">Date</label>
                      <input
                        type="date"
                        id="bazarDate"
                        required
                        value={bazarDate}
                        onChange={(e) => setBazarDate(e.target.value)}
                      />
                    </div>
                  </div>

                  <button type="submit" id="addBazarBtn" disabled={isBazarLoading}>
                    {isBazarLoading 
                      ? (user?.role === "manager" ? "Adding..." : "Submitting...") 
                      : (user?.role === "manager" ? "Add Bazar Item" : "Request Bazar Item")}
                  </button>
                </form>

                {bazarList.length > 0 && (
                  <div className="table-scroll" style={{ marginTop: "20px" }}>
                    <table id="bazarTable" className="glass-table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Item</th>
                          <th>Cost (৳)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bazarList.map((row, idx) => (
                          <tr key={idx}>
                            <td>{row.date}</td>
                            <td>{row.item}</td>
                            <td>৳{row.amount.toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <footer className="expense-footer">
          <p>© 2026 MessMate | Expense Dashboard</p>
        </footer>
      </div>
    </DashboardLayout>
  );
}
