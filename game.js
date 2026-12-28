
(() => {
  const canvas = document.querySelector("#game");
  const g = canvas.getContext("2d");

  const W = 800;
  const H = 450;
  const worldWidth = 6000;
  const groundY = 385;
  const gravity = 0.65;

  let cam = 0;
  let gameOver = false;

  // BACKGROUND
  const bg = new Image();
  bg.src = "./assets/backgrounds/level1_school_morning_map.png";

  // CROUCH SPRITES
  const crouchSprites = {
    right: new Image(),
    left: new Image()
  };

  crouchSprites.right.src = "./assets/character/crouch/crouch_right.png";
  crouchSprites.left.src = "./assets/character/crouch/crouch_left.png";

  // CROUCH SIZE
  const CROUCH_SPRITE_SIZE = 120;
  const CROUCH_BOTTOM_RATIO = 447 / 512;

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
    crouching: false
  };

  // INPUT
  const keysDown = {
    left: false,
    right: false,
    jump: false,
    down: false
  };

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
      btn.setPointerCapture(e.pointerId);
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

    if (key === "arrowleft" || key === "a") setKey("left", true);
    if (key === "arrowright" || key === "d") setKey("right", true);

    if (key === "arrowup" || key === "w" || key === " ") {
      setKey("jump", true);
    }

    if (key === "arrowdown" || key === "s") setKey("down", true);

    if ([
      "arrowleft", "arrowright",
      "arrowup", "arrowdown", " "
    ].includes(key)) {
      e.preventDefault();
    }
  });

  document.addEventListener("keyup", e => {
    const key = e.key.toLowerCase();

    if (key === "arrowleft" || key === "a") setKey("left", false);
    if (key === "arrowright" || key === "d") setKey("right", false);

    if (key === "arrowup" || key === "w" || key === " ") {
      setKey("jump", false);
    }

    if (key === "arrowdown" || key === "s") setKey("down", false);
  });

  window.addEventListener("blur", () => {
    Object.keys(keysDown).forEach(k => {
      keysDown[k] = false;
    });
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

  // PLAYER DRAWING
  function drawPlayer() {
    const crouchImage = player.facing === 1
      ? crouchSprites.right
      : crouchSprites.left;

    if (
      player.crouching &&
      player.grounded &&
      crouchImage.complete &&
      crouchImage.naturalWidth > 0
    ) {
      const drawX =
        player.x + player.w / 2 - CROUCH_SPRITE_SIZE / 2;

      const drawY =
        groundY - (CROUCH_SPRITE_SIZE * CROUCH_BOTTOM_RATIO);

      g.drawImage(
        crouchImage,
        drawX,
        drawY,
        CROUCH_SPRITE_SIZE,
        CROUCH_SPRITE_SIZE
      );

      return;
    }

    // STANDING PLACEHOLDER
    g.save();

    const drawX = player.x + player.w / 2;
    const drawY = player.y;

    g.translate(drawX, drawY);
    g.scale(player.facing, 1);

    const h = player.h;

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

    g.restore();
  }

  // UPDATE
  function update() {
    if (gameOver) return;

    player.vx = 0;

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

    // JUMP
    if (keysDown.jump && player.grounded && !player.crouching) {
      player.vy = player.jump;
      player.grounded = false;
    }

    player.x += player.vx;

    player.vy += gravity;
    player.y += player.vy;

    // WORLD BOUNDARIES
    if (player.x < 0) player.x = 0;

    if (player.x > worldWidth - player.w) {
      player.x = worldWidth - player.w;
    }

    // GROUND COLLISION
    if (player.y + player.h >= groundY && player.vy >= 0) {
      player.y = groundY - player.h;
      player.vy = 0;
      player.grounded = true;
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

    Object.keys(keysDown).forEach(k => {
      keysDown[k] = false;
    });

    cam = 0;
    gameOver = false;
  }

  const restart = document.querySelector("#restart");
  const again = document.querySelector("#again");

  if (restart) restart.addEventListener("click", resetGame);
  if (again) again.addEventListener("click", resetGame);

  // GAME LOOP
  function loop() {
    update();
    draw();
    requestAnimationFrame(loop);
  }

  resetGame();
  loop();
})();
