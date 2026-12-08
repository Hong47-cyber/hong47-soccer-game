// physics.js — the ball and the bodies on the pitch.
// The ball has x, y and a height z: shots rise, gravity pulls them back, and
// the shadow on the grass shows how high the ball is. Players are circles that
// push the ball; the pitch edges bounce it back except inside a goal mouth,
// where crossing the line (below the crossbar) is a goal.

const Physics = {
  // One step of the ball: friction, gravity on z, bounce off the pitch edges.
  stepBall(ball, dt) {
    const f = Math.pow(CFG.BALL_FRICTION, dt * 60);
    ball.vx *= f;
    ball.vy *= f;
    ball.x += ball.vx * dt * 60;
    ball.y += ball.vy * dt * 60;
    // Height: rise with vz, fall back with gravity, land on the grass.
    ball.z += ball.vz * dt * 60;
    ball.vz -= CFG.GRAVITY_Z * dt * 60;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
    const P = CFG.PITCH;
    const inMouth = ball.y > P.y + P.h / 2 - CFG.GOAL_HALF && ball.y < P.y + P.h / 2 + CFG.GOAL_HALF;
    if (!inMouth) {
      if (ball.x < P.x + CFG.BALL_R) { ball.x = P.x + CFG.BALL_R; ball.vx = Math.abs(ball.vx) * CFG.BALL_BOUNCE; }
      if (ball.x > P.x + P.w - CFG.BALL_R) { ball.x = P.x + P.w - CFG.BALL_R; ball.vx = -Math.abs(ball.vx) * CFG.BALL_BOUNCE; }
    }
    if (ball.y < P.y + CFG.BALL_R) { ball.y = P.y + CFG.BALL_R; ball.vy = Math.abs(ball.vy) * CFG.BALL_BOUNCE; }
    if (ball.y > P.y + P.h - CFG.BALL_R) { ball.y = P.y + P.h - CFG.BALL_R; ball.vy = -Math.abs(ball.vy) * CFG.BALL_BOUNCE; }
    const sp = Math.hypot(ball.vx, ball.vy);
    if (sp > CFG.BALL_MAX_SPEED) {
      ball.vx = ball.vx / sp * CFG.BALL_MAX_SPEED;
      ball.vy = ball.vy / sp * CFG.BALL_MAX_SPEED;
    }
  },

  // Did the ball cross a goal line inside the mouth, below the crossbar?
  // Returns 'home' when the away goal was scored on (home scores), 'away' for
  // the opposite, or null. The caller keeps the ball out of the net after.
  goalScored(ball) {
    const P = CFG.PITCH;
    const midY = P.y + P.h / 2;
    if (ball.z > CFG.CROSSBAR_Z) return null;
    if (Math.abs(ball.y - midY) > CFG.GOAL_HALF) return null;
    if (ball.x <= P.x - 2) return 'away'; // ball entered the left goal: away scores
    if (ball.x >= P.x + P.w + 2) return 'home'; // right goal: home scores
    return null;
  },

  // A player body pushes the ball when they overlap: the ball inherits a share
  // of the player's motion, so dribbling feels like carrying it.
  collidePlayerBall(player, ball) {
    const dx = ball.x - player.x;
    const dy = ball.y - player.y;
    const d = Math.hypot(dx, dy);
    const min = CFG.PLAYER_R + CFG.BALL_R;
    if (d >= min || d === 0) return;
    const nx = dx / d, ny = dy / d;
    ball.x = player.x + nx * min;
    ball.y = player.y + ny * min;
    const push = 0.35;
    ball.vx += player.vx * push;
    ball.vy += player.vy * push;
  },

  // Keep two players from standing inside each other.
  separatePlayers(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const d = Math.hypot(dx, dy);
    const min = CFG.PLAYER_R * 2 - 2;
    if (d >= min || d === 0) return;
    const nx = dx / d, ny = dy / d;
    const push = (min - d) / 2;
    a.x -= nx * push; a.y -= ny * push;
    b.x += nx * push; b.y += ny * push;
  },

  // Clamp a player inside the pitch (goalkeepers may step a little behind the
  // line into their goal mouth).
  clampPlayer(player, inGoal) {
    const P = CFG.PITCH;
    const pad = inGoal ? CFG.GOAL_DEPTH : 0;
    player.x = Math.max(P.x - pad + CFG.PLAYER_R, Math.min(P.x + P.w + pad - CFG.PLAYER_R, player.x));
    player.y = Math.max(P.y + CFG.PLAYER_R, Math.min(P.y + P.h - CFG.PLAYER_R, player.y));
  },

  dist(ax, ay, bx, by) {
    return Math.hypot(ax - bx, ay - by);
  },
};
