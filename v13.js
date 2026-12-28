/* AmoonLost'TheOrchid v1.3 - Cutscene & visual atmosphere module
   Load AFTER game.js. Does not replace or modify the v1.2 game loop.
*/
(() => {
  "use strict";

  if (window.__amoonV13Loaded) return;
  window.__amoonV13Loaded = true;

  const canvas = document.getElementById("game");
  const controls = document.querySelector(".controls");
  if (!canvas || !controls) {
    console.error("[Amoon v1.3] Canvas atau controls tidak ditemukan.");
    return;
  }

  let active = false;
  let pausedByGame = false;
  let lines = [];
  let lineIndex = 0;
  let onComplete = null;
  let previousControlsDisplay = "";

  // Cinematic overlay is deliberately DOM-based so it does not alter the
  // existing canvas renderer, NPC drawing, camera, or player coordinates.
  const cinematic = document.createElement("div");
  cinematic.id = "amoonCutscene";
  cinematic.setAttribute("aria-live", "polite");
  cinematic.innerHTML = `
    <div class="amoon-cine-bar amoon-cine-top"></div>
    <div class="amoon-cine-caption">
      <div class="amoon-cine-speaker"></div>
      <div class="amoon-cine-text"></div>
      <div class="amoon-cine-hint">TAP TO CONTINUE</div>
    </div>
    <div class="amoon-cine-bar amoon-cine-bottom"></div>
  `;
  document.querySelector("main").appendChild(cinematic);

  const speakerEl = cinematic.querySelector(".amoon-cine-speaker");
  const textEl = cinematic.querySelector(".amoon-cine-text");

  const style = document.createElement("style");
  style.textContent = `
    #amoonCutscene {
      position:absolute; inset:0; z-index:7; display:none;
      pointer-events:none; color:#fff; font-family:system-ui,sans-serif;
    }
    #amoonCutscene .amoon-cine-bar {
      position:absolute; left:0; right:0; height:7.5%;
      background:linear-gradient(180deg,rgba(0,0,0,.88),rgba(0,0,0,.55));
    }
    #amoonCutscene .amoon-cine-top { top:0; }
    #amoonCutscene .amoon-cine-bottom {
      bottom:0; transform:rotate(180deg);
    }
    #amoonCutscene .amoon-cine-caption {
      position:absolute; left:50%; bottom:9%;
      transform:translateX(-50%);
      width:min(76%,680px); min-height:76px;
      padding:12px 18px 9px;
      border:1px solid rgba(213,177,232,.65);
      border-radius:10px;
      background:linear-gradient(135deg,rgba(22,23,37,.94),rgba(48,34,58,.94));
      box-shadow:0 8px 28px rgba(0,0,0,.38);
      text-align:left;
    }
    #amoonCutscene .amoon-cine-speaker {
      color:#d9b4e8; font-size:12px; font-weight:800;
      letter-spacing:2px; margin-bottom:5px;
    }
    #amoonCutscene .amoon-cine-text {
      color:#fff; font-size:clamp(12px,2vw,16px);
      line-height:1.45;
    }
    #amoonCutscene .amoon-cine-hint {
      margin-top:7px; color:#b9afc2; font-size:9px;
      letter-spacing:1.5px; text-align:right;
    }
    @media (max-height:520px) {
      #amoonCutscene .amoon-cine-caption { bottom:8%; min-height:58px; padding:8px 13px 6px; }
      #amoonCutscene .amoon-cine-hint { margin-top:3px; }
    }
  `;
  document.head.appendChild(style);

  function renderLine() {
    const line = lines[lineIndex];
    if (!line) return;
    if (typeof line === "string") {
      speakerEl.textContent = "";
      textEl.textContent = line;
    } else {
      speakerEl.textContent = line.speaker || "";
      textEl.textContent = line.text || "";
    }
  }

  function finishCutscene() {
    if (!active) return;
    active = false;
    cinematic.style.display = "none";
    controls.style.display = previousControlsDisplay;
    const callback = onComplete;
    onComplete = null;
    lines = [];
    lineIndex = 0;
    if (typeof callback === "function") callback();
  }

  // Public API:
  // startCutscene([{speaker:"Mao",text:"..."}, "..."], optionalCallback)
  window.startCutscene = function (cutsceneLines, callback) {
    if (!Array.isArray(cutsceneLines) || cutsceneLines.length === 0) {
      console.warn("[Amoon v1.3] Cutscene membutuhkan minimal satu dialog.");
      return false;
    }
    if (active) finishCutscene();

    lines = cutsceneLines.slice();
    lineIndex = 0;
    onComplete = typeof callback === "function" ? callback : null;
    previousControlsDisplay = controls.style.display;
    controls.style.display = "none";
    cinematic.style.display = "block";
    active = true;
    renderLine();
    return true;
  };

  window.endCutscene = finishCutscene;
  window.isCutscenePlaying = () => active;

  function handleCutsceneAdvance(event) {
    if (!active || event.target !== canvas) return;

    // Keep the existing canvas Pause button clickable during a cutscene.
    const rect = canvas.getBoundingClientRect();
    const sx = (event.clientX - rect.left) * 800 / rect.width;
    const sy = (event.clientY - rect.top) * 450 / rect.height;
    if (sx >= 738 && sx <= 800 && sy >= 5 && sy <= 58) {
      pausedByGame = !pausedByGame;
      window.__amoonGamePaused = pausedByGame;
      return;
    }

    // If the game's pause menu is open, do not advance the cutscene.
    if (pausedByGame || window.__amoonGamePaused === true) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    lineIndex++;
    if (lineIndex >= lines.length) finishCutscene();
    else renderLine();
  }

  // Capture phase prevents NPC interaction / world clicks while the cutscene
  // is active, but lets the Pause area pass through to the original game.js.
  document.addEventListener("click", handleCutsceneAdvance, true);

  // Optional helper for story scripts that want to pause/resume cutscene
  // progression with the existing game pause state.
  const originalPause = window.pauseGame;
  if (typeof originalPause === "function") {
    window.pauseGame = function () {
      const result = originalPause.apply(this, arguments);
      pausedByGame = !pausedByGame;
      window.__amoonGamePaused = pausedByGame;
      return result;
    };
  }
  document.addEventListener("keydown", event => {
    if (active && event.key === "Escape") {
      pausedByGame = !pausedByGame;
      window.__amoonGamePaused = pausedByGame;
    }
  });

  console.info("[Amoon v1.3] Cutscene module siap. Gunakan window.startCutscene([...]).");
})();
