import React, { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import PublicLayout from "../components/PublicLayout";

export default function InfoPortal({ defaultTab = "help" }) {
  const location = useLocation();
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [expandedFaq, setExpandedFaq] = useState(0); // Accordion state: default expand first item

  // Update active tab if URL changes (e.g. from footer clicks)
  useEffect(() => {
    if (location.pathname === "/privacy") {
      setActiveTab("privacy");
    } else if (location.pathname === "/terms") {
      setActiveTab("terms");
    } else if (location.pathname === "/help") {
      setActiveTab("help");
    }
  }, [location]);

  const toggleFaq = (idx) => {
    setExpandedFaq(expandedFaq === idx ? null : idx);
  };

  const faqItems = [
    {
      question: "How do I establish a new Mess profile?",
      answer: "After standard registration and authentication, navigate to your portal dashboard and select the 'Create Mess' option. Enter the name of your residency, define the total available seat configuration, and initialize the portal. You will automatically be designated as the Mess Manager with full administrative permissions.",
      icon: "🏠"
    },
    {
      question: "How are daily meal entries recorded?",
      answer: "Managers or designated members log the dining count for breakfast, lunch, and dinner. The system keeps a running total of meals taken by each member. Daily entries can be modified before midnight of the current billing cycle to maintain records accuracy.",
      icon: "🍽️"
    },
    {
      question: "What methodology is used for meal rate calculations?",
      answer: "The platform dynamically calculates the current rate by dividing aggregate dining/bazaar expenses by the total number of consumed meals across all participating members in a billing cycle. Dues are computed based on: (Meals Taken × Meal Rate) + Shared Costs - Prepayments.",
      icon: "📊"
    },
    {
      question: "How do we delegate roles within a Mess?",
      answer: "The founding member is assigned the Manager role. Managers hold system permissions to approve join requests, update bazaar lists, log utility bills, and allocate shared costs. The Manager can delegate or transfer their role to another active member through the member management portal.",
      icon: "🧑‍💻"
    }
  ];

  return (
    <PublicLayout>
      <div className="info-portal-container" style={{ margin: "50px auto", padding: "0 20px", maxWidth: "1150px" }}>
        
        {/* Main Glassmorphic Wrapper */}
        <div style={{
          background: "rgba(19, 29, 56, 0.5)",
          border: "1px solid rgba(120, 141, 255, 0.2)",
          borderRadius: "24px",
          padding: "40px",
          boxShadow: "0 20px 50px rgba(0, 0, 0, 0.4)",
          backdropFilter: "blur(12px)"
        }}>
          
          {/* Header Section */}
          <div style={{ textAlign: "center", marginBottom: "45px" }}>
            <h1 style={{ color: "var(--accent)", marginBottom: "12px", fontSize: "2.8em", fontWeight: "800", letterSpacing: "-0.03em" }}>
              Information & Policy Center
            </h1>
            <p style={{ color: "var(--text-soft)", fontSize: "1.15em", fontWeight: "400", margin: "0 auto", maxWidth: "700px", lineHeight: "1.6" }}>
              Access configuration guides, platform documentation, and terms governing the MessMate ecosystem.
            </p>
            <div style={{ width: "80px", height: "4px", background: "linear-gradient(135deg, var(--accent), var(--accent-strong))", margin: "25px auto 0", borderRadius: "2px" }}></div>
          </div>

          {/* Responsive Layout container */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "30px", alignItems: "start" }}>
            
            {/* Sidebar Navigation */}
            <div style={{
              width: "280px",
              flexShrink: 0,
              background: "rgba(255, 255, 255, 0.02)",
              border: "1px solid rgba(255, 255, 255, 0.05)",
              borderRadius: "16px",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "12px"
            }}>
              <h3 style={{ color: "#ffffff", fontSize: "0.85rem", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.08em", margin: "0 0 10px 10px" }}>
                Navigation
              </h3>
              
              <button
                onClick={() => setActiveTab("help")}
                className="info-tab-btn"
                style={{
                  textAlign: "left",
                  padding: "14px 20px",
                  borderRadius: "10px",
                  fontWeight: "600",
                  fontSize: "0.95rem",
                  cursor: "pointer",
                  border: "1px solid",
                  borderColor: activeTab === "help" ? "transparent" : "rgba(255, 255, 255, 0.08)",
                  background: activeTab === "help"
                    ? "linear-gradient(135deg, var(--accent), var(--accent-strong))"
                    : "transparent",
                  color: activeTab === "help" ? "#081428" : "var(--text-soft)",
                  boxShadow: activeTab === "help" ? "0 4px 15px rgba(142, 248, 255, 0.25)" : "none",
                  transition: "all 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px"
                }}
              >
                <span>📖</span> Help Center
              </button>

              <button
                onClick={() => setActiveTab("privacy")}
                className="info-tab-btn"
                style={{
                  textAlign: "left",
                  padding: "14px 20px",
                  borderRadius: "10px",
                  fontWeight: "600",
                  fontSize: "0.95rem",
                  cursor: "pointer",
                  border: "1px solid",
                  borderColor: activeTab === "privacy" ? "transparent" : "rgba(255, 255, 255, 0.08)",
                  background: activeTab === "privacy"
                    ? "linear-gradient(135deg, var(--accent), var(--accent-strong))"
                    : "transparent",
                  color: activeTab === "privacy" ? "#081428" : "var(--text-soft)",
                  boxShadow: activeTab === "privacy" ? "0 4px 15px rgba(142, 248, 255, 0.25)" : "none",
                  transition: "all 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px"
                }}
              >
                <span>🔒</span> Privacy Policy
              </button>

              <button
                onClick={() => setActiveTab("terms")}
                className="info-tab-btn"
                style={{
                  textAlign: "left",
                  padding: "14px 20px",
                  borderRadius: "10px",
                  fontWeight: "600",
                  fontSize: "0.95rem",
                  cursor: "pointer",
                  border: "1px solid",
                  borderColor: activeTab === "terms" ? "transparent" : "rgba(255, 255, 255, 0.08)",
                  background: activeTab === "terms"
                    ? "linear-gradient(135deg, var(--accent), var(--accent-strong))"
                    : "transparent",
                  color: activeTab === "terms" ? "#081428" : "var(--text-soft)",
                  boxShadow: activeTab === "terms" ? "0 4px 15px rgba(142, 248, 255, 0.25)" : "none",
                  transition: "all 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px"
                }}
              >
                <span>📜</span> Terms of Service
              </button>
            </div>

            {/* Content Panel */}
            <div style={{
              flex: "1 1 650px",
              background: "rgba(255, 255, 255, 0.02)",
              border: "1px solid rgba(255, 255, 255, 0.05)",
              borderRadius: "20px",
              padding: "35px",
              minHeight: "450px"
            }}>
              
              {/* 1. Help Center Accordion */}
              {activeTab === "help" && (
                <div>
                  <h2 style={{ color: "#ffffff", fontSize: "1.6em", fontWeight: "700", marginBottom: "10px", display: "flex", alignItems: "center", gap: "10px" }}>
                    Frequently Asked Questions
                  </h2>
                  <p style={{ color: "var(--text-soft)", fontSize: "0.95rem", marginBottom: "30px" }}>
                    Find immediate answers regarding residency setup, dining entry metrics, and calculations.
                  </p>
                  
                  {/* Accordion Layout */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
                    {faqItems.map((faq, idx) => {
                      const isExpanded = expandedFaq === idx;
                      return (
                        <div
                          key={idx}
                          style={{
                            border: "1px solid",
                            borderColor: isExpanded ? "rgba(142, 248, 255, 0.3)" : "rgba(255, 255, 255, 0.06)",
                            borderRadius: "12px",
                            background: isExpanded ? "rgba(142, 248, 255, 0.03)" : "rgba(255, 255, 255, 0.01)",
                            overflow: "hidden",
                            transition: "all 0.3s ease"
                          }}
                        >
                          {/* Accordion Header */}
                          <div
                            onClick={() => toggleFaq(idx)}
                            style={{
                              padding: "18px 24px",
                              cursor: "pointer",
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              userSelect: "none"
                            }}
                          >
                            <span style={{
                              fontWeight: "600",
                              fontSize: "1.05rem",
                              color: isExpanded ? "var(--accent)" : "#ffffff",
                              display: "flex",
                              alignItems: "center",
                              gap: "12px",
                              transition: "color 0.25s ease"
                            }}>
                              <span>{faq.icon}</span> {faq.question}
                            </span>
                            <span style={{
                              color: isExpanded ? "var(--accent)" : "var(--text-soft)",
                              fontSize: "1.2rem",
                              transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)",
                              transition: "transform 0.3s ease, color 0.3s ease"
                            }}>
                              ▼
                            </span>
                          </div>

                          {/* Accordion Body */}
                          <div style={{
                            maxHeight: isExpanded ? "200px" : "0px",
                            opacity: isExpanded ? 1 : 0,
                            overflow: "hidden",
                            transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)"
                          }}>
                            <div style={{
                              padding: "0 24px 24px 50px",
                              fontSize: "0.95rem",
                              color: "var(--color-text-secondary)",
                              lineHeight: "1.6",
                              borderTop: "1px solid rgba(255,255,255,0.03)"
                            }}>
                              {faq.answer}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 2. Privacy Policy */}
              {activeTab === "privacy" && (
                <div>
                  <h2 style={{ color: "#ffffff", fontSize: "1.6em", fontWeight: "700", marginBottom: "25px", borderBottom: "1px solid rgba(255,255,255,0.08)", paddingBottom: "12px" }}>
                    Privacy & Data Governance
                  </h2>
                  
                  <div style={{ display: "flex", flexDirection: "column", gap: "25px", fontSize: "0.95rem", color: "var(--color-text-secondary)", lineHeight: "1.7" }}>
                    <div style={{ display: "flex", gap: "15px" }}>
                      <span style={{ fontSize: "1.4em", marginTop: "2px" }}>🔍</span>
                      <div>
                        <strong style={{ color: "#ffffff", fontSize: "1.05rem", display: "block", marginBottom: "6px" }}>Information Collection & Usage</strong>
                        <span>We collect basic credentials (your name, email address, and phone number) strictly for authentication. Data inputs including consumed meals, logged bazaar costs, and deposit transactions are stored to calculate rates and balances.</span>
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "15px" }}>
                      <span style={{ fontSize: "1.4em", marginTop: "2px" }}>🛡️</span>
                      <div>
                        <strong style={{ color: "#ffffff", fontSize: "1.05rem", display: "block", marginBottom: "6px" }}>Strict Data Isolation</strong>
                        <span>Ledger logs and member directories are isolated using secure workspace identifiers. Your mess's transactions are entirely invisible to search crawlers, external observers, or members of other messes.</span>
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "15px" }}>
                      <span style={{ fontSize: "1.4em", marginTop: "2px" }}>🔑</span>
                      <div>
                        <strong style={{ color: "#ffffff", fontSize: "1.05rem", display: "block", marginBottom: "6px" }}>Advanced Security protocols</strong>
                        <span>Passwords undergo cryptographic hashing (bcrypt) before database write operations. User sessions are secured via JSON Web Tokens (JWT) to ensure endpoint authentication security.</span>
                      </div>
                    </div>

                    <div style={{
                      marginTop: "30px",
                      paddingTop: "20px",
                      borderTop: "1px solid rgba(255, 255, 255, 0.06)",
                      fontSize: "0.88rem",
                      fontStyle: "italic",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center"
                    }}>
                      <span>Last Updated: June 16, 2026</span>
                      <span>For details, contact <a href="mailto:alammahabub333@gmail.com" style={{ color: "var(--color-primary)", textDecoration: "none", fontWeight: 600 }}>alammahabub333@gmail.com</a></span>
                    </div>
                  </div>
                </div>
              )}

              {/* 3. Terms of Service */}
              {activeTab === "terms" && (
                <div>
                  <h2 style={{ color: "#ffffff", fontSize: "1.6em", fontWeight: "700", marginBottom: "25px", borderBottom: "1px solid rgba(255,255,255,0.08)", paddingBottom: "12px" }}>
                    Platform Terms of Service
                  </h2>
                  
                  <div style={{ display: "flex", flexDirection: "column", gap: "25px", fontSize: "0.95rem", color: "var(--color-text-secondary)", lineHeight: "1.7" }}>
                    <div style={{ display: "flex", gap: "15px" }}>
                      <span style={{ fontSize: "1.2em", background: "rgba(142, 248, 255, 0.1)", width: "30px", height: "30px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, color: "var(--accent)" }}>1</span>
                      <div>
                        <strong style={{ color: "#ffffff", fontSize: "1.05rem", display: "block", marginBottom: "6px" }}>User Credentials & Account Protection</strong>
                        <span>Users bear sole responsibility for maintaining credentials confidentiality. You are accountable for all logs, expense claims, or meal changes executed under your account session.</span>
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "15px" }}>
                      <span style={{ fontSize: "1.2em", background: "rgba(142, 248, 255, 0.1)", width: "30px", height: "30px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, color: "var(--accent)" }}>2</span>
                      <div>
                        <strong style={{ color: "#ffffff", fontSize: "1.05rem", display: "block", marginBottom: "6px" }}>Manager Obligations & Fiduciary Trust</strong>
                        <span>Mess Managers agree to log expenses, meal entries, and balances truthfully. Disputes arising from calculations or ledger records must be settled directly among the registered mess members.</span>
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "15px" }}>
                      <span style={{ fontSize: "1.2em", background: "rgba(142, 248, 255, 0.1)", width: "30px", height: "30px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, color: "var(--accent)" }}>3</span>
                      <div>
                        <strong style={{ color: "#ffffff", fontSize: "1.05rem", display: "block", marginBottom: "6px" }}>No Direct Financial Transactions</strong>
                        <span>The platform is an analytical database system for logging group metrics. MessMate does not process real card payments or online money transfers; all logged costs are digital mirrors of physical cash collections.</span>
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "15px" }}>
                      <span style={{ fontSize: "1.2em", background: "rgba(142, 248, 255, 0.1)", width: "30px", height: "30px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, color: "var(--accent)" }}>4</span>
                      <div>
                        <strong style={{ color: "#ffffff", fontSize: "1.05rem", display: "block", marginBottom: "6px" }}>Operational Modality & Service Availability</strong>
                        <span>MessMate is provided on an 'as-is' and 'as-available' operational framework. We reserve the right to deploy patches, conduct database migrations, or suspend features temporarily for system maintenance.</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

            </div>

          </div>

        </div>

      </div>
    </PublicLayout>
  );
}
