// Canvas setup
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// Game state
let gravity = 0.55;
let groundY = 340; // px
let score = 0;
let lives = 3;
let level = 1;
let gameState = "menu"; // menu | playing | gameover | victory
let muted = false;

// Player
const ball = {
  x: 50, y: 300, r: 14,
  vx: 0, vy: 0,
  speed: 3.2,
  jump: 10.5,
  onGround: false
};

// World objects
let enemies = [];
let items = [];
let platforms = [];
let flag = null;

// Input
const keys = { left: false, right: false, up: false };

// Sounds (place real files in sounds/)
const sound = {
  jump: makeAudio("sounds/jump.wav"),
  hit: makeAudio("sounds/hit.wav"),
  win: makeAudio("sounds/win.wav"),
  music1: makeAudio("sounds/music1.mp3", true),
  music2: makeAudio("sounds/music2.mp3", true),
};
function makeAudio(src, loop = false) {
  const a = new Audio(src);
  a.loop = loop;
  return a;
}
function play(aud) {
  if (muted || !aud) return;
  aud.currentTime = 0;
  aud.play().catch(()=>{});
}

// Levels
function setupLevel(lvl) {
  // Reset
  ball.x = 50; ball.y = 300; ball.vx = 0; ball.vy = 0; ball.onGround = false;
  enemies = [];
  items = [];
  platforms = [];
  flag = { x: 580, y: groundY - 50, w: 18, h: 60 };

  // Basic ground platform for collision variety
  platforms.push({ x: 0, y: groundY, w: canvas.width, h: canvas.height - groundY });

  if (lvl === 1) {
    // Platforms
    platforms.push({ x: 140, y: 280, w: 100, h: 10 });
    platforms.push({ x: 320, y: 240, w: 100, h: 10 });

    // Enemies
    enemies.push({ x: 220, y: groundY - 20, w: 30, h: 20, vx: 1.6, min: 160, max: 300 });
    // Items
    items.push({ x: 160, y: 250, r: 9, collected: false });
    items.push({ x: 360, y: 210, r: 9, collected: false });

    stopMusic(); sound.music1.volume = 0.5; sound.music1.play().catch(()=>{});
  } else if (lvl === 2) {
    platforms.push({ x: 120, y: 300, w: 90, h: 10 });
    platforms.push({ x: 240, y: 260, w: 90, h: 10 });
    platforms.push({ x: 360, y: 220, w: 90, h: 10 });

    enemies.push({ x: 260, y: groundY - 20, w: 30, h: 20, vx: 2.2, min: 200, max: 340 });
    enemies.push({ x: 420, y: groundY - 20, w: 30, h: 20, vx: -2.0, min: 380, max: 540 });

    items.push({ x: 240, y: 230, r: 9, collected: false });
    items.push({ x: 370, y: 190, r: 9, collected: false });
    items.push({ x: 480, y: 160, r: 9, collected: false });

    stopMusic(); sound.music2.volume = 0.5; sound.music2.play().catch(()=>{});
  } else if (lvl === 3) {
    platforms.push({ x: 140, y: 290, w: 90, h: 10 });
    platforms.push({ x: 280, y: 250, w: 90, h: 10 });
    platforms.push({ x: 420, y: 210, w: 90, h: 10 });
    platforms.push({ x: 520, y: 170, w: 80, h: 10 });

    enemies.push({ x: 180, y: groundY - 20, w: 30, h: 20, vx: 2.8, min: 120, max: 260 });
    enemies.push({ x: 340, y: groundY - 20, w: 30, h: 20, vx: -3.0, min: 300, max: 460 });
    enemies.push({ x: 520, y: groundY - 20, w: 30, h: 20, vx: 2.4, min: 460, max: 620 });

    items.push({ x: 300, y: 220, r: 9, collected: false });
    items.push({ x: 440, y: 180, r: 9, collected: false });
    items.push({ x: 560, y: 150, r: 9, collected: false });
    items.push({ x: 220, y: 260, r: 9, collected: false });

    stopMusic(); sound.music2.volume = 0.6; sound.music2.play().catch(()=>{});
  }
}

