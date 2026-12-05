// world.js — the simulation: the ship, the orbiting bodies, the belt, the
// scan, the cargo, the log and the win/lose conditions. No drawing here.

import {
  BELT, BRAKE, DERELICT, DOCK_RANGE, FUEL_BURN, FUEL_MAX, HAVEN, HULL_MAX,
  MAX_SPEED, PLANETS, REFUEL_RATE, REPAIR_RATE, SCAN_RANGE, SCAN_TIME,
  SHIP_RADIUS, SHIP_START, STAR, STAR_HEAT_DPS, STAR_HEAT_RANGE, THRUST,
  WORLD_H, WORLD_W, DELIVERY_BONUS, DERELICT_CREDIT, SURVEY_CREDIT,
} from './config.js';
import { createRandom } from './random.js';

export const EVENT_SCAN_START = 'scan-start';
export const EVENT_SCAN_DONE = 'scan-done';
export const EVENT_PICKUP = 'pickup';
export const EVENT_HIT = 'hit';
export const EVENT_DOCK = 'dock';
export const EVENT_WIN = 'win';
export const EVENT_LOSE = 'lose';
export const EVENT_LOW_FUEL = 'low-fuel';

const TAU = Math.PI * 2;

/** Orbit angle of a planet at time t (each planet has its own slow speed). */
function orbitAngle(planet, t) {
  return planet.phase + t * planet.speed;
}

/** Planet position at time t. */
export function planetPos(planet, t) {
  const a = orbitAngle(planet, t);
  return { x: STAR.x + Math.cos(a) * planet.orbit, y: STAR.y + Math.sin(a) * planet.orbit };
}

