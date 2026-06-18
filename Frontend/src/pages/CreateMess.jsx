import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import L from "leaflet";
import DashboardLayout from "../components/DashboardLayout";
import CONFIG from "../config";

const LOCATION_DATA = {
  Dhaka: {
    Dhaka: ["Gulshan", "Badda", "Mirpur", "Motijheel", "Tejgaon"],
    Gazipur: ["Tongi", "Sreepur", "Kaliakair"],
    Narayanganj: ["Siddhirganj", "Bandar", "Rupganj"],
  },
  Chittagong: {},
  Khulna: {},
};

export default function CreateMess() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);

  // Form inputs
  const [messName, setMessName] = useState("");
  const [messPassword, setMessPassword] = useState("");
  const [totalSeats, setTotalSeats] = useState("");
  const [locationStr, setLocationStr] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");

  // Modal selector states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [division, setDivision] = useState("Dhaka");
  const [district, setDistrict] = useState("");
  const [thana, setThana] = useState("");
  const [selectedCoords, setSelectedCoords] = useState({ lat: 23.8103, lon: 90.4125 });

  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const mapContainerRef = useRef(null);

  useEffect(() => {
    try {
      const storedUser = JSON.parse(localStorage.getItem("user") || "null");
      setUser(storedUser);
    } catch (e) {
      setUser(null);
    }
  }, []);

  // Initialize and clean up Map in Modal
  useEffect(() => {
    if (!isModalOpen || !mapContainerRef.current) {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      return;
    }

    const map = L.map("create-mess-map").setView([selectedCoords.lat, selectedCoords.lon], 13);
    mapRef.current = map;

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap",
    }).addTo(map);

    const marker = L.marker([selectedCoords.lat, selectedCoords.lon], { draggable: true }).addTo(map);
    markerRef.current = marker;

    marker.on("dragend", () => {
      const pos = marker.getLatLng();
      setSelectedCoords({ lat: pos.lat, lon: pos.lng });
    });

    map.on("click", (e) => {
      marker.setLatLng(e.latlng);
      setSelectedCoords({ lat: e.latlng.lat, lon: e.latlng.lng });
    });

    setTimeout(() => {
      map.invalidateSize();
    }, 200);

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [isModalOpen, thana]); // Re-initialize or adjust when Thana changes to trigger re-center

  // Geocode thana when selection changes
  useEffect(() => {
    if (!thana || !district || !division) return;

    const geocodeThana = async () => {
      const query = `${thana}, ${district}, ${division}, Bangladesh`;
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}`
        );
        const data = await res.json();
        if (data && data.length > 0) {
          const lat = parseFloat(data[0].lat);
          const lon = parseFloat(data[0].lon);
          setSelectedCoords({ lat, lon });
          if (mapRef.current && markerRef.current) {
            mapRef.current.setView([lat, lon], 14);
            markerRef.current.setLatLng([lat, lon]);
          }
        }
      } catch (err) {
        console.error("Geocoding failed:", err);
      }
    };

    geocodeThana();
  }, [thana, district, division]);

  const handleCreateMess = async (e) => {
    e.preventDefault();
    const managerId = user?._id || user?.id || null;

    if (!managerId) {
      alert("Please login first.");
      navigate("/login");
      return;
    }

    if (!messName || !messPassword || !totalSeats || !locationStr) {
      alert("Please fill out all fields, including selecting a location.");
      return;
    }

    const data = {
      messName,
      messPassword,
      totalSeats: parseInt(totalSeats),
      location: locationStr,
      managerId,
      latitude: latitude ? parseFloat(latitude) : null,
      longitude: longitude ? parseFloat(longitude) : null,
    };

    try {
      const res = await fetch(`${CONFIG.API_BASE_URL}/api/mess/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const errorResult = await res.json();
        throw new Error(errorResult.message || `Server responded with status: ${res.status}`);
      }

      const result = await res.json();

      if (result.success) {
        alert("Mess created successfully!");
        const prev = JSON.parse(localStorage.getItem("user") || "{}");
        const merged = {
          ...prev,
          ...result.updatedUser,
          _id: result.updatedUser?._id || prev._id || prev.id,
          id: result.updatedUser?._id || prev.id || prev._id,
        };
        localStorage.setItem("user", JSON.stringify(merged));
        navigate("/mymess");
      } else {
        alert(result.message || "An unexpected error occurred during creation.");
      }
    } catch (error) {
      console.error("Fetch Error:", error);
      alert(`Error: ${error.message}`);
    }
  };

  const handleConfirmLocation = () => {
    if (division && district && thana) {
      const finalLocation = `${thana}, ${district}, ${division}`;
      setLocationStr(finalLocation);
      setLatitude(selectedCoords.lat.toString());
      setLongitude(selectedCoords.lon.toString());
      setIsModalOpen(false);
    } else {
      alert("Please select the Division, District, and Area/Thana.");
    }
  };

  const districts = division ? Object.keys(LOCATION_DATA[division] || {}) : [];
  const thanas = division && district ? LOCATION_DATA[division][district] || [] : [];

  return (
    <DashboardLayout pageTitle="Create Mess">
      <div
        className="glass-card"
        style={{
          width: "100%",
          maxWidth: "400px",
          margin: "40px auto",
        }}
      >
        <h2 style={{ textAlign: "center", marginBottom: "25px", marginTop: 0 }}>
          Create a New Mess
        </h2>

        <form onSubmit={handleCreateMess}>
          <div className="form-group">
            <label htmlFor="messName">Mess Name</label>
            <input
              id="messName"
              type="text"
              placeholder="Enter mess name"
              required
              value={messName}
              onChange={(e) => setMessName(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="messPassword">Mess Password</label>
            <input
              id="messPassword"
              type="password"
              placeholder="Mess Password"
              required
              value={messPassword}
              onChange={(e) => setMessPassword(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="totalSeats">Total Seats</label>
            <input
              id="totalSeats"
              type="number"
              placeholder="Total Seats"
              min="1"
              required
              value={totalSeats}
              onChange={(e) => setTotalSeats(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="locationButton">Location</label>
            <button
              id="locationButton"
              type="button"
              className={`location-btn ${locationStr ? "selected" : ""}`}
              onClick={() => setIsModalOpen(true)}
              style={{
                width: "100%",
                padding: "12px",
                borderRadius: "10px",
                border: "1px dashed var(--border)",
                background: locationStr ? "rgba(34, 211, 238, 0.1)" : "rgba(255, 255, 255, 0.03)",
                color: locationStr ? "var(--dash-cyan)" : "var(--text-soft)",
                cursor: "pointer",
                fontWeight: "600",
                textAlign: "left",
                transition: "all 0.2s ease"
              }}
            >
              📍 {locationStr ? `${locationStr} (Pinpointed)` : "Select Location (Division, District, Area)"}
            </button>
          </div>

          <button
            type="submit"
            className="submit-btn"
            style={{
              width: "100%",
              marginTop: "15px",
            }}
          >
            Create Mess
          </button>
        </form>
      </div>

      {isModalOpen && (
        <div
          id="locationModal"
          className="modal active"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modalTitle"
          style={{ display: "flex", backgroundColor: "rgba(0,0,0,0.8)" }}
          onClick={(e) => {
            if (e.target.id === "locationModal") setIsModalOpen(false);
          }}
        >
          <div className="modal-content modal-content-wide" style={{ transform: "translateY(0)", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "16px", padding: "24px" }}>
            <h3 id="modalTitle" style={{ margin: "0 0 20px 0", color: "var(--accent)", textAlign: "center" }}>
              Select Mess Location
            </h3>

            <div className="form-group">
              <label htmlFor="divisionSelect">Division</label>
              <select
                id="divisionSelect"
                value={division}
                onChange={(e) => {
                  setDivision(e.target.value);
                  setDistrict("");
                  setThana("");
                }}
              >
                <option value="" disabled>Select Division</option>
                <option value="Dhaka">Dhaka</option>
                <option value="Chittagong">Chittagong</option>
                <option value="Khulna">Khulna</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="districtSelect">District</label>
              <select
                id="districtSelect"
                disabled={!division}
                value={district}
                onChange={(e) => {
                  setDistrict(e.target.value);
                  setThana("");
                }}
              >
                <option value="" disabled>Select District</option>
                {districts.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="thanaSelect">Area / Thana</label>
              <select
                id="thanaSelect"
                disabled={!district}
                value={thana}
                onChange={(e) => setThana(e.target.value)}
              >
                <option value="" disabled>Select Area / Thana</option>
                {thanas.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <div
              id="create-mess-map"
              ref={mapContainerRef}
              style={{
                height: "220px",
                width: "100%",
                borderRadius: "10px",
                margin: "15px 0",
                border: "1px solid var(--border)",
                display: thana ? "block" : "none",
              }}
            ></div>

            {thana && (
              <div
                id="coordDisplay"
                style={{
                  fontSize: "0.85rem",
                  textAlign: "center",
                  marginBottom: "15px",
                  color: "var(--accent)",
                }}
              >
                Coordinates: <span id="latText">{selectedCoords.lat.toFixed(6)}</span>,{" "}
                <span id="lonText">{selectedCoords.lon.toFixed(6)}</span>
              </div>
            )}

            <button
              id="confirmLocationBtn"
              className="submit-btn"
              onClick={handleConfirmLocation}
              style={{
                width: "100%",
                marginTop: "15px",
              }}
            >
              Confirm Location
            </button>
            <button
              id="cancelLocationBtn"
              className="cancel-btn"
              onClick={() => setIsModalOpen(false)}
              style={{
                width: "100%",
                marginTop: "10px",
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
