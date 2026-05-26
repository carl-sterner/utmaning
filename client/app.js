const socket = io();

const BOARD_SIZE = 10;

// spelstatus
let horizontal = true;
let shipIndex = 0;
let placedShips = [];
let shipList = [];
let myTurn = false;
let gameActive = false;

// dom-element
const lobbyDiv = document.getElementById("lobby");
const waitingDiv = document.getElementById("waiting-room");
const placementDiv = document.getElementById("placement-screen");
const gameDiv = document.getElementById("game-screen");
const endDiv = document.getElementById("end-screen");

const playerNameInput = document.getElementById("player-name");
const roomNameInput = document.getElementById("room-name-input");
const roomListEl = document.getElementById("room-list");
const errorMsg = document.getElementById("error-msg");
const roomTitle = document.getElementById("room-title");
const waitingStatus = document.getElementById("waiting-status");
const playerListEl = document.getElementById("player-list");

const orientationBtn = document.getElementById("orientation-btn");
const currentShipNameEl = document.getElementById("current-ship-name");
const ownGridPlaceEl = document.getElementById("own-grid-place");
const readyBtn = document.getElementById("ready-btn");
const waitingOpponentMsg = document.getElementById("waiting-opponent-msg");
const placeStatus = document.getElementById("place-status");
const turnStatus = document.getElementById("turn-status");
const ownGridEl = document.getElementById("own-grid");
const enemyGridEl = document.getElementById("enemy-grid");
const resultText = document.getElementById("result-text");

document.getElementById("create-btn").addEventListener("click", createRoom);
document
    .getElementById("refresh-btn")
    .addEventListener("click", () => socket.emit("get_rooms"));
document
    .getElementById("leave-btn")
    .addEventListener("click", () => location.reload());
document
    .getElementById("play-again-btn")
    .addEventListener("click", () => location.reload());
roomNameInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") createRoom();
});

orientationBtn.addEventListener("click", () => {
    horizontal = !horizontal;
    orientationBtn.textContent = horizontal ? "Horisontell" : "Vertikal";
});

