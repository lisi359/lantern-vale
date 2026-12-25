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
  { name: "Lakeside Huts", x: -1180, z: 1050, roofs: "#3f7d8c", local: "Sella", hint: "Sella: Glide over the glass lake — the salt slows wheels.", pickupLine: "Glide the glass lake, courier. Wheels sulk on the salt." },
  { name: "Crystal Dig", x: -1560, z: -620, roofs: "#6d5aa8", local: "Old Fen", hint: "Old Fen: Shards hum near the beacon. Collect a few on your way.", pickupLine: "Shards hum near the beacon. Pocket a few — they refill your boost." },
  { name: "Dune Post", x: -180, z: -1720, roofs: "#b8863b", local: "Pax", hint: "Pax: The dune sea eats speed. Keep the boost for the climb.", pickupLine: "Dunes eat speed for breakfast. Save the boost for the climb." },
  { name: "Windmill Farm", x: 1720, z: -820, roofs: "#7d9b4a", local: "June", hint: "June: When all seven burn, the Skyring answers.", pickupLine: "When all seven burn, the Skyring answers. Nearly there." },
];

// The light road: a glowing route the couriers laid between every landmark.
// It is a suggestion, never a rail — cutting across country is faster if you
// can hold the line, and slower if the terrain fights you.
export const ROAD = [
  [-260, 120], [420, 760], [980, 1080], [1750, 1500], [1150, 2050],
  [250, 2650], [-700, 2150], [-1500, 1350], [-1750, 250], [-1900, -900],
  [-1100, -1550], [150, -2050], [1150, -1650], [2050, -1150],
  [1980, -100], [1500, 620], [420, 760],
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
    salt: ["rock", "cactus", "shrub", "tree", "rock"],
    canyon: ["pillar", "rock", "cactus", "shrub", "rock"],
    lake: ["reed", "rock", "shrub"],
    crystal: ["crystal", "crystal", "rock", "shrub"],
    dune: ["cactus", "rock", "shrub", "bone"],
    farm: ["tree", "tree", "shrub", "rock"],
  };
  for (let i = 0; i < 950; i++) {
    const x = WORLD.minX + rand() * (WORLD.maxX - WORLD.minX);
    const z = WORLD.minZ + rand() * (WORLD.maxZ - WORLD.minZ);
    if (TOWNS.some((t) => Math.hypot(t.x - x, t.z - z) < 330)) continue;
    if (BEACONS.some((b) => Math.hypot(b.x - x, b.z - z) < 260)) continue;
    const kinds = kindsByZone[zoneAt(x, z)];
    items.push({
      kind: kinds[Math.floor(rand() * kinds.length)],
      x, z,
      size: 0.65 + rand() * 1.05,
      lean: (rand() - 0.5) * 0.35,
      tone: rand(),
    });
  }
  return items;
}

export const SCENERY = buildScenery();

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

export function housesFor(town, townIndex) {
  const rand = seededRandom(4000 + townIndex * 131);
  const houses = [];
  const count = townIndex === 0 ? 11 : 7;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + rand() * 0.5;
    const radius = 110 + rand() * 220;
    houses.push({
      x: town.x + Math.cos(angle) * radius,
      z: town.z + Math.sin(angle) * radius,
      // Sized against the courier (~63 world units tall, see hero.js):
      // walls wider than they are tall (112–160 wide, 84–118 high) plus
      // roof put a house at ~125–175 units overall, roughly two to
      // three couriers — no tall narrow slabs, no person-sized houses.
      w: 112 + rand() * 48,
      d: 102 + rand() * 43,
      h: 84 + rand() * 34,
      rot: rand() * Math.PI,
      roofs: town.roofs,
      wall: WALL_PALETTES[Math.floor(rand() * WALL_PALETTES.length)],
      roof: ROOF_PALETTES[townIndex][Math.floor(rand() * ROOF_PALETTES[townIndex].length)],
      lit: rand() > 0.35,
    });
  }
  return houses;
}

export const HOUSES = TOWNS.flatMap((town, i) => housesFor(town, i));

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
      folk.push({
        name, robe, hat, line,
        town: ti,
        isLocal: fi === 0,
        child: name === "Pip" || name === "Kit" || name === "Lio",
        homeX: town.x + Math.cos(angle) * radius,
        homeZ: town.z + Math.sin(angle) * radius,
        wander: fi === 0 ? 26 : 55 + rand() * 70,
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
