// world.js — the vale itself: places, beacons, roads and scattered scenery.
// Everything here is data. Rendering lives in scenery.js, rules in main.js.

export const WORLD = { minX: -3200, maxX: 3200, minZ: -3200, maxZ: 3200 };

// Seven sky-beacons ring the vale. The courier repairs them one parcel at a
// time; each lit beacon throws a beam that is visible across the whole map,
// so the next goal is always pulling at the horizon.
export const BEACONS = [
  { id: 0, name: "Saltport Beacon", x: 420, z: 760, hue: "#ffd166", keeper: "Keeper Bram", litLine: "First light in years, courier. The ring felt that one." },
  { id: 1, name: "Canyon Gate Beacon", x: 1750, z: 1500, hue: "#ff9e6d", keeper: "Keeper Sef", litLine: "The narrows will glow tonight. Riders will find the gate again." },
  { id: 2, name: "Glass Lake Beacon", x: -1500, z: 1350, hue: "#7be0d3", keeper: "Keeper Lume", litLine: "Look — the lake is holding the light like a mirror." },
  { id: 3, name: "Crystal Field Beacon", x: -1900, z: -900, hue: "#c39bff", keeper: "Keeper Vey", litLine: "Every crystal just answered. Hear them humming?" },
  { id: 4, name: "Dune Sea Beacon", x: 150, z: -2050, hue: "#ffb3c7", keeper: "Keeper Ora", litLine: "A pink dawn over the dunes. The caravans will sing about you." },
  { id: 5, name: "Windmill Beacon", x: 2050, z: -1150, hue: "#a7e08b", keeper: "Keeper Hollis", litLine: "The sails are turning toward the light. Nearly there, courier." },
  { id: 6, name: "Skyring Beacon", x: 250, z: 2650, hue: "#ffe9a8", keeper: "Keeper Aurel", litLine: "Seven beams, one ring. You carried the dawn home." },
];

// Settlements where parcels wait. Riding in close shows a hint from a local.
export const TOWNS = [
  { name: "Saltport", x: -260, z: 120, roofs: "#c65d3b", local: "Mira", hint: "Mira: The first parcel goes north-east, courier. Follow the light road.", pickupLine: "Salt, letters and one very brave parcel. Mind the canyon wind." },
  { name: "Canyon Camp", x: 1380, z: 980, roofs: "#a8502f", local: "Tobin", hint: "Tobin: Boost through the narrows, but mind the pillars.", pickupLine: "Packed it tight. Boost the narrows if you dare — pillars bite." },
  { name: "Lakeside Huts", x: -2540, z: 940, roofs: "#3f7d8c", local: "Sella", hint: "Sella: Glide over the glass lake — the salt slows wheels.", pickupLine: "Glide the glass lake, courier. Wheels sulk on the salt." },
  { name: "Crystal Dig", x: -1560, z: -620, roofs: "#6d5aa8", local: "Old Fen", hint: "Old Fen: Shards hum near the beacon. Collect a few on your way.", pickupLine: "Shards hum near the beacon. Pocket a few — they refill your boost." },
  { name: "Dune Post", x: -180, z: -1720, roofs: "#b8863b", local: "Pax", hint: "Pax: The dune sea eats speed. Keep the boost for the climb.", pickupLine: "Dunes eat speed for breakfast. Save the boost for the climb." },
  { name: "Windmill Farm", x: 1720, z: -820, roofs: "#7d9b4a", local: "June", hint: "June: When all seven burn, the Skyring answers.", pickupLine: "When all seven burn, the Skyring answers. Nearly there." },
];

// The light road: a glowing route the couriers laid between every landmark.
// It is a suggestion, never a rail — cutting across country is faster if you
// can hold the line, and slower if the terrain fights you.
// Waypoints bend between landmarks so the road winds like a travelled
// track instead of ruling straight lines across the vale.
export const ROAD = [
  [-260, 120], [60, 430], [420, 760], [760, 1010], [1080, 920],
  [1450, 1240], [1750, 1500], [1420, 1880], [1080, 1980], [620, 2320],
  [250, 2650], [-260, 2380], [-760, 2050], [-1180, 1760], [-1500, 1350],
  [-1660, 820], [-1580, 300], [-1750, -260], [-1900, -900],
  [-1520, -1280], [-1050, -1420], [-520, -1780], [150, -2050],
  [700, -1880], [1220, -1560], [1680, -1420], [2050, -1150],
  [2050, -620], [1860, -80], [1620, 360], [1180, 560], [760, 700],
  [420, 760],
];

