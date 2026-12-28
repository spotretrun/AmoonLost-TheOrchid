
(() => {
  const canvas = document.querySelector("#game");
  if (!canvas) return;

  const g = canvas.getContext("2d");

  const W = 800;
  const H = 450;

  const worldWidth = 6000;
  const groundY = 385;
  const gravity = 0.65;

  // CAMERA
  let cam = 0;
  let camY = 0;
  let zoom = 1;

  const minZoom = 0.12;
  const maxZoom = 2.2;
  const zoomStep = 0.1;

  // BACKGROUND
  const bg = new Image();
  bg.src = "./assets/backgrounds/background_baru.png";

  // PLAYER
  const player = {
    x: 80,
    y: groundY - 48,
    w: 34,
    h: 48,
    standingH: 48,
    crouchH: 27,
    vx: 0,
    vy: 0,
    speed: 4,
    jump: -12,
    grounded: true,
    facing: 1,
    crouching: false,
    punching: false,
    punchTimer: 0,
    dashTimer: 0,
    dashDirection: 1
  };

  const keysDown = {
    left: false,
    right: false,
    jump: false,
    down: false
  };

  let gameStarted = false;
  let lastTime = 0;

  // INPUT
  function setKey(name, value) {
    if (name in keysDown) {
      keysDown[name] = value;
    }
  }

  // MOBILE BUTTONS
  document.querySelectorAll("[data-k]").forEach(btn => {
    const name = btn.dataset.k;

    btn.addEventListener("pointerdown", e => {
      e.preventDefault();
      setKey(name, true);

      if (btn.setPointerCapture) {
        btn.setPointerCapture(e.pointerId);
      }
    });

    function release(e) {
      e.preventDefault();
      setKey(name, false);
    }

    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointercancel", release);
    btn.addEventListener("lostpointercapture", release);
  });

  // KEYBOARD
  document.addEventListener("keydown", e => {
    const key = e.key.toLowerCase();

    if (key === "arrowleft" || key === "a") {
      setKey("left", true);
    }

    if (key === "arrowright" || key === "d") {
      setKey("right", true);
    }

    if (key === "arrowup" || key === "w" || key === " ") {
      setKey("jump", true);
    }

    if (key === "arrowdown" || key === "s") {
      setKey("down", true);
    }

    if (key === "+" || key === "=") {
      changeZoom(zoomStep);
    }

    if (key === "-" || key === "_") {
      changeZoom(-zoomStep);
    }

    if (key === "j") {
      punch();
    }

    if (key === "q") {
      dash(-1);
    }

    if (key === "e") {
      dash(1);
    }

    if (
      [
        "arrowleft",
        "arrowright",
        "arrowup",
        "arrowdown",
        " "
      ].includes(key)
    ) {
      e.preventDefault();
    }
  });

  document.addEventListener("keyup", e => {
    const key = e.key.toLowerCase();

    if (key === "arrowleft" || key === "a") {
      setKey("left", false);
    }

    if (key === "arrowright" || key === "d") {
      setKey("right", false);
    }

    if (key === "arrowup" || key === "w" || key === " ") {
      setKey("jump", false);
    }

    if (key === "arrowdown" || key === "s") {
      setKey("down", false);
    }
  });

  window.addEventListener("blur", () => {
    Object.keys(keysDown).forEach(k => {
      keysDown[k] = false;
    });
  });

  // ZOOM
  function changeZoom(amount) {
    zoom = Math.max(
      minZoom,
      Math.min(maxZoom, zoom + amount)
    );

    updateCamera(true);
  }

  canvas.addEventListener("wheel", e => {
    e.preventDefault();

    changeZoom(e.deltaY < 0 ? zoomStep : -zoomStep);
  }, { passive: false });

  // PINCH ZOOM
  let pinchStartDistance = 0;
  let pinchStartZoom = 1;

  canvas.addEventListener("touchstart", e => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;

      pinchStartDistance = Math.hypot(dx, dy);
      pinchStartZoom = zoom;
    }
  }, { passive: true });

  canvas.addEventListener("touchmove", e => {
    if (e.touches.length === 2) {
      e.preventDefault();

      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;

      const distance = Math.hypot(dx, dy);

      if (pinchStartDistance > 0) {
        zoom = Math.max(
          minZoom,
          Math.min(
            maxZoom,
            pinchStartZoom * distance / pinchStartDistance
          )
        );

        updateCamera(true);
      }
    }
  }, { passive: false });

  canvas.addEventListener("touchend", e => {
    if (e.touches.length < 2) {
      pinchStartDistance = 0;
    }
  });

  // DASH
  function dash(direction) {
    if (!gameStarted) return;

    player.dashDirection = direction;
    player.dashTimer = 10;
    player.facing = direction;
  }

  // PUNCH
  function punch() {
    if (!gameStarted) return;

    player.punching = true;
    player.punchTimer = 12;
  }

  // CAMERA FOLLOW
  function updateCamera(snap = false) {
    const visibleWidth = W / zoom;
    const visibleHeight = H / zoom;

    const targetX = player.x - visibleWidth * 0.35;

    const playerCenterY = player.y + player.h / 2;
    const targetY = playerCenterY - visibleHeight * 0.55;

    // Horizontal camera can move beyond background edges.
    const wantedX = Math.max(
      -visibleWidth * 0.5,
      Math.min(
        targetX,
        worldWidth - visibleWidth * 0.5
      )
    );

    // Vertical camera follows jumping.
    const wantedY = Math.max(
      -visibleHeight * 0.7,
      Math.min(
        targetY,
        groundY - visibleHeight * 0.35
      )
    );

    if (snap) {
      cam = wantedX;
      camY = wantedY;
    } else {
      cam += (wantedX - cam) * 0.12;
      camY += (wantedY - camY) * 0.16;
    }
  }

  // BACKGROUND
  function drawBackground() {
    const visibleWidth = W / zoom;
    const visibleHeight = H / zoom;

    // Sky outside the background.
    g.fillStyle = "#87ceeb";
    g.fillRect(
      cam,
      camY,
      visibleWidth,
      visibleHeight
    );

    if (!bg.complete || !bg.naturalWidth) return;

    const scale = H / bg.naturalHeight;
    const tileWidth = bg.naturalWidth * scale;

    const startX = Math.max(
      0,
      Math.floor(cam / tileWidth) * tileWidth
    );

    const endX = Math.min(
      worldWidth,
      cam + visibleWidth + tileWidth
    );

    for (let x = startX; x < endX; x += tileWidth) {
      g.drawImage(bg, x, 0, tileWidth, H);
    }
  }

  // PLAYER DRAWING
  function drawPlayer() {
    g.save();

    const drawX = player.x + player.w / 2;
    const drawY = player.y;

    g.translate(drawX, drawY);
    g.scale(player.facing, 1);

    const h = player.h;

    // Shadow
    g.fillStyle = "rgba(0,0,0,0.22)";
    g.beginPath();
    g.ellipse(
      0,
      player.grounded ? h + 3 : h + 12,
      19,
      5,
      0,
      0,
      Math.PI * 2
    );
    g.fill();

    // Body
    g.fillStyle = "#263238";
    g.fillRect(-player.w / 2, 0, player.w, h);

    // Head
    g.fillStyle = "#f0c5a0";
    g.fillRect(-12, -14, 24, 18);

    // Hair
    g.fillStyle = "#30251f";
    g.fillRect(-13, -16, 26, 8);

    // Eye
    g.fillStyle = "#222";
    g.fillRect(8, -7, 3, 3);

    // Scarf
    g.fillStyle = "#a66a9c";
    g.fillRect(0, 5, 17, 5);

    // Punch visual
    if (player.punching) {
      g.fillStyle = "#f0c5a0";
      g.fillRect(15, 12, 22, 8);
    }

    g.restore();
  }

  // UPDATE
  function update(deltaMs) {
    if (!gameStarted) return;

    player.vx = 0;

    // CROUCH
    const wasCrouching = player.crouching;

    player.crouching = keysDown.down && player.grounded;

    if (player.grounded) {
      if (player.crouching && !wasCrouching) {
        player.y += player.standingH - player.crouchH;
        player.h = player.crouchH;
      }

      if (!player.crouching && wasCrouching) {
        player.y -= player.standingH - player.crouchH;
        player.h = player.standingH;
      }
    }

    // MOVEMENT
    if (!player.crouching) {
      if (keysDown.left) {
        player.vx = -player.speed;
        player.facing = -1;
      }

      if (keysDown.right) {
        player.vx = player.speed;
        player.facing = 1;
      }
    }

    // DASH
    if (player.dashTimer > 0) {
      player.vx = player.dashDirection * 11;
      player.dashTimer--;
    }

    // JUMP
    if (
      keysDown.jump &&
      player.grounded &&
      !player.crouching
    ) {
      player.vy = player.jump;
      player.grounded = false;
    }

    player.x += player.vx;

    // GRAVITY
    player.vy += gravity;
    player.y += player.vy;

    // WORLD BOUNDARIES
    player.x = Math.max(
      0,
      Math.min(worldWidth - player.w, player.x)
    );

    // GROUND COLLISION
    if (
      player.y + player.h >= groundY &&
      player.vy >= 0
    ) {
      player.y = groundY - player.h;
      player.vy = 0;
      player.grounded = true;
    }

    // PUNCH TIMER
    if (player.punchTimer > 0) {
      player.punchTimer--;
    } else {
      player.punching = false;
    }

    updateCamera();
  }

  // DRAW
  function draw() {
    g.clearRect(0, 0, W, H);

    g.save();

    // Camera transform
    g.translate(W / 2, H / 2);
    g.scale(zoom, zoom);
    g.translate(
      -W / 2 - cam,
      -H / 2 - camY
    );

    drawBackground();
    drawPlayer();

    g.restore();
  }

  // RESET
  function resetGame() {
    player.x = 80;
    player.y = groundY - player.standingH;
    player.h = player.standingH;
    player.vx = 0;
    player.vy = 0;
    player.grounded = true;
    player.facing = 1;
    player.crouching = false;
    player.punching = false;
    player.punchTimer = 0;
    player.dashTimer = 0;

    Object.keys(keysDown).forEach(k => {
      keysDown[k] = false;
    });

    zoom = 1;
    cam = 0;
    camY = 0;

    updateCamera(true);
  }

  // MENU START
  window.startGame = () => {
    resetGame();
    gameStarted = true;
  };

  // RESTART BUTTONS
  const restart = document.querySelector("#restart");
  const again = document.querySelector("#again");

  if (restart) {
    restart.addEventListener("click", resetGame);
  }

  if (again) {
    again.addEventListener("click", resetGame);
  }

  // GAME LOOP
  function loop(timestamp) {
    if (!lastTime) lastTime = timestamp;

    const deltaMs = Math.min(timestamp - lastTime, 50);
    lastTime = timestamp;

    update(deltaMs);
    draw();

    requestAnimationFrame(loop);
  }

  resetGame();
  requestAnimationFrame(loop);
})();
r.vy;

    // WORLD BOUNDARIES
    player.x = Math.max(
      0,
      Math.min(player.x, worldWidth - player.w)
    );

    // GROUND COLLISION
    if (
      player.y + player.h >= groundY &&
      player.vy >= 0
    ) {
      player.y = groundY - player.h;
      player.vy = 0;
      player.grounded = true;
      player.jumpsUsed = 0;
    } else {
      player.grounded = false;
    }

    // CAMERA FOLLOW
    updateCamera(false);
  }

  // DRAW
  function draw() {
    g.clearRect(0, 0, W, H);

    g.save();

    // Kamera mengikuti posisi horizontal dan vertikal.
    // Zoom dilakukan dari tengah layar.
    g.translate(W / 2, H / 2);
    g.scale(zoom, zoom);
    g.translate(
      -W / 2 - cam,
      -H / 2 - camY
    );

    drawBackground();
    drawPlayer();

    g.restore();
  }

  // RESET
  function resetGame() {
    player.x = 80;
    player.y = groundY - player.standingH;
    player.h = player.standingH;

    player.vx = 0;
    player.vy = 0;

    player.grounded = true;
    player.facing = 1;
    player.crouching = false;

    player.jumpsUsed = 0;

    player.dashTimer = 0;
    player.dashCooldown = 0;
    player.dashDirection = 1;

    player.punchTimer = 0;

    previousJump = false;

    Object.keys(keysDown).forEach(k => {
      keysDown[k] = false;
    });

    cam = 0;
    camY = 0;
    zoom = 1;

    updateCamera(true);
  }

  // START GAME
  window.startGame = () => {
    resetGame();
    gameStarted = true;
  };

  // RESTART
  const restart = document.querySelector("#restart");
  const again = document.querySelector("#again");

  if (restart) restart.addEventListener("click", resetGame);
  if (again) again.addEventListener("click", resetGame);

  // GAME LOOP
  function loop(timestamp) {
    if (!lastTime) lastTime = timestamp;

    const deltaMs = Math.min(timestamp - lastTime, 50);
    lastTime = timestamp;

    update(deltaMs);
    draw();

    requestAnimationFrame(loop);
  }

  resetGame();
  requestAnimationFrame(loop);
})();
 (restart) restart.addEventListener("click", resetGame);
  if (again) again.addEventListener("click", resetGame);

  // GAME LOOP
  function loop(timestamp) {
    if (!lastTime) lastTime = timestamp;

    const deltaMs = Math.min(timestamp - lastTime, 50);
    lastTime = timestamp;

    update(deltaMs);
    draw();

    requestAnimationFrame(loop);
  }

  resetGame();
  requestAnimationFrame(loop);
})();
