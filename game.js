
(() => {
  const canvas = document.querySelector("#game");
  if (!canvas) return;

  const g = canvas.getContext("2d");

  const W = 800;
  const H = 450;
  const worldWidth = 6000;
  const groundY = 385;
  const gravity = 0.65;

  // =====================================
  // CAMERA SETTINGS
  // =====================================

  let cam = 0;
  let camY = 0;
  let zoom = 1;

  const minZoom = 1.00;
  const maxZoom = 1.50;
  const zoomStep = 0.05;

  const cameraFocusX = 0.50;
  const cameraFocusY = 0.50;

  const cameraSmoothX = 0.12;
  const cameraSmoothY = 0.14;

  // =====================================
  // BACKGROUND
  // =====================================

  const bg = new Image();
  bg.src = "./assets/backgrounds/background_baru.png";

  // =====================================
  // PLAYER
  // =====================================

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

  const keys = {
    left: false,
    right: false,
    jump: false,
    down: false
  };

  let gameStarted = false;
  let lastTime = 0;

  // =====================================
  // INPUT
  // =====================================

  function setKey(name, value) {
    if (name in keys) {
      keys[name] = value;
    }
  }

  // MOBILE MOVEMENT
  document.querySelectorAll("[data-k]").forEach(btn => {
    const name = btn.dataset.k;

    btn.addEventListener("pointerdown", e => {
      e.preventDefault();
      setKey(name, true);

      if (btn.setPointerCapture) {
        btn.setPointerCapture(e.pointerId);
      }
    });

    const release = e => {
      e.preventDefault();
      setKey(name, false);
    };

    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointercancel", release);
    btn.addEventListener("lostpointercapture", release);
  });

  // MOBILE ACTION BUTTONS
  document.querySelectorAll("[data-action]").forEach(btn => {
    btn.addEventListener("pointerdown", e => {
      e.preventDefault();

      if (btn.dataset.action === "dashBackward") {
        dash(-1);
      }

      if (btn.dataset.action === "dashForward") {
        dash(1);
      }

      if (btn.dataset.action === "punch") {
        punch();
      }
    });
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

    if (key === "j") punch();
    if (key === "q") dash(-1);
    if (key === "e") dash(1);

    if ([
      "arrowleft",
      "arrowright",
      "arrowup",
      "arrowdown",
      " "
    ].includes(key)) {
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
    Object.keys(keys).forEach(k => {
      keys[k] = false;
    });
  });

  // =====================================
  // ZOOM SYSTEM
  // =====================================

  function changeZoom(amount) {
    zoom = Math.max(
      minZoom,
      Math.min(maxZoom, zoom + amount)
    );

    updateCamera(true);
  }

  // MOUSE / TOUCHPAD ZOOM
  canvas.addEventListener("wheel", e => {
    e.preventDefault();

    changeZoom(
      e.deltaY < 0 ? zoomStep : -zoomStep
    );
  }, { passive: false });

  // PINCH ZOOM
  let pinchDistance = 0;
  let pinchZoom = 1;

  canvas.addEventListener("touchstart", e => {
    if (e.touches.length === 2) {
      const dx =
        e.touches[0].clientX - e.touches[1].clientX;

      const dy =
        e.touches[0].clientY - e.touches[1].clientY;

      pinchDistance = Math.hypot(dx, dy);
      pinchZoom = zoom;
    }
  }, { passive: true });

  canvas.addEventListener("touchmove", e => {
    if (e.touches.length === 2) {
      e.preventDefault();

      const dx =
        e.touches[0].clientX - e.touches[1].clientX;

      const dy =
        e.touches[0].clientY - e.touches[1].clientY;

      const distance = Math.hypot(dx, dy);

      if (pinchDistance > 0) {
        zoom = Math.max(
          minZoom,
          Math.min(
            maxZoom,
            pinchZoom * distance / pinchDistance
          )
        );

        updateCamera(true);
      }
    }
  }, { passive: false });

  canvas.addEventListener("touchend", e => {
    if (e.touches.length < 2) {
      pinchDistance = 0;
    }
  });

  // =====================================
  // DASH
  // =====================================

  function dash(direction) {
    if (!gameStarted) return;

    player.dashDirection = direction;
    player.dashTimer = 10;
    player.facing = direction;
  }

  // =====================================
  // PUNCH
  // =====================================

  function punch() {
    if (!gameStarted) return;

    player.punching = true;
    player.punchTimer = 12;
  }

  // =====================================
  // CAMERA FOLLOW
  // =====================================

  function updateCamera(snap = false) {
    const visibleWidth = W / zoom;
    const visibleHeight = H / zoom;

    // Titik tengah badan karakter
    const playerCenterX =
      player.x + player.w / 2;

    const playerCenterY =
      player.y + player.h / 2;

    // Posisi kamera yang membuat karakter
    // berada tepat di tengah layar
    const targetX =
      playerCenterX - visibleWidth * cameraFocusX;

    const targetY =
      playerCenterY - visibleHeight * cameraFocusY;

    // Batasi kamera sesuai ukuran dunia
    const maxCamX = Math.max(
      0,
      worldWidth - visibleWidth
    );

    const maxCamY = Math.max(
      0,
      H - visibleHeight
    );

    const wantedX = Math.max(
      0,
      Math.min(targetX, maxCamX)
    );

    const wantedY = Math.max(
      0,
      Math.min(targetY, maxCamY)
    );

    if (snap) {
      cam = wantedX;
      camY = wantedY;
    } else {
      cam +=
        (wantedX - cam) * cameraSmoothX;

      camY +=
        (wantedY - camY) * cameraSmoothY;
    }
  }

  // =====================================
  // BACKGROUND DRAWING
  // =====================================

  function drawBackground() {
    const visibleWidth = W / zoom;
    const visibleHeight = H / zoom;

    g.fillStyle = "#87ceeb";

    g.fillRect(
      0,
      0,
      worldWidth,
      H
    );

    if (!bg.complete || !bg.naturalWidth) {
      return;
    }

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

    for (
      let x = startX;
      x < endX;
      x += tileWidth
    ) {
      g.drawImage(
        bg,
        x,
        0,
        tileWidth,
        H
      );
    }
  }

  // =====================================
  // PLAYER DRAWING
  // =====================================

  function drawPlayer() {
    g.save();

    g.translate(
      player.x + player.w / 2,
      player.y
    );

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

    g.fillRect(
      -player.w / 2,
      0,
      player.w,
      h
    );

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

    // Punch
    if (player.punching) {
      g.fillStyle = "#f0c5a0";
      g.fillRect(15, 12, 22, 8);
    }

    g.restore();
  }

  // =====================================
  // UPDATE GAME
  // =====================================

  function update() {
    if (!gameStarted) return;

    player.vx = 0;

    // CROUCH
    const wasCrouching = player.crouching;

    player.crouching =
      keys.down && player.grounded;

    if (player.grounded) {
      if (player.crouching && !wasCrouching) {
        player.y +=
          player.standingH - player.crouchH;

        player.h = player.crouchH;
      }

      if (!player.crouching && wasCrouching) {
        player.y -=
          player.standingH - player.crouchH;

        player.h = player.standingH;
      }
    }

    // MOVEMENT
    if (!player.crouching) {
      if (keys.left) {
        player.vx = -player.speed;
        player.facing = -1;
      }

      if (keys.right) {
        player.vx = player.speed;
        player.facing = 1;
      }
    }

    // DASH
    if (player.dashTimer > 0) {
      player.vx =
        player.dashDirection * 11;

      player.dashTimer--;
    }

    // JUMP
    if (
      keys.jump &&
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
      Math.min(
        worldWidth - player.w,
        player.x
      )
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

    // UPDATE CAMERA
    updateCamera();
  }

  // =====================================
  // DRAW GAME
  // =====================================

  function draw() {
    g.clearRect(0, 0, W, H);

    g.save();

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

  // =====================================
  // RESET
  // =====================================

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

    Object.keys(keys).forEach(k => {
      keys[k] = false;
    });

    zoom = 1;
    cam = 0;
    camY = 0;

    updateCamera(true);
  }

  // =====================================
  // START GAME
  // =====================================

  window.startGame = () => {
    resetGame();
    gameStarted = true;
  };

  // RESTART BUTTON
  const again = document.querySelector("#again");

  if (again) {
    again.addEventListener("click", () => {
      resetGame();
      gameStarted = true;
    });
  }

  // =====================================
  // GAME LOOP
  // =====================================

  function loop(timestamp) {
    if (!lastTime) {
      lastTime = timestamp;
    }

    lastTime = timestamp;

    update();
    draw();

    requestAnimationFrame(loop);
  }

  resetGame();
  requestAnimationFrame(loop);

})();

      player.grounded = false;
    }

    player.x += player.vx;

    // GRAVITY
    player.vy += gravity;
    player.y += player.vy;

    // WORLD BOUNDARIES
    player.x = Math.max(
      0,
      Math.min(
        worldWidth - player.w,
        player.x
      )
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

    // UPDATE CAMERA
    updateCamera();
  }

  // =====================================
  // DRAW GAME
  // =====================================

  function draw() {
    g.clearRect(0, 0, W, H);

    g.save();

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

  // =====================================
  // RESET
  // =====================================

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

    Object.keys(keys).forEach(k => {
      keys[k] = false;
    });

    zoom = 1;
    cam = 0;
    camY = 0;

    updateCamera(true);
  }

  // =====================================
  // START GAME
  // =====================================

  window.startGame = () => {
    resetGame();
    gameStarted = true;
  };

  // RESTART BUTTON
  const again = document.querySelector("#again");

  if (again) {
    again.addEventListener("click", () => {
      resetGame();
      gameStarted = true;
    });
  }

  // =====================================
  // GAME LOOP
  // =====================================

  function loop(timestamp) {
    if (!lastTime) {
      lastTime = timestamp;
    }

    lastTime = timestamp;

    update();
    draw();

    requestAnimationFrame(loop);
  }

  resetGame();
  requestAnimationFrame(loop);

})();
