// projection.js — a chase camera over a flat open world.
// The camera rides behind the courier; every world point is rotated into
// camera space and divided by its depth, which is what gives the vale its
// horizon, its leaning canyon walls and its landmarks that grow as you ride.

export class ChaseCamera {
  constructor() {
    this.x = 0;
    this.z = 0;
    this.height = 150;
    this._heading = 0;
    this._sin = 0;
    this._cos = 1;
    this.fov = 1; // widens under boost, narrows in a glide
    this.shake = 0;
    this.bob = 0;
  }

  // Cache sin/cos of the heading: project/projectGround run thousands of
  // times per frame (the ground pass alone is ~7,600 calls), so recomputing
  // trig per point is pure waste. Behaviour is identical.
  get heading() { return this._heading; }
  set heading(value) {
    this._heading = value;
    this._sin = Math.sin(value);
    this._cos = Math.cos(value);
  }

  follow(player, dt, time) {
    const back = player.mode === "glide" ? 360 : 300;
    const wantedX = player.x - Math.sin(player.heading) * back;
    const wantedZ = player.z - Math.cos(player.heading) * back;
    const ease = Math.min(1, dt * 5.5);
    this.x += (wantedX - this.x) * ease;
    this.z += (wantedZ - this.z) * ease;
    const wantedHeight = 178 + player.altitude * 0.82 + Math.min(60, player.speed * 0.05);
    this.height += (wantedHeight - this.height) * Math.min(1, dt * 3.2);
    let turn = player.heading - this.heading;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    this.heading += turn * Math.min(1, dt * 4.2);
    const wantedFov = player.boosting ? 0.82 : player.mode === "glide" ? 1.08 : 1;
    this.fov += (wantedFov - this.fov) * Math.min(1, dt * 3);
    this.shake = Math.max(0, this.shake - dt * 2.4);
    this.bob = Math.sin(time * 2.1) * 3 + Math.sin(time * 5.7) * 1.2;
  }

  // Project a world point. Returns null when it is behind the camera.
  project(x, y, z, view) {
    const dx = x - this.x;
    const dz = z - this.z;
    const sin = this._sin;
    const cos = this._cos;
    const depth = dx * sin + dz * cos;
    if (depth < 24) return null;
    const side = dx * cos - dz * sin;
    const focal = view.h * 1.12 * this.fov;
    const shakeX = this.shake ? (Math.random() - 0.5) * this.shake * 14 : 0;
    const shakeY = this.shake ? (Math.random() - 0.5) * this.shake * 10 : 0;
    return {
      x: view.w / 2 + (side * focal) / depth + shakeX,
      y: view.horizon + ((this.height + this.bob - y) * focal) / depth + shakeY,
      depth,
      scale: focal / depth,
    };
  }

  // Ground points must never flip behind the camera mid-polygon, so the
  // ground pass clamps depth instead of dropping the point.
  projectGround(x, z, view) {
    const dx = x - this.x;
    const dz = z - this.z;
    const sin = this._sin;
    const cos = this._cos;
    const depth = Math.max(46, dx * sin + dz * cos);
    const side = dx * cos - dz * sin;
    const focal = view.h * 1.12 * this.fov;
    return {
      x: view.w / 2 + (side * focal) / depth,
      y: view.horizon + ((this.height + this.bob) * focal) / depth,
      depth,
    };
  }

  distanceTo(x, z) {
    return Math.hypot(x - this.x, z - this.z);
  }
}

export function makeView(canvas) {
  const w = canvas.width;
  const h = canvas.height;
  return { w, h, horizon: h * 0.40 };
}

export function angleLerp(a, b, t) {
  let turn = b - a;
  while (turn > Math.PI) turn -= Math.PI * 2;
  while (turn < -Math.PI) turn += Math.PI * 2;
  return a + turn * t;
}

export function bearingTo(fromX, fromZ, toX, toZ) {
  return Math.atan2(toX - fromX, toZ - fromZ);
}

export function compassName(heading) {
  const names = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const index = Math.round(((heading % (Math.PI * 2)) + Math.PI * 2) / (Math.PI / 4)) % 8;
  return names[index];
}
