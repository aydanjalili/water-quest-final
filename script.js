// Game configuration and state variables
const difficultySettings = {
  easy: {
    label: 'Easy',
    timer: 40,
    goal: 10,
    spawnRate: 1100,
    dirtyChance: 0.15,
    dirtyPenalty: 1,
    goalText: 'Collect 10 clean water cans'
  },
  normal: {
    label: 'Normal',
    timer: 30,
    goal: 15,
    spawnRate: 850,
    dirtyChance: 0.20,
    dirtyPenalty: 1,
    goalText: 'Collect 15 clean water cans'
  },
  hard: {
    label: 'Hard',
    timer: 22,
    goal: 18,
    spawnRate: 600,
    dirtyChance: 0.35,
    dirtyPenalty: 2,
    goalText: 'Collect 18 clean water cans'
  }
};

let currentCans = 0;         // Current number of items collected
let gameActive = false;     // Tracks if game is currently running
let spawnInterval;          // Holds the interval for spawning items
let timerInterval;         // Holds the interval for the countdown timer
let timeLeft = difficultySettings.normal.timer; // Starting time for each game
let feedbackTimeout;        // Keeps the temporary feedback message on screen briefly
let feedbackActive = false; // Tracks whether temporary feedback is currently shown
let selectedDifficulty = 'normal';
let currentDifficultySettings = difficultySettings.normal;
let targetScore = currentDifficultySettings.goal;
let winSoundPlayed = false;
let reachedMilestones = [];
let milestoneTimeout;

// Audio effects for the game
const collectSound = new Audio('sounds/collect.mp3');
const dirtySound = new Audio('sounds/dirty.mp3');
const winSound = new Audio('sounds/win.mp3');

// DOM elements
const currentCansElement = document.getElementById('current-cans');
const timerElement = document.getElementById('timer');
const achievementElement = document.getElementById('achievements');
const startButton = document.getElementById('start-game');
const resetButton = document.getElementById('reset-game');
const gameGrid = document.querySelector('.game-grid');
const celebrationLayer = document.getElementById('celebration-layer');
const goalDisplay = document.getElementById('goal-display');
const milestoneMessageElement = document.getElementById('milestone-message');
const difficultyButtons = document.querySelectorAll('.difficulty-button');

// Messages shown at the end of the game
const winningMessages = [
  'Amazing work! You helped bring clean water to many people.',
  'Fantastic effort! Your collection made a real difference.',
  'You did it! Your water quest was a huge success.'
];

const losingMessages = [
  'Time is up! Try again and collect more cans next round.',
  'You were close! Keep practicing and aim for 20 next time.',
  'The clock ran out, but the mission is still worth it.'
];

// Milestone messages for each difficulty
const milestoneList = {
  easy: [
    { score: 3, message: 'Great start! 💧' },
    { score: 5, message: 'Halfway there! Keep going!' },
    { score: 8, message: 'Almost there! 🌊' }
  ],
  normal: [
    { score: 5, message: 'Great start! 💧' },
    { score: 8, message: 'Halfway there! Keep going!' },
    { score: 12, message: 'Almost there! 🌊' }
  ],
  hard: [
    { score: 5, message: 'Strong start! 💧' },
    { score: 9, message: 'Halfway there! Keep going!' },
    { score: 15, message: 'Almost there! 🌊' }
  ]
};

// Updates the score display on the page
function updateScore() {
  currentCansElement.textContent = currentCans;
}

// Updates the timer display on the page
function updateTimer() {
  timerElement.textContent = timeLeft;
}

// Updates the visible goal text based on the chosen difficulty
function updateGoalDisplay() {
  goalDisplay.textContent = `Goal: ${difficultySettings[selectedDifficulty].goalText}`;
}

// Enables or disables the difficulty buttons based on whether the round is active
function updateDifficultyButtons() {
  difficultyButtons.forEach(button => {
    const isSelected = button.dataset.difficulty === selectedDifficulty;
    button.classList.toggle('is-selected', isSelected);
    button.setAttribute('aria-pressed', String(isSelected));
    button.disabled = gameActive;
  });
}

