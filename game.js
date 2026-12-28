(()=>{
  const c=document.querySelector('#game');
  const g=c.getContext('2d');
  const W=800,H=450;

  const scoreEl=document.querySelector('#score');
  const lifeEl=document.querySelector('#lives');
  const overlay=document.querySelector('#overlay');

  // BACKGROUND LEVEL 1
  const bg=new Image();
  bg.src='assets/backgrounds/level1_school_morning_map.png';

  const keys={left:false,right:false,jump:false};
  let p,cam,score,lives,flowers,enemies,frame,done,prevJump,last=0;

  // PLATFORM DAN TANAH
  const plats=[
    {x:0,y:385,w:440,h:90},
    {x:500,y:385,w:350,h:90},
    {x:920,y:385,w:330,h:90},
    {x:1320,y:385,w:430,h:90},
    {x:1850,y:385,w:400,h:90},
    {x:250,y:290,w:130,h:18},
    {x:630,y:300,w:140,h:18},
    {x:1020,y:280,w:150,h:18},
    {x:1450,y:290,w:150,h:18},
    {x:1950,y:290,w:160,h:18}
  ];

  function reset(){
    p={
      x:60,y:310,vx:0,vy:0,
      w:27,h:39,ground:false,inv:0
    };

    cam=0;
    score=0;
    lives=3;
    frame=0;
    done=false;
    prevJump=false;

    flowers=[
      [180,345],[290,250],[550,345],[690,260],
      [1060,240],[1170,345],[1500,250],[2020,250]
    ].map(([x,y])=>({x,y,taken:false}));

    enemies=[
      {x:350,min:320,max:410,v:1.1},
      {x:1080,min:970,max:1190,v:1.4},
      {x:1600,min:1450,max:1700,v:1.2},
      {x:2070,min:1930,max:2170,v:1.3}
    ].map(e=>({...e,y:350}));

    scoreEl.textContent=0;
    lifeEl.textContent=3;
    overlay.style.display='none';
  }

  function hit(a,b){
    return a.x<b.x+b.w &&
      a.x+a.w>b.x &&
      a.y<b.y+b.h &&
      a.y+a.h>b.y;
  }

  function end(win){
    done=true;
    overlay.style.display='block';

    document.querySelector('#result').textContent=
      win?'🌸 GARDEN RESTORED!':'GAME OVER';

    document.querySelector('#resultText').textContent=
      win
      ?'Kamu mengumpulkan semua 8 anggrek. Petualangan baru saja dimulai.'
      :'Taman masih menunggumu. Coba lagi!';
  }

  function hurt(){
    if(p.inv>0)return;

    lives--;
    lifeEl.textContent=lives;

    if(lives<=0){
      end(false);
      return;
    }

    p.x=Math.max(35,cam+40);
    p.y=280;
    p.vx=p.vy=0;
    p.inv=100;
  }

  function update(){
    if(done)return;

    frame++;

    if(p.inv>0)p.inv--;

    p.vx=keys.right?3.6:keys.left?-3.6:0;

    if(keys.jump&&!prevJump&&p.ground){
      p.vy=-10.8;
      p.ground=false;
    }

    prevJump=keys.jump;

    p.vy=Math.min(p.vy+.48,12);
    p.x=Math.max(0,p.x+p.vx);

    let old=p.y;
    p.y+=p.vy;
    p.ground=false;

    for(const a of plats){
      if(
        p.x+p.w>a.x &&
        p.x<a.x+a.w &&
        old+p.h<=a.y+5 &&
        p.y+p.h>=a.y &&
        p.vy>=0
      ){
        p.y=a.y-p.h;
        p.vy=0;
        p.ground=true;
      }
    }

    for(const f of flowers){
      if(
        !f.taken &&
        Math.abs(p.x+p.w/2-f.x)<24 &&
        Math.abs(p.y+p.h/2-f.y)<28
      ){
        f.taken=true;
        score++;
        scoreEl.textContent=score;
      }
    }

    for(const e of enemies){
      e.x+=e.v;

      if(e.x<e.min||e.x>e.max)e.v*=-1;

      if(hit(p,{x:e.x,y:e.y,w:28,h:35}))hurt();
    }

    if(p.y>H+80)hurt();

    if(score===8)end(true);

    cam=Math.max(0,Math.min(1450,p.x-250));
  }

  // GAMBAR DUNIA GAME
  function draw(){

    // BACKGROUND SEKOLAH PAGI
    if(bg.complete&&bg.naturalWidth>0){
      g.drawImage(bg,0,0,W,H);
    }else{
      const sky=g.createLinearGradient(0,0,0,H);
      sky.addColorStop(0,'#75c8f5');
      sky.addColorStop(1,'#d8edff');
      g.fillStyle=sky;
      g.fillRect(0,0,W,H);
    }

    g.save();
    g.translate(-cam,0);

    // PLATFORM
    for(const a of plats){
      g.fillStyle='#354b49';
      g.fillRect(a.x,a.y,a.w,a.h);

      g.fillStyle='#77926c';
      g.fillRect(a.x,a.y,a.w,8);

      g.fillStyle='#293a39';

      for(let x=a.x+12;x<a.x+a.w;x+=36){
        g.fillRect(x,a.y+22,12,7);
      }
    }

    // BUNGA
    for(const f of flowers){
      if(!f.taken){
        g.save();

        g.translate(
          f.x,
          f.y+Math.sin(frame*.08+f.x)*3
        );

        g.fillStyle='#e6a9d9';

        for(let i=0;i<5;i++){
          g.save();
          g.rotate(i*Math.PI*2/5);
          g.beginPath();
          g.ellipse(0,-9,5,9,0,0,7);
          g.fill();
          g.restore();
        }

        g.fillStyle='#f5e9a5';
        g.beginPath();
        g.arc(0,0,4,0,7);
        g.fill();

        g.restore();
      }
    }

    // MUSUH
    for(const e of enemies){
      g.fillStyle='#222433';
      g.fillRect(e.x,e.y+8,28,27);

      g.fillStyle='#9d83b0';
      g.fillRect(e.x+3,e.y,22,20);

      g.fillStyle='white';
      g.fillRect(e.x+7,e.y+7,5,6);
      g.fillRect(e.x+18,e.y+7,5,6);
    }

    // KARAKTER
    if(p.inv===0||Math.floor(frame/5)%2===0){
      g.fillStyle='#27213b';
      g.fillRect(p.x+4,p.y+11,20,27);

      g.fillStyle='#d9a889';
      g.fillRect(p.x+5,p.y,19,19);

      g.fillStyle='#3b3047';
      g.fillRect(p.x+3,p.y-3,21,8);

      g.fillStyle='#e9d5b4';
      g.fillRect(p.x+8,p.y+7,3,4);
      g.fillRect(p.x+18,p.y+7,3,4);

      g.fillStyle='#b57b9d';
      g.fillRect(p.x+3,p.y+20,23,7);

      g.fillStyle='#292238';
      g.fillRect(p.x+3,p.y+34,9,5);
      g.fillRect(p.x+17,p.y+34,9,5);
    }

    g.restore();
  }

  function loop(t){
    if(t-last>1000/30){
      update();
      draw();
      last=t;
    }

    requestAnimationFrame(loop);
  }

  // KONTROL LAYAR SENTUH
  document.querySelectorAll('[data-k]').forEach(b=>{
    let k=b.dataset.k;

    b.addEventListener('pointerdown',e=>{
      e.preventDefault();
      keys[k]=true;
      b.setPointerCapture(e.pointerId);
    });

    ['pointerup','pointercancel','lostpointercapture'].forEach(ev=>{
      b.addEventListener(ev,()=>keys[k]=false);
    });
  });

  // KONTROL KEYBOARD
  addEventListener('keydown',e=>{
    if(['ArrowLeft','ArrowRight','ArrowUp',' '].includes(e.key)){
      e.preventDefault();
    }

    if(e.key==='ArrowLeft'||e.key==='a')keys.left=true;
    if(e.key==='ArrowRight'||e.key==='d')keys.right=true;
    if(e.key===' '||e.key==='ArrowUp'||e.key==='w')keys.jump=true;
  },{passive:false});

  addEventListener('keyup',e=>{
    if(e.key==='ArrowLeft'||e.key==='a')keys.left=false;
    if(e.key==='ArrowRight'||e.key==='d')keys.right=false;
    if(e.key===' '||e.key==='ArrowUp'||e.key==='w')keys.jump=false;
  });

  document.querySelector('#restart').onclick=
  document.querySelector('#again').onclick=reset;

  reset();
  requestAnimationFrame(loop);

})();
