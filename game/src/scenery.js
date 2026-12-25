// scenery.js — painting the vale: dawn sky, the tilted Skyring, mountain
// silhouettes, salt ground, the light road, towns, beacon towers and every
// rock, crystal and cactus the courier can ride past.

import { BEACONS, TOWNS, ROAD, SCENERY, SHARDS, HOUSES, VILLAGERS, npcPosition, zoneAt } from "./world.js";

// Neighbouring tones stay close together: wide jumps between cells read
// as a checkerboard in the foreground instead of sunlit ground.
const ZONE_GROUND = {
  salt: ["#eadbb8", "#e8d8b4", "#ecdcba"],
  canyon: ["#dba671", "#d8a26c", "#dea977"],
  lake: ["#bcdeda", "#badbd7", "#bee0da"],
  crystal: ["#cfc4e8", "#c6b9e2", "#d8cdee"],
  dune: ["#ecc98d", "#e8c383", "#f0d198"],
  farm: ["#b9cf8e", "#b0c785", "#c2d696"],
};

// Dusk counterparts of the ground palette: before any beacon burns the vale
// is cold blue-grey; each lit beacon warms the ground toward ZONE_GROUND.
const ZONE_GROUND_DUSK = {
  salt: ["#cfc09c", "#cbbc96", "#d3c4a2"],
  canyon: ["#a98a76", "#a1816e", "#b2917d"],
  lake: ["#a8c8cc", "#a4c4c8", "#accdd0"],
  crystal: ["#a49dbd", "#9c95b4", "#aca5c4"],
  dune: ["#bda888", "#b5a07f", "#c5b090"],
  farm: ["#a4bc84", "#9cb47c", "#aec48c"],
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth01 = (v) => { const t = clamp01(v); return t * t * (3 - 2 * t); };
const HEX_RGB = new Map();
function rgb(hex) {
  let c = HEX_RGB.get(hex);
  if (!c) {
    c = hex.startsWith("rgb")
      ? hex.match(/\d+/g).slice(0, 3).map(Number)
      : [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    HEX_RGB.set(hex, c);
  }
  return c;
}
function rgbaOf(color, alpha) {
  const [r, g, b] = rgb(color);
  return `rgba(${r},${g},${b},${alpha})`;
}
function mixHex(a, b, t) {
  const A = rgb(a), B = rgb(b);
  return `rgb(${Math.round(lerp(A[0], B[0], t))},${Math.round(lerp(A[1], B[1], t))},${Math.round(lerp(A[2], B[2], t))})`;
}
// One sun for the whole vale: upper-left. Lit faces lean warm-white,
// shaded faces fall toward dusk violet, and every shadow() falls right.
// shade() + ball() give flat canvas shapes real volume without an engine.
const SHADE_CACHE = new Map();
const shade = (c, f) => {
  const key = c + f;
  if (!SHADE_CACHE.has(key)) SHADE_CACHE.set(key, mixHex(c, f > 0 ? "#fff2d8" : "#20162e", Math.abs(f)));
  return SHADE_CACHE.get(key);
};
function ball(ctx, x, y, r, color) {
  const layers = r < 7 ? [[0, 0, 1, -0.08], [-0.3, -0.34, 0.55, 0.24]]
    : [[0.14, 0.16, 1, -0.3], [0, 0, 0.94, 0], [-0.3, -0.34, 0.58, 0.2], [-0.44, -0.5, 0.27, 0.4]];
  for (const [dx, dy, rr, f] of layers) {
    ctx.fillStyle = shade(color, f);
    ctx.beginPath(); ctx.arc(x + dx * r, y + dy * r, rr * r, 0, Math.PI * 2); ctx.fill();
  }
}
// state.dawn is the eased visual progress (main.js); fall back to the raw
// fraction for staged shots / older state shapes.
const dawnOf = (state) => clamp01(state?.dawn ?? (state ? state.litCount / BEACONS.length : 0));

let paletteCache = null, paletteWarm = -1;
function groundPalettes(warm) {
  if (paletteCache && Math.abs(warm - paletteWarm) < 0.002) return paletteCache;
  const out = {};
  for (const zone in ZONE_GROUND) {
    out[zone] = ZONE_GROUND[zone].map((c, i) => mixHex(ZONE_GROUND_DUSK[zone][i], c, warm));
  }
  paletteCache = out; paletteWarm = warm;
  return out;
}

function polygon(ctx, points, fill) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function drawSky(ctx, view, camera, state, time) {
  // Continuous dawn: every beacon brightens the sky a visible step, no
  // threshold jump at 5/7. state.dawn eases in main.js, so lighting a
  // beacon plays as a few seconds of sunrise.
  const dawn = smooth01(dawnOf(state));
  const sky = ctx.createLinearGradient(0, 0, 0, view.horizon * 1.25);
  sky.addColorStop(0, mixHex("#3d548f", "#5b91cf", dawn));
  sky.addColorStop(0.45, mixHex("#9298c8", "#aecbea", dawn));
  sky.addColorStop(0.8, mixHex("#eeb088", "#ffd08d", dawn));
  sky.addColorStop(1, mixHex("#ffd4a0", "#fff0c8", dawn));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, view.w, view.horizon + 2);

  // Stars fade as the beacons wake the dawn.
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  for (let i = 0; i < 90; i++) {
    const sx = ((i * 173.3 - camera.heading * 260) % view.w + view.w) % view.w;
    const sy = (i * 97.7) % (view.horizon * 0.62);
    ctx.globalAlpha = (1 - smooth01(dawn / 0.78)) * (0.25 + ((i * 37) % 10) / 14);
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;

  // The sun sits low in the east; the whole vale is lit from the side.
  const sunX = view.w * 0.78 - Math.sin(camera.heading) * view.w * 0.22;
  const sunY = view.horizon - view.h * lerp(0.02, 0.20, dawn);
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, view.h * 0.42);
  glow.addColorStop(0, "rgba(255,236,190,0.95)");
  glow.addColorStop(0.18, "rgba(255,205,140,0.55)");
  glow.addColorStop(1, "rgba(255,190,120,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, view.w, view.horizon + 2);
  ctx.beginPath();
  ctx.arc(sunX, sunY, view.h * 0.045, 0, Math.PI * 2);
  ctx.fillStyle = "#fff3d0";
  ctx.fill();

  drawSkyring(ctx, view, camera, state, time);
  // Three receding layers, each paler and lower than the last, so the
  // eye walks sky -> far peaks -> near ridge -> low foggy hills -> plain
  // instead of hitting one straight cut where mountains meet sand.
  // Colours warm with dawn along with everything else.
  drawMountains(ctx, view, camera, 0.32,
    mixHex("#7d7aa6", "#93a7c9", dawn), 0.11, 0.55);
  drawMountains(ctx, view, camera, 0.55,
    mixHex("#5d5a84", "#6d7ea6", dawn), 0.075, 0.72);
  drawMountains(ctx, view, camera, 0.8,
    mixHex("#8a7d78", "#c2a37e", dawn), 0.034, 0.38);
  drawClouds(ctx, view, camera, time);
  drawBirds(ctx, view, camera, time);
  // Fog band straddling the horizon: transparent above, densest right
  // at the mountain feet, melting into the plain below. Its colour is
  // the dawn sky's own horizon tone, so ground and sky share one air.
  const fog = mixHex("#c7a58e", "#ffdfae", dawn);
  const haze = ctx.createLinearGradient(0, view.horizon - view.h * 0.17, 0, view.horizon + view.h * 0.11);
  haze.addColorStop(0, rgbaOf(fog, 0));
  haze.addColorStop(0.62, rgbaOf(fog, lerp(0.34, 0.52, dawn).toFixed(3)));
  haze.addColorStop(1, rgbaOf(fog, 0));
  ctx.fillStyle = haze;
  ctx.fillRect(0, view.horizon - view.h * 0.17, view.w, view.h * 0.28);
}

function drawBirds(ctx, view, camera, time) {
  ctx.strokeStyle = "rgba(38,42,72,0.72)";
  ctx.lineWidth = 2; ctx.lineCap = "round";
  for (let i = 0; i < 11; i++) {
    const x = ((i*263 - camera.heading*560 + time*(14+i%3*5)) % (view.w+240) + view.w+240) % (view.w+240) - 120;
    const y = view.horizon*0.34 + (i*47)%(view.horizon*0.34) + Math.sin(time*1.7+i)*4;
    const w = 9 + (i%4)*2.4, flap = Math.sin(time*7+i*1.9)*w*0.42;
    ctx.beginPath();
    ctx.moveTo(x-w, y-flap); ctx.quadraticCurveTo(x-w*0.35, y+w*0.22, x, y);
    ctx.quadraticCurveTo(x+w*0.35, y+w*0.22, x+w, y-flap);
    ctx.stroke();
  }
}

// The Skyring: a colossal tilted ring hanging over the north of the vale.
// It is the landmark every screenshot is judged against, so it stays huge,
// bright-rimmed and readable even shrunk to a contact sheet.
// Shared ring pose so beacon beams can aim at the same ring the sky draws.
function skyringPose(view, camera) {
  return {
    cx: view.w * 0.56 - Math.sin(camera.heading) * view.w * 0.30,
    cy: view.h * 0.13,
    rx: view.w * 0.53,
    ry: view.h * 0.35,
    start: Math.PI * 0.08,
    sweep: Math.PI * 1.64,
  };
}

function drawSkyring(ctx, view, camera, state, time) {
  const { cx, cy, rx, ry } = skyringPose(view, camera);
  const lit = dawnOf(state);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.32);
  for (const [width, style] of [
    [26, "rgba(70,76,120,0.55)"],
    [15, "#8d93b8"],
    [7, mixHex("#c9cede", "#ffe9a8", smooth01(lit))],
    [2.5, "#ffffff"],
  ]) {
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, Math.PI * 0.08, Math.PI * 1.72);
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  // Seven segments, one per beacon: a lit beacon's slice of the ring burns
  // in that beacon's hue, so progress reads from any screenshot.
  const ring = skyringPose(view, camera);
  const step = ring.sweep / BEACONS.length;
  ctx.lineCap = "round";
  BEACONS.forEach((beacon, i) => {
    if (!state.lit[i]) return;
    const age = time - (state.litAt?.[i] ?? -Infinity);
    const pulse = age >= 0 ? Math.max(0, 1 - age / 0.85) : 0;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, ring.start + i * step + 0.025, ring.start + (i + 1) * step - 0.025);
    ctx.strokeStyle = beacon.hue;
    ctx.globalAlpha = 0.22 + pulse * 0.30;
    ctx.lineWidth = 13 + pulse * 14;
    ctx.stroke();
    ctx.globalAlpha = 0.94;
    ctx.lineWidth = 7 + pulse * 3;
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
  // Shards of the ring drift along its rim, catching the light.
  for (let i = 0; i < 14; i++) {
    const a = Math.PI * 0.15 + (i / 14) * Math.PI * 1.5 + Math.sin(time * 0.3 + i) * 0.012;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + time * 0.15);
    ctx.fillStyle = state.lit[Math.min(6, Math.floor(i / 2))] ? BEACONS[Math.min(6, Math.floor(i / 2))].hue : "#aeb6d4";
    ctx.fillRect(-7, -3, 14, 6);
    ctx.restore();
  }
  ctx.restore();
}

function drawMountains(ctx, view, camera, parallax, color, heightShare, alpha = 0.82) {
  ctx.beginPath();
  ctx.moveTo(0, view.horizon + 2);
  const steps = 26;
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * view.w;
    const wave = Math.sin(i * 1.7 + camera.heading * 9 * parallax) * 0.5
      + Math.sin(i * 0.63 + camera.heading * 4 * parallax) * 0.5;
    const y = view.horizon - view.h * heightShare * (0.55 + Math.abs(wave) * 0.8);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(view.w, view.horizon + 2);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawClouds(ctx, view, camera, time) {
  ctx.fillStyle = "rgba(255,235,220,0.18)";
  for (let i = 0; i < 9; i++) {
    const x = ((i * 311 - camera.heading * 420 + time * 6) % (view.w + 360) + view.w + 360) % (view.w + 360) - 180;
    const y = 36 + (i * 53) % (view.horizon * 0.5);
    const w = 62 + (i % 4) * 34;
    ctx.beginPath();
    ctx.ellipse(x, y, w, w * 0.16, 0, 0, Math.PI * 2);
    ctx.ellipse(x + w * 0.4, y + 5, w * 0.6, w * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawGround(ctx, view, camera, player, state, time = 0) {
  const cell = 150;
  const radius = 3700;
  const base = ctx.createLinearGradient(0, view.horizon, 0, view.h);
  const warm = smooth01(dawnOf(state));
  const fog = mixHex("#c7a58e", "#ffdfae", warm);
  // The far plain starts life already half fog, so there is no tonal
  // step at the horizon for the eye to catch on.
  base.addColorStop(0, mixHex(mixHex("#b3a894", "#e6cf9f", warm), fog, 0.75));
  base.addColorStop(0.35, mixHex("#a2937c", "#d9bd8a", warm));
  base.addColorStop(1, mixHex("#8f8272", "#c9a86f", warm));
  ctx.fillStyle = base;
  ctx.fillRect(0, view.horizon, view.w, view.h - view.horizon);
  // Distant mesas on the horizon line, so the far plain is never empty.
  for (let i = 0; i < 11; i++) {
    const mx = ((i * 197 - camera.heading * 520) % (view.w + 320) + view.w + 320) % (view.w + 320) - 160;
    const mw = 90 + (i % 4) * 55;
    const mh = 10 + ((i * 37) % 23);
    // Mesas sit IN the fog: low alpha, fog-warmed, feet below the line.
    polygon(ctx, [
      { x: mx - mw / 2, y: view.horizon + 9 }, { x: mx - mw * 0.32, y: view.horizon - mh },
      { x: mx + mw * 0.34, y: view.horizon - mh }, { x: mx + mw / 2, y: view.horizon + 9 },
    ], rgbaOf(mixHex(i % 2 ? "#a86e46" : "#96603e", fog, 0.58), 0.27));
  }

  const cells = [];
  const startX = Math.floor((player.x - radius) / cell) * cell;
  const startZ = Math.floor((player.z - radius) / cell) * cell;
  for (let gx = startX; gx < player.x + radius; gx += cell) {
    for (let gz = startZ; gz < player.z + radius; gz += cell) {
      const cx = gx + cell / 2;
      const cz = gz + cell / 2;
      const dist = Math.hypot(cx - camera.x, cz - camera.z);
      if (dist > radius) continue;
      const corners = [
        camera.projectGround(gx, gz, view),
        camera.projectGround(gx + cell, gz, view),
        camera.projectGround(gx + cell, gz + cell, view),
        camera.projectGround(gx, gz + cell, view),
      ];
      if (corners.every((p) => p.y < view.horizon - 4)) continue;
      if (corners.every((p) => p.x < -80) || corners.every((p) => p.x > view.w + 80)) continue;
      const tone = Math.abs(Math.sin(gx * 12.9898 + gz * 78.233) * 43758.5453) % 1;
      cells.push({ corners, zone: zoneAt(cx, cz), tone, depth: dist });
    }
  }
  cells.sort((a, b) => b.depth - a.depth);
  for (const item of cells) {
    const palette = groundPalettes(warm)[item.zone];
    // Aerial perspective: far cells dissolve toward the fog colour, so
    // the checkerboard plain never ends in a hard distant edge.
    const fogT = smooth01((item.depth - 900) / 3200) * 0.62;
    polygon(ctx, item.corners,
      fogT > 0.01 ? mixHex(palette[Math.floor(item.tone * 3) % 3], fog, fogT)
        : palette[Math.floor(item.tone * 3) % 3]);
    if (item.zone === "lake" && item.tone > 0.66) {
      // Sparse faint glints, not a tiled grid over the whole lake.
      ctx.strokeStyle = "rgba(255,255,255,0.16)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(item.corners[0].x, item.corners[0].y);
      ctx.lineTo(item.corners[2].x, item.corners[2].y);
      ctx.stroke();
    }
  }
  // Distant tree/rock silhouettes scattered through the horizon band,
  // parallaxing with heading, so the far plain has a middle layer.
  for (let i = 0; i < 54; i++) {
    const sx = ((i * 331 - camera.heading * 900) % (view.w + 240) + view.w + 240) % (view.w + 240) - 120;
    const sy = view.horizon + 6 + ((i * 37) % 88);
    const ss = 0.3 + (sy - view.horizon) / 60;
    ctx.fillStyle = `rgba(96,104,84,${0.1 + ss * 0.16})`;
    if (i % 3 === 0) {
      ctx.beginPath();
      ctx.ellipse(sx, sy, 13 * ss, 5 * ss, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(sx, sy - 9 * ss, 8 * ss, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(sx - 1.4 * ss, sy - 9 * ss, 2.8 * ss, 9 * ss);
    }
  }
  drawRoad(ctx, view, camera, player, time);
  drawGroundDetail(ctx, view, camera, player);
  // Fog pooling across the horizon, over mountain feet and far plain
  // alike: densest at the line itself, gone a quarter-screen below it.
  const pool = ctx.createLinearGradient(0, view.horizon - view.h * 0.07, 0, view.horizon + view.h * 0.27);
  pool.addColorStop(0, rgbaOf(fog, 0));
  pool.addColorStop(0.21, rgbaOf(fog, lerp(0.46, 0.60, warm).toFixed(3)));
  pool.addColorStop(0.55, rgbaOf(fog, lerp(0.16, 0.24, warm).toFixed(3)));
  pool.addColorStop(1, rgbaOf(fog, 0));
  ctx.fillStyle = pool;
  ctx.fillRect(0, view.horizon - view.h * 0.07, view.w, view.h * 0.34);
}

// Foreground texture: deterministic tufts, pebbles, flower dots and worn
// earth patches scattered on a jittered grid, so the ground nearest the
// camera is never a flat checkerboard of empty cells. Points are hashed
// from their grid cell, so the same patch of vale always looks the same.
function drawGroundDetail(ctx, view, camera, player) {
  const step = 140;
  const radius = 1850;
  const items = [];
  const startX = Math.floor((player.x - radius) / step) * step;
  const startZ = Math.floor((player.z - radius) / step) * step;
  for (let gx = startX; gx < player.x + radius; gx += step) {
    for (let gz = startZ; gz < player.z + radius; gz += step) {
      const hash = Math.abs(Math.sin(gx * 12.9898 + gz * 78.233) * 43758.5453) % 1;
      const hash2 = Math.abs(Math.sin(gx * 26.651 + gz * 41.317) * 28001.8384) % 1;
      const x = gx + hash * step;
      const z = gz + hash2 * step;
      if (Math.hypot(x - player.x, z - player.z) > radius) continue;
      const p = camera.project(x, 0, z, view);
      if (!p || p.x < -60 || p.x > view.w + 60 || p.y < view.horizon + 4) continue;
      items.push({ p, hash, hash2, zone: zoneAt(x, z) });
    }
  }
  items.sort((a, b) => b.p.depth - a.p.depth);
  for (const { p, hash, hash2, zone } of items) {
    const s = Math.min(2.6, p.scale);
    if (hash < 0.34) {
      // Worn earth patch: a soft flat ellipse hugging the ground.
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, (20 + hash2 * 22) * s, (4.5 + hash2 * 5) * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = zone === "farm" ? "rgba(120,150,80,0.26)" : "rgba(180,140,90,0.24)";
      ctx.fill();
    } else if (hash < 0.68 && zone !== "lake") {
      // Grass tuft: five blades fanning from one root.
      ctx.strokeStyle = zone === "canyon" || zone === "dune" ? "#a8a05c" : "#6d9a52";
      ctx.lineWidth = Math.max(1.2, 2.4 * s);
      ctx.lineCap = "round";
      for (let b = -2; b <= 2; b++) {
        ctx.beginPath();
        ctx.moveTo(p.x + b * 3.4 * s, p.y);
        ctx.quadraticCurveTo(
          p.x + b * 5.5 * s, p.y - 11 * s,
          p.x + (b * 8 + (hash2 - 0.5) * 7) * s, p.y - (17 + Math.abs(b) * -2.5 + hash2 * 6) * s,
        );
        ctx.stroke();
      }
      if (hash2 > 0.72) {
        // A few flower dots in the tuft.
        ctx.fillStyle = hash2 > 0.88 ? "#f2a7c3" : "#ffd166";
        for (const [fx, fy] of [[-7, -15], [2, -20], [9, -13]]) {
          ctx.beginPath();
          ctx.arc(p.x + fx * s, p.y + fy * s, Math.max(1.1, 2.6 * s), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else {
      // Pebble cluster with a sunlit top edge.
      for (const [ox, r] of [[-9, 6.5], [1, 8.5], [10, 5.5]]) {
        ctx.beginPath();
        ctx.ellipse(p.x + ox * s, p.y - r * 0.32 * s, r * s, r * 0.62 * s, 0, 0, Math.PI * 2);
        ctx.fillStyle = zone === "crystal" ? "#a99cc4" : "#b49b78";
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(p.x + (ox - 1.5) * s, p.y - r * 0.62 * s, r * 0.55 * s, r * 0.3 * s, -0.3, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,238,205,0.75)";
        ctx.fill();
      }
    }
  }
}

// The light road is drawn as a ribbon of glowing quads, segment by segment,
// so it bends over the ground plane toward the next landmark.
function drawRoad(ctx, view, camera, player, time = 0) {
  const points = [];
  for (let i = 0; i < ROAD.length - 1; i++) {
    const [ax, az] = ROAD[i];
    const [bx, bz] = ROAD[i + 1];
    const steps = Math.max(2, Math.round(Math.hypot(bx - ax, bz - az) / 130));
    for (let s = 0; s < steps; s++) {
      points.push([ax + ((bx - ax) * s) / steps, az + ((bz - az) * s) / steps]);
    }
  }
  const quads = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, az] = points[i];
    const [bx, bz] = points[i + 1];
    if (Math.hypot(ax - player.x, az - player.z) > 2600) continue;
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz) || 1;
    const nx = (-dz / len) * 36;
    const nz = (dx / len) * 36;
    const corners = [
      camera.projectGround(ax - nx, az - nz, view),
      camera.projectGround(ax + nx, az + nz, view),
      camera.projectGround(bx + nx, bz + nz, view),
      camera.projectGround(bx - nx, bz - nz, view),
    ];
    quads.push({ corners, depth: Math.hypot(ax - camera.x, az - camera.z), lake: zoneAt((ax+bx)/2,(az+bz)/2)==='lake', idx: i, a:[ax,az], b:[bx,bz], n:[nx,nz] });
  }
  quads.sort((a, b) => b.depth - a.depth);
  const inset = (quad, t) => quad.corners.map((p, i) => ({
    x: p.x + (quad.corners[(i + 2) % 4].x - p.x) * t,
    y: p.y + (quad.corners[(i + 2) % 4].y - p.y) * t,
  }));
  for (const quad of quads) {
    if (quad.lake) {
      // Wooden bridge: raised plank deck, rails and posts over the water
      // instead of a glowing ribbon painted on the lake surface.
      const deck = [[quad.a[0]-quad.n[0],quad.a[1]-quad.n[1]],[quad.a[0]+quad.n[0],quad.a[1]+quad.n[1]],
        [quad.b[0]+quad.n[0],quad.b[1]+quad.n[1]],[quad.b[0]-quad.n[0],quad.b[1]-quad.n[1]]]
        .map(([x,z]) => camera.project(x, 16, z, view));
      if (deck.every(Boolean)) {
        polygon(ctx, deck, quad.idx % 2 ? "#9a6b42" : "#a8764c");
        polygon(ctx, inset({corners: deck}, 0.18), quad.idx % 2 ? "#b08254" : "#a8764c");
        ctx.strokeStyle = "#6e4a2c"; ctx.lineWidth = 3; ctx.lineCap = "round";
        for (const [i,j] of [[0,3],[1,2]]) {
          ctx.beginPath(); ctx.moveTo(deck[i].x, deck[i].y - 14); ctx.lineTo(deck[j].x, deck[j].y - 14); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(deck[i].x, deck[i].y); ctx.lineTo(deck[i].x, deck[i].y - 14); ctx.stroke();
        }
      }
      continue;
    }
    // Continuous ribbon: width-only insets, never lengthwise, so slabs
    // and the glow core meet the next quad with no seam or gap.
    const strip = (w0, w1) => {
      const [a, b, c, d] = quad.corners;
      const at = (p, q, t) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
      return [at(a, b, w0), at(a, b, w1), at(d, c, w1), at(d, c, w0)];
    };
    polygon(ctx, quad.corners, "rgba(146,110,72,0.85)"); // worn dirt edge
    polygon(ctx, strip(0.08, 0.92), quad.idx % 2 ? "#cda671" : "#c69f66"); // dirt bed
    if (quad.idx % 2 === 0) polygon(ctx, strip(0.22, 0.78), "#d8bd8e"); // stone slab
    polygon(ctx, strip(0.42, 0.58), "rgba(255,240,200,0.55)"); // light-road glow core
  }
  // Lantern posts along the road: tapered post (lit edge, shaded side),
  // faceted lantern box and its halo, pulsing toward the target.
  for (let i = 0; i < points.length; i += 2) {
    let [ax, az] = points[i];
    if (Math.hypot(ax-player.x, az-player.z) > 1900 || zoneAt(ax, az) === "lake") continue;
    const [nx2, nz2] = points[Math.min(i + 1, points.length - 1)];
    const [px2, pz2] = points[Math.max(i - 1, 0)];
    const dl = Math.hypot(nx2 - px2, nz2 - pz2) || 1;
    const side = (i / 2) % 2 ? 40 : -40; // posts stand at the road edge
    ax += (-(nz2 - pz2) / dl) * side;
    az += ((nx2 - px2) / dl) * side;
    const p = camera.project(ax, 108, az, view);
    const foot = camera.project(ax, 0, az, view);
    if (!p || !foot) continue;
    const r = Math.max(1.2, 7 * p.scale);
    shadow(ctx, foot, 13 * p.scale);
    polygon(ctx, [{ x: foot.x - 3.4 * p.scale, y: foot.y }, { x: p.x - 1.6 * p.scale, y: p.y },
      { x: p.x + 1.6 * p.scale, y: p.y }, { x: foot.x + 3.4 * p.scale, y: foot.y }], shade("#5d4630", -0.18));
    polygon(ctx, [{ x: foot.x - 3.4 * p.scale, y: foot.y }, { x: p.x - 1.6 * p.scale, y: p.y },
      { x: p.x - 0.2 * p.scale, y: p.y }, { x: foot.x - 0.8 * p.scale, y: foot.y }], shade("#5d4630", 0.32));
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.4);
    const pulse = 0.55 + 0.45 * Math.sin(time * 2.6 - i * 0.55);
    g.addColorStop(0, `rgba(255,240,200,${0.55 + pulse * 0.4})`); g.addColorStop(1, "rgba(255,214,140,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.4, 0, Math.PI * 2); ctx.fill();
    polygon(ctx, [{ x: p.x - r * 0.72, y: p.y - r * 0.85 }, { x: p.x, y: p.y - r * 0.85 },
      { x: p.x, y: p.y + r * 0.85 }, { x: p.x - r * 0.72, y: p.y + r * 0.85 }], "#ffe9b0");
    polygon(ctx, [{ x: p.x, y: p.y - r * 0.85 }, { x: p.x + r * 0.72, y: p.y - r * 0.6 },
      { x: p.x + r * 0.72, y: p.y + r * 0.6 }, { x: p.x, y: p.y + r * 0.85 }], shade("#e8b96a", -0.2));
    polygon(ctx, [{ x: p.x - r * 0.95, y: p.y - r * 0.85 }, { x: p.x + r * 0.95, y: p.y - r * 0.85 },
      { x: p.x + r * 0.5, y: p.y - r * 1.35 }, { x: p.x - r * 0.5, y: p.y - r * 1.35 }], shade("#5d4630", 0.1));
  }

}

// ---- Solid things: scenery, houses, beacon towers, shards ----
// All of them are collected, sorted far-to-near and painted in one pass so
// a crystal can stand in front of a house and a house in front of a tower.


// Signposts paint in the world-object pass, over houses: in the ground
// pass the boards were half-buried behind roofs and unreadable in shots.
function drawSignposts(ctx, view, camera, player) {
  const placed = []; // screen-space dedupe: boards never stack
  const points = [];
  for (let i = 0; i < ROAD.length - 1; i++) {
    const [ax, az] = ROAD[i];
    const [bx, bz] = ROAD[i + 1];
    const steps = Math.max(2, Math.round(Math.hypot(bx - ax, bz - az) / 130));
    for (let k = 0; k < steps; k++) {
      points.push([ax + ((bx - ax) * k) / steps, az + ((bz - az) * k) / steps]);
    }
  }
  // Route signposts: every few road points a wooden board names the
  // next landmark ahead with an arrow, so guidance lives in the world
  // instead of only in the HUD. Screen-space arrow flips with heading.
  for (let i = 1; i < points.length - 4; i += 4) {
    const [ax, az] = points[i];
    if (Math.hypot(ax - player.x, az - player.z) > 1800 || zoneAt(ax, az) === "lake") continue;
    const [bx, bz] = points[i + 4];
    const dl = Math.hypot(bx - ax, bz - az) || 1;
    const sx = ax + (-(bz - az) / dl) * 58, sz = az + ((bx - ax) / dl) * 58;
    const ahead = [...BEACONS, ...TOWNS]
      .sort((a, b) => Math.hypot(a.x - bx, a.z - bz) - Math.hypot(b.x - bx, b.z - bz))[0];
    const label = ahead.name.replace(" Beacon", "");
    const foot = camera.project(sx, 0, sz, view);
    const top = camera.project(sx, 78, sz, view);
    const next = camera.project(bx, 0, bz, view);
    if (!foot || !top || foot.depth < 520) continue;
    if (placed.some((q) => Math.abs(q.x - top.x) < 260 && Math.abs(q.y - top.y) < 44)) continue;
    placed.push(top);
    const sc = Math.max(0.4, Math.min(1.3, top.scale * 1.7));
    const dir = next && next.x < top.x ? -1 : 1;
    shadow(ctx, foot, 15 * sc);
    ctx.fillStyle = "#5d4630";
    ctx.fillRect(top.x - 3 * sc, top.y, 6 * sc, foot.y - top.y);
    ctx.font = `700 ${Math.round(16 * sc)}px Georgia, serif`;
    const bw = ctx.measureText(label).width + 44 * sc;
    const x0 = top.x - bw / 2, x1 = top.x + bw / 2;
    polygon(ctx, [{x:x0,y:top.y-17*sc},{x:x1,y:top.y-17*sc},
      {x:x1+dir*14*sc,y:top.y-2*sc},{x:x1,y:top.y+13*sc},{x:x0,y:top.y+13*sc}], "#7a5636");
    polygon(ctx, [{x:x0,y:top.y-17*sc},{x:x1,y:top.y-17*sc},
      {x:x1+dir*14*sc,y:top.y-2*sc},{x:x0,y:top.y-2*sc}], "#966f45");
    ctx.fillStyle = "#fff2d8"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText((dir > 0 ? label + " \u2192" : "\u2190 " + label), top.x, top.y - 2 * sc);
  }
  // Wooden signposts at town edges naming the settlement, so the road
  // reads as a travelled route between named places.
  for (const town of TOWNS) {
    const sx = town.x + 150, sz = town.z + 190;
    if (Math.hypot(sx - player.x, sz - player.z) > 1700) continue;
    const foot = camera.project(sx, 0, sz, view);
    const top = camera.project(sx, 76, sz, view);
    if (!foot || !top || foot.depth < 520) continue;
    if (placed.some((q) => Math.abs(q.x - top.x) < 260 && Math.abs(q.y - top.y) < 44)) continue;
    placed.push(top);
    const sc = Math.max(0.4, Math.min(1.3, top.scale * 1.7));
    shadow(ctx, foot, 16 * sc);
    ctx.fillStyle = "#5d4630";
    ctx.fillRect(top.x - 3 * sc, top.y, 6 * sc, foot.y - top.y);
    ctx.font = `700 ${Math.round(17 * sc)}px Georgia, serif`;
    const bw = ctx.measureText(town.name).width + 26 * sc;
    polygon(ctx, [{x:top.x-bw/2,y:top.y-16*sc},{x:top.x+bw/2,y:top.y-16*sc},
      {x:top.x+bw/2+12*sc,y:top.y-2*sc},{x:top.x+bw/2,y:top.y+12*sc},
      {x:top.x-bw/2,y:top.y+12*sc}], "#7a5636");
    polygon(ctx, [{x:top.x-bw/2,y:top.y-16*sc},{x:top.x+bw/2,y:top.y-16*sc},
      {x:top.x+bw/2+12*sc,y:top.y-2*sc},{x:top.x-bw/2,y:top.y-2*sc}], "#8f6a42");
    ctx.fillStyle = "#fff2d8"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(town.name, top.x, top.y - 2 * sc);
  }
}

export function drawWorldObjects(ctx, view, camera, player, state, time) {
  const drawables = [];
  // Squared-distance culling: this runs over ~950 scenery items every
  // frame, so avoid Math.hypot in the hot loop.
  const farSq = 2350 * 2350;
  const nearSq = (x, z, limitSq) => {
    const dx = x - player.x;
    const dz = z - player.z;
    return dx * dx + dz * dz <= limitSq;
  };
  for (const item of SCENERY) {
    if (!nearSq(item.x, item.z, farSq)) continue;
    const p = camera.project(item.x, 0, item.z, view);
    if (p && p.depth > 520 && p.x > -160 && p.x < view.w + 160) {
      drawables.push({ depth: p.depth, draw: () => drawSceneryItem(ctx, item, p, time) });
    }
  }
  for (const house of HOUSES) {
    if (!nearSq(house.x, house.z, farSq)) continue;
    const p = camera.project(house.x, 0, house.z, view);
    // Houses nearer than this are beside/behind the courier; painting
    // them faded produced ghost walls and floating windows in frame.
    if (p && p.depth > 500) drawables.push({ depth: p.depth, draw: () => drawHouse(ctx, view, camera, house) });
  }
  for (const town of TOWNS) {
    const p = camera.project(town.x, 235, town.z, view);
    if (p && p.depth < 2600) {
      drawables.push({ depth: p.depth + 400, draw: () => drawPlaceLabel(ctx, p, town.name, "#fff2d8") });
    }
  }
  for (const mark of LANDMARKS) {
    if (!nearSq(mark.x, mark.z, 2600 * 2600)) continue;
    const p = camera.project(mark.x, 0, mark.z, view);
    if (p && p.depth > 480) {
      drawables.push({ depth: p.depth, draw: () => drawLandmark(ctx, view, camera, mark, time) });
    }
  }
  BEACONS.forEach((beacon, i) => {
    const p = camera.project(beacon.x, 0, beacon.z, view);
    if (!p) return;
    drawables.push({
      depth: p.depth,
      draw: () => drawBeacon(ctx, view, camera, beacon, state.lit[i], state.targetBeacon === i, time, state.litAt?.[i]),
    });
  });
  // Villagers and beacon keepers, depth-sorted with everything else so a
  // neighbour can stand in front of her own door. Only the nearest one
  // speaks, so bubbles never stack into clutter.
  let speaker = null;
  let speakerDistSq = 620 * 620;
  for (const npc of VILLAGERS) {
    const pos = npcPosition(npc, time);
    const dx = pos.x - player.x;
    const dz = pos.z - player.z;
    const distSq = dx * dx + dz * dz;
    if (distSq > farSq) continue;
    const p = camera.project(pos.x, 0, pos.z, view);
    // Only someone actually in frame can be the speaker; a keeper
    // behind the camera used to steal the bubble from the town ahead.
    if (p && p.depth > 400 && p.x > 50 && p.x < view.w - 50 && distSq < speakerDistSq) {
      speaker = npc; speakerDistSq = distSq;
    }
    if (p && p.x > -120 && p.x < view.w + 120) {
      drawables.push({
        depth: p.depth,
        draw: () => drawVillager(ctx, npc, pos, p, time, npc === speaker, state),
      });
    }
  }
  for (const shard of SHARDS) {
    if (shard.taken) continue;
    if (!nearSq(shard.x, shard.z, 1500 * 1500)) continue;
    const bob = 46 + Math.sin(time * 2.4 + shard.bob) * 12;
    const p = camera.project(shard.x, bob, shard.z, view);
    if (p) drawables.push({ depth: p.depth, draw: () => drawShard(ctx, p, time + shard.bob) });
  }
  drawables.sort((a, b) => b.depth - a.depth);
  for (const item of drawables) {
    ctx.globalAlpha = Math.max(0, Math.min(1, (item.depth - 360) / 130));
    item.draw();
  }
  ctx.globalAlpha = 1;
  drawSignposts(ctx, view, camera, player);
  // Speaker name/bubble as an overlay: depth-sorted with the houses, a
  // bubble behind a roofline vanished exactly when it mattered.
  if (speaker) {
    const pos = npcPosition(speaker, time);
    const p = camera.project(pos.x, 0, pos.z, view);
    if (p && p.scale > 0.16 && p.y < view.h - 96) {
      const s = p.scale * (speaker.child ? 0.72 : 1);
      drawPlaceLabel(ctx, { x: p.x, y: p.y - 74 * s }, speaker.name, "#fff2d8");
      if (p.scale > 0.34 && !state.dialogue) {
        drawSpeechBubble(ctx, p.x, p.y - 96 * s, speaker.line);
      }
    }
  }
}

function shadow(ctx, p, width) {
  ctx.beginPath();
  ctx.ellipse(p.x + width * 0.24, p.y, width, width * 0.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(70,45,25,0.28)";
  ctx.fill();
}

function drawSceneryItem(ctx, item, p, time) {
  const s = p.scale * item.size;
  if (s < 0.012) return;
  shadow(ctx, p, 34 * s);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(item.kind === "fence" || item.kind === "crop" ? 0 : item.lean * 0.4);
  if (item.kind === "pillar" || item.kind === "arch") {
    // Three column faces (lit / mid / shade) plus a cap slab with depth.
    const w = 33 * s;
    const h = (item.kind === "arch" ? 190 : 145) * s;
    const baseC = item.tone > 0.5 ? "#b4703f" : "#a25f33";
    const edge = (fx, tx) => [{ x: fx * w, y: 0 }, { x: tx * w, y: -h }];
    const faces = [[-1, -0.62, -0.08, -0.12, 0.22], [-0.08, -0.12, 0.42, 0.24, 0], [0.42, 0.24, 1, 0.5, -0.3]];
    for (const [fx0, tx0, fx1, tx1, f] of faces) {
      const [b0, t0] = edge(fx0, tx0), [b1, t1] = edge(fx1, tx1);
      polygon(ctx, [b0, t0, { x: t1.x, y: t1.y - h * 0.04 * (tx1 + 0.62) }, b1], shade(baseC, f));
    }
    polygon(ctx, [{ x: -w * 0.66, y: -h }, { x: w * 0.34, y: -h * 1.045 },
      { x: w * 0.52, y: -h * 1.02 }, { x: -w * 0.44, y: -h * 0.975 }], shade(baseC, 0.34));
    ctx.strokeStyle = "rgba(80,40,18,0.5)";
    ctx.lineWidth = Math.max(1, 3.4 * s);
    for (let i = 1; i < 5; i++) {
      const t = i * 0.19;
      ctx.beginPath();
      ctx.moveTo(lerp(-w, -w * 0.62, t), -h * t);
      ctx.lineTo(lerp(w, w * 0.5, t), -h * t * 1.02);
      ctx.stroke();
    }
  } else if (item.kind === "crystal") {
    // Cut-gem shards: lit left facet, shaded right facet, bright spine.
    const h = 96 * s;
    for (const [off, share, color] of [[-26, 0.62, "#8f7fd6"], [0, 1, "#b7a6f2"], [28, 0.74, "#7be0d3"]]) {
      const tip = { x: off * s, y: -h * share }, foot = { x: off * s, y: 0 };
      polygon(ctx, [{ x: (off - 17) * s, y: 0 }, tip, foot], shade(color, 0.16));
      polygon(ctx, [tip, { x: (off + 17) * s, y: 0 }, foot], shade(color, -0.26));
      polygon(ctx, [tip, { x: (off + 6) * s, y: -h * share * 0.42 }, foot], shade(color, 0.42));
      ctx.strokeStyle = "rgba(255,255,255,0.75)";
      ctx.lineWidth = Math.max(1, 1.8 * s);
      ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(foot.x, foot.y); ctx.stroke();
    }
  } else if (item.kind === "tree") {
    // ~120 units at size 1: about two couriers, below roofline. Cap the
    // scatter size so a near-camera tree never towers over the houses.
    // Tapered trunk with a lit edge; canopy is a cluster of shaded
    // spheres (round trees) or stacked lit/shade cones (pines).
    const ts = p.scale * Math.min(item.size, 1.12);
    polygon(ctx, [{ x: -7 * ts, y: 0 }, { x: -3 * ts, y: -44 * ts },
      { x: 3 * ts, y: -44 * ts }, { x: 7 * ts, y: 0 }], shade("#6d4a2f", -0.12));
    polygon(ctx, [{ x: -7 * ts, y: 0 }, { x: -3 * ts, y: -44 * ts },
      { x: -0.5 * ts, y: -44 * ts }, { x: -2 * ts, y: 0 }], shade("#6d4a2f", 0.3));
    if (item.tone > 0.45) {
      for (const [x, y, r, c] of [[-20, -56, 24, "#4d7c43"], [20, -58, 23, "#527f45"],
        [0, -82, 30, "#5d8f4e"], [-12, -98, 19, "#6fa35a"], [14, -94, 16, "#659a52"]]) {
        ball(ctx, x * ts, y * ts, r * ts, c);
      }
    } else {
      for (const [y, w] of [[-38, 34], [-66, 27], [-92, 19]]) {
        polygon(ctx, [{ x: 0, y: (y - 34) * ts }, { x: 0, y: y * ts }, { x: -w * ts, y: y * ts }], shade("#4d7c43", 0.18));
        polygon(ctx, [{ x: 0, y: (y - 34) * ts }, { x: w * ts, y: y * ts }, { x: 0, y: y * ts }], shade("#4d7c43", -0.3));
      }
    }
  } else if (item.kind === "fence") {
    // Split-rail fence run: posts and two rails, human height.
    ctx.strokeStyle = "#7d5a38";
    ctx.lineCap = "round";
    for (const ry of [-34, -18]) {
      ctx.lineWidth = Math.max(1.5, 6 * s);
      ctx.beginPath();
      ctx.moveTo(-62 * s, ry * s + 6 * s);
      ctx.lineTo(62 * s, ry * s - 6 * s);
      ctx.stroke();
    }
    ctx.fillStyle = "#6b4a2c";
    for (const px of [-56, -19, 19, 56]) {
      ctx.fillRect((px - 4) * s, -46 * s, 8 * s, 46 * s);
      ctx.fillStyle = "#8a6844";
      ctx.fillRect((px - 4) * s, -46 * s, 3 * s, 46 * s);
      ctx.fillStyle = "#6b4a2c";
    }
  } else if (item.kind === "haystack") {
    // Golden haystack with a shaded side and loose straw strokes.
    ctx.beginPath();
    ctx.moveTo(-44 * s, 0);
    ctx.quadraticCurveTo(-40 * s, -58 * s, 0, -66 * s);
    ctx.quadraticCurveTo(40 * s, -58 * s, 44 * s, 0);
    ctx.closePath();
    ctx.fillStyle = "#dcb45e";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(6 * s, -64 * s);
    ctx.quadraticCurveTo(40 * s, -56 * s, 44 * s, 0);
    ctx.lineTo(14 * s, 0);
    ctx.closePath();
    ctx.fillStyle = "rgba(150,104,34,0.45)";
    ctx.fill();
    ctx.strokeStyle = "rgba(170,124,44,0.8)";
    ctx.lineWidth = Math.max(1, 2.6 * s);
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 13 * s, -58 * s);
      ctx.quadraticCurveTo(i * 16 * s, -28 * s, i * 18 * s, -4 * s);
      ctx.stroke();
    }
  } else if (item.kind === "crop") {
    // Crop rows: green-gold tufts in a tilled patch.
    ctx.fillStyle = "rgba(122,90,52,0.55)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 66 * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#8fae4e";
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(1.2, 4 * s);
    for (let r = 0; r < 3; r++) {
      for (let i = -3; i <= 3; i++) {
        const x = (i * 17 + r * 6) * s, y = (r * 6 - 8) * s;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x - 4 * s, y - 20 * s, x - 8 * s, y - 30 * s);
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 2 * s, y - 22 * s, x + 6 * s, y - 32 * s);
        ctx.stroke();
      }
    }
  } else if (item.kind === "cactus") {
    // Cylinder shading: dark body, mid barrel, thin lit rib on the left.
    ctx.lineCap = "round";
    const trace = (dx) => {
      ctx.beginPath();
      ctx.moveTo(dx, 0); ctx.lineTo(dx, -60 * s);
      ctx.moveTo(dx, -36 * s); ctx.lineTo(dx - 20 * s, -36 * s); ctx.lineTo(dx - 20 * s, -52 * s);
      ctx.moveTo(dx, -44 * s); ctx.lineTo(dx + 19 * s, -44 * s); ctx.lineTo(dx + 19 * s, -62 * s);
    };
    for (const [dx, wdt, f] of [[0, 13, -0.3], [-1.6 * s, 9.5, 0], [-3.6 * s, 3.6, 0.34]]) {
      ctx.strokeStyle = shade("#4e7d4a", f);
      ctx.lineWidth = Math.max(1.6, wdt * s);
      trace(dx); ctx.stroke();
    }
  } else if (item.kind === "bone") {
    for (const [dx, wdt, f] of [[2.4 * s, 10, -0.3], [0, 8, 0.08], [-2.2 * s, 3.2, 0.36]]) {
      ctx.strokeStyle = shade("#f4ead2", f);
      ctx.lineWidth = Math.max(1.6, wdt * s);
      ctx.beginPath(); ctx.arc(dx, 0, 50 * s, Math.PI, Math.PI * 1.92); ctx.stroke();
      for (let i = 0; i < 5; i++) {
        const a = Math.PI + i * 0.42;
        ctx.beginPath();
        ctx.moveTo(dx + Math.cos(a) * 50 * s, Math.sin(a) * 50 * s);
        ctx.lineTo(dx + Math.cos(a) * 66 * s, Math.sin(a) * 66 * s);
        ctx.stroke();
      }
    }
  } else if (item.kind === "reed") {
    for (const [dx, wdt, f] of [[1.8 * s, 5.6, -0.3], [-1.2 * s, 3, 0.24]]) {
      ctx.strokeStyle = shade("#5d8f6e", f);
      ctx.lineWidth = Math.max(1.2, wdt * s);
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(dx + i * 13 * s, 0);
        ctx.quadraticCurveTo(dx + i * 15 * s, -34 * s, dx + (i * 19 + Math.sin(time + i) * 5) * s, -56 * s);
        ctx.stroke();
      }
    }
  } else if (item.kind === "shrub") {
    for (const [x, y, r] of [[-19, -15, 21], [6, -23, 27], [24, -12, 18]]) {
      ball(ctx, x * s, y * s, r * s, item.tone > 0.5 ? "#7d9b57" : "#6d8a4c");
    }
  } else {
    // Rock as a cut polyhedron: lit top, mid left, shaded right and a
    // dark front facet, with bright arris edges where facets meet.
    const w = 38 * s;
    const baseC = item.tone > 0.5 ? "#9a7a5c" : "#86664c";
    const A = { x: -w, y: 0 }, B = { x: -w * 0.52, y: -34 * s }, C = { x: -w * 0.08, y: -47 * s };
    const D = { x: w * 0.4, y: -39 * s }, E = { x: w, y: 0 };
    const Q = { x: -w * 0.14, y: -27 * s }, P = { x: w * 0.12, y: -13 * s };
    polygon(ctx, [A, B, Q, P], shade(baseC, 0.08));
    polygon(ctx, [B, C, D, Q], shade(baseC, 0.34));
    polygon(ctx, [D, E, P, Q], shade(baseC, -0.3));
    polygon(ctx, [A, P, E], shade(baseC, -0.16));
    ctx.strokeStyle = "rgba(255,238,205,0.8)";
    ctx.lineWidth = Math.max(1, 1.8 * s);
    ctx.beginPath();
    ctx.moveTo(B.x, B.y); ctx.lineTo(C.x, C.y); ctx.lineTo(D.x, D.y);
    ctx.moveTo(C.x, C.y); ctx.lineTo(Q.x, Q.y); ctx.lineTo(P.x, P.y);
    ctx.stroke();
  }
  ctx.restore();
}


// One giant landmark per town: the first thing a screenshot reads.
// Houses top out near 175 units; landmarks stand 380-560 so a town
// has a silhouette from anywhere on the road.
const LANDMARKS = [
  { type: "lighthouse", x: 90, z: 330 },        // Saltport
  { type: "arch", x: 1020, z: 700 },            // Canyon Camp
  { type: "waterwheel", x: -2420, z: 1320 },     // Lakeside Huts
  { type: "crystal", x: -1280, z: -420 },       // Crystal Dig
  { type: "sundial", x: 140, z: -1500 },        // Dune Post
  { type: "windmill", x: 2050, z: -620 },       // Windmill Farm
];

function drawLandmark(ctx, view, camera, mark, time) {
  const base = camera.project(mark.x, 0, mark.z, view);
  if (!base) return;
  const u = Math.min(0.62, Math.max(0.08, base.scale * 0.8)); // screen px per world unit
  const shadow = (w) => {
    ctx.fillStyle = "rgba(60,44,30,0.30)";
    ctx.beginPath();
    ctx.ellipse(base.x + 26 * u, base.y, w * u, w * 0.22 * u, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  if (mark.type === "lighthouse") {
    shadow(95);
    const h = 540 * u, w0 = 62 * u, w1 = 40 * u;
    for (let i = 0; i < 6; i++) {
      const t0 = i / 6, t1 = (i + 1) / 6;
      const y0 = base.y - h * t0, y1 = base.y - h * t1;
      const a = w0 + (w1 - w0) * t0, b = w0 + (w1 - w0) * t1;
      ctx.fillStyle = i % 2 ? "#c65d3b" : "#f4ecd8";
      ctx.beginPath();
      ctx.moveTo(base.x - a, y0); ctx.lineTo(base.x + a, y0);
      ctx.lineTo(base.x + b, y1); ctx.lineTo(base.x - b, y1);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(90,50,30,0.28)"; // shaded right face
      ctx.beginPath();
      ctx.moveTo(base.x + a * 0.25, y0); ctx.lineTo(base.x + a, y0);
      ctx.lineTo(base.x + b, y1); ctx.lineTo(base.x + b * 0.25, y1);
      ctx.closePath(); ctx.fill();
    }
    const topY = base.y - h;
    ctx.fillStyle = "#33406e";
    ctx.fillRect(base.x - 46 * u, topY - 14 * u, 92 * u, 16 * u); // gallery
    ctx.fillStyle = "#ffe9a8";
    ctx.fillRect(base.x - 30 * u, topY - 58 * u, 60 * u, 44 * u); // lamp room
    ctx.fillStyle = "rgba(255,217,160,0.35)";
    ctx.beginPath(); ctx.arc(base.x, topY - 36 * u, 74 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#a8502f";
    ctx.beginPath();
    ctx.moveTo(base.x - 52 * u, topY - 58 * u);
    ctx.lineTo(base.x, topY - 104 * u);
    ctx.lineTo(base.x + 52 * u, topY - 58 * u);
    ctx.closePath(); ctx.fill();
    // Slow sweeping beam.
    const ang = Math.sin(time * 0.35) * 0.55;
    ctx.fillStyle = "rgba(255,233,168,0.20)";
    ctx.beginPath();
    ctx.moveTo(base.x, topY - 36 * u);
    ctx.lineTo(base.x + Math.cos(ang) * 620 * u, topY - 36 * u + Math.sin(ang) * 220 * u - 60 * u);
    ctx.lineTo(base.x + Math.cos(ang) * 620 * u, topY - 36 * u + Math.sin(ang) * 220 * u + 60 * u);
    ctx.closePath(); ctx.fill();
  } else if (mark.type === "arch") {
    shadow(230);
    const legW = 74 * u, span = 300 * u, h = 400 * u;
    for (const side of [-1, 1]) {
      const lx = base.x + side * span / 2;
      for (let i = 0; i < 5; i++) {
        const y0 = base.y - (h * i) / 5, y1 = base.y - (h * (i + 1)) / 5;
        ctx.fillStyle = ["#b4713f", "#a86436", "#c07c46"][i % 3];
        ctx.fillRect(lx - legW / 2, y1, legW, y0 - y1);
        ctx.fillStyle = "rgba(80,44,22,0.30)";
        ctx.fillRect(lx + legW * 0.12, y1, legW * 0.38, y0 - y1);
      }
    }
    ctx.fillStyle = "#c07c46";
    ctx.beginPath();
    ctx.moveTo(base.x - span / 2 - legW / 2, base.y - h);
    ctx.quadraticCurveTo(base.x, base.y - h - 130 * u, base.x + span / 2 + legW / 2, base.y - h);
    ctx.lineTo(base.x + span / 2 - legW / 2, base.y - h + 26 * u);
    ctx.quadraticCurveTo(base.x, base.y - h - 52 * u, base.x - span / 2 + legW / 2, base.y - h + 26 * u);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(80,44,22,0.22)";
    ctx.fillRect(base.x - span / 2 - legW / 2, base.y - h - 8 * u, span + legW, 12 * u);
  } else if (mark.type === "windmill" || mark.type === "waterwheel") {
    shadow(110);
    const h = 430 * u;
    ctx.fillStyle = mark.type === "windmill" ? "#e8dcc0" : "#8a6844";
    ctx.beginPath();
    ctx.moveTo(base.x - 78 * u, base.y); ctx.lineTo(base.x + 78 * u, base.y);
    ctx.lineTo(base.x + 44 * u, base.y - h); ctx.lineTo(base.x - 44 * u, base.y - h);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(90,60,34,0.28)";
    ctx.beginPath();
    ctx.moveTo(base.x + 18 * u, base.y); ctx.lineTo(base.x + 78 * u, base.y);
    ctx.lineTo(base.x + 44 * u, base.y - h); ctx.lineTo(base.x + 12 * u, base.y - h);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#7d9b4a";
    ctx.beginPath();
    ctx.moveTo(base.x - 58 * u, base.y - h);
    ctx.lineTo(base.x, base.y - h - 72 * u);
    ctx.lineTo(base.x + 58 * u, base.y - h);
    ctx.closePath(); ctx.fill();
    // Door and lit windows so the tower reads as a building.
    ctx.fillStyle = "#5d4028";
    ctx.beginPath();
    ctx.roundRect(base.x - 20 * u, base.y - 74 * u, 40 * u, 74 * u, 16 * u);
    ctx.fill();
    ctx.fillStyle = "#ffe9a8";
    for (const wy of [-150, -240, -330]) {
      ctx.beginPath();
      ctx.roundRect(base.x - 16 * u, base.y + wy * u, 32 * u, 42 * u, 12 * u);
      ctx.fill();
      ctx.strokeStyle = "#6b4a2c";
      ctx.lineWidth = Math.max(1.5, 4 * u);
      ctx.stroke();
    }
    const hubY = base.y - h + 26 * u, r = 215 * u;
    const rot = time * (mark.type === "windmill" ? 0.5 : 0.35);
    ctx.strokeStyle = "#6b4a2c";
    ctx.lineWidth = Math.max(2, 9 * u);
    for (let i = 0; i < 4; i++) {
      const a = rot + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(base.x, hubY);
      ctx.lineTo(base.x + Math.cos(a) * r, hubY + Math.sin(a) * r);
      ctx.stroke();
      if (mark.type === "windmill") {
        ctx.fillStyle = "rgba(250,243,224,0.97)";
        const px = base.x + Math.cos(a) * r * 0.30, py = hubY + Math.sin(a) * r * 0.30;
        const tx = -Math.sin(a) * 74 * u, ty = Math.cos(a) * 74 * u;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(base.x + Math.cos(a) * r, hubY + Math.sin(a) * r);
        ctx.lineTo(base.x + Math.cos(a) * r + tx, hubY + Math.sin(a) * r + ty);
        ctx.lineTo(px + tx, py + ty);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "#8a6844";
        ctx.lineWidth = Math.max(1.5, 5 * u);
        ctx.stroke();
        // Sail lattice bars.
        ctx.strokeStyle = "rgba(138,104,68,0.75)";
        ctx.lineWidth = Math.max(1, 3 * u);
        for (const t of [0.72, 0.86]) {
          ctx.beginPath();
          ctx.moveTo(base.x + Math.cos(a) * r * t, hubY + Math.sin(a) * r * t);
          ctx.lineTo(base.x + Math.cos(a) * r * t + tx, hubY + Math.sin(a) * r * t + ty);
          ctx.stroke();
        }
      }
    }
    if (mark.type === "waterwheel") {
      ctx.strokeStyle = "#5d4028";
      ctx.lineWidth = Math.max(2, 12 * u);
      ctx.beginPath(); ctx.arc(base.x, hubY, r * 0.92, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(base.x, hubY, r * 0.62, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "#8a6844";
      for (let i = 0; i < 8; i++) {
        const a = rot + (i * Math.PI) / 4;
        const px = base.x + Math.cos(a) * r * 0.92, py = hubY + Math.sin(a) * r * 0.92;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(a + Math.PI / 2);
        ctx.fillRect(-34 * u, -10 * u, 68 * u, 20 * u);
        ctx.restore();
      }
    }
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.arc(base.x, hubY, 17 * u, 0, Math.PI * 2); ctx.fill();
  } else if (mark.type === "crystal") {
    shadow(130);
    const shards = [[0, 520, 66, "#c39bff"], [-95, 360, 48, "#a87fe8"], [100, 300, 42, "#d8c2ff"], [-160, 210, 34, "#b794f0"], [165, 190, 30, "#cdb0ff"]];
    for (const [dx, hgt, wdt, col] of shards) {
      const x = base.x + dx * u, h = hgt * u, w = wdt * u;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x - w, base.y); ctx.lineTo(x - w * 0.4, base.y - h * 0.72);
      ctx.lineTo(x, base.y - h); ctx.lineTo(x + w * 0.55, base.y - h * 0.6);
      ctx.lineTo(x + w, base.y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.38)";
      ctx.beginPath();
      ctx.moveTo(x - w * 0.4, base.y - h * 0.72); ctx.lineTo(x, base.y - h);
      ctx.lineTo(x + w * 0.1, base.y); ctx.lineTo(x - w * 0.55, base.y);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "rgba(195,155,255,0.25)";
    ctx.beginPath(); ctx.arc(base.x, base.y - 300 * u, 190 * u, 0, Math.PI * 2); ctx.fill();
  } else if (mark.type === "sundial") {
    shadow(170);
    ctx.fillStyle = "#d8bd8e";
    ctx.beginPath();
    ctx.ellipse(base.x, base.y, 190 * u, 52 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#a87f4a";
    ctx.lineWidth = Math.max(2, 6 * u);
    ctx.beginPath();
    ctx.ellipse(base.x, base.y, 150 * u, 40 * u, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#b8863b";
    ctx.beginPath();
    ctx.moveTo(base.x - 26 * u, base.y);
    ctx.lineTo(base.x + 10 * u, base.y - 430 * u);
    ctx.lineTo(base.x + 66 * u, base.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(90,58,24,0.35)";
    ctx.beginPath();
    ctx.moveTo(base.x + 10 * u, base.y - 430 * u);
    ctx.lineTo(base.x + 66 * u, base.y);
    ctx.lineTo(base.x + 26 * u, base.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.arc(base.x + 10 * u, base.y - 430 * u, 20 * u, 0, Math.PI * 2); ctx.fill();
  }
}

function drawHouse(ctx, view, camera, house) {
  const cos = Math.cos(house.rot);
  const sin = Math.sin(house.rot);
  const corner = (lx, y, lz) => camera.project(
    house.x + lx * cos - lz * sin, y, house.z + lx * sin + lz * cos, view,
  );
  const hw = house.w / 2;
  const hd = house.d / 2;
  const base = [corner(-hw, 0, -hd), corner(hw, 0, -hd), corner(hw, 0, hd), corner(-hw, 0, hd)];
  const top = [corner(-hw, house.h, -hd), corner(hw, house.h, -hd), corner(hw, house.h, hd), corner(-hw, house.h, hd)];
  if (base.some((p) => !p) || top.some((p) => !p)) return;
  // Roof overhangs the walls on every side, with a raised ridge, so the
  // roof reads as a cap with thickness instead of a flat triangle sticker.
  const ov = 14;
  const eave = [
    corner(-hw - ov, house.h + 2, -hd - ov), corner(hw + ov, house.h + 2, -hd - ov),
    corner(hw + ov, house.h + 2, hd + ov), corner(-hw - ov, house.h + 2, hd + ov),
  ];
  const ridgeY = house.h + house.w * 0.36;
  const ridgeA = corner(0, ridgeY, -hd - ov * 0.7);
  const ridgeB = corner(0, ridgeY, hd + ov * 0.7);
  if (eave.some((p) => !p) || !ridgeA || !ridgeB) return;
  const hs = top[1].scale;
  shadow(ctx, base[2], house.w * base[2].scale * 0.62);
  const wall = house.wall || ["#e8dcc4", "#d9c8a6", "#cbb68f"];
  const roof = house.roof || [house.roofs, house.roofs];

  // Every detail is drawn in wall-face (u, v) coordinates and mapped
  // through the projected corners, so windows and doors sit IN the wall
  // with correct perspective at any angle — the old screen-aligned
  // rectangles floated on the facade and read as a pair of eyes.
  const faces = [
    { a: 0, b: 1, len: house.w, shade: wall[0], kind: "windows" },
    { a: 1, b: 2, len: house.d, shade: wall[1], kind: "windows" },
    { a: 2, b: 3, len: house.w, shade: wall[2], kind: "door" },
    { a: 3, b: 0, len: house.d, shade: wall[1], kind: "windows" },
  ];
  const fp = (face, u, v) => {
    const bx = lerp(base[face.a].x, base[face.b].x, u);
    const by = lerp(base[face.a].y, base[face.b].y, u);
    const tx = lerp(top[face.a].x, top[face.b].x, u);
    const ty = lerp(top[face.a].y, top[face.b].y, u);
    return { x: lerp(bx, tx, v), y: lerp(by, ty, v) };
  };
  const quad = (face, u0, v0, u1, v1, fill) =>
    polygon(ctx, [fp(face, u0, v0), fp(face, u1, v0), fp(face, u1, v1), fp(face, u0, v1)], fill);
  const line = (face, u0, v0, u1, v1, style, width) => {
    const p = fp(face, u0, v0), q = fp(face, u1, v1);
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
  };
  // Arched opening outline in face space: straight sides, semicircular top.
  const archPoints = (face, uc, vBot, wWorld, hWorld) => {
    const wU = wWorld / face.len;
    const archV = (wWorld / 2) / house.h;
    const springV = vBot + hWorld / house.h - archV;
    const pts = [fp(face, uc - wU / 2, vBot), fp(face, uc - wU / 2, springV)];
    for (let i = 1; i < 8; i++) {
      const t = Math.PI - (i / 8) * Math.PI;
      pts.push(fp(face, uc + Math.cos(t) * wU / 2, springV + Math.sin(t) * archV));
    }
    pts.push(fp(face, uc + wU / 2, springV), fp(face, uc + wU / 2, vBot));
    return { pts, wU, springV, topV: vBot + hWorld / house.h };
  };

  const drawWindow = (face, uc) => {
    const vBot = 0.40;
    const wW = 23, hW = 35;
    const c = fp(face, uc, vBot + (hW / house.h) / 2);
    if (house.lit) {
      const r = Math.min(52 * hs, 90);
      const glow = ctx.createRadialGradient(c.x, c.y, 1, c.x, c.y, r);
      glow.addColorStop(0, "rgba(255,206,110,0.5)");
      glow.addColorStop(1, "rgba(255,206,110,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.fill();
    }
    // Timber frame, then the pane inset inside it.
    polygon(ctx, archPoints(face, uc, vBot - 3 / house.h, wW + 8, hW + 6).pts, "#5d3f27");
    const pane = archPoints(face, uc, vBot, wW, hW);
    if (house.lit) {
      const g = ctx.createLinearGradient(c.x, c.y - hW * hs / 2, c.x, c.y + hW * hs / 2);
      g.addColorStop(0, "#fff3c4"); g.addColorStop(0.55, "#ffd98a"); g.addColorStop(1, "#f2a94e");
      polygon(ctx, pane.pts, g);
    } else {
      polygon(ctx, pane.pts, "#5d6a86");
    }
    // Curtain swag across the arch, thin mullions (a real window grid,
    // not the old bold cross), and a sill with a flower box.
    const swag = [];
    for (let i = 0; i <= 6; i++) {
      const u = uc - pane.wU / 2 + (i / 6) * pane.wU;
      swag.push(fp(face, u, pane.topV - 0.10 - Math.sin((i / 6) * Math.PI) * 0.07));
    }
    swag.push(fp(face, uc + pane.wU / 2, pane.topV), fp(face, uc - pane.wU / 2, pane.topV));
    polygon(ctx, swag, house.lit ? "rgba(190,90,50,0.5)" : "rgba(40,46,70,0.45)");
    const mw = Math.max(1, 1.7 * hs);
    line(face, uc, vBot, uc, pane.topV - 0.02, "rgba(93,63,39,0.9)", mw);
    line(face, uc - pane.wU / 2, pane.springV, uc + pane.wU / 2, pane.springV, "rgba(93,63,39,0.9)", mw);
    quad(face, uc - pane.wU / 2 - 5 / face.len, vBot - 6 / house.h,
      uc + pane.wU / 2 + 5 / face.len, vBot - 1.5 / house.h, "#8a6844");
    if (hs > 0.25) {
      ctx.fillStyle = "#5f7d3a";
      for (let i = -1; i <= 1; i++) {
        const p = fp(face, uc + i * pane.wU * 0.3, vBot - 4 / house.h);
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.5, 3.2 * hs), 0, Math.PI * 2); ctx.fill();
      }
    }
  };

  const drawDoor = (face, uc) => {
    const wW = 31, hW = 62; // ~one courier tall, properly wide
    polygon(ctx, archPoints(face, uc, 0, wW + 9, hW + 5).pts, "#5d3f27");
    const door = archPoints(face, uc, 0, wW, hW);
    polygon(ctx, door.pts, "#7a4a2c");
    // Planks, a small lit fanlight in the arch, knob and step.
    for (const du of [-0.25, 0, 0.25]) {
      line(face, uc + du * door.wU, 0.02, uc + du * door.wU, door.springV,
        "rgba(60,36,18,0.55)", Math.max(1, 1.5 * hs));
    }
    const fan = archPoints(face, uc, door.springV - 2 / house.h, wW - 10, (door.topV - door.springV) * house.h + 2);
    polygon(ctx, fan.pts, house.lit ? "#ffd98a" : "#5d6a86");
    const knob = fp(face, uc + door.wU * 0.34, 0.30);
    ctx.fillStyle = "#e8c476";
    ctx.beginPath(); ctx.arc(knob.x, knob.y, Math.max(1.4, 2.6 * hs), 0, Math.PI * 2); ctx.fill();
    const s0 = fp(face, uc - door.wU / 2 - 6 / face.len, 0);
    const s1 = fp(face, uc + door.wU / 2 + 6 / face.len, 0);
    polygon(ctx, [s0, s1,
      { x: s1.x, y: s1.y + 7 * hs }, { x: s0.x, y: s0.y + 7 * hs }], "#9a8468");
    // Lantern beside the door on a bracket.
    const lu = uc + door.wU / 2 + 13 / face.len;
    const lp = fp(face, lu, 0.58);
    line(face, lu - 8 / face.len, 0.66, lu, 0.66, "#5d3f27", Math.max(1, 2 * hs));
    if (house.lit) {
      const r = Math.min(34 * hs, 60);
      const glow = ctx.createRadialGradient(lp.x, lp.y, 1, lp.x, lp.y, r);
      glow.addColorStop(0, "rgba(255,214,130,0.65)");
      glow.addColorStop(1, "rgba(255,214,130,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(lp.x, lp.y, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#5d3f27";
    ctx.fillRect(lp.x - 4.5 * hs, lp.y - 7 * hs, 9 * hs, 13 * hs);
    ctx.fillStyle = house.lit ? "#ffe9b0" : "#5d6a86";
    ctx.fillRect(lp.x - 3 * hs, lp.y - 5 * hs, 6 * hs, 9 * hs);
  };

  // Walls far-to-near so details land on the faces the camera can see.
  const seed = Math.abs(Math.sin(house.x * 12.9898 + house.z * 78.233)) % 1;
  const ordered = [...faces].sort((f1, f2) =>
    (base[f2.a].depth + base[f2.b].depth) - (base[f1.a].depth + base[f1.b].depth));
  for (const face of ordered) {
    polygon(ctx, [base[face.a], base[face.b], top[face.b], top[face.a]], face.shade);
    if (hs <= 0.04) continue;
    // Stone skirt at the foot, timber beam under the eaves, corner posts:
    // the wall stops being a blank slab and the house sits on the ground.
    quad(face, 0, 0, 1, 0.13, "rgba(122,92,62,0.5)");
    line(face, 0, 0.13, 1, 0.13, "rgba(90,64,40,0.45)", Math.max(1, 1.6 * hs));
    quad(face, 0, 0.93, 1, 1, "rgba(107,74,48,0.32)");
    quad(face, 0, 0, 3.5 / face.len, 1, "rgba(107,74,48,0.25)");
    quad(face, 1 - 3.5 / face.len, 0, 1, 1, "rgba(107,74,48,0.25)");
    // Faint plaster patches so big walls have a surface.
    for (let i = 0; i < 3; i++) {
      const u = 0.15 + ((seed * 7 + i * 0.31) % 0.7);
      const v = 0.25 + ((seed * 13 + i * 0.23) % 0.55);
      const p = fp(face, u, v);
      ctx.fillStyle = i % 2 ? "rgba(120,90,55,0.07)" : "rgba(255,250,235,0.10)";
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 16 * hs, 9 * hs, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (face.kind === "door") {
      drawDoor(face, 0.30);
      drawWindow(face, 0.72);
    } else {
      drawWindow(face, 0.30);
      drawWindow(face, 0.70);
    }
  }

  // Gables, then roof slopes over the eaves with fascia thickness.
  polygon(ctx, [top[0], top[1], ridgeA], wall[0]);
  polygon(ctx, [top[2], top[3], ridgeB], wall[2]);
  polygon(ctx, [eave[0], eave[1], ridgeA], roof[1]);
  polygon(ctx, [eave[2], eave[3], ridgeB], roof[1]);
  polygon(ctx, [eave[1], eave[2], ridgeB, ridgeA], roof[0]);
  polygon(ctx, [eave[3], eave[0], ridgeA, ridgeB], roof[1]);
  if (hs > 0.04) {
    // Fascia band under the front eave edge.
    const f = 7 * hs;
    polygon(ctx, [eave[1], eave[2],
      { x: eave[2].x, y: eave[2].y + f }, { x: eave[1].x, y: eave[1].y + f }],
      "rgba(90,50,30,0.55)");
    polygon(ctx, [eave[2], eave[3],
      { x: eave[3].x, y: eave[3].y + f }, { x: eave[2].x, y: eave[2].y + f }],
      "rgba(90,50,30,0.4)");
    // Tile rows on the main slope and a sunlit ridge cap.
    ctx.strokeStyle = "rgba(70,35,20,0.22)";
    ctx.lineWidth = Math.max(1, 2.2 * hs);
    for (const t of [0.28, 0.52, 0.76]) {
      ctx.beginPath();
      ctx.moveTo(lerp(eave[1].x, ridgeA.x, t), lerp(eave[1].y, ridgeA.y, t));
      ctx.lineTo(lerp(eave[2].x, ridgeB.x, t), lerp(eave[2].y, ridgeB.y, t));
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(255,230,190,0.7)";
    ctx.lineWidth = Math.max(1.4, 3.4 * hs);
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(ridgeA.x, ridgeA.y); ctx.lineTo(ridgeB.x, ridgeB.y); ctx.stroke();
    // Brick chimney as a three-face box astride the ridge, front half:
    // lit front, shaded side, pale top, capped slab with thickness and
    // brick courses. Its foot is buried into the slope under a flashing
    // collar, so the join reads even with the lake as backdrop.
    const cx = lerp(ridgeA.x, ridgeB.x, 0.62);
    const cy = lerp(ridgeA.y, ridgeB.y, 0.62);
    const dx = 8 * hs, dy = -6 * hs; // box depth direction on screen
    polygon(ctx, [{ x: cx - 18 * hs, y: cy + 14 * hs }, { x: cx + 26 * hs, y: cy + 8 * hs },
      { x: cx + 18 * hs, y: cy - 6 * hs }, { x: cx - 11 * hs, y: cy - 4 * hs }], "rgba(70,40,28,0.85)");
    const brick = "#9a5a44";
    polygon(ctx, [{ x: cx + 8 * hs, y: cy - 36 * hs }, { x: cx + 8 * hs + dx, y: cy - 36 * hs + dy },
      { x: cx + 8 * hs + dx, y: cy + 12 * hs + dy }, { x: cx + 8 * hs, y: cy + 12 * hs }], shade(brick, -0.32));
    polygon(ctx, [{ x: cx - 8 * hs, y: cy - 36 * hs }, { x: cx + 8 * hs, y: cy - 36 * hs },
      { x: cx + 8 * hs, y: cy + 12 * hs }, { x: cx - 8 * hs, y: cy + 12 * hs }], shade(brick, 0.1));
    polygon(ctx, [{ x: cx - 8 * hs, y: cy - 36 * hs }, { x: cx - 3 * hs, y: cy - 36 * hs },
      { x: cx - 3 * hs, y: cy + 12 * hs }, { x: cx - 8 * hs, y: cy + 12 * hs }], shade(brick, 0.34));
    polygon(ctx, [{ x: cx - 8 * hs, y: cy - 36 * hs }, { x: cx + 8 * hs, y: cy - 36 * hs },
      { x: cx + 8 * hs + dx, y: cy - 36 * hs + dy }, { x: cx - 8 * hs + dx, y: cy - 36 * hs + dy }], shade(brick, 0.42));
    ctx.strokeStyle = "rgba(70,36,24,0.55)";
    ctx.lineWidth = Math.max(1, 1.5 * hs);
    for (const by of [-24, -12, 0]) {
      ctx.beginPath();
      ctx.moveTo(cx - 8 * hs, cy + by * hs); ctx.lineTo(cx + 8 * hs, cy + by * hs);
      ctx.lineTo(cx + 8 * hs + dx, cy + by * hs + dy);
      ctx.stroke();
    }
    const cap = "#5f4034";
    polygon(ctx, [{ x: cx + 11 * hs, y: cy - 43 * hs }, { x: cx + 11 * hs + dx, y: cy - 43 * hs + dy },
      { x: cx + 11 * hs + dx, y: cy - 36 * hs + dy }, { x: cx + 11 * hs, y: cy - 36 * hs }], shade(cap, -0.3));
    polygon(ctx, [{ x: cx - 11 * hs, y: cy - 43 * hs }, { x: cx + 11 * hs, y: cy - 43 * hs },
      { x: cx + 11 * hs, y: cy - 36 * hs }, { x: cx - 11 * hs, y: cy - 36 * hs }], shade(cap, 0.08));
    polygon(ctx, [{ x: cx - 11 * hs, y: cy - 43 * hs }, { x: cx + 11 * hs, y: cy - 43 * hs },
      { x: cx + 11 * hs + dx, y: cy - 43 * hs + dy }, { x: cx - 11 * hs + dx, y: cy - 43 * hs + dy }], shade(cap, 0.4));
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = `rgba(255,244,226,${0.16 - i * 0.032})`;
      ctx.beginPath();
      ctx.ellipse(cx + (5 + i * 7) * hs, cy - (51 + i * 10) * hs,
        (4.5 + i * 2.2) * hs, (3 + i * 1.5) * hs, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// A beacon is a stone tower, a floating ring and an orb. Unlit it is grey
// and silent; lit it throws a beam to the Skyring that reads from anywhere.
function drawBeamToRing(ctx, view, camera, x, y, color, strength, width, pulse) {
  const ring = skyringPose(view, camera);
  const beam = ctx.createLinearGradient(x, y, ring.cx, ring.cy);
  beam.addColorStop(0, color);
  beam.addColorStop(0.72, color);
  beam.addColorStop(1, "rgba(255,226,150,0)");
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = beam;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(ring.cx, ring.cy);
  ctx.globalAlpha = strength * 0.28;
  ctx.lineWidth = width * (2.4 + pulse * 1.4);
  ctx.stroke();
  ctx.globalAlpha = strength;
  ctx.lineWidth = width * (0.72 + pulse * 0.55);
  ctx.stroke();
  ctx.restore();
}

function drawBeacon(ctx, view, camera, beacon, lit, isTarget, time, litAt) {
  const base = camera.project(beacon.x, 0, beacon.z, view);
  const top = camera.project(beacon.x, 330, beacon.z, view);
  if (!base || !top) return;
  const s = base.scale;
  shadow(ctx, base, 95 * s);
  if (zoneAt(beacon.x, beacon.z) === "lake") { // island tower, not a chimney
    ctx.fillStyle = shade("#a68a64", -0.34); // island side wall in the water
    ctx.beginPath(); ctx.ellipse(base.x, base.y + 16 * s, 168 * s, 46 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#c9b18a";
    ctx.beginPath(); ctx.ellipse(base.x, base.y + 6 * s, 168 * s, 46 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = shade("#a68a64", 0.14);
    ctx.beginPath(); ctx.ellipse(base.x - 14 * s, base.y, 122 * s, 32 * s, 0, 0, Math.PI * 2); ctx.fill();
    for (const dx of [-150, -96, 104, 152]) ball(ctx, base.x + dx * s, base.y + 10 * s, 17 * s, "#8a7154");
  }
  const ignite = lit && Number.isFinite(litAt) && time >= litAt
    ? Math.max(0, 1 - (time - litAt) / 0.85) : 0;
  if (lit || isTarget) {
    // Beam leans to the Skyring itself: lit towers visibly feed the ring.
    const beamW = Math.max(2, Math.min(15, 12 * s));
    drawBeamToRing(ctx, view, camera, top.x, top.y,
      lit ? beacon.hue : "#ffe9a8",
      lit ? 0.55 + ignite * 0.35 : 0.22, beamW, ignite);
  }
  // Tapered stone tower in three faces under the same upper-left sun.
  const stone = lit ? "#8d7a63" : "#7a746e";
  const towerFace = (bx0, tx0, bx1, tx1, f) => polygon(ctx, [
    { x: base.x + bx0 * s, y: base.y }, { x: base.x + tx0 * s, y: top.y + 70 * s },
    { x: base.x + tx1 * s, y: top.y + 70 * s }, { x: base.x + bx1 * s, y: base.y },
  ], shade(stone, f));
  towerFace(-62, -30, -14, -8, 0.24);
  towerFace(-14, -8, 26, 14, 0);
  towerFace(26, 14, 62, 30, -0.32);
  ctx.strokeStyle = "rgba(60,40,25,0.5)";
  ctx.lineWidth = Math.max(1, 3.6 * s);
  for (let i = 1; i < 6; i++) {
    const t = i / 6, y = lerp(base.y, top.y + 70 * s, t), hw = lerp(62, 30, t) * s;
    ctx.beginPath(); ctx.moveTo(base.x - hw, y); ctx.lineTo(base.x + hw, y); ctx.stroke();
  }
  // Floating ring, slowly turning; it locks upright and glows once lit.
  ctx.save();
  ctx.translate(base.x, top.y + 26 * s);
  ctx.rotate(Math.sin(time * (lit ? 0.25 : 0.7)) * (lit ? 0.06 : 0.3));
  ctx.beginPath();
  ctx.ellipse(0, 0, 58 * s, 20 * s, 0, 0, Math.PI * 2);
  ctx.strokeStyle = lit ? beacon.hue : "#9aa0ae";
  ctx.lineWidth = Math.max(2, 10 * s);
  ctx.stroke();
  ctx.restore();
  const pulse = (lit ? 1 + Math.sin(time * 3) * 0.12 : 0.72) + ignite * 0.8;
  const orbR = Math.min(44, Math.max(3, 30 * s * pulse));
  const orb = ctx.createRadialGradient(base.x, top.y, 1, base.x, top.y, orbR * 2.6);
  orb.addColorStop(0, lit ? "#ffffff" : "#cfd4de");
  orb.addColorStop(0.35, lit ? beacon.hue : "#8d94a4");
  orb.addColorStop(1, "rgba(255,220,150,0)");
  ctx.beginPath();
  ctx.arc(base.x, top.y, orbR * 2.6, 0, Math.PI * 2);
  ctx.fillStyle = orb;
  ctx.fill();
  if (lit && s > 0.02) {
    ctx.fillStyle = "rgba(255,238,180,0.9)";
    for (let i=0;i<16;i++){
      const a = time*0.9 + i*2.399, rr = (44+((i*37)%46))*s;
      const px = base.x + Math.cos(a)*rr, py = top.y + 18*s + Math.sin(a*1.3)*34*s - ((time*22+i*29)%90)*s;
      ctx.globalAlpha = 0.35 + ((i*13)%10)/16;
      ctx.beginPath(); ctx.arc(px, py, Math.max(1, 3.2*s), 0, Math.PI*2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  if (base.depth < 1900) {
    drawPlaceLabel(ctx, { x: base.x, y: top.y - 58 * s }, beacon.name, lit ? "#ffe9a8" : "#e8ecf4");
  }
}

function drawShard(ctx, p, time) {
  // Cut crystal: four facets meeting at a bright spine.
  const s = Math.min(0.8, Math.max(0.03, p.scale));
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.sin(time * 1.8) * 0.4);
  const T = { x: 0, y: -34 * s }, R = { x: 15 * s, y: 0 }, B = { x: 0, y: 34 * s }, L = { x: -15 * s, y: 0 };
  const C = { x: -2 * s, y: -3 * s };
  polygon(ctx, [T, L, C], shade("#7be0d3", 0.34));
  polygon(ctx, [T, C, R], shade("#7be0d3", 0.05));
  polygon(ctx, [L, B, C], shade("#7be0d3", -0.12));
  polygon(ctx, [C, B, R], shade("#7be0d3", -0.38));
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = Math.max(1, 1.8 * s);
  ctx.beginPath(); ctx.moveTo(T.x, T.y); ctx.lineTo(C.x, C.y); ctx.lineTo(B.x, B.y); ctx.stroke();
  ctx.restore();
}

function drawPlaceLabel(ctx, p, text, color) {
  ctx.font = "600 15px Georgia, serif";
  ctx.textAlign = "center";
  const w = ctx.measureText(text).width + 22;
  ctx.fillStyle = "rgba(24,28,48,0.55)";
  ctx.beginPath();
  ctx.roundRect(p.x - w / 2, p.y - 13, w, 26, 13);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillText(text, p.x, p.y + 5);
}

// A villager: robe, hat, scarf and a carried lantern. Sized against the
// courier (~63 units): adults ~58, children ~42, so doorways and people
// agree with each other. The nearest neighbour gets a name and, when the
// courier is close, a speech bubble with their line.
function drawVillager(ctx, npc, pos, p, time, isSpeaker, state) {
  const s = p.scale * (npc.child ? 0.72 : 1);
  if (s < 0.02) return;
  const bob = Math.abs(Math.sin(time * 3.2 + npc.phase * 3)) * 3.2 * s;
  shadow(ctx, p, 26 * s);
  ctx.save();
  ctx.translate(p.x, p.y - bob);
  ctx.scale(pos.facing, 1);
  // Robe: a bell from shoulders to hem, with a shaded fold.
  polygon(ctx, [
    { x: -13 * s, y: -40 * s }, { x: 13 * s, y: -40 * s },
    { x: 19 * s, y: 0 }, { x: -19 * s, y: 0 },
  ], npc.robe);
  polygon(ctx, [
    { x: 3 * s, y: -40 * s }, { x: 13 * s, y: -40 * s },
    { x: 19 * s, y: 0 }, { x: 6 * s, y: 0 },
  ], "rgba(30,24,48,0.22)");
  // Belt and keeper trim.
  ctx.fillStyle = npc.trim || "#e8c98a";
  ctx.fillRect(-14.5 * s, -24 * s, 29 * s, 4.5 * s);
  // Scarf tails fluttering behind.
  const flutter = Math.sin(time * 5 + npc.phase * 5) * 4 * s;
  polygon(ctx, [
    { x: -8 * s, y: -44 * s }, { x: -22 * s, y: -34 * s + flutter },
    { x: -20 * s, y: -26 * s + flutter }, { x: -7 * s, y: -36 * s },
  ], npc.trim || "#e8a24a");
  // Head.
  ctx.beginPath();
  ctx.arc(0, -48 * s, 9.5 * s, 0, Math.PI * 2);
  ctx.fillStyle = "#eec39a";
  ctx.fill();
  // Hats: wide brim, hood, or a courier-style cap.
  if (npc.hat === "brim") {
    ctx.beginPath();
    ctx.ellipse(0, -54 * s, 17 * s, 4.6 * s, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#8a5a34";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -55 * s, 9 * s, Math.PI, 0);
    ctx.fillStyle = "#a06a3c";
    ctx.fill();
  } else if (npc.hat === "hood") {
    ctx.beginPath();
    ctx.arc(0, -49 * s, 12.5 * s, Math.PI * 0.95, Math.PI * 2.05);
    ctx.lineTo(11 * s, -38 * s);
    ctx.lineTo(-11 * s, -38 * s);
    ctx.closePath();
    ctx.fillStyle = npc.robe;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(1.5 * s, -47.5 * s, 8 * s, 0, Math.PI * 2);
    ctx.fillStyle = "#eec39a";
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(0, -52 * s, 10 * s, Math.PI, 0);
    ctx.fillStyle = npc.trim || "#33406e";
    ctx.fill();
    ctx.fillRect(2 * s, -53.5 * s, 14 * s, 3.4 * s);
  }
  // Arm out to a carried lantern, warm halo first.
  const lx = 24 * s;
  const ly = -26 * s + Math.sin(time * 2.6 + npc.phase * 4) * 2.4 * s;
  ctx.strokeStyle = npc.robe;
  ctx.lineWidth = 6.5 * s;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(9 * s, -38 * s);
  ctx.lineTo(lx - 3 * s, ly - 8 * s);
  ctx.stroke();
  const halo = ctx.createRadialGradient(lx, ly, 0, lx, ly, 26 * s);
  halo.addColorStop(0, "rgba(255,205,110,0.55)");
  halo.addColorStop(1, "rgba(255,205,110,0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(lx, ly, 26 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#4a3820";
  ctx.fillRect(lx - 4.6 * s, ly - 8 * s, 9.2 * s, 3 * s);
  ctx.fillStyle = "#ffd98a";
  ctx.fillRect(lx - 3.8 * s, ly - 5 * s, 7.6 * s, 9 * s);
  ctx.fillStyle = "#4a3820";
  ctx.fillRect(lx - 4.6 * s, ly + 4 * s, 9.2 * s, 2.6 * s);
  ctx.restore();

  // Name plate + speech bubble are drawn as an overlay in
  // drawWorldObjects so roofs never swallow them.
}

function drawSpeechBubble(ctx, cx, bottomY, text) {
  ctx.font = "600 14px Georgia, serif";
  const maxW = ctx.canvas.width > 760 ? 242 : 220; // phones: leave room for the minimap
  const words = text.split(" ");
  const lines = [];
  let line = "";
  for (const word of words) {
    const trial = line ? line + " " + word : word;
    if (ctx.measureText(trial).width > maxW - 28 && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  const w = Math.min(maxW, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 30);
  const h = lines.length * 19 + 16;
  const rightLimit = ctx.canvas.width > 760 ? ctx.canvas.width - w - 188 : ctx.canvas.width - w - 140; // clear of the minimap
  const x = Math.max(10, Math.min(cx - w / 2, rightLimit));
  const y = bottomY - h;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 13);
  ctx.fillStyle = "rgba(255,248,230,0.94)";
  ctx.fill();
  ctx.strokeStyle = "rgba(138,90,52,0.65)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 7, y + h - 1);
  ctx.lineTo(cx + 7, y + h - 1);
  ctx.lineTo(cx, y + h + 11);
  ctx.closePath();
  ctx.fillStyle = "rgba(255,248,230,0.94)";
  ctx.fill();
  ctx.fillStyle = "#4a3820";
  ctx.textAlign = "center";
  lines.forEach((l, i) => ctx.fillText(l, x + w / 2, y + 24 + i * 19));
}
