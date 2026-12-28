(() => {
  "use strict";
  // AmoonLost'TheOrchid — cinematic opening scene v1.3
  // Load after game.js. No edits to the existing game.js are required.
  if (window.__amoonCinematicOpeningInstalled) return;
  window.__amoonCinematicOpeningInstalled = true;

  const canvas = document.getElementById("game");
  if (!canvas) {
    console.error("Amoon cinematic: canvas #game not found.");
    return;
  }

  const scene = document.createElement("canvas");
  scene.id = "amoon-opening-scene";
  scene.width = 800;
  scene.height = 450;
  Object.assign(scene.style, {
    position: "absolute",
    zIndex: "30",
    pointerEvents: "none",
    display: "none"
  });

  // Place overlay exactly over the game canvas, while remaining responsive.
  const parent = canvas.parentElement;
  if (getComputedStyle(parent).position === "static") parent.style.position = "relative";
  parent.appendChild(scene);
  const c = scene.getContext("2d");

  let playing = false, startedAt = 0, raf = 0, paused = false;
  let controls = null, oldControlsDisplay = "";
  let lastPauseState = false;
  const DURATION = 14500;

  function fitOverlay() {
    const r = canvas.getBoundingClientRect();
    const p = parent.getBoundingClientRect();
    scene.style.left = (r.left - p.left) + "px";
    scene.style.top = (r.top - p.top) + "px";
    scene.style.width = r.width + "px";
    scene.style.height = r.height + "px";
  }

  function rounded(x,y,w,h,r,color) {
    c.fillStyle = color;
    c.beginPath(); c.roundRect(x,y,w,h,r); c.fill();
  }
  function text(s,x,y,size,color="#fff",align="center") {
    c.fillStyle=color; c.font=`bold ${size}px Arial`; c.textAlign=align;
    c.shadowColor="#000"; c.shadowBlur=5; c.fillText(s,x,y); c.shadowBlur=0;
  }
  function drawSky(t) {
    const grd=c.createLinearGradient(0,0,0,450);
    grd.addColorStop(0,"#101a35"); grd.addColorStop(.58,"#536b91"); grd.addColorStop(1,"#d6a98d");
    c.fillStyle=grd; c.fillRect(0,0,800,450);
    c.fillStyle="rgba(255,232,192,.9)"; c.beginPath(); c.arc(650,95,34,0,Math.PI*2); c.fill();
    for(let i=0;i<5;i++){
      const x=((i*190+80-t*.012)%1000+1000)%1000-100;
      c.fillStyle="rgba(255,255,255,.16)";
      c.beginPath(); c.ellipse(x,75+i%2*38,65,15,0,0,Math.PI*2); c.fill();
    }
  }
  function drawSchool(t) {
    drawSky(t);
    // distant school building
    c.fillStyle="#d7d1c4"; c.fillRect(85,155,630,185);
    c.fillStyle="#9a5e54"; c.fillRect(65,145,670,22);
    c.fillStyle="#b7c0c8"; c.fillRect(110,195,105,75);
    c.fillRect(245,195,105,75); c.fillRect(450,195,105,75); c.fillRect(585,195,105,75);
    c.strokeStyle="#657786"; c.lineWidth=5;
    for(const x of [110,245,450,585]){c.strokeRect(x,195,105,75);c.beginPath();c.moveTo(x+52,195);c.lineTo(x+52,270);c.stroke();}
    c.fillStyle="#6d4b43"; c.fillRect(355,215,90,125);
    c.fillStyle="#47352f"; c.fillRect(380,240,40,100);
    c.fillStyle="#4b7954"; c.fillRect(0,330,800,120);
    // foreground school fence
    c.fillStyle="#262f3c"; c.fillRect(0,315,800,12);
    c.fillRect(0,395,800,10);
    for(let x=8;x<800;x+=28){c.fillRect(x,290,8,125);c.beginPath();c.moveTo(x-2,290);c.lineTo(x+4,278);c.lineTo(x+10,290);c.fill();}
    c.fillStyle="#e8e1d4"; c.fillRect(0,418,800,32);
  }
  function drawAmoon(x,y,scale=1,run=false) {
    c.save(); c.translate(x,y); c.scale(scale,scale);
    // soft shadow
    c.fillStyle="rgba(0,0,0,.25)"; c.beginPath(); c.ellipse(0,2,19,5,0,0,Math.PI*2); c.fill();
    // legs
    c.strokeStyle="#263238"; c.lineWidth=7; c.lineCap="round";
    const swing=run?Math.sin(performance.now()/65)*9:0;
    c.beginPath(); c.moveTo(-6,-25); c.lineTo(-9+swing,-3); c.moveTo(6,-25); c.lineTo(9-swing,-3); c.stroke();
    // body, head, hair
    c.fillStyle="#263238"; c.fillRect(-13,-62,26,37);
    c.fillStyle="#f0c5a0"; c.fillRect(-12,-85,24,24);
    c.fillStyle="#30251f"; c.fillRect(-14,-89,28,10); c.fillRect(-14,-82,5,10);
    c.fillStyle="#a66a9c"; c.fillRect(-13,-57,26,6);
    c.restore();
  }
  function drawGuard(x,y,scale=1,run=false) {
    c.save(); c.translate(x,y); c.scale(scale,scale);
    c.fillStyle="rgba(0,0,0,.22)"; c.beginPath(); c.ellipse(0,2,18,5,0,0,Math.PI*2); c.fill();
    const swing=run?Math.sin(performance.now()/55)*10:0;
    c.strokeStyle="#202b39"; c.lineWidth=8; c.lineCap="round";
    c.beginPath(); c.moveTo(-6,-25);c.lineTo(-10+swing,-3);c.moveTo(6,-25);c.lineTo(10-swing,-3);c.stroke();
    c.fillStyle="#263d36";c.fillRect(-14,-62,28,38);
    c.fillStyle="#efc3a0";c.fillRect(-11,-85,22,24);
    c.fillStyle="#172b24";c.fillRect(-15,-91,30,10);
    c.fillStyle="#d6b34d";c.fillRect(-14,-65,28,5);
    c.restore();
  }
  function drawPause() {
    rounded(744,12,44,38,8,"rgba(0,0,0,.78)");
    c.fillStyle="#fff";c.fillRect(758,22,5,18);c.fillRect(770,22,5,18);
  }
  function caption(title, line) {
    rounded(26,342,748,82,12,"rgba(22,27,39,.94)");
    c.strokeStyle="#a66a9c";c.lineWidth=2;c.strokeRect(26,342,748,82);
    text(title,48,369,17,"#e5a9d2","left");
    c.font="15px Arial";c.fillStyle="#fff";c.textAlign="left";c.fillText(line,48,397);
    text("TAP TO CONTINUE",750,412,10,"#c9c9d0","right");
  }

  function render(now) {
    if (!playing) return;
    fitOverlay();
    const elapsed = paused ? pausedElapsed : now-startedAt;
    c.clearRect(0,0,800,450);
    // Shot 1: sky/rooftop establishing shot, camera slowly descends.
    if (elapsed < 3000) {
      drawSky(elapsed);
      c.fillStyle="#253044"; c.fillRect(0,300+elapsed*.025,800,160);
      text("AMOON LOST'THE ORCHID",400,230,25,"#fff");
      caption("NARRATOR","A quiet morning at school...");
    }
    // Shot 2: reveal school and fence.
    else if (elapsed < 5600) {
      drawSchool(elapsed);
      c.fillStyle="rgba(0,0,0,.12)";c.fillRect(0,0,800,450);
      text("SCHOOL GROUNDS",400,75,16,"#fff");
      caption("NARRATOR","But Amoon has other plans today.");
    }
    // Shot 3: Amoon jumps over the fence.
    else if (elapsed < 8500) {
      drawSchool(elapsed);
      const p=(elapsed-5600)/2900;
      const x=245+p*280;
      const jump=Math.sin(p*Math.PI)*115;
      drawAmoon(x,414-jump,1.05,false);
      caption("AMOON","Finally... freedom!");
    }
    // Shot 4: guard notices and starts chasing.
    else if (elapsed < 11600) {
      drawSchool(elapsed);
      const p=(elapsed-8500)/3100;
      drawAmoon(490+p*190,414,1.05,true);
      drawGuard(210+p*230,414,1.05,true);
      caption("GUARD","HEY! YOU! COME BACK HERE!");
    }
    // Shot 5: chase, camera pans down/out to the road.
    else if (elapsed < DURATION) {
      const p=(elapsed-11600)/(DURATION-11600);
      const grd=c.createLinearGradient(0,0,0,450);
      grd.addColorStop(0,"#7895ad");grd.addColorStop(1,"#526a4f");
      c.fillStyle=grd;c.fillRect(0,0,800,450);
      c.fillStyle="#5c7550";c.fillRect(0,0,800,220);
      c.fillStyle="#6a6a6a";c.fillRect(0,220,800,230);
      c.fillStyle="#d5d0b8";c.fillRect(0,215,800,8);
      for(let x=0;x<800;x+=70){c.fillStyle="#eee";c.fillRect(x,322,38,5);}
      drawAmoon(430+p*190,330,1.0,true);
      drawGuard(145+p*205,330,1.0,true);
      caption("NARRATOR","And so, Amoon runs into the world beyond the school...");
    }
    drawPause();
    if (elapsed >= DURATION) finish();
    else raf=requestAnimationFrame(render);
  }
  let pausedElapsed=0;
  function finish() {
    playing=false;
    cancelAnimationFrame(raf);
    scene.style.display="none";
    if(controls) controls.style.display=oldControlsDisplay;
    controls=null;
  }
  function begin() {
    if(playing) finish();
    controls=document.querySelector(".controls")||document.querySelector("#controls")||document.querySelector(".game-controls");
    if(controls){oldControlsDisplay=controls.style.display;controls.style.display="none";}
    playing=true;paused=false;pausedElapsed=0;startedAt=performance.now();
    scene.style.display="block";fitOverlay();
    cancelAnimationFrame(raf);raf=requestAnimationFrame(render);
  }

  // The pause icon is drawn on the overlay too; clicks pass through to game.js.
  // Tapping elsewhere advances a shot early, so the player can skip the intro.
  scene.addEventListener("click",()=>{});
  document.addEventListener("click",e=>{
    if(!playing || e.target!==canvas) return;
    const r=canvas.getBoundingClientRect();
    const x=(e.clientX-r.left)*800/r.width, y=(e.clientY-r.top)*450/r.height;
    if(x>=738&&y<=58) return;
    // Don't consume clicks: game.js retains its normal behavior after the scene.
  },true);

  const waitForStart = () => {
    const original=window.startGame;
    if(typeof original==="function" && !original.__amoonV13Wrapped){
      function wrappedStartGame(){
        const result=original.apply(this,arguments);
        window.setTimeout(begin,220);
        return result;
      }
      wrappedStartGame.__amoonV13Wrapped=true;
      window.startGame=wrappedStartGame;
      return true;
    }
    return false;
  };
  if(!waitForStart()){
    let tries=0;
    const timer=window.setInterval(()=>{
      tries++;
      if(waitForStart()||tries>100) window.clearInterval(timer);
    },50);
  }
  window.endAmoonOpeningCutscene=finish;
  window.isAmoonOpeningCutscenePlaying=()=>playing;
  window.addEventListener("resize",fitOverlay);
  console.info("Amoon cinematic opening v1.3 loaded.");
})();