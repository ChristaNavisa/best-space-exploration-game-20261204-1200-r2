// Everything the eye sees. One clear job: draw the world on the canvas and keep the
// DOM panels (fuel, hull, credits, clock, objectives, log, banner) in step.
import { COLORS, MISSION_SECONDS, SCAN, VIEW } from './config.js';
import { formatCountdown } from './log.js';
import { foundRelicCount, surveyedCount } from './world.js';

const TAU = Math.PI * 2;

export function createRenderer(canvas) {
  return canvas.getContext('2d');
}

function makeCamera(ship, zoom) {
  return { x: ship.x, y: ship.y, zoom };
}

function toScreen(camera, wx, wy) {
  return {
    x: (wx - camera.x) * camera.zoom + VIEW.width / 2,
    y: (wy - camera.y) * camera.zoom + VIEW.height / 2,
  };
}

function wrap(value, size) {
  return ((value % size) + size) % size;
}

function drawBackdrop(ctx, camera, world, time) {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  gradient.addColorStop(0, '#04060f');
  gradient.addColorStop(0.55, '#0a1226');
  gradient.addColorStop(1, '#120a24');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Nebulae drift slower than the camera (parallax).
  for (const nebula of world.nebulae) {
    const px = wrap(nebula.x * 0.15 - camera.x * camera.zoom * 0.15, VIEW.width + nebula.radius * 2) - nebula.radius;
    const py = wrap(nebula.y * 0.15 - camera.y * camera.zoom * 0.15, VIEW.height + nebula.radius * 2) - nebula.radius;
    const glow = ctx.createRadialGradient(px, py, 0, px, py, nebula.radius);
    glow.addColorStop(0, `${nebula.color}55`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(px - nebula.radius, py - nebula.radius, nebula.radius * 2, nebula.radius * 2);
  }

  // Starfield, two parallax layers.
  for (const star of world.starfield) {
    const px = wrap(star.x * 0.35 - camera.x * camera.zoom * 0.35, VIEW.width);
    const py = wrap(star.y * 0.35 - camera.y * camera.zoom * 0.35, VIEW.height);
    const twinkle = 0.55 + 0.45 * Math.sin(time * 1.7 + star.twinkle);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = '#dfeaff';
    ctx.fillRect(px, py, star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

function clampLabelX(x) {
  return Math.max(110, Math.min(VIEW.width - 110, x));
}

function clampLabelY(y) {
  return Math.max(18, Math.min(VIEW.height - 10, y));
}

// True when a label at canvas point (x, y) would sit under a DOM panel
// (top HUD, objectives, discovery log, hint bar) — those labels are skipped.
function labelOccluded(x, y) {
  if (y < 56) return true;
  if (y > 758) return true;
  if (x < 268 && y < 250) return true;
  if (x > 922 && y < 490) return true;
  return false;
}

function drawStar(ctx, camera, world) {
  const pos = toScreen(camera, world.star.x, world.star.y);
  const radius = world.star.radius * camera.zoom;
  const glow = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, radius * 3.2);
  glow.addColorStop(0, 'rgba(255, 190, 90, 0.55)');
  glow.addColorStop(0.4, 'rgba(255, 140, 60, 0.18)');
  glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, radius * 3.2, 0, TAU);
  ctx.fill();
  const core = ctx.createRadialGradient(pos.x - radius * 0.25, pos.y - radius * 0.25, 0, pos.x, pos.y, radius);
  core.addColorStop(0, '#fff6d8');
  core.addColorStop(0.55, '#ffd27a');
  core.addColorStop(1, '#ff8c3d');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, radius, 0, TAU);
  ctx.fill();
  ctx.fillStyle = COLORS.ink;
  ctx.font = '600 13px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  if (!labelOccluded(clampLabelX(pos.x), pos.y + radius + 18)) {
    ctx.fillText('EMBER', clampLabelX(pos.x), clampLabelY(pos.y + radius + 18));
  }
}

