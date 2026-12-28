
(() => {
  const canvas = document.querySelector("#game");
  if (!canvas) return;

  const g = canvas.getContext("2d");

  const W = 800;
  const H = 450;
  const worldWidth = 6000;
  const groundY = 385;
  const gravity = 0.65;

  let cam = 0;
  let lastTime = 0;
  let gameStarted = false;

  // BACKGROUND
  const bg = new Image();
  bg.src = "./assets/backgrounds/level1_school_morning_map.png";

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

    jumpsUsed: 0,
    maxJumps: 2,

    dashTimer: 0,
    dashCooldown: 0,
    dashSpeed: 11,
    dashDirection: 1,

    punchTimer: 0
  };

  // INPUT
  const keysDown = {
    left: false,
    right: false,
    jump: false,
    down: false
  };

  let previousJump = false;

  function setKey(name, value) {
    if (name in keysDown) {
      keysDown[name] = value;
    }
  }

  // ACTIONS
  function performAction(action) {
    if (!gameStarted) return;

    if (action === "dashForward" && player.dashCooldown <= 0) {
      player.dashTimer = 180;
      player.dashCooldown = 650;
      player.dashDirection = player.facing;
    }

    if (action === "dashBackward" && player.dashCooldown <= 0) {
      player.dashTimer = 180;
      player.dashCooldown = 650;
      player.dashDirection = -player.facing;
    }

    if (action === "punch") {
      player.punchTimer = 180;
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

    function release(e) {
      e.preventDefault();
      setKey(name, false);
    }

    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointercancel", release);
    btn.addEventListener("lostpointercapture", release);
  });

  // MOBILE ACTION BUTTONS
  document.querySelectorAll("[data-action]").forEach(btn => {
    btn.addEventListener("pointerdown", e => {
      e.preventDefault();
      performAction(btn.dataset.action);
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

    if (!e.repeat) {
      if (key === "e") performAction("dashForward");
      if (key === "q") performAction("dashBackward");
      if (key === "j") performAction("punch");
    }

    if ([
      "arrowleft", "arrowright",
      "arrowup", "arrowdown", " "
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
    Object.keys(keysDown).forEach(k => {
      keysDown[k] = false;
    });
    previousJump = false;
  });

  // BACKGROUND DRAWING
  function drawBackground() {
    g.fillStyle = "#87ceeb";
    g.fillRect(0, 0, W, H);

    if (!bg.complete || !bg.naturalWidth) return;

    const scale = H / bg.naturalHeight;
    const tileWidth = bg.naturalWidth * scale;
    const offset = cam % tileWidth;

    for (let x = -offset; x < W; x += tileWidth) {
      g.drawImage(bg, x, 0, tileWidth, H);
    }
  }

  // PLACEHOLDER CHARACTER
  function drawPlayer() {
    g.save();

    g.translate(
      player.x + player.w / 2,
      player.y
    );

    g.scale(player.facing, 1);

    // BODY
    g.fillStyle = "#263238";
    g.fillRect(
      -player.w / 2,
      0,
      player.w,
      player.h
    );

    // HEAD
    g.fillStyle = "#f0c5a0";
    g.fillRect(-12, -14, 24, 18);

    // HAIR
    g.fillStyle = "#30251f";
    g.fillRect(-13, -16, 26, 8);

    // EYE
    g.fillStyle = "#222";
    g.fillRect(8, -7, 3, 3);

    // CLOTHING
    g.fillStyle = "#a66a9c";
    g.fillRect(0, 5, 17, 5);

    // PUNCH EFFECT
    if (player.punchTimer > 0) {
      g.fillStyle = "#f0c5a0";
      g.fillRect(13, 7, 22, 9);

      g.strokeStyle = "#fff";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(32, 5);
      g.lineTo(43, 0);
      g.moveTo(35, 12);
      g.lineTo(48, 12);
      g.stroke();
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

    // NORMAL MOVEMENT
    if (!player.crouching && player.dashTimer <= 0) {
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
      player.vx = player.dashDirection * player.dashSpeed;
      player.dashTimer = Math.max(
        0,
        player.dashTimer - deltaMs
      );
    }

    // DOUBLE JUMP
    const jumpPressed = keysDown.jump && !previousJump;

    if (
      jumpPressed &&
      !player.crouching &&
      player.jumpsUsed < player.maxJumps
    ) {
      player.vy = player.jump;
      player.grounded = false;
      player.jumpsUsed++;
    }

    previousJump = keysDown.jump;

    // COOLDOWNS
    player.dashCooldown = Math.max(
      0,
      player.dashCooldown - deltaMs
    );

    player.punchTimer = Math.max(
      0,
      player.punchTimer - deltaMs
    );

    // PHYSICS
    player.x += player.vx;

    player.vy += gravity;
    player.y += player.vy;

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

    // CAMERA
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