// Switches the current difficulty and updates the visible goal
function selectDifficulty(difficulty) {
  if (gameActive) return;

  selectedDifficulty = difficulty;
  currentDifficultySettings = difficultySettings[difficulty];
  targetScore = currentDifficultySettings.goal;
  timeLeft = currentDifficultySettings.timer;
  updateGoalDisplay();
  updateDifficultyButtons();
  updateTimer();
}

// Resets the game back to its ready-to-start state
function resetGame() {
  gameActive = false;
  currentCans = 0;
  winSoundPlayed = false;
  reachedMilestones = [];
  clearTimeout(milestoneTimeout);
  milestoneMessageElement.textContent = '';
  currentDifficultySettings = difficultySettings[selectedDifficulty];
  targetScore = currentDifficultySettings.goal;
  timeLeft = currentDifficultySettings.timer;
  clearInterval(spawnInterval);
  clearInterval(timerInterval);
  spawnInterval = null;
  timerInterval = null;
  clearTimeout(feedbackTimeout);
  feedbackActive = false;
  achievementElement.textContent = '';
  achievementElement.className = 'achievement';
  updateScore();
  updateTimer();
  updateGoalDisplay();
  createGrid();
  startButton.disabled = false;
  startButton.textContent = 'Start Game';
  updateDifficultyButtons();
}

// Shows a short feedback message in the status area
function showTemporaryFeedback(message) {
  clearTimeout(feedbackTimeout);
  feedbackActive = true;
  achievementElement.textContent = message;
  achievementElement.className = 'achievement feedback';

  feedbackTimeout = setTimeout(() => {
    if (feedbackActive) {
      achievementElement.textContent = '';
      achievementElement.className = 'achievement';
      feedbackActive = false;
    }
  }, 1000);
}

// Shows a small milestone message near the score area
function showMilestoneMessage(message) {
  clearTimeout(milestoneTimeout);
  milestoneMessageElement.textContent = message;
  milestoneTimeout = setTimeout(() => {
    milestoneMessageElement.textContent = '';
  }, 2000);
}

// Checks whether the player reached a new milestone after collecting a clean can
function checkMilestones() {
  const currentMilestones = milestoneList[selectedDifficulty];

  // Use a simple loop so each milestone only shows once per round
  currentMilestones.forEach(milestone => {
    if (currentCans >= milestone.score && !reachedMilestones.includes(milestone.score)) {
      reachedMilestones.push(milestone.score);
      showMilestoneMessage(milestone.message);
    }
  });
}

// Creates the 3x3 game grid where items will appear
function createGrid() {
  const grid = document.querySelector('.game-grid');
  grid.innerHTML = ''; // Clear any existing grid cells
  for (let i = 0; i < 9; i++) {
    const cell = document.createElement('div');
    cell.className = 'grid-cell'; // Each cell represents a grid square
    grid.appendChild(cell);
  }
}

// Ensure the grid is created when the page loads
createGrid();

// Spawns a new item in a random grid cell
function spawnWaterCan() {
  if (!gameActive) return; // Stop if the game is not active
  const cells = document.querySelectorAll('.grid-cell');

  // Clear all cells before spawning a new item
  cells.forEach(cell => (cell.innerHTML = ''));

  // Select a random cell from the grid to place the item
  const randomCell = cells[Math.floor(Math.random() * cells.length)];

  // Use the selected difficulty's dirty-water chance
  const spawnDirtyWater = Math.random() < currentDifficultySettings.dirtyChance;

  if (spawnDirtyWater) {
    randomCell.innerHTML = `
      <div class="water-can-wrapper">
        <div class="dirty-water" role="button" tabindex="0" aria-label="Dirty water obstacle"></div>
      </div>
    `;
  } else {
    // Use a template literal to create the wrapper and water-can element
    randomCell.innerHTML = `
      <div class="water-can-wrapper">
        <div class="water-can" role="button" tabindex="0" aria-label="Clean water can"></div>
      </div>
    `;
  }
}

