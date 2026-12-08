// ai.js — the brains of the nine players you do not control.
// Teammates hold formation and make runs; opponents press the ball carrier and
// mark; goalkeepers guard the line and dive at shots. The human always controls
// the ball carrier's team-mate nearest the ball, and control passes to the
// receiver of every completed pass.

const TeamAI = {
  // Formation anchor for a role, shifted toward the ball so the team moves as a
  // block. `attack` is +1 for the team attacking right, -1 for left.
  formationSlot(team, role, ballX) {
    const P = CFG.PITCH;
    const midX = P.x + P.w / 2;
    const midY = P.y + P.h / 2;
    const dir = team.attack;
    const shift = (ballX - midX) * 0.3;
    const base = {
      GK: { x: midX - dir * (P.w / 2 - 26), y: midY },
      DF: { x: midX - dir * P.w * 0.22, y: midY - 150 },
      DF2: { x: midX - dir * P.w * 0.22, y: midY + 150 },
      MF: { x: midX - dir * P.w * 0.05, y: midY },
      FW: { x: midX + dir * P.w * 0.18, y: midY },
    }[role];
    return { x: base.x + shift, y: base.y };
  },

  // Steer an AI outfield player toward a point, capped at AI speed.
  steerToward(player, tx, ty, speed) {
    const dx = tx - player.x, dy = ty - player.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) { player.vx *= 0.8; player.vy *= 0.8; return; }
    const sp = Math.min(speed, d * 0.12);
    player.vx += (dx / d * sp - player.vx) * 0.25;
    player.vy += (dy / d * sp - player.vy) * 0.25;
  },

  // One AI outfield player for a frame. `hasBall` says whether this player's
  // team owns the ball; `carrier` is the opponent carrying it, if any.
  updateOutfield(player, match) {
    const ball = match.ball;
    const myTeam = player.team;
    const hasBall = match.possession === myTeam;
    const P = CFG.PITCH;

    if (player.role === 'GK') return; // goalkeepers have their own brain

    if (hasBall) {
      // Attacking shape: push toward the opponent goal, forwards run in behind.
      const slot = this.formationSlot(myTeam, player.role, ball.x);
      const push = player.role === 'FW' ? 90 : player.role === 'MF' ? 55 : 25;
      const tx = slot.x + myTeam.attack * push;
      const ty = slot.y + (player.role === 'FW' ? Math.sin(match.time * 1.3 + player.number) * 40 : 0);
      this.steerToward(player, tx, ty, CFG.AI_SPEED);
      return;
    }

    // Defending: the nearest outfield player presses the carrier, the rest
    // fall back goal-side and mark the space.
    const carrier = match.carrier;
    const presser = this.nearestOutfield(match.players, ball.x, ball.y, myTeam);
    if (presser === player && carrier) {
      this.steerToward(player, carrier.x, carrier.y, CFG.AI_SPEED * 1.08);
    } else {
      const slot = this.formationSlot(myTeam, player.role, ball.x);
      const goalX = myTeam.attack === 1 ? P.x : P.x + P.w;
      const tx = slot.x * 0.6 + goalX * 0.4;
      this.steerToward(player, tx, slot.y, CFG.AI_SPEED * 0.9);
    }
  },

  // Goalkeeper: hold the line, track the ball, dive at shots on target.
  updateGoalkeeper(gk, match) {
    const ball = match.ball;
    const P = CFG.PITCH;
    const midY = P.y + P.h / 2;
    const ownX = gk.team.attack === 1 ? P.x : P.x + P.w;
    const dir = gk.team.attack === 1 ? 1 : -1; // stand just inside the line
    const ballComing = (ball.vx * dir < -1.5) && Math.abs(ball.x - ownX) < 340;
    if (ballComing && ball.z < 30) {
      // Dive: race the ball's line to the goal.
      const t = Math.abs(ball.x - ownX) / Math.max(1, Math.abs(ball.vx));
      const interceptY = ball.y + ball.vy * t * 0.6;
      this.steerToward(gk, ownX + dir * 14, interceptY, CFG.AI_SPEED * 1.7);
    } else {
      // Shuffle along the line, tracking the ball's height on the pitch.
      const targetY = midY + (ball.y - midY) * 0.45;
      this.steerToward(gk, ownX + dir * 16, targetY, CFG.AI_SPEED * 1.1);
    }
  },

  // The opponent ball carrier dribbles at the human goal and shoots in range.
  updateCarrier(carrier, match) {
    const P = CFG.PITCH;
    const goalX = carrier.team.attack === 1 ? P.x + P.w : P.x;
    const midY = P.y + P.h / 2;
    const dGoal = Physics.dist(carrier.x, carrier.y, goalX, midY);
    if (dGoal < 270 && Math.random() < 0.02) {
      match.aiShoot(carrier);
      return;
    }
    // Dribble toward the goal, veering away from the nearest defender.
    let tx = goalX - carrier.team.attack * 30;
    let ty = midY + Math.sin(match.time * 0.9 + carrier.number) * 60;
    const near = this.nearestOutfield(match.players, carrier.x, carrier.y, carrier.team === match.home ? match.away : match.home);
    if (near && Physics.dist(near.x, near.y, carrier.x, carrier.y) < 70) {
      ty += (carrier.y < near.y ? -1 : 1) * 60;
    }
    this.steerToward(carrier, tx, ty, CFG.AI_SPEED * 0.95);
  },

  // Nearest outfield player of a team to a point (goalkeepers excluded).
  nearestOutfield(players, x, y, team) {
    let best = null, bestD = Infinity;
    for (const p of players) {
      if (p.team !== team || p.role === 'GK') continue;
      const d = Physics.dist(p.x, p.y, x, y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  },

  // Nearest player of a team to a point, any role.
  nearestPlayer(players, x, y, team) {
    let best = null, bestD = Infinity;
    for (const p of players) {
      if (p.team !== team) continue;
      const d = Physics.dist(p.x, p.y, x, y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  },
};
