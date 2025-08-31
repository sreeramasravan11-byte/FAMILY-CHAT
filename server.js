import express from "express";
import http from "http";
import { Server } from "socket.io";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";

// Helpers for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static("public"));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// File upload setup
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) =>
    cb(null, Date.now() + "-" + file.originalname),
});
const upload = multer({ storage });

// REST API for uploading files
app.post("/upload", upload.single("file"), (req, res) => {
  if (!req.file) return res.status(400).send("No file uploaded");
  res.json({
    filePath: `/uploads/${req.file.filename}`,
    fileName: req.file.originalname,
    isImage: req.file.mimetype.startsWith("image/"),
  });
});

// Store users
let users = {};

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  // Join room
  socket.on("join room", ({ room, user }) => {
    socket.join(room);
    users[socket.id] = { user, room };

    io.to(room).emit("user status", {
      user,
      status: "online",
    });
  });

  // Handle chat message
  socket.on("chat message", ({ room, user, msg }) => {
    io.to(room).emit("chat message", { user, msg, time: new Date() });
  });

  // Typing indicator
  socket.on("typing", ({ room, user, isTyping }) => {
    socket.to(room).emit("typing", { user, isTyping });
  });

  // File share
  socket.on("file share", ({ room, user, filePath, fileName, isImage }) => {
    io.to(room).emit("file share", {
      user,
      filePath,
      fileName,
      isImage,
      time: new Date(),
    });
  });

  // Disconnect
  socket.on("disconnect", () => {
    const userInfo = users[socket.id];
    if (userInfo) {
      io.to(userInfo.room).emit("user status", {
        user: userInfo.user,
        status: "offline",
      });
      delete users[socket.id];
    }
    console.log("User disconnected:", socket.id);
  });
});

server.listen(3000, () => {
  console.log("🚀 Server running at http://localhost:3000");
});

