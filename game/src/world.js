// The Ember Expanse itself. One clear job: build the star system from a seed and
// move its bodies (orbits, belt rocks, relic drift) forward in time.
import { BELT, PLANET_DEFS, RELIC_DEFS, STATION, STAR } from './config.js';
import { mulberry32, range } from './random.js';

const TAU = Math.PI * 2;

function bodyPosition(orbit, angle) {
  return { x: Math.cos(angle) * orbit, y: Math.sin(angle) * orbit };
}

export function buildWorld(seed) {
  const rng = mulberry32(seed);
  const starfield = [];
  for (let i = 0; i < 260; i += 1) {
    starfield.push({
      x: range(rng, -2400, 2400),
      y: range(rng, -2400, 2400),
      size: range(rng, 0.6, 2.2),
      twinkle: range(rng, 0, TAU),
    });
  }
  const nebulae = [];
  const nebulaColors = ['#3d2a6e', '#143d5e', '#5e2a1e', '#1e4a3a', '#4a2a52'];
  for (let i = 0; i < 6; i += 1) {
    nebulae.push({
      x: range(rng, -2000, 2000),
      y: range(rng, -2000, 2000),
      radius: range(rng, 500, 900),
      color: nebulaColors[i % nebulaColors.length],
    });
  }
  const planets = PLANET_DEFS.map((def) => {
    const pos = bodyPosition(def.orbit, def.phase);
    return { def, angle: def.phase, x: pos.x, y: pos.y, surveyed: false, oreLeft: def.ore };
  });
  const stationPos = bodyPosition(STATION.orbit, STATION.phase);
  const station = { ...STATION, angle: STATION.phase, x: stationPos.x, y: stationPos.y };
  const relics = RELIC_DEFS.map((def) => {
    const pos = bodyPosition(def.orbit, def.angle);
    return { def, angle: def.angle, x: pos.x, y: pos.y, found: false };
  });
  const rocks = [];
  for (let i = 0; i < BELT.count; i += 1) {
    const angle = rng() * TAU;
    const orbit = range(rng, BELT.inner, BELT.outer);
    const pos = bodyPosition(orbit, angle);
    rocks.push({
      angle, orbit, x: pos.x, y: pos.y,
      size: range(rng, 6, 15), ore: Math.floor(range(rng, 2, 5)),
      spin: range(rng, -0.4, 0.4), rot: range(rng, 0, TAU),
    });
  }
  return {
    seed, star: { ...STAR, x: 0, y: 0 },
    starfield, nebulae, planets, station, relics, rocks,
  };
}

// Advance every orbiting body by dt seconds.
export function stepWorld(world, dt) {
  for (const planet of world.planets) {
    planet.angle += (TAU / planet.def.period) * dt;
    const pos = bodyPosition(planet.def.orbit, planet.angle);
    planet.x = pos.x;
    planet.y = pos.y;
  }
  world.station.angle += (TAU / STATION.period) * dt;
  const stationPos = bodyPosition(STATION.orbit, world.station.angle);
  world.station.x = stationPos.x;
  world.station.y = stationPos.y;
  for (const relic of world.relics) {
    relic.angle += (TAU / 2400) * dt;
    const pos = bodyPosition(relic.def.orbit, relic.angle);
    relic.x = pos.x;
    relic.y = pos.y;
  }
  for (const rock of world.rocks) {
    rock.angle += (TAU / 1500) * dt;
    const pos = bodyPosition(rock.orbit, rock.angle);
    rock.x = pos.x;
    rock.y = pos.y;
    rock.rot += rock.spin * dt;
  }
}

export function surveyedCount(world) {
  return world.planets.filter((p) => p.surveyed).length;
}

export function foundRelicCount(world) {
  return world.relics.filter((r) => r.found).length;
}
