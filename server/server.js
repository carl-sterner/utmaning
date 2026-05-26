const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");
const { SHIPS, createEmptyBoard, validateAndPlaceShips, processShot, checkWin } = require("./game");

const app = express();
const httpServer = http.createServer(app);
const io = new Server(httpServer);

app.use(express.static(path.join(__dirname, "../client")));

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
            state: "waiting",
            boards: {},
            shots: {},
            shipsPlaced: {},
            currentTurn: null,
        };

        socket.join(roomName);
        socket.data.room = roomName;
        socket.data.name = playerName;

        socket.emit("joined_room", { roomName, players: [playerName], isHost: true });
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
        socket.emit("joined_room", { roomName, players: playerNames, isHost: false });
        socket.to(roomName).emit("opponent_joined", { name: playerName });
        io.emit("room_list", getRoomList());
        console.log(`${playerName} joined room "${roomName}"`);

        // båda spelare är med, starta placeringsfasen
        if (room.players.length === 2) {
            room.state = "placing";
            io.to(roomName).emit("start_placing", { ships: SHIPS });
        }
    });

    socket.on("place_ships", (shipsData) => {
        const roomName = socket.data.room;
        const room = rooms[roomName];
        if (!room || room.state !== "placing") return;

        const board = validateAndPlaceShips(shipsData);
        if (!board) {
            socket.emit("error_msg", "Ogiltig skeppsplacering.");
            return;
        }

        room.boards[socket.id] = board;
        room.shots[socket.id] = createEmptyBoard();
        room.shipsPlaced[socket.id] = true;
        socket.emit("placement_ok");

        if (Object.keys(room.shipsPlaced).length === 2) {
            room.state = "playing";
            room.currentTurn = room.players[0];
            for (const pid of room.players) {
                io.to(pid).emit("game_start", { yourTurn: pid === room.currentTurn });
            }
        }
    });

    socket.on("shoot", ({ r, c }) => {
        const roomName = socket.data.room;
        const room = rooms[roomName];
        if (!room || room.state !== "playing") return;
        if (room.currentTurn !== socket.id) return;

        const opponentId = room.players.find((id) => id !== socket.id);
        const hit = processShot(room.boards[opponentId], room.shots[opponentId], r, c);
        if (hit === null) return;

        if (hit && checkWin(room.boards[opponentId], room.shots[opponentId])) {
            room.state = "over";
            io.to(socket.id).emit("game_over", { won: true });
            io.to(opponentId).emit("game_over", { won: false });
        } else {
            room.currentTurn = opponentId;
            io.to(socket.id).emit("shot_result", { r, c, hit, yourShot: true, yourTurn: false });
            io.to(opponentId).emit("shot_result", { r, c, hit, yourShot: false, yourTurn: true });
        }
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
