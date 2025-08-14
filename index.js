require("dotenv").config();
const express = require("express");
const app = express();

const { createServer } = require("http");
const { Server } = require("socket.io");

const cors = require("cors");
const { v4: uuidv4 } = require("uuid");

const PORT = process.env.PORT || 3001;

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    methods: ["GET", "POST"],
    credentials: true,
  })
);

const server = createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    methods: ["GET", "POST"],
    credentials: true,
  },
});

// Game rooms state management
const gameRooms = new Map();

// Room management utilities
const createRoom = (roomId, socketId) => {
  gameRooms.set(roomId, {
    id: roomId,
    players: [socketId],
    playerCount: 1,
    playerRoles: { [socketId]: "X" }, // First player gets X
    currentTurn: "X", // X always goes first
    gameBoard: Array(9).fill(""), // Track game board
    gameStarted: false,
    createdAt: new Date(),
  });
  console.log(`Room ${roomId} created by ${socketId} (assigned X)`);
  return gameRooms.get(roomId);
};

const addPlayerToRoom = (roomId, socketId) => {
  const room = gameRooms.get(roomId);
  if (!room) return null;

  if (room.players.includes(socketId)) {
    console.log(`Player ${socketId} already in room ${roomId}`);
    return room;
  }

  if (room.playerCount >= 2) {
    console.log(`Room ${roomId} is full`);
    return null;
  }

  room.players.push(socketId);
  room.playerRoles[socketId] = "O"; // Second player gets O
  room.playerCount = room.players.length;

  // Start the game when second player joins
  if (room.playerCount === 2) {
    room.gameStarted = true;
  }

  console.log(
    `Player ${socketId} added to room ${roomId} (assigned O). Total players: ${room.playerCount}`
  );
  return room;
};

const removePlayerFromRoom = (roomId, socketId) => {
  const room = gameRooms.get(roomId);
  if (!room) return null;

  room.players = room.players.filter((id) => id !== socketId);
  room.playerCount = room.players.length;

  console.log(
    `Player ${socketId} removed from room ${roomId}. Remaining players: ${room.playerCount}`
  );

  // Delete room if empty
  if (room.playerCount === 0) {
    gameRooms.delete(roomId);
    console.log(`Room ${roomId} deleted (empty)`);
    return null;
  }

  return room;
};

const getPlayerRoom = (socketId) => {
  for (const [roomId, room] of gameRooms.entries()) {
    if (room.players.includes(socketId)) {
      return room;
    }
  }
  return null;
};

const getRoomInfo = (room) => {
  if (!room) {
    console.log("❌ [DEBUG] getRoomInfo: room is null/undefined");
    return null;
  }

  const result = {
    roomId: room.id,
    players: room.players,
    playerCount: room.playerCount,
    playerRoles: room.playerRoles,
    currentTurn: room.currentTurn,
    gameBoard: room.gameBoard,
    gameStarted: room.gameStarted,
    isGameReady: room.playerCount === 2,
  };
  return result;
};

