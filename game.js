
(() => {
  const canvas = document.querySelector("#game");
  const g = canvas.getContext("2d");

  const W = 800;
  const H = 450;

  canvas.width = W;
  canvas.height = H;

  // BACKGROUND
  const bg = new Image();
  bg.src = "./assets/backgrounds/level1_school_morning_map.png";

  // GAME SETTINGS
  const worldWidth = 2250;
  const gravity = 0.65;

  let cam = 0;
  let keys = {};
  let gameOver = false;

  // PLAYER
  const player = {
    x: 80,
    y: 250,
    w: 34,
    h: 48,
    vx: 0,
    vy: 0,
    speed: 4,
    jump: -12,
    grounded: false
  };

  // PLATFORMS
  // Tanah utama dibuat menyambung tanpa celah.
  const plats = [
    { x: 0, y: 385, w: worldWidth, h: 90 },

    // Platform melayang
    { x: 250, y: 290, w: 130, h: 18 },
    { x: 630, y: 300, w: 140, h: 18 },
    { x: 1020, y: 280, w: 150, h: 18 },
    { x: 1450, y: 290, w: 150, h: 18 },
    { x: 1950, y: 290, w: 160, h: 18 }
  ];

  // INPUT
  document.addEventListener("keydown", e => {
    keys[e.key.toLowerCase()] = true;

    if (
      e.key === " " ||
      e.key.startsWith("Arrow")
    ) {
      e.preventDefault();
    }
  });

  document.addEventListener("keyup", e => {
    keys[e.key.toLowerCase()] = false;
  });

  document.querySelectorAll("[data-k]").forEach(btn => {
    const key = btn.dataset.k;

    btn.addEventListener("pointerdown", e => {
      e.preventDefault();
      keys[key] = true;
      btn.setPointerCapture(e.pointerId);
    });

    const release = e => {
      e.preventDefault();
      keys[key] = false;
    };

    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointercancel", release);
    btn.addEventListener("lostpointercapture", release);
  });

  // DRAW BACKGROUND
  function drawBackground() {
    if (bg.complete && bg.naturalWidth > 0) {
      const scale = H / bg.height;
      const imageWidth = bg.width * scale;

      const offset = cam * 0.25;

      for (let x = -offset; x < W; x += imageWidth) {
        g.drawImage(
          bg,
          x,
          0,
          imageWidth,
          H
        );
      }
    } else {
      g.fillStyle = "#87ceeb";
      g.fillRect(0, 0, W, H);
    }
  }

  // DRAW PLATFORM
  function drawPlatform(a) {
    // Top surface: asphalt
    g.fillStyle = "#777b80";
    g.fillRect(a.x, a.y, a.w, 8);

    // Main body
    g.fillStyle = "#555b60";
    g.fillRect(
      a.x,
      a.y + 8,
      a.w,
      a.h - 8
    );

    // Asphalt texture
    g.fillStyle = "#454b50";

    for (let x = a.x + 12; x < a.x + a.w; x += 55) {
      g.fillRect(x, a.y + 20, 3, 3);
      g.fillRect(x + 20, a.y + 43, 2, 2);
    }

    // Top highlight
    g.fillStyle = "#a0a4a8";
    g.fillRect(a.x, a.y, a.w, 2);
  }

  // DRAW PLAYER
  function drawPlayer() {
    g.fillStyle = "#263238";
    g.fillRect(
      player.x,
      player.y,
      player.w,
      player.h
    );

    // Head
    g.fillStyle = "#f0c5a0";
    g.fillRect(
      player.x + 5,
      player.y - 14,
      24,
      18
    );

    // Hair
    g.fillStyle = "#30251f";
    g.fillRect(
      player.x + 4,
      player.y - 16,
      26,
      8
    );

    // Eye
    g.fillStyle = "#222";
    g.fillRect(
      player.x + 23,
      player.y - 7,
      3,
      3
    );
  }

  // COLLISION
  function collision() {
    player.grounded = false;

    for (const a of plats) {
      const overlap =
        player.x + player.w > a.x &&
        player.x < a.x + a.w;

      const falling =
        player.vy >= 0;

      const previousBottom =
        player.y + player.h - player.vy;

      const currentBottom =
        player.y + player.h;

      if (
        overlap &&
        falling &&
        previousBottom <= a.y &&
        currentBottom >= a.y
      ) {
        player.y = a.y - player.h;
        player.vy = 0;
        player.grounded = true;
      }
    }
  }

  // UPDATE
  function update() {
    if (gameOver) return;

    player.vx = 0;

    if (keys["a"] || keys["arrowleft"]) {
      player.vx = -player.speed;
    }

    if (keys["d"] || keys["arrowright"]) {
      player.vx = player.speed;
    }

    if (
      (keys["w"] ||
       keys["arrowup"] ||
       keys[" "]) &&
      player.grounded
    ) {
      player.vy = player.jump;
      player.grounded = false;
    }

    player.x += player.vx;
    player.vy += gravity;
    player.y += player.vy;

    if (player.x < 0) {
      player.x = 0;
    }

    if (player.x > worldWidth - player.w) {
      player.x = worldWidth - player.w;
    }

    collision();

    if (player.y > H + 100) {
      gameOver = true;
    }

    cam = Math.max(
      0,
      Math.min(
        player.x - W * 0.35,
        worldWidth - W
      )
    );
  }

  // DRAW
  function draw() {
    g.clearRect(0, 0, W, H);

    drawBackground();

    g.save();
    g.translate(-cam, 0);

    // Platforms
    for (const a of plats) {
      drawPlatform(a);
    }

    drawPlayer();

    g.restore();
  }

  // GAME LOOP
  function loop() {
    update();
    draw();
    requestAnimationFrame(loop);
  }

  // RESTART
  const restart = document.querySelector("#restart");
  const again = document.querySelector("#again");

  function resetGame() {
    player.x = 80;
    player.y = 250;
    player.vx = 0;
    player.vy = 0;
    player.grounded = false;

    cam = 0;
    gameOver = false;
  }

  if (restart) {
    restart.addEventListener("click", resetGame);
  }

  if (again) {
    again.addEventListener("click", resetGame);
  }

  loop();
})();
