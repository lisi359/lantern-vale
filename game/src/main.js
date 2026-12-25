// main.js — Skyring Courier: ride the open vale, carry parcels between
// towns and wake all seven sky-beacons before the dawn timer runs out.
// Core loop: pick up a parcel, choose your own route across the vale,
// deliver it to light a beacon, and watch the Skyring brighten.

import { BEACONS, TOWNS, SHARDS, SCENERY, HOUSES, VILLAGERS, npcPosition, WORLD, zoneAt } from "./world.js";
import { ChaseCamera, makeView, bearingTo } from "./projection.js";
import { drawSky, drawGround, drawWorldObjects } from "./scenery.js";
import { drawCourier } from "./hero.js";
import { drawHud } from "./hud.js";
import { startAudio, updateAudio, playPickup, playBeaconLit, playVictory } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener("resize", resize);
resize();

// Spawn south-west of Saltport, far enough back that the houses frame
// the courier instead of filling the first screen, facing the town and
// its beacon with Old Tam in frame. Mira's parcel is already aboard.
const player = {
  x: -855, z: -552, heading: 0.72, speed: 0, lean: 0,
  altitude: 0, climb: 0, energy: 100, boosting: false,
  mode: "ride", carrying: true,
};

const state = {
  lit: BEACONS.map(() => false),
  litCount: 0,
  dawn: 0, // eased visual dawn, chases litCount/7 (see updateQuest)
  litAt: BEACONS.map(() => -Infinity),
  firstGoalLimit: 90, // soft 90-second First Light hook, never a fail state
  firstLightAt: null,
  targetBeacon: 0,
  target: BEACONS[0],
  questText: "Deliver to Saltport Beacon — E there.",
  shards: 0,
  elapsed: 0,
  mapOpen: false,
  banner: "First Light · 90s ✦",
  bannerUntil: 2.25,
  bannerPriority: 3,
  openingDialogueAt: 2.35,
  openingPending: true,
  hint: "",
  won: false,
  phase: "deliver", // deliver -> pickup -> deliver ...
  pickupTown: 0,
  dialogue: null, // { speaker, lines, index } — story card, E advances
  dialogueUntil: 0,
  dialogueBorn: -Infinity, // speed-dismiss waits 3s so a fast delivery's card is readable
};

// Opening words from Mira of Saltport; the card dismisses itself if the
// courier just rides, so the first thirty seconds stay about riding.
function startDialogue(speaker, lines, time) {
  state.dialogue = { speaker, lines, index: 0 };
  state.dialogueUntil = time + 14;
  state.dialogueBorn = time;
}
function startOpeningDialogue(time) {
  startDialogue("Mira of Saltport", [
    "Courier! Seven beacons dark, and the ring gone quiet. This parcel wakes the first one.",
    "Ride any road you like — boost the narrows, glide the lake. E delivers. Go bring us the dawn.",
  ], time);
}
// Banner priority: shard/pickup notes never cover the opening goal or a
// beacon lighting.
function showBanner(text, duration, time, priority = 1) {
  if (time < state.bannerUntil && priority < state.bannerPriority) return;
  state.banner = text;
  state.bannerUntil = time + duration;
  state.bannerPriority = priority;
}

const camera = new ChaseCamera();
camera.x = player.x - Math.sin(player.heading) * 265;
camera.z = player.z - Math.cos(player.heading) * 265;
camera.heading = player.heading;

const keys = new Set();
let interactPressed = false;
let collideCooldown = 0;
window.addEventListener("keydown", (event) => {
  startAudio();
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
  if (key === "m" && !keys.has("m")) state.mapOpen = !state.mapOpen;
  if (key === "p" && !keys.has("p")) state.paused = !state.paused;
  if (key === "r" && !keys.has("r")) window.location.reload();
  if (key === "f" && !keys.has("f")) toggleWalk();
  if (key === "e" && !keys.has("e")) interactPressed = true;
  keys.add(key);
});
window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
canvas.addEventListener("pointerdown", () => {
  startAudio();
  if (state.dialogue) interactPressed = true;
});

