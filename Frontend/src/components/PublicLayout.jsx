import React, { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";

export default function PublicLayout({ children, onFindMessClick }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(null);

  useEffect(() => {
    document.body.className = "public-page";
    return () => {
      document.body.className = "";
    };
  }, []);

  useEffect(() => {
    try {
      const storedUser = JSON.parse(localStorage.getItem("user") || "null");
      setUser(storedUser);
    } catch (e) {
      setUser(null);
    }
  }, [location.pathname]);

  const handleLogoClick = (e) => {
    e.preventDefault();
    if (location.pathname === "/") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      navigate("/");
    }
  };

  return (
    <>
      <header>
        <div className="container nav-container">
          <a href="/" onClick={handleLogoClick} className="logo">
            Mess<span className="logo-accent">Mate</span>
          </a>
          <nav>
            <ul>
              <li>
                <Link to="/" className={location.pathname === "/" ? "active" : ""}>
                  Home
                </Link>
              </li>
              <li>
                <a
                  href="#find"
                  onClick={(e) => {
                    e.preventDefault();
                    if (onFindMessClick) {
                      onFindMessClick();
                    } else {
                      navigate("/", { state: { openSearch: true } });
                    }
                  }}
                >
                  Find a Mess
                </a>
              </li>
              <li>
                <Link
                  to="/about"
                  className={location.pathname === "/about" ? "active" : ""}
                >
                  About Us
                </Link>
              </li>
              <li>
                <Link
                  to="/contact"
                  className={location.pathname === "/contact" ? "active" : ""}
                >
                  Contact Us
                </Link>
              </li>
            </ul>
          </nav>

          <div className="auth-buttons">
            {!user ? (
              <>
                <Link to="/login" className="btn btn-login">
                  Login
                </Link>
                <Link to="/signup" className="btn btn-signup">
                  Signup
                </Link>
              </>
            ) : (
              <>
                <Link to="/mymess" className="btn btn-mymess">
                  My Mess
                </Link>
                <Link to="/profile" className="btn btn-profile">
                  Profile
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {children}

      <footer>
        <div className="container footer-content" style={{ display: "flex", flexDirection: "column", gap: "15px", alignItems: "center" }}>
          <div style={{ display: "flex", justifyContent: "space-between", width: "100%", alignItems: "center", flexWrap: "wrap", gap: "15px" }}>
            <div className="footer-links">
              <Link to="/privacy">Privacy Policy</Link>
              <Link to="/terms">Terms of Service</Link>
              <Link to="/help">Help Center</Link>
            </div>
            <div className="social-icons">
              <a href="#facebook" onClick={(e) => e.preventDefault()}><i className="fab fa-facebook-f"></i></a>
              <a href="#twitter" onClick={(e) => e.preventDefault()}><i className="fab fa-twitter"></i></a>
              <a href="#instagram" onClick={(e) => e.preventDefault()}><i className="fab fa-instagram"></i></a>
            </div>
          </div>
          <div style={{ color: "var(--text-secondary)", fontSize: "0.85rem", borderTop: "1px solid rgba(255, 255, 255, 0.08)", width: "100%", paddingTop: "15px", textAlign: "center" }}>
            © 2026 Messmate. All Rights Reserved to <a href="https://portfolio-five-iota-f01rbqozck.vercel.app" target="_blank" rel="noopener noreferrer" style={{ color: "var(--color-primary)", textDecoration: "none", fontWeight: 600 }}>Md Mahabub Alam</a>.
          </div>
        </div>
      </footer>
    </>
  );
}
