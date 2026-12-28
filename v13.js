(() => {
  "use strict";

  // AmoonLost'TheOrchid v1.3 — cutscene pembukaan otomatis.
  // File ini dimuat SETELAH game.js.
  if (window.__amoonCutsceneV13Installed) return;
  window.__amoonCutsceneV13Installed = true;

  let active = false;
  let pausedByUser = false;
  let lines = [];
  let index = 0;
  let previousControlsDisplay = "";
  let overlay, speakerNode, textNode, hintNode;

  function buildUI() {
    if (overlay) return;
    const style = document.createElement("style");
    style.textContent = `
      #amoon-cutscene-v13 {
        position:fixed; inset:0; z-index:9998; display:none;
        align-items:center; justify-content:center; pointer-events:none;
        background:linear-gradient(to bottom,rgba(0,0,0,.10),rgba(0,0,0,.28));
        color:#fff; font-family:Arial,sans-serif;
      }
      #amoon-cutscene-v13 .acv13-bars {
        position:absolute; left:0; right:0; height:9vh; background:#050508;
      }
      #amoon-cutscene-v13 .acv13-bars.top {top:0}
      #amoon-cutscene-v13 .acv13-bars.bottom {bottom:0}
      #amoon-cutscene-v13 .acv13-dialogue {
        position:absolute; left:5%; right:5%; bottom:11%;
        box-sizing:border-box; padding:15px 18px 13px;
        border:2px solid #a66a9c; border-radius:13px;
        background:rgba(25,29,40,.96); box-shadow:0 8px 30px #0008;
      }
      #amoon-cutscene-v13 .acv13-speaker {
        color:#e4a6d2; font-size:clamp(14px,2.5vw,19px);
        font-weight:700; margin-bottom:7px;
      }
      #amoon-cutscene-v13 .acv13-text {
        font-size:clamp(14px,2.6vw,20px); line-height:1.4;
      }
      #amoon-cutscene-v13 .acv13-hint {
        margin-top:9px; text-align:right; color:#c9c9d0;
        font-size:11px; letter-spacing:.5px;
      }`;
    document.head.appendChild(style);

    overlay = document.createElement("div");
    overlay.id = "amoon-cutscene-v13";
    overlay.innerHTML = `
      <div class="acv13-bars top"></div>
      <div class="acv13-bars bottom"></div>
      <div class="acv13-dialogue">
        <div class="acv13-speaker"></div>
        <div class="acv13-text"></div>
        <div class="acv13-hint">TAP TO CONTINUE</div>
      </div>`;
    document.body.appendChild(overlay);
    speakerNode = overlay.querySelector(".acv13-speaker");
    textNode = overlay.querySelector(".acv13-text");
    hintNode = overlay.querySelector(".acv13-hint");
  }

  function controlsElement() {
    return document.querySelector(".controls") ||
      document.querySelector("#controls") ||
      document.querySelector(".game-controls");
  }

  function showLine() {
    const line = lines[index];
    if (!line) return endCutscene();
    speakerNode.textContent = line.speaker || "Narrator";
    textNode.textContent = line.text || "";
    hintNode.textContent = (index + 1) + " / " + lines.length + "  ·  TAP TO CONTINUE";
  }

  function startCutscene(script, onComplete) {
    if (!Array.isArray(script) || !script.length) return;
    buildUI();
    lines = script.slice();
    index = 0;
    active = true;
    pausedByUser = false;
    const controls = controlsElement();
    if (controls) {
      previousControlsDisplay = controls.style.display;
      controls.style.display = "none";
    }
    overlay.style.display = "flex";
    window.__amoonCutsceneDone = onComplete || null;
    showLine();
  }

  function endCutscene() {
    if (!active) return;
    active = false;
    if (overlay) overlay.style.display = "none";
    const controls = controlsElement();
    if (controls) controls.style.display = previousControlsDisplay;
    const done = window.__amoonCutsceneDone;
    window.__amoonCutsceneDone = null;
    if (typeof done === "function") done();
  }

  function advance() {
    if (!active || pausedByUser) return;
    index++;
    if (index >= lines.length) endCutscene();
    else showLine();
  }

  // Keep the in-game canvas Pause button usable during cutscene.
  document.addEventListener("click", event => {
    if (!active) return;
    const canvas = document.getElementById("game");
    if (canvas && event.target === canvas) {
      const r = canvas.getBoundingClientRect();
      const x = (event.clientX - r.left) * 800 / r.width;
      const y = (event.clientY - r.top) * 450 / r.height;
      if (x >= 738 && x <= 800 && y >= 5 && y <= 58) {
        pausedByUser = !pausedByUser;
        return; // Let game.js process its Pause button.
      }
    }
    event.preventDefault();
    event.stopPropagation();
    advance();
  }, true);

  document.addEventListener("keydown", event => {
    if (!active) return;
    if (event.key === "Escape") {
      pausedByUser = !pausedByUser;
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      advance();
    }
  }, true);

  window.startCutscene = startCutscene;
  window.endCutscene = endCutscene;
  window.isCutscenePlaying = () => active;

  // Wrap the existing Start function without replacing the user's game.js.
  const originalStartGame = window.startGame;
  if (typeof originalStartGame === "function") {
    window.startGame = function () {
      const result = originalStartGame.apply(this, arguments);
      window.setTimeout(() => {
        startCutscene([
          { speaker: "Mao", text: "Where am I?" },
          { speaker: "Mao", text: "This place feels familiar." },
          { speaker: "Mao", text: "But... why am I here?" },
          { speaker: "Narrator", text: "A forgotten journey is about to begin." },
          { speaker: "Narrator", text: "Somewhere ahead, an orchid awaits." }
        ]);
      }, 180);
      return result;
    };
  } else {
    console.error("v13.js harus dimuat setelah game.js; fungsi startGame belum ditemukan.");
  }
})(); 