function drawPlanet(ctx, camera, planet, time) {
  const pos = toScreen(camera, planet.x, planet.y);
  const radius = planet.def.size * camera.zoom;
  if (pos.x < -radius - 80 || pos.x > VIEW.width + radius + 80 || pos.y < -radius - 80 || pos.y > VIEW.height + radius + 80) return;
  const def = planet.def;

  // Atmosphere glow.
  const glow = ctx.createRadialGradient(pos.x, pos.y, radius * 0.7, pos.x, pos.y, radius * 1.7);
  glow.addColorStop(0, `${def.glow}44`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, radius * 1.7, 0, TAU);
  ctx.fill();

  // Body: light from the star (top-left of the frame).
  const body = ctx.createRadialGradient(pos.x - radius * 0.35, pos.y - radius * 0.35, radius * 0.1, pos.x, pos.y, radius);
  body.addColorStop(0, def.colors[2]);
  body.addColorStop(0.45, def.colors[0]);
  body.addColorStop(1, def.colors[1]);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, radius, 0, TAU);
  ctx.fill();

  // Bands, clipped to the disc.
  ctx.save();
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, radius, 0, TAU);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = Math.max(1, radius * 0.1);
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.arc(pos.x, pos.y + i * radius * 0.55, radius * 1.15, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.arc(pos.x, pos.y + radius * 0.3, radius * 1.05, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  ctx.restore();

  // Ring for the gas giant.
  if (def.ring) {
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(-0.35);
    ctx.strokeStyle = 'rgba(240, 210, 235, 0.55)';
    ctx.lineWidth = Math.max(2, radius * 0.12);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.9, radius * 0.42, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  // Survey ring when charted.
  if (planet.surveyed) {
    ctx.strokeStyle = COLORS.good;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius + 8, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  // Label: name, survey mark, ore left. Clamped so edge planets stay readable,
  // skipped when a DOM panel would cover it.
  const labelX = clampLabelX(pos.x);
  const labelY = clampLabelY(pos.y - radius - 10);
  if (!labelOccluded(labelX, labelY)) {
    ctx.font = '600 13px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = planet.surveyed ? COLORS.good : COLORS.ink;
    const mark = planet.surveyed ? ' ✓' : '';
    ctx.fillText(`${def.name.toUpperCase()}${mark}`, labelX, labelY);
    if (!planet.surveyed) {
      ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
      ctx.fillStyle = COLORS.dim;
      if (!labelOccluded(labelX, pos.y + radius + 16)) {
        ctx.fillText('unsurveyed — scan in range', labelX, clampLabelY(pos.y + radius + 16));
      }
    } else if (planet.oreLeft > 0) {
      ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
      ctx.fillStyle = COLORS.amber;
      if (!labelOccluded(labelX, pos.y + radius + 16)) {
        ctx.fillText(`ore ${planet.oreLeft} — hold close to mine`, labelX, clampLabelY(pos.y + radius + 16));
      }
    }
  }
}

function drawStation(ctx, camera, station, time) {
  const pos = toScreen(camera, station.x, station.y);
  const radius = station.size * camera.zoom;
  ctx.strokeStyle = '#9fd8ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, radius, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(pos.x - radius * 1.7, pos.y);
  ctx.lineTo(pos.x + radius * 1.7, pos.y);
  ctx.moveTo(pos.x, pos.y - radius * 1.4);
  ctx.lineTo(pos.x, pos.y + radius * 1.4);
  ctx.stroke();
  ctx.fillStyle = '#cfeeff';
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, radius * 0.35, 0, TAU);
  ctx.fill();
  // Blinking beacon.
  const blink = 0.5 + 0.5 * Math.sin(time * 3);
  ctx.globalAlpha = blink;
  ctx.fillStyle = COLORS.amber;
  ctx.beginPath();
  ctx.arc(pos.x + radius * 1.7, pos.y, 3, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.font = '600 12px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.ink;
  if (!labelOccluded(clampLabelX(pos.x), pos.y - radius - 12)) {
    ctx.fillText('BEACON KESTREL', clampLabelX(pos.x), clampLabelY(pos.y - radius - 12));
  }
}

function drawRelic(ctx, camera, relic, time) {
  const pos = toScreen(camera, relic.x, relic.y);
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.2);
  if (relic.found) {
    ctx.fillStyle = COLORS.amber;
    ctx.font = '600 12px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    if (!labelOccluded(clampLabelX(pos.x), pos.y - 16)) {
      ctx.fillText(`◆ ${relic.def.name.toUpperCase()} — logged`, clampLabelX(pos.x), clampLabelY(pos.y - 16));
    }
  } else {
    // A faint anomaly glint on the sensors: something is out there.
    ctx.globalAlpha = 0.35 + 0.4 * pulse;
    ctx.strokeStyle = COLORS.cyan;
    ctx.lineWidth = 1.5;
    const size = 7 + 3 * pulse;
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y - size);
    ctx.lineTo(pos.x + size, pos.y);
    ctx.lineTo(pos.x, pos.y + size);
    ctx.lineTo(pos.x - size, pos.y);
    ctx.closePath();
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.cyan;
    if (!labelOccluded(clampLabelX(pos.x), pos.y + 20)) {
      ctx.fillText('? anomaly signal', clampLabelX(pos.x), clampLabelY(pos.y + 20));
    }
  }
}

