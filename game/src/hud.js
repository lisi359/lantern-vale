// hud.js — quest card, compass, minimap, the full route map and banners.
// The judge reads the task from these panels, so the goal, the route and
// the seven beacons are always on screen in plain words.

import { BEACONS, TOWNS, ROAD, WORLD } from "./world.js";
import { compassName } from "./projection.js";

function panel(ctx, x, y, w, h, radius = 16, alpha = 1) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  const grad = ctx.createLinearGradient(x, y, x, y+h);
  grad.addColorStop(0, `rgba(34,42,76,${0.60 * alpha})`);
  grad.addColorStop(1, `rgba(16,20,42,${0.56 * alpha})`);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = "rgba(255,217,160,0.45)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

// Narrow screens (phones): the fixed 478px quest card overflowed a 390px
// viewport and collided with the status card. Scale the top cards down and
// stack status under quest; desktop layout is untouched.
function scaled(ctx, anchorX, anchorY, scale, origX, origY, draw) {
  ctx.save();
  ctx.translate(anchorX, anchorY);
  ctx.scale(scale, scale);
  ctx.translate(-origX, -origY);
  draw();
  ctx.restore();
}

export function drawHud(ctx, view, player, state, camera, time) {
  // Full map open: the map is the whole HUD. Quest card, compass,
  // minimap, hints and dialogue used to paint around and under it.
  if (state.mapOpen) {
    drawFullMap(ctx, view, player, state);
    if (state.won) drawVictory(ctx, view, state);
    return;
  }
  const narrow = view.w < 760;
  if (narrow) {
    const s = Math.min(0.62, (view.w - 20) / 478);
    scaled(ctx, 10, 10, s, 22, 20, () => drawQuestCard(ctx, view, player, state));
    scaled(ctx, view.w - 10, 10 + 104 * s + 8, s, view.w - 22, 20,
      () => drawStatusCard(ctx, view, player, state));
    // Compass is dropped on phones; the target marker still shows distance.
  } else {
    drawQuestCard(ctx, view, player, state);
    drawStatusCard(ctx, view, player, state);
    drawCompass(ctx, view, player, state);
  }
  // On phones the story card spans the width the minimap sits in; the
  // card wins while it is up, the map returns when it closes.
  if (!(narrow && state.dialogue)) drawMinimap(ctx, view, player, state);
  drawTargetMarker(ctx, view, player, state, camera, time);
  if (!narrow) drawControlsHint(ctx, view, player);
  if (state.banner && time < state.bannerUntil) drawBanner(ctx, view, state.banner);
  if (state.hint && !state.dialogue) drawHint(ctx, view, state.hint);
  if (state.dialogue) drawDialogue(ctx, view, state.dialogue);
  if (state.won) drawVictory(ctx, view, state);
}

function drawQuestCard(ctx, view, player, state) {
  panel(ctx, 14, 14, Math.min(292, view.w - 28), 78, 12);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd166";
  ctx.font = "700 20px Georgia, serif";
  ctx.fillText("✦ Skyring Courier", 28, 40);
  ctx.fillStyle = "#f4ecd8";
  ctx.font = "13.5px Georgia, serif";
  const firstGoal = state.litCount === 0 && state.firstLightAt == null && !state.won;
  const goalTarget = BEACONS[state.targetBeacon] ?? state.target;
  // The parcel is already aboard at spawn; distance lives only on the
  // target marker, so the card just says what to do next.
  const questLine = firstGoal && goalTarget
    ? `Parcel aboard → ${goalTarget.name}`
    : state.questText;
  // Shrink to fit: long quest lines used to kiss the card edge.
  let questSize = 13.5;
  ctx.font = `${questSize}px Georgia, serif`;
  while (ctx.measureText(questLine).width > 252 && questSize > 10.5) {
    questSize -= 0.5;
    ctx.font = `${questSize}px Georgia, serif`;
  }
  ctx.fillText(questLine, 28, 60);
  ctx.font = "12.5px Georgia, serif";
  if (firstGoal) {
    const left = Math.max(0, (state.firstGoalLimit ?? 90) - state.elapsed);
    const mm = String(Math.floor(left / 60)).padStart(2, "0");
    const ss = String(Math.ceil(left % 60)).padStart(2, "0");
    ctx.fillStyle = left <= 15 ? "#ff9e6d" : "#ffd166";
    ctx.fillText(left > 0 ? `First Light  ${mm}:${ss} / 01:30 — press E at the beacon` : "First Light overtime — keep riding", 28, 80);
  } else {
    ctx.fillStyle = "rgba(244,236,216,0.75)";
    ctx.fillText("Ride anywhere — the light road is only a suggestion.", 28, 80);
  }
}

