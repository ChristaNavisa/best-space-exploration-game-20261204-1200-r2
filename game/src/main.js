// Game state and the browser wiring. One clear job: own the run (title, play, report),
// step it forward, and connect it to the canvas, the HUD and the keyboard/mouse.
import { MISSION_SECONDS, SHIP, VIEW, VICTORY_BONUS } from './config.js';
import { addLog, formatClock } from './log.js';
import { createScanner, stepScanner, tryScan } from './scan.js';
import { createShip, steerToward, stepShip } from './ship.js';
import { buildWorld, foundRelicCount, stepWorld, surveyedCount } from './world.js';
import { attachInput, createInput } from './input.js';
import { createRenderer, drawGame, syncHud } from './render.js';
import {
  isMuted, playAlarm, playDiscoveryChime, playDockSound, playPickupBlip,
  playScanPing, setMuted, startThrust, stopThrust, unlockAudio,
} from './audio.js';
import { stageShot } from './shots.js';

export const DEFAULT_SEED = 7;

export function createGame(seed) {
  const world = buildWorld(seed);
  const game = {
    seed,
    world,
    ship: createShip(world),
    scanner: createScanner(),
    log: [],
    state: 'title', // title | play | over
    paused: false,
    elapsed: 0,
    credits: 0,
    banner: '',
    bannerAge: 99,
    thrusting: false,
    navTarget: null, // { x, y } in world coordinates
    navScreen: null, // { x, y } in canvas pixels, for the marker
    victory: false,
    endReason: '',
    endReportHtml: '',
    stats: { oreMined: 0, scans: 0 },
    time: 0, // wall-clock seconds since the run started, for animation
  };
  addLog(game.log, 0, 'Mission brief: survey 6 planets, log 3 relics, beat the Ember Flare.');
  addLog(game.log, 0, 'Beacon Kestrel is home — dock there to refuel and sell ore.');
  return game;
}

function endRun(game, reason) {
  game.state = 'over';
  game.endReason = reason;
  game.victory = reason === 'victory';
  if (game.victory) game.credits += VICTORY_BONUS;
  const surveyed = surveyedCount(game.world);
  const relics = foundRelicCount(game.world);
  const verdict =
    reason === 'victory'
      ? `Full survey complete — ${VICTORY_BONUS} cr bonus. The Reach is charted.`
      : reason === 'flare'
        ? 'The Ember Flare arrived. Whatever is charted, is charted.'
        : reason === 'hull'
          ? 'Hull failure. The Kestrel is coming home on a rescue tug.'
          : 'Out of fuel, adrift. A rescue beacon is on its way.';
  game.endReportHtml =
    `<div class="report-row"><span>Planets surveyed</span><b>${surveyed} / 6</b></div>` +
    `<div class="report-row"><span>Relics logged</span><b>${relics} / 3</b></div>` +
    `<div class="report-row"><span>Ore mined</span><b>${game.stats.oreMined}</b></div>` +
    `<div class="report-row"><span>Scans fired</span><b>${game.stats.scans}</b></div>` +
    `<div class="report-row"><span>Time flown</span><b>${formatClock(game.elapsed)}</b></div>` +
    `<div class="report-row total"><span>Credits earned</span><b>${game.credits} cr</b></div>` +
    `<p class="report-verdict">${verdict}</p>`;
  addLog(game.log, game.elapsed, verdict);
}

// One fixed step. `input` is the plain state from input.js. `fx` carries sound hooks
// (null when running headless, e.g. in a screenshot staging run).
export function stepGame(game, input, dt, fx = null) {
  game.time += dt;
  if (game.state === 'title') {
    stepWorld(game.world, dt);
    return;
  }
  if (game.state !== 'play' || game.paused) return;
  game.elapsed += dt;
  game.bannerAge += dt;
  stepWorld(game.world, dt);
  stepScanner(game.scanner, dt);

  // Click-to-fly: a mouse target steers the ship until a key takes over.
  const keysDown = input.thrust || input.left || input.right || input.brake;
  if (keysDown) {
    game.navTarget = null;
    game.navScreen = null;
  }
  let steering = { thrust: input.thrust, left: input.left, right: input.right, brake: input.brake };
  if (game.navTarget) {
    const steer = steerToward(game.ship, game.navTarget.x, game.navTarget.y, 55);
    steering = { thrust: steer.thrust, left: steer.left, right: steer.right, brake: steer.brake };
    if (steer.dist < 55) {
      game.navTarget = null;
      game.navScreen = null;
    }
  }
  game.thrusting = steering.thrust && game.ship.fuel > 0 && !game.ship.docked;

  const events = stepShip(game.ship, steering, game.world, dt);
  for (const event of events) {
    if (event.type === 'dock') {
      addLog(game.log, game.elapsed, 'Docked at Beacon Kestrel — refuelling.');
      if (fx) fx.dock();
    } else if (event.type === 'sold') {
      game.credits += event.credits;
      addLog(game.log, game.elapsed, `Sold ${event.ore} ore at Beacon Kestrel — +${event.credits} cr.`);
    } else if (event.type === 'refueled') {
      addLog(game.log, game.elapsed, 'Tanks full. The Reach is waiting.');
    } else if (event.type === 'ore') {
      game.stats.oreMined += 1;
      if (fx) fx.pickup();
    } else if (event.type === 'fuel-empty') {
      addLog(game.log, game.elapsed, 'Fuel empty — drifting. Reach Beacon Kestrel or end adrift.');
      if (fx) fx.alarm();
    } else if (event.type === 'burn') {
      if (fx) fx.alarm();
    }
  }

  if (input.scanQueued) {
    input.scanQueued = false;
    game.stats.scans += 1;
    const discoveries = tryScan(game.scanner, game.ship, game.world);
    if (fx) fx.scan();
    for (const found of discoveries) {
      game.credits += found.credits;
      game.banner = `${found.kind === 'relic' ? 'RELIC LOGGED' : 'PLANET SURVEYED'}: ${found.name} — ${found.detail} (+${found.credits} cr)`;
      game.bannerAge = 0;
      addLog(game.log, game.elapsed, `${found.kind === 'relic' ? 'Relic logged' : 'Surveyed'} ${found.name}: ${found.detail} (+${found.credits} cr).`);
      if (fx) fx.discovery();
    }
  }

  // Endings.
  if (surveyedCount(game.world) === 6 && foundRelicCount(game.world) === 3) {
    endRun(game, 'victory');
  } else if (game.elapsed >= MISSION_SECONDS) {
    endRun(game, 'flare');
  } else if (game.ship.hull <= 0) {
    endRun(game, 'hull');
  } else if (game.ship.strandedSeconds > 6) {
    endRun(game, 'stranded');
  }
}

