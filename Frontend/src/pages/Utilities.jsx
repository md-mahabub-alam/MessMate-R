import React from "react";
import DashboardLayout from "../components/DashboardLayout";

export default function Utilities() {
  return (
    <DashboardLayout pageTitle="Utilities History">
      <div className="utilities-wrap glass-card">
        <h2>
          <i className="fas fa-file-invoice"></i> Utilities & Fixed Expenses History
        </h2>

        <h3 style={{ marginTop: "20px", color: "var(--accent)" }}>🗓️ Monthly Utility History</h3>

        <div className="table-scroll">
          <table className="utilities-table glass-table">
            <thead>
              <tr>
                <th>Month</th>
                <th>Rent (৳)</th>
                <th>Electricity (৳)</th>
                <th>WiFi (৳)</th>
                <th>Gas (৳)</th>
                <th>Maid (৳)</th>
                <th>Others (৳)</th>
                <th>Total (৳)</th>
              </tr>
            </thead>
            <tbody id="utilitiesTable">
              <tr>
                <td><strong>2025-11 (Current)</strong></td>
                <td>8000</td>
                <td>1350</td>
                <td>1000</td>
                <td>500</td>
                <td>1500</td>
                <td>0</td>
                <td className="total-cell">12350</td>
              </tr>
              <tr>
                <td><strong>2025-10</strong></td>
                <td>8000</td>
                <td>1200</td>
                <td>1000</td>
                <td>500</td>
                <td>1500</td>
                <td>0</td>
                <td className="total-cell">12200</td>
              </tr>
              <tr>
                <td><strong>2025-09</strong></td>
                <td>8000</td>
                <td>1500</td>
                <td>1000</td>
                <td>500</td>
                <td>1500</td>
                <td>250</td>
                <td className="total-cell">12750</td>
              </tr>
            </tbody>
          </table>
        </div>
        
        <p style={{ textAlign: "center", marginTop: "30px", color: "var(--color-text-secondary)" }}>
          *Only members with 'Manager' role can add or edit utility records.*
        </p>
      </div>
    </DashboardLayout>
  );
}
