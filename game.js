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

  const keys = { left:false, right:false, up:false, jump:false, down:false };
  const player = {
    x:80, y:GROUND-48, w:34, h:48, standingH:48, crouchH:27,
    vx:0, vy:0, speed:4, jumpPower:-12, grounded:true, facing:1,
    crouching:false, depth:0, punching:false, punchTimer:0, dashTimer:0, dashDirection:1, walkPhase:0
  };

  const sidewalkY = GROUND - 72;
  const npcs = [
    {id:1,name:"Bagas",gender:"male",type:"walker",x:480,y:sidewalkY,w:30,h:45,speed:1.1,direction:1,minX:350,maxX:1150,stopped:false,color:"#2879d0",hair:"#34251e",pattern:"plain",dialogue:["Hey! Nice weather today, isn't it?","I usually take a walk around here.","Well, see you around!"],line:0},
    {id:2,name:"Putri",gender:"female",type:"standing",x:920,y:sidewalkY,w:30,h:46,color:"#ec82b7",hair:"#553047",pattern:"plain",dialogue:["Oh, hello there!","It's peaceful here, don't you think?","I hope you have a nice day."],line:0},
    {id:3,name:"Black Rider",type:"bike",x:-200,y:GROUND-28,speed:3,direction:1,color:"#202020",bike:"sport"},
    {id:4,name:"Green Rider",type:"bike",x:WORLD+200,y:GROUND-28,speed:2.2,direction:-1,color:"#3c9c58",bike:"classic"},
    {id:5,name:"Pahri",gender:"male",type:"walker",x:1250,y:sidewalkY,w:30,h:45,speed:0.85,direction:1,minX:1180,maxX:1650,stopped:false,color:"#e6a23c",hair:"#38251c",pattern:"stripes",dialogue:["I like taking the long way home.","The evening air feels nice.","See you later!"],line:0},
    {id:6,name:"Yola",gender:"female",type:"standing",x:1780,y:sidewalkY,w:30,h:45,color:"#9b70c7",hair:"#29213b",pattern:"dots",dialogue:["I'm waiting for a friend.","They said they'd be here soon.","Have a good day!"],line:0},
    {id:7,name:"Red Rider",type:"bike",x:-900,y:GROUND-28,speed:2.6,direction:1,color:"#bd3945",bike:"sport"},
    {id:8,name:"Iki",gender:"male",type:"walker",x:2250,y:sidewalkY,w:30,h:45,speed:1,direction:-1,minX:2050,maxX:2350,stopped:false,color:"#4b9a78",hair:"#27211c",pattern:"plaid",dialogue:["I walk here every afternoon.","It helps me clear my head.","Take care!"],line:0},
    {id:9,name:"Zahra",gender:"female",type:"standing",x:2700,y:sidewalkY,w:30,h:45,color:"#e77b68",hair:"#57362d",pattern:"stripes",dialogue:["That shop has the best snacks.","Maybe I'll stop by later.","Bye!"],line:0},
    {id:10,name:"Yellow Rider",type:"bike",x:WORLD+900,y:GROUND-28,speed:2.9,direction:-1,color:"#d5a52e",bike:"classic"},
    {id:11,name:"Putra",gender:"male",type:"walker",x:3400,y:sidewalkY,w:30,h:45,speed:0.75,direction:1,minX:3300,maxX:3750,stopped:false,color:"#4e78b8",hair:"#30231d",pattern:"dots",dialogue:["The road gets busy around this time.","I prefer walking on the sidewalk.","See you around!"],line:0},
    {id:12,name:"Adinda",gender:"female",type:"standing",x:4050,y:sidewalkY,w:30,h:45,color:"#d66aa5",hair:"#3a2739",pattern:"plaid",dialogue:["I love the little flowers nearby.","They make this place feel warmer.","Have a lovely day!"],line:0},
    {id:13,name:"Blue Rider",type:"bike",x:-1500,y:GROUND-28,speed:2.4,direction:1,color:"#3978c4",bike:"sport"},
    {id:14,name:"Jono",gender:"male",type:"walker",x:4850,y:sidewalkY,w:30,h:45,speed:0.9,direction:-1,minX:4700,maxX:5050,stopped:false,color:"#8a9b45",hair:"#30271e",pattern:"stripes",dialogue:["Almost sunset. Time flies, huh?","I should head back soon.","Until next time!"],line:0},
    {id:15,name:"Yasmin",gender:"female",type:"standing",x:5450,y:sidewalkY,w:30,h:45,color:"#e4e0d8",hair:"#6b526f",pattern:"plaid",dialogue:["Sometimes a quiet walk is enough.","I hope you find what you're looking for.","Goodbye for now."],line:0}
  ];

  const bg = new Image();
  bg.src = "./assets/backgrounds/background_baru.png";
  bg.onerror = () => console.warn("Background tidak ditemukan; memakai latar cadangan.");

  function clearKeys(){ Object.keys(keys).forEach(k => keys[k] = false); }
  function setKey(k,v){ if (k in keys) keys[k] = v; }

  function updateCamera(snap=false) {
    const vw=W/zoom, vh=H/zoom;
    const tx=player.x+player.w/2-vw*0.5;
    const ty=player.y+player.h/2+player.depth-vh*0.5;
    const maxX=Math.max(0,WORLD-vw), maxY=Math.max(0,H-vh);
    const x=Math.min(tx,maxX);
    const y=Math.max(0,Math.min(ty,maxY));
    if(snap){cameraX=x;cameraY=y;}
    else {cameraX+=(x-cameraX)*0.12;cameraY+=(y-cameraY)*0.14;}
  }

  function changeZoom(amount) {
    zoom=Math.max(MIN_ZOOM,Math.min(MAX_ZOOM,zoom+amount));
    updateCamera(true);
  }

  function dash() {
    if(!started||paused||dialogue)return;
    player.dashDirection=player.facing; player.dashTimer=10;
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
    dialogue=npc; npc.line=0; clearKeys(); player.vx=0; player.dashTimer=0;
  }
  function closeDialogue() {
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
  const joystick=document.getElementById("joystick");
  const stick=document.getElementById("stick");
  if(joystick&&stick){
    let joyPointer=null;
    const releaseJoy=()=>{joyPointer=null;stick.style.transform="translate(0,0)";setKey("left",false);setKey("right",false);setKey("up",false);setKey("down",false);};
    joystick.addEventListener("pointerdown",e=>{if(!started||paused||dialogue)return;e.preventDefault();joyPointer=e.pointerId;joystick.setPointerCapture(e.pointerId);moveJoy(e);});
    joystick.addEventListener("pointermove",e=>{if(e.pointerId===joyPointer)moveJoy(e);});
    joystick.addEventListener("pointerup",releaseJoy);joystick.addEventListener("pointercancel",releaseJoy);joystick.addEventListener("lostpointercapture",releaseJoy);
    function moveJoy(e){const r=joystick.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=(e.clientX-cx)/(r.width*.34),dy=(e.clientY-cy)/(r.height*.34);const mag=Math.hypot(dx,dy);if(mag>1){dx/=mag;dy/=mag;}stick.style.transform=`translate(${dx*25}px,${dy*25}px)`;setKey("left",dx<-.28);setKey("right",dx>.28);setKey("up",dy<-.28);setKey("down",dy>.28);}
  }

  document.querySelectorAll("[data-action]").forEach(btn=>{
    btn.addEventListener("pointerdown",e=>{
      e.preventDefault();
      if(btn.dataset.action==="dash")dash();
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
    if(k==="arrowup"||k==="w")setKey("up",true);
    if(k==="arrowdown"||k==="s")setKey("down",true);
    if(k===" ")setKey("jump",true);
    if(["arrowleft","arrowright","arrowup","arrowdown"," "].includes(k))e.preventDefault();
    if(k==="+"||k==="=")changeZoom(ZOOM_STEP);
    if(k==="-"||k==="_")changeZoom(-ZOOM_STEP);
    if(k==="j")punch();
    if(k==="q")dash();
  });
    document.addEventListener("keyup",e=>{
    const k=e.key.toLowerCase();
    if(k==="arrowleft"||k==="a")setKey("left",false);
    if(k==="arrowright"||k==="d")setKey("right",false);
    if(k==="arrowup"||k==="w")setKey("up",false);
    if(k==="arrowdown"||k==="s")setKey("down",false);
    if(k===" ")setKey("jump",false);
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
    for(const n of npcs){
      if(n.type==="walker"&&!n.stopped){
        n.x+=n.speed*n.direction;
        n.walkPhase=(n.walkPhase||0)+Math.max(.055,n.speed*.075);
        if(n.x>=n.maxX){n.x=n.maxX;n.direction=-1;}
        if(n.x<=n.minX){n.x=n.minX;n.direction=1;}
      }else if(n.type==="bike"){
        n.x+=n.speed*n.direction;
      }else if(n.type==="standing"){
        n.idlePhase=(n.idlePhase||0)+.035;
      }
      if(n.type==="bike"){
        if(n.direction>0&&n.x>WORLD+250)n.x=-250;
        if(n.direction<0&&n.x<-250)n.x=WORLD+250;
      }
    }
  }

  function update(){
    if(!started||paused)return;
    updateNPCs();
    if(dialogue){updateCamera();return;}
    player.vx=0;
    const was=player.crouching;
    player.crouching=false;
    if(player.grounded&&player.crouching&&!was){player.y+=player.standingH-player.crouchH;player.h=player.crouchH;}
    if(player.grounded&&!player.crouching&&was){player.y-=player.standingH-player.crouchH;player.h=player.standingH;}
    if(!player.crouching){
      if(keys.left){player.vx=-player.speed;player.facing=-1;}
      if(keys.right){player.vx=player.speed;player.facing=1;}
    }
    if(player.dashTimer>0){player.vx=player.dashDirection*11;player.dashTimer--;}
    if(keys.jump&&player.grounded&&!player.crouching){player.vy=player.jumpPower;player.grounded=false;}
    player.x=Math.max(0,Math.min(WORLD-player.w,player.x+player.vx));
    // Depth lane: up moves toward the sidewalk, down toward the foreground.
    if(keys.up)player.depth=Math.max(-58,player.depth-2.8);
    if(keys.down)player.depth=Math.min(38,player.depth+2.8);
    player.vy+=GRAVITY;player.y+=player.vy;
    if(player.y+player.h>=GROUND&&player.vy>=0){player.y=GROUND-player.h;player.vy=0;player.grounded=true;}
    else player.grounded=false;
    if(Math.abs(player.vx)>0.2 && player.grounded){
      player.walkPhase=(player.walkPhase||0)+Math.min(.22,Math.abs(player.vx)*.045);
    }
    if(player.punchTimer>0)player.punchTimer--;else player.punching=false;
    updateCamera();
  }

  function roundedRect(x,y,w,h,r,color){
    r=Math.min(r,w/2,h/2);g.fillStyle=color;g.beginPath();
    g.moveTo(x+r,y);g.lineTo(x+w-r,y);g.quadraticCurveTo(x+w,y,x+w,y+r);
    g.lineTo(x+w,y+h-r);g.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
    g.lineTo(x+r,y+h);g.quadraticCurveTo(x,y+h,x,y+h-r);
    g.lineTo(x,y+r);g.quadraticCurveTo(x,y,x+r,y);g.closePath();g.fill();
  }
  // Full-body humanoid renderer: articulated arms, neck, head and animated legs.
  function drawPerson(n){
    const phase=n.walkPhase||0;
    const walking=n.type==="walker"&&!n.stopped;
    const swing=walking?Math.sin(phase)*.62:Math.sin((n.idlePhase||0))*.045;
    const bob=walking?Math.abs(Math.sin(phase*2))*1.4:Math.sin((n.idlePhase||0)*1.5)*.45;
    const skin="#efc4a4";
    g.save();
    g.translate(n.x,n.y+bob);
    g.scale(n.direction||1,1);

    // Legs and shoes move in opposition for a readable walk cycle.
    const legA=walking?Math.sin(phase)*.58:0;
    const legB=walking?-Math.sin(phase)*.58:0;
    g.lineCap="round";
    g.strokeStyle="#25252a";g.lineWidth=7;
    g.save();g.translate(-5,29);g.rotate(legA);g.beginPath();g.moveTo(0,0);g.lineTo(0,13);g.stroke();
    g.fillStyle="#202126";g.beginPath();g.ellipse(1,14,7,3.2,0,0,Math.PI*2);g.fill();g.restore();
    g.save();g.translate(5,29);g.rotate(legB);g.beginPath();g.moveTo(0,0);g.lineTo(0,13);g.stroke();
    g.fillStyle="#202126";g.beginPath();g.ellipse(1,14,7,3.2,0,0,Math.PI*2);g.fill();g.restore();

    // Arms pivot from the shoulders and counter-swing with the legs.
    g.strokeStyle=skin;g.lineWidth=5.5;
    g.save();g.translate(-12,13);g.rotate(walking?-swing*.82:-.08);g.beginPath();g.moveTo(0,0);g.lineTo(-1,13);g.stroke();g.restore();
    g.save();g.translate(12,13);g.rotate(walking?swing*.82:.08);g.beginPath();g.moveTo(0,0);g.lineTo(1,13);g.stroke();g.restore();

    // Torso with clothing pattern.
    g.fillStyle=n.color;roundedRect(-11,9,22,23,4,n.color);
    g.save();g.beginPath();g.rect(-11,9,22,23);g.clip();
    if(n.pattern==="stripes"){
      g.strokeStyle="rgba(255,255,255,.58)";g.lineWidth=3;
      for(let yy=12;yy<34;yy+=7){g.beginPath();g.moveTo(-12,yy);g.lineTo(12,yy);g.stroke();}
    }else if(n.pattern==="dots"){
      g.fillStyle="rgba(255,255,255,.75)";
      for(let yy=14;yy<31;yy+=8)for(let xx=-7;xx<9;xx+=8){g.beginPath();g.arc(xx,yy,1.5,0,Math.PI*2);g.fill();}
    }else if(n.pattern==="plaid"){
      g.strokeStyle="rgba(245,235,210,.55)";g.lineWidth=1.5;
      for(let xx=-9;xx<12;xx+=7){g.beginPath();g.moveTo(xx,9);g.lineTo(xx,32);g.stroke();}
      for(let yy=13;yy<32;yy+=7){g.beginPath();g.moveTo(-11,yy);g.lineTo(11,yy);g.stroke();}
    }
    g.restore();

    // Neck, head, ears and hair are separate shapes for clearer anatomy.
    g.fillStyle=skin;g.fillRect(-4,4,8,8);
    g.fillStyle=skin;g.beginPath();g.ellipse(0,-1,10,12,0,0,Math.PI*2);g.fill();
    g.fillStyle=n.hair||"#34251e";
    g.beginPath();g.arc(0,-5,10,Math.PI,Math.PI*2);g.fill();
    g.fillRect(-10,-5,3,10);
    if(n.gender==="female")g.fillRect(7,-5,4,17);
    else g.fillRect(7,-5,3,5);
    g.fillStyle="#242424";g.beginPath();g.arc(4,-1,1.25,0,Math.PI*2);g.fill();
    g.restore();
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
    const depthScale=1+player.depth*0.0018;
    const moving=Math.abs(player.vx)>0.2&&player.grounded;
    const phase=player.walkPhase||0;
    const swing=moving?Math.sin(phase)*.62:0;
    g.save();
    g.translate(player.x+player.w/2,player.y+player.depth);
    g.scale(player.facing*depthScale,depthScale);

    // Ground shadow.
    g.fillStyle="rgba(0,0,0,.22)";g.beginPath();
    g.ellipse(0,player.grounded?player.h+3:player.h+12,19,5,0,0,Math.PI*2);g.fill();

    // Animated legs and shoes.
    g.strokeStyle="#263238";g.lineWidth=8;g.lineCap="round";
    g.save();g.translate(-7,player.h-17);g.rotate(swing);g.beginPath();g.moveTo(0,0);g.lineTo(0,14);g.stroke();
    g.fillStyle="#17191d";g.beginPath();g.ellipse(1,15,8,3.5,0,0,Math.PI*2);g.fill();g.restore();
    g.save();g.translate(7,player.h-17);g.rotate(-swing);g.beginPath();g.moveTo(0,0);g.lineTo(0,14);g.stroke();
    g.fillStyle="#17191d";g.beginPath();g.ellipse(1,15,8,3.5,0,0,Math.PI*2);g.fill();g.restore();

    // Torso and swinging arms.
    g.fillStyle="#263238";roundedRect(-13,4,26,player.h-17,5,"#263238");
    g.strokeStyle="#f0c5a0";g.lineWidth=6;
    g.save();g.translate(-12,10);g.rotate(-swing*.82);g.beginPath();g.moveTo(0,0);g.lineTo(-1,14);g.stroke();g.restore();
    g.save();g.translate(12,10);g.rotate(swing*.82);g.beginPath();g.moveTo(0,0);g.lineTo(1,14);g.stroke();g.restore();
    if(player.punching){g.strokeStyle="#f0c5a0";g.lineWidth=6;g.beginPath();g.moveTo(12,12);g.lineTo(34,14);g.stroke();}

    // Neck and head.
    g.fillStyle="#f0c5a0";g.fillRect(-4,-3,8,10);
    g.beginPath();g.ellipse(0,-13,12,13,0,0,Math.PI*2);g.fill();
    g.fillStyle="#30251f";g.beginPath();g.arc(0,-17,12,Math.PI,Math.PI*2);g.fill();
    g.fillRect(-12,-17,4,8);g.fillStyle="#222";g.beginPath();g.arc(5,-13,1.5,0,Math.PI*2);g.fill();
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
    // Keep most of the world visible while showing a large speaker portrait.
    g.fillStyle="rgba(0,0,0,.18)";g.fillRect(0,0,W,H);
    roundedRect(24,337,548,88,12,"#202633");
    g.strokeStyle="#a66a9c";g.lineWidth=2;g.stroke();
    g.fillStyle="#d99bc8";g.font="bold 17px Arial";g.textAlign="left";g.textBaseline="middle";
    g.fillText(dialogue.name,44,359);
    g.fillStyle="#fff";g.font="15px Arial";
    const line=dialogue.dialogue[dialogue.line]||"...";
    // Wrap long dialogue into two compact lines.
    const max=500, words=line.split(" ");let rows=[""],idx=0;
    for(const word of words){const test=rows[idx]?rows[idx]+" "+word:word;if(g.measureText(test).width>max&&rows[idx]){rows.push(word);idx++;}else rows[idx]=test;}
    rows.slice(0,2).forEach((row,i)=>g.fillText(row,44,382+i*18));
    g.fillStyle="#c6c6c6";g.font="10px Arial";g.textAlign="right";g.fillText("TAP TO CONTINUE",553,414);

    // Large portrait panel at the right, using the NPC's in-game appearance.
    roundedRect(610,235,164,190,13,"#202633");
    g.strokeStyle="#a66a9c";g.lineWidth=2;g.stroke();
    g.save();g.beginPath();g.rect(620,245,144,143);g.clip();g.translate(692,292);g.scale(3.5,3.5);drawPerson({...dialogue,x:0,y:0,direction:1});g.restore();
    g.fillStyle="#fff";g.font="bold 12px Arial";g.textAlign="center";g.fillText(dialogue.name,692,397);
  }
  function draw(){
    g.clearRect(0,0,W,H);g.save();
    g.scale(zoom,zoom);g.translate(-cameraX,-cameraY);
    drawBackground();
    const actors=[...npcs.map(n=>({y:n.y+(n.h||28),draw:()=>n.type==="bike"?drawBike(n):drawPerson(n)})),{y:player.y+player.depth+player.h,draw:drawPlayer}].sort((a,b)=>a.y-b.y);
    actors.forEach(a=>a.draw());g.restore();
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
    const wx=sx/zoom+cameraX,wy=sy/zoom+cameraY;
    for(const n of npcs){
      if(n.type==="bike")continue;
      if(wx>=n.x-22&&wx<=n.x+22&&wy>=n.y-14&&wy<=n.y+n.h+5){
        if(Math.abs(player.x+player.w/2-n.x)<=150 && Math.abs((player.y+player.h+player.depth)-(n.y+n.h))<=75)talk(n);
        return;
      }
    }
  });

  function resetGame(){
    Object.assign(player,{x:80,y:GROUND-player.standingH,w:34,h:player.standingH,vx:0,vy:0,grounded:true,facing:1,crouching:false,depth:0,punching:false,punchTimer:0,dashTimer:0,dashDirection:1,walkPhase:0});
    npcs.forEach(n=>{if(n.type==="walker"){n.stopped=false;n.walkPhase=0;}if(n.type==="standing")n.idlePhase=0;if(n.dialogue)n.line=0;});
    npcs[0].x=480;npcs[0].direction=1;npcs[1].x=920;
    npcs[2].x=-200;npcs[3].x=WORLD+200;npcs[6].x=-900;npcs[9].x=WORLD+900;npcs[12].x=-1500;
    for(const n of npcs)if(n.type!=="bike")n.y=sidewalkY;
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
