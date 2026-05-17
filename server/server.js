const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const httpServer = http.createServer(app);
const io = new Server(httpServer);

app.use(express.static(path.join(__dirname, "../client")));

// rooms[name] = { players: [socketId, ...], names: { socketId: playerName } }
const rooms = {};

function getRoomList() {
    return Object.entries(rooms).map(([name, room]) => ({
        name,
        count: room.players.length,
    }));
}

io.on("connection", (socket) => {
    console.log("player connected:", socket.id);

    socket.on("get_rooms", () => {
        socket.emit("room_list", getRoomList());
    });

    socket.on("create_room", ({ roomName, playerName }) => {
        roomName = roomName.trim();
        playerName = playerName.trim() || "Spelare";

        if (!roomName) {
            socket.emit("error_msg", "Ange ett namn på rummet.");
            return;
        }
        if (rooms[roomName]) {
            socket.emit("error_msg", "Det finns redan ett rum med det namnet.");
            return;
        }

        rooms[roomName] = {
            players: [socket.id],
            names: { [socket.id]: playerName },
        };

        socket.join(roomName);
        socket.data.room = roomName;
        socket.data.name = playerName;

        socket.emit("joined_room", {
            roomName,
            players: [playerName],
            isHost: true,
        });
        io.emit("room_list", getRoomList());

        console.log(`${playerName} created room "${roomName}"`);
    });

    socket.on("join_room", ({ roomName, playerName }) => {
        playerName = playerName.trim() || "Spelare";
        const room = rooms[roomName];

        if (!room) {
            socket.emit("error_msg", "Rummet hittades inte.");
            return;
        }
        if (room.players.length >= 2) {
            socket.emit("error_msg", "Rummet är fullt.");
            return;
        }

        room.players.push(socket.id);
        room.names[socket.id] = playerName;

        socket.join(roomName);
        socket.data.room = roomName;
        socket.data.name = playerName;

        const playerNames = room.players.map((id) => room.names[id]);

        socket.emit("joined_room", {
            roomName,
            players: playerNames,
            isHost: false,
        });
        socket.to(roomName).emit("opponent_joined", { name: playerName });
        io.emit("room_list", getRoomList());

        console.log(`${playerName} joined room "${roomName}"`);
    });

    socket.on("disconnect", () => {
        const roomName = socket.data.room;
        if (!roomName || !rooms[roomName]) return;

        const room = rooms[roomName];
        room.players = room.players.filter((id) => id !== socket.id);
        delete room.names[socket.id];

        if (room.players.length === 0) {
            delete rooms[roomName];
        } else {
            socket.to(roomName).emit("opponent_left");
        }

        io.emit("room_list", getRoomList());
        console.log(`${socket.data.name} disconnected from "${roomName}"`);
    });
});

const PORT = 3001;
httpServer.listen(PORT, () => {
    console.log(`Server started on http://localhost:${PORT}`);
});
