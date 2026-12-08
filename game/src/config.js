// config.js — every tunable number of Thunder Derby in one place.
// The pitch, the teams, the match length, the physics and the FLOW rule live here
// so the rest of the game reads them instead of hiding magic numbers.

const CFG = {
  // Canvas the game draws on (screenshots are 1280x720).
  VIEW_W: 1280,
  VIEW_H: 720,

  // The pitch: x 90..1190, y 70..650. Goals sit on the left and right edges.
  PITCH: { x: 90, y: 70, w: 1100, h: 580 },
  GOAL_HALF: 70, // goal mouth is 140 tall, centred on the pitch middle
  GOAL_DEPTH: 26,
  CROSSBAR_Z: 26, // a ball higher than this flies over the goal

  // The two teams. Home attacks right, away attacks left.
  HOME: { name: 'Ember FC', short: 'EMBER', color: '#e63946', trim: '#ffffff', attack: 1 },
  AWAY: { name: 'Tide FC', short: 'TIDE', color: '#1d6fb8', trim: '#ffffff', attack: -1 },

  // A match is two halves of 90 real seconds; the clock shows 00:00 -> 45:00 -> 90:00.
  HALF_SECONDS: 90,

  // Players.
  PLAYER_R: 13,
  WALK_SPEED: 2.7,
  SPRINT_SPEED: 4.3,
  AI_SPEED: 2.45,
  ACCEL: 0.55,

  // Ball.
  BALL_R: 7,
  BALL_FRICTION: 0.986,
  BALL_BOUNCE: 0.55,
  BALL_MAX_SPEED: 16,
  GRAVITY_Z: 0.22,

  // FLOW: completed passes charge it; a full meter turns the next shot into a THUNDER SHOT.
  FLOW_MAX: 5,
  THUNDER_SPEED: 1.4,
  THUNDER_CURVE: 0.09,

  // Stamina: sprint drains, walking and standing recover.
  STAMINA_MAX: 100,
  STAMINA_DRAIN: 26,
  STAMINA_REGEN_WALK: 16,
  STAMINA_REGEN_IDLE: 22,
  STAMINA_FLOOR: 15, // below this, no sprint and the player slows down

  // Goal celebration, kickoff and whistles, in real seconds.
  GOAL_CELEBRATE: 2.5,
  KICKOFF_PAUSE: 0.8,

  // Crowd.
  CROWD_COUNT: 220,

  // Squad names for the ticker and the full-time sheet (original, fictional).
  HOME_NAMES: ['Bima', 'Raka', 'Dimas', 'Sena', 'Agus'],
  AWAY_NAMES: ['Tariq', 'Fajar', 'Ilham', 'Yoga', 'Dedi'],
};
