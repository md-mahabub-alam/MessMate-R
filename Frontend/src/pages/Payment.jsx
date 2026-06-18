import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout";
import CONFIG from "../config";

export default function Payment() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Requests list
  const [paymentRequests, setPaymentRequests] = useState([]);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [toast, setToast] = useState({ text: "", isError: false });

  const showToast = (text, isError = false) => {
    setToast({ text, isError });
    setTimeout(() => {
      setToast({ text: "", isError: false });
    }, 2200);
  };

  const fetchProfileAndRequests = async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/login");
      return;
    }

    try {
      // 1. Fetch latest profile
      const profileRes = await fetch(`${CONFIG.API_BASE_URL}/api/user/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (profileRes.ok) {
        const payload = await profileRes.json();
        if (payload?.user) {
          setUser(payload.user);
          localStorage.setItem("user", JSON.stringify(payload.user));
          
          // 2. Fetch payment requests for requester
          const uid = payload.user._id || payload.user.id;
          const reqRes = await fetch(
            `${CONFIG.API_BASE_URL}/api/paymentRequest?requesterId=${encodeURIComponent(uid)}`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          if (reqRes.ok) {
            const reqPayload = await reqRes.json();
            setPaymentRequests(Array.isArray(reqPayload.paymentRequests) ? reqPayload.paymentRequests : []);
          }
        }
      }
    } catch (err) {
      console.error("Failed to load payment info:", err);
    } finally {
      setLoadingRequests(false);
    }
  };

  useEffect(() => {
    fetchProfileAndRequests();
  }, [navigate]);

  const handleSubmitRequest = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem("token");
    if (!token) return;

    const amtNum = Number(amount);
    if (Number.isNaN(amtNum) || amtNum <= 0) {
      showToast("Please enter a valid positive amount.", true);
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(`${CONFIG.API_BASE_URL}/api/paymentRequest/create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          amount: amtNum,
          paymentMethod,
          note
        })
      });

      const data = await response.json();
      if (response.ok) {
        showToast("Payment request submitted for verification!");
        setAmount("");
        setNote("");
        fetchProfileAndRequests(); // Refresh data
      } else {
        showToast(data.message || "Failed to submit request.", true);
      }
    } catch (err) {
      console.error(err);
      showToast("Network error.", true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatCurrency = (val) => {
    return `৳ ${Number(val || 0).toLocaleString()}`;
  };

  const formatDate = (val) => {
    if (!val) return "Date unknown";
    return new Date(val).toLocaleDateString();
  };

  if (!user) {
    return (
      <DashboardLayout pageTitle="Payments & Dues">
        <div style={{ color: "white", padding: "20px" }}>Loading session details...</div>
      </DashboardLayout>
    );
  }

  // Combined payment records:
  // Verified history (from user.paymentHistory)
  const verifiedPayments = Array.isArray(user.paymentHistory)
    ? user.paymentHistory.map((item, idx) => ({
        id: `v-${idx}`,
        date: item.createdAt,
        amount: item.amount,
        method: item.paymentMethod || "cash",
        note: item.note || "Recorded Payment",
        status: "verified"
      }))
    : [];

  // Unverified requests (from paymentRequest where status is pending or rejected)
  const requestHistory = paymentRequests
    .filter((req) => req.status !== "approved") // approved ones are already inside verifiedPayments
    .map((req) => ({
      id: req._id,
      date: req.createdAt,
      amount: req.amount,
      method: req.paymentMethod,
      note: req.note,
      status: req.status // pending or rejected
    }));

  // Combine and sort by date descending
  const allHistory = [...verifiedPayments, ...requestHistory].sort(
    (a, b) => new Date(b.date) - new Date(a.date)
  );

  return (
    <DashboardLayout pageTitle="Payments & Dues">
      <div className="expense-page-inner">
        
        {/* Dynamic Financial Overview */}
        <div className="panel finance" style={{ marginBottom: "25px", marginTop: 0 }}>
          <div className="fin">
            <h3>Current Outstanding Due</h3>
            <div className="amt" style={{ color: user.dueAmount > 0 ? "#ff8c8c" : "var(--accent)" }}>
              {formatCurrency(user.dueAmount)}
            </div>
            <p style={{ color: "var(--text-soft)", fontSize: "0.85rem", margin: "0" }}>
              {user.dueAmount > 0 
                ? "Please submit payment verification request once you have paid the bill." 
                : "Great! Your account has no pending dues."}
            </p>
          </div>
          <div className="fin">
            <h3>Total Paid to Date</h3>
            <div className="amt" style={{ color: "#00ffb7" }}>
              {formatCurrency(user.totalPaid)}
            </div>
            <p style={{ color: "var(--text-soft)", fontSize: "0.85rem", margin: "0" }}>
              Accumulated verified payments in this mess.
            </p>
          </div>
        </div>

        {/* Action Panel Grid */}
        <div className="member-management-grid">
          
          {/* Pay Bill / Add Balance Form */}
          <div className="card add-member-form glass-card" style={{ height: "fit-content" }}>
            <h2>Pay Bill / Add Balance</h2>
            <p style={{ fontSize: "0.86rem", color: "var(--text-soft)", marginBottom: "20px" }}>
              Submit a payment notice. Once the manager confirms receipt of funds, your balance will be updated.
            </p>
            <form onSubmit={handleSubmitRequest}>
              <div className="form-group">
                <label htmlFor="amountInput">Payment Amount (৳)</label>
                <input
                  type="number"
                  id="amountInput"
                  min="1"
                  required
                  placeholder="e.g. 1000"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label htmlFor="methodSelect">Payment Method</label>
                <select
                  id="methodSelect"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  <option value="cash">Cash</option>
                  <option value="bkash">bKash</option>
                  <option value="nagad">Nagad</option>
                  <option value="bank">Bank</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="noteInput">Payment Notes / TxID</label>
                <textarea
                  id="noteInput"
                  placeholder="e.g. Sent from 0171XXX. TrxID: ABC123XYZ"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  style={{ minHeight: "80px" }}
                ></textarea>
              </div>
              <button
                type="submit"
                className="submit-btn"
                disabled={isSubmitting}
                style={{ background: "var(--color-primary)", color: "#0a192f" }}
              >
                {isSubmitting ? "Submitting..." : "Submit Payment Request"}
              </button>
            </form>
          </div>

          {/* Payment & Request History list */}
          <div className="member-table-container card glass-card" style={{ flexGrow: 1 }}>
            <h2>Transaction & Request History</h2>
            <div className="table-scroll">
              <table className="glass-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Method</th>
                    <th>Amount</th>
                    <th>Notes</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingRequests ? (
                    <tr>
                      <td colSpan="5">Loading transaction logs...</td>
                    </tr>
                  ) : allHistory.length === 0 ? (
                    <tr>
                      <td colSpan="5">No payment history or requests found.</td>
                    </tr>
                  ) : (
                    allHistory.map((item) => (
                      <tr key={item.id}>
                        <td>{formatDate(item.date)}</td>
                        <td>{item.method.toUpperCase()}</td>
                        <td style={{ fontWeight: "600", color: item.status === "verified" ? "#00ffb7" : "inherit" }}>
                          ৳ {item.amount.toLocaleString()}
                        </td>
                        <td style={{ fontSize: "0.85rem", color: "var(--text-soft)" }}>
                          {item.note || "—"}
                        </td>
                        <td>
                          {item.status === "verified" && (
                            <span className="status-badge status-active">Verified</span>
                          )}
                          {item.status === "pending" && (
                            <span className="status-badge status-pending">Pending</span>
                          )}
                          {item.status === "rejected" && (
                            <span className="status-badge status-critical">Declined</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>

      </div>

      {/* Toast Alert */}
      {toast.text && (
        <div className="toast-container" style={{ position: "fixed", top: "20px", right: "20px", zIndex: 4000 }}>
          <div
            className={`toast ${toast.isError ? "error" : ""}`}
            style={{
              padding: "10px 14px",
              borderRadius: "8px",
              fontWeight: "600",
              fontSize: "0.9rem",
              color: "#0a192f",
              boxShadow: "0 8px 20px rgba(0,0,0,0.25)",
              background: toast.isError ? "#ff8c8c" : "#00ffb7",
            }}
          >
            {toast.text}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
