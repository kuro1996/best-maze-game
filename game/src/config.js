// Every tuning number and colour for Emberlight Labyrinth, in one place.
// The maze is a grid of square tiles; the camera follows the firefly, so a floor
// is larger than the 1280x720 window. Nothing below depends on the screen size.

export const TILE = 40;
export const VIEW = { width: 1280, height: 720 };

/** Fixed simulation step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** One floor per entry: grid size, embers, spikes, oil and the lantern's reach. */
export const FLOORS = [
  { cols: 25, rows: 17, embers: 7, spikes: 4, oil: 100, oilPerStep: 0.55, sight: 175, name: 'Lantai 1 — Gerbang Lumut' },
  { cols: 31, rows: 21, embers: 10, spikes: 8, oil: 110, oilPerStep: 0.6, sight: 165, name: 'Lantai 2 — Lorong Gelap' },
  { cols: 37, rows: 25, embers: 13, spikes: 12, oil: 120, oilPerStep: 0.65, sight: 155, name: 'Lantai 3 — Jantung Labirin' },
];

export const PLAYER = {
  /** Seconds to glide from one tile to the next. */
  moveTime: 0.14,
  /** Oil refilled by one ember. */
  emberOil: 14,
  /** Seconds the firefly is stunned after a spike. */
  spikeStun: 0.6,
};

export const SPIKE_DAMAGE = 12;

export const PALETTE = {
  backdrop: '#070a12',
  floor: '#1c2233',
  floorAlt: '#20273a',
  wall: '#3a4666',
  wallTop: '#55648f',
  wallLine: '#0b0e18',
  fog: '#04050a',
  lantern: '#ffd98a',
  ember: '#ff9d3c',
  emberCore: '#ffe9a8',
  moon: '#cfe4ff',
  moonGlow: '#7fb2ff',
  key: '#ffd94d',
  door: '#8a6b2f',
  doorGlow: '#ffcf5e',
  spike: '#c8d2e8',
  spikeBase: '#5a6478',
  text: '#f2f4fa',
  muted: '#9aa5bd',
  panel: 'rgba(8, 11, 20, 0.82)',
  panelLine: '#39415e',
  danger: '#ff6b5e',
  good: '#8be89b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'emberlight-labyrinth.best';

/** Oil shown on the HUD as a bar; below this the lantern flickers a warning. */
export const OIL_LOW = 25;