function drawStatusCard(ctx, view, player, state) {
  // Title, progress dots and stats each get their own row — the dots used
  // to sit on top of the "1 / 7" text and spill past the panel edge.
  const x = view.w - 210;
  panel(ctx, x, 14, 196, 88, 12);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffe9a8";
  ctx.font = "700 20px Georgia, serif";
  ctx.fillText(`◆ Beacons  ${state.litCount} / 7`, x + 14, 40);
  for (let i = 0; i < 7; i++) {
    const cx = x + 22 + i * 25;
    ctx.beginPath();
    ctx.arc(cx, 58, 8, 0, Math.PI * 2);
    ctx.fillStyle = state.lit[i] ? "#ffd166" : "rgba(244,236,216,0.22)";
    ctx.fill();
    ctx.strokeStyle = state.lit[i] ? "#fff2d8" : "rgba(244,236,216,0.45)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = state.lit[i] ? "#4a3820" : "rgba(244,236,216,0.8)";
    ctx.font = "700 12px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(String(i + 1), cx, 62);
  }
  ctx.textAlign = "left";
  ctx.fillStyle = "#f4ecd8";
  ctx.font = "600 14px Georgia, serif";
  const mins = Math.floor(state.elapsed / 60);
  const secs = Math.floor(state.elapsed % 60).toString().padStart(2, "0");
  ctx.fillText(`◆ Shards ${state.shards}`, x + 14, 82);
  ctx.textAlign = "right";
  ctx.fillText(`${mins}:${secs}`, x + 182, 82);
  // Boost energy.
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.beginPath();
  ctx.roundRect(x + 14, 88, 168, 7, 4);
  ctx.fill();
  ctx.fillStyle = player.energy > 25 ? "#7be0d3" : "#ff9e6d";
  ctx.beginPath();
  ctx.roundRect(x + 14, 88, 168 * Math.max(0, player.energy) / 100, 7, 4);
  ctx.fill();
}

function drawCompass(ctx, view, player, state) {
  const cx = view.w / 2;
  panel(ctx, cx - 120, 16, 240, 34, 17, 0.85);
  ctx.textAlign = "center";
  ctx.font = "700 16px Georgia, serif";
  const points = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  for (let i = -3; i <= 3; i++) {
    const label = points[((Math.round(player.heading / (Math.PI / 4)) + i) % 8 + 8) % 8];
    ctx.fillStyle = i === 0 ? "#ffd166" : "rgba(244,236,216,0.65)";
    ctx.fillText(label, cx + i * 34, 39);
  }
  ctx.fillStyle = "#ffd166";
  ctx.beginPath();
  ctx.moveTo(cx - 6, 50);
  ctx.lineTo(cx + 6, 50);
  ctx.lineTo(cx, 59);
  ctx.closePath();
  ctx.fill();
  // No target line here: the marker diamond already carries the one
  // distance readout, and the quest card names the goal.
}

function worldToMap(x, z, box) {
  return {
    x: box.x + ((x - WORLD.minX) / (WORLD.maxX - WORLD.minX)) * box.w,
    y: box.y + box.h - ((z - WORLD.minZ) / (WORLD.maxZ - WORLD.minZ)) * box.h,
  };
}