// Initializes and starts a new game
function startGame() {
  if (gameActive) return; // Prevent starting a new game if one is already active

  gameActive = true;
  currentCans = 0;
  winSoundPlayed = false;
  reachedMilestones = [];
  clearTimeout(milestoneTimeout);
  milestoneMessageElement.textContent = '';
  currentDifficultySettings = difficultySettings[selectedDifficulty];
  targetScore = currentDifficultySettings.goal;
  timeLeft = currentDifficultySettings.timer;
  achievementElement.textContent = '';
  achievementElement.className = 'achievement';
  clearTimeout(feedbackTimeout);
  feedbackActive = false;
  startButton.disabled = true;
  startButton.textContent = 'Game in Progress';
  updateDifficultyButtons();

  updateScore();
  updateTimer();
  updateGoalDisplay();
  createGrid();
  spawnWaterCan();

  // Clear old intervals before starting a fresh game
  clearInterval(spawnInterval);
  clearInterval(timerInterval);

  spawnInterval = setInterval(spawnWaterCan, currentDifficultySettings.spawnRate);
  timerInterval = setInterval(() => {
    timeLeft -= 1;
    updateTimer();

    if (timeLeft <= 0) {
      endGame();
    }
  }, 1000);
}

// Ends the current game and shows a result message
function endGame() {
  if (!gameActive) return;

  gameActive = false; // Mark the game as inactive
  clearInterval(spawnInterval); // Stop spawning water cans
  clearInterval(timerInterval); // Stop the countdown timer
  spawnInterval = null;
  timerInterval = null;

  // Remove any remaining water cans from the grid
  const cells = document.querySelectorAll('.grid-cell');
  cells.forEach(cell => (cell.innerHTML = ''));

  // Pick a random winning or losing message
  let message = '';
  if (currentCans >= targetScore) {
    message = winningMessages[Math.floor(Math.random() * winningMessages.length)];
    achievementElement.className = 'achievement win';
    if (!winSoundPlayed) {
      // Play the win sound only once for a victory
      winSoundPlayed = true;
      winSound.currentTime = 0;
      winSound.play().catch(() => {});
    }
    startCelebration();
  } else {
    message = losingMessages[Math.floor(Math.random() * losingMessages.length)];
    achievementElement.className = 'achievement lose';
  }

  clearTimeout(feedbackTimeout);
  feedbackActive = false;
  achievementElement.textContent = message;
  startButton.disabled = false;
  startButton.textContent = 'Play Again';
  updateDifficultyButtons();
}

// Creates a simple confetti-style celebration for a win
function startCelebration() {
  celebrationLayer.innerHTML = '';

  for (let i = 0; i < 24; i += 1) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    piece.style.left = `${Math.random() * 100}vw`;
    piece.style.backgroundColor = ['#FFC907', '#2E9DF7', '#4FCB53', '#F5402C'][Math.floor(Math.random() * 4)];
    piece.style.setProperty('--move-x', `${(Math.random() - 0.5) * 200}px`);
    piece.style.animationDelay = `${Math.random() * 0.2}s`;
    celebrationLayer.appendChild(piece);
  }

  setTimeout(() => {
    celebrationLayer.innerHTML = '';
  }, 1400);
}

// Handles clicks on dynamically created water cans and dirty water
function handleGridClick(event) {
  const clickedItem = event.target.closest('.water-can, .dirty-water');
  if (!clickedItem || !gameActive) return;

  const canWrapper = clickedItem.closest('.water-can-wrapper');
  if (canWrapper) {
    canWrapper.remove();
  }

  if (clickedItem.classList.contains('dirty-water')) {
    // Apply the selected difficulty's dirty-water penalty
    currentCans = Math.max(0, currentCans - currentDifficultySettings.dirtyPenalty);
    dirtySound.currentTime = 0;
    dirtySound.play().catch(() => {});
    showTemporaryFeedback(`-${currentDifficultySettings.dirtyPenalty}! Avoid dirty water!`);
  } else {
    currentCans += 1;
    collectSound.currentTime = 0;
    collectSound.play().catch(() => {});
    showTemporaryFeedback('+1 clean water!');
    checkMilestones();
  }

  updateScore();

  if (currentCans >= targetScore) {
    endGame();
  }
}

// Set up the button handlers
startButton.addEventListener('click', startGame);
resetButton.addEventListener('click', resetGame);
gameGrid.addEventListener('click', handleGridClick);
difficultyButtons.forEach(button => {
  button.addEventListener('click', () => {
    selectDifficulty(button.dataset.difficulty);
  });
});

// Set the initial state on page load
updateGoalDisplay();
updateDifficultyButtons();
