import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout";
import CONFIG from "../config";

export default function ManageMember() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [messId, setMessId] = useState("");
  
  // Data lists
  const [members, setMembers] = useState([]);
  const [filteredMembers, setFilteredMembers] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");

  // Due Form state
  const [dueMemberId, setDueMemberId] = useState("");
  const [dueAmount, setDueAmount] = useState("");
  const [dueNote, setDueNote] = useState("");

  // Payment Form state
  const [payMemberId, setPayMemberId] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("cash");
  const [payNote, setPayNote] = useState("");

  // Direct Add Member state
  const [addIdentifier, setAddIdentifier] = useState("");
  const [addingMember, setAddingMember] = useState(false);

  // Auto-Calculate Dues state
  const [calculatingDues, setCalculatingDues] = useState(false);

  // Member Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMember, setDrawerMember] = useState(null);
  const [drawerTransactions, setDrawerTransactions] = useState([]);
  const [isTxLoading, setIsTxLoading] = useState(false);

  // Pending payment requests state
  const [pendingPayments, setPendingPayments] = useState([]);
  const [isPaymentActionLoading, setIsPaymentActionLoading] = useState(false);


  // Stats summaries
  const [summary, setSummary] = useState({
    totalMembers: 0,
    totalDue: 0,
    paidMonth: 0,
    criticalMembers: 0
  });

  // Action Menu dropdown state
  const [activeDropdown, setActiveDropdown] = useState(null); // memberId

  // Remove confirmation modal state
  const [confirmModal, setConfirmModal] = useState({ open: false, memberId: "", memberName: "" });

  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState({ text: "", type: "success" });

  const showToast = (text, type = "success") => {
    setToast({ text, type });
    setTimeout(() => {
      setToast({ text: "", type: "success" });
    }, 2200);
  };

  useEffect(() => {
    const init = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        navigate("/login");
        return;
      }

      try {
        const res = await fetch(`${CONFIG.API_BASE_URL}/api/user/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.ok) {
          const payload = await res.json();
          if (payload?.user) {
            setUser(payload.user);
            localStorage.setItem("user", JSON.stringify(payload.user));
            
            if (payload.user.role !== "manager") {
              alert("Access denied. Manager account required.");
              navigate("/mymess");
              return;
            }

            if (!payload.user.messId) {
              navigate("/mymess");
              return;
            }
            setMessId(payload.user.messId);
          }
        } else {
          // Fallback to localstorage
          const stored = JSON.parse(localStorage.getItem("user") || "null");
          if (!stored) {
            navigate("/login");
            return;
          }
          setUser(stored);
          setMessId(stored.messId);
        }
      } catch (err) {
        console.error(err);
      }
    };

    init();
  }, [navigate]);

  const apiRequest = async (url, options = {}) => {
    const token = localStorage.getItem("token");
    const response = await fetch(url, {
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
      ...options,
    });

    if (response.status === 401) {
      localStorage.removeItem("token");
      navigate("/login");
      throw new Error("Session expired");
    }

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload?.message || "Request failed");
    }
    return payload;
  };

  const loadPendingPayments = async (currentUser) => {
    const token = localStorage.getItem("token");
    if (!token || !currentUser || currentUser.role !== "manager") return;
    const uid = currentUser._id || currentUser.id;

    try {
      const response = await fetch(
        `${CONFIG.API_BASE_URL}/api/paymentRequest?managerId=${encodeURIComponent(uid)}&status=pending`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.ok) {
        const payload = await response.json();
        setPendingPayments(Array.isArray(payload.paymentRequests) ? payload.paymentRequests : []);
      }
    } catch (err) {
      console.error("Failed to load pending payments in ManageMember:", err);
    }
  };

  const handlePaymentAction = async (requestId, action) => {
    const token = localStorage.getItem("token");
    if (!token) return;

    const confirmAction = window.confirm(
      `Are you sure you want to ${action === "approved" ? "approve" : "decline"} this payment request?`
    );
    if (!confirmAction) return;

    setIsPaymentActionLoading(true);
    try {
      const response = await fetch(`${CONFIG.API_BASE_URL}/api/paymentRequest/update`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ requestId, action })
      });

      if (response.ok) {
        showToast(`Payment request ${action === "approved" ? "approved" : "declined"}!`);
        setPendingPayments((prev) => prev.filter((x) => x._id !== requestId));
        loadManageMembers();
      } else {
        const data = await response.json().catch(() => ({}));
        showToast(data.message || "Failed to update payment request.", "error");
      }
    } catch (err) {
      console.error(err);
      showToast("Network error.", "error");
    } finally {
      setIsPaymentActionLoading(false);
    }
  };

  const loadManageMembers = async () => {
    if (!messId) return;
    try {
      const payload = await apiRequest(`${CONFIG.API_BASE_URL}/api/mess/${encodeURIComponent(messId)}/members`);
      const memberList = Array.isArray(payload?.members) ? payload.members : [];
      setMembers(memberList);
      setFilteredMembers(memberList);
      updateSummaryStats(memberList);

      const storedUser = JSON.parse(localStorage.getItem("user") || "null");
      if (storedUser) {
        loadPendingPayments(storedUser);
      }
    } catch (error) {
      console.error("Load members failed:", error);
      showToast("Unable to load members.", "error");
    } finally {
      setLoading(false);
    }
  };


  useEffect(() => {
    if (messId) {
      loadManageMembers();
    }
  }, [messId]);

  // Apply search query filter
  useEffect(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      setFilteredMembers(members);
      return;
    }

    const filtered = members.filter((m) => {
      const name = String(m.name || "").toLowerCase();
      const email = String(m.email || "").toLowerCase();
      const phone = String(m.phone || "").toLowerCase();
      return name.includes(query) || email.includes(query) || phone.includes(query);
    });
    setFilteredMembers(filtered);
  }, [searchQuery, members]);

  const parseNotes = (noteText) => {
    const clean = String(noteText || "").trim();
    if (!clean) return [];
    return clean
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((entry, idx) => ({ id: `${idx}-${entry}`, text: entry }));
  };

  const updateSummaryStats = (list) => {
    const totalMembers = list.length;
    const totalDue = list.reduce((sum, m) => sum + (Number(m.dueAmount) || 0), 0);
    const criticalMembers = list.filter((m) => (Number(m.dueAmount) || 0) >= 1000).length;
    
    // Payments count based on parseNotes
    const paidThisMonth = list.reduce((sum, m) => {
      const notes = parseNotes(m.memberNote);
      const payments = notes.filter((n) => n.text.toLowerCase().includes("payment"));
      // Extract numeric amounts from payments notes if possible, otherwise 0
      const amountParsed = payments.reduce((acc, p) => {
        const match = p.text.match(/payment \(\w+\): (\d+)/i);
        return acc + (match ? parseInt(match[1]) : 0);
      }, 0);
      return sum + amountParsed;
    }, 0);

    setSummary({
      totalMembers,
      totalDue,
      paidMonth: paidThisMonth,
      criticalMembers
    });
  };

  const formatMoney = (amount) => {
    return `৳ ${Number(amount || 0).toLocaleString()}`;
  };

  const getStatusInfo = (member) => {
    const due = Number(member?.dueAmount) || 0;
    const role = member?.role || "member";
    if (role === "none") {
      return { text: "Inactive", className: "status-inactive" };
    }
    if (due >= 1000) {
      return { text: "Critical Due", className: "status-critical" };
    }
    if (due > 0) {
      return { text: "Pending Due", className: "status-pending" };
    }
    return { text: "Active", className: "status-active" };
  };

  const handleRoleUpdate = async (memberId, nextRole) => {
    const uid = user?._id || user?.id || "";
    if (!uid || !messId || !memberId) return;
    try {
      await apiRequest(
        `${CONFIG.API_BASE_URL}/api/mess/${encodeURIComponent(messId)}/members/${encodeURIComponent(memberId)}/role`,
        {
          method: "PATCH",
          body: JSON.stringify({ requesterId: uid, role: nextRole }),
        }
      );
      showToast("Member role updated.");
      loadManageMembers();
    } catch (error) {
      showToast(error.message, "error");
    }
  };

  const handleSaveBalanceNote = async (e) => {
    e.preventDefault();
    const uid = user?._id || user?.id || "";
    if (!uid || !messId) return;

    if (!dueMemberId) {
      showToast("Please select a member.", "error");
      return;
    }
    const parsedDue = Number(dueAmount);
    if (!Number.isFinite(parsedDue)) {
      showToast("Due amount must be a valid number.", "error");
      return;
    }

    try {
      await apiRequest(
        `${CONFIG.API_BASE_URL}/api/mess/${encodeURIComponent(messId)}/members/${encodeURIComponent(dueMemberId)}/balance-note`,
        {
          method: "PATCH",
          body: JSON.stringify({
            requesterId: uid,
            dueAmount: parsedDue,
            note: dueNote,
          }),
        }
      );
      await apiRequest(
        `${CONFIG.API_BASE_URL}/api/mess/${encodeURIComponent(messId)}/members/${encodeURIComponent(dueMemberId)}/transactions`,
        {
          method: "POST",
          body: JSON.stringify({
            requesterId: uid,
            type: "due",
            amount: parsedDue,
            note: dueNote || "Due updated by manager",
          }),
        }
      );
      showToast("Balance and note updated successfully.");
      setDueMemberId("");
      setDueAmount("");
      setDueNote("");
      loadManageMembers();
    } catch (error) {
      showToast(error.message, "error");
    }
  };

  const handleAddPayment = async (e) => {
    e.preventDefault();
    const uid = user?._id || user?.id || "";
    if (!uid || !messId) return;

    if (!payMemberId) {
      showToast("Please select a member for payment.", "error");
      return;
    }
    const parsedPay = Number(payAmount);
    if (!Number.isFinite(parsedPay) || parsedPay <= 0) {
      showToast("Payment amount must be greater than zero.", "error");
      return;
    }

    const member = members.find((m) => (m._id || m.id) === payMemberId);
    if (!member) {
      showToast("Selected member not found.", "error");
      return;
    }

    const currentDue = Number(member.dueAmount) || 0;
    const updatedDue = currentDue - parsedPay;
    const newLog = `[${new Date().toLocaleDateString()}] payment (${payMethod}): ${parsedPay}. ${payNote}`.trim();
    const updatedNote = [member.memberNote || "", newLog].filter(Boolean).join("\n");

    try {
      await apiRequest(
        `${CONFIG.API_BASE_URL}/api/mess/${encodeURIComponent(messId)}/members/${encodeURIComponent(payMemberId)}/balance-note`,
        {
          method: "PATCH",
          body: JSON.stringify({
            requesterId: uid,
            dueAmount: updatedDue,
            note: updatedNote,
          }),
        }
      );
      await apiRequest(
        `${CONFIG.API_BASE_URL}/api/mess/${encodeURIComponent(messId)}/members/${encodeURIComponent(payMemberId)}/transactions`,
        {
          method: "POST",
          body: JSON.stringify({
            requesterId: uid,
            type: "payment",
            amount: parsedPay,
            paymentMethod: payMethod,
            note: payNote || "Payment recorded by manager",
          }),
        }
      );
      showToast("Payment added successfully.");
      setPayMemberId("");
      setPayAmount("");
      setPayNote("");
      loadManageMembers();
    } catch (error) {
      showToast(error.message, "error");
    }
  };

  const handleAutoCalculateDues = async (e) => {
    e.preventDefault();
    const uid = user?._id || user?.id || "";
    if (!uid || !messId) return;

    const confirmAction = window.confirm(
      "Are you sure you want to calculate and apply monthly dues for all members? This will distribute monthly utilities equally and assign meal costs based on the calculated meal rate. This action will update members' payable dues."
    );
    if (!confirmAction) return;

    setCalculatingDues(true);
    try {
      const payload = await apiRequest(
        `${CONFIG.API_BASE_URL}/api/mess/${encodeURIComponent(messId)}/calculate-dues`,
        {
          method: "POST",
          body: JSON.stringify({ requesterId: uid }),
        }
      );
      showToast(payload.message || "Dues calculated and applied successfully!");
      loadManageMembers();
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setCalculatingDues(false);
    }
  };

  const handleAddMemberDirectly = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem("token");
    if (!token || !messId) return;

    const identifier = addIdentifier.trim();
    if (!identifier) {
      showToast("Please enter an email or phone number.", "error");
      return;
    }

    setAddingMember(true);
    try {
      await apiRequest(`${CONFIG.API_BASE_URL}/api/mess/${encodeURIComponent(messId)}/members`, {
        method: "POST",
        body: JSON.stringify({ identifier }),
      });
      showToast("Member added successfully!");
      setAddIdentifier("");
      loadManageMembers();
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setAddingMember(false);
    }
  };

  const handleDeleteMember = async (memberId) => {
    if (!messId || !memberId) return;
    try {
      await apiRequest(
        `${CONFIG.API_BASE_URL}/api/mess/${encodeURIComponent(messId)}/members/${encodeURIComponent(memberId)}`,
        {
          method: "DELETE",
        }
      );
      showToast("Member removed successfully.");
      setConfirmModal({ open: false, memberId: "", memberName: "" });
      loadManageMembers();
    } catch (error) {
      showToast(error.message, "error");
    }
  };

  const handleOpenDrawer = async (member) => {
    setDrawerMember(member);
    setDrawerOpen(true);
    setIsTxLoading(true);
    
    let txList = [];
    const uid = user?._id || user?.id || "";
    const memberId = member._id || member.id;
    
    try {
      const payload = await apiRequest(
        `${CONFIG.API_BASE_URL}/api/mess/${encodeURIComponent(messId)}/members/${encodeURIComponent(memberId)}/transactions?requesterId=${encodeURIComponent(uid)}`
      );
      txList = Array.isArray(payload?.transactions)
        ? payload.transactions.map((tx) => ({
            date: tx?.createdAt ? new Date(tx.createdAt).toLocaleDateString() : new Date().toLocaleDateString(),
            type: tx?.type || "adjustment",
            amount: Number(tx?.amount) || 0,
            note: [tx?.note || "", tx?.paymentMethod ? `(${tx.paymentMethod})` : ""].join(" ").trim(),
          }))
        : [];
    } catch (error) {
      // Fallback fallback transactions
      txList = [{
        date: new Date().toLocaleDateString(),
        type: "note",
        amount: 0,
        note: "No transactions logged.",
      }];
    }
    setDrawerTransactions(txList);
    setIsTxLoading(false);
  };

  const toggleDropdown = (e, mId) => {
    e.stopPropagation();
    if (activeDropdown === mId) {
      setActiveDropdown(null);
    } else {
      setActiveDropdown(mId);
    }
  };

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutside = () => setActiveDropdown(null);
    window.addEventListener("click", handleOutside);
    return () => window.removeEventListener("click", handleOutside);
  }, []);

  return (
    <DashboardLayout pageTitle="Manage Members & Expenses">
      <section className="main-content" style={{ padding: 0 }}>
        <div className="header" style={{ marginBottom: "25px" }}>
          <Link to="/expense" className="submit-btn" style={{ width: "auto", marginTop: 0, textDecoration: "none", display: "inline-flex", alignItems: "center" }}>
            ➕ Add New Expense
          </Link>
        </div>

        {/* Summary Dashboard Info */}
        <div className="summary-cards">
          <div className="summary-card">
            <div className="summary-label">Total Members</div>
            <div className="summary-value" id="summaryTotalMembers">{summary.totalMembers}</div>
          </div>
          <div className="summary-card">
            <div className="summary-label">Total Pending Due</div>
            <div className="summary-value" id="summaryTotalDue">{formatMoney(summary.totalDue)}</div>
          </div>
          <div className="summary-card">
            <div className="summary-label">Total Paid This Month</div>
            <div className="summary-value" id="summaryPaidMonth">{formatMoney(summary.paidMonth)}</div>
          </div>
          <div className="summary-card">
            <div className="summary-label">Critical Due Members</div>
            <div className="summary-value" id="summaryCriticalMembers">{summary.criticalMembers}</div>
          </div>
        </div>

        {/* Pending Payment Verification Requests */}
        {pendingPayments.length > 0 && (
          <div 
            className="card glass-card" 
            style={{ 
              border: "1px solid var(--dash-cyan)", 
              boxShadow: "0 0 20px rgba(34, 211, 238, 0.15)", 
              marginBottom: "30px",
              marginTop: "20px"
            }}
          >
            <h2 style={{ color: "var(--dash-cyan)", display: "flex", alignItems: "center", gap: "8px", margin: "0 0 15px 0" }}>
              <i className="fas fa-credit-card"></i> Pending Payment Requests ({pendingPayments.length})
            </h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
              {pendingPayments.map((req) => (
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
                      💰 Payment Verification Request from <span style={{ color: "var(--dash-cyan)" }}>{req.requesterId?.name || "Member"}</span>
                    </h3>
                    <p style={{ margin: "0", color: "#a3b3c9", fontSize: "0.88rem" }}>
                      <strong>Amount:</strong> ৳{req.amount} • <strong>Method:</strong> {req.paymentMethod?.toUpperCase()} • <strong>Reference/Note:</strong> {req.note || "No note"} • <strong>Submitted:</strong> {req.createdAt ? new Date(req.createdAt).toLocaleDateString() : ""}
                    </p>
                  </div>
                  <div style={{ display: "flex", gap: "10px" }}>
                    <button
                      type="button"
                      onClick={() => handlePaymentAction(req._id, "approved")}
                      disabled={isPaymentActionLoading}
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
                      onClick={() => handlePaymentAction(req._id, "rejected")}
                      disabled={isPaymentActionLoading}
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

        <div className="member-management-grid">
          <div className="card add-member-form glass-card">
            <h2>Search Members</h2>
            <form onSubmit={(e) => e.preventDefault()} id="memberSearchForm">
              <div className="form-group">
                <label htmlFor="memberSearchInput">Search by name, email, phone</label>
                <input
                  type="text"
                  id="memberSearchInput"
                  placeholder="Type to filter members..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <div className="search-meta" id="searchMetaText">
                {searchQuery ? `${filteredMembers.length} member(s) found.` : "Type to search members instantly."}
              </div>
            </form>

            <hr style={{ margin: "25px 0", borderColor: "rgba(255, 255, 255, 0.1)" }} />

            <h2>Add Member Directly</h2>
            <form id="addMemberDirectlyForm" onSubmit={handleAddMemberDirectly} style={{ marginBottom: "20px" }}>
              <div className="form-group">
                <label htmlFor="addMemberIdentifier">Member's Email or Phone</label>
                <input
                  type="text"
                  id="addMemberIdentifier"
                  placeholder="e.g. member@email.com or +8801..."
                  required
                  value={addIdentifier}
                  onChange={(e) => setAddIdentifier(e.target.value)}
                />
              </div>
              <button 
                type="submit" 
                className="submit-btn" 
                disabled={addingMember}
                style={{ background: "#00ffb7", color: "#0a192f" }}
              >
                {addingMember ? "Adding..." : "Add Member"}
              </button>
            </form>

            <hr style={{ margin: "25px 0", borderColor: "rgba(255, 255, 255, 0.1)" }} />

            <h2>Add Balance & Note</h2>
            <form id="balanceNoteForm" onSubmit={handleSaveBalanceNote}>
              <div className="form-group">
                <label htmlFor="selectedMember">Member</label>
                <select
                  id="selectedMember"
                  required
                  value={dueMemberId}
                  onChange={(e) => setDueMemberId(e.target.value)}
                >
                  <option value="">Select Member...</option>
                  {members
                    .filter((m) => m.role !== "manager")
                    .map((m) => (
                      <option key={m._id || m.id} value={m._id || m.id}>
                        {m.name} ({m.phone || m.email || "N/A"})
                      </option>
                    ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="memberDueAmount">Due Amount (৳)</label>
                <input
                  type="number"
                  id="memberDueAmount"
                  placeholder="e.g., 500"
                  required
                  value={dueAmount}
                  onChange={(e) => setDueAmount(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label htmlFor="memberNote">Note</label>
                <textarea
                  id="memberNote"
                  placeholder="Add note about this member (optional)"
                  value={dueNote}
                  onChange={(e) => setDueNote(e.target.value)}
                ></textarea>
              </div>
              <button type="submit" className="submit-btn" style={{ background: "#20b2aa" }}>
                Save Balance & Note
              </button>
            </form>

            <hr style={{ margin: "25px 0", borderColor: "rgba(255, 255, 255, 0.1)" }} />

            <h2>Add Payment</h2>
            <form id="paymentForm" onSubmit={handleAddPayment}>
              <div className="form-group">
                <label htmlFor="paymentMember">Member</label>
                <select
                  id="paymentMember"
                  required
                  value={payMemberId}
                  onChange={(e) => setPayMemberId(e.target.value)}
                >
                  <option value="">Select Member...</option>
                  {members
                    .filter((m) => m.role !== "manager")
                    .map((m) => (
                      <option key={m._id || m.id} value={m._id || m.id}>
                        {m.name} ({m.phone || m.email || "N/A"})
                      </option>
                    ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="paymentAmount">Amount (৳)</label>
                <input
                  type="number"
                  id="paymentAmount"
                  min="1"
                  placeholder="e.g., 1000"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label htmlFor="paymentMethod">Payment Method</label>
                <select
                  id="paymentMethod"
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                >
                  <option value="cash">Cash</option>
                  <option value="bkash">bKash</option>
                  <option value="nagad">Nagad</option>
                  <option value="bank">Bank</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="paymentNote">Note</label>
                <textarea
                  id="paymentNote"
                  placeholder="Optional payment note"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                ></textarea>
              </div>
              <button type="submit" className="submit-btn">
                Record Payment
              </button>
            </form>

            <hr style={{ margin: "25px 0", borderColor: "rgba(255, 255, 255, 0.1)" }} />

            <h2>Auto-Calculate Dues</h2>
            <form id="autoCalculateForm" onSubmit={handleAutoCalculateDues}>
              <p style={{ fontSize: "0.85rem", color: "var(--text-soft)", marginBottom: "15px" }}>
                Distribute monthly utilities equally among members and assign meal costs based on individual meal counts and calculated meal rate.
              </p>
              <button 
                type="submit" 
                className="submit-btn" 
                style={{ background: "var(--color-primary)", color: "#0a192f" }}
                disabled={calculatingDues}
              >
                {calculatingDues ? "Calculating..." : "Calculate & Apply Dues"}
              </button>
            </form>
          </div>

          <div className="member-table-container card glass-card" style={{ flexGrow: 1 }}>
            <h2 id="membersHeading">Current Members List ({filteredMembers.length})</h2>
            <div className="table-scroll">
              <table className="member-table glass-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Balance</th>
                  <th>Note</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="7">Loading members...</td>
                  </tr>
                ) : filteredMembers.length === 0 ? (
                  <tr>
                    <td colSpan="7">No members found for this mess.</td>
                  </tr>
                ) : (
                  filteredMembers.map((m, index) => {
                    const mId = m._id || m.id;
                    const isManager = m.role === "manager";
                    const status = getStatusInfo(m);
                    const notes = parseNotes(m.memberNote).slice(-2);

                    return (
                      <tr
                        key={mId}
                        className="clickable-row"
                        onClick={() => handleOpenDrawer(m)}
                        style={{ cursor: "pointer" }}
                      >
                        <td>{index + 1}</td>
                        <td>{m.name || "Unknown"}</td>
                        <td>
                          <select
                            className="role-select"
                            value={m.role || "member"}
                            disabled={isManager}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => handleRoleUpdate(mId, e.target.value)}
                          >
                            <option value="member">Member</option>
                            <option value="none">None (Inactive)</option>
                          </select>
                        </td>
                        <td>
                          <span className={`status-badge ${status.className}`}>{status.text}</span>
                        </td>
                        <td className={m.dueAmount > 0 ? "color-red" : "color-green"}>
                          {formatMoney(m.dueAmount)}
                        </td>
                        <td>
                          {notes.length ? (
                            <div className="note-timeline-mini">
                              {notes.map((n, i) => (
                                <div key={i} className="note-item-mini">
                                  {n.text}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="note-item-mini">No notes</div>
                          )}
                        </td>
                        <td>
                          <div className="action-cell-stack" onClick={(e) => e.stopPropagation()}>
                            <div className="action-menu-wrap">
                              <button
                                className="action-toggle"
                                type="button"
                                onClick={(e) => toggleDropdown(e, mId)}
                              >
                                ⋮
                              </button>
                              {activeDropdown === mId && (
                                <div className="action-dropdown" style={{ display: "block" }}>
                                  <button type="button" onClick={() => handleOpenDrawer(m)}>
                                    View Profile
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isManager}
                                    onClick={() => {
                                      setDueMemberId(mId);
                                      // Scroll to balance note form
                                      document.getElementById("balanceNoteForm").scrollIntoView({ behavior: "smooth" });
                                    }}
                                  >
                                    Add Due
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isManager}
                                    onClick={() => {
                                      setPayMemberId(mId);
                                      // Scroll to payment form
                                      document.getElementById("paymentForm").scrollIntoView({ behavior: "smooth" });
                                    }}
                                  >
                                    Add Payment
                                  </button>
                                  <button
                                    type="button"
                                    className="remove-action"
                                    disabled={isManager}
                                    onClick={() => setConfirmModal({ open: true, memberId: mId, memberName: m.name })}
                                  >
                                    Remove Member
                                  </button>
                                </div>
                              )}
                            </div>
                            <button
                              type="button"
                              className="delete-btn delete-member-btn"
                              disabled={isManager}
                              onClick={() => setConfirmModal({ open: true, memberId: mId, memberName: m.name })}
                              title={isManager ? "Cannot remove mess manager" : "Remove member"}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          </div>
        </div>
      </section>

      {/* Profile Drawer */}
      <div
        className={`drawer-overlay ${drawerOpen ? "open" : ""}`}
        id="memberDrawerOverlay"
        onClick={() => setDrawerOpen(false)}
      ></div>
      <aside className={`member-drawer ${drawerOpen ? "open" : ""}`} id="memberDrawer">
        <div className="drawer-header">
          <h2 id="drawerMemberName">{drawerMember?.name || "Member Details"}</h2>
          <button className="drawer-close-btn" id="drawerCloseBtn" type="button" onClick={() => setDrawerOpen(false)}>
            ✕
          </button>
        </div>
        {drawerMember && (
          <div className="drawer-content">
            <section className="drawer-section">
              <h3>Profile</h3>
              <div className="drawer-grid">
                <div>
                  <div className="drawer-key">Email</div>
                  <div className="drawer-value" id="drawerEmail">{drawerMember.email || "N/A"}</div>
                </div>
                <div>
                  <div className="drawer-key">Phone</div>
                  <div className="drawer-value" id="drawerPhone">{drawerMember.phone || "N/A"}</div>
                </div>
                <div>
                  <div className="drawer-key">Role</div>
                  <div className="drawer-value" id="drawerRole">{drawerMember.role || "member"}</div>
                </div>
                <div>
                  <div className="drawer-key">Join Date</div>
                  <div className="drawer-value" id="drawerJoinDate">
                    {drawerMember.createdAt ? new Date(drawerMember.createdAt).toLocaleDateString() : "N/A"}
                  </div>
                </div>
                <div>
                  <div className="drawer-key">Current Balance</div>
                  <div className="drawer-value" id="drawerBalance">{formatMoney(drawerMember.dueAmount)}</div>
                </div>
              </div>
            </section>
            
            <section className="drawer-section">
              <h3>Notes Timeline</h3>
              <div className="timeline" id="drawerNotesTimeline">
                {parseNotes(drawerMember.memberNote).length ? (
                  parseNotes(drawerMember.memberNote).map((n) => (
                    <div key={n.id} className="timeline-item">
                      <div className="timeline-meta">Note</div>
                      <div className="timeline-note">{n.text}</div>
                    </div>
                  ))
                ) : (
                  <div className="timeline-item">
                    <div className="timeline-note">No notes available.</div>
                  </div>
                )}
              </div>
            </section>

            <section className="drawer-section">
              <h3>Transaction History</h3>
              <div className="table-scroll">
                <table className="transaction-table glass-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Amount</th>
                    <th>Note</th>
                  </tr>
                </thead>
                <tbody>
                  {isTxLoading ? (
                    <tr>
                      <td colSpan="4">Loading transactions...</td>
                    </tr>
                  ) : drawerTransactions.length === 0 ? (
                    <tr>
                      <td colSpan="4">No transactions logged.</td>
                    </tr>
                  ) : (
                    drawerTransactions.map((tx, idx) => (
                      <tr key={idx}>
                        <td>{tx.date}</td>
                        <td>{tx.type}</td>
                        <td>{formatMoney(tx.amount)}</td>
                        <td>{tx.note}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            </section>
          </div>
        )}
      </aside>

      {/* Remove Confirmation Dialog */}
      {confirmModal.open && (
        <div
          className="confirm-modal-overlay open"
          id="removeMemberConfirmOverlay"
          style={{ display: "flex" }}
          onClick={(e) => {
            if (e.target.id === "removeMemberConfirmOverlay") {
              setConfirmModal({ open: false, memberId: "", memberName: "" });
            }
          }}
        >
          <div className="confirm-modal" role="dialog" aria-modal="true">
            <h3>Remove member from mess?</h3>
            <p className="confirm-modal-text">
              Remove "{confirmModal.memberName}" from this mess? They will lose access to this mess. This cannot be undone.
            </p>
            <div className="confirm-modal-actions">
              <button
                type="button"
                className="confirm-modal-cancel"
                onClick={() => setConfirmModal({ open: false, memberId: "", memberName: "" })}
              >
                Cancel
              </button>
              <button
                type="button"
                className="confirm-modal-danger"
                onClick={() => handleDeleteMember(confirmModal.memberId)}
              >
                Yes, remove
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Alert popup */}
      {toast.text && (
        <div className="toast-container" style={{ position: "fixed", top: "20px", right: "20px", zIndex: 4000 }}>
          <div
            className={`toast ${toast.type === "error" ? "error" : ""}`}
            style={{
              padding: "10px 14px",
              borderRadius: "8px",
              fontWeight: "600",
              fontSize: "0.9rem",
              color: "#0a192f",
              boxShadow: "0 8px 20px rgba(0,0,0,0.25)",
              background: toast.type === "error" ? "#ff8c8c" : "#00ffb7",
            }}
          >
            {toast.text}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
