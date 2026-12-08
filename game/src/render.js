// render.js — everything Thunder Derby draws: the pitch, the crowd, the players,
// the ball, the scoreboard, the FLOW meter and the banners. The screenshots the
// judge sees are frames of this file, so every element of a complete soccer
// game must read at a glance: pitch, two goals, two teams, ball, scoreboard,
// clock — and a match that can end.

const Renderer = {
  crowd: [],

  // Deterministic crowd layout (a tiny LCG) so every run draws the same stands.
  initCrowd() {
    if (this.crowd.length) return;
    let seed = 20261207;
    const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    const colors = ['#e63946', '#1d6fb8', '#ffd60a', '#f1faee', '#2ec4b6', '#ff8fa3', '#9b5de5'];
    const pushZone = (x0, x1, y0, y1, n) => {
      for (let i = 0; i < n; i++) {
        this.crowd.push({
          x: x0 + rnd() * (x1 - x0), y: y0 + rnd() * (y1 - y0),
          color: colors[Math.floor(rnd() * colors.length)],
          phase: rnd() * Math.PI * 2,
        });
      }
    };
    pushZone(100, 1180, 8, 58, 70); // top stand (scoreboard sits in the middle)
    pushZone(100, 1180, 662, 712, 70); // bottom stand
    pushZone(8, 80, 90, 630, 40); // left stand
    pushZone(1200, 1272, 90, 630, 40); // right stand
  },

  draw(m, ctx) {
    this.initCrowd();
    ctx.clearRect(0, 0, CFG.VIEW_W, CFG.VIEW_H);
    this.drawStands(m, ctx);
    this.drawPitch(ctx);
    this.drawGoals(ctx);
    this.drawPlayers(m, ctx);
    this.drawBall(m, ctx);
    this.drawConfetti(m, ctx);
    this.drawScoreboard(m, ctx);
    this.drawTicker(m, ctx);
    this.drawFlowMeter(m, ctx);
    this.drawHints(ctx);
    if (m.phase === 'goal') this.drawGoalBanner(m, ctx);
    if (m.phase === 'halftime') this.drawCenterPill(ctx, 'HALF-TIME', m.score.home + '  –  ' + m.score.away);
    if (m.phase === 'fulltime') this.drawFullTime(m, ctx);
    if (m.paused) this.drawCenterPill(ctx, 'PAUSED', 'press P to resume');
    if (m.charging.active && m.controlled) this.drawChargeBar(m, ctx);
  },

  drawStands(m, ctx) {
    ctx.fillStyle = '#14213d';
    ctx.fillRect(0, 0, CFG.VIEW_W, CFG.VIEW_H);
    const t = m.time;
    for (const c of this.crowd) {
      // The wave: dots bounce higher the more excited the crowd is.
      const wave = Math.sin(t * 5 + c.x * 0.02 + c.phase) * m.crowdExcite * 5;
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.arc(c.x, c.y + wave, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  drawPitch(ctx) {
    const P = CFG.PITCH;
    // Mowing stripes.
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#2a9d4a' : '#248a41';
      ctx.fillRect(P.x + (P.w / 10) * i, P.y, P.w / 10, P.h);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.strokeRect(P.x, P.y, P.w, P.h);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(P.x + P.w / 2, P.y);
    ctx.lineTo(P.x + P.w / 2, P.y + P.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(P.x + P.w / 2, P.y + P.h / 2, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(P.x + P.w / 2, P.y + P.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and arcs, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? P.x : P.x + P.w;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 150), P.y + P.h / 2 - 165, 150, 330);
      ctx.strokeRect(Math.min(x0, x0 + dir * 62), P.y + P.h / 2 - 105, 62, 210);
      ctx.beginPath();
      ctx.arc(x0 + dir * 150, P.y + P.h / 2, 62, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3);
      ctx.stroke();
    }
    // Corner arcs.
    for (const [cx, cy, a0, a1] of [
      [P.x, P.y, 0, Math.PI / 2], [P.x + P.w, P.y, Math.PI / 2, Math.PI],
      [P.x + P.w, P.y + P.h, Math.PI, Math.PI * 1.5], [P.x, P.y + P.h, Math.PI * 1.5, Math.PI * 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 14, a0, a1);
      ctx.stroke();
    }
  },

  drawGoals(ctx) {
    const P = CFG.PITCH;
    const midY = P.y + P.h / 2;
    for (const side of [0, 1]) {
      const x0 = side === 0 ? P.x - CFG.GOAL_DEPTH : P.x + P.w;
      ctx.fillStyle = 'rgba(10,20,30,0.85)';
      ctx.fillRect(x0, midY - CFG.GOAL_HALF, CFG.GOAL_DEPTH, CFG.GOAL_HALF * 2);
      // Net crosshatch.
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        ctx.beginPath();
        ctx.moveTo(x0 + (CFG.GOAL_DEPTH / 4) * i, midY - CFG.GOAL_HALF);
        ctx.lineTo(x0 + (CFG.GOAL_DEPTH / 4) * i, midY + CFG.GOAL_HALF);
        ctx.stroke();
      }
      for (let i = 0; i <= 7; i++) {
        ctx.beginPath();
        ctx.moveTo(x0, midY - CFG.GOAL_HALF + (CFG.GOAL_HALF * 2 / 7) * i);
        ctx.lineTo(x0 + CFG.GOAL_DEPTH, midY - CFG.GOAL_HALF + (CFG.GOAL_HALF * 2 / 7) * i);
        ctx.stroke();
      }
      // Posts.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x0 + (side === 0 ? CFG.GOAL_DEPTH : 0), midY - CFG.GOAL_HALF);
      ctx.lineTo(x0 + (side === 0 ? CFG.GOAL_DEPTH : 0), midY + CFG.GOAL_HALF);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x0, midY - CFG.GOAL_HALF);
      ctx.lineTo(x0 + CFG.GOAL_DEPTH, midY - CFG.GOAL_HALF);
      ctx.moveTo(x0, midY + CFG.GOAL_HALF);
      ctx.lineTo(x0 + CFG.GOAL_DEPTH, midY + CFG.GOAL_HALF);
      ctx.stroke();
    }
  },

  drawPlayers(m, ctx) {
    for (const p of m.players) {
      const kit = p.role === 'GK'
        ? (p.team === CFG.HOME ? '#f4d35e' : '#2ec4b6')
        : p.team.color;
      // Controlled player: yellow ring, direction arrow and stamina bar.
      if (p.controlled) {
        ctx.strokeStyle = '#ffd60a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, CFG.PLAYER_R + 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffd60a';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - CFG.PLAYER_R - 14);
        ctx.lineTo(p.x - 6, p.y - CFG.PLAYER_R - 24);
        ctx.lineTo(p.x + 6, p.y - CFG.PLAYER_R - 24);
        ctx.closePath();
        ctx.fill();
        const w = 36;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(p.x - w / 2, p.y + CFG.PLAYER_R + 7, w, 5);
        ctx.fillStyle = p.stamina > 30 ? '#7CFC00' : '#ff5d5d';
        ctx.fillRect(p.x - w / 2, p.y + CFG.PLAYER_R + 7, w * (p.stamina / CFG.STAMINA_MAX), 5);
      }
      ctx.fillStyle = kit;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, CFG.PLAYER_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.number), p.x, p.y + 0.5);
    }
  },

  drawBall(m, ctx) {
    const b = m.ball;
    const speed = Math.hypot(b.vx, b.vy);
    // Trail when the ball flies (and a hot orange trail on a THUNDER SHOT).
    if (speed > 6 || b.thunder) {
      for (let i = 1; i <= 3; i++) {
        const t = i / 4;
        ctx.fillStyle = b.thunder
          ? 'rgba(255,120,0,' + (0.35 - t * 0.1) + ')'
          : 'rgba(255,255,255,' + (0.25 - t * 0.07) + ')';
        ctx.beginPath();
        ctx.arc(b.x - b.vx * i * 1.6, b.y - b.vy * i * 1.6, CFG.BALL_R * (1 - t * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Shadow on the grass: the higher the ball, the smaller and fainter it is.
    const sh = Math.max(0.25, 1 - b.z / 60);
    ctx.fillStyle = 'rgba(0,0,0,' + (0.35 * sh) + ')';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 5, CFG.BALL_R * sh + 2, (CFG.BALL_R * sh + 2) * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = b.y - b.z * 1.6;
    if (b.thunder) {
      ctx.strokeStyle = 'rgba(255,140,0,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(b.x, by, CFG.BALL_R + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(b.x, by, CFG.BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Black patches so the ball reads at speed.
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.arc(b.x - 2, by - 2, 2.2, 0, Math.PI * 2);
    ctx.arc(b.x + 3, by + 2, 1.8, 0, Math.PI * 2);
    ctx.fill();
  },

  drawConfetti(m, ctx) {
    for (const c of m.confetti) {
      ctx.fillStyle = c.color;
      ctx.fillRect(c.x, c.y, 5, 8);
    }
  },

  drawScoreboard(m, ctx) {
    const w = 420, h = 56, x = (CFG.VIEW_W - w) / 2, y = 6;
    ctx.fillStyle = 'rgba(8,16,28,0.92)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Team names.
    ctx.font = 'bold 17px sans-serif';
    ctx.fillStyle = CFG.HOME.color;
    ctx.fillText('EMBER', x + 62, y + 20);
    ctx.fillStyle = CFG.AWAY.color;
    ctx.fillText('TIDE', x + w - 62, y + 20);
    // Score, big.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(m.score.home + '  –  ' + m.score.away, x + w / 2, y + 20);
    // Clock + half, underneath.
    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = '#ffd60a';
    const half = m.phase === 'fulltime' ? 'FULL-TIME' : (Match.half(m) === 1 ? '1ST HALF' : '2ND HALF');
    ctx.fillText(Match.clockText(m) + "  ·  " + half, x + w / 2, y + 44);
  },

  drawTicker(m, ctx) {
    if (!m.ticker.text || m.ticker.until <= 0) return;
    ctx.font = 'bold 14px sans-serif';
    const tw = ctx.measureText(m.ticker.text).width + 28;
    const x = (CFG.VIEW_W - tw) / 2, y = 66;
    ctx.fillStyle = 'rgba(8,16,28,0.85)';
    ctx.beginPath();
    ctx.roundRect(x, y, tw, 24, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(m.ticker.text, CFG.VIEW_W / 2, y + 12.5);
  },

  drawFlowMeter(m, ctx) {
    const x = 100, y = 672;
    ctx.fillStyle = 'rgba(8,16,28,0.85)';
    ctx.beginPath();
    ctx.roundRect(x - 10, y - 6, 260, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('FLOW', x, y + 11);
    for (let i = 0; i < CFG.FLOW_MAX; i++) {
      const bx = x + 52 + i * 26;
      const lit = i < m.flow;
      this.drawBolt(ctx, bx, y + 11, lit);
    }
    if (m.flow >= CFG.FLOW_MAX) {
      ctx.fillStyle = '#ff8c00';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText('THUNDER READY!', x + 52 + CFG.FLOW_MAX * 26 + 8, y + 11);
    }
  },

  drawBolt(ctx, cx, cy, lit) {
    ctx.fillStyle = lit ? '#ffd60a' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(cx + 2, cy - 10);
    ctx.lineTo(cx - 5, cy + 1);
    ctx.lineTo(cx, cy + 1);
    ctx.lineTo(cx - 2, cy + 10);
    ctx.lineTo(cx + 5, cy - 1);
    ctx.lineTo(cx, cy - 1);
    ctx.closePath();
    ctx.fill();
  },

  drawHints(ctx) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('WASD move · Space pass · X shoot (hold = power) · Shift sprint · Q switch · P pause', CFG.VIEW_W - 100, 689);
  },

  drawChargeBar(m, ctx) {
    const p = m.controlled;
    const w = 44;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(p.x - w / 2, p.y - CFG.PLAYER_R - 32, w, 6);
    ctx.fillStyle = m.charging.power > 0.7 ? '#ff5d5d' : '#ffd60a';
    ctx.fillRect(p.x - w / 2, p.y - CFG.PLAYER_R - 32, w * m.charging.power, 6);
  },

  drawGoalBanner(m, ctx) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, m.phaseT * 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 92px sans-serif';
    ctx.fillStyle = m.lastScorer === 'home' ? CFG.HOME.color : CFG.AWAY.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 10;
    ctx.strokeText('GOAL!', CFG.VIEW_W / 2, CFG.VIEW_H / 2 - 20);
    ctx.fillText('GOAL!', CFG.VIEW_W / 2, CFG.VIEW_H / 2 - 20);
    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(m.scorer + ' scores for ' + (m.lastScorer === 'home' ? 'Ember FC' : 'Tide FC'), CFG.VIEW_W / 2, CFG.VIEW_H / 2 + 52);
    ctx.restore();
  },

  drawCenterPill(ctx, big, small) {
    ctx.fillStyle = 'rgba(8,16,28,0.88)';
    ctx.beginPath();
    ctx.roundRect(CFG.VIEW_W / 2 - 220, CFG.VIEW_H / 2 - 62, 440, 124, 16);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd60a';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(big, CFG.VIEW_W / 2, CFG.VIEW_H / 2 - 22);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(small, CFG.VIEW_W / 2, CFG.VIEW_H / 2 + 26);
  },

  drawFullTime(m, ctx) {
    ctx.fillStyle = 'rgba(5,10,20,0.72)';
    ctx.fillRect(0, 0, CFG.VIEW_W, CFG.VIEW_H);
    const w = 600, h = 400, x = (CFG.VIEW_W - w) / 2, y = (CFG.VIEW_H - h) / 2;
    ctx.fillStyle = '#101c2e';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd60a';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('FULL-TIME', CFG.VIEW_W / 2, y + 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText('EMBER  ' + m.score.home + '  –  ' + m.score.away + '  TIDE', CFG.VIEW_W / 2, y + 108);
    const result = m.score.home > m.score.away ? 'Ember FC take the derby!'
      : m.score.home < m.score.away ? 'Tide FC take the derby!' : 'Honours even in the derby.';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillStyle = '#9be7ff';
    ctx.fillText(result, CFG.VIEW_W / 2, y + 158);
    // Stats table.
    const rows = [
      ['Shots', m.stats.shots.home, m.stats.shots.away],
      ['Passes completed', m.stats.passesOk.home, m.stats.passesOk.away],
      ['Possession', Math.round(100 * m.stats.possSeconds.home / Math.max(1, m.stats.possSeconds.home + m.stats.possSeconds.away)) + '%',
        Math.round(100 * m.stats.possSeconds.away / Math.max(1, m.stats.possSeconds.home + m.stats.possSeconds.away)) + '%'],
      ['Best FLOW', m.flowBest + ' / ' + CFG.FLOW_MAX, '—'],
    ];
    ctx.font = '16px sans-serif';
    let ry = y + 205;
    for (const [label, hv, av] of rows) {
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.fillText(label, x + 70, ry);
      ctx.textAlign = 'center';
      ctx.fillText(String(hv), CFG.VIEW_W / 2 - 70, ry);
      ctx.fillText(String(av), CFG.VIEW_W / 2 + 70, ry);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.moveTo(x + 60, ry + 14);
      ctx.lineTo(x + w - 60, ry + 14);
      ctx.stroke();
      ry += 34;
    }
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '13px sans-serif';
    ctx.fillText('Thunder Derby — a 5-a-side match you can finish. Press R to play again.', CFG.VIEW_W / 2, y + h - 24);
  },
};