// Deterministic scatter so every ride crosses the same vale.
function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function zoneAt(x, z) {
  const lake = Math.hypot(x + 1450, z - 1250);
  if (lake < 780) return "lake";
  if (x > 1250 && z > 350 && z < 2300) return "canyon";
  if (x < -1150 && z < -250) return "crystal";
  if (z < -1350) return "dune";
  if (x > 1200 && z < 350) return "farm";
  return "salt";
}

function buildScenery() {
  const rand = seededRandom(20261225);
  const items = [];
  const kindsByZone = {
    salt: ["tree", "shrub", "tree", "rock", "cactus", "shrub", "fence"],
    canyon: ["pillar", "rock", "cactus", "shrub", "rock"],
    lake: ["reed", "rock", "shrub"],
    crystal: ["crystal", "crystal", "rock", "shrub"],
    dune: ["cactus", "rock", "shrub", "bone"],
    farm: ["tree", "tree", "fence", "shrub", "fence", "crop"],
  };
  for (let i = 0; i < 1450; i++) {
    const x = WORLD.minX + rand() * (WORLD.maxX - WORLD.minX);
    const z = WORLD.minZ + rand() * (WORLD.maxZ - WORLD.minZ);
    if (TOWNS.some((t) => Math.hypot(t.x - x, t.z - z) < 430)) continue;
    if (BEACONS.some((b) => Math.hypot(b.x - x, b.z - z) < 260)) continue;
    const kinds = kindsByZone[zoneAt(x, z)];
    const kind = kinds[Math.floor(rand() * kinds.length)];
    if (zoneAt(x, z) === "lake" && kind !== "reed") continue;
    items.push({
      kind,
      x, z,
      size: 0.65 + rand() * 1.05,
      lean: (rand() - 0.5) * 0.35,
      tone: rand(),
    });
  }
  return items;
}

const RAW_SCENERY = buildScenery();

// Sky shards: optional pickups that refill boost energy and raise the score.
// They sit off the road on purpose, rewarding riders who leave the route.
function buildShards() {
  const rand = seededRandom(777);
  const shards = [];
  for (let i = 0; i < 36; i++) {
    shards.push({
      x: -2800 + rand() * 5600,
      z: -2800 + rand() * 5600,
      taken: false,
      bob: rand() * Math.PI * 2,
    });
  }
  return shards;
}

export const SHARDS = buildShards();

// Houses are generated per town so Saltport reads as a port and the farm as
// a farm, without hand-placing every wall. Each house also draws its own
// wall plaster and roof tile from a small palette, so a street reads as
// neighbours who painted differently — not one house stamped seven times.
// Wall entries are [sunlit, mid, shade] faces of the same plaster.
const WALL_PALETTES = [
  ["#f0e2c4", "#e2d0aa", "#cdb489"],
  ["#f6e7d2", "#ecd7b4", "#d6ba8e"],
  ["#e9dcc8", "#d9c6a4", "#bfa57e"],
  ["#f3dfc0", "#e6c99e", "#cda978"],
  ["#e6e0cc", "#d3c8a8", "#b7a67f"],
  ["#f7ead0", "#eed3a8", "#d8b57f"],
];
// Roof entries are [main slope, shaded slope]; the first of each town list
// is that town's signature colour, the rest are weathered neighbours.
const ROOF_PALETTES = [
  [["#c65d3b", "#a84a2d"], ["#b5563a", "#96452e"], ["#d06a42", "#ac5433"], ["#a85a44", "#8a4836"]],
  [["#a8502f", "#8a3f24"], ["#b85c34", "#97492a"], ["#9c4a34", "#7e3b2a"], ["#c0653a", "#9c5030"]],
  [["#3f7d8c", "#326673"], ["#4a8a94", "#3a707a"], ["#35707f", "#2a5b68"], ["#5b8f8a", "#47736f"]],
  [["#6d5aa8", "#58488c"], ["#7a68b2", "#625394"], ["#5f519c", "#4c4180"], ["#836fae", "#6a598f"]],
  [["#b8863b", "#976e2f"], ["#c49345", "#a17936"], ["#a87c3e", "#8a6531"], ["#bd8f52", "#9c7542"]],
  [["#7d9b4a", "#657f3c"], ["#8aa655", "#718a45"], ["#6f8c46", "#5a7338"], ["#93a75c", "#798a4b"]],
];

