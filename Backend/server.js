require("dotenv").config();
const express = require("express");
const http = require("http");
const mongoose = require("mongoose");
const cors = require("cors");


const app = express();
// --- Middlewares ---
app.use(express.json());
app.use(cors());

const server = http.createServer(app);

//socket setup
const { initSocket } = require("./config/socket");
initSocket(server);



// --- Connect to MongoDB ---
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("MongoDB Connected Successfully"))
  .catch((err) => console.log("Mongo Error:", err));

// --- Import Routes ---
const userRoutes = require("./routes/userRoutes");
const messRoutes = require("./routes/messRoutes");
const joinRequestRoutes = require("./routes/joinRequestRoutes");
const noticeRoutes = require("./routes/noticeRoutes");
const expenseRequestRoutes = require("./routes/expenseRequestRoutes");
const paymentRequestRoutes = require("./routes/paymentRequestRoutes");

// --- Register Routes ---
app.use("/api/user", userRoutes);
app.use("/api/mess", messRoutes);
app.use("/api/joinRequest", joinRequestRoutes);
app.use("/api/notice", noticeRoutes);
app.use("/api/expenseRequest", expenseRequestRoutes);
app.use("/api/paymentRequest", paymentRequestRoutes);



// --- Start Server ---
server.listen(process.env.PORT, () => {
  console.log(`Server running on port ${process.env.PORT}`);
});
