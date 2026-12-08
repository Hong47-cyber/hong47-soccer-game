// main.js — Thunder Derby bootstrap: canvas, game loop, photo mode.
// `?scene=kickoff|attack|goal|fulltime` freezes the match in one exact state
// for a screenshot; without it, the game runs live at 60 frames a second.

(function () {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  Input.attach(canvas);

  let match = Match.create();

  // Read-only hook for play-testing and screenshots (state, never a cheat).
  window.__thunder = {
    get phase() { return match.phase; },
    get score() { return { home: match.score.home, away: match.score.away }; },
    get clock() { return Match.clockText(match); },
    get flow() { return match.flow; },
    get stats() { return match.stats; },
    get ball() { return { x: Math.round(match.ball.x), y: Math.round(match.ball.y) }; },
  };

  // Photo mode: a deterministic scene, frozen — the loop renders, never simulates.
  const params = new URLSearchParams(window.location.search);
  const scene = params.get('scene');
  const photoMode = !!scene;
  if (photoMode) {
    Shots.apply(match, scene);
  }

  // Restart on R after full-time.
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'r' && match.phase === 'fulltime') {
      match = Match.create();
    }
  });

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!photoMode) Match.update(match, dt);
    Renderer.draw(match, ctx);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