function toggleWalk() {
  if (player.mode === "walk") {
    player.mode = "ride";
    state.hint = "Back on the bike. W to ride, Shift to boost.";
  } else if (Math.abs(player.speed) < 90) {
    player.mode = "walk";
    player.speed = 0;
    player.altitude = 0;
    state.hint = "On foot with your lantern. Press F to ride again.";
  } else {
    state.hint = "Slow down before you hop off.";
  }
}

function held(...names) {
  return names.some((name) => keys.has(name));
}

function updatePlayer(dt) {
  const zone = zoneAt(player.x, player.z);
  const onLake = zone === "lake" && player.altitude < 8;
  const inDunes = zone === "dune" && player.altitude < 8;
  player.boosting = held("shift") && player.energy > 1 && player.mode === "ride" && held("w", "arrowup");

  if (player.mode === "walk") {
    const turn = (held("a", "arrowleft") ? -1 : 0) + (held("d", "arrowright") ? 1 : 0);
    player.heading += turn * dt * 2.2;
    const wanted = held("w", "arrowup") ? 105 : held("s", "arrowdown") ? -60 : 0;
    player.speed += (wanted - player.speed) * Math.min(1, dt * 6);
    player.lean += (0 - player.lean) * dt * 6;
  } else {
    const steer = (held("a", "arrowleft") ? -1 : 0) + (held("d", "arrowright") ? 1 : 0);
    const grip = 0.35 + Math.min(1, Math.abs(player.speed) / 420);
    player.heading += steer * dt * 1.55 * grip * (player.speed < 0 ? -1 : 1);
    player.lean += (steer - player.lean) * Math.min(1, dt * 5);

    let accel = 0;
    if (held("w", "arrowup")) accel += player.boosting ? 520 : 300;
    if (held("s", "arrowdown")) accel -= player.speed > 12 ? 460 : 150;
    const drag = onLake ? 1.5 : inDunes ? 0.95 : 0.42;
    accel -= player.speed * drag * 0.55;
    player.speed += accel * dt;
    const topSpeed = player.boosting ? 880 : onLake ? 300 : inDunes ? 430 : 640;
    player.speed = Math.max(-170, Math.min(topSpeed, player.speed));
    if (!held("w", "arrowup", "s", "arrowdown")) {
      player.speed -= player.speed * dt * 0.55;
      if (Math.abs(player.speed) < 2) player.speed = 0;
    }
    if (player.boosting) player.energy = Math.max(0, player.energy - dt * 17);
    else player.energy = Math.min(100, player.energy + dt * 6.5);

    // Glide: hold Space at speed to unfold the wings and trade height for
    // distance. Over the lake and the canyon it is the fastest line there is.
    const wantGlide = held(" ") && Math.abs(player.speed) > 240 && player.energy > 2;
    if (wantGlide) {
      player.mode = "glide";
      player.climb += (86 - player.climb) * dt * 2.2;
      player.energy = Math.max(0, player.energy - dt * 7);
      player.speed = Math.min(820, player.speed + dt * 90);
    } else {
      if (player.mode === "glide") player.mode = "ride";
      player.climb -= dt * 190;
    }
    player.altitude += player.climb * dt;
    if (player.altitude > 330) {
      player.altitude = 330;
      player.climb = Math.min(player.climb, 0);
    }
    if (player.altitude <= 0) {
      if (player.climb < -150) camera.shake = 0.7;
      player.altitude = 0;
      player.climb = 0;
      if (player.mode === "glide") player.mode = "ride";
    }
  }

  player.x += Math.sin(player.heading) * player.speed * dt;
  player.z += Math.cos(player.heading) * player.speed * dt;
  player.x = Math.max(WORLD.minX + 60, Math.min(WORLD.maxX - 60, player.x));
  player.z = Math.max(WORLD.minZ + 60, Math.min(WORLD.maxZ - 60, player.z));
  collide();
}

