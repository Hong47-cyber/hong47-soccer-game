// game.js — the match itself: players, ball, clock, score, FLOW and stamina.
// A match is two halves of 90 real seconds. The human controls one outfield
// player (the ringed one); every pass switches control to its receiver. FLOW
// charges on completed passes and turns the next shot into a THUNDER SHOT.

const Match = {
  create() {
    const P = CFG.PITCH;
    const midY = P.y + P.h / 2;
    const mk = (team, role, number, name, x, y) => ({
      x, y, vx: 0, vy: 0, team, role, number, name,
      stamina: CFG.STAMINA_MAX, tackleTimer: 0, controlled: false,
    });
    const players = [
      mk(CFG.HOME, 'GK', 1, CFG.HOME_NAMES[0], P.x + 26, midY),
      mk(CFG.HOME, 'DF', 2, CFG.HOME_NAMES[1], P.x + 260, midY - 150),
      mk(CFG.HOME, 'DF', 3, CFG.HOME_NAMES[2], P.x + 260, midY + 150),
      mk(CFG.HOME, 'MF', 4, CFG.HOME_NAMES[3], P.x + 500, midY),
      mk(CFG.HOME, 'FW', 5, CFG.HOME_NAMES[4], P.x + 640, midY),
      mk(CFG.AWAY, 'GK', 1, CFG.AWAY_NAMES[0], P.x + P.w - 26, midY),
      mk(CFG.AWAY, 'DF', 2, CFG.AWAY_NAMES[1], P.x + P.w - 260, midY - 150),
      mk(CFG.AWAY, 'DF', 3, CFG.AWAY_NAMES[2], P.x + P.w - 260, midY + 150),
      mk(CFG.AWAY, 'MF', 4, CFG.AWAY_NAMES[3], P.x + P.w - 500, midY),
      mk(CFG.AWAY, 'FW', 5, CFG.AWAY_NAMES[4], P.x + P.w - 640, midY),
    ];
    const m = {
      players,
      home: CFG.HOME,
      away: CFG.AWAY,
      ball: { x: P.x + P.w / 2, y: midY, z: 0, vx: 0, vy: 0, vz: 0, curve: 0, thunder: false },
      score: { home: 0, away: 0 },
      elapsed: 0, // real seconds played (clock runs only in 'play')
      phase: 'kickoff',
      phaseT: 0,
      possession: 'home',
      carrier: null,
      controlled: null,
      flow: 0,
      flowBest: 0,
      ticker: { text: 'Kick-off! Ember FC vs Tide FC', until: 3 },
      crowdExcite: 0.25,
      confetti: [],
      stats: {
        shots: { home: 0, away: 0 },
        passes: { home: 0, away: 0 },
        passesOk: { home: 0, away: 0 },
        possSeconds: { home: 0, away: 0 },
      },
      charging: { active: false, power: 0 },
      time: 0, // wall time for ambient animation
      scorer: null,
      lastScorer: null,
      halfDone: false,
      paused: false,
    };
    this.resetKickoff(m, 'home');
    return m;
  },

  // Put everyone back for a kickoff. `team` kicks off (their forward takes it).
  resetKickoff(m, team) {
    const P = CFG.PITCH;
    const midX = P.x + P.w / 2;
    const midY = P.y + P.h / 2;
    const spots = {
      GK: (t) => ({ x: t === 'home' ? P.x + 26 : P.x + P.w - 26, y: midY }),
      DF: (t, i) => ({ x: t === 'home' ? P.x + 260 : P.x + P.w - 260, y: midY + (i === 0 ? -150 : 150) }),
      MF: (t) => ({ x: t === 'home' ? P.x + 500 : P.x + P.w - 500, y: midY }),
      // The kicking forward stands on the ball; the other forward waits
      // outside the centre circle on their own side.
      FW: (t) => t === team
        ? { x: midX, y: midY }
        : { x: midX + (t === 'home' ? -110 : 110), y: midY },
    };
    let dfCount = 0;
    for (const p of m.players) {
      p.vx = 0; p.vy = 0; p.stamina = CFG.STAMINA_MAX; p.tackleTimer = 0; p.controlled = false;
      const s = p.role === 'DF' ? spots.DF(p.team === CFG.HOME ? 'home' : 'away', dfCount++ % 2) : spots[p.role](p.team === CFG.HOME ? 'home' : 'away');
      p.x = s.x; p.y = s.y;
    }
    m.ball.x = P.x + P.w / 2; m.ball.y = midY; m.ball.z = 0;
    m.ball.vx = 0; m.ball.vy = 0; m.ball.vz = 0; m.ball.curve = 0; m.ball.thunder = false;
    m.possession = team;
    const kickTeam = team === 'home' ? CFG.HOME : CFG.AWAY;
    m.carrier = m.players.find((p) => p.team === kickTeam && p.role === 'FW');
    m.controlled = m.carrier;
    m.controlled.controlled = true;
    m.flow = 0;
    m.phase = 'kickoff';
    m.phaseT = 0;
  },

  half(m) {
    return m.elapsed < CFG.HALF_SECONDS ? 1 : 2;
  },

  clockText(m) {
    const mins = m.elapsed * 0.5;
    const mm = Math.floor(mins);
    const ss = Math.floor((mins - mm) * 60);
    return String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0');
  },

  // ---- passing and shooting -------------------------------------------

  // Pick the teammate best aligned with the mouse aim from the passer.
  pickPassTarget(m, passer) {
    const aimX = Input.mouseX - passer.x;
    const aimY = Input.mouseY - passer.y;
    const aimLen = Math.hypot(aimX, aimY) || 1;
    let best = null, bestScore = -Infinity;
    for (const p of m.players) {
      if (p.team !== passer.team || p === passer) continue;
      const dx = p.x - passer.x, dy = p.y - passer.y;
      const d = Math.hypot(dx, dy);
      if (d < 30) continue;
      const align = (dx * aimX + dy * aimY) / (d * aimLen);
      const score = align * 2 - d / 900 - (p.role === 'GK' ? 0.6 : 0);
      if (score > bestScore) { bestScore = score; best = p; }
    }
    return best;
  },

  passBall(m, passer) {
    const target = this.pickPassTarget(m, passer);
    if (!target) return;
    const lead = 0.35;
    const tx = target.x + target.vx * lead * 10;
    const ty = target.y + target.vy * lead * 10;
    const dx = tx - m.ball.x, dy = ty - m.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = 9.5;
    m.ball.vx = dx / d * speed;
    m.ball.vy = dy / d * speed;
    m.ball.vz = 0.5;
    m.ball.passTarget = target;
    m.ball.passFrom = passer;
    m.carrier = null;
    m.stats.passes[passer.team === CFG.HOME ? 'home' : 'away']++;
    AudioSynth.kick(0.4);
  },

  // Shoot at the opponent goal. `power` 0..1 (charged). FLOW full = THUNDER SHOT.
  shootBall(m, shooter, power) {
    const P = CFG.PITCH;
    const midY = P.y + P.h / 2;
    const goalX = shooter.team.attack === 1 ? P.x + P.w : P.x;
    const corner = (Math.random() < 0.5 ? -1 : 1) * (20 + Math.random() * 35);
    const tx = goalX, ty = midY + corner;
    const dx = tx - m.ball.x, dy = ty - m.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    const thunder = m.flow >= CFG.FLOW_MAX && shooter.team === CFG.HOME;
    let speed = 10 + 6 * power;
    if (thunder) speed *= CFG.THUNDER_SPEED;
    m.ball.vx = dx / d * speed;
    m.ball.vy = dy / d * speed;
    m.ball.vz = 2.5 + 5 * power + (thunder ? 2 : 0);
    m.ball.curve = thunder ? CFG.THUNDER_CURVE * (Math.random() < 0.5 ? -1 : 1) : 0;
    m.ball.thunder = thunder;
    m.ball.passTarget = null;
    m.carrier = null;
    m.stats.shots[shooter.team === CFG.HOME ? 'home' : 'away']++;
    if (thunder) {
      m.flow = 0;
      m.ticker = { text: 'THUNDER SHOT!', until: 2 };
    }
    AudioSynth.kick(0.7 + power * 0.3);
  },

  // The AI carrier shoots: same shape, no FLOW, at the far corner.
  aiShoot(m, shooter) {
    const P = CFG.PITCH;
    const midY = P.y + P.h / 2;
    const goalX = shooter.team.attack === 1 ? P.x + P.w : P.x;
    const ty = midY + (shooter.y < midY ? 45 : -45);
    const dx = goalX - m.ball.x, dy = ty - m.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    m.ball.vx = dx / d * 12;
    m.ball.vy = dy / d * 12;
    m.ball.vz = 3;
    m.ball.passTarget = null;
    m.carrier = null;
    m.stats.shots[shooter.team === CFG.HOME ? 'home' : 'away']++;
    AudioSynth.kick(0.8);
  },

  // ---- goals, clock and phases ----------------------------------------

  onGoal(m, side) {
    const team = side === 'home' ? CFG.HOME : CFG.AWAY;
    m.score[side]++;
    m.lastScorer = side;
    m.scorer = m.carrier ? m.carrier.name : (side === 'home' ? 'Ember' : 'Tide');
    m.phase = 'goal';
    m.phaseT = 0;
    m.crowdExcite = 1;
    m.flow = 0;
    m.ticker = { text: 'GOAL! ' + team.name + ' — ' + m.scorer + " " + this.clockText(m) + "'", until: 3.5 };
    this.spawnConfetti(m);
    AudioSynth.goalHorn();
    AudioSynth.cheer(1);
  },

  spawnConfetti(m) {
    const P = CFG.PITCH;
    const colors = ['#e63946', '#1d6fb8', '#ffd60a', '#ffffff', '#2ec4b6'];
    for (let i = 0; i < 160; i++) {
      m.confetti.push({
        x: P.x + Math.random() * P.w,
        y: P.y + Math.random() * P.h * 0.5,
        vx: (Math.random() - 0.5) * 2,
        vy: 1 + Math.random() * 2.5,
        color: colors[i % colors.length],
        life: 2 + Math.random(),
      });
    }
  },

  // ---- per-frame update -------------------------------------------------

  update(m, dt) {
    m.time += dt;
    if (Input.takePause()) { m.paused = !m.paused; return; }
    if (m.paused) return;
    if (Input.takeMute()) AudioSynth.toggleMute();

    if (m.phase === 'kickoff') {
      m.phaseT += dt;
      if (m.phaseT >= CFG.KICKOFF_PAUSE) { m.phase = 'play'; m.phaseT = 0; }
      return;
    }
    if (m.phase === 'goal') {
      m.phaseT += dt;
      this.updateConfetti(m, dt);
      m.crowdExcite = Math.max(0.4, m.crowdExcite - dt * 0.25);
      if (m.phaseT >= CFG.GOAL_CELEBRATE) {
        if (m.elapsed >= CFG.HALF_SECONDS * 2) this.toFullTime(m);
        else if (m.elapsed >= CFG.HALF_SECONDS && !m.halfDone) this.toHalfTime(m);
        else this.resetKickoff(m, m.lastScorer === 'home' ? 'away' : 'home');
      }
      return;
    }
    if (m.phase === 'halftime') {
      m.phaseT += dt;
      if (m.phaseT >= 3) {
        this.resetKickoff(m, 'away');
        m.ticker = { text: 'Second half — Tide FC kick off', until: 3 };
      }
      return;
    }
    if (m.phase === 'fulltime') {
      this.updateConfetti(m, dt);
      return;
    }

    // Phase 'play': the clock runs.
    m.elapsed += dt;
    if (m.possession) m.stats.possSeconds[m.possession] += dt;

    // Human input on the controlled player.
    const c = m.controlled;
    if (c) {
      const mv = Input.moveVector();
      const sprint = Input.sprinting() && c.stamina > CFG.STAMINA_FLOOR;
      const speed = sprint ? CFG.SPRINT_SPEED : CFG.WALK_SPEED;
      c.vx += (mv.x * speed - c.vx) * 0.3;
      c.vy += (mv.y * speed - c.vy) * 0.3;
      if (sprint && (mv.x !== 0 || mv.y !== 0)) c.stamina = Math.max(0, c.stamina - CFG.STAMINA_DRAIN * dt);
      else c.stamina = Math.min(CFG.STAMINA_MAX, c.stamina + (mv.x === 0 && mv.y === 0 ? CFG.STAMINA_REGEN_IDLE : CFG.STAMINA_REGEN_WALK) * dt);
      if (Input.takePass() && m.carrier === c) this.passBall(m, c);
      if (Input.takeShotStart() && m.carrier === c) m.charging = { active: true, power: 0 };
      if (m.charging.active) {
        if (Input.shootHeld()) m.charging.power = Math.min(1, m.charging.power + dt * 1.1);
        if (Input.takeShotRelease()) {
          this.shootBall(m, c, 0.45 + 0.55 * m.charging.power);
          m.charging = { active: false, power: 0 };
        }
      }
      if (Input.takeSwitch()) this.switchControl(m);
    }

    // AI for everyone else.
    for (const p of m.players) {
      if (p === m.controlled) continue;
      if (p.role === 'GK') TeamAI.updateGoalkeeper(p, m);
      else if (m.carrier === p && p.team === CFG.AWAY) TeamAI.updateCarrier(p, m);
      else TeamAI.updateOutfield(p, m);
    }

    // Integrate players.
    for (const p of m.players) {
      p.x += p.vx * dt * 60;
      p.y += p.vy * dt * 60;
      p.vx *= 0.86; p.vy *= 0.86;
      Physics.clampPlayer(p, p.role === 'GK');
    }
    for (let i = 0; i < m.players.length; i++) {
      for (let j = i + 1; j < m.players.length; j++) {
        Physics.separatePlayers(m.players[i], m.players[j]);
      }
    }

    // The ball sticks to its carrier while dribbling.
    if (m.carrier) {
      const c2 = m.carrier;
      const fx = c2.vx !== 0 || c2.vy !== 0 ? c2.vx / (Math.hypot(c2.vx, c2.vy) || 1) : c2.team.attack;
      const fy = c2.vx !== 0 || c2.vy !== 0 ? c2.vy / (Math.hypot(c2.vx, c2.vy) || 1) : 0;
      m.ball.x = c2.x + fx * 15;
      m.ball.y = c2.y + fy * 15;
      m.ball.vx = c2.vx; m.ball.vy = c2.vy;
      m.ball.z = 0;
    } else {
      if (m.ball.curve) {
        const perp = m.ball.vx !== 0 || m.ball.vy !== 0
          ? { x: -m.ball.vy / (Math.hypot(m.ball.vx, m.ball.vy) || 1), y: m.ball.vx / (Math.hypot(m.ball.vx, m.ball.vy) || 1) }
          : { x: 0, y: 0 };
        m.ball.vx += perp.x * m.ball.curve * dt * 60;
        m.ball.vy += perp.y * m.ball.curve * dt * 60;
      }
      Physics.stepBall(m.ball, dt);
      this.checkTraps(m);
    }

    // Goalkeeper saves: a fast ball at the keeper is parried away.
    for (const p of m.players) {
      if (p.role !== 'GK') continue;
      if (Physics.dist(p.x, p.y, m.ball.x, m.ball.y) < 26 && Math.hypot(m.ball.vx, m.ball.vy) > 5) {
        const ownGoalX = p.team.attack === 1 ? CFG.PITCH.x : CFG.PITCH.x + CFG.PITCH.w;
        const towardGoal = (p.team.attack === 1 && m.ball.vx < 0) || (p.team.attack === -1 && m.ball.vx > 0);
        if (towardGoal) {
          m.ball.vx = -m.ball.vx * 0.6 + (Math.random() - 0.5) * 4;
          m.ball.vy = (Math.random() - 0.5) * 8;
          m.ball.vz = 2;
          m.ball.thunder = false; m.ball.curve = 0;
          m.crowdExcite = Math.max(m.crowdExcite, 0.6);
          AudioSynth.kick(0.5);
          m.ticker = { text: 'What a save! ' + p.name + ' keeps it out', until: 2 };
        }
      }
    }

    // Tackles: pressing the opponent carrier long enough pops the ball loose.
    this.checkTackles(m, dt);

    // Goal?
    const scored = Physics.goalScored(m.ball);
    if (scored) this.onGoal(m, scored);

    // Crowd and confetti decay; ticker expiry.
    m.crowdExcite = Math.max(0.2, m.crowdExcite - dt * 0.05);
    this.updateConfetti(m, dt);
    if (m.ticker.until > 0) m.ticker.until -= dt;

    // Half-time / full-time on the clock.
    if (m.elapsed >= CFG.HALF_SECONDS * 2) this.toFullTime(m);
    else if (m.elapsed >= CFG.HALF_SECONDS && !m.halfDone) this.toHalfTime(m);
  },

  // A loose ball is trapped by whoever reaches it first: a pass receiver
  // completes the pass (FLOW +1, control switches); an opponent steals it.
  checkTraps(m) {
    const b = m.ball;
    if (Math.hypot(b.vx, b.vy) > 13) return; // too hot to trap
    for (const p of m.players) {
      if (Physics.dist(p.x, p.y, b.x, b.y) < 20 && b.z < 8) {
        const teamKey = p.team === CFG.HOME ? 'home' : 'away';
        if (b.passTarget === p) {
          m.stats.passesOk[teamKey]++;
          if (p.team === CFG.HOME) {
            m.flow = Math.min(CFG.FLOW_MAX, m.flow + 1);
            m.flowBest = Math.max(m.flowBest, m.flow);
          }
        } else if (b.passFrom && b.passFrom.team !== p.team) {
          m.flow = 0; // intercepted: the move dies
          m.ticker = { text: 'Intercepted by ' + p.name + '!', until: 1.5 };
        }
        b.passTarget = null;
        b.passFrom = null;
        b.vx *= 0.15; b.vy *= 0.15;
        m.possession = teamKey;
        m.carrier = p;
        if (p.team === CFG.HOME) this.setControlled(m, p);
        return;
      }
    }
  },

  checkTackles(m, dt) {
    if (!m.carrier || m.carrier.team === CFG.HOME) return;
    const c = m.carrier;
    let pressed = false;
    for (const p of m.players) {
      if (p.team !== CFG.HOME || p.role === 'GK') continue;
      if (Physics.dist(p.x, p.y, c.x, c.y) < 20) {
        pressed = true;
        c.tackleTimer += dt;
        if (c.tackleTimer >= 0.35) {
          // Ball pops loose — press to win it back.
          m.ball.vx = (Math.random() - 0.5) * 6;
          m.ball.vy = (Math.random() - 0.5) * 6;
          m.ball.vz = 1;
          m.carrier = null;
          m.possession = null;
          m.flow = 0;
          c.tackleTimer = 0;
          m.ticker = { text: 'Won back! Press on!', until: 1.5 };
          AudioSynth.kick(0.4);
        }
        break;
      }
    }
    if (!pressed) c.tackleTimer = 0;
  },

  // Switch control to the home outfield player nearest the ball.
  switchControl(m) {
    const next = TeamAI.nearestOutfield(m.players, m.ball.x, m.ball.y, CFG.HOME);
    if (next) this.setControlled(m, next);
  },

  setControlled(m, p) {
    if (m.controlled) m.controlled.controlled = false;
    m.controlled = p;
    p.controlled = true;
  },

  toHalfTime(m) {
    m.phase = 'halftime';
    m.phaseT = 0;
    m.halfDone = true;
    m.ticker = { text: 'Half-time: ' + m.score.home + ' - ' + m.score.away, until: 3 };
    AudioSynth.whistle(false);
  },

  toFullTime(m) {
    m.phase = 'fulltime';
    m.phaseT = 0;
    m.ticker = { text: 'Full-time!', until: 5 };
    AudioSynth.whistle(true);
    AudioSynth.cheer(0.7);
  },

  updateConfetti(m, dt) {
    for (const c of m.confetti) {
      c.x += c.vx * dt * 60;
      c.y += c.vy * dt * 60;
      c.life -= dt;
    }
    m.confetti = m.confetti.filter((c) => c.life > 0 && c.y < CFG.VIEW_H);
  },
};
