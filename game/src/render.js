// render.js — every pixel the game shows: nebulae, parallax stars, the sun,
// banded and cratered planets, the ringed giant, the belt, the derelict, the
// home station, the ship with its engine flame, and the whole HUD — fuel,
// hull, cargo, credits, objectives, discovery log, minimap and the screens.

import {
  BELT, DOCK_RANGE, HAVEN, PLANETS, SCAN_RANGE, STAR, VIEW_H, VIEW_W,
  WORLD_H, WORLD_W,
} from './config.js';
import { planetPos } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_COMPLETE = 'complete';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;
const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
const MONO = '"Cascadia Mono", "SF Mono", Consolas, monospace';

/** Pre-rendered nebula layer for the whole world (drawn once, blitted). */
function buildNebulaLayer(world) {
  const c = document.createElement('canvas');
  c.width = WORLD_W / 2;
  c.height = WORLD_H / 2;
  const g = c.getContext('2d');
  g.fillStyle = '#05070f';
  g.fillRect(0, 0, c.width, c.height);
  for (const n of world.nebulae) {
    const x = n.x / 2;
    const y = n.y / 2;
    const r = n.r / 2;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, n.color + '55');
    grad.addColorStop(0.6, n.color + '22');
    grad.addColorStop(1, n.color + '00');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  return c;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let nebula = null;
  let dpr = 1;

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(VIEW_W * dpr);
    canvas.height = Math.round(VIEW_H * dpr);
  }
  resize();
  window.addEventListener('resize', resize);

  /** Camera: follows the ship, clamped inside the world. */
  function camera(state) {
    const ship = state.ship;
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 14 : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 14 : 0;
    return {
      x: Math.max(0, Math.min(WORLD_W - VIEW_W, ship.x - VIEW_W / 2)) + shakeX,
      y: Math.max(0, Math.min(WORLD_H - VIEW_H, ship.y - VIEW_H / 2)) + shakeY,
    };
  }

  function drawStar(ctx2, x, y, r, color, core, halo = false) {
    const grad = ctx2.createRadialGradient(x, y, 0, x, y, r);
    if (halo) {
      grad.addColorStop(0, color + '44');
      grad.addColorStop(0.45, color + '22');
      grad.addColorStop(1, color + '00');
    } else {
      grad.addColorStop(0, core);
      grad.addColorStop(0.35, color);
      grad.addColorStop(1, color + '00');
    }
    ctx2.fillStyle = grad;
    ctx2.beginPath();
    ctx2.arc(x, y, r, 0, TAU);
    ctx2.fill();
    if (halo) return;
    ctx2.fillStyle = core;
    ctx2.beginPath();
    ctx2.arc(x, y, r * 0.42, 0, TAU);
    ctx2.fill();
  }

  /** A planet: sphere shading, bands or craters, an optional ring. */
  function drawPlanet(ctx2, x, y, planet, t) {
    const r = planet.radius;
    if (planet.ring) {
      ctx2.save();
      ctx2.translate(x, y);
      ctx2.rotate(-0.35);
      ctx2.strokeStyle = '#e8c97a88';
      ctx2.lineWidth = 7;
      ctx2.beginPath();
      ctx2.ellipse(0, 0, r * 1.7, r * 0.42, 0, 0, TAU);
      ctx2.stroke();
      ctx2.strokeStyle = '#e8c97a44';
      ctx2.lineWidth = 3;
      ctx2.beginPath();
      ctx2.ellipse(0, 0, r * 1.95, r * 0.5, 0, 0, TAU);
      ctx2.stroke();
      ctx2.restore();
    }
    const grad = ctx2.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    grad.addColorStop(0, lighten(planet.color));
    grad.addColorStop(0.55, planet.color);
    grad.addColorStop(1, planet.detail);
    ctx2.fillStyle = grad;
    ctx2.beginPath();
    ctx2.arc(x, y, r, 0, TAU);
    ctx2.fill();
    ctx2.save();
    ctx2.beginPath();
    ctx2.arc(x, y, r, 0, TAU);
    ctx2.clip();
    if (planet.bands) {
      ctx2.globalAlpha = 0.35;
      ctx2.fillStyle = planet.detail;
      for (let i = 0; i < 5; i++) {
        const by = y - r + ((i + 0.5) / 5) * 2 * r + Math.sin(t * 0.3 + i) * 3;
        ctx2.fillRect(x - r, by - r * 0.09, r * 2, r * 0.18);
      }
      ctx2.globalAlpha = 1;
    } else {
      // Craters: a few soft circles.
      ctx2.fillStyle = planet.detail;
      ctx2.globalAlpha = 0.5;
      const spots = [[-0.3, -0.2, 0.22], [0.25, 0.3, 0.16], [0.4, -0.35, 0.12], [-0.45, 0.35, 0.14], [0.05, -0.05, 0.1]];
      for (const [ox, oy, orr] of spots) {
        ctx2.beginPath();
        ctx2.arc(x + ox * r, y + oy * r, orr * r, 0, TAU);
        ctx2.fill();
      }
      ctx2.globalAlpha = 1;
    }
    // Terminator: the night side.
    const night = ctx2.createLinearGradient(x - r, y - r, x + r, y + r);
    night.addColorStop(0, '#00000000');
    night.addColorStop(1, '#00000088');
    ctx2.fillStyle = night;
    ctx2.fillRect(x - r, y - r, r * 2, r * 2);
    ctx2.restore();
    // Atmosphere rim.
    ctx2.strokeStyle = planet.color + '66';
    ctx2.lineWidth = 2;
    ctx2.beginPath();
    ctx2.arc(x, y, r + 1, 0, TAU);
    ctx2.stroke();
  }

  function lighten(hex) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, ((n >> 16) & 255) + 70);
    const g = Math.min(255, ((n >> 8) & 255) + 70);
    const b = Math.min(255, (n & 255) + 70);
    return `rgb(${r},${g},${b})`;
  }

  /** The survey ship: a dart silhouette with a cockpit glint and engine flame. */
  function drawShip(ctx2, ship) {
    ctx2.save();
    ctx2.translate(ship.x, ship.y);
    ctx2.rotate(ship.angle + Math.PI / 2);
    if (ship.thrusting) {
      const flick = 16 + Math.random() * 12;
      const grad = ctx2.createLinearGradient(0, 10, 0, 10 + flick + 14);
      grad.addColorStop(0, '#ffd76a');
      grad.addColorStop(0.5, '#ff7a2f');
      grad.addColorStop(1, '#ff7a2f00');
      ctx2.fillStyle = grad;
      ctx2.beginPath();
      ctx2.moveTo(-6, 10);
      ctx2.lineTo(0, 10 + flick + 12);
      ctx2.lineTo(6, 10);
      ctx2.closePath();
      ctx2.fill();
    }
    ctx2.fillStyle = '#dfe7ef';
    ctx2.strokeStyle = '#5a6b7d';
    ctx2.lineWidth = 1.5;
    ctx2.beginPath();
    ctx2.moveTo(0, -18);
    ctx2.lineTo(11, 10);
    ctx2.lineTo(4, 6);
    ctx2.lineTo(0, 10);
    ctx2.lineTo(-4, 6);
    ctx2.lineTo(-11, 10);
    ctx2.closePath();
    ctx2.fill();
    ctx2.stroke();
    ctx2.fillStyle = '#59c2e6';
    ctx2.beginPath();
    ctx2.arc(0, -6, 3.4, 0, TAU);
    ctx2.fill();
    ctx2.restore();
  }

  function drawStation(ctx2, x, y, radius, color, detail, t) {
    ctx2.save();
    ctx2.translate(x, y);
    ctx2.rotate(t * 0.15);
    ctx2.strokeStyle = color;
    ctx2.lineWidth = 6;
    ctx2.beginPath();
    ctx2.arc(0, 0, radius * 0.62, 0, TAU);
    ctx2.stroke();
    ctx2.strokeStyle = detail;
    ctx2.lineWidth = 2;
    ctx2.beginPath();
    ctx2.arc(0, 0, radius * 0.62, 0, TAU);
    ctx2.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      ctx2.fillStyle = '#ffd76a';
      ctx2.beginPath();
      ctx2.arc(Math.cos(a) * radius * 0.62, Math.sin(a) * radius * 0.62, 4, 0, TAU);
      ctx2.fill();
    }
    ctx2.restore();
    ctx2.fillStyle = '#e8eef4';
    ctx2.beginPath();
    ctx2.arc(x, y, 10, 0, TAU);
    ctx2.fill();
    ctx2.fillStyle = '#59c2a5';
    ctx2.beginPath();
    ctx2.arc(x, y, 5, 0, TAU);
    ctx2.fill();
  }

  function drawDerelict(ctx2, x, y, t) {
    ctx2.save();
    ctx2.translate(x, y);
    ctx2.rotate(-0.5 + Math.sin(t * 0.1) * 0.05);
    ctx2.fillStyle = '#7c8a99';
    ctx2.fillRect(-34, -8, 68, 16);
    ctx2.fillStyle = '#5d6b7a';
    ctx2.fillRect(-22, -16, 18, 8);
    ctx2.fillRect(6, -14, 14, 6);
    ctx2.fillStyle = '#3d4753';
    ctx2.beginPath();
    ctx2.moveTo(34, -8);
    ctx2.lineTo(48, 0);
    ctx2.lineTo(34, 8);
    ctx2.closePath();
    ctx2.fill();
    const blink = Math.sin(t * 2) > 0.6;
    ctx2.fillStyle = blink ? '#ff5a4e' : '#7a2a24';
    ctx2.beginPath();
    ctx2.arc(-28, 0, 3, 0, TAU);
    ctx2.fill();
    ctx2.restore();
  }

  function bar(ctx2, x, y, w, h, frac, fill, label) {
    ctx2.fillStyle = '#0b1220cc';
    ctx2.fillRect(x, y, w, h);
    ctx2.fillStyle = fill;
    ctx2.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * Math.min(1, Math.max(0, frac))), h - 2);
    ctx2.strokeStyle = '#ffffff33';
    ctx2.lineWidth = 1;
    ctx2.strokeRect(x + 0.5, y + 0.5, w, h);
    ctx2.fillStyle = '#e8eef4';
    ctx2.font = `600 11px ${MONO}`;
    ctx2.textAlign = 'left';
    ctx2.textBaseline = 'middle';
    ctx2.fillText(label, x + 6, y + h / 2 + 0.5);
  }

  function fmtTime(t) {
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function drawHud(state, cam) {
    const ship = state.ship;
    // Top bar.
    ctx.fillStyle = '#05070fd9';
    ctx.fillRect(0, 0, VIEW_W, 46);
    ctx.fillStyle = '#e8eef4';
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('✦ STARLIGHT SURVEY', 14, 24);
    ctx.font = `12px ${MONO}`;
    ctx.fillStyle = '#9fb2c8';
    ctx.fillText(`VEYRA SYSTEM · ${fmtTime(state.time)}`, 220, 24);
    bar(ctx, 470, 14, 150, 18, ship.fuel / 100, ship.fuel < 20 ? '#ff5a4e' : '#59c2e6', `FUEL ${Math.ceil(ship.fuel)}`);
    bar(ctx, 632, 14, 150, 18, ship.hull / 100, ship.hull < 30 ? '#ff5a4e' : '#7fb069', `HULL ${Math.ceil(ship.hull)}`);
    ctx.fillStyle = '#ffd76a';
    ctx.font = `700 14px ${MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(`${state.credits} cr`, 1010, 24);
    ctx.fillStyle = '#9fb2c8';
    ctx.font = `12px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText(`SURVEYED ${state.scanned}/7`, 1030, 24);

    // Objectives, top-left under the bar.
    ctx.textAlign = 'left';
    ctx.font = `600 12px ${FONT}`;
    ctx.fillStyle = '#e8eef4';
    ctx.fillText('MISSION — chart all 7 sites, then dock at Haven Ring', 14, 64);
    const cargo = Object.entries(state.cargo);
    ctx.font = `12px ${MONO}`;
    ctx.fillStyle = '#c8d6e4';
    cargo.slice(0, 5).forEach(([name, amount], i) => {
      ctx.fillText(`· ${name}: ${amount}`, 14, 84 + i * 17);
    });

    // Discovery log, right side.
    const logX = VIEW_W - 330;
    ctx.fillStyle = '#05070fb3';
    ctx.fillRect(logX, 56, 316, 30 + state.log.length * 30);
    ctx.fillStyle = '#ffd76a';
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText('◈ DISCOVERY LOG', logX + 12, 72);
    ctx.font = `11.5px ${FONT}`;
    state.log.forEach((entry, i) => {
      const y = 94 + i * 30;
      ctx.fillStyle = '#7d93a8';
      ctx.fillText(fmtTime(entry.t), logX + 12, y);
      ctx.fillStyle = '#dbe6f2';
      wrapText(entry.text, logX + 52, y, 252, 13);
    });
    if (state.log.length === 0) {
      ctx.fillStyle = '#7d93a8';
      ctx.font = `12px ${FONT}`;
      ctx.fillText('No discoveries yet. Fly to a planet and press E.', logX + 12, 96);
    }

    // Scan progress.
    if (state.scan) {
      const target = state.scan.target;
      const w = 260;
      const x = VIEW_W / 2 - w / 2;
      const y = VIEW_H - 96;
      ctx.fillStyle = '#05070fd9';
      ctx.fillRect(x - 10, y - 10, w + 20, 52);
      ctx.fillStyle = '#e8eef4';
      ctx.font = `600 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`SCANNING ${target.name.toUpperCase()}…`, VIEW_W / 2, y + 8);
      bar(ctx, x, y + 18, w, 12, state.scan.progress, '#ffd76a', '');
      ctx.textAlign = 'left';
    }

    // Docked / near-body hints.
    const near = state.nearestHint;
    if (near && !state.scan) {
      ctx.fillStyle = '#05070fb3';
      const msg = near.kind === 'station'
        ? `${near.name}: refuelling… ${state.scanned >= 7 ? 'all charts aboard — survey complete!' : `survey ${state.scanned}/7`}`
        : `${near.name} — ${near.blurb}  [E] scan · ${near.resource}`;
      ctx.font = `13px ${FONT}`;
      const w = ctx.measureText(msg).width + 24;
      ctx.fillRect(VIEW_W / 2 - w / 2, VIEW_H - 52, w, 30);
      ctx.fillStyle = '#e8eef4';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(msg, VIEW_W / 2, VIEW_H - 36);
      ctx.textAlign = 'left';
    }

    // Controls hint, bottom-left.
    ctx.fillStyle = '#7d93a8';
    ctx.font = `11.5px ${FONT}`;
    ctx.fillText('WASD / arrows thrust · Space brake · Click to autopilot · E scan · P pause · M mute', 14, VIEW_H - 16);

    drawMinimap(state);
  }

  function wrapText(text, x, y, maxW, lineH) {
    const words = text.split(' ');
    let line = '';
    let yy = y;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, yy);
        line = word;
        yy += lineH;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, yy);
  }

  /** Minimap, bottom-right: the whole system at a glance. */
  function drawMinimap(state) {
    const size = 150;
    const x0 = VIEW_W - size - 14;
    const y0 = VIEW_H - size - 34;
    const s = size / WORLD_W;
    ctx.fillStyle = '#05070fb3';
    ctx.fillRect(x0 - 6, y0 - 6, size + 12, size + 12);
    ctx.strokeStyle = '#ffffff22';
    ctx.strokeRect(x0 - 5.5, y0 - 5.5, size + 11, size + 11);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(x0 + STAR.x * s, y0 + STAR.y * s, 4, 0, TAU);
    ctx.fill();
    for (const p of state.planets) {
      const pos = planetPos(p, state.time);
      ctx.fillStyle = p.surveyed ? '#7fb069' : p.color;
      ctx.beginPath();
      ctx.arc(x0 + pos.x * s, y0 + pos.y * s, p.surveyed ? 3.5 : 3, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = state.derelict.surveyed ? '#7fb069' : '#cfd6dd';
    ctx.fillRect(x0 + state.derelict.x * s - 2, y0 + state.derelict.y * s - 2, 4, 4);
    ctx.strokeStyle = '#59c2a5';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x0 + state.haven.x * s - 4, y0 + state.haven.y * s - 4, 8, 8);
    const ship = state.ship;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x0 + ship.x * s, y0 + ship.y * s, 3.5, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#ffffff88';
    ctx.beginPath();
    ctx.arc(x0 + ship.x * s, y0 + ship.y * s, 6, 0, TAU);
    ctx.stroke();
  }

  function drawWorld(state) {
    if (!nebula) nebula = buildNebulaLayer(state);
    const cam = camera(state);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#05070f';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Nebula layer (world space, half resolution).
    ctx.drawImage(nebula, -cam.x / 2, -cam.y / 2, WORLD_W / 2, WORLD_H / 2);

    // Parallax stars.
    const t = state.time;
    for (const s of state.stars) {
      const px = (s.x - cam.x * s.depth) % VIEW_W;
      const py = (s.y - cam.y * s.depth) % VIEW_H;
      const x = px < 0 ? px + VIEW_W : px;
      const y = py < 0 ? py + VIEW_H : py;
      const tw = 0.55 + 0.45 * Math.sin(t * 1.4 + s.twinkle);
      ctx.globalAlpha = tw;
      ctx.fillStyle = s.warm ? '#ffe9c4' : '#dfe9ff';
      ctx.fillRect(x, y, s.size, s.size);
    }
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(-cam.x, -cam.y);

    // Orbit guides.
    ctx.strokeStyle = '#ffffff14';
    ctx.lineWidth = 1;
    for (const p of PLANETS) {
      ctx.beginPath();
      ctx.arc(STAR.x, STAR.y, p.orbit, 0, TAU);
      ctx.stroke();
    }
    // Belt guide.
    ctx.strokeStyle = '#ffffff0d';
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, (BELT.inner + BELT.outer) / 2, 0, TAU);
    ctx.stroke();

    // The star, with a wide glow.
    drawStar(ctx, STAR.x, STAR.y, 560, STAR.color, STAR.core, true);
    drawStar(ctx, STAR.x, STAR.y, STAR.radius, STAR.color, STAR.core);

    // Belt rocks.
    for (const rock of state.rocks) {
      const rx = STAR.x + Math.cos(rock.angle + t * rock.drift) * rock.radius;
      const ry = STAR.y + Math.sin(rock.angle + t * rock.drift) * rock.radius;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(rock.spin + t * 0.05);
      ctx.fillStyle = `rgb(${Math.round(120 * rock.shade)},${Math.round(110 * rock.shade)},${Math.round(100 * rock.shade)})`;
      ctx.beginPath();
      ctx.moveTo(-rock.size, -rock.size * 0.6);
      ctx.lineTo(0, -rock.size);
      ctx.lineTo(rock.size, -rock.size * 0.4);
      ctx.lineTo(rock.size * 0.7, rock.size * 0.7);
      ctx.lineTo(-rock.size * 0.5, rock.size * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Derelict, station, planets.
    drawDerelict(ctx, state.derelict.x, state.derelict.y, t);
    drawStation(ctx, state.haven.x, state.haven.y, state.haven.radius, '#59c2a5', '#2f7d68', t);
    for (const p of state.planets) {
      const pos = planetPos(p, t);
      drawPlanet(ctx, pos.x, pos.y, p, t);
    }

    // Scan rings.
    for (const r of state.scanRings) {
      ctx.strokeStyle = `rgba(255, 215, 106, ${Math.max(0, r.life)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, TAU);
      ctx.stroke();
    }

    // Scan range circle while a scan runs.
    if (state.scan) {
      const target = state.scan.target;
      const pos = target.kind === 'planet' ? planetPos(target, t) : target;
      ctx.strokeStyle = '#ffd76a88';
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, target.radius + SCAN_RANGE, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Autopilot waypoint marker.
    if (state.ship.autopilot) {
      const a = state.ship.autopilot;
      ctx.strokeStyle = '#59c2e6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(a.x, a.y, 10 + Math.sin(t * 4) * 2, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(a.x - 14, a.y);
      ctx.lineTo(a.x + 14, a.y);
      ctx.moveTo(a.x, a.y - 14);
      ctx.lineTo(a.x, a.y + 14);
      ctx.stroke();
    }

    // Engine particles.
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Labels for nearby named bodies.
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    const labelBodies = [
      ...state.planets.map((p) => ({ ...p, pos: planetPos(p, t) })),
      { ...state.derelict, pos: state.derelict },
      { ...state.haven, pos: state.haven },
    ];
    for (const b of labelBodies) {
      const d = Math.hypot(b.pos.x - state.ship.x, b.pos.y - state.ship.y);
      if (d < 620) {
        ctx.fillStyle = b.surveyed ? '#7fb069' : '#dbe6f2';
        ctx.fillText(`${b.surveyed ? '✓ ' : ''}${b.name}`, b.pos.x, b.pos.y - b.radius - 10);
      }
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    drawShip(ctx, state.ship);
    ctx.restore();

    // World edge vignette.
    const vg = ctx.createRadialGradient(
      VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.45, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.85,
    );
    vg.addColorStop(0, '#00000000');
    vg.addColorStop(1, '#00000066');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  function panel(title, lines, accent) {
    ctx.fillStyle = '#05070fb3';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = `800 44px ${FONT}`;
    ctx.fillText(title, VIEW_W / 2, 250);
    ctx.fillStyle = '#dbe6f2';
    ctx.font = `16px ${FONT}`;
    lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 300 + i * 30));
    ctx.textAlign = 'left';
  }

  function drawTitle(state) {
    // Backdrop: park the camera near the star so Veyra glows behind the title.
    drawWorld({ ...state, ship: { ...state.ship, x: STAR.x + 420, y: STAR.y - 320 } });
    ctx.fillStyle = '#05070f66';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76a';
    ctx.font = `700 15px ${MONO}`;
    ctx.fillText('A  SURVEY  OF  THE  OUTER  CHART', VIEW_W / 2, 218);
    ctx.fillStyle = '#f2f6fa';
    ctx.font = `800 72px ${FONT}`;
    ctx.fillText('STARLIGHT', VIEW_W / 2, 300);
    ctx.fillText('SURVEY', VIEW_W / 2, 380);
    ctx.fillStyle = '#9fb2c8';
    ctx.font = `17px ${FONT}`;
    ctx.fillText('Pilot the survey ship Kestrel-9 across the Veyra system.', VIEW_W / 2, 428);
    ctx.fillText('Scan all seven sites, gather their cargo, and bring the charts home.', VIEW_W / 2, 456);
    ctx.fillStyle = '#dbe6f2';
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText('WASD / arrows — thrust      Space — brake      Click — autopilot      E — scan', VIEW_W / 2, 520);
    ctx.fillText('Fuel burns when you thrust. The belt hurts. Veyra burns hotter.', VIEW_W / 2, 548);
    ctx.fillStyle = '#ffd76a';
    ctx.font = `700 20px ${FONT}`;
    const blink = Math.sin(state.time * 3) > -0.4;
    if (blink) ctx.fillText('—  PRESS ENTER TO LAUNCH  —', VIEW_W / 2, 612);
    if (state.best > 0) {
      ctx.fillStyle = '#9fb2c8';
      ctx.font = `14px ${MONO}`;
      ctx.fillText(`Best survey: ${state.best} credits`, VIEW_W / 2, 652);
    }
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    ctx.fillStyle = '#05070faa';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    panel('PAUSED', ['The ship holds its course. Press P to resume.'], '#e8eef4');
  }

  function drawComplete(state) {
    const lines = [
      `All seven sites surveyed in ${fmtTime(state.time)}.`,
      `Charts delivered to Haven Ring.`,
      `Credits earned: ${state.credits}`,
      `Cargo aboard: ${Object.entries(state.cargo).map(([n, a]) => `${a} ${n}`).join(' · ') || 'none'}`,
      '',
      'Press Enter to fly again.',
    ];
    panel('SURVEY COMPLETE', lines, '#7fb069');
  }

  function drawOver(state) {
    panel('MISSION LOST', [state.cause, `Credits banked: ${state.credits} · Sites surveyed: ${state.scanned}/7`, '', 'Press Enter to try again.'], '#ff5a4e');
  }

  /** Paint one frame. `screen` is the world screen to show. */
  function draw(state, screen, best) {
    const view = { ...state, best };
    if (screen === SCREEN_TITLE) {
      drawTitle(view);
      return;
    }
    drawWorld(view);
    drawHud(view);
    if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_COMPLETE) drawComplete(view);
    else if (screen === SCREEN_OVER) drawOver(view);
  }

  return { draw, resize };
}
