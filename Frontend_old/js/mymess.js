// const noMessHTML = `
//   <div class="mess-card">
//     <h2 class="mess-title">You haven’t joined a Mess yet</h2>
//     <p style="color:#b9ffed; margin-bottom:20px;">Create or join a mess to get started</p>

//     <div class="links">
//       <a href="../pages/createMess.html">➕ Create Mess</a>
//       <a href="../pages/joinMess.html">🔗 Join Mess</a>
//     </div>
//   </div>
// `;




//   window.addEventListener("load", async () => {
//     const messContainer = document.getElementById("mess-container");

//     // Fetch user data stored after login
//     const user = JSON.parse(localStorage.getItem("loggedUser"));

//     // User has not joined any mess
//     if (!user || !user.messId) {
//       messContainer.innerHTML = noMessHTML;
//       return;
//     }

//     // If user HAS a mess → Fetch mess details from backend
//     const res = await fetch(`http://localhost:5001/api/mess/${user.messId}`);
//     const mess = await res.json();

//     // Fill Mess Details UI (your existing design)
//     messContainer.innerHTML = `
//       <div class="mess-card">
//         <h2 class="mess-title">${mess.messName}</h2>

//         <div class="mess-info">
//           <table>
//             <tr><th>Manager</th><td>${mess.managerName}</td></tr>
//             <tr><th>Assistant Manager</th><td>${mess.assistant}</td></tr>
//             <tr><th>Available Seats</th><td>${mess.availableSeats} / ${mess.totalSeats}</td></tr>
//             <tr><th>Current Meal Rate</th><td>৳ ${mess.avgMealRate}</td></tr>
//           </table>
//         </div>

//         <div class="links">
//           <a href="member.html">👥 Members</a>
//           <a href="../pages/daily-expenses.html">📋 Expense List</a>
//         </div>
//       </div>
//     `;
//   });