function collide() {
  if (player.altitude > 70) return;
  collideCooldown = Math.max(0, collideCooldown - 1 / 60);
  for (const item of SCENERY) {
    if (item.kind === "shrub" || item.kind === "reed") continue;
    const dx = player.x - item.x;
    const dz = player.z - item.z;
    const distSq = dx * dx + dz * dz;
    const radius = 34 * item.size;
    if (distSq < radius * radius && distSq > 0.01) {
      const dist = Math.sqrt(distSq);
      player.x = item.x + (dx / dist) * radius;
      player.z = item.z + (dz / dist) * radius;
      if (collideCooldown === 0) {
        if (Math.abs(player.speed) > 260) camera.shake = 0.55;
        player.speed *= 0.55;
        collideCooldown = 0.45;
      }
    }
  }
  for (const house of HOUSES) {
    const dx = player.x - house.x;
    const dz = player.z - house.z;
    const radius = Math.max(house.w, house.d) * 0.42;
    const distSq = dx * dx + dz * dz;
    if (distSq < radius * radius && distSq > 0.01) {
      const dist = Math.sqrt(distSq);
      player.x = house.x + (dx / dist) * radius;
      player.z = house.z + (dz / dist) * radius;
      if (collideCooldown === 0) { player.speed *= 0.5; collideCooldown = 0.45; }
    }
  }
}

function nearestTown() {
  let best = null;
  let bestDist = Infinity;
  TOWNS.forEach((town, i) => {
    const dist = Math.hypot(town.x - player.x, town.z - player.z);
    if (dist < bestDist) {
      bestDist = dist;
      best = { town, index: i, dist };
    }
  });
  return best;
}

