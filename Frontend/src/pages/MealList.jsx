import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout";

export default function MealList() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState(() => {
    return new Date().getMonth();
  });
  const currentYear = new Date().getFullYear();

  useEffect(() => {
    try {
      const storedUser = JSON.parse(localStorage.getItem("user") || "null");
      setUser(storedUser);
      if (!storedUser) {
        navigate("/login");
      }
    } catch (e) {
      navigate("/login");
    }
  }, [navigate]);

  const getDaysInMonth = (month, year) => {
    if (month === 1) return 29; // February fixed at 29
    return new Date(year, month + 1, 0).getDate();
  };

  const daysInMonth = getDaysInMonth(selectedMonth, currentYear);
  const daysArray = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const userName = user?.name || "User";
  const userInitial = userName.trim().charAt(0).toUpperCase() || "?";

  return (
    <DashboardLayout pageTitle="Meal Logs">
      <div className="main-container glass-card" style={{ width: "100%", maxWidth: "900px", margin: "0 auto", padding: "2rem" }}>
        
        {/* Profile Section */}
        <div className="profile-section" style={{ textAlign: "center", marginBottom: "1.5rem" }}>
          <div className="profile-pic" style={{ width: "80px", height: "80px", backgroundColor: "#45a29e", borderRadius: "50%", display: "flex", alignItems: "center", justifyContext: "center", fontSize: "2rem", color: "#0b0c10", fontWeight: "bold", margin: "0 auto 0.6rem", justifyContent: "center" }}>
            {userInitial}
          </div>
          <div className="profile-name" style={{ fontSize: "1.2rem", color: "#66fcf1", marginBottom: "0.4rem", fontWeight: "600" }}>
            {userName}
          </div>
          <div className="profile-info" style={{ color: "#c5c6c7", fontSize: "0.9rem" }}>
            <p>Role: {user?.role === "manager" ? "Manager" : "Member"}</p>
            <p>Email: {user?.email || "N/A"}</p>
          </div>
        </div>

        {/* Header & Month Selector */}
        <h2 style={{ color: "#66fcf1", marginBottom: "0.3rem", fontSize: "1.35rem" }}>Current Month Meal</h2>
        <div id="yearDisplay" style={{ color: "#45a29e", fontSize: "0.95rem", marginBottom: "0.6rem" }}>
          Year: {currentYear}
        </div>
        
        <div className="form-group" style={{ maxWidth: "200px", marginBottom: "1.5rem" }}>
          <select
            id="monthSelect"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
          >
            <option value="0">January</option>
            <option value="1">February</option>
            <option value="2">March</option>
            <option value="3">April</option>
            <option value="4">May</option>
            <option value="5">June</option>
            <option value="6">July</option>
            <option value="7">August</option>
            <option value="8">September</option>
            <option value="9">October</option>
            <option value="10">November</option>
            <option value="11">December</option>
          </select>
        </div>

        {/* Table */}
        <div className="table-scroll">
          <table id="mealTable" className="glass-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Morning Meal</th>
                <th>Noon Meal</th>
                <th>Dinner Meal</th>
              </tr>
            </thead>
            <tbody>
              {daysArray.map((day) => (
                <tr key={day}>
                  <td>{day}</td>
                  <td>0</td>
                  <td>0</td>
                  <td>0</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <button 
          className="cancel-btn" 
          onClick={() => navigate(-1)}
          style={{ marginTop: "1.5rem" }}
        >
          ⬅ Back
        </button>
      </div>
    </DashboardLayout>
  );
}
