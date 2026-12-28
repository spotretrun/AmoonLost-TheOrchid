
(() => {
  "use strict";

  const canvas = document.querySelector("#game");
  if (!canvas) {
    console.error("Canvas #game tidak ditemukan.");
    return;
  }

  const g = canvas.getContext("2d");
  if (!g) {
    console.error("Canvas 2D tidak didukung.");
    return;
  }

  const W = 800;
  const H = 450;
  const worldWidth = 6000;
  const groundY = 385;
  const gravity = 0.65;

  // CAMERA
  let cam = 0;
  let camY = 0;
  let zoom = 1;

  const minZoom = 1.00;
  const maxZoom = 1.50;
  const zoomStep = 0.05;

  const cameraFocusX = 0.50;
  const cameraFocusY = 0.50;

  canvas.width = W;
  canvas.height = H;

  // GAME STATE
  let gameStarted = false;
  let paused = false;
  let confirmRestart = false;
  let dialogueNPC = null;
  let rafId = 0;

  const keys = {
    left: false,
    right: false,
    jump: false,
    down: false
  };

  // BACKGROUND
  const bg = new Image();
  bg.src = "./assets/backgrounds/background_baru.png";

  bg.onerror = () => {
    console.warn("Background gagal dimuat.");
  };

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

  // NPC DATA
  const npcs = [
    {
      id: 1,
      name: "Blue",
      type: "walker",
      x: 480,
      y: groundY - 45,
      w: 30,
      h: 45,
      speed: 1.1,
      direction: 1,
      minX: 350,
      maxX: 1150,
      stopped: false,
      color: "#2879d0",
      hair: "#34251e",
      dialogue: [
        "Hey! Nice weather today, isn't it?",
        "I usually take a walk around here.",
        "Well, see you around!"
      ],
      line: 0
    },
    {
      id: 2,
      name: "Pink",
      type: "standing",
      x: 920,
      y: groundY - 46,
      w: 30,
      h: 46,
      color: "#ec82b7",
      hair: "#553047",
      dialogue: [
        "Oh, hello there!",
        "It's peaceful here, don't you think?",
        "I hope you have a nice day."
      ],
      line: 0
    },
    {
      id: 3,
      name: "Black Rider",
      type: "bike",
      x: -200,
      y: groundY - 28,
      speed: 3,
      direction: 1,
      color: "#202020",
      bike: "sport"
    },
    {
      id: 4,
      name: "Green Rider",
      type: "bike",
      x: worldWidth + 200,
      y: groundY - 28,
      speed: 2.2,
      direction: -1,
      color: "#3c9c58",
      bike: "classic"
    }
  ];

  // INPUT HELPERS
  function clearKeys() {
    Object.keys(keys).forEach(k => keys[k] = false);
  }

  function setKey(name, value) {
    if (name in keys) keys[name] = value;
  }

  // MOBILE CONTROLS
  document.querySelectorAll("[data-k]").forEach(btn => {
    const name = btn.dataset.k;

    btn.addEventListener("pointerdown", e => {
      e.preventDefault();

      if (!gameStarted || paused || dialogueNPC) return;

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

  document.querySelectorAll("[data-action]").forEach(btn => {
    btn.addEventListener("pointerdown", e => {
      e.preventDefault();

      if (!gameStarted || paused || dialogueNPC) return;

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

    if (key === "escape") {
      if (confirmRestart) {
        confirmRestart = false;
      } else if (dialogueNPC) {
        closeDialogue();
      } else if (gameStarted) {
        togglePause();
      }
      return;
    }

    if (!gameStarted || paused || dialogueNPC) return;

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

    if ([
      "arrowleft",
      "arrowright",
      "arrowup",
      "arrowdown",
      " "
    ].includes(key)) {
      e.preventDefault();
    }

    if (key === "+" || key === "=") changeZoom(zoomStep);
    if (key === "-" || key === "_") changeZoom(-zoomStep);
    if (key === "j") punch();
    if (key === "q") dash(-1);
    if (key === "e") dash(1);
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

  window.addEventListener("blur", clearKeys);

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

  let pinchDistance = 0;
  let pinchStartZoom = 1;

  canvas.addEventListener("touchstart", e => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;

      pinchDistance = Math.hypot(dx, dy);
      pinchStartZoom = zoom;
    }
  }, { passive: true });

  canvas.addEventListener("touchmove", e => {
    if (e.touches.length === 2) {
      e.preventDefault();

      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const distance = Math.hypot(dx, dy);

      if (pinchDistance > 0) {
        zoom = Math.max(
          minZoom,
          Math.min(
            maxZoom,
            pinchStartZoom * distance / pinchDistance
          )
        );

        updateCamera(true);
      }
    }
  }, { passive: false });

  canvas.addEventListener("touchend", e => {
    if (e.touches.length < 2) pinchDistance = 0;
  });

  // PLAYER ACTIONS
  function dash(direction) {
    if (!gameStarted || paused || dialogueNPC) return;

    player.dashDirection = direction;
    player.dashTimer = 10;
    player.facing = direction;
  }

  function punch() {
    if (!gameStarted || paused || dialogueNPC) return;

    player.punching = true;
    player.punchTimer = 12;
  }

  // PAUSE AND RESTART
  function togglePause() {
    if (!gameStarted || dialogueNPC) return;

    paused = !paused;
    confirmRestart = false;
    clearKeys();
  }

  function askRestart() {
    confirmRestart = true;
  }

  function confirmRestartGame() {
    confirmRestart = false;
    paused = false;
    dialogueNPC = null;

    resetGame();
    gameStarted = true;
  }

  // NPC INTERACTION
  function talkToNPC(npc) {
    if (!gameStarted || paused || dialogueNPC) return;
    if (npc.type === "bike") return;

    if (npc.type === "walker") {
      npc.stopped = true;
    }

    dialogueNPC = npc;
    npc.line = 0;
    clearKeys();
  }

  function closeDialogue() {
    if (dialogueNPC && dialogueNPC.type === "walker") {
      dialogueNPC.stopped = false;
    }

    dialogueNPC = null;
  }

  function nextDialogue() {
    if (!dialogueNPC) return;

    dialogueNPC.line++;

    if (dialogueNPC.line >= dialogueNPC.dialogue.length) {
      closeDialogue();
    }
  }

  // CAMERA
  function updateCamera(snap = false) {
    const visibleWidth = W / zoom;
    const visibleHeight = H / zoom;

    const targetX =
      player.x + player.w / 2 -
      visibleWidth * cameraFocusX;

    const targetY =
      player.y + player.h / 2 -
      visibleHeight * cameraFocusY;

    const maxCamX = Math.max(0, worldWidth - visibleWidth);
    const maxCamY = Math.max(0, H - visibleHeight);

    const wantedX = Math.max(0, Math.min(targetX, maxCamX));
    const wantedY = Math.max(0, Math.min(targetY, maxCamY));

    if (snap) {
      cam = wantedX;
      camY = wantedY;
    } else {
      cam += (wantedX - cam) * 0.12;
      camY += (wantedY - camY) * 0.14;
    }
  }

  // NPC UPDATE
  function updateNPCs() {
    const walker = npcs[0];

    if (!walker.stopped && dialogueNPC !== walker) {
      walker.x += walker.speed * walker.direction;

      if (walker.x >= walker.maxX) {
        walker.x = walker.maxX;
        walker.direction = -1;
      }

      if (walker.x <= walker.minX) {
        walker.x = walker.minX;
        walker.direction = 1;
      }
    }

    const rider1 = npcs[2];
    const rider2 = npcs[3];

    rider1.x += rider1.speed * rider1.direction;

    if (rider1.x > worldWidth + 200) {
      rider1.x = -200;
    }

    rider2.x += rider2.speed * rider2.direction;

    if (rider2.x < -200) {
      rider2.x = worldWidth + 200;
    }
  }

  // DRAW PERSON
  function drawPerson(npc) {
    g.save();

    g.translate(npc.x, npc.y);
    g.scale(npc.direction || 1, 1);

    g.fillStyle = "#25252a";
    g.fillRect(-9, 29, 7, 16);
    g.fillRect(2, 29, 7, 16);

    g.fillStyle = "#222";
    g.fillRect(-11, 42, 10, 4);
    g.fillRect(1, 42, 10, 4);

    g.fillStyle = npc.color;
    g.fillRect(-11, 10, 22, 21);
    g.fillRect(-15, 13, 5, 16);
    g.fillRect(10, 13, 5, 16);

    g.fillStyle = "#efc4a4";
    g.fillRect(-9, -7, 18, 19);

    g.fillStyle = npc.hair;

    if (npc.id === 2) {
      g.fillRect(-11, -10, 22, 8);
      g.fillRect(-12, -4, 5, 19);
      g.fillRect(7, -4, 5, 19);
    } else {
      g.fillRect(-10, -10, 20, 7);
      g.fillRect(-10, -5, 4, 6);
    }

    g.fillStyle = "#242424";
    g.fillRect(3, 0, 2, 2);

    g.restore();
  }

  // DRAW MOTORCYCLE
  function drawMotorcycle(npc) {
    g.save();

    g.translate(npc.x, npc.y);
    g.scale(npc.direction, 1);

    g.fillStyle = "#151515";

    g.beginPath();
    g.arc(-22, 22, 9, 0, Math.PI * 2);
    g.fill();

    g.beginPath();
    g.arc(25, 22, 9, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = "#999";

    g.beginPath();
    g.arc(-22, 22, 3, 0, Math.PI * 2);
    g.fill();

    g.beginPath();
    g.arc(25, 22, 3, 0, Math.PI * 2);
    g.fill();

    g.fillStyle =
      npc.bike === "sport" ? "#b52c35" : "#d6b34d";

    if (npc.bike === "sport") {
      g.beginPath();
      g.moveTo(-18, 12);
      g.lineTo(-5, 2);
      g.lineTo(15, 5);
      g.lineTo(28, 14);
      g.lineTo(5, 18);
      g.closePath();
      g.fill();
    } else {
      g.fillRect(-17, 8, 39, 10);
      g.fillRect(-8, 3, 18, 6);
    }

    g.fillStyle = "#222";
    g.fillRect(-7, 0, 18, 5);

    g.fillStyle = npc.color;
    g.fillRect(-5, -17, 15, 18);

    g.fillStyle = "#efc4a4";
    g.fillRect(0, -30, 13, 13);

    g.fillStyle =
      npc.id === 3 ? "#242424" : "#398c54";

    g.beginPath();
    g.arc(6, -27, 8, Math.PI, 0);
    g.fill();
    g.fillRect(6, -28, 9, 4);

    g.strokeStyle = "#333";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(16, 6);
    g.lineTo(25, 0);
    g.stroke();

    g.restore();
  }

  function drawNPCs() {
    npcs.forEach(npc => {
      if (npc.type === "bike") {
        drawMotorcycle(npc);
      } else {
        drawPerson(npc);
      }
    });
  }

  // BACKGROUND
  function drawBackground() {
    g.fillStyle = "#87ceeb";
    g.fillRect(0, 0, worldWidth, H);

    if (bg.complete && bg.naturalWidth > 0) {
      const scale = H / bg.naturalHeight;
      const tileWidth = bg.naturalWidth * scale;

      const startX = Math.max(
        0,
        Math.floor(cam / tileWidth) * tileWidth
      );

      const endX = Math.min(
        worldWidth,
        cam + W / zoom + tileWidth
      );

      for (let x = startX; x < endX; x += tileWidth) {
        g.drawImage(bg, x, 0, tileWidth, H);
      }
    } else {
      g.fillStyle = "#6fba68";
      g.fillRect(0, groundY, worldWidth, H - groundY);

      g.fillStyle = "#777";
      g.fillRect(0, groundY - 22, worldWidth, 22);

      g.fillStyle = "#d8d8d8";
      g.fillRect(0, groundY - 25, worldWidth, 3);
    }
  }

  // PLAYER DRAWING
  function drawPlayer() {
    g.save();

    g.translate(player.x + player.w / 2, player.y);
    g.scale(player.facing, 1);

    const h = player.h;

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

    g.fillStyle = "#263238";
    g.fillRect(-player.w / 2, 0, player.w, h);

    g.fillStyle = "#f0c5a0";
    g.fillRect(-12, -14, 24, 18);

    g.fillStyle = "#30251f";
    g.fillRect(-13, -16, 26, 8);

    g.fillStyle = "#222";
    g.fillRect(8, -7, 3, 3);

    g.fillStyle = "#a66a9c";
    g.fillRect(0, 5, 17, 5);

    if (player.punching) {
      g.fillStyle = "#f0c5a0";
      g.fillRect(15, 12, 22, 8);
    }

    g.restore();
  }

  // UI HELPERS
  function roundedRect(x, y, w, h, r, color) {
    r = Math.min(r, w / 2, h / 2);

    g.fillStyle = color;
    g.beginPath();

    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w, y + r);

    g.lineTo(x + w, y + h - r);
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);

    g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r);

    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);

    g.closePath();
    g.fill();
  }

  function drawButton(x, y, w, h, label, color) {
    roundedRect(x, y, w, h, 9, color);

    g.fillStyle = "#fff";
    g.font = "bold 17px Arial";
    g.textAlign = "center";
    g.textBaseline = "middle";

    g.fillText(label, x + w / 2, y + h / 2);
  }

  // PAUSE BUTTON
  function drawPauseButton() {
    roundedRect(
      W - 54, 12, 42, 38, 8,
      "rgba(0,0,0,0.72)"
    );

    g.fillStyle = "#fff";
    g.fillRect(W - 40, 22, 5, 18);
    g.fillRect(W - 28, 22, 5, 18);
  }

  // PAUSE MENU
  function drawPauseMenu() {
    g.fillStyle = "rgba(0,0,0,0.65)";
    g.fillRect(0, 0, W, H);

    roundedRect(230, 85, 340, 280, 18, "#252936");

    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "bold 30px Arial";
    g.fillText("PAUSED", 400, 135);

    drawButton(300, 180, 200, 48, "RESUME", "#348b59");
    drawButton(300, 245, 200, 48, "RESTART", "#a94b4b");
  }

  // RESTART CONFIRMATION
  function drawRestartConfirmation() {
    g.fillStyle = "rgba(0,0,0,0.78)";
    g.fillRect(0, 0, W, H);

    roundedRect(155, 115, 490, 220, 16, "#252936");

    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "bold 21px Arial";

    g.fillText(
      "Are you sure you want to",
      400,
      165
    );

    g.fillText(
      "restart the game?",
      400,
      195
    );

    drawButton(235, 240, 140, 48, "YES", "#348b59");
    drawButton(425, 240, 140, 48, "NO", "#a94b4b");
  }

  // NPC DIALOGUE
  function drawDialogue() {
    if (!dialogueNPC) return;

    g.fillStyle = "rgba(0,0,0,0.45)";
    g.fillRect(0, 0, W, H);

    roundedRect(45, 295, 710, 125, 13, "#202633");

    g.strokeStyle = "#a66a9c";
    g.lineWidth = 3;
    g.strokeRect(45, 295, 710, 125);

    g.fillStyle = "#d99bc8";
    g.font = "bold 18px Arial";
    g.textAlign = "left";
    g.textBaseline = "middle";

    g.fillText(dialogueNPC.name, 70, 322);

    g.fillStyle = "#fff";
    g.font = "17px Arial";

    g.fillText(
      dialogueNPC.dialogue[dialogueNPC.line] || "...",
      70,
      357
    );

    g.fillStyle = "#c6c6c6";
    g.font = "12px Arial";
    g.textAlign = "right";

    g.fillText("TAP TO CONTINUE", 725, 397);
  }

  // UPDATE
  function update() {
    if (!gameStarted || paused || dialogueNPC) return;

    player.vx = 0;

    const wasCrouching = player.crouching;
    player.crouching = keys.down && player.grounded;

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
      player.vx = player.dashDirection * 11;
      player.dashTimer--;
    }

    // JUMP
    if (keys.jump && player.grounded && !player.crouching) {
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

    // GROUND
    if (player.y + player.h >= groundY && player.vy >= 0) {
      player.y = groundY - player.h;
      player.vy = 0;
      player.grounded = true;
    } else {
      player.grounded = false;
    }

    // PUNCH TIMER
    if (player.punchTimer > 0) {
      player.punchTimer--;
    } else {
      player.punching = false;
    }

    updateNPCs();
    updateCamera();
  }

  // DRAW
  function draw() {
    g.clearRect(0, 0, W, H);

    g.save();

    g.translate(W / 2, H / 2);
    g.scale(zoom, zoom);
    g.translate(-W / 2 - cam, -H / 2 - camY);

    drawBackground();
    drawNPCs();
    drawPlayer();

    g.restore();

    if (gameStarted) drawPauseButton();
    if (dialogueNPC) drawDialogue();
    if (paused) drawPauseMenu();
    if (confirmRestart) drawRestartConfirmation();
  }

  // CANVAS CLICK / NPC TAP
  canvas.addEventListener("click", e => {
    const rect = canvas.getBoundingClientRect();

    const sx = (e.clientX - rect.left) * W / rect.width;
    const sy = (e.clientY - rect.top) * H / rect.height;

    if (!gameStarted) return;

    // RESTART CONFIRMATION
    if (confirmRestart) {
      if (
        sx >= 235 && sx <= 375 &&
        sy >= 240 && sy <= 288
      ) {
        confirmRestartGame();
      } else if (
        sx >= 425 && sx <= 565 &&
        sy >= 240 && sy <= 288
      ) {
        confirmRestart = false;
      }
      return;
    }

    // PAUSE MENU
    if (paused) {
      if (
        sx >= 300 && sx <= 500 &&
        sy >= 180 && sy <= 228
      ) {
        togglePause();
      } else if (
        sx >= 300 && sx <= 500 &&
        sy >= 245 && sy <= 293
      ) {
        askRestart();
      }
      return;
    }

    // DIALOGUE
    if (dialogueNPC) {
      nextDialogue();
      return;
    }

    // PAUSE BUTTON
    if (
      sx >= W - 62 && sx <= W &&
      sy >= 5 && sy <= 58
    ) {
      togglePause();
      return;
    }

    // SCREEN TO WORLD COORDINATES
    const worldX =
      (sx - W / 2) / zoom + W / 2 + cam;

    const worldY =
      (sy - H / 2) / zoom + H / 2 + camY;

    // NPC TAP
    for (const npc of npcs) {
      if (npc.type === "bike") continue;

      const left = npc.x - 22;
      const right = npc.x + 22;
      const top = npc.y - 14;
      const bottom = npc.y + npc.h + 5;

      if (
        worldX >= left &&
        worldX <= right &&
        worldY >= top &&
        worldY <= bottom
      ) {
        const distance = Math.abs(
          (player.x + player.w / 2) - npc.x
        );

        if (distance <= 150) {
          talkToNPC(npc);
        }

        return;
      }
    }
  });

  // RESET GAME
  function resetGame() {
    player.x = 80;
    player.y = groundY - pt rider2 = npcs[3];

    rider1.x += rider1.speed * rider1.direction;

    if (rider1.x > worldWidth + 200) {
      rider1.x = -200;
    }

    rider2.x += rider2.speed * rider2.direction;

    if (rider2.x < -200) {
      rider2.x = worldWidth + 200;
    }
  }

  // =====================================
  // NPC DRAWING
  // =====================================

  function drawPerson(npc) {
    g.save();

    g.translate(npc.x, npc.y);
    g.scale(npc.direction || 1, 1);

    // Legs
    g.fillStyle = "#25252a";
    g.fillRect(-9, 29, 7, 16);
    g.fillRect(2, 29, 7, 16);

    // Shoes
    g.fillStyle = "#222";
    g.fillRect(-11, 42, 10, 4);
    g.fillRect(1, 42, 10, 4);

    // Body
    g.fillStyle = npc.color;
    g.fillRect(-11, 10, 22, 21);

    // Arms
    g.fillStyle = npc.color;
    g.fillRect(-15, 13, 5, 16);
    g.fillRect(10, 13, 5, 16);

    // Head
    g.fillStyle = "#efc4a4";
    g.fillRect(-9, -7, 18, 19);

    // Hair
    g.fillStyle = npc.hair;

    if (npc.id === 2) {
      g.fillRect(-11, -10, 22, 8);
      g.fillRect(-12, -4, 5, 19);
      g.fillRect(7, -4, 5, 19);
    } else {
      g.fillRect(-10, -10, 20, 7);
      g.fillRect(-10, -5, 4, 6);
    }

    // Eyes
    g.fillStyle = "#242424";
    g.fillRect(3, 0, 2, 2);

    g.restore();
  }

  function drawMotorcycle(npc) {
    g.save();

    g.translate(npc.x, npc.y);
    g.scale(npc.direction, 1);

    // Wheels
    g.fillStyle = "#151515";

    g.beginPath();
    g.arc(-22, 22, 9, 0, Math.PI * 2);
    g.fill();

    g.beginPath();
    g.arc(25, 22, 9, 0, Math.PI * 2);
    g.fill();

    // Wheel centers
    g.fillStyle = "#999";

    g.beginPath();
    g.arc(-22, 22, 3, 0, Math.PI * 2);
    g.fill();

    g.beginPath();
    g.arc(25, 22, 3, 0, Math.PI * 2);
    g.fill();

    // Motorcycle body
    g.fillStyle = npc.bike === "sport" ? "#b52c35" : "#d6b34d";

    if (npc.bike === "sport") {
      g.beginPath();
      g.moveTo(-18, 12);
      g.lineTo(-5, 2);
      g.lineTo(15, 5);
      g.lineTo(28, 14);
      g.lineTo(5, 18);
      g.lineTo(-18, 12);
      g.fill();
    } else {
      g.fillRect(-17, 8, 39, 10);
      g.fillRect(-8, 3, 18, 6);
    }

    // Seat
    g.fillStyle = "#222";
    g.fillRect(-7, 0, 18, 5);

    // Rider body
    g.fillStyle = npc.color;
    g.fillRect(-5, -17, 15, 18);

    // Rider head
    g.fillStyle = "#efc4a4";
    g.fillRect(0, -30, 13, 13);

    // Helmet
    g.fillStyle = npc.id === 3 ? "#242424" : "#398c54";
    g.beginPath();
    g.arc(6, -27, 8, Math.PI, 0);
    g.fill();
    g.fillRect(6, -28, 9, 4);

    // Handle
    g.strokeStyle = "#333";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(16, 6);
    g.lineTo(25, 0);
    g.stroke();

    g.restore();
  }

  function drawNPCs() {
    npcs.forEach(npc => {
      if (npc.type === "bike") {
        drawMotorcycle(npc);
      } else {
        drawPerson(npc);
      }
    });
  }

  // =====================================
  // BACKGROUND
  // =====================================

  function drawBackground() {
    g.fillStyle = "#87ceeb";
    g.fillRect(0, 0, worldWidth, H);

    if (!bg.complete || !bg.naturalWidth) return;

    const scale = H / bg.naturalHeight;
    const tileWidth = bg.naturalWidth * scale;

    const startX = Math.max(
      0,
      Math.floor(cam / tileWidth) * tileWidth
    );

    const endX = Math.min(
      worldWidth,
      cam + W / zoom + tileWidth
    );

    for (let x = startX; x < endX; x += tileWidth) {
      g.drawImage(bg, x, 0, tileWidth, H);
    }
  }

  // =====================================
  // PLAYER DRAWING
  // =====================================

  function drawPlayer() {
    g.save();

    g.translate(player.x + player.w / 2, player.y);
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

    // Punch
    if (player.punching) {
      g.fillStyle = "#f0c5a0";
      g.fillRect(15, 12, 22, 8);
    }

    g.restore();
  }

  // =====================================
  // UI HELPERS
  // =====================================

  function roundedRect(x, y, w, h, radius, color) {
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(x, y, w, h, radius);
    g.fill();
  }

  function drawButton(x, y, w, h, label, color) {
    roundedRect(x, y, w, h, 9, color);

    g.fillStyle = "#fff";
    g.font = "bold 17px Arial";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(label, x + w / 2, y + h / 2);
  }

  // =====================================
  // PAUSE BUTTON
  // =====================================

  function drawPauseButton() {
    roundedRect(W - 54, 12, 42, 38, 8, "rgba(0,0,0,0.65)");

    g.fillStyle = "#fff";
    g.fillRect(W - 40, 22, 5, 18);
    g.fillRect(W - 28, 22, 5, 18);
  }

  // =====================================
  // PAUSE MENU
  // =====================================

  function drawPauseMenu() {
    g.fillStyle = "rgba(0,0,0,0.65)";
    g.fillRect(0, 0, W, H);

    roundedRect(230, 85, 340, 280, 18, "#252936");

    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "bold 30px Arial";
    g.fillText("PAUSED", 400, 135);

    drawButton(300, 180, 200, 48, "RESUME", "#348b59");
    drawButton(300, 245, 200, 48, "RESTART", "#a94b4b");
  }

  // =====================================
  // RESTART CONFIRMATION
  // =====================================

  function drawRestartConfirmation() {
    g.fillStyle = "rgba(0,0,0,0.78)";
    g.fillRect(0, 0, W, H);

    roundedRect(155, 115, 490, 220, 16, "#252936");

    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "bold 21px Arial";

    g.fillText(
      "Are you sure you want to",
      400,
      165
    );

    g.fillText(
      "restart the game?",
      400,
      195
    );

    drawButton(235, 240, 140, 48, "YES", "#348b59");
    drawButton(425, 240, 140, 48, "NO", "#a94b4b");
  }

  // =====================================
  // NPC DIALOGUE
  // =====================================

  function drawDialogue() {
    if (!dialogueNPC) return;

    g.fillStyle = "rgba(0,0,0,0.45)";
    g.fillRect(0, 0, W, H);

    roundedRect(45, 295, 710, 125, 13, "#202633");

    g.strokeStyle = "#a66a9c";
    g.lineWidth = 3;
    g.strokeRect(45, 295, 710, 125);

    g.fillStyle = "#d99bc8";
    g.font = "bold 18px Arial";
    g.textAlign = "left";
    g.textBaseline = "middle";

    g.fillText(dialogueNPC.name, 70, 322);

    g.fillStyle = "#fff";
    g.font = "17px Arial";

    g.fillText(
      dialogueNPC.dialogue[dialogueNPC.line],
      70,
      357
    );

    g.fillStyle = "#c6c6c6";
    g.font = "12px Arial";
    g.textAlign = "right";

    g.fillText(
      "TAP TO CONTINUE",
      725,
      397
    );
  }

  // =====================================
  // UPDATE
  // =====================================

  function update() {
    if (!gameStarted || paused || dialogueNPC) return;

    player.vx = 0;

    // CROUCH
    const wasCrouching = player.crouching;

    player.crouching = keys.down && player.grounded;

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
      player.vx = player.dashDirection * 11;
      player.dashTimer--;
    }

    // JUMP
    if (keys.jump && player.grounded && !player.crouching) {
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

    // GROUND
    if (player.y + player.h >= groundY && player.vy >= 0) {
      player.y = groundY - player.h;
      player.vy = 0;
      player.grounded = true;
    } else {
      player.grounded = false;
    }

    // PUNCH TIMER
    if (player.punchTimer > 0) {
      player.punchTimer--;
    } else {
      player.punching = false;
    }

    updateNPCs();
    updateCamera();
  }

  // =====================================
  // DRAW
  // =====================================

  function draw() {
    g.clearRect(0, 0, W, H);

    g.save();

    g.translate(W / 2, H / 2);
    g.scale(zoom, zoom);
    g.translate(-W / 2 - cam, -H / 2 - camY);

    drawBackground();
    drawNPCs();
    drawPlayer();

    g.restore();

    // UI berada di koordinat layar
    if (gameStarted) {
      drawPauseButton();
    }

    if (dialogueNPC) {
      drawDialogue();
    }

    if (paused) {
      drawPauseMenu();
    }

    if (confirmRestart) {
      drawRestartConfirmation();
    }
  }

  // =====================================
  // CANVAS CLICK / NPC TAP
  // =====================================

  canvas.addEventListener("click", e => {
    const rect = canvas.getBoundingClientRect();

    const sx = (e.clientX - rect.left) * W / rect.width;
    const sy = (e.clientY - rect.top) * H / rect.height;

    if (!gameStarted) return;

    // RESTART CONFIRMATION
    if (confirmRestart) {
      if (
        sx >= 235 && sx <= 375 &&
        sy >= 240 && sy <= 288
      ) {
        confirmRestartGame();
      } else if (
        sx >= 425 && sx <= 565 && 
        sy >= 240 && sy <= 288
      ) {
        confirmRestart = false;
      }
      return;
    }

    // PAUSE MENU
    if (paused) {
      if (
        sx >= 300 && sx <= 500 &&
        sy >= 180 && sy <= 228
      ) {
        togglePause();
      } else if (
        sx >= 300 && sx <= 500 &&
        sy >= 245 && sy <= 293
      ) {
        askRestart();
      }
      return;
    }

    // DIALOGUE
    if (dialogueNPC) {
      nextDialogue();
      return;
    }

    // PAUSE BUTTON
    if (
      sx >= W - 62 && sx <= W &&
      sy >= 5 && sy <= 58
    ) {
      togglePause();
      return;
    }

    // SCREEN TO WORLD COORDINATES
const worldX =
      (sx - W / 2) / zoom + W / 2 + cam;

    const worldY =
      (sy - H / 2) / zoom + H / 2 + camY;

    // NPC TAP
    for (const npc of npcs) {
      if (npc.type === "bike") continue;

      const left = npc.x - 22;
      const right = npc.x + 22;
      const top = npc.y - 14;
      const bottom = npc.y + npc.h + 5;

      if (
        worldX >= left &&
        worldX <= right &&
        worldY >= top &&
        worldY <= bottom
      ) {
        const distance = Math.abs(
          (player.x + player.w / 2) - npc.x
        );

        if (distance <= 150) {
          talkToNPC(npc);
        }

        return;
      }
    }
  });

  // RESET GAME
  function resetGame() {
    player.x = 80;
    player.y = groundY - player.standingH;
    player.w = 34;
    player.h = player.standingH;

    player.vx = 0;
    player.vy = 0;
    player.grounded = true;
    player.facing = 1;
    player.crouching = false;
    player.punching = false;
    player.punchTimer = 0;
    player.dashTimer = 0;
    player.dashDirection = 1;

    npcs[0].x = 480;
    npcs[0].direction = 1;
    npcs[0].stopped = false;
    npcs[0].line = 0;

    npcs[1].x = 920;
    npcs[1].line = 0;

    npcs[2].x = -200;
    npcs[3].x = worldWidth + 200;

    cam = 0;
    camY = 0;
    zoom = 1;

    clearKeys();
    updateCamera(true);
  }

  // GAME LOOP
  function frame() {
    update();
    draw();

    rafId = requestAnimationFrame(frame);
  }

  // START GAME
  window.startGame = function () {
    if (rafId) {
      cancelAnimationFrame(rafId);
    }

    resetGame();

    gameStarted = true;
    paused = false;
    confirmRestart = false;
    dialogueNPC = null;

    draw();
    rafId = requestAnimationFrame(frame);
  };

  window.pauseGame = togglePause;
  window.restartGame = askRestart;

  // OLD RESTART BUTTON SUPPORT
  const againButton = document.querySelector("#again");

  if (againButton) {
    againButton.addEventListener("click", e => {
      e.preventDefault();
      askRestart();
    });
  }

  // INITIAL FRAME
resetGame();
  draw();

})();
