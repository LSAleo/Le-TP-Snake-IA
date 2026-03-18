let snake = document.getElementById("snake");
let gameContainer = document.getElementById("game-container");
let lastDirection = 'right';

// ─── Snake growth ──────────────────────────────────────────────────────────────
let tailLength = 0;
let posHistory = [];

// ─── Machine Learning ──────────────────────────────────────────────────────────
let trainingData = [];
const GRID_SIZE = 8; // 400px / 50px = 8
let neuralNetwork = null;
let iaEnabled = false;

const containerSize = [parseInt(gameContainer.style.width), parseInt(gameContainer.style.height)];
const snakeSize = 50;

setInterval(loopGame, 300);
startGame();

// ─── Jeu de base ───────────────────────────────────────────────────────────────

function startGame() {
    generateApple();
}

function resetSnake() {
    snake.style.left = "0px";
    snake.style.top = "0px";
    lastDirection = 'right';
    tailLength = 0;
    posHistory = [];
    document.querySelectorAll(".tail").forEach(t => t.remove());
}

function resetGame() {
    resetSnake();
    resetApple();
}

function resetApple() {
    const apples = document.getElementsByClassName("apple");
    for (let apple of apples) {
        gameContainer.removeChild(apple);
    }
    generateApple();
}

function loopGame() {
    // Sauvegarde la position AVANT de bouger
    posHistory.unshift({
        x: parseInt(snake.style.left || 0),
        y: parseInt(snake.style.top || 0)
    });
    if (posHistory.length > tailLength) posHistory.pop();

    // L'IA choisit la direction si activée
    if (iaEnabled && neuralNetwork) {
        const aiDirection = predictDirection();
        if (aiDirection) lastDirection = aiDirection;
    }

    moveSnake(lastDirection);
    updateTail();
    checkEatApple();
    if (collideWithWall()) GameOver();
}

document.addEventListener("keydown", function(event) {
    switch (event.key) {
        case "ArrowLeft":  saveDirection('left');  break;
        case "ArrowRight": saveDirection('right'); break;
        case "ArrowUp":    saveDirection('up');    break;
        case "ArrowDown":  saveDirection('down');  break;
    }
});

function saveDirection(event) {
    lastDirection = event;
}

function moveSnake(event) {
    collectData(event); // Collecte avant chaque mouvement

    if (event == 'left') {
        snake.style.left = (parseInt(snake.style.left || 0) - snakeSize) + "px";
    } else if (event == 'right') {
        snake.style.left = (parseInt(snake.style.left || 0) + snakeSize) + "px";
    } else if (event == 'up') {
        snake.style.top = (parseInt(snake.style.top || 0) - snakeSize) + "px";
    } else if (event == 'down') {
        snake.style.top = (parseInt(snake.style.top || 0) + snakeSize) + "px";
    }
}

function updateTail() {
    document.querySelectorAll(".tail").forEach(t => t.remove());
    posHistory.forEach(pos => {
        const seg = document.createElement("div");
        seg.classList.add("tail");
        seg.style.left = pos.x + "px";
        seg.style.top  = pos.y + "px";
        gameContainer.appendChild(seg);
    });
}

function collideWithWall() {
    const snakeRect = snake.getBoundingClientRect();
    const containerRect = gameContainer.getBoundingClientRect();
    return (
        snakeRect.left < containerRect.left ||
        snakeRect.right > containerRect.right ||
        snakeRect.top < containerRect.top ||
        snakeRect.bottom > containerRect.bottom
    );
}

function GameOver() {
    alert("Game Over!");
    resetGame();
}

function generateApple() {
    const apple = document.createElement("div");
    apple.classList.add("apple");
    apple.style.left = Math.floor(Math.random() * (containerSize[0] / snakeSize)) * snakeSize + "px";
    apple.style.top  = Math.floor(Math.random() * (containerSize[1] / snakeSize)) * snakeSize + "px";
    gameContainer.appendChild(apple);
}

function checkEatApple() {
    const snakeRect = snake.getBoundingClientRect();
    const apples = document.getElementsByClassName("apple");

    for (let apple of apples) {
        const appleRect = apple.getBoundingClientRect();
        if (
            snakeRect.left < appleRect.right && snakeRect.right > appleRect.left &&
            snakeRect.top < appleRect.bottom && snakeRect.bottom > appleRect.top
        ) {
            gameContainer.removeChild(apple);
            generateApple();
            tailLength++; // Le snake grandit
        }
    }
}

