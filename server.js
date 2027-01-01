const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
app.use(express.static(__dirname));
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: "*" }
});

const rooms = new Map();

io.on("connection", (socket) => {
  console.log("Pemain terhubung:", socket.id);

  socket.on("createRoom", () => {
    let code;

    do {
      code = Math.random().toString(36).substring(2, 7).toUpperCase();
    } while (rooms.has(code));

    rooms.set(code, new Set([socket.id]));
    socket.join(code);
    socket.emit("roomCreated", code);
  });

  socket.on("joinRoom", (code) => {
    code = String(code).toUpperCase();
    const room = rooms.get(code);

    if (!room) {
      socket.emit("roomError", "Room tidak ditemukan");
      return;
    }

    if (room.size >= 2) {
      socket.emit("roomError", "Room sudah penuh");
      return;
    }

    room.add(socket.id);
    socket.join(code);

    io.to(code).emit("playerJoined", room.size);
  });

  socket.on("gameAction", (data) => {
    const room = [...socket.rooms].find(r => rooms.has(r));

    if (room) {
      socket.to(room).emit("gameAction", data);
    }
  });

  socket.on("disconnect", () => {
    for (const [code, players] of rooms) {
      if (players.has(socket.id)) {
        players.delete(socket.id);
        io.to(code).emit("playerLeft");

        if (players.size === 0) {
          rooms.delete(code);
        }
      }
    }
  });
});

app.get("/", (req, res) => {
  res.send("Penjaga Raksasa Multiplayer Server aktif!");
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log("Server berjalan di port", PORT);
});