function drawRocks(ctx, camera, world) {
  ctx.fillStyle = '#8a7f74';
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  for (const rock of world.rocks) {
    const pos = toScreen(camera, rock.x, rock.y);
    if (pos.x < -30 || pos.x > VIEW.width + 30 || pos.y < -30 || pos.y > VIEW.height + 30) continue;
    const size = rock.size * camera.zoom;
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(rock.rot);
    ctx.beginPath();
    ctx.moveTo(-size, -size * 0.6);
    ctx.lineTo(size * 0.7, -size);
    ctx.lineTo(size, size * 0.5);
    ctx.lineTo(-size * 0.4, size);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    if (rock.ore > 0) {
      ctx.fillStyle = COLORS.amber;
      ctx.font = '10px ui-monospace, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('◈', pos.x, pos.y - size - 4);
      ctx.fillStyle = '#8a7f74';
    }
  }
}

function drawShip(ctx, camera, ship, thrusting, time) {
  // Drift trail.
  if (ship.trail.length > 1) {
    ctx.strokeStyle = 'rgba(111, 216, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < ship.trail.length; i += 1) {
      const p = toScreen(camera, ship.trail[i].x, ship.trail[i].y);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
  const pos = toScreen(camera, ship.x, ship.y);
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(ship.angle);
  // Engine flame, flickering with time.
  if (thrusting) {
    const flame = 16 + 7 * Math.sin(time * 31) + 4 * Math.sin(time * 57);
    const grad = ctx.createLinearGradient(-12, 0, -12 - flame, 0);
    grad.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    grad.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - flame, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a long survey dart with swept wings.
  ctx.fillStyle = '#dfe9ff';
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-16, -4);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-16, 4);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2b6cb0';
  ctx.beginPath();
  ctx.arc(6, 0, 3.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ff5e4d';
  ctx.fillRect(-16, -2, 3, 4);
  ctx.restore();

  // Mining beam.
  if (ship.mining) {
    const target = ship.mining.ref;
    const tp = toScreen(camera, target.x, target.y);
    ctx.strokeStyle = `rgba(255, 200, 87, ${0.5 + 0.3 * Math.sin(time * 9)})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    ctx.lineTo(tp.x, tp.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = COLORS.amber;
    ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`MINING… ${Math.round((ship.miningSeconds / 2.2) * 100)}%`, pos.x, pos.y + 30);
  }
}

function drawScanPulse(ctx, camera, scanner) {
  if (scanner.pulseAge >= SCAN.pulseSeconds) return;
  const pos = toScreen(camera, scanner.pulseX, scanner.pulseY);
  const progress = scanner.pulseAge / SCAN.pulseSeconds;
  const radius = progress * SCAN.range * camera.zoom;
  ctx.strokeStyle = `rgba(111, 216, 255, ${0.9 * (1 - progress)})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, radius, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = `rgba(111, 216, 255, ${0.4 * (1 - progress)})`;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, radius * 0.6, 0, TAU);
  ctx.stroke();
}

function drawNavTarget(ctx, camera, navTarget) {
  if (!navTarget) return;
  ctx.strokeStyle = COLORS.amber;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(navTarget.x, navTarget.y, 10, 0, TAU);
  ctx.moveTo(navTarget.x - 16, navTarget.y);
  ctx.lineTo(navTarget.x + 16, navTarget.y);
  ctx.moveTo(navTarget.x, navTarget.y - 16);
  ctx.lineTo(navTarget.x, navTarget.y + 16);
  ctx.stroke();
}

function drawMinimap(ctx, game) {
  const size = 190;
  const x0 = 14;
  const y0 = VIEW.height - size - 46;
  const scale = size / 4200;
  ctx.fillStyle = 'rgba(6, 12, 26, 0.78)';
  ctx.strokeStyle = COLORS.panelLine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.rect(x0, y0, size, size);
  ctx.fill();
  ctx.stroke();
  const dot = (wx, wy, color, radius) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x0 + size / 2 + wx * scale, y0 + size / 2 + wy * scale, radius, 0, TAU);
    ctx.fill();
  };
  dot(0, 0, '#ffb347', 4);
  for (const planet of game.world.planets) {
    dot(planet.x, planet.y, planet.surveyed ? COLORS.good : '#9fb4d8', planet.surveyed ? 4 : 3);
  }
  for (const relic of game.world.relics) {
    if (!relic.found) dot(relic.x, relic.y, COLORS.cyan, 2);
  }
  dot(game.world.station.x, game.world.station.y, COLORS.amber, 3);
  dot(game.ship.x, game.ship.y, '#ffffff', 3.5);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.strokeRect(x0 + size / 2 - 14, y0 + size / 2 - 14, 28, 28);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '10px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('SYSTEM MAP', x0 + 4, y0 + 12);
}