function soundHooks() {
  return {
    scan: () => playScanPing(),
    discovery: () => playDiscoveryChime(),
    pickup: () => playPickupBlip(),
    dock: () => playDockSound(),
    alarm: () => playAlarm(),
  };
}

function domRefs() {
  const byId = (id) => document.getElementById(id);
  return {
    fuelFill: byId('fuel-fill'),
    fuelText: byId('fuel-text'),
    hullFill: byId('hull-fill'),
    hullText: byId('hull-text'),
    credits: byId('hud-credits'),
    ore: byId('hud-ore'),
    clock: byId('hud-clock'),
    survey: byId('hud-survey'),
    relics: byId('hud-relics'),
    objectives: byId('objectives'),
    logList: byId('log-list'),
    banner: byId('banner'),
    overlayTitle: byId('overlay-title'),
    overlayEnd: byId('overlay-end'),
    endReport: byId('end-report'),
    endTitle: byId('end-title'),
    muteButton: byId('mute-button'),
    lastLogLength: -1,
    reportWritten: false,
  };
}

// Browser entry point, called once from index.html.
export function startGame() {
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed') || DEFAULT_SEED) || DEFAULT_SEED;
  const canvas = document.getElementById('game');
  const ctx = createRenderer(canvas);
  let game = createGame(seed);
  const dom = domRefs();
  const input = createInput();
  attachInput(input, canvas);

  // Screenshot staging: ?shot=survey|discovery|victory|title — one staged frame, no loop.
  const shot = params.get('shot');
  if (shot) {
    game = stageShot(shot, seed);
    drawGame(ctx, game, game.time);
    syncHud(dom, game);
    document.title = `shot-ready:${shot}`;
    return;
  }

  const fx = soundHooks();
  let last = performance.now();
  let thrustSoundOn = false;

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;

    if (input.muteQueued) {
      input.muteQueued = false;
      setMuted(!isMuted());
      if (dom.muteButton) dom.muteButton.textContent = isMuted() ? 'SOUND OFF' : 'SOUND ON';
    }
    if (input.launchQueued) {
      input.launchQueued = false;
      if (game.state === 'title') {
        unlockAudio();
        game.state = 'play';
        addLog(game.log, 0, 'RSV Kestrel away — good hunting, surveyor.');
      }
    }
    if (input.restartQueued) {
      input.restartQueued = false;
      if (game.state === 'over') {
        game = createGame(seed);
        dom.reportWritten = false;
        dom.lastLogLength = -1;
        game.state = 'play';
      }
    }
    if (input.pauseQueued) {
      input.pauseQueued = false;
      if (game.state === 'play') game.paused = !game.paused;
    }
    if (input.navTarget) {
      const target = input.navTarget;
      input.navTarget = null;
      if (game.state === 'play') {
        const rect = canvas.getBoundingClientRect();
        const scaleX = VIEW.width / rect.width;
        const scaleY = VIEW.height / rect.height;
        const px = target.x * scaleX;
        const py = target.y * scaleY;
        game.navTarget = {
          x: (px - VIEW.width / 2) / 0.5 + game.ship.x,
          y: (py - VIEW.height / 2) / 0.5 + game.ship.y,
        };
        game.navScreen = { x: px, y: py };
      }
    }

    stepGame(game, input, dt, fx);
    if (game.thrusting && !thrustSoundOn) {
      startThrust();
      thrustSoundOn = true;
    } else if (!game.thrusting && thrustSoundOn) {
      stopThrust();
      thrustSoundOn = false;
    }
    drawGame(ctx, game, game.time);
    syncHud(dom, game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
