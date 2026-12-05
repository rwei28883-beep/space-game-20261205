// main.js — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps, and the renderer paints what is there.
// The game moves between five screens: title, play, paused, complete, over.
//
// ?seed=N fixes the layout. ?shot=start|flight|planet|complete|over (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.

import { BEST_KEY, HAVEN, PLANETS, SCAN_RANGE, STEP, VIEW_H, VIEW_W, WORLD_H, WORLD_W } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import {
  EVENT_DOCK, EVENT_HIT, EVENT_LOSE, EVENT_LOW_FUEL, EVENT_PICKUP,
  EVENT_SCAN_DONE, EVENT_SCAN_START, EVENT_WIN, createWorld, planetPos,
} from './world.js';
import {
  ACTION_BRAKE, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_SCAN,
  createInput,
} from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function setStatus(text) {
  status.textContent = text;
}

/** The nearest named body worth hinting at: a scannable body, or Haven Ring. */
function nearestHint(state) {
  const { x, y } = state.ship;
  let best = null;
  let bestD = Infinity;
  const bodies = [
    ...state.planets.map((p) => ({ ...p, pos: planetPos(p, state.time) })),
    { ...state.derelict, pos: state.derelict },
  ];
  for (const b of bodies) {
    if (b.surveyed) continue;
    const d = Math.hypot(b.pos.x - x, b.pos.y - y) - b.radius;
    if (d < SCAN_RANGE + 160 && d < bestD) {
      bestD = d;
      best = b;
    }
  }
  const havenD = Math.hypot(HAVEN.x - x, HAVEN.y - y) - HAVEN.radius;
  if (havenD < 200 && havenD < bestD) {
    return { kind: 'station', name: HAVEN.name, blurb: '', resource: '' };
  }
  return best;
}

function playEvent(type) {
  switch (type) {
    case EVENT_SCAN_START: audio.scanStart(); break;
    case EVENT_SCAN_DONE: audio.scanDone(); break;
    case EVENT_PICKUP: audio.pickup(); break;
    case EVENT_HIT: audio.thud(); break;
    case EVENT_DOCK: audio.dock(); break;
    case EVENT_WIN: audio.win(); break;
    case EVENT_LOSE: audio.lose(); break;
    case EVENT_LOW_FUEL: audio.blip(); break;
    default: break;
  }
}

function runShot(name) {
  const scene = stageShot(name, world, readBest());
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  paint();
}

if (shot) {
  runShot(shot);
} else {
  world.state.screen = 'title';
  world.addLog('Launched from Haven Ring. Seven sites to chart.');
  let last = performance.now();
  let best = readBest();

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    const state = world.state;

    // Global keys, whatever the screen.
    if (input.consume(ACTION_MUTE)) {
      const muted = audio.toggleMute();
      setStatus(muted ? 'Sound off' : 'Sound on');
    }

    if (state.screen === 'title') {
      if (input.consume(ACTION_CONFIRM)) {
        audio.unlock();
        state.screen = 'play';
        setStatus('Surveying. Fly to a planet and press E to scan.');
      }
      renderer.draw(state, 'title', best);
      input.clear();
      return;
    }

    if (state.screen === 'paused') {
      if (input.consume(ACTION_PAUSE) || input.consume(ACTION_CONFIRM)) {
        state.screen = 'play';
        setStatus('Resumed.');
      }
      renderer.draw(state, 'paused', best);
      input.clear();
      return;
    }

    if (state.screen === 'complete' || state.screen === 'over') {
      if (input.consume(ACTION_CONFIRM)) {
        const credits = state.credits;
        if (credits > best) {
          best = credits;
          saveBest(best);
        }
        world.reset();
        setStatus('New survey. Fly to a planet and press E to scan.');
      }
      renderer.draw(state, state.screen, best);
      input.clear();
      return;
    }

    // Playing.
    if (input.consume(ACTION_PAUSE)) {
      state.screen = 'paused';
      setStatus('Paused.');
      renderer.draw(state, 'paused', best);
      input.clear();
      return;
    }

    const events = [];
    let acc = elapsed;
    while (acc > 0) {
      const dt = Math.min(STEP, acc);
      acc -= dt;
      const waypoint = input.takeWaypoint();
      world.step(
        {
          thrust: input.thrust(),
          brake: input.braking(),
          scan: input.consume(ACTION_SCAN),
          waypoint: waypoint ? screenToWorld(waypoint) : null,
        },
        dt,
        events,
      );
      if (state.screen !== 'play') break;
    }
    for (const e of events) playEvent(e);
    if (state.screen === 'complete' || state.screen === 'over') {
      if (state.credits > best) {
        best = state.credits;
        saveBest(best);
      }
    }
    state.nearestHint = nearestHint(state);
    renderer.draw(state, 'play', best);
    setStatus(`Fuel ${Math.ceil(state.ship.fuel)}, hull ${Math.ceil(state.ship.hull)}, surveyed ${state.scanned} of 7.`);
    input.clear();
  }

  /** A click in screen pixels becomes a world target through the camera. */
  function screenToWorld(click) {
    const state = world.state;
    const camX = Math.max(0, Math.min(WORLD_W - VIEW_W, state.ship.x - VIEW_W / 2));
    const camY = Math.max(0, Math.min(WORLD_H - VIEW_H, state.ship.y - VIEW_H / 2));
    return { x: click.x + camX, y: click.y + camY };
  }

  requestAnimationFrame(frame);
}
