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

module.exports = { BOARD_SIZE, SHIPS, createEmptyBoard };
