// The survey scanner. One clear job: a scan pulse that answers — it reveals the
// nearest unsurveyed planet or unfound relic in range and logs the discovery.
import { RELIC_CREDIT, SCAN, SHIP, SURVEY_CREDIT } from './config.js';

export function createScanner() {
  return { cooldown: 0, pulseAge: 99, pulseX: 0, pulseY: 0 };
}

export function stepScanner(scanner, dt) {
  if (scanner.cooldown > 0) scanner.cooldown -= dt;
  if (scanner.pulseAge < SCAN.pulseSeconds) scanner.pulseAge += dt;
}

// Fire a scan. Returns discoveries: { kind, name, detail, credits }.
export function tryScan(scanner, ship, world) {
  const discoveries = [];
  if (scanner.cooldown > 0 || ship.fuel < SHIP.scanCost) return discoveries;
  scanner.cooldown = SCAN.cooldown;
  ship.fuel = Math.max(0, ship.fuel - SHIP.scanCost);
  scanner.pulseAge = 0;
  scanner.pulseX = ship.x;
  scanner.pulseY = ship.y;

  let bestPlanet = null;
  let bestPlanetDist = Infinity;
  for (const planet of world.planets) {
    if (planet.surveyed) continue;
    const d = Math.hypot(ship.x - planet.x, ship.y - planet.y);
    if (d < SCAN.range && d < bestPlanetDist) {
      bestPlanet = planet;
      bestPlanetDist = d;
    }
  }
  if (bestPlanet) {
    bestPlanet.surveyed = true;
    discoveries.push({
      kind: 'planet', name: bestPlanet.def.name,
      detail: `${bestPlanet.def.blurb}; ${bestPlanet.def.ore} ore veins`,
      credits: SURVEY_CREDIT,
    });
  }

  let bestRelic = null;
  let bestRelicDist = Infinity;
  for (const relic of world.relics) {
    if (relic.found) continue;
    const d = Math.hypot(ship.x - relic.x, ship.y - relic.y);
    if (d < SCAN.range && d < bestRelicDist) {
      bestRelic = relic;
      bestRelicDist = d;
    }
  }
  if (bestRelic) {
    bestRelic.found = true;
    discoveries.push({
      kind: 'relic', name: bestRelic.def.name,
      detail: bestRelic.def.blurb,
      credits: RELIC_CREDIT,
    });
  }
  return discoveries;
}
