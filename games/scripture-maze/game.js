const MAZE_WIDTH = 21;
const MAZE_HEIGHT = 15;
const STARTING_HP = 5;
const directions = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
const keys = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const overlay = document.getElementById('overlay');
const notice = document.getElementById('notice');
const startButton = document.getElementById('start');
const bible = document.getElementById('bible');
const bom = document.getElementById('bom');
const restart = document.getElementById('restart');
const arrows = Array.from(document.querySelectorAll('[data-direction]'));

// Generate maze function
function generateMaze() {
    // Initialize maze with all walls
    const maze = Array(MAZE_HEIGHT).fill().map(() => Array(MAZE_WIDTH).fill(1));

    function carvePath(x, y) {
        maze[y][x] = 0;

        // Directions: right, down, left, up
        const directions = [[0, 2], [2, 0], [0, -2], [-2, 0]];
        shuffleArray(directions);

        for (const [dx, dy] of directions) {
            const newX = x + dx;
            const newY = y + dy;

            if (newX >= 0 && newX < MAZE_WIDTH && newY >= 0 && newY < MAZE_HEIGHT && maze[newY][newX] === 1) {
                maze[y + Math.floor(dy/2)][x + Math.floor(dx/2)] = 0;
                carvePath(newX, newY);
            }
        }
    }

    // Start carving from position (1,1)
    carvePath(1, 1);

    // Randomly assign wall types (1 or 2)
    for (let y = 0; y < MAZE_HEIGHT; y++) {
        for (let x = 0; x < MAZE_WIDTH; x++) {
            if (maze[y][x] === 1) {
                maze[y][x] = Math.random() < 0.5 ? 1 : 2;
            }
        }
    }

    // Set start and end points
    maze[1][1] = 3;  // Start
    maze[MAZE_HEIGHT-2][MAZE_WIDTH-2] = 4;  // End

    return maze;
}

// Helper function to shuffle array
function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

// Check if player can move to new position
function canMove(newPos, maze) {
    if (newPos[0] < 0 || newPos[0] >= maze.length ||
        newPos[1] < 0 || newPos[1] >= maze[0].length) {
        return false;
    }

    const cell = maze[newPos[0]][newPos[1]];
    return cell !== 1 && cell !== 2;
}


let maze = generateMaze();
let position = [1, 1];
let hp = STARTING_HP;
let phase = 'ready';
let bibleOn = false;
let bomOn = false;

function draw() {
    const { width, height } = canvas.getBoundingClientRect();
    const scale = window.devicePixelRatio || 1;
    const pixelsWide = Math.round(width * scale);
    const pixelsHigh = Math.round(height * scale);
    if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
        canvas.width = pixelsWide;
        canvas.height = pixelsHigh;
    }
    const cellWidth = canvas.width / MAZE_WIDTH;
    const cellHeight = canvas.height / MAZE_HEIGHT;
    ctx.fillStyle = '#23373d';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let row = 0; row < MAZE_HEIGHT; row++) {
        for (let col = 0; col < MAZE_WIDTH; col++) {
            const cell = maze[row][col];
            const x = Math.round(col * cellWidth);
            const y = Math.round(row * cellHeight);
            const w = Math.round((col + 1) * cellWidth) - x;
            const h = Math.round((row + 1) * cellHeight) - y;
            const showPreview = phase === 'ready';
            let color = '#283e43';
            if (cell === 1 && (bibleOn || showPreview)) color = '#df806b';
            if (cell === 2 && (bomOn || showPreview)) color = '#82add8';
            if (cell === 3) color = '#3a927a';
            if (cell === 4) color = '#eac572';
            ctx.fillStyle = color;
            ctx.fillRect(x, y, Math.max(1, w - scale * .5), Math.max(1, h - scale * .5));
            if (cell === 4) {
                ctx.strokeStyle = '#564a2e';
                ctx.lineWidth = Math.max(1, scale);
                ctx.strokeRect(x + w * .22, y + h * .22, w * .56, h * .56);
            }
        }
    }
    ctx.fillStyle = '#fffaf0';
    ctx.strokeStyle = '#203035';
    ctx.lineWidth = Math.max(1, 1.4 * scale);
    ctx.beginPath();
    ctx.arc((position[1] + .5) * cellWidth, (position[0] + .5) * cellHeight,
        Math.min(cellWidth, cellHeight) * .34, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
}

function update() {
    document.getElementById('hp').textContent = hp + ' / ' + STARTING_HP;
    for (const [button, active] of [[bible, bibleOn], [bom, bomOn]]) {
        button.disabled = phase !== 'playing';
        button.setAttribute('aria-pressed', String(active));
        button.querySelector('small').textContent = active ? 'On' : 'Off';
    }
    for (const arrow of arrows) arrow.disabled = phase !== 'playing';
    restart.disabled = phase !== 'playing';
    overlay.hidden = phase === 'playing';
    draw();
}

function startMaze() {
    if (phase !== 'ready') maze = generateMaze();
    position = [1, 1];
    hp = STARTING_HP;
    bibleOn = false;
    bomOn = false;
    phase = 'playing';
    notice.textContent = '';
    update();
}

function finish(won) {
    phase = won ? 'won' : 'lost';
    document.getElementById('prompt-title').textContent = won ? 'You found Christ!' : 'Search, ponder and pray';
    document.getElementById('prompt-text').textContent = won
        ? 'You reached the gold square. How did the two books help you find the way?'
        : 'You can try a fresh maze. What could help you see the way ahead?';
    startButton.textContent = 'Play again';
    notice.textContent = won ? 'Goal reached.' : 'Game over.';
    update();
    startButton.focus({ preventScroll: true });
}

function move(direction) {
    if (phase !== 'playing') return;
    const [dr, dc] = directions[direction];
    const next = [position[0] + dr, position[1] + dc];
    if (!canMove(next, maze)) {
        hp--;
        if (hp === 0) {
            finish(false);
            return;
        }
        notice.textContent = 'Wall hit. ' + hp + (hp === 1 ? ' hit point left.' : ' hit points left.');
    } else {
        position = next;
        if (maze[next[0]][next[1]] === 4) {
            finish(true);
            return;
        }
        notice.textContent = '';
    }
    update();
}

function toggleBook(button) {
    if (phase !== 'playing') return;
    if (button === bible) bibleOn = !bibleOn;
    else bomOn = !bomOn;
    update();
}

startButton.addEventListener('click', startMaze);
restart.addEventListener('click', startMaze);
bible.addEventListener('click', () => toggleBook(bible));
bom.addEventListener('click', () => toggleBook(bom));
for (const arrow of arrows) {
    arrow.addEventListener('click', () => move(arrow.dataset.direction));
}

document.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.key === 'Tab') return;
    const key = event.key.toLowerCase();
    if (phase === 'ready' && (keys[event.key] || ['r', 'b', 'm', ' ', 'enter'].includes(key))) {
        event.preventDefault();
        startMaze();
    } else if (key === 'r' && !event.repeat) {
        event.preventDefault();
        startMaze();
    } else if (keys[event.key]) {
        event.preventDefault();
        move(keys[event.key]);
    } else if ((key === 'b' || key === 'm') && !event.repeat) {
        event.preventDefault();
        toggleBook(key === 'b' ? bible : bom);
    }
});

window.addEventListener('resize', draw);
new ResizeObserver(draw).observe(canvas);
update();
