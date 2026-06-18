const logoutBtn = document.getElementById("logoutBtn");
const headerLogoutBtn = document.getElementById("headerLogoutBtn");
const API_BASE_URL = "http://localhost:5001";

function decodeToken(token) {
  try {
    const payload = token.split(".")[1];
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const decoded = atob(normalized);
    return JSON.parse(decoded);
  } catch (error) {
    return null;
  }
}

function getStoredUser() {
  try {
    const raw = localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    return null;
  }
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function formatCurrency(amount) {
  const numericAmount = Number(amount) || 0;
  return `BDT ${numericAmount.toLocaleString()}`;
}

function formatTxDate(value) {
  if (!value) return "Date unknown";
  try {
    return new Date(value).toLocaleString();
  } catch {
    return "Date unknown";
  }
}

function safeParseArray(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

function renderList(listId, items) {
  const listEl = document.getElementById(listId);
  if (!listEl) return;

  if (!items.length) {
    listEl.innerHTML = "<li>No records found.</li>";
    return;
  }

  listEl.innerHTML = items.map((item) => `<li>${item}</li>`).join("");
}

function showLogoutToast(message) {
  const toast = document.createElement("div");
  toast.textContent = message;
  toast.style.position = "fixed";
  toast.style.bottom = "20px";
  toast.style.right = "20px";
  toast.style.zIndex = "3000";
  toast.style.padding = "10px 14px";
  toast.style.borderRadius = "8px";
  toast.style.fontWeight = "600";
  toast.style.fontSize = "0.9rem";
  toast.style.background = "#00ffb7";
  toast.style.color = "#0a192f";
  toast.style.boxShadow = "0 8px 20px rgba(0,0,0,0.25)";
  toast.style.opacity = "0";
  toast.style.transform = "translateY(8px)";
  toast.style.transition = "all 0.2s ease";
  document.body.appendChild(toast);

  requestAnimationFrame(() => {
    toast.style.opacity = "1";
    toast.style.transform = "translateY(0)";
  });

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(8px)";
    setTimeout(() => toast.remove(), 220);
  }, 700);
}

function fillFinanceUi(profileUser) {
  const hasApiFinance =
    profileUser &&
    typeof profileUser.totalPaid === "number" &&
    typeof profileUser.totalDue === "number";

  if (hasApiFinance) {
    setText("dueTotal", formatCurrency(profileUser.totalDue));
    setText("paidTotal", formatCurrency(profileUser.totalPaid));

    const dueLines = Array.isArray(profileUser.dueHistory)
      ? profileUser.dueHistory.map((row) => {
          const note = row.note ? String(row.note) : "Due updated";
          return `${formatTxDate(row.createdAt)} — ${note} — ${formatCurrency(row.amount)}`;
        })
      : [];
    const paidLines = Array.isArray(profileUser.paymentHistory)
      ? profileUser.paymentHistory.map((row) => {
          const method = row.paymentMethod ? String(row.paymentMethod) : "payment";
          const note = row.note ? String(row.note) : "";
          const tail = note ? ` (${note})` : "";
          return `${formatTxDate(row.createdAt)} — ${method}${tail} — ${formatCurrency(row.amount)}`;
        })
      : [];

    renderList("dueList", dueLines.length ? dueLines : ["No due records yet."]);
    renderList("paidHistoryList", paidLines.length ? paidLines : ["No payments recorded yet."]);
    return;
  }

  const dues = safeParseArray("memberDues");
  const paidHistory = safeParseArray("paymentHistory");

  if (!dues.length && !paidHistory.length) {
    setText("dueTotal", formatCurrency(0));
    setText("paidTotal", formatCurrency(0));
    renderList("dueList", ["Sign in to load mess finance from the server."]);
    renderList("paidHistoryList", ["Sign in to load mess finance from the server."]);
    return;
  }

  const dueItems = dues;
  const paidItems = paidHistory;
  const totalDue = dueItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const totalPaid = paidItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  setText("dueTotal", formatCurrency(totalDue));
  setText("paidTotal", formatCurrency(totalPaid));

  renderList(
    "dueList",
    dueItems.map((item) => `${item.cause || "Unspecified due"} - ${formatCurrency(item.amount)}`)
  );

  renderList(
    "paidHistoryList",
    paidItems.map(
      (item) =>
        `${item.date || "Date unknown"} - ${item.cause || "Payment"} - ${formatCurrency(item.amount)}`
    )
  );
}

async function fillProfileUi() {
  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/login.html";
    return;
  }

  let profileUser = null;
  try {
    const response = await fetch(`${API_BASE_URL}/api/user/me`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (response.ok) {
      const data = await response.json();
      profileUser = data.user || null;
      if (profileUser) {
        localStorage.setItem("user", JSON.stringify(profileUser));
      }
    }
  } catch (error) {
    console.error("Profile fetch failed:", error);
  }

  if (!profileUser) {
    const tokenPayload = decodeToken(token) || {};
    const storedUser = getStoredUser() || {};
    profileUser = {
      name: storedUser.name || tokenPayload.email?.split("@")[0] || "Member",
      email: tokenPayload.email || storedUser.email || "Not available",
      phone: storedUser.phone || "Not available",
      messName: storedUser.messName || "No Mess Joined",
    };
  }

  const messName = profileUser.messName || "No Mess Joined";

  if (profileUser.messId) {
    setText("mealCount", String(Number(profileUser.mealsThisMonth) || 0));
    setText("mealCost", formatCurrency(Number(profileUser.mealCostThisMonth) || 0));
  } else {
    setText("mealCount", "—");
    setText("mealCost", "—");
  }

  const balEl = document.getElementById("memberBalance");
  if (typeof profileUser.balance === "number") {
    const b = Number(profileUser.balance) || 0;
    setText("memberBalance", formatCurrency(b));
    if (balEl) {
      balEl.classList.toggle("balance-negative", b < 0);
      balEl.classList.toggle("balance-positive", b >= 0);
    }
  } else {
    setText("memberBalance", "—");
    if (balEl) {
      balEl.classList.remove("balance-negative", "balance-positive");
    }
  }

  setText("memberName", profileUser.name || "Not available");
  setText("memberEmail", profileUser.email || "Not available");
  setText("memberPhone", profileUser.phone || "Not available");
  setText("memberMessName", messName);
  setText("lastLoginAt", new Date().toLocaleString());

  setText("modalMemberName", profileUser.name || "Not available");
  const modalRole = document.getElementById("modalRole");
  if (modalRole) {
    modalRole.innerHTML = `Member of <strong>${messName}</strong>`;
  }
  setText("modalEmail", profileUser.email || "Not available");
  fillFinanceUi(profileUser);
}

fillProfileUi();

async function performLogout(triggerButton) {
  const token = localStorage.getItem("token");
  const originalLabel = triggerButton?.textContent || "";

  if (triggerButton) {
    triggerButton.disabled = true;
    triggerButton.textContent = "Logging out...";
  }

  try {
    await fetch("http://localhost:5001/api/user/logout", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  } catch (error) {
    console.error("Logout request failed:", error);
  } finally {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    showLogoutToast("Logged out successfully");
    setTimeout(() => {
      window.location.href = "../home.html";
    }, 750);
  }
}

function bindLogout(button) {
  if (!button) return;
  button.addEventListener("click", async (event) => {
    event.preventDefault();
    const shouldLogout = window.confirm("Log out from your account now?");
    if (!shouldLogout) return;
    await performLogout(button);
  });
}

bindLogout(logoutBtn);
bindLogout(headerLogoutBtn);