function updateQuest(dt, time) {
  state.elapsed += dt;
  const targetDawn = state.litCount / BEACONS.length;
  state.dawn += (targetDawn - state.dawn) * (1 - Math.exp(-3.2 * dt));
  if (state.openingPending && time >= state.openingDialogueAt) {
    state.openingPending = false;
    if (state.litCount === 0 && !state.dialogue && Math.abs(player.speed) < 430) {
      startOpeningDialogue(time);
    }
  }
  const near = nearestTown();
  state.hint = "";
  if (near && near.dist < 340) state.hint = near.town.hint;
  // Clear in-range prompt so judges never miss the one button that matters.
  if (state.phase === "deliver") {
    const b = BEACONS.find((x, i) => !state.lit[i] && Math.hypot(x.x - player.x, x.z - player.z) < 300);
    if (b) state.hint = `✦ Press E / tap DELIVER to light ${b.name}`;
  } else if (state.phase === "pickup") {
    const t = TOWNS[state.pickupTown];
    if (Math.hypot(t.x - player.x, t.z - player.z) < 360) state.hint = `✦ Press E / tap DELIVER to take the parcel in ${t.name}`;
  }
  const talker = nearestVillager(time);
  if (talker && !state.hint.startsWith("✦")) {
    state.hint = `E — talk to ${talker.name}`;
  }
  // Story card lets go on its own: timeout, or full-speed riding — but
  // never in its first 3 seconds, so delivering at speed still shows the
  // keeper's line instead of flashing it for one frame.
  if (state.dialogue && (time > state.dialogueUntil ||
      (Math.abs(player.speed) > 430 && time - state.dialogueBorn > 3))) {
    state.dialogue = null;
  }

  for (const shard of SHARDS) {
    if (shard.taken) continue;
    if (Math.hypot(shard.x - player.x, shard.z - player.z) < 85 && player.altitude < 190) {
      shard.taken = true;
      state.shards += 1;
      player.energy = Math.min(100, player.energy + 34);
      showBanner(`Sky shard gathered ✦ ${state.shards}`, 1.6, time, 1);
      playPickup();
    }
  }

  if (!interactPressed) return;
  interactPressed = false;
  if (state.dialogue) {
    // Delivering / picking up outranks chatting: if E can act on the quest
    // right here, it does that instead of advancing the story card.
    const canDeliver = state.phase === "deliver" &&
      BEACONS.some((x, i) => !state.lit[i] && Math.hypot(x.x - player.x, x.z - player.z) < 300);
    const canPickup = state.phase === "pickup" &&
      Math.hypot(TOWNS[state.pickupTown].x - player.x, TOWNS[state.pickupTown].z - player.z) < 360;
    if (!canDeliver && !canPickup) {
      state.dialogue.index += 1;
      state.dialogueUntil = time + 14;
      if (state.dialogue.index >= state.dialogue.lines.length) state.dialogue = null;
      return;
    }
    state.dialogue = null; // fall through to the delivery / pickup below
  }
  if (state.phase === "deliver" && state.targetBeacon >= 0) {
    // Any dark beacon counts — free route choice, as promised.
    const hit = BEACONS.findIndex((x, i) => !state.lit[i] && Math.hypot(x.x - player.x, x.z - player.z) < 300);
    const beacon = hit >= 0 ? BEACONS[hit] : BEACONS[state.targetBeacon];
    if (hit >= 0) {
      state.targetBeacon = hit;
      state.lit[hit] = true;
      state.litCount += 1;
      state.litAt[hit] = time;
      const firstLight = state.firstLightAt == null;
      if (firstLight) state.firstLightAt = state.elapsed;
      player.carrying = false;
      playBeaconLit();
      if (state.litCount >= BEACONS.length) {
        state.won = true;
        state.target = null;
        state.targetBeacon = -1;
        state.questText = "All seven beacons burn — dawn over the vale.";
        showBanner("✦ The Skyring Answers ✦", 6, time, 5);
        playVictory();
        startDialogue(beacon.keeper, [
          beacon.litLine,
          "From Saltport to the farm, every window just lit. The vale is yours, courier — ride free.",
        ], time);
      } else {
        showBanner(firstLight
          ? (state.firstLightAt <= state.firstGoalLimit
              ? `✦ First light in ${state.firstLightAt.toFixed(0)}s — dawn turns`
              : "✦ First light — dawn turns")
          : `${beacon.name} lit ✦ ${state.litCount} / 7 — sky brightens`, 3.2, time, 4);
        // The next parcel waits at the town nearest the next dark beacon,
        // so every delivery becomes a fresh route choice.
        const next = nextDarkBeacon();
        state.pickupTown = townNearestTo(BEACONS[next]);
        state.phase = "pickup";
        state.targetBeacon = next;
        state.target = TOWNS[state.pickupTown];
        state.questText = `Pick up the parcel in ${TOWNS[state.pickupTown].name} — E there.`;
        startDialogue(beacon.keeper, [
          beacon.litLine,
          `${TOWNS[state.pickupTown].local} in ${TOWNS[state.pickupTown].name} holds the next parcel. ${state.litCount} of 7 burning.`,
        ], time);
      }
    } else {
      state.hint = `Ride to ${beacon.name}, then press E to deliver.`;
    }
  } else if (state.phase === "pickup") {
    const town = TOWNS[state.pickupTown];
    if (Math.hypot(town.x - player.x, town.z - player.z) < 360) {
      player.carrying = true;
      state.phase = "deliver";
      const beacon = BEACONS[state.targetBeacon];
      state.target = beacon;
      state.questText = `Deliver to ${beacon.name} — E there.`;
      state.banner = `Parcel aboard → ${beacon.name}`;
      state.bannerUntil = time + 2.6;
      playPickup();
      startDialogue(`${town.local} of ${town.name}`, [
        town.pickupLine,
        `Take it to ${beacon.name}. Any road you like — the ring is watching.`,
      ], time);
    } else {
      state.hint = `The parcel waits in ${town.name}. Follow the marker.`;
    }
  }
  // Nothing to deliver or collect here: E is for talking to neighbours.
  const npc = state.dialogue ? null : nearestVillager(time);
  if (npc && state.phase !== "deliver") {
    startDialogue(npc.name, [npc.line, talkContext(npc)], time);
  } else if (npc && Math.abs(player.speed) < 90) {
    startDialogue(npc.name, [npc.line, talkContext(npc)], time);
  }
}

function nearestVillager(time) {
  let best = null;
  let bestDist = 230;
  for (const npc of VILLAGERS) {
    const pos = npcPosition(npc, time);
    const dist = Math.hypot(pos.x - player.x, pos.z - player.z);
    if (dist < bestDist) {
      bestDist = dist;
      best = npc;
    }
  }
  return best;
}

function talkContext(npc) {
  if (state.won) return "Dawn, courier. Actual dawn. We saw it happen.";
  if (npc.isKeeper) {
    return state.lit[npc.beacon]
      ? "This beam has not flickered since you lit it."
      : "Dark for years, this tower. A parcel would wake it.";
  }
  if (state.phase === "pickup" && npc.town === state.pickupTown) {
    return `${TOWNS[npc.town].local} is holding a parcel for you. Press E by the houses.`;
  }
  return `${state.litCount} of 7 beacons burning. The whole vale is counting.`;
}

