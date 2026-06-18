import React, { useState, useEffect } from "react";
import DashboardLayout from "../components/DashboardLayout";

export default function AllDue() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    try {
      const storedUser = JSON.parse(localStorage.getItem("user") || "null");
      setUser(storedUser);
    } catch (e) {
      setUser(null);
    }
  }, []);

  const handlePayNow = (description, amount) => {
    alert(`Processing payment of ৳${amount} for "${description}"...`);
  };

  const userName = user?.name || "User";

  return (
    <DashboardLayout pageTitle="All Dues">
      <div className="glass-card" style={{ maxWidth: "700px", margin: "0 auto" }}>
        <h2 style={{ textAlign: "center", marginBottom: "30px" }}>
          <i className="fas fa-calendar-alt"></i> Outstanding Dues for {userName}
        </h2>
        
        <div className="due-summary">
          <p>TOTAL BALANCE DUE: <strong className="amount-due">৳ 500</strong></p>
        </div>

        <div className="table-scroll">
          <table className="due-table glass-table">
            <thead>
              <tr>
                <th>Month/Description</th>
                <th>Type</th>
                <th>Amount Due (৳)</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Current Month's Meal Cost (Nov)</td>
                <td>Meal</td>
                <td className="amount-due">৳ 350</td>
                <td>
                  <button className="payment-btn" onClick={() => handlePayNow("Current Month's Meal Cost (Nov)", 350)}>
                    Pay Now
                  </button>
                </td>
              </tr>
              <tr>
                <td>October Final Calculation Adjustment</td>
                <td>Adjustment</td>
                <td className="amount-due">৳ 150</td>
                <td>
                  <button className="payment-btn" onClick={() => handlePayNow("October Final Calculation Adjustment", 150)}>
                    Pay Now
                  </button>
                </td>
              </tr>
              <tr style={{ borderTop: "2px solid var(--color-primary)" }}>
                <td><strong>TOTAL DUE</strong></td>
                <td></td>
                <td className="amount-due">৳ 500</td>
                <td></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
}
