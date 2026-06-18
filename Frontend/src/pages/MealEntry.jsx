import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout";
import CONFIG from "../config";

export default function MealEntry() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [messId, setMessId] = useState("");
  const [entryDate, setEntryDate] = useState(() => {
    return new Date().toISOString().split("T")[0];
  });

  // Statistics
  const [stats, setStats] = useState({
    monthMeals: 0,
    monthExpense: 0,
    mealRate: 0,
    messName: "Your mess",
  });

  // Members and entries state
  const [members, setMembers] = useState([]);
  const [meals, setMeals] = useState({}); // { [memberId]: { breakfast: 0, lunch: 0, dinner: 0 } }
  const [memberMonthTotals, setMemberMonthTotals] = useState({}); // { [memberId]: count }
  
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);

  useEffect(() => {
    try {
      const storedUser = JSON.parse(localStorage.getItem("user") || "null");
      setUser(storedUser);

      if (!storedUser) {
        navigate("/login");
        return;
      }

      const mId = storedUser.messId || storedUser.id || storedUser._id;
      if (!storedUser.messId) {
        navigate("/mymess");
        return;
      }

      setMessId(storedUser.messId);

      if (storedUser.role !== "manager") {
        setAccessDenied(true);
        setLoading(false);
      }
    } catch (e) {
      navigate("/login");
    }
  }, [navigate]);

  const loadMessSummary = async (dateKeyVal) => {
    if (!messId) return;
    const url = `${CONFIG.API_BASE_URL}/api/mess/${encodeURIComponent(messId)}?asOf=${encodeURIComponent(dateKeyVal)}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("Could not load mess summary.");
    const data = await res.json();
    
    setStats({
      monthMeals: data.currentMonthMeal || 0,
      monthExpense: data.currentMonthExpense || 0,
      mealRate: data.avgMealRate || 0,
      messName: data.messName || "Your mess",
    });
    setMemberMonthTotals(data.memberMealMonthTotals || {});
    return data;
  };

  const loadDayIntoForm = async (dateKeyVal) => {
    if (!messId || !user) return;
    const requesterId = user._id || user.id || "";
    const url = `${CONFIG.API_BASE_URL}/api/mess/${encodeURIComponent(messId)}/meal-entries/day?requesterId=${encodeURIComponent(requesterId)}&dateKey=${encodeURIComponent(dateKeyVal)}`;
    const token = localStorage.getItem("token");

    const res = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (res.status === 401) {
      navigate("/login");
      return;
    }
    if (!res.ok) throw new Error("Could not load meals for this day.");
    const data = await res.json();
    
    const byMember = {};
    (data.entries || []).forEach((e) => {
      byMember[e.memberId] = {
        breakfast: e.breakfast || 0,
        lunch: e.lunch || 0,
        dinner: e.dinner || 0,
      };
    });

    // Merge default 0s with loaded data
    const updatedMeals = {};
    members.forEach((m) => {
      updatedMeals[m._id] = byMember[m._id] || { breakfast: 0, lunch: 0, dinner: 0 };
    });
    setMeals(updatedMeals);
  };

  const fetchMembersList = async (mId) => {
    const res = await fetch(`${CONFIG.API_BASE_URL}/api/mess/${encodeURIComponent(mId)}/members`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.message || "Could not load member list.");
    }
    return Array.isArray(data.members) ? data.members : [];
  };

  const initData = async () => {
    if (!messId || accessDenied) return;
    setLoading(true);
    try {
      const summary = await loadMessSummary(entryDate);
      let membersList = Array.isArray(summary.members) ? summary.members : [];
      if (!membersList.length) {
        membersList = await fetchMembersList(messId);
      }
      setMembers(membersList);
      
      // Initialize meals object
      const initialMeals = {};
      membersList.forEach((m) => {
        initialMeals[m._id] = { breakfast: 0, lunch: 0, dinner: 0 };
      });
      setMeals(initialMeals);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (messId) {
      initData();
    }
  }, [messId, accessDenied]);

  // Load daily meal details when date changes or members list is first loaded
  useEffect(() => {
    if (messId && members.length > 0) {
      loadDayIntoForm(entryDate).catch(console.error);
    }
  }, [entryDate, members]);

  // Handle date select filter change
  const handleDateChange = async (e) => {
    const dateVal = e.target.value;
    setEntryDate(dateVal);
    try {
      await loadMessSummary(dateVal);
    } catch (err) {
      console.error(err);
    }
  };

  const handleMealValChange = (memberId, mealType, value) => {
    const numeric = parseInt(value) || 0;
    setMeals((prev) => ({
      ...prev,
      [memberId]: {
        ...prev[memberId],
        [mealType]: numeric,
      },
    }));
  };

  const handleSaveMeals = async () => {
    const requesterId = user?._id || user?.id || null;
    if (!requesterId) {
      alert("Missing user id. Log in again.");
      navigate("/login");
      return;
    }

    const entries = Object.keys(meals).map((mId) => ({
      memberId: mId,
      breakfast: meals[mId].breakfast,
      lunch: meals[mId].lunch,
      dinner: meals[mId].dinner,
    }));

    setIsSaving(true);
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${CONFIG.API_BASE_URL}/api/mess/${encodeURIComponent(messId)}/meal-entries`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ requesterId, dateKey: entryDate, entries }),
      });

      if (res.status === 401) {
        navigate("/login");
        return;
      }
      
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || "Save failed.");
      }

      setStats({
        monthMeals: data.currentMonthMeal || 0,
        monthExpense: data.currentMonthExpense || 0,
        mealRate: data.avgMealRate || 0,
        messName: stats.messName,
      });

      if (data.perMemberMonthTotals) {
        setMemberMonthTotals((prev) => ({
          ...prev,
          ...data.perMemberMonthTotals,
        }));
      }

      alert("Saved. Monthly meal totals and meal rate updated.");
    } catch (err) {
      alert(err.message || "Could not save.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetDay = () => {
    loadDayIntoForm(entryDate).catch((e) => alert(e.message));
  };

  const formatMoney = (n) => {
    return `৳${Number(n || 0).toFixed(2)}`;
  };

  if (accessDenied) {
    return (
      <div className="denied-shell" style={{ display: "flex" }}>
        <div className="denied">
          <h2>Manager only</h2>
          <p>Meal entry is restricted to the mess manager.</p>
          <Link to="/mymess">Back to My Mess</Link>
        </div>
      </div>
    );
  }

  return (
    <DashboardLayout pageTitle="Meal Entry">
      <div className="hero-card">
        <h2 className="hero-title">
          <i className="fas fa-utensils"></i> Daily Meal Sheet
        </h2>
        <p className="mess-subtitle" id="messSubtitle">
          {stats.messName}
        </p>
        <p className="hero-desc">
          Record breakfast, lunch, and dinner counts per member for the selected day. Totals feed into this month’s meal count and meal rate.
        </p>

        <div className="toolbar-row">
          <label htmlFor="entryDate">Entry date</label>
          <input
            type="date"
            id="entryDate"
            className="date-field"
            value={entryDate}
            onChange={handleDateChange}
          />
        </div>

        <div className="stats-grid">
          <div className="stat-tile">
            <div className="label">Month meals (all)</div>
            <div className="value" id="statMonthMeals">
              {stats.monthMeals}
            </div>
          </div>
          <div className="stat-tile">
            <div className="label">Month expense</div>
            <div className="value" id="statMonthExpense">
              {formatMoney(stats.monthExpense)}
            </div>
          </div>
          <div className="stat-tile">
            <div className="label">Meal rate</div>
            <div className="value" id="statMealRate">
              {formatMoney(stats.mealRate)}
            </div>
          </div>
        </div>

        <div className="table-scroll">
          <table className="meal-table">
            <thead>
              <tr>
                <th>Member</th>
                <th>Meals this month</th>
                <th>Breakfast</th>
                <th>Lunch</th>
                <th>Dinner</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="5" style={{ padding: "1.25rem", color: "var(--dash-muted)", textAlign: "center" }}>
                    Loading meal sheet...
                  </td>
                </tr>
              ) : members.length === 0 ? (
                <tr>
                  <td colSpan="5" style={{ padding: "1.25rem", color: "var(--dash-muted)", textAlign: "center" }}>
                    No members in this mess.
                  </td>
                </tr>
              ) : (
                members.map((m) => {
                  const id = m._id || m.id;
                  const monthCount = memberMonthTotals[id] ?? 0;
                  const memberMeals = meals[id] || { breakfast: 0, lunch: 0, dinner: 0 };

                  return (
                    <tr key={id} data-member-id={id}>
                      <td>{m.name || "Unknown"}</td>
                      <td className="month-total-cell" data-month-total>
                        {monthCount}
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          max="9"
                          step="1"
                          data-meal="breakfast"
                          value={memberMeals.breakfast}
                          onChange={(e) => handleMealValChange(id, "breakfast", e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          max="9"
                          step="1"
                          data-meal="lunch"
                          value={memberMeals.lunch}
                          onChange={(e) => handleMealValChange(id, "lunch", e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          max="9"
                          step="1"
                          data-meal="dinner"
                          value={memberMeals.dinner}
                          onChange={(e) => handleMealValChange(id, "dinner", e.target.value)}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="action-row">
          <button type="button" className="btn-primary" id="saveBtn" onClick={handleSaveMeals} disabled={isSaving || loading}>
            <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
            </svg>
            {isSaving ? "Saving..." : "Save meals"}
          </button>
          <button type="button" className="btn-outline" id="resetBtn" onClick={handleResetDay} disabled={loading}>
            Reset day
          </button>
        </div>
      </div>
    </DashboardLayout>
  );
}
