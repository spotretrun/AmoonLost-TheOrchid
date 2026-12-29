(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const g = canvas && canvas.getContext("2d");
  if (!canvas || !g) {
    console.error("Canvas #game / 2D context tidak tersedia.");
    window.dispatchEvent(new CustomEvent("amoon-game-error", {
      detail: "Canvas tidak ditemukan atau Canvas 2D tidak didukung."
    }));
    return;
  }

  const W = 800, H = 450, WORLD = 6000, GROUND = 270, GRAVITY = 0.65;
  canvas.width = W;
  canvas.height = H;

  let cameraX = 0, cameraY = 0, zoom = 1;
  const MIN_ZOOM = 1, MAX_ZOOM = 1.5, ZOOM_STEP = 0.05;
  let started = false, paused = false, confirmRestart = false;
  let dialogue = null, raf = 0;
  let interior = null, toast = "", toastTimer = 0;

  const keys = { left: false, right: false, up: false, jump: false, down: false };
  const player = {
    x: 80, y: GROUND - 48, w: 34, h: 48, standingH: 48, crouchH: 27,
    vx: 0, vy: 0, speed: 4, jumpPower: -12, grounded: true, facing: 1,
    crouching: false, depth: 0, punching: false, punchTimer: 0,
    dashTimer: 0, dashDirection: 1, walkPhase: 0, sitting: false
  };

  const sidewalkY = GROUND - 72;

  const npcs = [
    { id: 1, name: "Bagas", gender: "male", type: "walker", x: 480, y: sidewalkY, w: 30, h: 45, speed: 1.1, direction: 1, minX: 350, maxX: 1150, stopped: false, color: "#2879d0", hair: "#34251e", pattern: "plain", dialogue: ["Hey! Nice weather today, isn't it?", "I usually take a walk around here.", "Well, see you around!"], line: 0 },
    { id: 2, name: "Putri", gender: "female", type: "standing", x: 920, y: sidewalkY, w: 30, h: 46, color: "#ec82b7", hair: "#553047", pattern: "plain", dialogue: ["Oh, hello there!", "It's peaceful here, don't you think?", "I hope you have a nice day."], line: 0 },
    { id: 3, name: "Black Rider", type: "bike", x: -200, y: GROUND - 28, speed: 3, direction: 1, color: "#202020", bike: "sport" },
    { id: 4, name: "Green Rider", type: "bike", x: WORLD + 200, y: GROUND - 28, speed: 2.2, direction: -1, color: "#3c9c58", bike: "classic" },
    { id: 5, name: "Pahri", gender: "male", type: "walker", x: 1250, y: sidewalkY, w: 30, h: 45, speed: 0.85, direction: 1, minX: 1180, maxX: 1650, stopped: false, color: "#e6a23c", hair: "#38251c", pattern: "stripes", dialogue: ["I like taking the long way home.", "The evening air feels nice.", "See you later!"], line: 0 },
    { id: 6, name: "Yola", gender: "female", type: "standing", x: 1780, y: sidewalkY, w: 30, h: 45, color: "#9b70c7", hair: "#29213b", pattern: "dots", dialogue: ["I'm waiting for a friend.", "They said they'd be here soon.", "Have a good day!"], line: 0 },
    { id: 7, name: "Red Rider", type: "bike", x: -900, y: GROUND - 28, speed: 2.6, direction: 1, color: "#bd3945", bike: "sport" },
    { id: 8, name: "Iki", gender: "male", type: "walker", x: 2250, y: sidewalkY, w: 30, h: 45, speed: 1, direction: -1, minX: 2050, maxX: 2350, stopped: false, color: "#4b9a78", hair: "#27211c", pattern: "plaid", dialogue: ["I walk here every afternoon.", "It helps me clear my head.", "Take care!"], line: 0 },
    { id: 9, name: "Zahra", gender: "female", type: "standing", x: 2700, y: sidewalkY, w: 30, h: 45, color: "#e77b68", hair: "#57362d", pattern: "stripes", dialogue: ["That shop has the best snacks.", "Maybe I'll stop by later.", "Bye!"], line: 0 },
    { id: 10, name: "Yellow Rider", type: "bike", x: WORLD + 900, y: GROUND - 28, speed: 2.9, direction: -1, color: "#d5a52e", bike: "classic" },
    { id: 11, name: "Putra", gender: "male", type: "walker", x: 3400, y: sidewalkY, w: 30, h: 45, speed: 0.75, direction: 1, minX: 3300, maxX: 3750, stopped: false, color: "#4e78b8", hair: "#30231d", pattern: "dots", dialogue: ["The road gets busy around this time.", "I prefer walking on the sidewalk.", "See you around!"], line: 0 },
    { id: 12, name: "Adinda", gender: "female", type: "standing", x: 4050, y: sidewalkY, w: 30, h: 45, color: "#d66aa5", hair: "#3a2739", pattern: "plaid", dialogue: ["I love the little flowers nearby.", "They make this place feel warmer.", "Have a lovely day!"], line: 0 },
    { id: 13, name: "Blue Rider", type: "bike", x: -1500, y: GROUND - 28, speed: 2.4, direction: 1, color: "#3978c4", bike: "sport" },
    { id: 14, name: "Jono", gender: "male", type: "walker", x: 4850, y: sidewalkY, w: 30, h: 45, speed: 0.9, direction: -1, minX: 4700, maxX: 5050, stopped: false, color: "#8a9b45", hair: "#30271e", pattern: "stripes", dialogue: ["Almost sunset. Time flies, huh?", "I should head back soon.", "Until next time!"], line: 0 },
    { id: 15, name: "Yasmin", gender: "female", type: "standing", x: 5450, y: sidewalkY, w: 30, h: 45, color: "#e4e0d8", hair: "#6b526f", pattern: "plaid", dialogue: ["Sometimes a quiet walk is enough.", "I hope you find what you're looking for.", "Goodbye for now."], line: 0 }
  ];

  const bg = new Image();
  bg.src = "./assets/backgrounds/background.png";
  bg.onerror = () => console.warn("background.png tidak ditemukan; memakai latar cadangan.");

  const roadImg = new Image();
  roadImg.src = "./assets/backgrounds/road.png";

  const shopAssets = {
    tokoaa: new Image(),
    tokonail: new Image(),
    tokgalon: new Image()
  };

  shopAssets.tokoaa.src = "./assets/props/tokoaa.png";
  shopAssets.tokonail.src = "./assets/props/tokonail.png";
  shopAssets.tokgalon.src = "./assets/props/tokgalon.png";

  const shops = [
    {
      id: "tokoaa",
      name: "Toko Aa",
      x: 120,
      scale: 0.38,
      floorPixel: 876,
      doorX: 265,
      roomLeft: 145,
      roomRight: 390,
      cashierX: 305
    },
    {
      id: "tokonail",
      name: "Toko Nail",
      x: 485,
      scale: 0.38,
      floorPixel: 687,
      doorX: 620,
      roomLeft: 515,
      roomRight: 745,
      cashierX: 675,
      benchX: 590
    },
    {
      id: "tokgalon",
      name: "Agen Gas & Galon",
      x: 850,
      scale: 0.38,
      floorPixel: 840,
      doorX: 1010,
      roomLeft: 875,
      roomRight: 1125,
      cashierX: 1015
    }
  ];

  const shopImageReady = id =>
    shopAssets[id] &&
    shopAssets[id].complete &&
    shopAssets[id].naturalWidth > 0;

  function showToast(message) {
    toast = message;
    toastTimer = 150;
  }

  function enterShop(shop) {
    interior = shop;
    player.x = Math.max(
      shop.roomLeft + 12,
      Math.min(shop.roomRight - player.w - 12, shop.doorX)
    );
    player.depth = -24;
    player.y = GROUND - player.h;
    player.vx = 0;
    player.vy = 0;
    player.grounded = true;
    player.sitting = false;
    clearKeys();
    showToast("Masuk: " + shop.name);
  }

  function leaveShop() {
    if (!interior) return;
    const shop = interior;
    interior = null;
    player.x = shop.doorX;
    player.depth = 0;
    player.y = GROUND - player.h;
    player.vx = 0;
    player.vy = 0;
    player.grounded = true;
    player.sitting = false;
    clearKeys();
    showToast("Keluar dari " + shop.name);
  }

  function interact() {
    if (!started || paused || dialogue) return;

    if (!interior) {
      const nearNpc = npcs.find(n =>
        n.type !== "bike" &&
        Math.abs((player.x + player.w / 2) - n.x) < 55
      );
      if (nearNpc) {
        talk(nearNpc);
        return;
      }

      const nearDoor = shops.find(shop =>
        Math.abs(player.x + player.w / 2 - shop.doorX) < 48
      );
      if (nearDoor) {
        enterShop(nearDoor);
        return;
      }

      showToast("Dekati pintu toko atau warga untuk berinteraksi.");
      return;
    }

    const px = player.x + player.w / 2;
    const benchDistance =
      interior.benchX === undefined
        ? Infinity
        : Math.abs(px - interior.benchX);
    const cashierDistance = Math.abs(px - interior.cashierX);

    if (benchDistance < 42 && benchDistance < cashierDistance) {
      player.sitting = !player.sitting;
      player.vx = 0;
      player.dashTimer = 0;
      showToast(
        player.sitting
          ? "Pemain duduk. Tekan INTERACT lagi untuk berdiri."
          : "Pemain berdiri."
      );
      return;
    }

    if (cashierDistance < 52) {
      showToast(
        "Kasir " + interior.name +
        " — sistem belanja akan ditambahkan nanti."
      );
      return;
    }

    showToast("Tidak ada interaksi di dekat sini.");
  }

  function clearKeys() {
    Object.keys(keys).forEach(k => keys[k] = false);
  }

  function setKey(k, v) {
    if (k in keys) keys[k] = v;
  }

  function updateCamera(snap = false) {
    const vw = W / zoom;
    const vh = H / zoom;

    const tx = player.x + player.w / 2 - vw * 0.5;
    const ty = player.y + player.h / 2 + player.depth - vh * 0.5;

    const maxX = Math.max(0, WORLD - vw);
    const maxY = Math.max(0, H - vh);

    const x = Math.max(0, Math.min(tx, maxX));
    const y = Math.max(0, Math.min(ty, maxY));

    if (snap) {
      cameraX = x;
      cameraY = y;
    } else {
      cameraX += (x - cameraX) * 0.12;
      cameraY += (y - cameraY) * 0.14;
    }
  }

  function changeZoom(amount) {
    zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom + amount));
    updateCamera(true);
  }

  function dash() {
    if (!started || paused || dialogue || player.sitting) return;
    player.dashDirection = player.facing;
    player.dashTimer = 10;
  }

  function punch() {
    if (!started || paused || dialogue || player.sitting) return;
    player.punching = true;
    player.punchTimer = 12;
  }

  function resetGame() {
    interior = null;
    dialogue = null;
    toast = "";
    toastTimer = 0;
    player.x = 80;
    player.y = GROUND - player.standingH;
    player.h = player.standingH;
    player.vx = 0;
    player.vy = 0;
    player.grounded = true;
    player.facing = 1;
    player.crouching = false;
    player.depth = 0;
    player.punching = false;
    player.punchTimer = 0;
    player.dashTimer = 0;
    player.walkPhase = 0;
    player.sitting = false;
    clearKeys();
    updateCamera(true);
  }

  function startGame() {
    resetGame();
    started = true;
    paused = false;
    confirmRestart = false;
  }

  function togglePause() {
    if (!started || dialogue) return;
    paused = !paused;
    confirmRestart = false;
    clearKeys();
  }

  function askRestart() {
    if (started && paused) confirmRestart = true;
  }

  function restartGame() {
    confirmRestart = false;
    paused = false;
    dialogue = null;
    resetGame();
    started = true;
  }

  function talk(npc) {
    if (!started || paused || dialogue || npc.type === "bike") return;
    dialogue = npc;
    npc.line = 0;
    clearKeys();
    player.vx = 0;
    player.dashTimer = 0;
  }

  function closeDialogue() {
    dialogue = null;
  }

  function nextDialogue() {
    if (!dialogue) return;
    dialogue.line++;
    if (dialogue.line >= dialogue.dialogue.length) {
      closeDialogue();
    }
  }

  document.querySelectorAll("[data-k]").forEach(btn => {
    const k = btn.dataset.k;
    const down = e => {
      e.preventDefault();
      if (!started || paused || dialogue) return;
      setKey(k, true);
    };
    const up = e => {
      e.preventDefault();
      setKey(k, false);
    };
    btn.addEventListener("pointerdown", down);
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(t =>
      btn.addEventListener(t, up)
    );
  });

  const joystick = document.getElementById("joystick");
  const stick = document.getElementById("stick");

  if (joystick && stick) {
    let joyPointer = null;

    const releaseJoy = () => {
      joyPointer = null;
      stick.style.transform = "translate(0,0)";
      setKey("left", false);
      setKey("right", false);
      setKey("up", false);
      setKey("down", false);
    };

    joystick.addEventListener("pointerdown", e => {
      if (!started || paused || dialogue) return;
      e.preventDefault();
      joyPointer = e.pointerId;
      joystick.setPointerCapture(e.pointerId);
      moveJoy(e);
    });

    joystick.addEventListener("pointermove", e => {
      if (e.pointerId === joyPointer) moveJoy(e);
    });

    joystick.addEventListener("pointerup", releaseJoy);
    joystick.addEventListener("pointercancel", releaseJoy);
    joystick.addEventListener("lostpointercapture", releaseJoy);

    function moveJoy(e) {
      const r = joystick.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;

      let dx = (e.clientX - cx) / (r.width * 0.34);
      let dy = (e.clientY - cy) / (r.height * 0.34);

      const mag = Math.hypot(dx, dy);
      if (mag > 1) {
        dx /= mag;
        dy /= mag;
      }

      stick.style.transform = `translate(${dx * 25}px,${dy * 25}px)`;
      setKey("left", dx < -0.28);
      setKey("right", dx > 0.28);
      setKey("up", dy < -0.28);
      setKey("down", dy > 0.28);
    }
  }

  document.querySelectorAll("[data-action]").forEach(btn => {
    btn.addEventListener("pointerdown", e => {
      e.preventDefault();
      if (btn.dataset.action === "dash") dash();
      if (btn.dataset.action === "punch") punch();
      if (btn.dataset.action === "interact") interact();
    });
  });

  document.addEventListener("keydown", e => {
    const k = e.key.toLowerCase();

    if (k === "escape") {
      if (confirmRestart) confirmRestart = false;
      else if (dialogue) closeDialogue();
      else if (started) togglePause();
      return;
    }

    if (!started || paused || dialogue) return;

    if (k === "arrowleft" || k === "a") setKey("left", true);
    if (k === "arrowright" || k === "d") setKey("right", true);
    if (k === "arrowup" || k === "w") setKey("up", true);
    if (k === "arrowdown" || k === "s") setKey("down", true);
    if (k === " ") setKey("jump", true);

    if (["arrowleft", "arrowright", "arrowup", "arrowdown", " "].includes(k)) {
      e.preventDefault();
    }

    if (k === "+" || k === "=") changeZoom(ZOOM_STEP);
    if (k === "-" || k === "_") changeZoom(-ZOOM_STEP);
    if (k === "j") punch();
    if (k === "q") dash();
    if (k === "e") interact();
  });

  document.addEventListener("keyup", e => {
    const k = e.key.toLowerCase();
    if (k === "arrowleft" || k === "a") setKey("left", false);
    if (k === "arrowright" || k === "d") setKey("right", false);
    if (k === "arrowup" || k === "w") setKey("up", false);
    if (k === "arrowdown" || k === "s") setKey("down", false);
    if (k === " ") setKey("jump", false);
  });

  window.addEventListener("blur", clearKeys);

  canvas.addEventListener("wheel", e => {
    e.preventDefault();
    changeZoom(e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP);
  }, { passive: false });

  canvas.addEventListener("pointerdown", e => {
    if (!started || paused) return;
    if (dialogue) {
      nextDialogue();
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const wx = ((e.clientX - rect.left) * (W / rect.width)) / zoom + cameraX;
    const wy = ((e.clientY - rect.top) * (H / rect.height)) / zoom + cameraY;

    const clickedNpc = npcs.find(n =>
      n.type !== "bike" &&
      Math.abs(wx - n.x) < 28 &&
      Math.abs(wy - (n.y + 20)) < 36
    );
    if (clickedNpc && Math.abs((player.x + player.w / 2) - clickedNpc.x) < 120) {
      talk(clickedNpc);
    }
  });

  let pinchStart = 0, pinchZoom = 1;

  canvas.addEventListener("touchstart", e => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStart = Math.hypot(dx, dy);
      pinchZoom = zoom;
    }
  }, { passive: true });

  canvas.addEventListener("touchmove", e => {
    if (e.touches.length === 2 && pinchStart > 0) {
      e.preventDefault();
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      zoom = Math.max(
        MIN_ZOOM,
        Math.min(MAX_ZOOM, pinchZoom * Math.hypot(dx, dy) / pinchStart)
      );
      updateCamera(true);
    }
  }, { passive: false });

  canvas.addEventListener("touchend", e => {
    if (e.touches.length < 2) pinchStart = 0;
  });

  function updateNPCs() {
    for (const n of npcs) {
      if (n.type === "walker" && !n.stopped) {
        n.x += n.speed * n.direction;
        n.walkPhase = (n.walkPhase || 0) + Math.max(0.055, n.speed * 0.075);

        if (n.x >= n.maxX) {
          n.x = n.maxX;
          n.direction = -1;
        }
        if (n.x <= n.minX) {
          n.x = n.minX;
          n.direction = 1;
        }
      } else if (n.type === "bike") {
        n.x += n.speed * n.direction;
      } else if (n.type === "standing") {
        n.idlePhase = (n.idlePhase || 0) + 0.035;
      }

      if (n.type === "bike") {
        if (n.direction > 0 && n.x > WORLD + 250) n.x = -250;
        if (n.direction < 0 && n.x < -250) n.x = WORLD + 250;
      }
    }
  }

  function update() {
    if (!started || paused) return;

    updateNPCs();
    if (toastTimer > 0) toastTimer--;

    if (dialogue) {
      updateCamera();
      return;
    }

    player.vx = 0;

    if (player.sitting) {
      if (
        interior &&
        keys.down &&
        Math.abs(player.x + player.w / 2 - interior.doorX) < 85
      ) {
        leaveShop();
      }
      updateCamera();
      return;
    }

    if (keys.left) {
      player.vx = -player.speed;
      player.facing = -1;
    }
    if (keys.right) {
      player.vx = player.speed;
      player.facing = 1;
    }

    if (player.dashTimer > 0) {
      player.vx = player.dashDirection * 11;
      player.dashTimer--;
    }

    if (keys.jump && player.grounded) {
      player.vy = player.jumpPower;
      player.grounded = false;
    }

    player.x += player.vx;

    if (interior) {
      player.x = Math.max(
        interior.roomLeft,
        Math.min(interior.roomRight - player.w, player.x)
      );

      if (
        keys.down &&
        Math.abs(player.x + player.w / 2 - interior.doorX) < 85
      ) {
        leaveShop();
      }
      player.depth = -24;
    } else {
      player.x = Math.max(0, Math.min(WORLD - player.w, player.x));

      if (keys.up) {
        const door = shops.find(shop =>
          Math.abs(player.x + player.w / 2 - shop.doorX) < 48
        );
        if (door) {
          enterShop(door);
        } else {
          player.depth = Math.max(-58, player.depth - 2.8);
        }
      }

      if (keys.down) {
        player.depth = Math.min(38, player.depth + 2.8);
      }
    }

    player.vy += GRAVITY;
    player.y += player.vy;

    if (player.y + player.h >= GROUND && player.vy >= 0) {
      player.y = GROUND - player.h;
      player.vy = 0;
      player.grounded = true;
    } else {
      player.grounded = false;
    }

    if (Math.abs(player.vx) > 0.2 && player.grounded) {
      player.walkPhase = (player.walkPhase || 0) +
        Math.min(0.22, Math.abs(player.vx) * 0.045);
    }

    if (player.punchTimer > 0) {
      player.punchTimer--;
    } else {
      player.punching = false;
    }

    updateCamera();
  }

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

  function drawPerson(n) {
    const phase = n.walkPhase || 0;
    const walking = n.type === "walker" && !n.stopped;
    const swing = walking
      ? Math.sin(phase) * 0.62
      : Math.sin(n.idlePhase || 0) * 0.045;

    const bob = walking
      ? Math.abs(Math.sin(phase * 2)) * 1.4
      : Math.sin((n.idlePhase || 0) * 1.5) * 0.45;

    const skin = "#efc4a4";

    g.save();
    g.translate(n.x, n.y + bob);
    g.scale(n.direction || 1, 1);

    const legA = walking ? Math.sin(phase) * 0.58 : 0;
    const legB = walking ? -Math.sin(phase) * 0.58 : 0;

    g.lineCap = "round";
    g.strokeStyle = "#25252a";
    g.lineWidth = 7;

    g.save();
    g.translate(-5, 29);
    g.rotate(legA);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, 13);
    g.stroke();
    g.fillStyle = "#202126";
    g.beginPath();
    g.ellipse(1, 14, 7, 3.2, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();

    g.save();
    g.translate(5, 29);
    g.rotate(legB);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, 13);
    g.stroke();
    g.fillStyle = "#202126";
    g.beginPath();
    g.ellipse(1, 14, 7, 3.2, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();

    g.strokeStyle = skin;
    g.lineWidth = 5.5;

    g.save();
    g.translate(-12, 13);
    g.rotate(walking ? -swing * 0.82 : -0.08);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(-1, 13);
    g.stroke();
    g.restore();

    g.save();
    g.translate(12, 13);
    g.rotate(walking ? swing * 0.82 : 0.08);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(1, 13);
    g.stroke();
    g.restore();

    roundedRect(-11, 9, 22, 23, 4, n.color);

    g.save();
    g.beginPath();
    g.rect(-11, 9, 22, 23);
    g.clip();

    if (n.pattern === "stripes") {
      g.strokeStyle = "rgba(255,255,255,.58)";
      g.lineWidth = 3;
      for (let yy = 12; yy < 34; yy += 7) {
        g.beginPath();
        g.moveTo(-12, yy);
        g.lineTo(12, yy);
        g.stroke();
      }
    } else if (n.pattern === "dots") {
      g.fillStyle = "rgba(255,255,255,.75)";
      for (let yy = 14; yy < 31; yy += 8) {
        for (let xx = -7; xx < 9; xx += 8) {
          g.beginPath();
          g.arc(xx, yy, 1.5, 0, Math.PI * 2);
          g.fill();
        }
      }
    } else if (n.pattern === "plaid") {
      g.strokeStyle = "rgba(245,235,210,.55)";
      g.lineWidth = 1.5;
      for (let xx = -9; xx < 12; xx += 7) {
        g.beginPath();
        g.moveTo(xx, 9);
        g.lineTo(xx, 32);
        g.stroke();
      }
      for (let yy = 13; yy < 32; yy += 7) {
        g.beginPath();
        g.moveTo(-11, yy);
        g.lineTo(11, yy);
        g.stroke();
      }
    }
    g.restore();

    g.fillStyle = skin;
    g.fillRect(-4, 4, 8, 8);
    g.beginPath();
    g.ellipse(0, -1, 10, 12, 0, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = n.hair || "#34251e";
    g.beginPath();
    g.arc(0, -5, 10, Math.PI, Math.PI * 2);
    g.fill();
    g.fillRect(-10, -5, 3, 10);

    if (n.gender === "female") {
      g.fillRect(7, -5, 4, 17);
    } else {
      g.fillRect(7, -5, 3, 5);
    }

    g.fillStyle = "#242424";
    g.beginPath();
    g.arc(4, -1, 1.25, 0, Math.PI * 2);
    g.fill();

    g.restore();
  }

  function drawBike(n) {
    g.save();
    g.translate(n.x, n.y);
    g.scale(n.direction, 1);

    g.fillStyle = "#151515";
    [-22, 25].forEach(x => {
      g.beginPath();
      g.arc(x, 22, 9, 0, Math.PI * 2);
      g.fill();
    });

    g.fillStyle = "#999";
    [-22, 25].forEach(x => {
      g.beginPath();
      g.arc(x, 22, 3, 0, Math.PI * 2);
      g.fill();
    });

    g.fillStyle = n.bike === "sport" ? "#b52c35" : "#d6b34d";
    if (n.bike === "sport") {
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

    g.fillStyle = n.color;
    g.fillRect(-5, -17, 15, 18);

    g.fillStyle = "#26282e";
    g.beginPath();
    g.arc(4, -22, 8.5, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = "#79c7ea";
    g.fillRect(5, -24, 6, 4);

    g.restore();
  }

  function drawPlayer() {
    const moving = Math.abs(player.vx) > 0.2 && player.grounded && !player.sitting;
    const phase = player.walkPhase || 0;
    const bob = player.sitting ? 6 : (moving ? Math.abs(Math.sin(phase * 2)) * 1.6 : 0);
    const skin = "#f2c6a5";

    g.save();
    g.translate(player.x + player.w / 2, player.y + player.depth + bob);
    g.scale(player.facing, 1);

    const legA = moving ? Math.sin(phase) * 0.65 : (player.sitting ? -1.1 : 0);
    const legB = moving ? -Math.sin(phase) * 0.65 : (player.sitting ? -1.1 : 0);

    g.lineCap = "round";
    g.strokeStyle = "#1f2937";
    g.lineWidth = 7.5;

    g.save();
    g.translate(-5, 31);
    g.rotate(legA);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, 14);
    g.stroke();
    g.fillStyle = "#111827";
    g.beginPath();
    g.ellipse(2, 15, 7.5, 3.5, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();

    g.save();
    g.translate(5, 31);
    g.rotate(legB);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, 14);
    g.stroke();
    g.fillStyle = "#111827";
    g.beginPath();
    g.ellipse(2, 15, 7.5, 3.5, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();

    g.strokeStyle = skin;
    g.lineWidth = 6;

    g.save();
    g.translate(-12, 14);
    g.rotate(moving ? -Math.sin(phase) * 0.75 : -0.08);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(-1, 14);
    g.stroke();
    g.restore();

    roundedRect(-12, 10, 24, 24, 5, "#2563eb");

    g.save();
    g.translate(12, 14);
    g.rotate(player.punching ? -1.45 : (moving ? Math.sin(phase) * 0.75 : 0.08));
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(1, 14);
    g.stroke();
    g.restore();

    g.fillStyle = skin;
    g.fillRect(-4, 4, 8, 8);
    g.beginPath();
    g.ellipse(0, -1, 11, 12.5, 0, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = "#291d18";
    g.beginPath();
    g.arc(0, -5, 11, Math.PI, Math.PI * 2);
    g.fill();
    g.fillRect(-11, -5, 4, 10);
    g.fillRect(7, -5, 4, 5);

    g.fillStyle = "#1f2937";
    g.beginPath();
    g.arc(4.5, -1, 1.4, 0, Math.PI * 2);
    g.fill();

    g.restore();
  }

  function drawWorld() {
    g.fillStyle = "#9ad3f5";
    g.fillRect(0, 0, W, H);

    g.save();
    g.scale(zoom, zoom);

    if (bg.complete && bg.naturalWidth > 0) {
      const tileW = bg.naturalWidth * (H / bg.naturalHeight);
      const startX = -((cameraX * 0.35) % tileW);
      for (let x = startX - tileW; x < W / zoom + tileW; x += tileW) {
        g.drawImage(bg, x, -cameraY * 0.25, tileW, H);
      }
    } else {
      const grad = g.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, "#7ec4f0");
      grad.addColorStop(0.6, "#cde9fb");
      grad.addColorStop(1, "#eaf5fc");
      g.fillStyle = grad;
      g.fillRect(0, 0, W / zoom, H / zoom);
    }

    g.translate(-cameraX, -cameraY);

    const sidewalkTop = sidewalkY + 28;
    g.fillStyle = "#cbd5e1";
    g.fillRect(0, sidewalkTop, WORLD, GROUND - sidewalkTop);
    g.fillStyle = "#94a3b8";
    g.fillRect(0, GROUND - 8, WORLD, 8);

    g.fillStyle = "#525866";
    g.fillRect(0, GROUND, WORLD, H - GROUND + 120);

    g.fillStyle = "#474d59";
    for (let x = 0; x < WORLD; x += 64) {
      g.fillRect(x + 12, GROUND + 24, 14, 4);
      g.fillRect(x + 38, GROUND + 58, 18, 4);
    }

    for (const shop of shops) {
      if (shopImageReady(shop.id)) {
        const img = shopAssets[shop.id];
        const dw = img.naturalWidth * shop.scale;
        const dh = img.naturalHeight * shop.scale;
        const dy = GROUND - shop.floorPixel * shop.scale;
        g.drawImage(img, shop.x, dy, dw, dh);
      } else {
        roundedRect(shop.x, GROUND - 150, 240, 150, 6, "#f8fafc");
        g.fillStyle = "#ef4444";
        g.fillRect(shop.x, GROUND - 150, 240, 32);
        g.fillStyle = "#ffffff";
        g.font = "bold 14px sans-serif";
        g.fillText(shop.name, shop.x + 16, GROUND - 130);
        g.fillStyle = "#334155";
        g.fillRect(shop.doorX - 18, GROUND - 65, 36, 65);
      }

      if (!interior && Math.abs((player.x + player.w / 2) - shop.doorX) < 48) {
        roundedRect(shop.doorX - 42, GROUND - 95, 84, 22, 6, "rgba(15,23,42,0.82)");
        g.fillStyle = "#ffffff";
        g.font = "11px sans-serif";
        g.textAlign = "center";
        g.fillText("▲ Masuk", shop.doorX, GROUND - 80);
        g.textAlign = "left";
      }
    }

    for (const n of npcs) {
      if (n.type !== "bike") drawPerson(n);
    }

    drawPlayer();

    for (const n of npcs) {
      if (n.type === "bike") drawBike(n);
    }

    g.restore();

    if (toastTimer > 0 && toast) {
      g.font = "13px sans-serif";
      const tw = g.measureText(toast).width + 28;
      roundedRect(W / 2 - tw / 2, 18, tw, 30, 8, "rgba(15, 23, 42, 0.85)");
      g.fillStyle = "#f8fafc";
      g.textAlign = "center";
      g.fillText(toast, W / 2, 38);
      g.textAlign = "left";
    }

    if (dialogue) {
      roundedRect(40, H - 115, W - 80, 92, 12, "rgba(15, 23, 42, 0.92)");
      g.fillStyle = "#38bdf8";
      g.font = "bold 14px sans-serif";
      g.fillText(dialogue.name, 60, H - 88);
      g.fillStyle = "#f1f5f9";
      g.font = "14px sans-serif";
      g.fillText(dialogue.dialogue[dialogue.line] || "", 60, H - 62);
      g.fillStyle = "#94a3b8";
      g.font = "11px sans-serif";
      g.fillText("Tap layar untuk lanjut...", W - 185, H - 36);
    }
  }

  function loop() {
    update();
    drawWorld();
    raf = requestAnimationFrame(loop);
  }

  window.startGame = startGame;
  window.togglePause = togglePause;
  window.askRestart = askRestart;
  window.restartGame = restartGame;
  window.nextDialogue = nextDialogue;
  window.closeDialogue = closeDialogue;

  updateCamera(true);
  loop();
})();
