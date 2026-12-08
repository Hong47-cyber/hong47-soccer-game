// input.js — keyboard and mouse state for Thunder Derby.
// Movement is WASD or arrows; the mouse aims passes and shots; Space or left
// click passes, X or right click shoots (hold to charge, release to fire),
// Shift sprints, Q or Tab switches the controlled player, P pauses, M mutes.

const Input = {
  keys: {},
  mouseX: 640,
  mouseY: 360,
  mouseDown: false,
  rightDown: false,
  passQueued: false,
  shootPressed: false,
  shootReleased: false,

  attach(canvas) {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      this.keys[e.key.toLowerCase()] = true;
      if (e.key === ' ' || e.key === 'Spacebar') this.passQueued = true;
      if (e.key.toLowerCase() === 'x') this.shootPressed = true;
      AudioSynth.ensure();
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.key.toLowerCase()] = false;
      if (e.key.toLowerCase() === 'x') this.shootReleased = true;
    });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('mousedown', (e) => {
      AudioSynth.ensure();
      if (e.button === 0) { this.mouseDown = true; this.passQueued = true; }
      if (e.button === 2) { this.rightDown = true; this.shootPressed = true; }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseDown = false;
      if (e.button === 2) { this.rightDown = false; this.shootReleased = true; }
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  },

  // Movement vector from WASD / arrows, normalised.
  moveVector() {
    let x = 0, y = 0;
    if (this.keys['a'] || this.keys['arrowleft']) x -= 1;
    if (this.keys['d'] || this.keys['arrowright']) x += 1;
    if (this.keys['w'] || this.keys['arrowup']) y -= 1;
    if (this.keys['s'] || this.keys['arrowdown']) y += 1;
    if (x !== 0 && y !== 0) { x *= 0.7071; y *= 0.7071; }
    return { x, y };
  },

  sprinting() {
    return !!(this.keys['shift']);
  },

  // Consume a queued pass (Space / left click). One pass per press.
  takePass() {
    const q = !!this.passQueued;
    this.passQueued = false;
    return q;
  },

  // A shot starts on press (X / right click) and fires on release, so holding
  // charges the power. takeShotStart / takeShotRelease consume the edges.
  takeShotStart() {
    const q = !!this.shootPressed;
    this.shootPressed = false;
    return q;
  },

  takeShotRelease() {
    const q = !!this.shootReleased;
    this.shootReleased = false;
    return q;
  },

  shootHeld() {
    return !!(this.keys['x'] || this.rightDown);
  },

  // Consume a queued player switch (Q / Tab).
  takeSwitch() {
    const q = !!(this.keys['q'] || this.keys['tab']);
    if (this.keys['q']) this.keys['q'] = false;
    if (this.keys['tab']) this.keys['tab'] = false;
    return q;
  },

  takePause() {
    const q = !!this.keys['p'];
    if (q) this.keys['p'] = false;
    return q;
  },

  takeMute() {
    const q = !!this.keys['m'];
    if (q) this.keys['m'] = false;
    return q;
  },
};
