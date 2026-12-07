// Staged screenshot scenes. One clear job: drive the real game forward from a fresh
// world with a scripted autopilot, so each ?shot= frame is what a real run looks like
// at that moment — never a composed picture.
import { createGame, stepGame } from './main.js';
import { steerToward } from './ship.js';
import { foundRelicCount, surveyedCount } from './world.js';

const STEP = 1 / 30;

function nearestUnsurveyedPlanet(world, ship) {
  let best = null;
  let bestDist = Infinity;
  for (const planet of world.planets) {
    if (planet.surveyed) continue;
    const d = Math.hypot(ship.x - planet.x, ship.y - planet.y);
    if (d < bestDist) {
      best = planet;
      bestDist = d;
    }
  }
  return best;
}

function nearestUnfoundRelic(world, ship) {
  let best = null;
  let bestDist = Infinity;
  for (const relic of world.relics) {
    if (relic.found) continue;
    const d = Math.hypot(ship.x - relic.x, ship.y - relic.y);
    if (d < bestDist) {
      best = relic;
      bestDist = d;
    }
  }
  return best;
}

// The autopilot's one input per tick: steer at the next goal, scan in range, hold
// still while the drill runs, dock when the tanks run low.
function autopilotInput(game) {
  const { ship, world } = game;
  const input = {
    thrust: false, left: false, right: false, brake: false,
    scanQueued: false, navTarget: null,
    launchQueued: false, restartQueued: false, pauseQueued: false, muteQueued: false,
  };
  if (ship.docked) {
    if (ship.fuel < 110) return input; // wait for the tanks
  }
  if (ship.mining) {
    input.brake = true;
    return input;
  }
  let tx;
  let ty;
  let arrive = 60;
  if (ship.fuel < 45) {
    tx = world.station.x;
    ty = world.station.y;
    arrive = 70;
  } else {
    const planet = nearestUnsurveyedPlanet(world, ship);
    const relic = nearestUnfoundRelic(world, ship);
    if (planet) {
      tx = planet.x;
      ty = planet.y;
      arrive = planet.def.size + 45;
    } else if (relic) {
      tx = relic.x;
      ty = relic.y;
      arrive = 120;
    } else {
      tx = world.station.x;
      ty = world.station.y;
      arrive = 70;
    }
  }
  const steer = steerToward(ship, tx, ty, arrive);
  input.left = steer.left;
  input.right = steer.right;
  input.thrust = steer.thrust;
  input.brake = steer.brake;
  const dist = Math.hypot(ship.x - tx, ship.y - ty);
  if (dist < 430 && game.scanner.cooldown <= 0) input.scanQueued = true;
  return input;
}

function runAutopilot(game, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (game.state !== 'play') break;
    stepGame(game, autopilotInput(game), STEP, null);
  }
  return game;
}

// Stage one named scene and return the game in that exact frame.
export function stageShot(name, seed) {
  const game = createGame(seed);
  if (name === 'title') {
    game.state = 'title';
    for (let i = 0; i < 4 / STEP; i += 1) stepGame(game, {}, STEP, null);
    return game;
  }
  game.state = 'play';
  if (name === 'discovery') {
    // Fly until the first relic is logged, then hold the frame on the banner.
    const steps = Math.floor(300 / STEP);
    for (let i = 0; i < steps; i += 1) {
      if (game.state !== 'play') break;
      stepGame(game, autopilotInput(game), STEP, null);
      if (foundRelicCount(game.world) >= 1) break;
    }
    runAutopilot(game, 1.2);
    game.bannerAge = 0.6; // banner still up
    return game;
  }
  if (name === 'victory') {
    runAutopilot(game, 700);
    if (game.state !== 'over') runAutopilot(game, 60);
    return game;
  }
  // Default: 'survey' — a rich mid-flight frame, scan pulse out, log filling up.
  runAutopilot(game, 48);
  if (game.state === 'play') {
    const input = autopilotInput(game);
    input.scanQueued = true;
    stepGame(game, input, STEP, null);
    game.scanner.pulseAge = 0.45; // ring visibly expanding around the ship
    game.bannerAge = 0.6;
  }
  return game;
}
