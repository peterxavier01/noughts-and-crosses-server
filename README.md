# 🚀 TicTacToe 2.0 - Backend Server

A robust Node.js backend server providing real-time multiplayer functionality for the TicTacToe game using Socket.IO and Express.

## 🌟 Features

### 🔌 Real-time Communication

- **WebSocket Support** - Socket.IO for instant game updates
- **Room Management** - Create and join game rooms with unique IDs
- **Player Synchronization** - Real-time player connection status
- **Turn-based Validation** - Server-side move validation and turn management

### 🎮 Game Management

- **Room Lifecycle** - Automatic room creation, joining, and cleanup
- **Player Roles** - Automatic X/O assignment (first player = X, second = O)
- **Game State Tracking** - Server maintains authoritative game state
- **Move Validation** - Prevents invalid moves and ensures fair play

### 🛡️ Security & Validation

- **CORS Configuration** - Secure cross-origin resource sharing
- **Input Validation** - Comprehensive move and room data validation
- **Error Handling** - Robust error responses and edge case management
- **Connection Management** - Automatic cleanup on player disconnect

## 🏗️ Architecture

### Room Management System

```javascript
gameRooms = Map {
  "room-uuid": {
    id: "room-uuid",
    players: ["socket-id-1", "socket-id-2"],
    playerRoles: {
      "socket-id-1": "X",
      "socket-id-2": "O"
    },
    currentTurn: "X",
    gameBoard: Array(9).fill(""),
    gameStarted: true,
    playerCount: 2,
    createdAt: Date
  }
}
```

### Event System

- **`create_room`** - Creates new room with UUID
- **`join_room`** - Joins existing room or auto-creates
- **`leave_room`** - Leaves room with proper cleanup
- **`game_move`** - Validates and broadcasts player moves
- **`disconnect`** - Handles unexpected disconnections

## 🚀 Getting Started

### Prerequisites

- Node.js (v18 or higher)
- npm or pnpm

### Installation

1. **Navigate to server directory**

   ```bash
   cd TicTacToe\ 2.0/server
   ```

2. **Install dependencies**

   ```bash
   npm install
   # or
   pnpm install
   ```

3. **Set up environment variables**
   Create a `.env` file:

   ```env
   PORT=3001
   CLIENT_URL=http://localhost:5173
   NODE_ENV=development
   ```

4. **Start the server**

   ```bash
   # Development with auto-restart
   npm run dev

   # Production
   npm start
   ```

5. **Verify server is running**
   - Server starts on `http://localhost:3001`
   - Socket.IO endpoint available at `http://localhost:3001/socket.io/`

## 🔧 API Documentation

### Socket Events

#### Client → Server Events

##### `create_room`

Creates a new game room with a unique UUID.

```javascript
socket.emit("create_room");
```

**Response**: `room_created` + `room_joined` events

##### `join_room`

Joins an existing room or auto-creates if it doesn't exist.

```javascript
socket.emit("join_room", roomId);
```

**Parameters**:

- `roomId` (string) - The room ID to join

**Response**: `room_joined` or `room_join_error` event

##### `leave_room`

Leaves the current room.

```javascript
socket.emit("leave_room", roomId);
```

**Parameters**:

- `roomId` (string) - The room ID to leave

**Response**: `player_left` event to all room members

##### `game_move`

Makes a game move (with server-side validation).

```javascript
socket.emit("game_move", {
  index: 4, // Board position (0-8)
  turn: "X", // Player's mark
});
```

**Validation**:

- Checks if it's the player's turn
- Validates move matches player's role
- Ensures board position is empty
- Confirms game has started

**Response**: `on_game_move` event to all players or `error` event

#### Server → Client Events

##### `room_created`

Sent when a room is successfully created.

```javascript
socket.on("room_created", (roomId) => {
  console.log("Room created:", roomId);
});
```

##### `room_joined`

Sent when successfully joining a room.

```javascript
socket.on("room_joined", (roomInfo) => {
  console.log("Joined room:", roomInfo);
});
```

**roomInfo structure**:

```javascript
{
  roomId: "uuid",
  players: ["socket-id-1"],
  playerCount: 1,
  playerRoles: { "socket-id-1": "X" },
  currentTurn: "X",
  gameBoard: Array(9).fill(""),
  gameStarted: false,
  isGameReady: false
}
```

##### `player_joined`

Sent to existing players when someone joins.

```javascript
socket.on("player_joined", (roomInfo) => {
  console.log("Player joined:", roomInfo);
});
```

##### `player_left`

Sent when a player leaves the room.

```javascript
socket.on("player_left", (data) => {
  console.log("Player left:", data);
});
```

##### `on_game_move`

Broadcasts validated moves to all players.

```javascript
socket.on("on_game_move", (moveData) => {
  console.log("Game move:", moveData);
});
```

**moveData structure**:

```javascript
{
  index: 4,
  turn: "X",
  currentTurn: "O",
  gameBoard: Array(9)
}
```

##### `room_join_error`

Sent when room joining fails.

```javascript
socket.on("room_join_error", (error) => {
  console.error("Join error:", error.error);
});
```

##### `error`

Sent for general game errors.

```javascript
socket.on("error", (error) => {
  console.error("Game error:", error.message);
});
```

## 📁 Project Structure

