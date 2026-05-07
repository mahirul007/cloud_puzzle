let timerInterval = null;
let seconds = 0;
const timerDisplay = document.getElementById("timer");
const completionMessage = document.getElementById("completionMessage");

let lastFile = null;
let lastDifficulty = null;
let lastRotationEnabled = null;
let authToken = null;

// Timer Functions 
function startTimer() {
  if (timerInterval) return;
  timerInterval = setInterval(() => {
    seconds++;
    timerDisplay.textContent = formatTime(seconds);
  }, 1000);
}
function pauseTimer() { if (timerInterval) { clearInterval(timerInterval); timerInterval = null; } }
function resumeTimer() { startTimer(); }
function stopTimer() { if (timerInterval) { clearInterval(timerInterval); timerInterval = null; } }
function formatTime(sec) { let m = Math.floor(sec/60), s = sec%60; return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`; }

document.getElementById("pauseBtn").addEventListener("click", pauseTimer);
document.getElementById("resumeBtn").addEventListener("click", resumeTimer);

// Generate Puzzle
document.getElementById("generatePuzzle").addEventListener("click", async () => {
  const fileInput = document.getElementById("imageUpload");
  const difficulty = parseInt(document.getElementById("difficulty").value);
  const rotationEnabled = document.getElementById("rotationOption").checked;
  if (fileInput.files.length === 0) { alert("Please upload an image!"); return; }

  lastFile = fileInput.files[0];
  lastDifficulty = difficulty;
  lastRotationEnabled = rotationEnabled;

  await generatePuzzle(lastFile, lastDifficulty, lastRotationEnabled);
});

// New Game
document.getElementById("newGameBtn").addEventListener("click", async () => {
  if (!lastFile) { alert("No previous game to restart!"); return; }
  await generatePuzzle(lastFile, lastDifficulty, lastRotationEnabled);
});

// Puzzle Generation Helper
async function generatePuzzle(file, difficulty, rotationEnabled) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("pieces", difficulty);

  try {
    const response = await fetch("http://127.0.0.1:8001/generate_puzzle/", { // game_service
      method: "POST",
      body: formData
    });
    const data = await response.json();
    document.getElementById("previewImage").src = URL.createObjectURL(file);
    renderPuzzle(data, rotationEnabled);
    seconds = 0; completionMessage.textContent = ""; stopTimer(); startTimer();
  } catch (err) { console.error("Error generating puzzle:", err); }
}

// Render Puzzle
function renderPuzzle(data, rotationEnabled) {
  const board = document.getElementById("puzzleBoard");
  board.innerHTML = "";
  const gridSize = data.grid_size;
  const boardSize = data.board_size;

  board.style.width = `${boardSize}px`;
  board.style.height = `${boardSize}px`;
  board.style.gridTemplateColumns = `repeat(${gridSize}, 1fr)`;
  board.style.gridTemplateRows = `repeat(${gridSize}, 1fr)`;

  data.pieces.forEach(pieceData => {
    const piece = document.createElement("div");
    piece.classList.add("piece");

    const imgEl = document.createElement("img");
    imgEl.src = `data:image/png;base64,${pieceData.image}`;
    imgEl.style.width = "100%";
    imgEl.style.height = "100%";
    imgEl.style.objectFit = "cover";
    piece.appendChild(imgEl);

    piece.setAttribute("data-id", pieceData.id);
    piece.setAttribute("draggable", true);

    if (rotationEnabled) {
      const rotations = [0,90,180,270];
      const randomRotation = rotations[Math.floor(Math.random()*rotations.length)];
      piece.style.transform = `rotate(${randomRotation}deg)`;
      piece.setAttribute("data-rotation", randomRotation);
    } else { piece.setAttribute("data-rotation", 0); }

    piece.addEventListener("dragstart", dragStart);
    piece.addEventListener("dragover", dragOver);
    piece.addEventListener("drop", dropPiece);
    piece.addEventListener("dblclick", () => {
      let currentRotation = parseInt(piece.getAttribute("data-rotation"));
      currentRotation = (currentRotation + 90) % 360;
      piece.style.transform = `rotate(${currentRotation}deg)`;
      piece.setAttribute("data-rotation", currentRotation);
      checkCompletion();
    });

    board.appendChild(piece);
  });
}

// Drag-and-Drop
let draggedPiece = null;
function dragStart(e) { draggedPiece = this; e.dataTransfer.setData("text/plain", this.dataset.id); }
function dragOver(e) { e.preventDefault(); }
function dropPiece(e) {
  e.preventDefault();
  if (draggedPiece !== this) {
    const draggedClone = draggedPiece.cloneNode(true);
    const targetClone = this.cloneNode(true);
    draggedPiece.replaceWith(targetClone);
    this.replaceWith(draggedClone);
    rebindEvents(draggedClone); rebindEvents(targetClone);
    checkCompletion();
  }
}
function rebindEvents(piece) {
  piece.addEventListener("dragstart", dragStart);
  piece.addEventListener("dragover", dragOver);
  piece.addEventListener("drop", dropPiece);
  piece.addEventListener("dblclick", () => {
    let currentRotation = parseInt(piece.getAttribute("data-rotation"));
    currentRotation = (currentRotation + 90) % 360;
    piece.style.transform = `rotate(${currentRotation}deg)`;
    piece.setAttribute("data-rotation", currentRotation);
    checkCompletion();
  });
}

// Completion Check
function checkCompletion() {
  const board = document.getElementById("puzzleBoard");
  const pieces = Array.from(board.children);
  const gridSize = Math.sqrt(pieces.length);
  const correctOrder = pieces.every((piece, index) => {
    const y = Math.floor(index / gridSize), x = index % gridSize;
    const correctId = `${y}-${x}`, correctRotation = 0;
    return piece.dataset.id === correctId && parseInt(piece.getAttribute("data-rotation")) === correctRotation;
  });
  if (correctOrder) {
    stopTimer();
    completionMessage.textContent = `🎉 Puzzle Solved in ${formatTime(seconds)}!`;
    fireCrackers();
  }
}

// Firecracker Animation
function fireCrackers() {
  const duration = 3 * 1000;
  const end = Date.now() + duration;
  (function frame() {
    confetti({ particleCount: 5, angle: 60, spread: 55, origin: { x: 0 } });
    confetti({ particleCount: 5, angle: 120, spread: 55, origin: { x: 1 } });
    if (Date.now() < end) requestAnimationFrame(frame);
  }());
}
// Authentication
document.getElementById("registerBtn").addEventListener("click", async () => {
  const username = document.getElementById("username").value;
  const password = document.getElementById("password").value;
  try {
    const response = await fetch("http://127.0.0.1:8000/register?username=" + username + "&password=" + password, {
      method: "POST"
    });
    const data = await response.json();
    document.getElementById("authMessage").textContent = data.message || data.detail;
  } catch (err) {
    document.getElementById("authMessage").textContent = "❌ Registration failed";
    console.error("Register error:", err);
  }
});

document.getElementById("loginBtn").addEventListener("click", async () => {
  const username = document.getElementById("username").value;
  const password = document.getElementById("password").value;
  const formData = new URLSearchParams();
  formData.append("username", username);
  formData.append("password", password);
  try {
    const response = await fetch("http://127.0.0.1:8000/login", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: formData
    });
    const data = await response.json();
    if (data.access_token) {
      authToken = data.access_token;
      document.getElementById("authMessage").textContent = `✅ Logged in as ${username}`;
    } else {
      document.getElementById("authMessage").textContent = data.detail || "Login failed";
    }
  } catch (err) {
    document.getElementById("authMessage").textContent = "❌ Login error";
    console.error("Login error:", err);
  }
});

// Leaderboard
document.getElementById("leaderboardBtn").addEventListener("click", async () => {
  if (!authToken) {
    alert("🔒 Login required to view leaderboard!");
    return;
  }
  try {
    const response = await fetch("http://127.0.0.1:8002/top", {
      headers: { "Authorization": "Bearer " + authToken }
    });
    const data = await response.json();
    console.log("Leaderboard:", data);
    alert("🏆 Leaderboard loaded (check console for details)");
  } catch (err) {
    console.error("Leaderboard error:", err);
    alert("❌ Failed to load leaderboard");
  }
});

// Gallery
document.getElementById("galleryBtn").addEventListener("click", async () => {
  if (!authToken) {
    alert("🔒 Login required to view gallery!");
    return;
  }
  try {
    const response = await fetch("http://127.0.0.1:8003/gallery", {
      headers: { "Authorization": "Bearer " + authToken }
    });
    const data = await response.json();
    console.log("Gallery:", data);
    alert("🖼️ Gallery loaded (check console for details)");
  } catch (err) {
    console.error("Gallery error:", err);
    alert("❌ Failed to load gallery");
  }
});
