const socket = io();

//samla element
const lobbyDiv = document.getElementById("lobby");
const waitingDiv = document.getElementById("waiting-room");
const playerNameInput = document.getElementById("player-name");
const roomNameInput = document.getElementById("room-name-input");
const roomListEl = document.getElementById("room-list");
const errorMsg = document.getElementById("error-msg");
const roomTitle = document.getElementById("room-title");
const waitingStatus = document.getElementById("waiting-status");
const playerListEl = document.getElementById("player-list");

document.getElementById("create-btn").addEventListener("click", createRoom);
document
    .getElementById("refresh-btn")
    .addEventListener("click", () => socket.emit("get_rooms"));
document
    .getElementById("leave-btn")
    .addEventListener("click", () => location.reload());

roomNameInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") createRoom();
});

function getPlayerName() {
    return playerNameInput.value.trim() || "Spelare";
}

function createRoom() {
    const roomName = roomNameInput.value.trim();
    if (!roomName) {
        showError("Ange ett namn på rummet.");
        return;
    }
    socket.emit("create_room", { roomName, playerName: getPlayerName() });
}

function joinRoom(roomName) {
    socket.emit("join_room", { roomName, playerName: getPlayerName() });
}

function showError(msg) {
    errorMsg.textContent = msg;
    errorMsg.classList.remove("hidden");
    setTimeout(() => errorMsg.classList.add("hidden"), 4000);
}

function showWaitingRoom(roomName, players) {
    lobbyDiv.classList.add("hidden");
    waitingDiv.classList.remove("hidden");

    roomTitle.textContent = `Rum: "${roomName}"`;
    updatePlayerList(players);

    if (players.length < 2) {
        waitingStatus.textContent = "Väntar på motståndare...";
    } else {
        waitingStatus.textContent = "Båda spelare är med! Spelet börjar snart.";
    }
}

function updatePlayerList(players) {
    playerListEl.innerHTML = "";
    for (const name of players) {
        const li = document.createElement("li");
        li.textContent = name;
        playerListEl.appendChild(li);
    }
}

// socket events
socket.on("connect", () => {
    socket.emit("get_rooms");
});

socket.on("room_list", (rooms) => {
    roomListEl.innerHTML = "";

    if (rooms.length === 0) {
        const li = document.createElement("li");
        li.className = "no-rooms";
        li.textContent = "Inga rum än...";
        roomListEl.appendChild(li);
        return;
    }

    for (const room of rooms) {
        const li = document.createElement("li");
        const isFull = room.count >= 2;

        const nameSpan = document.createElement("span");
        nameSpan.textContent = room.name;

        const countSpan = document.createElement("span");
        countSpan.className = "count";
        countSpan.textContent = `${room.count}/2`;
        if (isFull) li.classList.add("full");

        li.appendChild(nameSpan);
        li.appendChild(countSpan);

        if (!isFull) {
            const btn = document.createElement("button");
            btn.textContent = "Gå med";
            btn.addEventListener("click", () => joinRoom(room.name));
            li.appendChild(btn);
        }

        roomListEl.appendChild(li);
    }
});

socket.on("joined_room", ({ roomName, players }) => {
    showWaitingRoom(roomName, players);
});

socket.on("opponent_joined", ({ name }) => {
    const li = document.createElement("li");
    li.textContent = name;
    playerListEl.appendChild(li);
    waitingStatus.textContent = "Båda spelare är med! Spelet börjar snart";
});

socket.on("opponent_left", () => {
    // ta bort andra spelaren från listan om det finns
    if (playerListEl.children.length > 1) {
        playerListEl.removeChild(playerListEl.lastChild);
    }
    waitingStatus.textContent = "Motståndaren lämnade. Väntar...";
});

socket.on("error_msg", (msg) => {
    showError(msg);
});