function stopMusic() {
  try { sound.music1.pause(); sound.music2.pause(); } catch {}
}

// Physics and collisions
function update() {
  if (gameState !== "playing") return;

  // Horizontal input
  ball.vx = 0;
  if (keys.left) ball.vx -= ball.speed;
  if (keys.right) ball.vx += ball.speed;

  // Apply physics
  ball.vy += gravity;
  ball.x += ball.vx;
  ball.y += ball.vy;

  // Platform collisions (top surfaces)
  ball.onGround = false;
  for (const p of platforms) {
    // Check horizontal overlap
    const withinX = ball.x + ball.r > p.x && ball.x - ball.r < p.x + p.w;
    // Coming down onto platform top
    const isAbove = ball.y + ball.r >= p.y && ball.y + ball.r <= p.y + 16; // tolerance
    if (withinX && isAbove && ball.vy >= 0) {
      ball.y = p.y - ball.r;
      ball.vy = 0;
      ball.onGround = true;
    }
  }

  // Keep inside canvas horizontally
  if (ball.x - ball.r < 0) ball.x = ball.r;
  if (ball.x + ball.r > canvas.width) ball.x = canvas.width - ball.r;

  // Ground clamp if missed platforms
  if (ball.y + ball.r > groundY) {
    ball.y = groundY - ball.r;
    ball.vy = 0;
    ball.onGround = true;
  }

  // Enemies movement and collision
  for (const e of enemies) {
    e.x += e.vx;
    if (e.x < e.min || e.x + e.w > e.max) e.vx *= -1;

    // Collision with ball
    const hit =
      ball.x + ball.r > e.x &&
      ball.x - ball.r < e.x + e.w &&
      ball.y + ball.r > e.y &&
      ball.y - ball.r < e.y + e.h;

    if (hit) {
      lives--;
      play(sound.hit);
      // Respawn
      ball.x = 50; ball.y = 300; ball.vx = 0; ball.vy = 0;
      if (lives <= 0) {
        gameState = "gameover";
        stopMusic();
      }
      break;
    }
  }

  // Items collection
  for (const it of items) {
    if (it.collected) continue;
    const dx = ball.x - it.x;
    const dy = ball.y - it.y;
    const dist2 = dx * dx + dy * dy;
    if (dist2 <= (ball.r + it.r) * (ball.r + it.r)) {
      it.collected = true;
      score += 10;
      play(sound.jump); // ping as collect
    }
  }

  // Flag reach → next level or victory
  if (flag) {
    const touchingFlag =
      ball.x + ball.r > flag.x &&
      ball.x - ball.r < flag.x + flag.w &&
      ball.y + ball.r > flag.y &&
      ball.y - ball.r < flag.y + flag.h;

    if (touchingFlag) {
      score += 100;
      level++;
      play(sound.win);
      if (level > 3) {
        gameState = "victory";
        stopMusic();
      } else {
        setupLevel(level);
      }
    }
  }
}