io.on("connection", (socket) => {
  console.log(`🔌 User Connected: ${socket.id}`);

  // Create a new game room
  socket.on("create_room", () => {
    const roomId = uuidv4();
    console.log(`🎮 Creating room: ${roomId} for socket: ${socket.id}`);

    // Remove player from any existing rooms first
    const existingRoom = getPlayerRoom(socket.id);
    if (existingRoom) {
      socket.leave(existingRoom.id);
      removePlayerFromRoom(existingRoom.id, socket.id);
    }

    // Create new room and join
    const room = createRoom(roomId, socket.id);
    socket.join(roomId);

    const roomInfo = getRoomInfo(room);

    // Notify creator
    socket.emit("room_created", roomId);
    socket.emit("room_joined", roomInfo);

    console.log(`✅ Room created successfully: ${roomId}`);
  });

  // Join existing game room
  socket.on("join_room", (roomId) => {
    console.log(`🚪 User ${socket.id} trying to join room: ${roomId}`);

    if (!roomId || typeof roomId !== "string") {
      socket.emit("room_join_error", { error: "Invalid room ID" });
      return;
    }

    // Remove player from any existing rooms first
    const existingRoom = getPlayerRoom(socket.id);
    if (existingRoom) {
      socket.leave(existingRoom.id);
      removePlayerFromRoom(existingRoom.id, socket.id);
    }

    // Check if room exists
    let room = gameRooms.get(roomId);

    // If room doesn't exist, create it (auto-create behavior)
    if (!room) {
      console.log(
        `🔧 [DEBUG] Auto-creating room ${roomId} for socket ${socket.id}`
      );
      room = createRoom(roomId, socket.id);
      socket.join(roomId);

      const roomInfo = getRoomInfo(room);
      socket.emit("room_joined", roomInfo);
      console.log(`✅ Auto-created and joined room: ${roomId}`);
      return;
    }

    // Try to add player to existing room
    console.log(
      `🔧 [DEBUG] Adding player ${socket.id} to existing room ${roomId}`
    );
    const updatedRoom = addPlayerToRoom(roomId, socket.id);
    console.log(`🔧 [DEBUG] addPlayerToRoom result:`, updatedRoom);

    if (!updatedRoom) {
      socket.emit("room_join_error", {
        error: "Room is full. Please choose another room to play",
      });
      return;
    }

    // Join socket.io room
    socket.join(roomId);

    const roomInfo = getRoomInfo(updatedRoom);
    console.log(`🔧 [DEBUG] Emitting room_joined to joining player:`, roomInfo);

    // Notify the joining player
    socket.emit("room_joined", roomInfo);

    // Notify other players in the room
    socket.to(roomId).emit("player_joined", {
      ...roomInfo,
      newPlayerId: socket.id,
    });

    console.log(
      `✅ Player joined room: ${roomId}. Players: ${updatedRoom.playerCount}/2`
    );

    // If room is now full, notify all players that game can start
    if (updatedRoom.playerCount === 2) {
      console.log(`🎮 Room ${roomId} is full! Game ready to start.`);
      io.to(roomId).emit("room_full", roomInfo);
    }
  });

  // Handle game moves
  socket.on("game_move", (moveData) => {
    const room = getPlayerRoom(socket.id);
    if (!room) {
      console.error(`❌ No room found for socket: ${socket.id}`);
      socket.emit("error", { message: "You are not in a game room" });
      return;
    }

    // Validate move data
    if (!moveData || typeof moveData.index !== "number" || !moveData.turn) {
      console.error("❌ Invalid move data:", moveData);
      socket.emit("error", { message: "Invalid move data" });
      return;
    }

    // Check if game has started
    if (!room.gameStarted) {
      console.error("❌ Game has not started yet");
      socket.emit("error", { message: "Game has not started yet" });
      return;
    }

    // Validate it's the player's turn
    const playerRole = room.playerRoles[socket.id];
    if (playerRole !== room.currentTurn) {
      console.error(
        `❌ Not player's turn. Current turn: ${room.currentTurn}, Player role: ${playerRole}`
      );
      socket.emit("error", { message: "Not your turn" });
      return;
    }

    // Validate the move matches the player's role
    if (moveData.turn !== playerRole) {
      console.error(
        `❌ Move doesn't match player role. Expected: ${playerRole}, Got: ${moveData.turn}`
      );
      socket.emit("error", { message: "Invalid move for your role" });
      return;
    }

    // Validate board position is empty
    if (room.gameBoard[moveData.index] !== "") {
      console.error(`❌ Position ${moveData.index} already occupied`);
      socket.emit("error", { message: "Position already occupied" });
      return;
    }

    // Update game state
    room.gameBoard[moveData.index] = moveData.turn;
    room.currentTurn = room.currentTurn === "X" ? "O" : "X";

    console.log(`✅ Valid move in room ${room.id}:`, moveData);
    console.log(`🔄 Turn switched to: ${room.currentTurn}`);

    // Broadcast move to all players in the room (including sender for confirmation)
    io.to(room.id).emit("on_game_move", {
      ...moveData,
      currentTurn: room.currentTurn,
      gameBoard: room.gameBoard,
    });
  });

  // Handle player leaving room
  socket.on("leave_room", (roomId) => {
    console.log(`🚪 Player ${socket.id} leaving room: ${roomId}`);

    if (!roomId) {
      const room = getPlayerRoom(socket.id);
      if (room) roomId = room.id;
    }

    if (!roomId) {
      console.log(`❌ No room to leave for socket: ${socket.id}`);
      return;
    }

    // Leave socket.io room
    socket.leave(roomId);

    // Update game room state
    const updatedRoom = removePlayerFromRoom(roomId, socket.id);

    if (updatedRoom) {
      // Notify remaining players
      const roomInfo = getRoomInfo(updatedRoom);
      socket.to(roomId).emit("player_left", {
        ...roomInfo,
        leftPlayerId: socket.id,
      });
    }

    // Notify the leaving player
    socket.emit("player_left", {
      roomId: roomId,
      players: [],
      playerCount: 0,
      leftPlayerId: socket.id,
    });

    console.log(`✅ Player ${socket.id} left room ${roomId}`);
  });

  // Handle disconnection
  socket.on("disconnect", (reason) => {
    console.log(`🔌 User disconnected: ${socket.id}, reason: ${reason}`);

    // Clean up player from any rooms
    const room = getPlayerRoom(socket.id);
    if (room) {
      const updatedRoom = removePlayerFromRoom(room.id, socket.id);

      if (updatedRoom) {
        // Notify remaining players
        const roomInfo = getRoomInfo(updatedRoom);
        socket.to(room.id).emit("player_left", {
          ...roomInfo,
          leftPlayerId: socket.id,
        });
      }

      console.log(`🧹 Cleaned up disconnected player from room ${room.id}`);
    }
  });
});

server.listen(PORT, () => {
  console.log(`🚀 Server is running on port ${PORT}`);
});
