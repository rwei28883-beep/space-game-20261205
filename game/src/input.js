// input.js — keyboard and mouse, in one place. WASD or arrows thrust, Space
// brakes, E scans, P pauses, M mutes, Enter confirms. A mouse click sets an
// autopilot waypoint (or a target body); the ship steers itself there.

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_SCAN = 'scan';
export const ACTION_BRAKE = 'brake';
export const ACTION_MUTE = 'mute';

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  ' ': ACTION_CONFIRM,
  p: ACTION_PAUSE,
  P: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  e: ACTION_SCAN,
  E: ACTION_SCAN,
  m: ACTION_MUTE,
  M: ACTION_MUTE,
};

const THRUST_KEYS = new Set([
  'w', 'W', 'a', 'A', 's', 'S', 'd', 'D',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
]);

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  let waypoint = null; // {x, y} in world coordinates, or null
  let mouse = { x: 0, y: 0 };

  function onKeyDown(e) {
    if (THRUST_KEYS.has(e.key) || e.key === ' ') e.preventDefault();
    if (!e.repeat) pressed.add(KEY_ACTIONS[e.key] ?? e.key);
    held.add(e.key);
  }

  function onKeyUp(e) {
    held.delete(e.key);
  }

  function onMouseDown(e) {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    waypoint = { ...mouse, fresh: true };
  }

  function onBlur() {
    held.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    /** Thrust vector from held keys, as {x, y} in [-1, 1]. */
    thrust() {
      let x = 0;
      let y = 0;
      if (held.has('a') || held.has('A') || held.has('ArrowLeft')) x -= 1;
      if (held.has('d') || held.has('D') || held.has('ArrowRight')) x += 1;
      if (held.has('w') || held.has('W') || held.has('ArrowUp')) y -= 1;
      if (held.has('s') || held.has('S') || held.has('ArrowDown')) y += 1;
      return { x, y };
    },
    braking() {
      return held.has(' ');
    },
    /** True once for each key press since the last frame; call once a frame. */
    consume(action) {
      if (pressed.has(action)) {
        pressed.delete(action);
        return true;
      }
      return false;
    },
    /** A fresh click this frame, in screen coordinates; call once a frame. */
    takeWaypoint() {
      const w = waypoint;
      waypoint = null;
      return w;
    },
    get mouse() {
      return mouse;
    },
    clear() {
      pressed.clear();
      waypoint = null;
    },
  };
}
