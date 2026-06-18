import React, { useState } from "react";
import PublicLayout from "../components/PublicLayout";

export default function Contact() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    messName: "",
    role: "Member",
    subject: "",
    message: "",
  });
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState(null); // 'success' | 'error' | null

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.email.trim() || !formData.message.trim()) {
      alert("Please fill in all required fields (Name, Email, and Message).");
      return;
    }

    setIsSubmitting(true);
    setSubmitStatus(null);

    // Simulate API call
    setTimeout(() => {
      setIsSubmitting(false);
      setSubmitStatus("success");
      setFormData({
        name: "",
        email: "",
        messName: "",
        role: "Member",
        subject: "",
        message: "",
      });
    }, 1200);
  };

  return (
    <PublicLayout>
      <div className="container" style={{ margin: "40px auto", padding: "20px 40px", maxWidth: "1100px" }}>
        
        {/* Header Section */}
        <h1 style={{ textAlign: "center", color: "var(--color-primary)", marginBottom: "12px", fontSize: "2.6em", fontWeight: "800", letterSpacing: "-0.02em" }}>
          Contact Support & Operations
        </h1>
        <p className="tagline" style={{ textAlign: "center", color: "var(--color-text-secondary)", fontSize: "1.15em", marginBottom: "40px", fontWeight: "400", paddingBottom: "25px", borderBottom: "1px solid rgba(0, 255, 183, 0.1)", lineHeight: "1.6" }}>
          Connect with the MessMate support team. We are here to assist you with system administration, billing calculations, and general platform inquiries.
        </p>

        {/* Content Layout */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "40px", alignItems: "start" }}>
          
          {/* Contact Form Container */}
          <div style={{ background: "rgba(255, 255, 255, 0.04)", border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: "16px", padding: "30px", boxShadow: "0 8px 32px rgba(0, 0, 0, 0.2)" }}>
            <h2 style={{ color: "#ffffff", fontSize: "1.4em", marginBottom: "20px", borderBottom: "1px solid rgba(255, 255, 255, 0.1)", paddingBottom: "8px", fontWeight: "600" }}>
              Support Inquiry Form
            </h2>

            {submitStatus === "success" && (
              <div style={{ background: "rgba(34, 197, 94, 0.15)", border: "1px solid var(--primary-color)", color: "#4ade80", padding: "15px", borderRadius: "8px", marginBottom: "20px", fontSize: "0.95em", display: "flex", flexDirection: "column", gap: "5px", lineHeight: "1.5" }}>
                <strong>✅ Inquiry Submitted Successfully</strong>
                <span>Your request has been logged. A support representative will respond to your registered email address within 24 business hours.</span>
              </div>
            )}

            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "15px" }}>
                <div>
                  <label htmlFor="contact-name" style={{ display: "block", fontSize: "0.85rem", fontWeight: "600", color: "var(--text-soft)", marginBottom: "6px" }}>
                    Full Name <span style={{ color: "#ff7a7a" }}>*</span>
                  </label>
                  <input
                    id="contact-name"
                    name="name"
                    type="text"
                    required
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="Enter your full name"
                    style={{ width: "100%", padding: "10px 12px", borderRadius: "8px", fontSize: "0.95rem" }}
                  />
                </div>
                <div>
                  <label htmlFor="contact-email" style={{ display: "block", fontSize: "0.85rem", fontWeight: "600", color: "var(--text-soft)", marginBottom: "6px" }}>
                    Email Address <span style={{ color: "#ff7a7a" }}>*</span>
                  </label>
                  <input
                    id="contact-email"
                    name="email"
                    type="email"
                    required
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="name@domain.com"
                    style={{ width: "100%", padding: "10px 12px", borderRadius: "8px", fontSize: "0.95rem" }}
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "15px" }}>
                <div>
                  <label htmlFor="contact-mess" style={{ display: "block", fontSize: "0.85rem", fontWeight: "600", color: "var(--text-soft)", marginBottom: "6px" }}>
                    Mess Name (Optional)
                  </label>
                  <input
                    id="contact-mess"
                    name="messName"
                    type="text"
                    value={formData.messName}
                    onChange={handleChange}
                    placeholder="e.g. South Hall Residence"
                    style={{ width: "100%", padding: "10px 12px", borderRadius: "8px", fontSize: "0.95rem" }}
                  />
                </div>
                <div>
                  <label htmlFor="contact-role" style={{ display: "block", fontSize: "0.85rem", fontWeight: "600", color: "var(--text-soft)", marginBottom: "6px" }}>
                    Account Classification
                  </label>
                  <select
                    id="contact-role"
                    name="role"
                    value={formData.role}
                    onChange={handleChange}
                    style={{ width: "100%", padding: "10px 12px", borderRadius: "8px", fontSize: "0.95rem" }}
                  >
                    <option value="Manager">Mess Manager</option>
                    <option value="Member">Mess Member</option>
                    <option value="Guest">External Observer</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="contact-subject" style={{ display: "block", fontSize: "0.85rem", fontWeight: "600", color: "var(--text-soft)", marginBottom: "6px" }}>
                  Subject of Inquiry
                </label>
                <input
                  id="contact-subject"
                  name="subject"
                  type="text"
                  value={formData.subject}
                  onChange={handleChange}
                  placeholder="e.g. Technical Support, Billing Calculation, Feature Suggestion"
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "8px", fontSize: "0.95rem" }}
                />
              </div>

              <div>
                <label htmlFor="contact-message" style={{ display: "block", fontSize: "0.85rem", fontWeight: "600", color: "var(--text-soft)", marginBottom: "6px" }}>
                  Detailed Description <span style={{ color: "#ff7a7a" }}>*</span>
                </label>
                <textarea
                  id="contact-message"
                  name="message"
                  required
                  rows="5"
                  value={formData.message}
                  onChange={handleChange}
                  placeholder="Please provide a detailed description of your request or technical issue..."
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "8px", fontSize: "0.95rem", resize: "vertical", minHeight: "120px" }}
                ></textarea>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                style={{ width: "100%", padding: "12px", marginTop: "10px", borderRadius: "8px", fontWeight: "700", cursor: "pointer", transition: "filter 0.2s" }}
              >
                {isSubmitting ? "Processing Submission..." : "Submit Inquiry"}
              </button>
            </form>
          </div>

          {/* Contact Details & FAQs */}
          <div style={{ display: "flex", flexDirection: "column", gap: "25px" }}>
            
            {/* Quick Contact Info */}
            <div style={{ background: "rgba(255, 255, 255, 0.04)", border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: "16px", padding: "25px", boxShadow: "0 8px 32px rgba(0, 0, 0, 0.2)" }}>
              <h2 style={{ color: "#ffffff", fontSize: "1.3em", marginBottom: "15px", fontWeight: "600" }}>
                Corporate Support Channel
              </h2>
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px", color: "var(--text-soft)" }}>
                  <span style={{ fontSize: "1.2em" }}>📧</span>
                  <div>
                    <div style={{ fontSize: "0.8rem", color: "var(--color-text-secondary)" }}>Customer Support Services</div>
                    <a href="mailto:alammahabub333@gmail.com" style={{ color: "var(--color-primary)", textDecoration: "none", fontWeight: 600 }}>alammahabub333@gmail.com</a>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "12px", color: "var(--text-soft)" }}>
                  <span style={{ fontSize: "1.2em" }}>📍</span>
                  <div>
                    <div style={{ fontSize: "0.8rem", color: "var(--color-text-secondary)" }}>Regional Operations</div>
                    <strong style={{ color: "white" }}>Dhaka, Bangladesh</strong>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "12px", color: "var(--text-soft)" }}>
                  <span style={{ fontSize: "1.2em" }}>⏱️</span>
                  <div>
                    <div style={{ fontSize: "0.8rem", color: "var(--color-text-secondary)" }}>Availability & Response Times</div>
                    <strong style={{ color: "white" }}>09:00 AM - 09:00 PM (GMT+6) Daily</strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Helper FAQs */}
            <div style={{ background: "rgba(255, 255, 255, 0.04)", border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: "16px", padding: "25px", boxShadow: "0 8px 32px rgba(0, 0, 0, 0.2)" }}>
              <h2 style={{ color: "#ffffff", fontSize: "1.3em", marginBottom: "15px", fontWeight: "600" }}>
                Frequently Asked Questions
              </h2>
              <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
                <div>
                  <h4 style={{ color: "var(--color-primary)", margin: "0 0 5px", fontSize: "0.95rem", fontWeight: "600" }}>
                    How do I establish a new Mess profile?
                  </h4>
                  <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--color-text-secondary)", lineHeight: "1.5" }}>
                    Authenticate your account, navigate to the portal dashboard, and select the <strong>"Create Mess"</strong> option to configure your new shared living workspace.
                  </p>
                </div>
                <div>
                  <h4 style={{ color: "var(--color-primary)", margin: "0 0 5px", fontSize: "0.95rem", fontWeight: "600" }}>
                    What methodology is used for meal rate calculations?
                  </h4>
                  <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--color-text-secondary)", lineHeight: "1.5" }}>
                    The platform dynamically calculates the current rate by dividing aggregate dining expenses by total consumed meals across all participating members in a billing cycle.
                  </p>
                </div>
              </div>
            </div>

          </div>

        </div>

      </div>
    </PublicLayout>
  );
}
