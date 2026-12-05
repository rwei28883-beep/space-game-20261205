// shots.js — staged scenes for screenshots: each one sets the world up in a
// chosen state (title, mid-flight, scanning a planet, mission complete) and
// paints it twice, so a headless screenshot catches the real render.

import { DOCK_RANGE, HAVEN, PLANETS, SCAN_TIME, STAR } from './config.js';
import { planetPos } from './world.js';
import { SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/**
 * Stage one named scene. Returns {screen, best} for the renderer.
 * The world is mutated into the scene; the caller repaints after.
 */
export function stageShot(name, world, best) {
  const s = world.state;
  if (name === 'start') {
    s.screen = 'title';
    return { screen: SCREEN_TITLE, best };
  }
  if (name === 'flight') {
    // Mid-flight between Haven Ring and the belt, thrusting, log started.
    s.screen = 'play';
    s.ship.x = 2900;
    s.ship.y = 2100;
    s.ship.vx = 190;
    s.ship.vy = -120;
    s.ship.angle = Math.atan2(-120, 190);
    s.ship.thrusting = true;
    s.ship.fuel = 71;
    s.ship.hull = 92;
    s.credits = 120;
    s.cargo = { 'ferrum ore': 38 };
    s.scanned = 1;
    s.planets[0].surveyed = true;
    s.log = [
      { t: 96, text: '+38 t ferrum ore · +120 cr' },
      { t: 94, text: 'Cinder: Ferrum veins mapped across Cinder’s equatorial canyon.' },
      { t: 12, text: 'Launched from Haven Ring. Seven sites to chart.' },
    ];
    s.time = 96;
    return { screen: SCREEN_PLAY, best };
  }
  if (name === 'planet') {
    // Parked beside banded Kestrel mid-scan, with discoveries in the log.
    // Set the clock first: planet positions depend on it.
    s.time = 214;
    const kestrel = s.planets[2];
    const pos = planetPos(kestrel, s.time);
    s.screen = 'play';
    s.ship.x = pos.x + kestrel.radius + 150;
    s.ship.y = pos.y - 60;
    s.ship.vx = 0;
    s.ship.vy = 0;
    s.ship.angle = Math.PI;
    s.ship.thrusting = false;
    s.ship.fuel = 58;
    s.ship.hull = 88;
    s.credits = 360;
    s.cargo = { 'ferrum ore': 38, 'spore samples': 24 };
    s.scanned = 2;
    s.planets[0].surveyed = true;
    s.planets[1].surveyed = true;
    s.scan = { target: kestrel, progress: 0.62 };
    s.log = [
      { t: 214, text: '+24 vials spore samples · +120 cr' },
      { t: 212, text: 'Tessell: Bioluminescent spores collected from Tessell’s fog marshes.' },
      { t: 96, text: '+38 t ferrum ore · +120 cr' },
      { t: 94, text: 'Cinder: Ferrum veins mapped across Cinder’s equatorial canyon.' },
    ];
    return { screen: SCREEN_PLAY, best };
  }
  if (name === 'complete') {
    // Mission complete: every site surveyed, charts delivered at Haven Ring.
    s.screen = 'complete';
    s.ship.x = HAVEN.x + 130;
    s.ship.y = HAVEN.y + 60;
    s.ship.vx = 0;
    s.ship.vy = 0;
    s.ship.angle = -Math.PI / 2;
    s.ship.fuel = 44;
    s.ship.hull = 81;
    s.credits = 1070; // 6 × 120 survey + 200 derelict + 150 delivery
    s.cargo = {
      'ferrum ore': 38, 'spore samples': 24, 'water ice': 46,
      'helium-3': 52, 'crystal shards': 18, 'aether gas': 31, 'archive cores': 3,
    };
    s.scanned = 7;
    s.planets.forEach((p) => { p.surveyed = true; });
    s.derelict.surveyed = true;
    s.log = [
      { t: 612, text: 'Survey complete. Charts delivered to Haven Ring.' },
      { t: 610, text: '+3 cores archive cores · +200 cr' },
      { t: 608, text: 'The Pale Ark: The Pale Ark’s archive cores recovered. Someone left the lights on.' },
      { t: 540, text: 'Nantucket: Aether gas bottled from Nantucket’s endless aurora.' },
    ];
    s.time = 612;
    return { screen: SCREEN_COMPLETE, best: 1070 };
  }
  if (name === 'over') {
    s.screen = 'over';
    s.cause = 'Out of fuel, adrift in the dark between worlds.';
    s.ship.fuel = 0;
    s.ship.hull = 34;
    return { screen: SCREEN_OVER, best };
  }
  return { screen: SCREEN_PLAY, best };
}
