// shots.js — the four scenes the screenshots are taken from.
// Each preset puts the match into one exact, readable state (score, clock,
// ball, FLOW) and freezes it there, so the screenshot is a real render of the
// game's own code at its best: kickoff, a flowing attack, a goal, full-time.

const Shots = {
  // Apply a scene preset to a fresh match. Returns the match.
  apply(m, scene) {
    const P = CFG.PITCH;
    const midY = P.y + P.h / 2;
    if (scene === 'kickoff') {
      m.elapsed = 10; // clock 05:00
      m.phase = 'play';
      m.ticker = { text: 'Kick-off! Ember FC vs Tide FC', until: 99 };
      m.time = 2.0;
      return m;
    }
    if (scene === 'attack') {
      m.elapsed = 68; // clock 34:00
      m.score = { home: 1, away: 0 };
      m.flow = 4;
      m.flowBest = 4;
      m.phase = 'play';
      m.ticker = { text: 'FLOW 4/5 — one more pass and the THUNDER SHOT is ready!', until: 99 };
      // Ball flying toward the box, a pass in progress.
      const fw = m.players.find((p) => p.team === CFG.HOME && p.role === 'FW');
      const mf = m.players.find((p) => p.team === CFG.HOME && p.role === 'MF');
      fw.x = P.x + P.w - 260; fw.y = midY - 40;
      mf.x = P.x + 620; mf.y = midY + 60;
      m.ball.x = 940; m.ball.y = midY + 10; m.ball.z = 2;
      m.ball.vx = 9; m.ball.vy = -1.5;
      m.ball.passTarget = fw;
      m.ball.passFrom = mf;
      m.carrier = null;
      m.possession = 'home';
      Match.setControlled(m, mf);
      // Defenders track back, away keeper set.
      const gk = m.players.find((p) => p.team === CFG.AWAY && p.role === 'GK');
      gk.x = P.x + P.w - 16; gk.y = midY - 20;
      m.time = 5.0;
      return m;
    }
    if (scene === 'goal') {
      m.elapsed = 134.77; // clock 67:23
      m.score = { home: 2, away: 1 };
      m.phase = 'goal';
      m.phaseT = 0.6;
      m.lastScorer = 'home';
      m.scorer = 'Bima';
      m.crowdExcite = 1;
      m.ticker = { text: "GOAL! Ember FC — Bima 67'", until: 99 };
      // Ball in the back of the right net; scorer and keeper nearby.
      m.ball.x = P.x + P.w + 14; m.ball.y = midY - 12; m.ball.z = 0;
      m.ball.vx = 0; m.ball.vy = 0;
      const fw = m.players.find((p) => p.team === CFG.HOME && p.role === 'FW');
      fw.x = P.x + P.w - 120; fw.y = midY - 60;
      const gk = m.players.find((p) => p.team === CFG.AWAY && p.role === 'GK');
      gk.x = P.x + P.w - 40; gk.y = midY + 50;
      Match.spawnConfetti(m);
      for (const c of m.confetti) { c.y = P.y + Math.random() * 200; c.life = 99; }
      m.time = 3.7;
      return m;
    }
    if (scene === 'fulltime') {
      m.elapsed = CFG.HALF_SECONDS * 2; // clock 90:00
      m.score = { home: 3, away: 2 };
      m.phase = 'fulltime';
      m.ticker = { text: 'Full-time!', until: 99 };
      m.stats.shots = { home: 9, away: 7 };
      m.stats.passes = { home: 41, away: 35 };
      m.stats.passesOk = { home: 34, away: 28 };
      m.stats.possSeconds = { home: 95, away: 85 };
      m.flowBest = 5;
      m.time = 8.0;
      return m;
    }
    return m;
  },
};
