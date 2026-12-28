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

  const W = 800, H = 450, WORLD = 6000, GROUND = 385, GRAVITY = 0.65;
  canvas.width = W;
  canvas.height = H;

  let cameraX = 0, cameraY = 0, zoom = 1;
  const MIN_ZOOM = 1, MAX_ZOOM = 1.5, ZOOM_STEP = 0.05;
  let started = false, paused = false, confirmRestart = false;
  let dialogue = null, raf = 0;

  const keys = { left:false, right:false, jump:false, down:false };
  const player = {
    x:80, y:GROUND-48, w:34, h:48, standingH:48, crouchH:27,
    vx:0, vy:0, speed:4, jumpPower:-12, grounded:true, facing:1,
    crouching:false, punching:false, punchTimer:0, dashTimer:0, dashDirection:1
  };

  const npcs = [
    {id:1,name:"Blue",type:"walker",x:480,y:GROUND-45,w:30,h:45,speed:1.1,direction:1,minX:350,maxX:1150,stopped:false,color:"#2879d0",hair:"#34251e",dialogue:["Hey! Nice weather today, isn't it?","I usually take a walk around here.","Well, see you around!"],line:0},
    {id:2,name:"Pink",type:"standing",x:920,y:GROUND-46,w:30,h:46,color:"#ec82b7",hair:"#553047",dialogue:["Oh, hello there!","It's peaceful here, don't you think?","I hope you have a nice day."],line:0},
    {id:3,name:"Black Rider",type:"bike",x:-200,y:GROUND-28,speed:3,direction:1,color:"#202020",bike:"sport"},
    {id:4,name:"Green Rider",type:"bike",x:WORLD+200,y:GROUND-28,speed:2.2,direction:-1,color:"#3c9c58",bike:"classic"}
  ];

  const bg = new Image();
  bg.src = "./assets/backgrounds/background_baru.png";
  bg.onerror = () => console.warn("Background tidak ditemukan; memakai latar cadangan.");

  function clearKeys(){ Object.keys(keys).forEach(k => keys[k] = false); }
  function setKey(k,v){ if (k in keys) keys[k] = v; }

  function updateCamera(snap=false) {
    const vw=W/zoom, vh=H/zoom;
    const tx=player.x+player.w/2-vw*0.5;
    const ty=player.y+player.h/2-vh*0.5;
    const maxX=Math.max(0,WORLD-vw), maxY=Math.max(0,H-vh);
    const x=Math.max(0,Math.min(tx,maxX));
    const y=Math.max(0,Math.min(ty,maxY));
    if(snap){cameraX=x;cameraY=y;}
    else {cameraX+=(x-cameraX)*0.12;cameraY+=(y-cameraY)*0.14;}
  }

  function changeZoom(amount) {
    zoom=Math.max(MIN_ZOOM,Math.min(MAX_ZOOM,zoom+amount));
    updateCamera(true);
  }

  function dash(dir) {
    if(!started||paused||dialogue)return;
    player.dashDirection=dir; player.dashTimer=10; player.facing=dir;
  }
  function punch() {
    if(!started||paused||dialogue)return;
    player.punching=true; player.punchTimer=12;
  }
  function togglePause() {
    if(!started||dialogue)return;
    paused=!paused; confirmRestart=false; clearKeys();
  }
  function askRestart(){ if(started&&paused)confirmRestart=true; }
  function restartGame() {
    confirmRestart=false; paused=false; dialogue=null; resetGame(); started=true;
  }

  function talk(npc) {
    if(!started||paused||dialogue||npc.type==="bike")return;
    if(npc.type==="walker")npc.stopped=true;
    dialogue=npc; npc.line=0; clearKeys();
  }
  function closeDialogue() {
    if(dialogue&&dialogue.type==="walker")dialogue.stopped=false;
    dialogue=null;
  }
  function nextDialogue() {
    if(!dialogue)return;
    dialogue.line++;
    if(dialogue.line>=dialogue.dialogue.length)closeDialogue();
  }

  document.querySelectorAll("[data-k]").forEach(btn=>{
    const k=btn.dataset.k;
    const down=e=>{e.preventDefault();if(!started||paused||dialogue)return;setKey(k,true);};
    const up=e=>{e.preventDefault();setKey(k,false);};
    btn.addEventListener("pointerdown",down);
    ["pointerup","pointercancel","lostpointercapture"].forEach(t=>btn.addEventListener(t,up));
  });
  document.querySelectorAll("[data-action]").forEach(btn=>{
    btn.addEventListener("pointerdown",e=>{
      e.preventDefault();
      if(btn.dataset.action==="dashBackward")dash(-1);
      if(btn.dataset.action==="dashForward")dash(1);
      if(btn.dataset.action==="punch")punch();
    });
  });

  document.addEventListener("keydown",e=>{
    const k=e.key.toLowerCase();
    if(k==="escape"){
      if(confirmRestart)confirmRestart=false;
      else if(dialogue)closeDialogue();
      else if(started)togglePause();
      return;
    }
    if(!started||paused||dialogue)return;
    if(k==="arrowleft"||k==="a")setKey("left",true);
    if(k==="arrowright"||k==="d")setKey("right",true);
    if(k==="arrowup"||k==="w"||k===" ")setKey("jump",true);
    if(k==="arrowdown"||k==="s")setKey("down",true);
    if(["arrowleft","arrowright","arrowup","arrowdown"," "].includes(k))e.preventDefault();
    if(k==="+"||k==="=")changeZoom(ZOOM_STEP);
    if(k==="-"||k==="_")changeZoom(-ZOOM_STEP);
    if(k==="j")punch();
    if(k==="q")dash(-1);
    if(k==="e")dash(1);
  });
  document.addEventListener("keyup",e=>{
    const k=e.key.toLowerCase();
    if(k==="arrowleft"||k==="a")setKey("left",false);
    if(k==="arrowright"||k==="d")setKey("right",false);
    if(k==="arrowup"||k==="w"||k===" ")setKey("jump",false);
    if(k==="arrowdown"||k==="s")setKey("down",false);
  });
  window.addEventListener("blur",clearKeys);

  canvas.addEventListener("wheel",e=>{
    e.preventDefault();changeZoom(e.deltaY<0?ZOOM_STEP:-ZOOM_STEP);
  },{passive:false});

  let pinchStart=0,pinchZoom=1;
  canvas.addEventListener("touchstart",e=>{
    if(e.touches.length===2){
      const dx=e.touches[0].clientX-e.touches[1].clientX;
      const dy=e.touches[0].clientY-e.touches[1].clientY;
      pinchStart=Math.hypot(dx,dy);pinchZoom=zoom;
    }
  },{passive:true});
  canvas.addEventListener("touchmove",e=>{
    if(e.touches.length===2&&pinchStart>0){
      e.preventDefault();
      const dx=e.touches[0].clientX-e.touches[1].clientX;
      const dy=e.touches[0].clientY-e.touches[1].clientY;
      zoom=Math.max(MIN_ZOOM,Math.min(MAX_ZOOM,pinchZoom*Math.hypot(dx,dy)/pinchStart));
      updateCamera(true);
    }
  },{passive:false});
  canvas.addEventListener("touchend",e=>{if(e.touches.length<2)pinchStart=0;});

  function updateNPCs(){
    const n=npcs[0];
    if(!n.stopped){n.x+=n.speed*n.direction;if(n.x>=n.maxX){n.x=n.maxX;n.direction=-1;}if(n.x<=n.minX){n.x=n.minX;n.direction=1;}}
    const a=npcs[2],b=npcs[3];
    a.x+=a.speed*a.direction;if(a.x>WORLD+200)a.x=-200;
    b.x+=b.speed*b.direction;if(b.x<-200)b.x=WORLD+200;
  }

  function update(){
    if(!started||paused||dialogue)return;
    player.vx=0;
    const was=player.crouching;
    player.crouching=keys.down&&player.grounded;
    if(player.grounded&&player.crouching&&!was){player.y+=player.standingH-player.crouchH;player.h=player.crouchH;}
    if(player.grounded&&!player.crouching&&was){player.y-=player.standingH-player.crouchH;player.h=player.standingH;}
    if(!player.crouching){
      if(keys.left){player.vx=-player.speed;player.facing=-1;}
      if(keys.right){player.vx=player.speed;player.facing=1;}
    }
    if(player.dashTimer>0){player.vx=player.dashDirection*11;player.dashTimer--;}
    if(keys.jump&&player.grounded&&!player.crouching){player.vy=player.jumpPower;player.grounded=false;}
    player.x=Math.max(0,Math.min(WORLD-player.w,player.x+player.vx));
    player.vy+=GRAVITY;player.y+=player.vy;
    if(player.y+player.h>=GROUND&&player.vy>=0){player.y=GROUND-player.h;player.vy=0;player.grounded=true;}
    else player.grounded=false;
    if(player.punchTimer>0)player.punchTimer--;else player.punching=false;
    updateNPCs();updateCamera();
  }

  function roundedRect(x,y,w,h,r,color){
    r=Math.min(r,w/2,h/2);g.fillStyle=color;g.beginPath();
    g.moveTo(x+r,y);g.lineTo(x+w-r,y);g.quadraticCurveTo(x+w,y,x+w,y+r);
    g.lineTo(x+w,y+h-r);g.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
    g.lineTo(x+r,y+h);g.quadraticCurveTo(x,y+h,x,y+h-r);
    g.lineTo(x,y+r);g.quadraticCurveTo(x,y,x+r,y);g.closePath();g.fill();
  }
  function drawPerson(n){
    g.save();g.translate(n.x,n.y);g.scale(n.direction||1,1);
    g.fillStyle="#25252a";g.fillRect(-9,29,7,16);g.fillRect(2,29,7,16);
    g.fillStyle="#222";g.fillRect(-11,42,10,4);g.fillRect(1,42,10,4);
    g.fillStyle=n.color;g.fillRect(-11,10,22,21);g.fillRect(-15,13,5,16);g.fillRect(10,13,5,16);
    g.fillStyle="#efc4a4";g.fillRect(-9,-7,18,19);
    g.fillStyle=n.hair;
    if(n.id===2){g.fillRect(-11,-10,22,8);g.fillRect(-12,-4,5,19);g.fillRect(7,-4,5,19);}
    else{g.fillRect(-10,-10,20,7);g.fillRect(-10,-5,4,6);}
    g.fillStyle="#242424";g.fillRect(3,0,2,2);g.restore();
  }
  function drawBike(n){
    g.save();g.translate(n.x,n.y);g.scale(n.direction,1);
    g.fillStyle="#151515";[-22,25].forEach(x=>{g.beginPath();g.arc(x,22,9,0,Math.PI*2);g.fill();});
    g.fillStyle="#999";[-22,25].forEach(x=>{g.beginPath();g.arc(x,22,3,0,Math.PI*2);g.fill();});
    g.fillStyle=n.bike==="sport"?"#b52c35":"#d6b34d";
    if(n.bike==="sport"){g.beginPath();g.moveTo(-18,12);g.lineTo(-5,2);g.lineTo(15,5);g.lineTo(28,14);g.lineTo(5,18);g.closePath();g.fill();}
    else{g.fillRect(-17,8,39,10);g.fillRect(-8,3,18,6);}
    g.fillStyle="#222";g.fillRect(-7,0,18,5);g.fillStyle=n.color;g.fillRect(-5,-17,15,18);
    g.fillStyle="#efc4a4";g.fillRect(0,-30,13,13);g.fillStyle=n.id===3?"#242424":"#398c54";
    g.beginPath();g.arc(6,-27,8,Math.PI,0);g.fill();g.fillRect(6,-28,9,4);
    g.strokeStyle="#333";g.lineWidth=3;g.beginPath();g.moveTo(16,6);g.lineTo(25,0);g.stroke();g.restore();
  }
  function drawBackground(){
    g.fillStyle="#87ceeb";g.fillRect(0,0,WORLD,H);
    if(bg.complete&&bg.naturalWidth>0){
      const scale=H/bg.naturalHeight,tw=bg.naturalWidth*scale;
      const start=Math.max(0,Math.floor(cameraX/tw)*tw);
      const end=Math.min(WORLD,cameraX+W/zoom+tw);
      for(let x=start;x<end;x+=tw)g.drawImage(bg,x,0,tw,H);
    }else{
      g.fillStyle="#6fba68";g.fillRect(0,GROUND,WORLD,H-GROUND);
      g.fillStyle="#777";g.fillRect(0,GROUND-22,WORLD,22);
      g.fillStyle="#d8d8d8";g.fillRect(0,GROUND-25,WORLD,3);
    }
  }
  function drawPlayer(){
    g.save();g.translate(player.x+player.w/2,player.y);g.scale(player.facing,1);
    const h=player.h;
    g.fillStyle="rgba(0,0,0,.22)";g.beginPath();g.ellipse(0,player.grounded?h+3:h+12,19,5,0,0,Math.PI*2);g.fill();
    g.fillStyle="#263238";g.fillRect(-player.w/2,0,player.w,h);
    g.fillStyle="#f0c5a0";g.fillRect(-12,-14,24,18);
    g.fillStyle="#30251f";g.fillRect(-13,-16,26,8);
    g.fillStyle="#222";g.fillRect(8,-7,3,3);
    g.fillStyle="#a66a9c";g.fillRect(0,5,17,5);
    if(player.punching){g.fillStyle="#f0c5a0";g.fillRect(15,12,22,8);}
    g.restore();
  }
  function button(x,y,w,h,label,color){
    roundedRect(x,y,w,h,9,color);g.fillStyle="#fff";g.font="bold 17px Arial";
    g.textAlign="center";g.textBaseline="middle";g.fillText(label,x+w/2,y+h/2);
  }
  function drawPauseMenu(){
    g.fillStyle="rgba(0,0,0,.65)";g.fillRect(0,0,W,H);
    roundedRect(230,85,340,280,18,"#252936");
    g.fillStyle="#fff";g.textAlign="center";g.textBaseline="middle";g.font="bold 30px Arial";g.fillText("PAUSED",400,135);
    button(300,180,200,48,"RESUME","#348b59");button(300,245,200,48,"RESTART","#a94b4b");
  }
  function drawRestartConfirm(){
    g.fillStyle="rgba(0,0,0,.78)";g.fillRect(0,0,W,H);roundedRect(155,115,490,220,16,"#252936");
    g.fillStyle="#fff";g.textAlign="center";g.textBaseline="middle";g.font="bold 21px Arial";
    g.fillText("Are you sure you want to",400,165);g.fillText("restart the game?",400,195);
    button(235,240,140,48,"YES","#348b59");button(425,240,140,48,"NO","#a94b4b");
  }
  function drawDialogue(){
    if(!dialogue)return;
    g.fillStyle="rgba(0,0,0,.45)";g.fillRect(0,0,W,H);
    roundedRect(45,295,710,125,13,"#202633");g.strokeStyle="#a66a9c";g.lineWidth=3;g.strokeRect(45,295,710,125);
    g.fillStyle="#d99bc8";g.font="bold 18px Arial";g.textAlign="left";g.textBaseline="middle";g.fillText(dialogue.name,70,322);
    g.fillStyle="#fff";g.font="17px Arial";g.fillText(dialogue.dialogue[dialogue.line]||"...",70,357);
    g.fillStyle="#c6c6c6";g.font="12px Arial";g.textAlign="right";g.fillText("TAP TO CONTINUE",725,397);
  }
  function draw(){
    g.clearRect(0,0,W,H);g.save();
    g.translate(W/2,H/2);g.scale(zoom,zoom);g.translate(-W/2-cameraX,-H/2-cameraY);
    drawBackground();npcs.forEach(n=>n.type==="bike"?drawBike(n):drawPerson(n));drawPlayer();g.restore();
    if(started){roundedRect(W-54,12,42,38,8,"rgba(0,0,0,.72)");g.fillStyle="#fff";g.fillRect(W-40,22,5,18);g.fillRect(W-28,22,5,18);}
    drawDialogue();if(paused)drawPauseMenu();if(confirmRestart)drawRestartConfirm();
  }

  canvas.addEventListener("click",e=>{
    const r=canvas.getBoundingClientRect(),sx=(e.clientX-r.left)*W/r.width,sy=(e.clientY-r.top)*H/r.height;
    if(!started)return;
    if(confirmRestart){
      if(sx>=235&&sx<=375&&sy>=240&&sy<=288)restartGame();
      else if(sx>=425&&sx<=565&&sy>=240&&sy<=288)confirmRestart=false;
      return;
    }
    if(paused){
      if(sx>=300&&sx<=500&&sy>=180&&sy<=228)togglePause();
      else if(sx>=300&&sx<=500&&sy>=245&&sy<=293)askRestart();
      return;
    }
    if(dialogue){nextDialogue();return;}
    if(sx>=W-62&&sx<=W&&sy>=5&&sy<=58){togglePause();return;}
    const wx=(sx-W/2)/zoom+W/2+cameraX,wy=(sy-H/2)/zoom+H/2+cameraY;
    for(const n of npcs){
      if(n.type==="bike")continue;
      if(wx>=n.x-22&&wx<=n.x+22&&wy>=n.y-14&&wy<=n.y+n.h+5){
        if(Math.abs(player.x+player.w/2-n.x)<=150)talk(n);
        return;
      }
    }
  });

  function resetGame(){
    Object.assign(player,{x:80,y:GROUND-player.standingH,w:34,h:player.standingH,vx:0,vy:0,grounded:true,facing:1,crouching:false,punching:false,punchTimer:0,dashTimer:0,dashDirection:1});
    Object.assign(npcs[0],{x:480,direction:1,stopped:false,line:0});
    npcs[1].x=920;npcs[1].line=0;npcs[2].x=-200;npcs[3].x=WORLD+200;
    cameraX=0;cameraY=0;zoom=1;clearKeys();updateCamera(true);
  }
  function frame(){update();draw();raf=requestAnimationFrame(frame);}

  window.startGame=function(){
    if(raf)cancelAnimationFrame(raf);
    resetGame();started=true;paused=false;confirmRestart=false;dialogue=null;
    draw();raf=requestAnimationFrame(frame);
  };
  window.pauseGame=togglePause;
  window.restartGame=askRestart;

  const again=document.getElementById("again");
  if(again)again.addEventListener("click",e=>{e.preventDefault();askRestart();});

  resetGame();draw();
  console.info("AmoonLost'TheOrchid game.js berhasil diinisialisasi.");
})();
