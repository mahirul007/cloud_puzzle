let timerInterval = null;
let seconds = 0;
const timerDisplay = document.getElementById("timer");
// Version log to verify deployment
console.log("PuzzBuzz script.js Version: 1.0.5");
const completionMessage = document.getElementById("completionMessage"); // Assuming this exists in HTML

let lastFile = null;
let lastDifficulty = null;
let lastRotationEnabled = null;
let authToken = localStorage.getItem("authToken"); // Initialize from localStorage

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

    attachPieceEvents(piece);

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
    attachPieceEvents(draggedClone); 
    attachPieceEvents(targetClone);
    checkCompletion();
  }
}
function attachPieceEvents(piece) {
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

// Function to update UI based on authentication status
function updateAuthUI() {
  const registerBtn = document.getElementById("registerBtn");
  const loginBtn = document.getElementById("loginBtn");
  const logoutBtn = document.getElementById("logoutBtn");
  const loggedInUserDisplay = document.getElementById("loggedInUserDisplay");
  const authInputs = document.getElementById("authInputs");
  const authMessage = document.getElementById("authMessage");

  if (authToken) {
    if (authInputs) authInputs.style.display = "none";
    logoutBtn.style.display = "inline-block";
    loggedInUserDisplay.style.display = "inline-block";
    
    try {
      const payload = JSON.parse(atob(authToken.split('.')[1]));
      loggedInUserDisplay.textContent = `Logged in as: ${payload.sub}`;
    } catch (e) {
      loggedInUserDisplay.textContent = "✅ Active Session"; // Fallback if token is malformed
    }
    if (authMessage.textContent.includes("Logged out")) authMessage.textContent = "";
  } else {
    if (authInputs) authInputs.style.display = "block";
    logoutBtn.style.display = "none";
    loggedInUserDisplay.style.display = "none";
    loggedInUserDisplay.textContent = "";
  }
}

// Logout function
function logout() {
  authToken = null;
  localStorage.removeItem("authToken");
  document.getElementById("username").value = "";
  document.getElementById("password").value = "";
  document.getElementById("authMessage").textContent = "Logged out successfully.";
  updateAuthUI();
}

// Authentication
document.getElementById("registerBtn").addEventListener("click", async (e) => {
  e.preventDefault();
  const username = document.getElementById("username").value;
  const password = document.getElementById("password").value;
  if (!username || !password) { alert("Please enter both username and password"); return; }

  try {
    // Ensure NO query parameters are in this URL string
    const response = await fetch("http://127.0.0.1:8000/register", { 
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password })
    });
    
    const data = await response.json();
    if (response.ok) {
        document.getElementById("authMessage").textContent = "✅ Registered! Please login.";
    } else {
        document.getElementById("authMessage").textContent = "❌ " + (data.detail || "Registration failed");
    }
  } catch (err) {
    document.getElementById("authMessage").textContent = "❌ Registration failed";
    console.error("Register error:", err);
  }
});

document.getElementById("loginBtn").addEventListener("click", async (e) => {
  e.preventDefault();
  const username = document.getElementById("username").value;
  const password = document.getElementById("password").value;
  if (!username || !password) { alert("Please enter both username and password"); return; }
  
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
      localStorage.setItem("authToken", authToken); // Store token in localStorage
      document.getElementById("authMessage").textContent = ""; 
      updateAuthUI(); // Update UI after successful login
    } else {
      document.getElementById("authMessage").textContent = data.detail || "Login failed";
    }
  } catch (err) {
    document.getElementById("authMessage").textContent = "❌ Login error";
    console.error("Login error:", err);
  }
});

// Event listener for logout button (assuming it exists in HTML)
document.addEventListener("DOMContentLoaded", () => {
  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", logout);
  }
  updateAuthUI(); // Call on page load to set initial UI state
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