```
server/
├── index.js               # Main server file
├── package.json          # Dependencies and scripts
├── .env.example          # Environment template
├── docs/
│   └── CRITICAL_FIXES.md # Technical documentation
└── README.md             # This file
```

## 🔧 Configuration

### Environment Variables

```env
# Server Configuration
PORT=3001                    # Server port
NODE_ENV=development        # Environment mode

# CORS Configuration
CLIENT_URL=http://localhost:5173  # Frontend URL for CORS
```

### CORS Settings

The server is configured to accept connections from the frontend client:

```javascript
cors: {
  origin: process.env.CLIENT_URL || "http://localhost:5173",
  methods: ["GET", "POST"],
  credentials: true
}
```

## 🛠️ Available Scripts

- `npm start` - Start production server
- `npm run dev` - Start development server with auto-restart
- `npm run lint` - Run code linting (if configured)

## 🔍 Game Flow Logic

### Room Creation Flow

1. Client emits `create_room`
2. Server generates UUID using `uuid.v4()`
3. Creates room with creator as Player X
4. Emits `room_created` and `room_joined` to creator

### Player Joining Flow

1. Client emits `join_room` with roomId
2. Server validates room exists and isn't full
3. Adds player as Player O if room has space
4. Sets `gameStarted: true` when room becomes full
5. Emits `room_joined` to joining player
6. Emits `player_joined` to existing players

### Game Move Flow

1. Client emits `game_move` with index and turn
2. Server validates:
   - Player's turn matches current turn
   - Move matches player's assigned role
   - Board position is empty
   - Game has started
3. Updates server game state
4. Switches turn to next player
5. Broadcasts `on_game_move` to all players

### Player Leave Flow

1. Client emits `leave_room` or disconnects
2. Server removes player from room
3. Notifies remaining players via `player_left`
4. Cleans up empty rooms automatically

## 🐛 Error Handling

### Common Error Responses

#### Room Full

```javascript
{
  error: "Room is full. Please choose another room to play";
}
```

#### Invalid Move

```javascript
{
  message: "Not your turn";
}
```

#### Game Not Started

```javascript
{
  message: "Game has not started yet";
}
```

#### Invalid Data

```javascript
{
  message: "Invalid move data";
}
```

## 📊 Logging

The server provides comprehensive logging for debugging:

- Room creation and destruction
- Player join/leave events
- Move validation results
- Error conditions
- Connection status changes

Example log output:

```
🏠 User Connected: abc123
✅ Room room-uuid created by abc123 (assigned X)
🔄 Player def456 added to room room-uuid (assigned O). Total players: 2
✅ Valid move in room room-uuid: {index: 4, turn: "X"}
🎯 Turn switched to: O
```

## 🚀 Deployment

### Production Setup

1. **Environment Configuration**

   ```env
   NODE_ENV=production
   PORT=3001
   CLIENT_URL=https://your-frontend-domain.com
   ```

2. **Process Management**

   ```bash
   # Using PM2
   npm install -g pm2
   pm2 start index.js --name "tictactoe-server"

   # Using nodemon for development
   npm install -g nodemon
   nodemon index.js
   ```

3. **Reverse Proxy (Nginx)**
   ```nginx
   location /socket.io/ {
     proxy_pass http://localhost:3001;
     proxy_http_version 1.1;
     proxy_set_header Upgrade $http_upgrade;
     proxy_set_header Connection "upgrade";
     proxy_set_header Host $host;
   }
   ```

### Docker Support

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3001
CMD ["npm", "start"]
```

## 🧪 Testing

### Manual Testing

1. Start the server
2. Connect multiple clients
3. Test room creation and joining
4. Validate turn-based gameplay
5. Test disconnection scenarios

### Using Socket.IO Client for Testing

```javascript
const io = require("socket.io-client");
const client = io("http://localhost:3001");

client.emit("create_room");
client.on("room_created", (roomId) => {
  console.log("Room created:", roomId);
});
```

## 🔧 Troubleshooting

### Common Issues

1. **Port Already in Use**

   ```bash
   Error: listen EADDRINUSE :::3001
   ```

   **Solution**: Change PORT in .env or kill existing process

2. **CORS Errors**

   ```
   Access-Control-Allow-Origin error
   ```

   **Solution**: Update CLIENT_URL in .env to match frontend URL

3. **Socket Connection Failed**
   ```
   WebSocket connection failed
   ```
   **Solution**: Ensure server is running and firewall allows connections

### Debug Tips

- Enable Socket.IO debug mode: `DEBUG=socket.io:* npm start`
- Check server logs for detailed error information
- Use browser dev tools to monitor WebSocket connections
- Verify environment variables are loaded correctly

## 📄 Dependencies

### Production Dependencies

- **express** - Web framework
- **socket.io** - Real-time communication
- **cors** - Cross-origin resource sharing
- **uuid** - Unique identifier generation
- **dotenv** - Environment variable management

### Development Dependencies

- **nodemon** - Development auto-restart (optional)

## 📞 Support

For technical issues:

- Check the [Critical Fixes Documentation](./docs/CRITICAL_FIXES.md)
- Review server logs for error details
- Ensure all environment variables are configured
- Verify client-server version compatibility

---

Built with 💪 using Node.js, Express, and Socket.IO for reliable real-time multiplayer gaming.
