// The survey ship RSV Kestrel. One clear job: thrust, drift, fuel, docking and mining.
// Pure motion and resources — no drawing, no sound, no DOM.
import { DOCK_RANGE, DOCK_SPEED, MINING, REFUEL_RATE, SHIP, STAR } from './config.js';

const TAU = Math.PI * 2;

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  return d;
}

// Steering helper shared by the player's click-to-fly and the screenshot autopilot:
// given a target point, which way should the ship turn and should it thrust?
// Speed-aware: the approach speed scales with distance, so the ship arrives slow
// instead of overshooting the planet at full speed.
export function steerToward(ship, targetX, targetY, arriveDistance) {
  const dx = targetX - ship.x;
  const dy = targetY - ship.y;
  const dist = Math.hypot(dx, dy);
  const wanted = Math.atan2(dy, dx);
  const diff = angleDiff(wanted, ship.angle);
  const speed = Math.hypot(ship.vx, ship.vy);
  const aligned = Math.abs(diff) < 0.45;
  const desiredSpeed = Math.max(50, Math.min(230, dist * 0.55));
  return {
    left: diff < -0.06,
    right: diff > 0.06,
    thrust: aligned && dist > arriveDistance && speed < desiredSpeed,
    brake: dist < arriveDistance + 120 && speed > desiredSpeed,
    dist,
  };
}

export function createShip(world) {
  const sx = world.station.x + SHIP.spawnOffset;
  const sy = world.station.y;
  return {
    x: sx, y: sy, vx: 0, vy: 0,
    angle: Math.atan2(-sy, -sx), // nose toward the star
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    ore: 0,
    docked: false,
    mining: null, // { kind: 'planet'|'rock', ref, progress }
    miningSeconds: 0,
    trail: [],
    strandedSeconds: 0,
  };
}

function bounceOff(ship, cx, cy, radius) {
  const dx = ship.x - cx;
  const dy = ship.y - cy;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist;
  const ny = dy / dist;
  ship.x = cx + nx * radius;
  ship.y = cy + ny * radius;
  const dot = ship.vx * nx + ship.vy * ny;
  if (dot < 0) {
    ship.vx -= 1.7 * dot * nx;
    ship.vy -= 1.7 * dot * ny;
  }
}

// Step the ship one tick. `input` is { thrust, left, right, brake }.
// Returns events the game loop turns into log lines and sounds.
export function stepShip(ship, input, world, dt) {
  const events = [];
  if (input.left) ship.angle -= SHIP.turn * dt;
  if (input.right) ship.angle += SHIP.turn * dt;

  const dockDist = Math.hypot(ship.x - world.station.x, ship.y - world.station.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  const wasDocked = ship.docked;
  ship.docked = dockDist < DOCK_RANGE && speed < DOCK_SPEED;
  if (ship.docked && !wasDocked) events.push({ type: 'dock' });
  if (!ship.docked && wasDocked) events.push({ type: 'undock' });

  if (ship.docked) {
    if (ship.fuel < SHIP.fuelMax) {
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + REFUEL_RATE * dt);
      if (ship.fuel >= SHIP.fuelMax) events.push({ type: 'refueled' });
    }
    if (ship.ore > 0) {
      events.push({ type: 'sold', ore: ship.ore, credits: ship.ore * MINING.oreCredit });
      ship.ore = 0;
    }
    ship.vx *= 0.9;
    ship.vy *= 0.9;
  } else if (input.thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.accel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.accel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.thrustDrain * dt);
    if (ship.fuel <= 0) events.push({ type: 'fuel-empty' });
  }

  if (input.brake) {
    const factor = Math.max(0, 1 - SHIP.brake * dt);
    ship.vx *= factor;
    ship.vy *= factor;
  }

  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const newSpeed = Math.hypot(ship.vx, ship.vy);
  if (newSpeed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / newSpeed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / newSpeed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The star burns: keep out of its corona.
  const starDist = Math.hypot(ship.x - world.star.x, ship.y - world.star.y);
  if (starDist < STAR.radius + 30) {
    bounceOff(ship, world.star.x, world.star.y, STAR.radius + 30);
    ship.hull = Math.max(0, ship.hull - 12 * dt);
    events.push({ type: 'burn' });
  }

  // Planets are solid: bounce off, graze the hull.
  for (const planet of world.planets) {
    const d = Math.hypot(ship.x - planet.x, ship.y - planet.y);
    if (d < planet.def.size + 12) {
      bounceOff(ship, planet.x, planet.y, planet.def.size + 12);
      if (Math.hypot(ship.vx, ship.vy) > 120) {
        ship.hull = Math.max(0, ship.hull - 4);
        events.push({ type: 'collide-planet', name: planet.def.name });
      }
    }
  }

  // Belt rocks are solid and smaller.
  for (const rock of world.rocks) {
    const d = Math.hypot(ship.x - rock.x, ship.y - rock.y);
    if (d < rock.size + 10) {
      bounceOff(ship, rock.x, rock.y, rock.size + 10);
      if (Math.hypot(ship.vx, ship.vy) > 100) {
        ship.hull = Math.max(0, ship.hull - 6);
        events.push({ type: 'collide-rock' });
      }
    }
  }

  // Mining: hold near a planet with ore, or a rock with ore, and the drill runs.
  ship.mining = null;
  if (!ship.docked) {
    const shipSpeed = Math.hypot(ship.vx, ship.vy);
    if (shipSpeed < 90) {
      for (const planet of world.planets) {
        const d = Math.hypot(ship.x - planet.x, ship.y - planet.y);
        if (planet.oreLeft > 0 && d < planet.def.size + MINING.rangeExtra) {
          ship.mining = { kind: 'planet', ref: planet, progress: ship.miningSeconds };
          break;
        }
      }
      if (!ship.mining) {
        for (const rock of world.rocks) {
          const d = Math.hypot(ship.x - rock.x, ship.y - rock.y);
          if (rock.ore > 0 && d < rock.size + MINING.rangeExtra) {
            ship.mining = { kind: 'rock', ref: rock, progress: ship.miningSeconds };
            break;
          }
        }
      }
    }
  }
  if (ship.mining) {
    ship.miningSeconds += dt;
    if (ship.miningSeconds >= MINING.secondsPerOre) {
      ship.miningSeconds = 0;
      ship.ore += 1;
      if (ship.mining.kind === 'planet') ship.mining.ref.oreLeft -= 1;
      else ship.mining.ref.ore -= 1;
      events.push({ type: 'ore', kind: ship.mining.kind, name: ship.mining.kind === 'planet' ? ship.mining.ref.def.name : 'belt rock' });
    }
  } else {
    ship.miningSeconds = 0;
  }

  // Out of fuel and adrift: the run ends stranded.
  if (ship.fuel <= 0 && !ship.docked) {
    if (Math.hypot(ship.vx, ship.vy) < 10) ship.strandedSeconds += dt;
    else ship.strandedSeconds = 0;
  } else {
    ship.strandedSeconds = 0;
  }

  ship.trail.push({ x: ship.x, y: ship.y });
  if (ship.trail.length > 26) ship.trail.shift();
  return events;
}
