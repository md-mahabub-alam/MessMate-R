import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import L from "leaflet";
import PublicLayout from "../components/PublicLayout";
import CONFIG from "../config";

export default function Home() {
  const navigate = useNavigate();
  const routerLocation = useLocation();

  // Search Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchType, setSearchType] = useState("location"); // "location" | "name"
  const [searchInput, setSearchInput] = useState("");
  const [searchRadius, setSearchRadius] = useState(2.0);
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const [messes, setMesses] = useState([]);
  const [filteredMesses, setFilteredMesses] = useState([]);

  // Map state and refs
  const [mapInstance, setMapInstance] = useState(null);
  const mapContainerRef = useRef(null);
  const searchMarkerRef = useRef(null);
  const radiusCircleRef = useRef(null);
  const markersRef = useRef([]);
  const searchCenterRef = useRef([23.8103, 90.4125]); // default Dhaka

  // Fetch messes on load
  const fetchAllMesses = async () => {
    try {
      const response = await fetch(`${CONFIG.API_BASE_URL}/api/mess/list`);
      const data = await response.json();
      if (data.success) {
        setMesses(data.messes);
      }
    } catch (err) {
      console.error("Failed to fetch messes list:", err);
    }
  };

  useEffect(() => {
    fetchAllMesses();
  }, []);

  // Check router state to see if modal should open automatically
  useEffect(() => {
    if (routerLocation.state?.openSearch) {
      setIsModalOpen(true);
      // Clear state so it doesn't pop up again on refresh
      window.history.replaceState({}, document.title);
    }
  }, [routerLocation]);

  // Haversine formula to calculate distance in km
  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // Earth radius in km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  // Filter messes based on radius, search value, search mode
  const filterAndRenderMesses = () => {
    const centerLat = searchCenterRef.current[0];
    const centerLon = searchCenterRef.current[1];
    const searchVal = searchInput.trim().toLowerCase();

    // Map messes with calculated distance
    let processed = messes.map((mess) => {
      const lat = mess.location.latitude || 23.8103;
      const lon = mess.location.longitude || 90.4125;
      const dist = calculateDistance(centerLat, centerLon, lat, lon);
      return { ...mess, distance: dist, lat, lon };
    });

    if (searchType === "location") {
      processed = processed.filter((mess) => {
        if (mess.distance > searchRadius) return false;
        if (onlyAvailable && mess.availableSeats <= 0) return false;
        return true;
      });
      processed.sort((a, b) => a.distance - b.distance);
    } else {
      processed = processed.filter((mess) => {
        const matchesName = mess.messName.toLowerCase().includes(searchVal);
        if (!matchesName) return false;
        if (onlyAvailable && mess.availableSeats <= 0) return false;
        return true;
      });
      processed.sort((a, b) => a.messName.localeCompare(b.messName));
    }

    setFilteredMesses(processed);
  };

  // Trigger filtering when inputs change
  useEffect(() => {
    filterAndRenderMesses();
  }, [messes, searchType, searchRadius, onlyAvailable, searchInput]);

  // Update map markers when filtered messes or map changes
  useEffect(() => {
    const map = mapInstance;
    if (!map) return;

    // Clear old markers
    markersRef.current.forEach((m) => map.removeLayer(m));
    markersRef.current = [];

    const seenCoords = {};
    const bounds = [];

    filteredMesses.forEach((mess) => {
      const key = `${mess.lat.toFixed(5)},${mess.lon.toFixed(5)}`;
      let renderLat = mess.lat;
      let renderLon = mess.lon;

      if (seenCoords[key]) {
        const idx = seenCoords[key];
        const angle = (idx * 45 * Math.PI) / 180;
        const radius = 0.00018; // offset overlap
        renderLat = mess.lat + Math.sin(angle) * radius;
        renderLon = mess.lon + Math.cos(angle) * radius;
        seenCoords[key] = idx + 1;
      } else {
        seenCoords[key] = 1;
      }

      bounds.push([renderLat, renderLon]);

      const markerColor = mess.availableSeats > 0 ? "#22c55e" : "#ef4444";
      const messMarkerIcon = L.divIcon({
        className: "custom-mess-marker",
        html: `<div style="background-color: ${markerColor}; width: 14px; height: 14px; border-radius: 50%; border: 2.5px solid #ffffff; box-shadow: 0 0 5px rgba(0,0,0,0.5);"></div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7],
      });

      const marker = L.marker([renderLat, renderLon], { icon: messMarkerIcon }).addTo(map);
      markersRef.current.push(marker);

      const popupHtml = `
        <div style="font-family: 'Inter', sans-serif; color: #cbd5e1; padding: 6px; line-height: 1.5; min-width: 180px;">
            <h4 style="margin: 0 0 6px 0; font-size: 1rem; color: #8ef8ff; font-weight: 700; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 4px;">${mess.messName}</h4>
            <p style="margin: 0 0 4px 0; font-size: 0.8rem;"><strong style="color: #ffffff;">Seats:</strong> ${mess.availableSeats} / ${mess.totalSeats} Left</p>
            <p style="margin: 0 0 4px 0; font-size: 0.8rem;"><strong style="color: #ffffff;">Meal Rate:</strong> ৳${Math.round(mess.avgMealRate || 0)}/meal</p>
            <p style="margin: 0 0 10px 0; font-size: 0.8rem;"><strong style="color: #ffffff;">Location:</strong> ${mess.location.areaThana}</p>
            <a href="/mess-contact/${mess._id}" style="display: block; text-align: center; padding: 8px; font-size: 0.8rem; background: linear-gradient(135deg, #8ef8ff, #7aa6ff); color: #081428 !important; border-radius: 6px; font-weight: 700; text-decoration: none; box-shadow: 0 4px 12px rgba(142,248,255,0.25);">View Details & Contact</a>
        </div>
      `;
      marker.bindPopup(popupHtml);

      // Attach click behavior to cards matching this marker
      marker.on("click", () => {
        const card = document.getElementById(`card-${mess._id}`);
        if (card) {
          card.scrollIntoView({ behavior: "smooth", block: "nearest" });
          card.classList.add("active-card");
          setTimeout(() => card.classList.remove("active-card"), 1500);
        }
      });
    });

    if (searchType === "name" && bounds.length > 0) {
      map.fitBounds(bounds, { maxZoom: 15, padding: [35, 35] });
    }
  }, [filteredMesses, mapInstance, searchType]);

  // Map initialization inside Modal
  useEffect(() => {
    if (!isModalOpen) return;

    // Initialize Leaflet Map
    const initialLat = searchCenterRef.current[0];
    const initialLon = searchCenterRef.current[1];

    const map = L.map("map").setView([initialLat, initialLon], 13);
    setMapInstance(map);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap",
    }).addTo(map);

    // Blue custom search marker pin
    const searchIcon = L.divIcon({
      className: "custom-search-marker",
      html: '<div style="background-color: #007bff; width: 16px; height: 16px; border-radius: 50%; border: 3px solid #ffffff; box-shadow: 0 0 6px rgba(0,0,0,0.6);"></div>',
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });

    const searchMarker = L.marker([initialLat, initialLon], {
      draggable: true,
      icon: searchIcon,
    }).addTo(map);
    searchMarkerRef.current = searchMarker;
    searchMarker.bindTooltip("Drag me to search nearby!", {
      permanent: false,
      direction: "top",
      offset: [0, -10],
    });

    // Proximity radius circle
    const radiusCircle = L.circle([initialLat, initialLon], {
      color: "#007bff",
      fillColor: "#007bff",
      fillOpacity: 0.1,
      radius: searchRadius * 1000,
    }).addTo(map);
    radiusCircleRef.current = radiusCircle;

    // Handle marker dragging
    searchMarker.on("dragend", () => {
      if (searchType === "location") {
        const pos = searchMarker.getLatLng();
        searchCenterRef.current = [pos.lat, pos.lng];
        radiusCircle.setLatLng(pos);
        filterAndRenderMesses();
      }
    });

    // Handle map clicks
    map.on("click", (e) => {
      if (searchType === "location") {
        searchMarker.setLatLng(e.latlng);
        radiusCircle.setLatLng(e.latlng);
        searchCenterRef.current = [e.latlng.lat, e.latlng.lng];
        filterAndRenderMesses();
      }
    });

    // Refresh size asynchronously to render properly in flex modals
    setTimeout(() => {
      map.invalidateSize();
    }, 200);

    // Check if there's an initial search query
    if (searchInput.trim()) {
      if (searchType === "location") {
        fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
            searchInput.trim() + ", Bangladesh"
          )}`
        )
          .then((res) => res.json())
          .then((data) => {
            if (data && data.length > 0) {
              const lat = parseFloat(data[0].lat);
              const lon = parseFloat(data[0].lon);
              searchCenterRef.current = [lat, lon];
              map.setView([lat, lon], 14);
              searchMarker.setLatLng([lat, lon]);
              radiusCircle.setLatLng([lat, lon]);
              filterAndRenderMesses();
            }
          })
          .catch((err) => console.error("Initial geocoding failed:", err));
      } else {
        filterAndRenderMesses();
      }
    } else {
      // Attempt geolocation asynchronously only if no query is present
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            const lat = position.coords.latitude;
            const lon = position.coords.longitude;
            searchCenterRef.current = [lat, lon];
            map.setView([lat, lon], 13);
            searchMarker.setLatLng([lat, lon]);
            radiusCircle.setLatLng([lat, lon]);
            filterAndRenderMesses();
          },
          (error) => {
            console.log("Geolocation prompt dismissed or failed, using default center.");
          },
          { timeout: 5000 }
        );
      }
    }

    return () => {
      map.remove();
      setMapInstance(null);
    };
  }, [isModalOpen]);

  // Update radius circle dynamically
  useEffect(() => {
    if (radiusCircleRef.current) {
      radiusCircleRef.current.setRadius(searchRadius * 1000);
    }
  }, [searchRadius]);

  // Update map layer configuration when search type changes
  useEffect(() => {
    const map = mapInstance;
    if (!map) return;

    if (searchType === "location") {
      if (radiusCircleRef.current) radiusCircleRef.current.addTo(map);
      if (searchMarkerRef.current) searchMarkerRef.current.addTo(map);
    } else {
      if (radiusCircleRef.current) map.removeLayer(radiusCircleRef.current);
      if (searchMarkerRef.current) map.removeLayer(searchMarkerRef.current);
    }
  }, [searchType, mapInstance]);

  // Geocoding location queries using OpenStreetMap Nominatim
  const runGeocodeSearch = async () => {
    if (!searchInput.trim()) return;

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          searchInput.trim() + ", Bangladesh"
        )}`
      );
      const data = await response.json();
      if (data && data.length > 0) {
        const lat = parseFloat(data[0].lat);
        const lon = parseFloat(data[0].lon);
        searchCenterRef.current = [lat, lon];

        if (mapInstance) {
          mapInstance.setView([lat, lon], 14);
          if (searchMarkerRef.current) searchMarkerRef.current.setLatLng([lat, lon]);
          if (radiusCircleRef.current) radiusCircleRef.current.setLatLng([lat, lon]);
        }
        filterAndRenderMesses();
      } else {
        alert("Location not found. Try searching for a specific area/city (e.g. 'Mirpur, Dhaka').");
      }
    } catch (err) {
      console.error("Geocoding failed:", err);
    }
  };

  const getUserLocation = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lon = position.coords.longitude;
        searchCenterRef.current = [lat, lon];

        if (mapInstance) {
          mapInstance.setView([lat, lon], 14);
          if (searchMarkerRef.current) searchMarkerRef.current.setLatLng([lat, lon]);
          if (radiusCircleRef.current) radiusCircleRef.current.setLatLng([lat, lon]);
        }
        filterAndRenderMesses();
      },
      (error) => {
        alert("Unable to fetch location. Please ensure location permissions are enabled.");
      }
    );
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setIsModalOpen(true);
  };

  const handleCardClick = (mess, renderLat, renderLon) => {
    if (mapInstance) {
      mapInstance.setView([renderLat, renderLon], 15);
      // Find corresponding marker and open popup
      const idx = filteredMesses.findIndex((m) => m._id === mess._id);
      if (idx !== -1 && markersRef.current[idx]) {
        markersRef.current[idx].openPopup();
      }
    }
  };

  const handleCardMouseEnter = (mess) => {
    const idx = filteredMesses.findIndex((m) => m._id === mess._id);
    if (idx !== -1 && markersRef.current[idx]) {
      markersRef.current[idx].openPopup();
    }
  };

  return (
    <PublicLayout onFindMessClick={() => setIsModalOpen(true)}>
      <main className="container">
        <section className="hero">
          <h1>Find Your Perfect Mess. Fast.</h1>
          <p>Explore affordable, comfortable shared living. Based on availability.</p>
          <form className="search-bar" onSubmit={handleSearchSubmit}>
            <i className="fas fa-search"></i>
            <input
              type="text"
              placeholder="Search by area, mess name, or location..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
            <button type="submit" className="btn">
              Search
            </button>
          </form>
        </section>

        <section className="featured-messes">
          <h2>Featured Messes</h2>
          <div className="mess-grid">
            {messes.slice(0, 4).map((m) => (
              <div key={m._id} className="mess-card">
                <div className="card-header">
                  <h3>{m.messName}</h3>
                  <span className="price">৳{Math.round(m.avgMealRate || 0)} /meal</span>
                </div>
                <p>
                  <strong>Available Seats:</strong> {m.availableSeats} / {m.totalSeats}
                </p>
                <p>
                  <strong>Location:</strong> {m.location?.areaThana}, {m.location?.district}
                </p>
                <Link to={`/mess-contact/${m._id}`} className="btn btn-details">
                  View Details
                </Link>
              </div>
            ))}
            {messes.length === 0 && (
              <div className="mess-card" style={{ gridColumn: "1 / -1", textAlign: "center" }}>
                <p style={{ color: "var(--text-secondary)", margin: 0 }}>No messes listed yet.</p>
              </div>
            )}
          </div>
        </section>

        <section className="discover-more">
          <h2>Discover More</h2>
          <div className="filter-chips">
            <div className="chip">
              <i className="fas fa-wallet"></i>
              <span>Budget Friendly</span>
            </div>
            <div className="chip">
              <i className="fas fa-wifi"></i>
              <span>Near By</span>
            </div>
          </div>
        </section>
      </main>

      {/* Find Mess modal popup overlay */}
      {isModalOpen && (
        <div
          className="modal-overlay"
          id="search-modal"
          style={{ display: "flex" }}
          onClick={(e) => {
            if (e.target.id === "search-modal") setIsModalOpen(false);
          }}
        >
          <div className="modal-content map-modal-content">
            <div className="modal-header">
              <h2>Find a Mess Near You</h2>
              <button className="close-btn" onClick={() => setIsModalOpen(false)}>
                <i className="fas fa-times"></i>
              </button>
            </div>

            <div className="map-modal-body">
              {/* Sidebar controls panel */}
              <div className="map-sidebar">
                <div className="search-form-group">
                  <label>Search Type</label>
                  <div className="chip-group" style={{ display: "flex", gap: "8px" }}>
                    <button
                      id="searchTypeLocation"
                      className={`chip-btn ${searchType === "location" ? "active" : ""}`}
                      onClick={() => setSearchType("location")}
                      style={{ padding: "6px 12px", fontSize: "0.85rem", borderRadius: "20px" }}
                    >
                      By Location
                    </button>
                    <button
                      id="searchTypeName"
                      className={`chip-btn ${searchType === "name" ? "active" : ""}`}
                      onClick={() => setSearchType("name")}
                      style={{ padding: "6px 12px", fontSize: "0.85rem", borderRadius: "20px" }}
                    >
                      By Mess Name
                    </button>
                  </div>
                </div>

                <div className="search-form-group">
                  <label id="searchLabel">
                    {searchType === "location" ? "Search Location" : "Search Mess Name"}
                  </label>
                  <div className="search-input-wrapper">
                    <input
                      type="text"
                      id="mapSearchInput"
                      placeholder={searchType === "location" ? "e.g. Mirpur, Dhaka" : "e.g. MessBangla"}
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && searchType === "location") runGeocodeSearch();
                      }}
                    />
                    <button
                      id="mapSearchBtn"
                      onClick={() => {
                        if (searchType === "location") runGeocodeSearch();
                      }}
                    >
                      <i className="fas fa-search-location"></i>
                    </button>
                  </div>
                </div>

                {searchType === "location" && (
                  <button
                    id="useMyLocationBtn"
                    className="btn-my-location"
                    onClick={getUserLocation}
                  >
                    <i className="fas fa-crosshairs"></i> Use My Location
                  </button>
                )}

                {searchType === "location" && (
                  <div className="search-form-group range-group" id="radiusSliderContainer">
                    <div className="range-labels">
                      <label>Search Radius</label>
                      <span id="radiusVal">{searchRadius.toFixed(1)} km</span>
                    </div>
                    <input
                      type="range"
                      id="radiusSlider"
                      min="0.5"
                      max="5.0"
                      step="0.5"
                      value={searchRadius}
                      onChange={(e) => setSearchRadius(parseFloat(e.target.value))}
                    />
                  </div>
                )}

                <div className="search-form-group checkbox-group">
                  <label className="toggle-switch">
                    <input
                      type="checkbox"
                      id="onlyAvailableToggle"
                      checked={onlyAvailable}
                      onChange={(e) => setOnlyAvailable(e.target.checked)}
                    />
                    <span className="slider round"></span>
                    <span className="toggle-label">Only Available Seats</span>
                  </label>
                </div>

                <div className="messes-list-container">
                  <h3>Messes Nearby ({filteredMesses.length})</h3>
                  <div id="messesList" className="messes-list">
                    {filteredMesses.length === 0 ? (
                      <div
                        style={{
                          textAlign: "center",
                          color: "var(--text-secondary)",
                          marginTop: "25px",
                          fontSize: "0.9rem",
                        }}
                      >
                        {searchType === "location"
                          ? "No messes found within this radius. Try dragging the blue pin or searching a different area."
                          : "No messes found matching this name."}
                      </div>
                    ) : (
                      filteredMesses.map((mess) => {
                        const hasSeats = mess.availableSeats > 0;
                        return (
                          <div
                            key={mess._id}
                            id={`card-${mess._id}`}
                            className="map-mess-card"
                            onClick={() => handleCardClick(mess, mess.lat, mess.lon)}
                            onMouseEnter={() => handleCardMouseEnter(mess)}
                          >
                            <h4>
                              <span>{mess.messName}</span>
                              {searchType === "location" && (
                                <span className="distance-badge">
                                  {mess.distance.toFixed(2)} km
                                </span>
                              )}
                            </h4>
                            <p>
                              <i className="fas fa-map-marker-alt"></i>{" "}
                              {mess.location.areaThana}, {mess.location.district}
                            </p>
                            <div className="card-row">
                              <span className="price">
                                ৳{Math.round(mess.avgMealRate || 0)} /meal
                              </span>
                              <span
                                className={`badge-seats ${
                                  hasSeats ? "badge-available" : "badge-full"
                                }`}
                              >
                                {mess.availableSeats} seats left
                              </span>
                            </div>
                             <Link to={`/mess-contact/${mess._id}`} className="btn-card-details">
                               View Details
                             </Link>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              {/* Map container wrapper */}
              <div className="map-container-wrapper">
                <div id="map" ref={mapContainerRef} style={{ width: "100%", height: "100%" }}></div>
              </div>
            </div>
          </div>
        </div>
      )}
    </PublicLayout>
  );
}
