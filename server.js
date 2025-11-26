// server.js
// Lightweight LAN Relay Server (NO access to message content)

const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" }
});

let clients = {}; // socket.id -> publicKey

io.on("connection", (socket) => {
  console.log("Client connected:", socket.id);

  // 1. Receive client's public key
  socket.on("publicKey", (publicKey) => {
    clients[socket.id] = publicKey;
    console.log("Public key received from:", socket.id);

    // 2. Send all clients' keys to the newcomer
    socket.emit("allPublicKeys", clients);

    // 3. Inform everyone else of the new key
    socket.broadcast.emit("newPublicKey", {
      id: socket.id,
      publicKey,
    });
  });

  // Relay encrypted message (server CANNOT decrypt)
  socket.on("encryptedMessage", (data) => {
    socket.broadcast.emit("encryptedMessage", data);
  });

  socket.on("disconnect", () => {
    console.log("Client disconnected:", socket.id);
    delete clients[socket.id];

    // Notify others
    io.emit("clientDisconnected", socket.id);
  });
});

server.listen(3000, () => {
  console.log("LAN Relay Server running on port 3000");
});
