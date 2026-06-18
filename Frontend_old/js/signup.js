document.getElementById("signupForm").addEventListener("submit", async function (e) {
    e.preventDefault(); // Prevent form reload

    const name = document.getElementById("name").value.trim();
    const email = document.getElementById("email").value.trim();
    const phone = document.getElementById("phone").value.trim();
    const password = document.getElementById("password").value.trim();

    // Basic validation
    if (!name || !email || !password || !phone) {
        alert("All fields are required!");
        return;
    }

    try {
        const response = await fetch("http://localhost:5001/api/user/signup", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                name,
                email,
                password,
                phone  // if you want phone in DB, add it in mongoose schema
            })
        });

        const data = await response.json();

        if (response.status === 201) {
            alert("Signup Successful 🎉");
                localStorage.setItem("token", data.token);
                const u = data.user || {};
                const normalizedId = u._id || u.id || null;
                localStorage.setItem(
                    "user",
                    JSON.stringify({
                        ...u,
                        _id: normalizedId,
                        id: normalizedId
                    })
                );
            window.location.href = "login.html"; // Redirect to login page
        }
         else {
            alert(data.message || "Signup failed");
        }

    } catch (error) {
        console.error("Error:", error);
        alert("Something went wrong. Please try again.");
    }
});
