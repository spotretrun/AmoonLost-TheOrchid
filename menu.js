(() => {
  "use strict";
  if (window.__amoonToMenuInstalled) return;
  window.__amoonToMenuInstalled = true;

  const menu = document.getElementById("menuScreen");
  const controls = document.querySelector(".controls") ||
    document.querySelector("#controls") ||
    document.querySelector(".game-controls");
  const button = document.createElement("button");
  button.id = "amoon-to-menu";
  button.type = "button";
  button.textContent = "TO MENU";
  Object.assign(button.style, {
    position: "fixed",
    top: "12px",
    left: "12px",
    zIndex: "10010",
    display: "none",
    padding: "10px 15px",
    border: "2px solid #a66a9c",
    borderRadius: "9px",
    background: "rgba(28,32,44,.94)",
    color: "#fff",
    font: "bold 13px Arial,sans-serif",
    letterSpacing: ".4px",
    boxShadow: "0 3px 12px #0007",
    touchAction: "manipulation"
  });
  document.body.appendChild(button);

  const originalStart = window.startGame;
  if (typeof originalStart === "function") {
    window.startGame = function () {
      button.style.display = "block";
      if (menu) menu.style.display = "none";
      return originalStart.apply(this, arguments);
    };
  } else {
    console.warn("Amoon To Menu: startGame belum tersedia saat menu.js dimuat.");
  }

  button.addEventListener("click", () => {
    // Stop the opening cinematic if the player returns to the menu mid-scene.
    if (typeof window.endAmoonOpeningCutscene === "function") {
      window.endAmoonOpeningCutscene();
    }
    // Pause the game behind the main menu. The next Start resets it normally.
    if (typeof window.pauseGame === "function") {
      window.pauseGame();
    }
    button.style.display = "none";
    if (controls) controls.style.display = "none";
    if (menu) {
      menu.style.display = "flex";
      menu.style.zIndex = "10000";
    } else {
      console.error("Amoon To Menu: #menuScreen tidak ditemukan.");
    }
  });

  // If the page is first opened on the title screen, keep game controls hidden.
  if (menu && getComputedStyle(menu).display !== "none" && controls) {
    controls.style.display = "none";
  }
})();