export function drawGame(ctx, game, time) {
  const camera = makeCamera(game.ship, 0.5);
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawBackdrop(ctx, camera, game.world, time);
  // Orbit paths.
  ctx.strokeStyle = 'rgba(160, 190, 255, 0.13)';
  ctx.lineWidth = 1;
  for (const planet of game.world.planets) {
    const centre = toScreen(camera, 0, 0);
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, planet.def.orbit * camera.zoom, 0, TAU);
    ctx.stroke();
  }
  drawStar(ctx, camera, game.world);
  drawRocks(ctx, camera, game.world);
  for (const planet of game.world.planets) drawPlanet(ctx, camera, planet, time);
  drawStation(ctx, camera, game.world.station, time);
  for (const relic of game.world.relics) drawRelic(ctx, camera, relic, time);
  drawScanPulse(ctx, camera, game.scanner);
  drawShip(ctx, camera, game.ship, game.thrusting, time);
  if (game.navScreen) drawNavTarget(ctx, camera, game.navScreen);
  drawMinimap(ctx, game);
}

// ---- DOM panels ----

function setBar(fill, text, value, max, unit) {
  if (!fill || !text) return;
  fill.style.width = `${Math.max(0, Math.min(100, (value / max) * 100))}%`;
  text.textContent = `${Math.ceil(value)}${unit}`;
}

export function syncHud(dom, game) {
  if (!dom) return;
  setBar(dom.fuelFill, dom.fuelText, game.ship.fuel, 100, '');
  setBar(dom.hullFill, dom.hullText, game.ship.hull, 100, '');
  if (dom.fuelFill) {
    dom.fuelFill.style.background = game.ship.fuel < 25 ? COLORS.danger : COLORS.amber;
  }
  if (dom.credits) dom.credits.textContent = `${game.credits} cr`;
  if (dom.ore) dom.ore.textContent = `${game.ship.ore} ore`;
  if (dom.clock) {
    const left = Math.max(0, MISSION_SECONDS - game.elapsed);
    dom.clock.textContent = `FLARE IN ${formatCountdown(left)}`;
    dom.clock.style.color = left < 120 ? COLORS.danger : COLORS.ink;
  }
  if (dom.survey) dom.survey.textContent = `${surveyedCount(game.world)}/6 planets`;
  if (dom.relics) dom.relics.textContent = `${foundRelicCount(game.world)}/3 relics`;
  if (dom.objectives) {
    const s = surveyedCount(game.world);
    const r = foundRelicCount(game.world);
    dom.objectives.innerHTML =
      `<li class="${s === 6 ? 'done' : ''}">Survey all 6 planets — ${s}/6</li>` +
      `<li class="${r === 3 ? 'done' : ''}">Log all 3 relics — ${r}/3</li>` +
      `<li class="${game.ship.fuel > 20 ? 'done' : ''}">Keep fuel above 20</li>` +
      `<li>Return to Beacon Kestrel to sell ore</li>`;
  }
  if (dom.logList && dom.lastLogLength !== game.log.length) {
    dom.lastLogLength = game.log.length;
    dom.logList.innerHTML = game.log
      .slice(0, 8)
      .map((entry) => `<li><span class="log-time">${entry.time}</span> ${entry.text}</li>`)
      .join('');
  }
  if (dom.banner) {
    if (game.banner && game.bannerAge < 3.5) {
      dom.banner.textContent = game.banner;
      dom.banner.classList.add('show');
    } else {
      dom.banner.classList.remove('show');
    }
  }
  if (dom.overlayTitle) dom.overlayTitle.classList.toggle('hidden', game.state !== 'title');
  if (dom.overlayEnd) dom.overlayEnd.classList.toggle('hidden', game.state !== 'over');
  if (dom.endReport && game.state === 'over' && !dom.reportWritten) {
    dom.reportWritten = true;
    dom.endReport.innerHTML = game.endReportHtml;
  }
  if (dom.endTitle) {
    dom.endTitle.textContent = game.victory ? 'SURVEY COMPLETE' : 'MISSION REPORT';
  }
}