// ─── Machine Learning ──────────────────────────────────────────────────────────

function collectData(direction) {
    const data = {
        input: getGameStateMatrix(),
        output: getDirectionOutput(direction)
    };
    trainingData.push(data);
    updateDataCount();
}

function getGameStateMatrix() {
    const matrix = {};
    for (let row = 0; row < GRID_SIZE; row++) {
        for (let col = 0; col < GRID_SIZE; col++) {
            matrix[`cell_${row}_${col}`] = 0;
        }
    }

    getSnakeGridPositions().forEach(pos => {
        if (pos.row >= 0 && pos.row < GRID_SIZE && pos.col >= 0 && pos.col < GRID_SIZE) {
            matrix[`cell_${pos.row}_${pos.col}`] = 0.5;
        }
    });

    const applePos = getAppleGridPosition();
    if (applePos) matrix[`cell_${applePos.row}_${applePos.col}`] = 1;

    return matrix;
}

function getSnakeGridPositions() {
    const positions = [];
    const containerRect = gameContainer.getBoundingClientRect();
    const snakeRect = snake.getBoundingClientRect();

    // Tête
    positions.push({
        row: Math.floor((snakeRect.top  - containerRect.top)  / snakeSize),
        col: Math.floor((snakeRect.left - containerRect.left) / snakeSize)
    });

    // Segments de queue
    posHistory.forEach(pos => {
        positions.push({
            row: Math.floor(pos.y / snakeSize),
            col: Math.floor(pos.x / snakeSize)
        });
    });

    return positions;
}

function getAppleGridPosition() {
    const apple = document.querySelector('.apple');
    if (!apple) return null;
    const appleRect = apple.getBoundingClientRect();
    const containerRect = gameContainer.getBoundingClientRect();
    return {
        row: Math.floor((appleRect.top  - containerRect.top)  / snakeSize),
        col: Math.floor((appleRect.left - containerRect.left) / snakeSize)
    };
}

function getDirectionOutput(direction) {
    return {
        left:  direction === 'left'  ? 1 : 0,
        right: direction === 'right' ? 1 : 0,
        up:    direction === 'up'    ? 1 : 0,
        down:  direction === 'down'  ? 1 : 0
    };
}

function createNeuralNetwork() {
    neuralNetwork = new brain.NeuralNetwork({
        hiddenLayers: [32, 16],
        activation: 'sigmoid'
    });
    alert('Réseau de neurones créé !');
}

function trainNeuralNetwork() {
    if (trainingData.length < 10) {
        alert('Pas assez de données ! Jouez au moins 10 coups.');
        return;
    }
    const stats = neuralNetwork.train(trainingData, {
        iterations: 20000,
        log: true,
        logPeriod: 1000,
        errorThresh: 0.005,
        learningRate: 0.3
    });
    alert('IA entraînée ! Erreur finale : ' + stats.error);
}

function predictDirection() {
    const output = neuralNetwork.run(getGameStateMatrix());
    const directions = ['left', 'right', 'up', 'down'];
    let bestDirection = 'right', bestScore = -1;
    directions.forEach(dir => {
        if (output[dir] > bestScore) {
            bestScore = output[dir];
            bestDirection = dir;
        }
    });
    return bestDirection;
}

function toggleIA() {
    iaEnabled = !iaEnabled;
    console.log('IA :', iaEnabled ? 'ACTIVÉE' : 'DÉSACTIVÉE');
}

function saveTrainingData() {
    const blob = new Blob([JSON.stringify(trainingData)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'snake-training-data.json';
    a.click();
}

function loadTrainingData() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (e) => {
        const reader = new FileReader();
        reader.onload = (event) => {
            trainingData = JSON.parse(event.target.result);
            updateDataCount();
            alert('Données chargées : ' + trainingData.length + ' exemples');
        };
        reader.readAsText(e.target.files[0]);
    };
    input.click();
}

function updateDataCount() {
    const counter = document.getElementById('data-count');
    if (counter) counter.textContent = trainingData.length;
}