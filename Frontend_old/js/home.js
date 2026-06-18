// open search modal
function openSearchModal() {
    const modal = document.getElementById("searchModal");
    if (modal) modal.style.display = "block";
}

function closeSearchModal() {
    const modal = document.getElementById("searchModal");
    if (modal) modal.style.display = "none";
}

// Close modal when clicking outside
window.addEventListener("click", (event) => {
    const modal = document.getElementById("searchModal");
    if (modal && event.target === modal) modal.style.display = "none";
});

// --- District → Thana mapping ---
const districtToThanas = {
    "Dhaka": ["Mirpur", "Dhanmondi", "Banani", "Gulshan", "Uttara", "Khilgaon", "Rampura", "Mohammadpur"],
    "Chittagong": ["Pahartali", "Kotwali", "Halishahar", "Muradpur", "Panchlaish"],
    "Khulna": ["Rupsa", "Dighalia", "Koyra", "Fultala", "Terokhada"],
    "Rajshahi": ["Boalia", "Paba", "Motihar", "Rajpara"],
    "Sylhet": ["Beanibazar", "Golapganj", "Kanaighat", "Companiganj"],
    "Barishal": ["Agailjhara", "Babuganj", "Bakerganj", "Gournadi"],
    "Rangpur": ["Gangachara", "Kaunia", "Badarganj", "Mithapukur"],
    "Mymensingh": ["Bhaluka", "Gaffargaon", "Trishal", "Muktagacha"]
};

// Populate Thana dropdown
function populateThana() {
    const districtSelect = document.getElementById("districtSelect");
    const thanaSelect = document.getElementById("thanaSelect");
    if (!districtSelect || !thanaSelect) return;

    const district = districtSelect.value;
    thanaSelect.innerHTML = '<option value="">Select Thana / Upazila</option>';
    if (districtToThanas[district]) {
        districtToThanas[district].forEach(thana => {
            const opt = document.createElement("option");
            opt.value = thana;
            opt.textContent = thana;
            thanaSelect.appendChild(opt);
        });
    }
}

// Filter Mess Table
function filterTable() {
    const table = document.getElementById("messList");
    if (!table) return;

    const locationInput = (document.getElementById("searchLocation")?.value || "").toLowerCase();
    const districtInput = (document.getElementById("districtSelect")?.value || "").toLowerCase();
    const thanaInput = (document.getElementById("thanaSelect")?.value || "").toLowerCase();
    const minSeatsInput = document.getElementById("minSeats")?.value || "";

    const rows = table.getElementsByTagName("tr");
    for (let i = 1; i < rows.length; i++) {
        const tdLocation = rows[i].getElementsByTagName("td")[3];
        const tdSeats = rows[i].getElementsByTagName("td")[2];
        if (!tdLocation || !tdSeats) continue;

        const locationText = tdLocation.textContent.toLowerCase();
        const seatsValue = parseInt(tdSeats.textContent);

        const match =
            (!locationInput || locationText.includes(locationInput)) &&
            (!districtInput || locationText.includes(districtInput)) &&
            (!thanaInput || locationText.includes(thanaInput)) &&
            (!minSeatsInput || seatsValue >= parseInt(minSeatsInput));

        rows[i].style.display = match ? "" : "none";
    }

    closeSearchModal();
}

// Reset filters
function resetTable() {
    document.getElementById("searchLocation").value = "";
    document.getElementById("districtSelect").value = "";
    const thanaSelect = document.getElementById("thanaSelect");
    if (thanaSelect) thanaSelect.innerHTML = '<option value="">Select Thana / Upazila</option>';
    document.getElementById("minSeats").value = "";

    const table = document.getElementById("messList");
    if (!table) return;
    const rows = table.getElementsByTagName("tr");
    for (let i = 1; i < rows.length; i++) rows[i].style.display = "";
}
// --- Event Listeners ---
document.addEventListener("DOMContentLoaded", () => {
    const searchIcon = document.querySelector(".search-icon");
    const closeBtn = document.querySelector(".close");
    const searchBtn = document.querySelector(".search-btn");
    const resetBtn = document.querySelectorAll(".search-btn")[1]; // second button
    const districtSelect = document.getElementById("districtSelect");

    // Open modal when clicking the search icon
    if (searchIcon) searchIcon.addEventListener("click", openSearchModal);

    // Close modal when clicking the (×) close button
    if (closeBtn) closeBtn.addEventListener("click", closeSearchModal);

    // Filter table when clicking "Search"
    if (searchBtn) searchBtn.addEventListener("click", filterTable);

    // Reset table when clicking "Reset"
    if (resetBtn) resetBtn.addEventListener("click", resetTable);

    // Update Thana dropdown when district changes
    if (districtSelect) districtSelect.addEventListener("change", populateThana);
});
