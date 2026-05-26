const BOARD_SIZE = 10;

const SHIPS = [
    { name: "Hangarfartyg", size: 5 },
    { name: "Slagskepp", size: 4 },
    { name: "Kryssare", size: 3 },
    { name: "Ubåt", size: 3 },
    { name: "Jagare", size: 2 },
];

function createEmptyBoard() {
    const board = [];
    for (let r = 0; r < BOARD_SIZE; r++) {
        board.push(new Array(BOARD_SIZE).fill(null));
    }
    return board;
}

// kollar om skeppsplaceringen är giltig och returnerar brädet
function validateAndPlaceShips(shipsData) {
    const board = createEmptyBoard();
    if (shipsData.length !== SHIPS.length) return null;

    for (let i = 0; i < shipsData.length; i++) {
        const { r, c, horizontal } = shipsData[i];
        const size = SHIPS[i].size;
        const name = SHIPS[i].name;

        const cells = [];
        for (let j = 0; j < size; j++) {
            const nr = horizontal ? r : r + j;
            const nc = horizontal ? c + j : c;
            if (nr >= BOARD_SIZE || nc >= BOARD_SIZE) return null;
            if (board[nr][nc] !== null) return null;
            cells.push([nr, nc]);
        }
        for (const [nr, nc] of cells) {
            board[nr][nc] = name;
        }
    }
    return board;
}

function processShot(board, shots, r, c) {
    if (r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE) return null;
    if (shots[r][c] !== null) return null;

    const hit = board[r][c] !== null;
    shots[r][c] = hit ? "hit" : "miss";
    return hit;
}

function checkWin(board, shots) {
    for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
            if (board[r][c] !== null && shots[r][c] !== "hit") return false;
        }
    }
    return true;
}

module.exports = { BOARD_SIZE, SHIPS, createEmptyBoard, validateAndPlaceShips, processShot, checkWin };
