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
  salt: ["#b9b3a4", "#b6b0a1", "#bcb6a7"],
  canyon: ["#a98a76", "#a1816e", "#b2917d"],
  lake: ["#95b0b5", "#93aeb3", "#97b2b6"],
  crystal: ["#a49dbd", "#9c95b4", "#aca5c4"],
  dune: ["#bda888", "#b5a07f", "#c5b090"],
  farm: ["#93a37e", "#8b9b76", "#9cab86"],
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth01 = (v) => { const t = clamp01(v); return t * t * (3 - 2 * t); };
const HEX_RGB = new Map();
function rgb(hex) {
  let c = HEX_RGB.get(hex);
  if (!c) { c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); HEX_RGB.set(hex, c); }
  return c;
}
function mixHex(a, b, t) {
  const A = rgb(a), B = rgb(b);
  return `rgb(${Math.round(lerp(A[0], B[0], t))},${Math.round(lerp(A[1], B[1], t))},${Math.round(lerp(A[2], B[2], t))})`;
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
  sky.addColorStop(0, mixHex("#28345f", "#5b91cf", dawn));
  sky.addColorStop(0.45, mixHex("#7470a1", "#aecbea", dawn));
  sky.addColorStop(0.8, mixHex("#dd9b78", "#ffd08d", dawn));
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
  drawMountains(ctx, view, camera, 0.32, "#6d6a96", 0.11);
  drawMountains(ctx, view, camera, 0.55, "#57557e", 0.075);
  drawClouds(ctx, view, camera, time);
  drawBirds(ctx, view, camera, time);
  // Warm haze band where sky meets ground softens the horizon line.
  const haze = ctx.createLinearGradient(0, view.horizon - view.h*0.09, 0, view.horizon + view.h*0.05);
  haze.addColorStop(0, "rgba(255,214,160,0)");
  haze.addColorStop(0.72, `rgba(255,214,160,${lerp(0.20, 0.42, dawn).toFixed(3)})`);
  haze.addColorStop(1, "rgba(255,226,180,0)");
  ctx.fillStyle = haze;
  ctx.fillRect(0, view.horizon - view.h*0.09, view.w, view.h*0.14);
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
    cy: view.h * 0.16,
    rx: view.w * 0.46,
    ry: view.h * 0.30,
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

function drawMountains(ctx, view, camera, parallax, color, heightShare) {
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
  ctx.globalAlpha = 0.82;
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

export function drawGround(ctx, view, camera, player, state) {
  const cell = 150;
  const radius = 3700;
  const base = ctx.createLinearGradient(0, view.horizon, 0, view.h);
  const warm = smooth01(dawnOf(state));
  base.addColorStop(0, mixHex("#b3a894", "#e6cf9f", warm));
  base.addColorStop(1, mixHex("#8f8272", "#c9a86f", warm));
  ctx.fillStyle = base;
  ctx.fillRect(0, view.horizon, view.w, view.h - view.horizon);
  // Distant mesas on the horizon line, so the far plain is never empty.
  for (let i = 0; i < 11; i++) {
    const mx = ((i * 197 - camera.heading * 520) % (view.w + 320) + view.w + 320) % (view.w + 320) - 160;
    const mw = 90 + (i % 4) * 55;
    const mh = 16 + (i % 3) * 11;
    polygon(ctx, [
      { x: mx - mw / 2, y: view.horizon + 3 }, { x: mx - mw * 0.32, y: view.horizon - mh },
      { x: mx + mw * 0.34, y: view.horizon - mh }, { x: mx + mw / 2, y: view.horizon + 3 },
    ], i % 2 ? "rgba(168,110,70,0.75)" : "rgba(150,96,62,0.7)");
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
    polygon(ctx, item.corners, palette[Math.floor(item.tone * 3) % 3]);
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
    const sy = view.horizon + 8 + ((i * 37) % 46);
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
  drawRoad(ctx, view, camera, player);
  drawGroundDetail(ctx, view, camera, player);
  // Warm haze pooling under the horizon so the far plain melts into the
  // sky instead of ending in a hard empty sand band.
  const pool = ctx.createLinearGradient(0, view.horizon, 0, view.horizon + view.h * 0.2);
  pool.addColorStop(0, `rgba(255,222,175,${lerp(0.2, 0.34, warm).toFixed(3)})`);
  pool.addColorStop(1, "rgba(255,222,175,0)");
  ctx.fillStyle = pool;
  ctx.fillRect(0, view.horizon, view.w, view.h * 0.2);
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
function drawRoad(ctx, view, camera, player) {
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
    const nx = (-dz / len) * 25;
    const nz = (dx / len) * 25;
    const corners = [
      camera.projectGround(ax - nx, az - nz, view),
      camera.projectGround(ax + nx, az + nz, view),
      camera.projectGround(bx + nx, bz + nz, view),
      camera.projectGround(bx - nx, bz - nz, view),
    ];
    quads.push({ corners, depth: Math.hypot(ax - camera.x, az - camera.z) });
  }
  quads.sort((a, b) => b.depth - a.depth);
  for (const quad of quads) {
    polygon(ctx, quad.corners, "rgba(255,214,140,0.5)");
    polygon(ctx, quad.corners.map((p, i) => ({
      x: p.x + (quad.corners[(i + 2) % 4].x - p.x) * 0.32,
      y: p.y + (quad.corners[(i + 2) % 4].y - p.y) * 0.32,
    })), "rgba(255,240,200,0.75)");
  }
  // Lantern posts of light along the road edges, pulsing toward the target.
  for (let i = 0; i < points.length; i += 2) {
    const [ax, az] = points[i];
    if (Math.hypot(ax-player.x, az-player.z) > 1900) continue;
    const p = camera.project(ax, 26, az, view);
    if (!p) continue;
    const r = Math.max(1.2, 7*p.scale);
    const g = ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r*3.4);
    g.addColorStop(0,"rgba(255,240,200,0.9)"); g.addColorStop(1,"rgba(255,214,140,0)");
    ctx.fillStyle=g; ctx.beginPath(); ctx.arc(p.x,p.y,r*3.4,0,Math.PI*2); ctx.fill();
  }
}

// ---- Solid things: scenery, houses, beacon towers, shards ----
// All of them are collected, sorted far-to-near and painted in one pass so
// a crystal can stand in front of a house and a house in front of a tower.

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
  ctx.rotate(item.lean * 0.4);
  if (item.kind === "pillar" || item.kind === "arch") {
    const w = 33 * s;
    const h = (item.kind === "arch" ? 190 : 145) * s;
    polygon(ctx, [
      { x: -w, y: 0 }, { x: -w * 0.62, y: -h }, { x: w * 0.5, y: -h * 1.04 }, { x: w, y: 0 },
    ], item.tone > 0.5 ? "#b4703f" : "#a25f33");
    polygon(ctx, [
      { x: w * 0.12, y: 0 }, { x: w * 0.3, y: -h * 0.98 }, { x: w * 0.5, y: -h * 1.04 }, { x: w, y: 0 },
    ], "rgba(255,205,150,0.5)");
    ctx.fillStyle = "rgba(90,45,20,0.55)";
    for (let i = 1; i < 5; i++) ctx.fillRect(-w * 0.8, -h * i * 0.19, w * 1.5, Math.max(1, 4 * s));
  } else if (item.kind === "crystal") {
    const h = 96 * s;
    for (const [off, share, color] of [[-26, 0.62, "#8f7fd6"], [0, 1, "#b7a6f2"], [28, 0.74, "#7be0d3"]]) {
      polygon(ctx, [
        { x: (off - 17) * s, y: 0 }, { x: off * s, y: -h * share }, { x: (off + 17) * s, y: 0 },
      ], color);
      polygon(ctx, [
        { x: off * s, y: -h * share }, { x: (off + 17) * s, y: 0 }, { x: off * s, y: 0 },
      ], "rgba(255,255,255,0.45)");
    }
  } else if (item.kind === "tree") {
    // ~120 units at size 1: about two couriers, below roofline. Cap the
    // scatter size so a near-camera tree never towers over the houses.
    const ts = p.scale * Math.min(item.size, 1.12);
    ctx.fillStyle = "#6d4a2f";
    ctx.fillRect(-4 * ts, -40 * ts, 8 * ts, 40 * ts);
    for (const [y, r, color] of [[-54, 34, "#4d7c43"], [-80, 26, "#5d8f4e"], [-102, 18, "#6fa35a"]]) {
      ctx.beginPath();
      ctx.arc(0, y * ts, r * ts, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
  } else if (item.kind === "cactus") {
    ctx.strokeStyle = "#4e7d4a";
    ctx.lineWidth = Math.max(2, 12 * s);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -60 * s);
    ctx.moveTo(0, -36 * s);
    ctx.lineTo(-20 * s, -36 * s);
    ctx.lineTo(-20 * s, -52 * s);
    ctx.moveTo(0, -44 * s);
    ctx.lineTo(19 * s, -44 * s);
    ctx.lineTo(19 * s, -62 * s);
    ctx.stroke();
  } else if (item.kind === "bone") {
    ctx.strokeStyle = "#f4ead2";
    ctx.lineWidth = Math.max(2, 9 * s);
    ctx.beginPath();
    ctx.arc(0, 0, 50 * s, Math.PI, Math.PI * 1.92);
    ctx.stroke();
    for (let i = 0; i < 5; i++) {
      const a = Math.PI + i * 0.42;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 50 * s, Math.sin(a) * 50 * s);
      ctx.lineTo(Math.cos(a) * 66 * s, Math.sin(a) * 66 * s);
      ctx.stroke();
    }
  } else if (item.kind === "reed") {
    ctx.strokeStyle = "#5d8f6e";
    ctx.lineWidth = Math.max(1.4, 5 * s);
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 13 * s, 0);
      ctx.quadraticCurveTo(i * 15 * s, -34 * s, (i * 19 + Math.sin(time + i) * 5) * s, -56 * s);
      ctx.stroke();
    }
  } else if (item.kind === "shrub") {
    for (const [x, y, r] of [[-19, -15, 21], [6, -23, 27], [24, -12, 18]]) {
      ctx.beginPath();
      ctx.arc(x * s, y * s, r * s, 0, Math.PI * 2);
      ctx.fillStyle = item.tone > 0.5 ? "#7d9b57" : "#6d8a4c";
      ctx.fill();
    }
  } else {
    const w = 38 * s;
    polygon(ctx, [
      { x: -w, y: 0 }, { x: -w * 0.5, y: -36 * s }, { x: w * 0.34, y: -46 * s }, { x: w, y: 0 },
    ], item.tone > 0.5 ? "#9a7a5c" : "#86664c");
    polygon(ctx, [
      { x: -w * 0.5, y: -36 * s }, { x: w * 0.34, y: -46 * s }, { x: w * 0.2, y: -12 * s }, { x: -w * 0.3, y: -7 * s },
    ], "rgba(255,230,190,0.4)");
  }
  ctx.restore();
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
  const ridgeA = corner(0, house.h + house.w * 0.34, -hd);
  const ridgeB = corner(0, house.h + house.w * 0.34, hd);
  if (!ridgeA || !ridgeB) return;
  shadow(ctx, base[2], house.w * base[2].scale * 0.55);
  const wall = house.wall || ["#e8dcc4", "#d9c8a6", "#cbb68f"];
  const roof = house.roof || [house.roofs, house.roofs];
  polygon(ctx, [base[0], base[1], top[1], top[0]], wall[0]);
  polygon(ctx, [base[1], base[2], top[2], top[1]], wall[1]);
  polygon(ctx, [base[2], base[3], top[3], top[2]], wall[2]);
  // Roof tile rows on the big slope, so the colour has a surface to it.
  polygon(ctx, [top[0], top[1], ridgeA], roof[1]);
  polygon(ctx, [top[1], top[2], ridgeB, ridgeA], roof[0]);
  polygon(ctx, [top[2], top[3], ridgeB], roof[1]);
  if (top[1].scale > 0.05) {
    ctx.strokeStyle = "rgba(70,35,20,0.22)";
    ctx.lineWidth = Math.max(1, 2.2 * top[1].scale);
    for (const t of [0.3, 0.55, 0.8]) {
      ctx.beginPath();
      ctx.moveTo(top[1].x + (ridgeA.x - top[1].x) * t, top[1].y + (ridgeA.y - top[1].y) * t);
      ctx.lineTo(top[2].x + (ridgeB.x - top[2].x) * t, top[2].y + (ridgeB.y - top[2].y) * t);
      ctx.stroke();
    }
    // Sunlit ridge cap.
    ctx.strokeStyle = "rgba(255,230,190,0.65)";
    ctx.lineWidth = Math.max(1.2, 3 * top[1].scale);
    ctx.beginPath();
    ctx.moveTo(ridgeA.x, ridgeA.y);
    ctx.lineTo(ridgeB.x, ridgeB.y);
    ctx.stroke();
  }
  const hs = top[1].scale;
  if (hs > 0.035) {
    // Chimney with a lazy smoke curl, door, and warm window lanterns.
    ctx.fillStyle = "#8a6a52";
    ctx.fillRect(ridgeA.x + 18*hs, ridgeA.y - 30*hs, 13*hs, 34*hs);
    for (let i=0;i<4;i++){
      ctx.fillStyle = `rgba(255,244,226,${0.2 - i*0.04})`;
      ctx.beginPath();
      ctx.ellipse(ridgeA.x+(24+i*8)*hs, ridgeA.y-(36+i*11)*hs, (4.5+i*2.2)*hs, (3+i*1.5)*hs, 0, 0, Math.PI*2);
      ctx.fill();
    }
    ctx.fillStyle = "#6b4a30";
    // Door 58 units tall: just under one courier (~63), footed on the
    // ground and interpolated onto the wall face so it never floats
    // beside the house at glancing angles.
    const doorX = top[2].x + (top[3].x - top[2].x) * 0.16;
    const doorTopY = top[2].y + (top[3].y - top[2].y) * 0.16;
    ctx.fillRect(doorX, doorTopY + (house.h - 58)*hs, 24*hs, 58*hs);
  }
  if (hs > 0.05 && hs < 1.35) {
    // Arched warm windows: a glowing pane with a sill and a soft halo.
    // (The old flat rectangle with cross mullions read as a "+" sign.)
    const s = hs;
    for (const [wx, wy] of [
      [top[1].x + (top[2].x - top[1].x) * 0.38 - 10 * s, top[1].y + (top[2].y - top[1].y) * 0.38 + 26 * s],
      [top[2].x + (top[3].x - top[2].x) * 0.42 - 10 * s, top[2].y + (top[3].y - top[2].y) * 0.42 + 26 * s],
    ]) {
      const ww = 19 * s;
      const wh = 27 * s;
      if (house.lit) {
        const glow = ctx.createRadialGradient(wx + ww / 2, wy + wh / 2, 1, wx + ww / 2, wy + wh / 2, 52 * s);
        glow.addColorStop(0, "rgba(255,206,110,0.8)");
        glow.addColorStop(1, "rgba(255,206,110,0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(wx + ww / 2, wy + wh / 2, 52 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      // Timber frame with an arched top.
      ctx.beginPath();
      ctx.moveTo(wx - 2.5 * s, wy + wh);
      ctx.lineTo(wx - 2.5 * s, wy + ww / 2);
      ctx.arc(wx + ww / 2, wy + ww / 2, ww / 2 + 2.5 * s, Math.PI, 0);
      ctx.lineTo(wx + ww + 2.5 * s, wy + wh);
      ctx.closePath();
      ctx.fillStyle = "#6b4a30";
      ctx.fill();
      // Pane: warm gradient when lit, dusk glass when dark.
      ctx.beginPath();
      ctx.moveTo(wx, wy + wh);
      ctx.lineTo(wx, wy + ww / 2);
      ctx.arc(wx + ww / 2, wy + ww / 2, ww / 2, Math.PI, 0);
      ctx.lineTo(wx + ww, wy + wh);
      ctx.closePath();
      if (house.lit) {
        const pane = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        pane.addColorStop(0, "#fff3c4");
        pane.addColorStop(0.55, "#ffd98a");
        pane.addColorStop(1, "#f2a94e");
        ctx.fillStyle = pane;
      } else {
        ctx.fillStyle = "#5d6a86";
      }
      ctx.fill();
      // Curtain swag across the top of the pane, and a sill below.
      ctx.beginPath();
      ctx.moveTo(wx, wy + ww * 0.42);
      ctx.quadraticCurveTo(wx + ww / 2, wy + ww * 0.95, wx + ww, wy + ww * 0.42);
      ctx.lineTo(wx + ww, wy);
      ctx.lineTo(wx, wy);
      ctx.closePath();
      ctx.fillStyle = house.lit ? "rgba(190,90,50,0.55)" : "rgba(40,46,70,0.5)";
      ctx.fill();
      ctx.fillStyle = "#7d5a38";
      ctx.fillRect(wx - 4 * s, wy + wh, ww + 8 * s, 4 * s);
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
  const ignite = lit && Number.isFinite(litAt) && time >= litAt
    ? Math.max(0, 1 - (time - litAt) / 0.85) : 0;
  if (lit || isTarget) {
    // Beam leans to the Skyring itself: lit towers visibly feed the ring.
    const beamW = Math.max(2, Math.min(15, 12 * s));
    drawBeamToRing(ctx, view, camera, top.x, top.y,
      lit ? beacon.hue : "#ffe9a8",
      lit ? 0.55 + ignite * 0.35 : 0.22, beamW, ignite);
  }
  polygon(ctx, [
    { x: base.x - 62 * s, y: base.y }, { x: base.x - 30 * s, y: top.y + 70 * s },
    { x: base.x + 30 * s, y: top.y + 70 * s }, { x: base.x + 62 * s, y: base.y },
  ], lit ? "#8d7a63" : "#7a746e");
  polygon(ctx, [
    { x: base.x + 4 * s, y: base.y }, { x: base.x + 16 * s, y: top.y + 70 * s },
    { x: base.x + 30 * s, y: top.y + 70 * s }, { x: base.x + 62 * s, y: base.y },
  ], "rgba(255,220,170,0.45)");
  ctx.fillStyle = "rgba(60,40,25,0.5)";
  for (let i = 1; i < 6; i++) {
    const y = base.y - (base.y - top.y - 70 * s) * (i / 6);
    ctx.fillRect(base.x - (62 - i * 5) * s, y, (124 - i * 10) * s, Math.max(1, 4 * s));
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
  const s = Math.min(0.8, Math.max(0.03, p.scale));
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.sin(time * 1.8) * 0.4);
  polygon(ctx, [
    { x: 0, y: -34 * s }, { x: 15 * s, y: 0 }, { x: 0, y: 34 * s }, { x: -15 * s, y: 0 },
  ], "#7be0d3");
  polygon(ctx, [
    { x: 0, y: -34 * s }, { x: 15 * s, y: 0 }, { x: 0, y: 0 },
  ], "rgba(255,255,255,0.75)");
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
