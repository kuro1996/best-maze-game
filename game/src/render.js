// Canvas painting for Emberlight Labyrinth: the maze with a camera that follows the
// firefly, a lantern-lit fog of war, a HUD with timer/steps/embers/oil, a minimap
// that fills as you explore, the on-screen pad, and the title/pause/win/over screens.
// Everything is drawn with plain canvas shapes; there are no image assets.

import { OIL_LOW, PALETTE, TILE, VIEW } from './config.js';
import { padButton } from './input.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

function formatTime(seconds) {
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const fogCanvas = document.createElement('canvas');
  fogCanvas.width = VIEW.width;
  fogCanvas.height = VIEW.height;
  const fog = fogCanvas.getContext('2d');

  function camera(game) {
    const pos = game.pixelPos(TILE);
    const mazeW = game.maze.cols * TILE;
    const mazeH = game.maze.rows * TILE;
    // A floor smaller than the window is centred instead of hugging a corner.
    const maxX = Math.max(0, mazeW - VIEW.width);
    const maxY = Math.max(0, mazeH - VIEW.height);
    const cx = mazeW <= VIEW.width ? (mazeW - VIEW.width) / 2 : Math.min(maxX, Math.max(0, pos.x - VIEW.width / 2));
    // The firefly sits a little below centre, and the camera may show a strip of
    // void above a tall maze, so the player never hides behind the HUD bar.
    const cy = mazeH <= VIEW.height ? (mazeH - VIEW.height) / 2 : Math.min(maxY, Math.max(-120, pos.y - (VIEW.height / 2 + 32)));
    return { x: cx, y: cy };
  }

  function drawFloorAndWalls(game, cam) {
    const maze = game.maze;
    const x0 = Math.max(0, Math.floor(cam.x / TILE));
    const y0 = Math.max(0, Math.floor(cam.y / TILE));
    const x1 = Math.min(maze.cols - 1, Math.ceil((cam.x + VIEW.width) / TILE));
    const y1 = Math.min(maze.rows - 1, Math.ceil((cam.y + VIEW.height) / TILE));
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const px = x * TILE - cam.x;
        const py = y * TILE - cam.y;
        if (maze.grid[y][x] === 1) {
          ctx.fillStyle = PALETTE.wall;
          ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = PALETTE.wallTop;
          ctx.fillRect(px, py, TILE, 6);
          ctx.strokeStyle = PALETTE.wallLine;
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
        } else {
          ctx.fillStyle = (x + y) % 2 === 0 ? PALETTE.floor : PALETTE.floorAlt;
          ctx.fillRect(px, py, TILE, TILE);
        }
      }
    }
  }

  function drawObjects(game, cam, now) {
    const maze = game.maze;
    const pulse = 0.75 + 0.25 * Math.sin(now * 3);
    // Embers: glowing amber orbs.
    for (const ember of maze.embers) {
      if (ember.taken) continue;
      const px = ember.x * TILE + TILE / 2 - cam.x;
      const py = ember.y * TILE + TILE / 2 - cam.y;
      const glow = ctx.createRadialGradient(px, py, 2, px, py, 26 * pulse);
      glow.addColorStop(0, PALETTE.emberCore);
      glow.addColorStop(0.4, PALETTE.ember);
      glow.addColorStop(1, 'rgba(255,157,60,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, py, 26 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.emberCore;
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    // The key, still waiting.
    if (!game.hasKey) {
      const px = maze.key.x * TILE + TILE / 2 - cam.x;
      const py = maze.key.y * TILE + TILE / 2 - cam.y;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(Math.sin(now * 2) * 0.2);
      ctx.fillStyle = PALETTE.key;
      ctx.fillRect(-11, -3, 22, 6);
      ctx.beginPath();
      ctx.arc(-11, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(6, 3, 4, 8);
      ctx.fillRect(11, 3, 4, 6);
      ctx.restore();
    }
    // The locked door: golden bars until the key opens it. It stays drawn even
    // when the firefly stands on it, the bars peeking out around the player.
    {
      const px = maze.door.x * TILE - cam.x;
      const py = maze.door.y * TILE - cam.y;
      ctx.fillStyle = game.hasKey ? PALETTE.doorGlow : PALETTE.door;
      for (let i = 0; i < 4; i += 1) ctx.fillRect(px + 5 + i * 9, py + 3, 5, TILE - 6);
      ctx.fillRect(px + 2, py + 2, TILE - 4, 4);
      ctx.fillRect(px + 2, py + TILE - 6, TILE - 4, 4);
    }
    // Spikes: pale triangles on a dark plate.
    for (const spike of maze.spikes) {
      const px = spike.x * TILE - cam.x;
      const py = spike.y * TILE - cam.y;
      ctx.fillStyle = PALETTE.spikeBase;
      ctx.fillRect(px + 4, py + TILE - 10, TILE - 8, 8);
      ctx.fillStyle = PALETTE.spike;
      for (let i = 0; i < 3; i += 1) {
        const bx = px + 6 + i * 11;
        ctx.beginPath();
        ctx.moveTo(bx, py + TILE - 8);
        ctx.lineTo(bx + 5, py + 12);
        ctx.lineTo(bx + 10, py + TILE - 8);
        ctx.closePath();
        ctx.fill();
      }
    }
    // The Moon Gate: a crescent in a column of cold light.
    const ex = maze.exit.x * TILE + TILE / 2 - cam.x;
    const ey = maze.exit.y * TILE + TILE / 2 - cam.y;
    const beam = ctx.createLinearGradient(ex, ey - 120, ex, ey + 40);
    beam.addColorStop(0, 'rgba(127,178,255,0)');
    beam.addColorStop(0.6, `rgba(127,178,255,${0.25 * pulse})`);
    beam.addColorStop(1, 'rgba(127,178,255,0)');
    ctx.fillStyle = beam;
    ctx.fillRect(ex - 26, ey - 120, 52, 160);
    ctx.fillStyle = PALETTE.moon;
    ctx.beginPath();
    ctx.arc(ex, ey, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.floor;
    ctx.beginPath();
    ctx.arc(ex + 6, ey - 3, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.moonGlow;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ex, ey, 19, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawPlayer(game, cam, now) {
    const pos = game.pixelPos(TILE);
    const px = pos.x - cam.x;
    const py = pos.y - cam.y;
    const bob = Math.sin(now * 6) * 2;
    const wing = Math.sin(now * 22) * 0.5;
    // Lantern halo.
    const halo = ctx.createRadialGradient(px, py + bob, 2, px, py + bob, 64);
    halo.addColorStop(0, 'rgba(255,217,138,0.55)');
    halo.addColorStop(1, 'rgba(255,217,138,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(px, py + bob, 64, 0, Math.PI * 2);
    ctx.fill();
    // Wings.
    ctx.fillStyle = 'rgba(207,228,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(px - 9, py - 6 + bob, 8, 4 + wing * 4, -0.5, 0, Math.PI * 2);
    ctx.ellipse(px + 9, py - 6 + bob, 8, 4 + wing * 4, 0.5, 0, Math.PI * 2);
    ctx.fill();
    // Body: a little lantern with a warm belly.
    ctx.fillStyle = '#2b2118';
    ctx.beginPath();
    ctx.arc(px, py + bob, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.lantern;
    ctx.beginPath();
    ctx.arc(px, py + 2 + bob, 6, 0, Math.PI * 2);
    ctx.fill();
    // Eyes.
    ctx.fillStyle = '#10131c';
    ctx.beginPath();
    ctx.arc(px - 3, py - 2 + bob, 1.6, 0, Math.PI * 2);
    ctx.arc(px + 3, py - 2 + bob, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFog(game, cam, now) {
    const pos = game.pixelPos(TILE);
    const px = pos.x - cam.x;
    const py = pos.y - cam.y;
    fog.clearRect(0, 0, VIEW.width, VIEW.height);
    fog.fillStyle = PALETTE.fog;
    fog.globalAlpha = 0.965;
    fog.fillRect(0, 0, VIEW.width, VIEW.height);
    fog.globalAlpha = 1;
    fog.globalCompositeOperation = 'destination-out';
    const flicker = Math.sin(now * 9) * 5 + Math.sin(now * 23) * 3;
    const sight = game.floor.sight + flicker + (game.oil < OIL_LOW ? -25 : 0);
    const hole = fog.createRadialGradient(px, py, 10, px, py, Math.max(60, sight));
    hole.addColorStop(0, 'rgba(0,0,0,1)');
    hole.addColorStop(0.7, 'rgba(0,0,0,0.85)');
    hole.addColorStop(1, 'rgba(0,0,0,0)');
    fog.fillStyle = hole;
    fog.beginPath();
    fog.arc(px, py, Math.max(60, sight), 0, Math.PI * 2);
    fog.fill();
    // Explored ground stays dimly visible through the dark, so the maze you have
    // already walked reads as a map; only the never-seen stays black.
    fog.fillStyle = 'rgba(0,0,0,0.55)';
    const maze = game.maze;
    const x0 = Math.max(0, Math.floor(cam.x / TILE));
    const y0 = Math.max(0, Math.floor(cam.y / TILE));
    const x1 = Math.min(maze.cols - 1, Math.ceil((cam.x + VIEW.width) / TILE));
    const y1 = Math.min(maze.rows - 1, Math.ceil((cam.y + VIEW.height) / TILE));
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (maze.explored[y][x]) fog.fillRect(x * TILE - cam.x, y * TILE - cam.y, TILE, TILE);
      }
    }
    // The Moon Gate glows faintly through the dark once it has been seen.
    if (maze.explored[maze.exit.y][maze.exit.x]) {
      const ex = maze.exit.x * TILE + TILE / 2 - cam.x;
      const ey = maze.exit.y * TILE + TILE / 2 - cam.y;
      const gate = fog.createRadialGradient(ex, ey, 4, ex, ey, 70);
      gate.addColorStop(0, 'rgba(0,0,0,0.55)');
      gate.addColorStop(1, 'rgba(0,0,0,0)');
      fog.fillStyle = gate;
      fog.beginPath();
      fog.arc(ex, ey, 70, 0, Math.PI * 2);
      fog.fill();
    }
    fog.globalCompositeOperation = 'source-over';
    ctx.drawImage(fogCanvas, 0, 0);
  }

  function drawHud(game, banner, now) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, VIEW.width, 64);
    ctx.strokeStyle = PALETTE.panelLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 64.5);
    ctx.lineTo(VIEW.width, 64.5);
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('EMBERLIGHT LABYRINTH', 16, 22);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(game.floor.name, 16, 47);
    // Timer, steps, embers in the middle.
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`WAKTU ${formatTime(game.time)}`, 560, 24);
    ctx.fillText(`${game.steps} langkah`, 560, 48);
    ctx.fillStyle = PALETTE.ember;
    ctx.fillText(`${game.embers}/${game.embersTotal} ember`, 760, 24);
    ctx.fillStyle = game.hasKey ? PALETTE.key : PALETTE.muted;
    ctx.fillText(game.hasKey ? 'Kunci didapat' : 'Cari kunci', 760, 48);
    // Oil bar, right side (left of the minimap space).
    const barX = 920;
    const barW = 170;
    const oilRatio = game.oil / game.floor.oil;
    ctx.textAlign = 'left';
    ctx.fillStyle = game.oil < OIL_LOW ? PALETTE.danger : PALETTE.text;
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText(`Minyak ${Math.ceil(game.oil)}`, barX, 22);
    ctx.fillStyle = '#10141f';
    ctx.fillRect(barX, 36, barW, 14);
    ctx.fillStyle = game.oil < OIL_LOW ? PALETTE.danger : PALETTE.lantern;
    ctx.fillRect(barX, 36, barW * Math.max(0, Math.min(1, oilRatio)), 14);
    ctx.strokeStyle = PALETTE.panelLine;
    ctx.strokeRect(barX + 0.5, 36.5, barW, 14);
    // A floor-clear banner floats under the HUD for a moment.
    if (banner && now < banner.until) {
      ctx.textAlign = 'center';
      ctx.font = '700 30px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(8,11,20,0.85)';
      const w = ctx.measureText(banner.text).width + 48;
      ctx.fillRect((VIEW.width - w) / 2, 84, w, 52);
      ctx.strokeStyle = PALETTE.moonGlow;
      ctx.strokeRect((VIEW.width - w) / 2 + 0.5, 84.5, w, 52);
      ctx.fillStyle = PALETTE.moon;
      ctx.fillText(banner.text, VIEW.width / 2, 111);
    }
  }

  function drawMinimap(game) {
    const maze = game.maze;
    const cell = 4;
    const w = maze.cols * cell;
    const h = maze.rows * cell;
    const x0 = VIEW.width - w - 14;
    const y0 = 76;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x0 - 6, y0 - 6, w + 12, h + 26);
    ctx.strokeStyle = PALETTE.panelLine;
    ctx.strokeRect(x0 - 5.5, y0 - 5.5, w + 12, h + 26);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('PETA', x0, y0 + h + 12);
    for (let y = 0; y < maze.rows; y += 1) {
      for (let x = 0; x < maze.cols; x += 1) {
        if (!maze.explored[y][x]) continue;
        ctx.fillStyle = maze.grid[y][x] === 1 ? '#39415e' : '#c8d2e8';
        ctx.fillRect(x0 + x * cell, y0 + y * cell, cell - 0.5, cell - 0.5);
      }
    }
    // Door and exit markers, once seen.
    if (maze.explored[maze.door.y][maze.door.x]) {
      ctx.fillStyle = PALETTE.doorGlow;
      ctx.fillRect(x0 + maze.door.x * cell - 1, y0 + maze.door.y * cell - 1, cell + 2, cell + 2);
    }
    if (maze.explored[maze.exit.y][maze.exit.x]) {
      ctx.fillStyle = PALETTE.moon;
      ctx.beginPath();
      ctx.arc(x0 + maze.exit.x * cell + cell / 2, y0 + maze.exit.y * cell + cell / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // The firefly.
    ctx.fillStyle = PALETTE.lantern;
    ctx.beginPath();
    ctx.arc(x0 + (game.x + 0.5) * cell, y0 + (game.y + 0.5) * cell, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#10131c';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawPad() {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const name of ['up', 'down', 'left', 'right']) {
      const button = padButton(name);
      ctx.fillStyle = 'rgba(8,11,20,0.6)';
      ctx.beginPath();
      ctx.arc(button.x, button.y, button.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.panelLine;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = PALETTE.text;
      ctx.font = '700 22px system-ui, sans-serif';
      ctx.fillText(name === 'up' ? '▲' : name === 'down' ? '▼' : name === 'left' ? '◀' : '▶', button.x, button.y + 1);
    }
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(4,5,10,0.82)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = '700 54px system-ui, sans-serif';
    ctx.fillText(title, VIEW.width / 2, 240);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '22px system-ui, sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 310 + i * 36));
  }

  return {
    draw(game, screen, best, banner, now) {
      ctx.fillStyle = PALETTE.backdrop;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      const cam = camera(game);
      drawFloorAndWalls(game, cam);
      drawObjects(game, cam, now);
      drawPlayer(game, cam, now);
      drawFog(game, cam, now);
      drawHud(game, banner, now);
      drawMinimap(game);
      drawPad();
      if (screen === SCREEN_TITLE) {
        overlay('EMBERLIGHT', ['LABYRINTH', '', 'Kunang-kunang berlentera di labirin gelap.', 'Cari kunci, buka pintu, capai Gerbang Bulan.', 'Minyak berkurang tiap langkah — ember mengisinya lagi.', '', 'WASD / Panah bergerak  •  Klik untuk berjalan', 'P jeda  •  M suara  •  Spasi / Klik untuk mulai'], PALETTE.lantern);
        if (best > 0) {
          ctx.fillStyle = PALETTE.muted;
          ctx.font = '18px system-ui, sans-serif';
          ctx.fillText(`Waktu terbaik: ${formatTime(best)}`, VIEW.width / 2, 580);
        }
      } else if (screen === SCREEN_PAUSED) {
        overlay('JEDA', ['Tekan P atau Spasi untuk lanjut.'], PALETTE.text);
      } else if (screen === SCREEN_OVER) {
        overlay('LENTERA PADAM', [game.overReason, '', `Waktu ${formatTime(game.time)}  •  ${game.steps} langkah  •  ${game.embers} ember`, '', 'Tekan Spasi untuk mencoba lagi.'], PALETTE.danger);
      } else if (screen === SCREEN_WIN) {
        overlay('LABIRIN TERANG!', ['Kamu menembus tiga lantai dan mencapai Gerbang Bulan.', '', `Waktu ${formatTime(game.time)}  •  ${game.steps} langkah  •  ${game.embers} ember`, best > 0 ? `Waktu terbaik: ${formatTime(best)}` : '', 'Tekan Spasi untuk main lagi.'], PALETTE.good);
      }
    },
    /** Convert a screen pixel (canvas logical pixels) to a maze tile, or null. */
    screenToTile(game, sx, sy) {
      const cam = camera(game);
      const wx = sx + cam.x;
      const wy = sy + cam.y;
      const tx = Math.floor(wx / TILE);
      const ty = Math.floor(wy / TILE);
      if (tx < 0 || ty < 0 || tx >= game.maze.cols || ty >= game.maze.rows) return null;
      if (sy < 64) return null;
      return { x: tx, y: ty };
    },
  };
}