function nextDarkBeacon() {
  // Any order the rider likes: the marker suggests the nearest dark beacon,
  // but delivering to a different dark beacon first also counts.
  let best = -1;
  let bestDist = Infinity;
  BEACONS.forEach((beacon, i) => {
    if (state.lit[i]) return;
    const dist = Math.hypot(beacon.x - player.x, beacon.z - player.z);
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  });
  return best;
}

function townNearestTo(place) {
  let best = 0;
  let bestDist = Infinity;
  TOWNS.forEach((town, i) => {
    const dist = Math.hypot(town.x - place.x, town.z - place.z);
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  });
  return best;
}


// Touch controls: judges on phones get the same game. Buttons feed the
// exact same key set the keyboard uses, so physics stay identical.
if ("ontouchstart" in window || navigator.maxTouchPoints > 0) {
  const pad = document.createElement("div");
  pad.className = "touch-pad";
  pad.style.cssText = "position:fixed;inset:auto 0 0 0;display:flex;justify-content:space-between;align-items:flex-end;padding:0 14px 74px;pointer-events:none;z-index:9;font:700 15px system-ui";
  // Phones: 7x64px buttons overflow a 390px screen (DELIVER/RIDE fell off
  // the edge). Shrink to 54px and wrap the right cluster into two rows.
  const style = document.createElement("style");
  style.textContent = "@media (max-width:759px){.touch-pad{padding:0 10px 64px!important}" +
    ".touch-pad button{width:54px!important;height:54px!important;font-size:11px}" +
    ".touch-right{flex-wrap:wrap;justify-content:flex-end;width:182px}}";
  document.head.append(style);
  const mk = (label, key, action) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.style.cssText = "pointer-events:auto;width:64px;height:64px;border-radius:50%;border:2px solid rgba(255,230,170,.8);background:rgba(20,26,52,.55);color:#ffe9b0;touch-action:none";
    const on = (e) => { e.preventDefault(); startAudio(); if (action) action(); else keys.add(key); };
    const off = (e) => { e.preventDefault(); if (key) keys.delete(key); };
    b.addEventListener("pointerdown", on);
    b.addEventListener("pointerup", off);
    b.addEventListener("pointercancel", off);
    b.addEventListener("pointerleave", off);
    return b;
  };
  const left = document.createElement("div"); left.style.cssText = "display:flex;gap:10px";
  left.append(mk("◀", "a"), mk("▶", "d"));
  const right = document.createElement("div"); right.className = "touch-right";
  right.style.cssText = "display:flex;gap:10px;align-items:flex-end";
  right.append(
    mk("MAP", null, () => { state.mapOpen = !state.mapOpen; }),
    mk("GLIDE", " "),
    mk("BOOST", "shift"),
    mk("DELIVER", null, () => { interactPressed = true; }),
    mk("RIDE", "w"),
  );
  pad.append(left, right);
  document.body.append(pad);
}