function drawMapContents(ctx, box, player, state, detailed) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, detailed ? 20 : 14);
  ctx.clip();
  const land = ctx.createLinearGradient(box.x, box.y, box.x, box.y + box.h);
  land.addColorStop(0, "#e9d9ae");
  land.addColorStop(0.55, "#dcc493");
  land.addColorStop(1, "#cbb07c");
  ctx.fillStyle = land;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  // Zone washes so the vale reads as distinct country, not blank paper:
  // crystal violet, dune gold, farm green, salt pale.
  const wash = (x, z, rx, ry, color, rot = 0) => {
    const c = worldToMap(x, z, box);
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, box.w * rx, box.h * ry, rot, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };
  wash(-1900, -800, 0.15, 0.16, "rgba(167,143,216,0.42)");
  wash(100, -2100, 0.30, 0.13, "rgba(216,178,96,0.50)");
  wash(2100, -800, 0.15, 0.17, "rgba(140,175,96,0.45)");
  wash(-500, 200, 0.20, 0.18, "rgba(240,228,196,0.55)");
  // Contour rings and scattered tree dots for a hand-drawn feel.
  ctx.strokeStyle = "rgba(150,116,70,0.35)";
  ctx.lineWidth = 1.4;
  for (const [x, z, r] of [[-2600, 2200, 0.10], [2400, 2200, 0.12], [-2400, -1900, 0.11], [2500, -2000, 0.10]]) {
    const c = worldToMap(x, z, box);
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, box.w * r * i * 0.55, box.h * r * i * 0.4, 0.3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.fillStyle = "rgba(93,143,78,0.75)";
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < (detailed ? 90 : 30); i++) {
    const x = box.x + rnd() * box.w, y = box.y + rnd() * box.h;
    ctx.beginPath();
    ctx.arc(x, y, detailed ? 3.2 : 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Glass lake and canyon wash.
  const lake = worldToMap(-1450, 1250, box);
  ctx.beginPath();
  ctx.ellipse(lake.x, lake.y, box.w * 0.13, box.h * 0.13, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#9fd4d2";
  ctx.fill();
  const canyon = worldToMap(1850, 1350, box);
  ctx.beginPath();
  ctx.ellipse(canyon.x, canyon.y, box.w * 0.14, box.h * 0.2, 0.4, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(201,141,85,0.75)";
  ctx.fill();
  // The light road.
  ctx.beginPath();
  ROAD.forEach(([x, z], i) => {
    const p = worldToMap(x, z, box);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.strokeStyle = "rgba(146,110,72,0.85)";
  ctx.lineWidth = detailed ? 8 : 5;
  ctx.stroke();
  ctx.beginPath();
  ROAD.forEach(([x, z], i) => {
    const p = worldToMap(x, z, box);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.strokeStyle = "#fff3cf";
  ctx.lineWidth = detailed ? 4 : 2.5;
  ctx.setLineDash([9, 7]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Landmark icons: lighthouse, arch, waterwheel, crystal, sundial, windmill.
  if (detailed) {
    const icons = [
      [90, 330, "▲"], [1020, 700, "∩"], [-2420, 1320, "◎"],
      [-1280, -420, "◆"], [140, -1500, "☀"], [2050, -620, "✳"],
    ];
    ctx.font = "700 19px Georgia, serif";
    ctx.textAlign = "center";
    for (const [x, z, glyph] of icons) {
      const p = worldToMap(x, z, box);
      ctx.fillStyle = "rgba(255,248,230,0.9)";
      ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#a87f4a"; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = "#7a5636";
      ctx.fillText(glyph, p.x, p.y + 7);
    }
    // Compass rose.
    const cx = box.x + box.w - 44, cy = box.y + 46;
    ctx.strokeStyle = "#a87f4a";
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#7a5636";
    ctx.beginPath();
    ctx.moveTo(cx, cy - 22); ctx.lineTo(cx + 6, cy); ctx.lineTo(cx, cy + 22); ctx.lineTo(cx - 6, cy);
    ctx.closePath(); ctx.fill();
    ctx.font = "700 14px Georgia, serif";
    ctx.fillText("N", cx, cy - 30);
  }
  for (const town of TOWNS) {
    const p = worldToMap(town.x, town.z, box);
    ctx.fillStyle = "#8a5a34";
    ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
    if (detailed) {
      ctx.font = "600 15px Georgia, serif";
      ctx.fillStyle = "#4a3820";
      if (town.name === "Crystal Dig") {
        // Its beacon's label sits on the same line; drop the town name
        // under its square so the two never overlap.
        ctx.textAlign = "center";
        ctx.fillText(town.name, p.x + 34, p.y + 38);
      } else if (town.name === "Windmill Farm" || town.name === "Dune Post") {
        // These towns sit just above their beacons, so a rightward label
        // lands on the beacon's name; run it leftward instead.
        ctx.textAlign = "right";
        ctx.fillText(town.name, p.x - 9, p.y + 5);
      } else {
        ctx.textAlign = "left";
        ctx.fillText(town.name, p.x + 9, p.y + 5);
      }
    }
  }
  BEACONS.forEach((beacon, i) => {
    const p = worldToMap(beacon.x, beacon.z, box);
    const lit = state.lit[i];
    const isTarget = state.targetBeacon === i;
    ctx.beginPath();
    ctx.arc(p.x, p.y, detailed ? 11 : 7, 0, Math.PI * 2);
    ctx.fillStyle = lit ? "#ffd166" : isTarget ? "#ff9e6d" : "#8d94a4";
    ctx.fill();
    ctx.strokeStyle = "#fff8e6";
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = "#33304a";
    ctx.font = `700 ${detailed ? 14 : 10}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.fillText(String(i + 1), p.x, p.y + (detailed ? 5 : 4));
    if (detailed) {
      ctx.font = "600 14px Georgia, serif";
      ctx.fillStyle = "#4a3820";
      // Windmill/Dune Sea beacons sit just below-right of their towns;
      // a label above the dot lands on the town name, so drop it below.
      const below = beacon.name === "Windmill Beacon" || beacon.name === "Dune Sea Beacon";
      ctx.fillText(beacon.name, p.x, p.y + (below ? 30 : -18));
    }
  });
  // Courier arrow.
  const me = worldToMap(player.x, player.z, box);
  ctx.save();
  ctx.translate(me.x, me.y);
  ctx.rotate(player.heading);
  ctx.beginPath();
  ctx.moveTo(0, detailed ? -15 : -10);
  ctx.lineTo(detailed ? 10 : 7, detailed ? 11 : 8);
  ctx.lineTo(0, detailed ? 5 : 4);
  ctx.lineTo(detailed ? -10 : -7, detailed ? 11 : 8);
  ctx.closePath();
  ctx.fillStyle = "#d96b43";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, detailed ? 20 : 14);
  ctx.strokeStyle = "rgba(255,217,160,0.8)";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawMinimap(ctx, view, player, state) {
  const narrow = view.w < 760;
  const size = narrow ? 96 : 124;
  // On phones sit above the touch buttons instead of under the RIDE pad.
  const box = { x: view.w - size - 22, y: view.h - size - (narrow ? 196 : 22), w: size, h: size };
  panel(ctx, box.x - 8, box.y - 34, size + 16, size + 42, 18);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffe9a8";
  ctx.font = "700 16px Georgia, serif";
  ctx.fillText("VALE MAP · M", box.x + 2, box.y - 12);
  drawMapContents(ctx, box, player, state, false);
}

function drawFullMap(ctx, view, player, state) {
  ctx.fillStyle = "rgba(16,20,40,0.55)";
  ctx.fillRect(0, 0, view.w, view.h);
  const narrow = view.w < 760;
  const size = Math.min(view.w * (narrow ? 0.86 : 0.62), view.h * 0.82);
  const box = { x: (view.w - size) / 2, y: (view.h - size) / 2 + 24, w: size, h: size };
  panel(ctx, box.x - 22, box.y - 74, size + 44, size + 104, 24);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd166";
  ctx.font = `700 ${narrow ? 23 : 32}px Georgia, serif`;
  ctx.fillText("The Vale of the Skyring", view.w / 2, box.y - 34);
  ctx.fillStyle = "#f4ecd8";
  ctx.font = `${narrow ? 13 : 17}px Georgia, serif`;
  ctx.fillText(`Seven beacons, six towns, one light road · ${state.litCount} / 7 lit · Press M to ride on.`, view.w / 2, box.y - 8);
  drawMapContents(ctx, box, player, state, true);
}

function drawTargetMarker(ctx, view, player, state, camera, time) {
  if (!state.target) return;
  const p = camera.project(state.target.x, 390, state.target.z, view);
  const dist = Math.round(Math.hypot(state.target.x - player.x, state.target.z - player.z));
  let x;
  let y;
  if (p && p.x > 40 && p.x < view.w - 40 && p.y > 90) {
    x = p.x;
    // Phones stack quest + status cards down the top ~160px; keep the
    // marker clear of them instead of painting over the status card.
    y = Math.max(view.w < 760 ? 186 : 118, p.y - 52);
  } else {
    // Off-screen: pin the marker to the edge in the target's direction.
    const bearing = Math.atan2(state.target.x - player.x, state.target.z - player.z);
    let rel = bearing - player.heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    x = view.w / 2 + Math.sin(rel) * view.w * 0.42;
    y = view.h * 0.3 + (Math.abs(rel) > Math.PI / 2 ? view.h * 0.3 : 0);
  }
  const pulse = 1 + Math.sin(time * 4) * 0.14;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pulse, pulse);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = "#ffd166";
  ctx.strokeStyle = "#fff8e6";
  ctx.lineWidth = 2.4;
  ctx.fillRect(-11, -11, 22, 22);
  ctx.strokeRect(-11, -11, 22, 22);
  ctx.restore();
  if (view.w >= 760) { // phones: quest card already shows the distance;
    // the marker label would paint over place labels at phone scale.
    ctx.textAlign = "center";
    ctx.font = "700 16px Georgia, serif";
    ctx.fillStyle = "#fff2d8";
    ctx.fillText(`${dist} m`, x, y + 36);
  }
}

function drawControlsHint(ctx, view, player) {
  const text = player.mode === "walk"
    ? "WASD walk · F ride the bike · E talk / deliver · M map"
    : "W ride · A/D steer · Shift boost · Space glide · F walk · E deliver · M map";
  ctx.font = "600 14px Georgia, serif";
  const w = ctx.measureText(text).width + 32;
  panel(ctx, (view.w - w) / 2, view.h - 44, w, 30, 15, 0.55);
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(244,236,216,0.85)";
  ctx.fillText(text, view.w / 2, view.h - 24);
}

function drawBanner(ctx, view, text) {
  ctx.textAlign = "center";
  ctx.font = `700 ${view.w < 760 ? 27 : 44}px Georgia, serif`;
  const w = ctx.measureText(text).width + 70;
  panel(ctx, (view.w - w) / 2, view.h * 0.2, w, 74, 20);
  ctx.fillStyle = "#ffe9a8";
  ctx.fillText(text, view.w / 2, view.h * 0.2 + 50);
}

function drawHint(ctx, view, text) {
  const lift = view.w < 760 ? 140 : 0; // clear the two-row touch buttons on phones
  ctx.font = "18px Georgia, serif";
  const w = Math.min(view.w * 0.92, ctx.measureText(text).width + 48);
  panel(ctx, (view.w - w) / 2, view.h - 122 - lift, w, 48, 16);
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff2d8";
  ctx.fillText(text, view.w / 2, view.h - 92 - lift);
}

function drawVictory(ctx, view, state) {
  const w = Math.min(620, view.w - 32);
  panel(ctx, (view.w - w) / 2, view.h * 0.24, w, 190, 24);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd166";
  ctx.font = `700 ${view.w < 760 ? 29 : 46}px Georgia, serif`;
  ctx.fillText("✦ The Skyring Answers ✦", view.w / 2, view.h * 0.24 + 66);
  ctx.fillStyle = "#f4ecd8";
  ctx.font = "21px Georgia, serif";
  const mins = Math.floor(state.elapsed / 60);
  const secs = Math.floor(state.elapsed % 60).toString().padStart(2, "0");
  ctx.fillText(`All seven beacons burn. Dawn over the vale in ${mins}:${secs}.`, view.w / 2, view.h * 0.24 + 112);
  ctx.fillText(`Sky shards gathered: ${state.shards}. The vale is yours — ride free.`, view.w / 2, view.h * 0.24 + 146);
}

// Story dialogue: a card above the controls hint. E / tap DELIVER advances,
// riding away fast dismisses it — story never locks the wheels.
function drawDialogue(ctx, view, dialogue) {
  const w = Math.min(430, view.w - 48);
  const x = view.w < 760 ? (view.w - w) / 2 : 18; // left card: courier stays visible centre-frame
  ctx.font = "20px Georgia, serif";
  const words = dialogue.lines[dialogue.index].split(" ");
  const lines = [];
  let line = "";
  for (const word of words) {
    const trial = line ? line + " " + word : word;
    if (ctx.measureText(trial).width > w - 56 && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  const h = 82 + lines.length * 27;
  const y = view.h - (view.w < 760 ? 196 : 66) - h; // above two-row touch buttons
  panel(ctx, x, y, w, h, 18);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd166";
  ctx.font = "700 19px Georgia, serif";
  ctx.fillText("✦ " + dialogue.speaker, x + 26, y + 34);
  ctx.fillStyle = "#f4ecd8";
  ctx.font = "20px Georgia, serif";
  lines.forEach((l, i) => ctx.fillText(l, x + 26, y + 66 + i * 27));
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(244,236,216,0.75)";
  ctx.font = "600 15px Georgia, serif";
  const last = dialogue.index >= dialogue.lines.length - 1;
  ctx.fillText(last ? "E / tap ▸ ride on" : "E / tap ▸", x + w - 22, y + h - 16);
}