// Rendering
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Sky
  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, "#c8d6e5");
  sky.addColorStop(1, "#dfe6e9");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Ground
  ctx.fillStyle = "#2ecc71";
  ctx.fillRect(0, groundY, canvas.width, canvas.height - groundY);

  // Platforms
  for (const p of platforms) {
    if (p.y >= groundY) continue; // ground drawn already
    ctx.fillStyle = "#636e72";
    ctx.fillRect(p.x, p.y, p.w, p.h);
  }

  // Items
  for (const it of items) {
    if (it.collected) continue;
    ctx.beginPath();
    ctx.fillStyle = "gold";
    ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "orange";
    ctx.stroke();
  }

  // Enemies
  for (const e of enemies) {
    ctx.fillStyle = "#8e44ad";
    ctx.fillRect(e.x, e.y, e.w, e.h);
    // eyes
    ctx.fillStyle = "#fff";
    ctx.fillRect(e.x + 5, e.y + 5, 5, 5);
    ctx.fillRect(e.x + e.w - 10, e.y + 5, 5, 5);
  }

  // Flag
  if (flag) {
    ctx.fillStyle = "#1e272e";
    ctx.fillRect(flag.x + 7, flag.y - 8, 4, flag.h + 8); // pole
    ctx.fillStyle = "#f1c40f";
    ctx.fillRect(flag.x, flag.y, flag.w, flag.h);
  }

  // Ball
  ctx.beginPath();
  ctx.fillStyle = "#ff4757";
  ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
  ctx.fill();
  // glossy
  ctx.beginPath();
  ctx.fillStyle = "rgba(255,255,255,0.25)";
  ctx.arc(ball.x - 5, ball.y - 5, ball.r * 0.5, 0, Math.PI * 2);
  ctx.fill();

  // HUD
  ctx.fillStyle = "#2d3436";
  ctx.font = "16px Arial";
  ctx.fillText("امتیاز: " + score, 12, 22);
  ctx.fillText("جان‌ها: " + lives, 12, 42);
  ctx.fillText("مرحله: " + level, 12, 62);

  // Overlays
  if (gameState === "menu") {
    drawOverlay("🎮 توپ قرمز", "Enter برای شروع | ↑ برای پرش | جهت‌ها برای حرکت");
  } else if (gameState === "gameover") {
    drawOverlay("💀 باختی!", "Enter برای شروع دوباره");
  } else if (gameState === "victory") {
    drawOverlay("🎉 برنده شدی!", "Enter برای شروع دوباره");
  }
}

function drawOverlay(title, subtitle) {
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#ffffff";
  ctx.font = "32px Arial";
  const tW = ctx.measureText(title).width;
  ctx.fillText(title, (canvas.width - tW) / 2, 150);
  ctx.font = "18px Arial";
  const sW = ctx.measureText(subtitle).width;
  ctx.fillText(subtitle, (canvas.width - sW) / 2, 190);
}

// Game loop
function loop() {
  if (gameState === "playing") update();
  draw();
  requestAnimationFrame(loop);
}

// Input handlers
document.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") keys.left = true;
  if (e.key === "ArrowRight") keys.right = true;
  if (e.key === "ArrowUp") {
    if (ball.onGround) {
      ball.vy = -ball.jump;
      ball.onGround = false;
      play(sound.jump);
    }
    keys.up = true;
  }
  if (e.key === "Enter") {
    if (gameState === "menu" || gameState === "gameover" || gameState === "victory") {
      score = 0; lives = 3; level = 1;
      setupLevel(1);
      gameState = "playing";
    }
  }
});

document.addEventListener("keyup", (e) => {
  if (e.key === "ArrowLeft") keys.left = false;
  if (e.key === "ArrowRight") keys.right = false;
  if (e.key === "ArrowUp") keys.up = false;
});

// Touch controls (mobile)
const btnLeft = document.getElementById("btnLeft");
const btnRight = document.getElementById("btnRight");
const btnJump = document.getElementById("btnJump");
const btnMute = document.getElementById("btnMute");

function bindHold(btn, onDown, onUp) {
  const down = (ev) => { ev.preventDefault(); onDown(); };
  const up = (ev) => { ev.preventDefault(); onUp(); };
  btn.addEventListener("touchstart", down, { passive: false });
  btn.addEventListener("mousedown", down);
  btn.addEventListener("touchend", up);
  btn.addEventListener("mouseup", up);
  btn.addEventListener("mouseleave", up);
}
bindHold(btnLeft, () => keys.left = true, () => keys.left = false);
bindHold(btnRight, () => keys.right = true, () => keys.right = false);
bindHold(btnJump, () => {
  if (ball.onGround) {
    ball.vy = -ball.jump;
    ball.onGround = false;
    play(sound.jump);
  }
}, () => {});

// Mute toggle
btnMute.addEventListener("click", () => {
  muted = !muted;
  if (muted) stopMusic();
  else {
    // resume current level music
    if (level === 1) sound.music1.play().catch(()=>{});
    else sound.music2.play().catch(()=>{});
  }
});

// Start loop
loop();