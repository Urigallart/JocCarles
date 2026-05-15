// FC background: players moving + kicking ball into goal (canvas)
// No assets needed. Works offline on Live Server.

export function startFCBackground(canvas) {
  const ctx = canvas.getContext("2d");
  let w = canvas.width = innerWidth;
  let h = canvas.height = innerHeight;

  const DPR = Math.min(2, devicePixelRatio || 1);
  function resize(){
    w = canvas.width = Math.floor(innerWidth * DPR);
    h = canvas.height = Math.floor(innerHeight * DPR);
    canvas.style.width = innerWidth + "px";
    canvas.style.height = innerHeight + "px";
    ctx.setTransform(1,0,0,1,0,0);
  }
  resize();
  addEventListener("resize", resize);

  // Scene layout
  const groundY = () => h * 0.78;
  const goal = {
    x: () => w * 0.78,
    y: () => groundY() - h * 0.18,
    ww: () => w * 0.16,
    hh: () => h * 0.18
  };

  // Player silhouettes (simple but clean)
  function drawPlayer(x, y, s, phase, isKeeper=false){
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);

    // subtle 3D shading
    const grad = ctx.createLinearGradient(-30, -80, 50, 60);
    grad.addColorStop(0, "rgba(255,255,255,.12)");
    grad.addColorStop(1, "rgba(255,255,255,.03)");
    ctx.fillStyle = grad;
    ctx.strokeStyle = "rgba(255,255,255,.10)";
    ctx.lineWidth = 2;

    // body
    ctx.beginPath();
    ctx.moveTo(0, -70);
    ctx.quadraticCurveTo(16, -45, 14, -10);
    ctx.quadraticCurveTo(10, 20, 0, 35);
    ctx.quadraticCurveTo(-10, 20, -14, -10);
    ctx.quadraticCurveTo(-16, -45, 0, -70);
    ctx.closePath();
    ctx.fill();

    // head
    ctx.beginPath();
    ctx.arc(0, -88, 10, 0, Math.PI*2);
    ctx.fill();

    // legs (kicking anim)
    const kick = Math.sin(phase) * 18;
    ctx.fillStyle = "rgba(255,255,255,.07)";

    // left leg
    ctx.save();
    ctx.rotate((-0.25 + kick/120));
    ctx.beginPath();
    ctx.roundRect(-8, 18, 10, 34, 5);
    ctx.fill();
    ctx.restore();

    // right leg
    ctx.save();
    ctx.rotate((0.25 - kick/80));
    ctx.beginPath();
    ctx.roundRect(-2, 18, 10, 34, 5);
    ctx.fill();
    ctx.restore();

    // arms
    ctx.save();
    ctx.rotate(-0.35);
    ctx.beginPath();
    ctx.roundRect(-28, -35, 10, 34, 6);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.rotate(0.35);
    ctx.beginPath();
    ctx.roundRect(18, -35, 10, 34, 6);
    ctx.fill();
    ctx.restore();

    // keeper gloves
    if(isKeeper){
      ctx.fillStyle = "rgba(255,201,74,.14)";
      ctx.beginPath(); ctx.roundRect(-36,-14,14,10,4); ctx.fill();
      ctx.beginPath(); ctx.roundRect(22,-14,14,10,4); ctx.fill();
    }

    ctx.restore();
  }

  // Ball
  const ball = { x: w*0.22, y: groundY()-40, vx: 0, vy: 0, r: 10*DPR };
  let kickTimer = 0;

  function resetBall(){
    ball.x = w*0.22;
    ball.y = groundY()-40;
    ball.vx = 0;
    ball.vy = 0;
    kickTimer = 0;
  }

  // helpers
  function glowCircle(x,y,r,alpha){
    ctx.save();
    const g = ctx.createRadialGradient(x,y,0,x,y,r*3);
    g.addColorStop(0, `rgba(99,179,255,${0.18*alpha})`);
    g.addColorStop(1, `rgba(255,61,106,0)`);
    ctx.fillStyle=g;
    ctx.beginPath();
    ctx.arc(x,y,r*3,0,Math.PI*2);
    ctx.fill();
    ctx.restore();
  }

  // main loop
  let t0 = performance.now();
  function frame(t){
    const dt = Math.min(0.033, (t - t0)/1000);
    t0 = t;

    // Clear
    ctx.clearRect(0,0,w,h);

    // Background gradient wash
    const bg = ctx.createLinearGradient(0,0,w,h);
    bg.addColorStop(0, "rgba(99,179,255,.06)");
    bg.addColorStop(0.5, "rgba(0,0,0,0)");
    bg.addColorStop(1, "rgba(255,61,106,.05)");
    ctx.fillStyle = bg;
    ctx.fillRect(0,0,w,h);

    // Pitch
    const gy = groundY();
    ctx.fillStyle = "rgba(0,0,0,.25)";
    ctx.fillRect(0, gy, w, h-gy);

    // Pitch lines
    ctx.strokeStyle = "rgba(255,255,255,.08)";
    ctx.lineWidth = 2*DPR;
    ctx.beginPath();
    ctx.moveTo(w*0.05, gy);
    ctx.lineTo(w*0.95, gy);
    ctx.stroke();

    // Goal
    const gx = goal.x(), gy2 = goal.y(), gww=goal.ww(), ghh=goal.hh();
    ctx.strokeStyle = "rgba(255,255,255,.14)";
    ctx.lineWidth = 3*DPR;
    ctx.strokeRect(gx, gy2, gww, ghh);

    // Net lines
    ctx.strokeStyle = "rgba(255,255,255,.07)";
    ctx.lineWidth = 1.5*DPR;
    for(let i=0;i<9;i++){
      const xx = gx + (gww/9)*i;
      ctx.beginPath(); ctx.moveTo(xx, gy2); ctx.lineTo(xx, gy2+ghh); ctx.stroke();
    }
    for(let i=0;i<6;i++){
      const yy = gy2 + (ghh/6)*i;
      ctx.beginPath(); ctx.moveTo(gx, yy); ctx.lineTo(gx+gww, yy); ctx.stroke();
    }

    // Players positions (parallax)
    const phase = t/350;
    const p1x = w*0.18 + Math.sin(phase)*18*DPR;
    const p1y = gy - 20*DPR;
    const p2x = w*0.72 + Math.cos(phase*0.9)*14*DPR;
    const p2y = gy - 18*DPR;

    // Kick cycle
    kickTimer += dt;
    const kickPhase = (kickTimer*3.2);

    // Ball physics (kick every ~2.6s)
    if(kickTimer > 2.6){
      kickTimer = 0;
      // kick towards goal
      ball.vx = (w*0.65) * (0.85 + Math.random()*0.15);
      ball.vy = -(h*0.38) * (0.75 + Math.random()*0.18);
    }

    // integrate
    const g = 1200 * DPR; // gravity
    ball.vy += g*dt;
    ball.x += ball.vx*dt;
    ball.y += ball.vy*dt;

    // ground bounce
    if(ball.y > gy - ball.r){
      ball.y = gy - ball.r;
      ball.vy *= -0.35;
      ball.vx *= 0.78;
    }

    // reset if ball leaves
    if(ball.x > w*1.02 || ball.x < -w*0.1){
      resetBall();
    }

    // Goal collision: if enters rectangle, small "net" bounce and reset
    if(ball.x > gx && ball.x < gx+gww && ball.y > gy2 && ball.y < gy2+ghh){
      // goal glow
      glowCircle(gx+gww/2, gy2+ghh/2, 28*DPR, 1);
      resetBall();
    }

    // Draw players (behind ball)
    drawPlayer(p1x, p1y, 1.2*DPR, kickPhase, false);        // kicker
    drawPlayer(p2x, p2y, 1.25*DPR, kickPhase*0.9, true);    // keeper

    // Ball glow + ball
    glowCircle(ball.x, ball.y, ball.r, 1);
    ctx.fillStyle = "rgba(255,255,255,.90)";
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI*2);
    ctx.fill();

    // ball seams
    ctx.strokeStyle = "rgba(0,0,0,.28)";
    ctx.lineWidth = 2*DPR;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r*0.55, 0, Math.PI*2);
    ctx.stroke();

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