readyBtn.addEventListener("click", () => {
    socket.emit("place_ships", placedShips);
    readyBtn.classList.add("hidden");
    waitingOpponentMsg.classList.remove("hidden");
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

function showScreen(id) {
    for (const el of [lobbyDiv, waitingDiv, placementDiv, gameDiv, endDiv]) {
        el.classList.add("hidden");
    }
    document.getElementById(id).classList.remove("hidden");
}

function showWaitingRoom(roomName, players) {
    showScreen("waiting-room");
    roomTitle.textContent = `Rum: "${roomName}"`;
    updatePlayerList(players);
    waitingStatus.textContent =
        players.length < 2
            ? "Väntar på motståndare..."
            : "Båda spelare är med!";
}

function updatePlayerList(players) {
    playerListEl.innerHTML = "";
    for (const name of players) {
        const li = document.createElement("li");
        li.textContent = name;
        playerListEl.appendChild(li);
    }
}

function createGrid(clickHandler) {
    const table = document.createElement("table");
    table.className = "grid";
    for (let r = 0; r < BOARD_SIZE; r++) {
        const tr = document.createElement("tr");
        for (let c = 0; c < BOARD_SIZE; c++) {
            const td = document.createElement("td");
            td.dataset.r = r;
            td.dataset.c = c;
            if (clickHandler)
                td.addEventListener("click", () => clickHandler(r, c));
            tr.appendChild(td);
        }
        table.appendChild(tr);
    }
    return table;
}

function getCell(grid, r, c) {
    return grid.querySelector(`td[data-r="${r}"][data-c="${c}"]`);
}

// placering---

let placementGrid = null;

function startPlacement(ships) {
    shipList = ships;
    shipIndex = 0;
    placedShips = [];
    showScreen("placement-screen");
    placementGrid = createGrid(handlePlacementClick);
    ownGridPlaceEl.innerHTML = "";
    ownGridPlaceEl.appendChild(placementGrid);
    updatePlacementUI();
}

function updatePlacementUI() {
    if (shipIndex < shipList.length) {
        currentShipNameEl.textContent = `${shipList[shipIndex].name} (${shipList[shipIndex].size} rutor)`;
        placeStatus.textContent = `Skepp ${shipIndex + 1} av ${shipList.length}`;
    }
}

function handlePlacementClick(r, c) {
    if (shipIndex >= shipList.length) return;
    const size = shipList[shipIndex].size;

    const cells = [];
    for (let i = 0; i < size; i++) {
        const nr = horizontal ? r : r + i;
        const nc = horizontal ? c + i : c;
        if (nr >= BOARD_SIZE || nc >= BOARD_SIZE) return;
        const td = getCell(placementGrid, nr, nc);
        if (td.classList.contains("ship")) return;
        cells.push([nr, nc, td]);
    }

    for (const [, , td] of cells) td.classList.add("ship");
    placedShips.push({ r, c, horizontal });
    shipIndex++;

    if (shipIndex >= shipList.length) {
        placeStatus.textContent = "Alla skepp placerade!";
        currentShipNameEl.textContent = "";
        readyBtn.classList.remove("hidden");
    } else {
        updatePlacementUI();
    }
}

// spelet---

let ownGrid = null;
let enemyGrid = null;

function startGame(yourTurn) {
    myTurn = yourTurn;
    gameActive = true;
    showScreen("game-screen");

    ownGrid = createGrid(null);
    ownGridEl.innerHTML = "";
    ownGridEl.appendChild(ownGrid);

    // markera egna skepp
    for (let i = 0; i < placedShips.length; i++) {
        const { r, c, horizontal: h } = placedShips[i];
        const size = shipList[i].size;
        for (let j = 0; j < size; j++) {
            const nr = h ? r : r + j;
            const nc = h ? c + j : c;
            getCell(ownGrid, nr, nc).classList.add("ship");
        }
    }

    enemyGrid = createGrid(handleShot);
    enemyGridEl.innerHTML = "";
    enemyGridEl.appendChild(enemyGrid);

    updateTurnStatus();
}

function updateTurnStatus() {
    if (myTurn) {
        turnStatus.textContent = "Din tur! Klicka på motståndarens bräde.";
        turnStatus.className = "your-turn";
    } else {
        turnStatus.textContent = "Motståndarens tur...";
        turnStatus.className = "";
    }
}

function handleShot(r, c) {
    if (!myTurn || !gameActive) return;
    const td = getCell(enemyGrid, r, c);
    if (td.classList.contains("hit") || td.classList.contains("miss")) return;
    socket.emit("shoot", { r, c });
    myTurn = false;
    updateTurnStatus();
}

// socket---

socket.on("connect", () => socket.emit("get_rooms"));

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
    waitingStatus.textContent = "Båda spelare är med!";
});

socket.on("opponent_left", () => {
    if (gameActive) {
        showScreen("end-screen");
        resultText.textContent = "Motståndaren kopplade från. Du vann!";
    } else {
        if (playerListEl.children.length > 1)
            playerListEl.removeChild(playerListEl.lastChild);
        waitingStatus.textContent = "Motståndaren lämnade. Väntar...";
    }
});

socket.on("start_placing", ({ ships }) => startPlacement(ships));

socket.on("game_start", ({ yourTurn }) => startGame(yourTurn));

socket.on("shot_result", ({ r, c, hit, yourShot, yourTurn }) => {
    myTurn = yourTurn;
    const grid = yourShot ? enemyGrid : ownGrid;
    const td = getCell(grid, r, c);
    td.classList.add(hit ? "hit" : "miss");
    td.textContent = hit ? "X" : "·";
    updateTurnStatus();
});

socket.on("game_over", ({ won }) => {
    gameActive = false;
    showScreen("end-screen");
    resultText.textContent = won ? "Du vann!" : "Du förlorade...";
});

socket.on("error_msg", (msg) => showError(msg));