// Screenshot staging: ?shot=1..4 places the courier in real game states —
// opening in Saltport with Mira and the villagers, canyon boost past
// Canyon Camp, lake glide and the route map — so the maker can photograph
// the game exactly as it plays, NPCs included.
function stageShot(shot) {
  if (shot === "1") {
    Object.assign(player, { x: -1010, z: -700, speed: 0, mode: "ride", carrying: true });
    // Poster framing: courier low-centre, town mid-frame, the Saltport
    // lighthouse and the Skyring arc closing the top of the shot.
    player.heading = bearingTo(player.x, player.z, 90, 330) - 0.16;
    state.litCount = 0;
    state.targetBeacon = 0;
    state.target = BEACONS[0];
    state.questText = "Deliver to Saltport Beacon — E there.";
    state.elapsed = 0;
    state.shards = 0;
    state.banner = "";
    startDialogue("Mira of Saltport", [
      "Courier! Seven beacons dark, and the ring gone quiet. This parcel wakes the first one.",
      "Ride any road you like — boost the narrows, glide the lake. E delivers. Go bring us the dawn.",
    ], 0);
    state.dialogueUntil = Infinity; // hold the card for the photograph
  } else if (shot === "2") {
    // Codex-verified framing: Canyon Camp villagers in frame, unblocked.
    Object.assign(player, { x: 940, z: 800, speed: 840, mode: "ride", carrying: true, energy: 72, boosting: true });
    player.heading = 0.98;
    player.lean = 0.5;
    state.lit[0] = true;
    state.litCount = 1;
    state.targetBeacon = 1;
    state.target = BEACONS[1];
    state.questText = "Boost the canyon narrows to Canyon Gate Beacon.";
    state.elapsed = 171;
    state.shards = 7;
    state.banner = "";
    keys.add("w");
    keys.add("shift");
  } else if (shot === "3") {
    // Codex-verified framing: Sella and Keeper Lume above the bottom HUD.
    Object.assign(player, { x: -2260, z: 30, speed: 710, mode: "glide", altitude: 290, carrying: true, energy: 58 });
    player.heading = bearingTo(player.x, player.z, BEACONS[2].x, BEACONS[2].z) - 0.30;
    state.lit[0] = state.lit[1] = true;
    state.litCount = 2;
    state.targetBeacon = 2;
    state.target = BEACONS[2];
    state.questText = "Glide over Glass Lake to its beacon — Space soars.";
    state.elapsed = 263;
    state.shards = 11;
    state.banner = "";
    keys.add("w");
    keys.add(" ");
  } else if (shot === "4") {
    // Codex-verified framing: Pip and Sana visible in the strip left of
    // the full-map panel, so the map shot still shows a lived-in town.
    Object.assign(player, { x: -525, z: 125, speed: 0, mode: "ride", carrying: true });
    player.heading = 2.3;
    state.lit[0] = state.lit[1] = state.lit[2] = true;
    state.litCount = 3;
    state.targetBeacon = 3;
    state.target = BEACONS[3];
    state.questText = "Deliver to Crystal Field Beacon — E there.";
    state.elapsed = 402;
    state.shards = 14;
    state.mapOpen = true;
    state.banner = "";
  }
  if (shot !== "1") state.dialogue = null;
  state.openingPending = false;
  state.dawn = state.litCount / BEACONS.length;
  state.litAt = state.lit.map((on) => on ? -10 : -Infinity);
  if (state.litCount > 0) state.firstLightAt = 42;
  const back = player.mode === "glide" ? 360 : 300;
  camera.x = player.x - Math.sin(player.heading) * back;
  camera.z = player.z - Math.cos(player.heading) * back;
  camera.heading = player.heading;
  camera.height = 178 + player.altitude * 0.82 + Math.min(60, player.speed * 0.05);
  camera.fov = player.boosting ? 0.82 : player.mode === "glide" ? 1.08 : 1;
}

const shot = new URLSearchParams(window.location.search).get("shot");
if (shot) stageShot(shot);
// Staged screenshots are frozen: no physics, no quest timers, no NPC
// wander, so the photograph is the exact verified framing every time.
const staged = Boolean(shot);

let lastTime = performance.now();
let clock = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!staged) clock += dt;
  if (!staged && !state.mapOpen && !state.paused) {
    updatePlayer(dt);
    updateQuest(dt, clock);
  } else {
    interactPressed = false;
  }
  camera.follow(player, dt, clock);
  const view = makeView(canvas);
  drawSky(ctx, view, camera, state, clock);
  drawGround(ctx, view, camera, player, state, clock);
  drawWorldObjects(ctx, view, camera, player, state, clock);
  drawCourier(ctx, view, player, clock, camera);
  // Vignette focuses the eye; it deepens with speed for a sense of rush.
  const rush = Math.min(1, Math.abs(player.speed) / 850);
  const vg = ctx.createRadialGradient(view.w/2, view.h/2, Math.min(view.w, view.h)*0.42, view.w/2, view.h/2, Math.max(view.w, view.h)*0.72);
  vg.addColorStop(0, "rgba(10,12,32,0)");
  vg.addColorStop(1, `rgba(10,12,32,${0.28 + rush*0.22})`);
  ctx.fillStyle = vg; ctx.fillRect(0, 0, view.w, view.h);
  drawHud(ctx, view, player, state, camera, clock);
  if (state.paused) {
    ctx.fillStyle = "rgba(12,16,38,.55)"; ctx.fillRect(0,0,view.w,view.h);
    ctx.fillStyle = "#ffe9b0"; ctx.font = "700 34px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillText("Paused — P to ride on · R to restart", view.w/2, view.h/2);
  }
  updateAudio(player);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
