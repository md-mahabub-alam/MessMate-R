const loginForm = document.getElementById("loginForm");

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  if (!email || !password) {
    alert("Please enter both email and password.");
    return;
  }

  try {
    const response = await fetch("http://localhost:5001/api/user/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    const data = await response.json();

    if (!response.ok) {
      // Handle server or validation errors
      alert(data.message || "Login failed. Please try again.");
      return;
    }

    // ✅ Store only minimal necessary info
    const { token, user } = data;

    localStorage.setItem("token", token);
    const normalizedId = user._id || user.id || null;
    localStorage.setItem(
      "user",
      JSON.stringify({
        _id: normalizedId,
        id: normalizedId,
        name: user.name,
        email: user.email,
        messId: user.messId || null,
        role: user.role,
      })
    );

    // ✅ Optionally: fetch latest user info immediately
    // await fetchUserProfile(token);

    // Redirect to homepage
    window.location.href = "../home.html";
  } catch (err) {
    console.error("Login error:", err);
    alert("Server error. Please try again later.");
  }
});