export function createWorld(rng) {
  // Give each planet a phase and a slow orbital speed (inner worlds faster).
  const planets = PLANETS.map((p, i) => ({
    ...p,
    phase: rng() * TAU,
    speed: (0.02 + 0.012 * (5 - i) / 5) * (i % 2 === 0 ? 1 : -1) * 0.12,
    surveyed: false,
  }));
  const derelict = { ...DERELICT, surveyed: false };
  const haven = { ...HAVEN };

  // Asteroid belt: fixed rocks on the ring, each with its own slow drift.
  const rocks = [];
  for (let i = 0; i < BELT.count; i++) {
    const a = rng() * TAU;
    const r = BELT.inner + rng() * (BELT.outer - BELT.inner);
    rocks.push({
      angle: a, radius: r,
      size: BELT.minR + rng() * (BELT.maxR - BELT.minR),
      spin: rng() * TAU,
      drift: (rng() - 0.5) * 0.05,
      shade: 0.55 + rng() * 0.45,
    });
  }

  // Background stars, in world space, three parallax depths.
  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({
      x: rng() * WORLD_W, y: rng() * WORLD_H,
      depth: 0.25 + rng() * 0.75,
      size: 0.6 + rng() * 1.9,
      twinkle: rng() * TAU,
      warm: rng() < 0.22,
    });
  }

  // Nebula blobs, fixed in world space.
  const nebulae = [];
  const nebColors = ['#3b2d6e', '#1d4e5e', '#5e2a4a', '#274b2e'];
  for (let i = 0; i < 14; i++) {
    nebulae.push({
      x: rng() * WORLD_W, y: rng() * WORLD_H,
      r: 500 + rng() * 900,
      color: nebColors[i % nebColors.length],
    });
  }

  const state = {
    time: 0,
    screen: 'title', // title | play | paused | complete | over
    ship: {
      x: SHIP_START.x, y: SHIP_START.y,
      vx: 0, vy: 0, angle: SHIP_START.angle,
      fuel: FUEL_MAX, hull: HULL_MAX,
      thrusting: false, autopilot: null, // {x, y} world target
    },
    planets,
    derelict,
    haven,
    rocks,
    stars,
    nebulae,
    cargo: {}, // resource name -> amount
    credits: 0,
    log: [], // {t, text} newest first, capped
    scanned: 0,
    scan: null, // {target, progress} while a scan runs
    docked: false,
    delivered: false,
    cause: '',
    best: 0,
    shake: 0,
    lowFuelWarned: false,
    particles: [], // engine sparks {x,y,vx,vy,life,max}
    scanRings: [], // expanding rings {x,y,r,max,life}
  };

  function addLog(text) {
    state.log.unshift({ t: state.time, text });
    if (state.log.length > 9) state.log.length = 9;
  }

  function addCargo(name, amount) {
    state.cargo[name] = (state.cargo[name] ?? 0) + amount;
  }

  function emit(events, type) {
    events.push(type);
  }

  /** Bodies the ship can scan: planets + the derelict. */
  function scannables() {
    return [...state.planets, state.derelict];
  }

  /** Nearest unscanned body within scan range, with its live position. */
  function nearestScannable() {
    const { x, y } = state.ship;
    let best = null;
    let bestD = Infinity;
    for (const b of scannables()) {
      if (b.surveyed) continue;
      const p = b.kind === 'planet' ? planetPos(b, state.time) : b;
      const d = Math.hypot(p.x - x, p.y - y) - b.radius;
      if (d < SCAN_RANGE && d < bestD) {
        bestD = d;
        best = { body: b, pos: p };
      }
    }
    return best;
  }

  /** Nearest body of any kind within dock range of the ship. */
  function dockTarget() {
    const { x, y } = state.ship;
    if (Math.hypot(haven.x - x, haven.y - y) < haven.radius + DOCK_RANGE) return haven;
    return null;
  }

  function startScan(events) {
    if (state.scan) return;
    const near = nearestScannable();
    if (!near) return;
    state.scan = { target: near.body, progress: 0 };
    emit(events, EVENT_SCAN_START);
  }

  function finishScan(events) {
    const target = state.scan.target;
    state.scan = null;
    target.surveyed = true;
    state.scanned += 1;
    addCargo(target.resource, target.amount);
    const credit = target.kind === 'derelict' ? DERELICT_CREDIT : SURVEY_CREDIT;
    state.credits += credit;
    addLog(`${target.name}: ${target.discovery}`);
    addLog(`+${target.amount} ${target.unit} ${target.resource} · +${credit} cr`);
    state.scanRings.push({ x: state.ship.x, y: state.ship.y, r: 10, max: 260, life: 1 });
    emit(events, EVENT_SCAN_DONE);
    emit(events, EVENT_PICKUP);
  }

  function winGame(events) {
    state.screen = 'complete';
    state.delivered = true;
    addLog('Survey complete. Charts delivered to Haven Ring.');
    emit(events, EVENT_WIN);
  }

  function loseGame(events, cause) {
    state.screen = 'over';
    state.cause = cause;
    addLog(cause);
    emit(events, EVENT_LOSE);
  }

  /** One fixed step of the simulation. `input` is {thrust:{x,y}, brake, scan, waypoint}. */
  function step(input, dt, events) {
    state.time += dt;
    const ship = state.ship;

    // --- autopilot: a clicked waypoint steers the ship until it arrives ---
    if (input.waypoint) {
      ship.autopilot = { x: input.waypoint.x, y: input.waypoint.y };
    }
    let thrust = { ...input.thrust };
    if (ship.autopilot && thrust.x === 0 && thrust.y === 0) {
      const dx = ship.autopilot.x - ship.x;
      const dy = ship.autopilot.y - ship.y;
      const d = Math.hypot(dx, dy);
      if (d < 30) {
        ship.autopilot = null;
      } else {
        const slow = Math.min(1, d / 240);
        thrust = { x: (dx / d) * slow, y: (dy / d) * slow };
      }
    }
    if (input.thrust.x !== 0 || input.thrust.y !== 0) ship.autopilot = null;

    // --- thrust, drag, brake ---
    const wantThrust = (thrust.x !== 0 || thrust.y !== 0) && ship.fuel > 0;
    ship.thrusting = wantThrust;
    if (wantThrust) {
      const len = Math.hypot(thrust.x, thrust.y) || 1;
      ship.vx += (thrust.x / len) * THRUST * dt;
      ship.vy += (thrust.y / len) * THRUST * dt;
      ship.fuel = Math.max(0, ship.fuel - FUEL_BURN * dt);
      ship.angle = Math.atan2(thrust.y, thrust.x);
      if (Math.random() < 0.6) {
        state.particles.push({
          x: ship.x - Math.cos(ship.angle) * SHIP_RADIUS,
          y: ship.y - Math.sin(ship.angle) * SHIP_RADIUS,
          vx: -Math.cos(ship.angle) * 90 + (Math.random() - 0.5) * 40,
          vy: -Math.sin(ship.angle) * 90 + (Math.random() - 0.5) * 40,
          life: 0.5, max: 0.5,
        });
      }
    }
    if (input.brake) {
      const sp = Math.hypot(ship.vx, ship.vy);
      if (sp > 0) {
        const cut = Math.min(sp, BRAKE * dt);
        ship.vx -= (ship.vx / sp) * cut;
        ship.vy -= (ship.vy / sp) * cut;
      }
    }
    const dragK = Math.exp(-0.55 * dt);
    ship.vx *= dragK;
    ship.vy *= dragK;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > MAX_SPEED) {
      ship.vx = (ship.vx / speed) * MAX_SPEED;
      ship.vy = (ship.vy / speed) * MAX_SPEED;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    ship.x = Math.max(40, Math.min(WORLD_W - 40, ship.x));
    ship.y = Math.max(40, Math.min(WORLD_H - 40, ship.y));

    // --- engine particles ---
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.scanRings.length - 1; i >= 0; i--) {
      const r = state.scanRings[i];
      r.life -= dt * 0.9;
      r.r += 260 * dt;
      if (r.life <= 0) state.scanRings.splice(i, 1);
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);

    // --- star heat: flying too close to Veyra burns the hull ---
    const starD = Math.hypot(STAR.x - ship.x, STAR.y - ship.y) - STAR.radius;
    if (starD < STAR_HEAT_RANGE) {
      ship.hull -= STAR_HEAT_DPS * dt;
      if (Math.random() < 0.1) {
        state.particles.push({
          x: ship.x, y: ship.y,
          vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60,
          life: 0.4, max: 0.4,
        });
      }
    }

    // --- asteroid collisions: bounce off, lose hull, brief shake ---
    for (const rock of state.rocks) {
      const rx = STAR.x + Math.cos(rock.angle + state.time * rock.drift) * rock.radius;
      const ry = STAR.y + Math.sin(rock.angle + state.time * rock.drift) * rock.radius;
      const d = Math.hypot(rx - ship.x, ry - ship.y);
      if (d < rock.size + SHIP_RADIUS) {
        const nx = (ship.x - rx) / (d || 1);
        const ny = (ship.y - ry) / (d || 1);
        const into = ship.vx * nx + ship.vy * ny;
        if (into < 0) {
          ship.vx -= 1.6 * into * nx;
          ship.vy -= 1.6 * into * ny;
        }
        ship.x = rx + nx * (rock.size + SHIP_RADIUS + 1);
        ship.y = ry + ny * (rock.size + SHIP_RADIUS + 1);
        ship.hull -= 7;
        state.shake = 1;
        emit(events, EVENT_HIT);
      }
    }

    // --- planet collision: soft push-out, small hull cost ---
    for (const p of state.planets) {
      const pos = planetPos(p, state.time);
      const d = Math.hypot(pos.x - ship.x, pos.y - ship.y);
      if (d < p.radius + SHIP_RADIUS) {
        const nx = (ship.x - pos.x) / (d || 1);
        const ny = (ship.y - pos.y) / (d || 1);
        ship.x = pos.x + nx * (p.radius + SHIP_RADIUS + 1);
        ship.y = pos.y + ny * (p.radius + SHIP_RADIUS + 1);
        ship.vx *= 0.4;
        ship.vy *= 0.4;
        ship.hull -= 2;
        state.shake = 0.7;
        emit(events, EVENT_HIT);
      }
    }

    // --- docking at Haven Ring: refuel, repair, deliver ---
    const dock = dockTarget();
    state.docked = Boolean(dock);
    if (dock) {
      ship.fuel = Math.min(FUEL_MAX, ship.fuel + REFUEL_RATE * dt);
      ship.hull = Math.min(HULL_MAX, ship.hull + REPAIR_RATE * dt);
      if (!state.dockedBefore) {
        state.dockedBefore = true;
        emit(events, EVENT_DOCK);
        addLog('Docked at Haven Ring. Fuel and hull restoring.');
      }
      if (state.scanned >= PLANETS.length + 1 && !state.delivered) {
        state.credits += DELIVERY_BONUS;
        winGame(events);
        return;
      }
    } else {
      state.dockedBefore = false;
    }

    // --- scanning ---
    if (input.scan) startScan(events);
    if (state.scan) {
      const target = state.scan.target;
      const pos = target.kind === 'planet' ? planetPos(target, state.time) : target;
      const d = Math.hypot(pos.x - ship.x, pos.y - ship.y) - target.radius;
      if (d > SCAN_RANGE + 40) {
        state.scan = null; // drifted out of range: scan aborts
        addLog(`Scan of ${target.name} aborted — out of range.`);
      } else {
        state.scan.progress += dt / SCAN_TIME;
        if (Math.random() < 0.25) {
          state.scanRings.push({ x: pos.x, y: pos.y, r: target.radius, max: target.radius + 90, life: 0.7 });
        }
        if (state.scan.progress >= 1) finishScan(events);
      }
    }

    // --- low fuel warning ---
    if (ship.fuel < 20 && !state.lowFuelWarned) {
      state.lowFuelWarned = true;
      addLog('Warning: fuel below 20%. Return to Haven Ring.');
      emit(events, EVENT_LOW_FUEL);
    }
    if (ship.fuel > 30) state.lowFuelWarned = false;

    // --- lose conditions ---
    if (ship.hull <= 0) {
      ship.hull = 0;
      loseGame(events, 'Hull breached. The survey ship is lost among the rocks.');
      return;
    }
    if (ship.fuel <= 0 && speed < 12 && !state.docked) {
      loseGame(events, 'Out of fuel, adrift in the dark between worlds.');
    }
  }

  /** Reset to a fresh run (same seed layout). */
  function reset() {
    const fresh = createWorld(createRandom(0x5eed));
    Object.keys(state).forEach((k) => delete state[k]);
    Object.assign(state, fresh);
    state.screen = 'play';
  }

  return { state, step, startScan, nearestScannable, planetPos, reset, addLog };
}