// Towns are laid out as two rings of plots around a central plaza, like
// houses facing a village green. The old scatter (random angle, radius
// 110–330, random rotation) put neighbouring centres as close as 49
// units apart for 112–160-wide houses, so roofs interpenetrated and a
// town read as one piled-up mass. Ring slots guarantee readable gaps:
// inner neighbours sit a chord apart wider than any house plus its eaves,
// the outer ring is staggered half a step, and every house turns its
// width tangent to the ring so footprints never swing into each other.
const TOWN_RING_ANGLE = [0.85, 0.2, 0.45, 0.35, 0.7, 0.15];
export const placedHouses = []; // every town, so shore plots cannot hit Saltport
function housesFor(town, townIndex) {
  const rand = seededRandom(4000 + townIndex * 131);
  const houses = [];
  const rings = townIndex === 0
    ? [{ radius: 258, count: 6 }, { radius: 452, count: 5 }]
    : [{ radius: 248, count: 4 }, { radius: 442, count: 3 }];
  // A plot is only a plot if the whole house (eaves included) stands on
  // dry land, clear of the light road and the beacon towers, and clear
  // of its neighbours. Lakeside's west plots and several road-side plots
  // fail this, so each slot searches nearby angles/radii for the first
  // spot that passes instead of planting the house in the lake.
  const roadDist = (x, z) => Math.min(...ROAD.slice(0, -1).map((a, i) => {
    const b = ROAD[i + 1], dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t));
  }));
  const plotOk = (x, z, w, d, rot) => {
    const cos = Math.cos(rot), sin = Math.sin(rot);
    for (const [lx, lz] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) {
      const cx = x + (lx * (w / 2 + 16)) * cos - (lz * (d / 2 + 16)) * sin;
      const cz = z + (lx * (w / 2 + 16)) * sin + (lz * (d / 2 + 16)) * cos;
      if (Math.hypot(cx + 1450, cz - 1250) < 930) return false; // lake + a visible shore band
    }
    if (roadDist(x, z) < 152) return false;
    if (BEACONS.some((b) => Math.hypot(b.x - x, b.z - z) < 245)) return false;
    // Rotated-rectangle separation (roof overhang + a readable gap),
    // against every house already placed in any town.
    const cornersOf = (cx, cz, hw, hd, r) => {
      const c = Math.cos(r), sn = Math.sin(r);
      return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]]
        .map(([lx, lz]) => [cx + lx * c - lz * sn, cz + lx * sn + lz * c]);
    };
    const mine = cornersOf(x, z, w / 2 + 22, d / 2 + 22, rot);
    return placedHouses.every((h) => {
      if (Math.hypot(h.x - x, h.z - z) > 340) return true;
      const theirs = cornersOf(h.x, h.z, h.w / 2 + 22, h.d / 2 + 22, h.rot);
      const axes = [];
      for (const poly of [mine, theirs]) {
        for (let i = 0; i < 2; i++) {
          const a = poly[i], b = poly[(i + 1) % 4];
          axes.push([-(b[1] - a[1]), b[0] - a[0]]);
        }
      }
      return axes.some(([ax, az]) => {
        const pa = mine.map((q) => q[0] * ax + q[1] * az);
        const pb = theirs.map((q) => q[0] * ax + q[1] * az);
        return Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa);
      });
    });
  };
  rings.forEach((ring, ringIndex) => {
    for (let i = 0; i < ring.count; i++) {
      const baseAngle = TOWN_RING_ANGLE[townIndex]
        + ((i + ringIndex * 0.5) / ring.count) * Math.PI * 2
        + (rand() - 0.5) * 0.07;
      const baseRadius = ring.radius + (rand() - 0.5) * 24;
      const w = 106 + rand() * 40;
      const d = 96 + rand() * 36;
      const h = 82 + rand() * 32;
      const rotJitter = (rand() - 0.5) * 0.14;
      let placed = null;
      for (const dAngle of [0, 0.2, -0.2, 0.4, -0.4, 0.62, -0.62, 0.86, -0.86, 1.12, -1.12, 1.4, -1.4]) {
        for (const dRadius of [0, -38, 38, -76, 76, -114, 114]) {
          const angle = baseAngle + dAngle;
          const radius = baseRadius + dRadius;
          const x = town.x + Math.cos(angle) * radius;
          const z = town.z + Math.sin(angle) * radius;
          const rot = angle + Math.PI / 2 + rotJitter;
          if (plotOk(x, z, w, d, rot)) { placed = { x, z, rot }; break; }
        }
        if (placed) break;
      }
      if (!placed) continue; // no dry plot near this slot; town loses a house
      placedHouses.push({ x: placed.x, z: placed.z, w, d, rot: placed.rot });
      houses.push({
        x: placed.x,
        z: placed.z,
        // Sized against the courier (~63 world units tall, see hero.js):
        // walls wider than they are tall (106–146 wide, 82–114 high) plus
        // roof put a house at ~125–175 units overall, roughly two to
        // three couriers — no tall narrow slabs, no person-sized houses.
        w, d, h,
        // Width tangent to the ring, door face toward the plaza, with a
        // whisper of jitter so the street does not look stamped out.
        rot: placed.rot,
        roofs: town.roofs,
        wall: WALL_PALETTES[Math.floor(rand() * WALL_PALETTES.length)],
        roof: ROOF_PALETTES[townIndex][Math.floor(rand() * ROOF_PALETTES[townIndex].length)],
        lit: rand() > 0.35,
      });
    }
  });
  return houses;
}

