import CONFIG from "../dev.js";
const token = localStorage.getItem("token");
if (!token) {
  alert("⚠️ You must be logged in to join a mess");
  window.location.href = "/login.html";
}
// Connect to backend socket server
const socket = io(CONFIG.API_BASE_URL, { auth : { token : token } });

// token willbe availble in : socket.handshake.auth.token

// DOM elements
const messNameInput = document.getElementById("messName");
const messPasswordInput = document.getElementById("messPassword");
const managerPhoneInput = document.getElementById("managerPhone");
const sendRequestBtn = document.getElementById("sendRequestBtn");

// Socket connected
socket.on("connect", () => {
  console.log("Connected with socket ID:", socket.id);
});

// Button click handler
sendRequestBtn.addEventListener("click", () => {
  const messName = messNameInput.value.trim();
  const messPassword = messPasswordInput.value.trim();
  const managerPhone = managerPhoneInput.value.trim();

  // Basic validation
  if (!messName || !messPassword || !managerPhone) {
    alert("⚠️ Please fill in all fields");
    return;
  }

  // Send join request to server
  socket.emit("join_request", {
    messName,
    messPassword,
    managerPhone
  });

  // Optional UX
  sendRequestBtn.innerText = "Sending...";
  sendRequestBtn.disabled = true;
});

// Server acknowledgement
const onRequestSent = (data) => {
  alert("✅ Join request sent successfully!");
  console.log(data);

  sendRequestBtn.innerText = "Send Join Request";
  sendRequestBtn.disabled = false;
};

socket.on("join_request_received", onRequestSent);
socket.on("join_request_success", onRequestSent);

// Approval / rejection response
socket.on("join_request_response", (data) => {
  if (data.status === "approved") {
    alert("🎉 Your join request has been APPROVED!");
  } else if (data.status === "rejected") {
    alert("❌ Your join request was REJECTED.");
  }
});

// Error handler
socket.on("join_request_error", (error) => {
  alert("❌ " + error.message);

  sendRequestBtn.innerText = "Send Join Request";
  sendRequestBtn.disabled = false;
});
