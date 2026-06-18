import React from "react";
import PublicLayout from "../components/PublicLayout";

export default function About() {
  return (
    <PublicLayout>
      <div className="container" style={{ margin: "40px auto", padding: "40px" }}>
        <h1 style={{ textAlign: "center", color: "var(--color-primary)", marginBottom: "10px", fontSize: "2.5em", fontWeight: "700" }}>
          ℹ️ About MessMate
        </h1>
        <p className="tagline" style={{ textAlign: "center", color: "var(--color-text-secondary)", fontSize: "1.1em", marginBottom: "40px", fontWeight: "300", paddingBottom: "20px", borderBottom: "1px solid rgba(0, 255, 183, 0.1)" }}>
          Simplifying Mess Management for the modern student community.
        </p>

        <div className="section" style={{ marginBottom: "35px" }}>
          <h2 style={{ color: "var(--color-primary)", fontSize: "1.6em", marginBottom: "15px", display: "flex", alignItems: "center", gap: "10px" }}>
            ✨ Our Mission
          </h2>
          <p style={{ lineHeight: "1.7", marginBottom: "15px", color: "#c9d1d9" }}>
            MessMate was born out of a simple need: to bring transparency, efficiency, and fairness to student mess life. Managing meals, tracking expenses, and settling dues manually can be time-consuming and often leads to disagreements. Our mission is to eliminate that friction, allowing students to focus on their studies and community, not complex spreadsheets.
          </p>
        </div>

        <div className="section" style={{ marginBottom: "35px" }}>
          <h2 style={{ color: "var(--color-primary)", fontSize: "1.6em", marginBottom: "15px", display: "flex", alignItems: "center", gap: "10px" }}>
            🛠 What We Offer
          </h2>
          <ul className="features-list" style={{ listStyleType: "none", paddingLeft: 0, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: "20px" }}>
            <li style={{ background: "rgba(255, 255, 255, 0.08)", padding: "15px", borderLeft: "4px solid var(--color-primary)", borderRadius: "8px", fontWeight: 500, color: "var(--color-text-main)", display: "flex", alignItems: "center", gap: "10px", transition: "background 0.3s" }}>
              <span>✅</span> <strong>Real-time Meal Tracking:</strong> Easily mark meals taken by each member daily.
            </li>
            <li style={{ background: "rgba(255, 255, 255, 0.08)", padding: "15px", borderLeft: "4px solid var(--color-primary)", borderRadius: "8px", fontWeight: 500, color: "var(--color-text-main)", display: "flex", alignItems: "center", gap: "10px", transition: "background 0.3s" }}>
              <span>💰</span> <strong>Expense Logging:</strong> Quick entry for daily purchases and fixed monthly utilities.
            </li>
            <li style={{ background: "rgba(255, 255, 255, 0.08)", padding: "15px", borderLeft: "4px solid var(--color-primary)", borderRadius: "8px", fontWeight: 500, color: "var(--color-text-main)", display: "flex", alignItems: "center", gap: "10px", transition: "background 0.3s" }}>
              <span>📊</span> <strong>Automated Calculation:</strong> Instantaneous rate calculation and due/paid status per member.
            </li>
            <li style={{ background: "rgba(255, 255, 255, 0.08)", padding: "15px", borderLeft: "4px solid var(--color-primary)", borderRadius: "8px", fontWeight: 500, color: "var(--color-text-main)", display: "flex", alignItems: "center", gap: "10px", transition: "background 0.3s" }}>
              <span>🧑‍💻</span> <strong>Role-based Access:</strong> Clear distinction between Manager and Member responsibilities.
            </li>
          </ul>
        </div>
        
        <div className="section" style={{ marginBottom: "35px" }}>
          <h2 style={{ color: "var(--color-primary)", fontSize: "1.6em", marginBottom: "15px", display: "flex", alignItems: "center", gap: "10px" }}>
            🎓 Made for Students, By Students
          </h2>
          <p style={{ lineHeight: "1.7", marginBottom: "15px", color: "#c9d1d9" }}>
            Developed specifically for the context of shared accommodation and mess systems common in Bangladeshi universities and colleges, MessMate understands the unique challenges of student life. We aim to be the most reliable and easy-to-use tool for groups living away from home.
          </p>
        </div>

        <div className="contact" style={{ textAlign: "center", marginTop: "40px", paddingTop: "20px", borderTop: "1px solid rgba(255, 255, 255, 0.1)", color: "#94a3b8" }}>
          <p style={{ marginBottom: "10px" }}>Developed & Maintained by: <a href="https://portfolio-five-iota-f01rbqozck.vercel.app" target="_blank" rel="noopener noreferrer" style={{ color: "var(--color-primary)", textDecoration: "none", fontWeight: 700 }}>Md Mahabub Alam</a></p>
          <p>Have questions or feedback? Contact us at <a href="mailto:alammahabub333@gmail.com" style={{ color: "var(--color-primary)", textDecoration: "none", fontWeight: 500 }}>alammahabub333@gmail.com</a></p>
        </div>
      </div>
    </PublicLayout>
  );
}
