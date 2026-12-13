// Boot and the one loop: input is read every frame, the run advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what
// is there. The game moves between five screens: title, play, paused, game over and
// victory. A floor change shows a banner; the lantern's oil, the timer and the step
// count keep running across floors.
//
// ?seed=N fixes the maze. ?shot=cover|floor2|key|victory (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createGame,
  EVENT_DOOR, EVENT_FLOOR, EVENT_KEY, EVENT_OVER, EVENT_PICKUP, EVENT_SPIKE, EVENT_WIN,
} from './player.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const game = createGame(createRandom(seed), seed);
const renderer = createRenderer(canvas);
const audio = createAudio();
let banner = null;

function readBest() {
  try {
    return Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best time then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw(game, scene.screen, scene.best, null, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (sx, sy) => renderer.screenToTile(game, sx, sy));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    game.reset();
    banner = null;
    screen = SCREEN_PLAY;
    announce(`Bermain. ${game.floor.name}.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.over();
    announce(`Lentera padam. Waktu ${Math.floor(game.time)} detik.`);
  }

  function winGame() {
    screen = SCREEN_WIN;
    if (best === 0 || game.time < best) {
      best = game.time;
      saveBest(best);
    }
    audio.win();
    announce(`Menang! Labirin terang dalam ${Math.floor(game.time)} detik.`);
  }

  function handleEvents(events) {
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_KEY) {
      audio.key();
      announce('Kunci didapat! Pintu menuju Gerbang Bulan terbuka.');
    }
    if (events & EVENT_DOOR) audio.door();
    if (events & EVENT_SPIKE) {
      audio.spike();
      announce('Jebakan paku! Minyak berkurang.');
    }
    if (events & EVENT_FLOOR) {
      audio.floor();
      banner = { text: `${game.floor.name} — lanjut!`, until: performance.now() / 1000 + 2.5 };
      announce(`${game.floor.name}.`);
    }
    if (events & EVENT_WIN) winGame();
    else if (events & EVENT_OVER) endGame();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Suara mati.' : 'Suara hidup.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      audio.unlock();
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Bermain.');
    }
    const clicked = input.takeClick();
    if (clicked && screen === SCREEN_PLAY) {
      audio.unlock();
      game.goTo(clicked.x, clicked.y);
    }
    const pad = input.takePad();
    if (pad && screen === SCREEN_PLAY) {
      audio.unlock();
      game.tryStep(pad.dx, pad.dy);
    }
  }

  function step() {
    if (screen !== SCREEN_PLAY) return;
    const dir = input.direction();
    const events = game.step(dir);
    if (game.glide >= 1 && (dir.dx !== 0 || dir.dy !== 0)) audio.step();
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(game, screen, best, banner, now / 1000);
  }

  // Leaving the tab pauses a running game rather than letting oil burn unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });

  announce('Emberlight Labyrinth. Tekan Spasi atau klik untuk mulai.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
