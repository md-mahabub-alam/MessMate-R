const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");

let io;

const initSocket = (server) => {

    io = new Server(server, {
        cors: {
            origin: "*",
            methods: ["GET", "POST"]
        },
    });

    // 🔐 Authentication Middleware (VERY IMPORTANT)
    io.use((socket, next) => {

        const token = socket.handshake.auth.token;

        if (!token) {
            return next(new Error("Authentication token missing"));
        }

        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            // Attach user data to socket
            socket.data.user = {
                ...decoded,
                userId: decoded.userId || decoded.id,
            };

            next();
        } catch (err) {
            return next(new Error("Invalid or expired token"));
        }
    });

    io.on("connection", (socket) => {
        const userId = socket.data.user.userId;

    console.log("Authenticated user connected:", userId);

    // 🔥 Join personal room (VERY IMPORTANT)
    socket.join(userId);

    require("../sockets/joinRequestHandler")(socket, io);

    socket.on("disconnect", () => {
        console.log("Socket disconnected", socket.id);
        });
    });
};

const getIO = () => {
    if (!io) throw new Error("Socket not initialized");
    return io;
};

module.exports = { initSocket, getIO };