export const HOUSES = TOWNS.flatMap((town, i) => housesFor(town, i));

// No pillar, tree or rock grows through a house or stands in the road,
// and no two props overlap: fences, haystacks and crop patches are wide,
// so they keep a wider berth from everything else.
const clearOfHousesAndRoad = RAW_SCENERY.filter((item) =>
  // No cactus in or on the lake shore.
  !(item.kind === "cactus" && Math.hypot(item.x + 1450, item.z - 1250) < 980)
  && !(item.kind === "cactus" && TOWNS.some((t) => Math.hypot(t.x - item.x, t.z - item.z) < 760))
  &&
  HOUSES.every((h) => Math.hypot(h.x - item.x, h.z - item.z) > 128)
  && ROAD.slice(0, -1).every((a, i) => {
    const b = ROAD[i + 1], dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1,
      ((item.x - a[0]) * dx + (item.z - a[1]) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(item.x - (a[0] + dx * t), item.z - (a[1] + dz * t)) > 58;
  }));
const WIDE_KINDS = new Set(["fence", "haystack", "crop"]);
export const SCENERY = [];
for (const item of clearOfHousesAndRoad) {
  const wide = WIDE_KINDS.has(item.kind);
  const clash = SCENERY.some((kept) => {
    const need = wide || WIDE_KINDS.has(kept.kind) ? 205 : 112;
    const dx = kept.x - item.x, dz = kept.z - item.z;
    return dx * dx + dz * dz < need * need;
  });
  if (!clash) SCENERY.push(item);
}

// Villagers: every town is lived in. The named local hands over parcels;
// neighbours wander a small patch by their doors with a lantern, so a town
// reads as people waiting for the dawn — not empty houses. Beacon keepers
// wait at their towers for the courier. Positions are derived from time in
// scenery.js (npcPosition), so this stays pure data.
const TOWN_FOLK = [
  // [name, robe, hat, line] — first entry is the town's named local.
  [["Mira", "#b5502f", "hood", "Seven dark beacons, one courier. No pressure."],
   ["Old Tam", "#5b6e8c", "brim", "Salt gets in everything. Even the dawn, probably."],
   ["Pip", "#3f7d8c", "cap", "When the ring lights up, I get to stay up late!"],
   ["Sana", "#7d9b4a", "hood", "I packed dried figs for whoever wakes the beacons."]],
  [["Tobin", "#a8502f", "brim", "Narrows are faster. Pillars are… also faster."],
   ["Rook", "#6d5aa8", "cap", "Heard your boost echo off the canyon. Show-off."],
   ["Mabel", "#c98a3b", "hood", "Camp stew's on. Deliver first, eat after."],
   ["Kit", "#4a7a6e", "cap", "Race you to the gate! …on foot. I meant on foot."]],
  [["Sella", "#3f7d8c", "hood", "The lake remembers every light it ever held."],
   ["Bram the Younger", "#5b6e8c", "brim", "Salt crust took my boots. Glide, don't ride."],
   ["Noor", "#b5502f", "cap", "I count reflections. Yours just went past."],
   ["Wren", "#8aa655", "hood", "Reeds sing when a beacon wakes. Listen."]],
  [["Old Fen", "#6d5aa8", "brim", "Crystals hum in B-flat. The beacon will tune them."],
   ["Vera", "#3f7d8c", "cap", "Dug up a shard shaped like a tiny ring today."],
   ["Hobb", "#8a5a34", "hood", "Mind the sparkle. It minds you back."],
   ["Lio", "#c98a3b", "cap", "If the field lights up, my homework excuses die."]],
  [["Pax", "#b8863b", "hood", "Post goes through. Even when the dunes move."],
   ["Dune Mother Ash", "#a8502f", "brim", "The sea of sand keeps what it catches, child."],
   ["Fenwick", "#5b6e8c", "cap", "Boost up the slipface, coast down. Trust me."],
   ["Suki", "#7d9b4a", "hood", "I buried a lantern here. For luck. Somewhere."]],
  [["June", "#7d9b4a", "brim", "Sails turn toward light. So do we, lately."],
   ["Harlan", "#8a5a34", "cap", "Wheat's in. Now we just need a sunrise."],
   ["Posy", "#c96a8a", "hood", "I tied ribbons on the fence for the courier."],
   ["Moss", "#4a7a6e", "brim", "Wind says the ring is listening tonight."]],
];

function buildVillagers() {
  const rand = seededRandom(31337);
  const folk = [];
  TOWNS.forEach((town, ti) => {
    TOWN_FOLK[ti].forEach(([name, robe, hat, line], fi) => {
      const angle = rand() * Math.PI * 2;
      const radius = fi === 0 ? 40 : 90 + rand() * 190;
      // Neighbours live on the plaza inside the inner house ring, in the
      // gaps between plots, so nobody stands inside a house or wanders
      // through a wall now that the plots have fixed places.
      const plazaAngle = ti === 0
        ? [0, 4.16, 2.6, 5.6][fi] // Old Tam in the south-west gap, in frame at spawn
        : TOWN_RING_ANGLE[ti] + ((fi + 1.5) / 4) * Math.PI * 2;
      const homeRadius = fi === 0 ? radius : 88 + (fi % 2) * 20;
      folk.push({
        name, robe, hat, line,
        town: ti,
        isLocal: fi === 0,
        child: name === "Pip" || name === "Kit" || name === "Lio",
        homeX: town.x + Math.cos(fi === 0 ? angle : plazaAngle) * homeRadius,
        homeZ: town.z + Math.sin(fi === 0 ? angle : plazaAngle) * homeRadius,
        wander: fi === 0 ? 26 : 24 + rand() * 10,
        phase: rand() * Math.PI * 2,
        pace: 0.14 + rand() * 0.16,
      });
    });
  });
  // Keepers stand by their towers, robes dyed to match the beacon hue.
  BEACONS.forEach((beacon, bi) => {
    folk.push({
      name: beacon.keeper, robe: "#33406e", trim: beacon.hue, hat: "hood",
      line: beacon.litLine, town: -1, beacon: bi, isKeeper: true,
      child: false,
      homeX: beacon.x + 95, homeZ: beacon.z + 60,
      wander: 18, phase: bi * 1.7, pace: 0.1,
    });
  });
  // Nobody stands in the lake or inside a house: pull any wander loop
  // that strays into water or a footprint back toward the plaza.
  for (const npc of folk) {
    if (npc.town < 0) continue;
    const town = TOWNS[npc.town];
    for (let guard = 0; guard < 8; guard++) {
      let bad = false;
      for (let t = 0; t < 120 && !bad; t += 3) {
        const a = t * npc.pace + npc.phase;
        const x = npc.homeX + Math.sin(a) * npc.wander;
        const z = npc.homeZ + Math.cos(a * 0.83) * npc.wander * 0.72;
        if (Math.hypot(x + 1450, z - 1250) < 792) bad = true;
        for (const h of HOUSES) {
          const dx = x - h.x, dz = z - h.z;
          if (dx * dx + dz * dz > 22500) continue;
          const c = Math.cos(-h.rot), sn = Math.sin(-h.rot);
          if (Math.abs(dx * c - dz * sn) < h.w / 2 + 8
            && Math.abs(dx * sn + dz * c) < h.d / 2 + 8) { bad = true; break; }
        }
      }
      if (!bad) break;
      npc.homeX = town.x + (npc.homeX - town.x) * 0.78;
      npc.homeZ = town.z + (npc.homeZ - town.z) * 0.78;
      npc.wander *= 0.72;
    }
  }
  return folk;
}

export const VILLAGERS = buildVillagers();

// Where a villager stands at a given moment: a slow loop around home.
export function npcPosition(npc, time) {
  const a = time * npc.pace + npc.phase;
  return {
    x: npc.homeX + Math.sin(a) * npc.wander,
    z: npc.homeZ + Math.cos(a * 0.83) * npc.wander * 0.72,
    facing: Math.cos(a) >= 0 ? 1 : -1,
  };
}
