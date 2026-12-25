// hero.js — the courier and the hover-bike, drawn large in the foreground.
// This is the figure the cover screenshot is judged by, so it carries the
// story: cloak, scarf, parcel box, glowing thrusters and glide wings.

export function drawCourier(ctx, view, player, time, camera) {
  const speedShare = Math.min(1, Math.abs(player.speed) / 620);
  const lean = player.lean * (0.35 + speedShare * 0.65);
  const cx = view.w * 0.5 + lean * view.w * 0.035;
  const groundY = view.h * 0.965;
  const lift = player.altitude > 4 ? Math.min(120, player.altitude * 0.22) : 0;
  const bob = Math.sin(time * (3 + speedShare * 7)) * (2.5 + speedShare * 3);
  // World-scale anchor: the courier must shrink exactly like the world
  // when the chase camera pulls back or the focal length changes. The
  // camera rides 300 units behind at fov 1 (360 in a glide at fov 1.08,
  // fov 0.82 under boost), and world objects scale by focal/depth — so
  // the hero scale carries the same (300/back)*fov factor. A fixed
  // screen-space hero stayed giant in a glide while houses, trees and
  // villagers all shrank away beneath it. Base 0.58 at 800p makes the
  // figure ~155px tall riding, ~140px gliding: clearly below the
  // 115–187-unit houses and 120-unit trees, comparable to a villager
  // (~58 units) at the same depth.
  const back = player.mode === "glide" ? 360 : 300;
  const cameraFactor = (300 / back) * (camera?.fov || 1);
  // Portrait phones: height alone would keep the desktop-sized figure
  // on a 390-wide screen, wings spanning most of the frame. Ease the
  // scale down with width below 760 so the courier stays in proportion
  // to the narrower view (desktop framing is untouched).
  const widthFit = Math.min(1, Math.sqrt(view.w / 760));
  const scale = (view.h / 800) * 0.58 * cameraFactor * widthFit;
  const cy = groundY - 150 * scale - lift + bob;

  // Shadow stays on the ground and shrinks as the bike climbs.
  ctx.beginPath();
  ctx.ellipse(cx, groundY - 6, (118 - lift * 0.45) * scale, 24 * scale, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(60,38,20,${0.34 - Math.min(0.2, lift / 600)})`;
  ctx.fill();

  if (player.boosting || Math.abs(player.speed) > 780) drawSpeedLines(ctx, view, player, time);
  drawDust(ctx, view, player, time, cx, groundY);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(lean * 0.16);
  ctx.scale(scale, scale);
  if (player.mode === "walk") drawWalkingCourier(ctx, player, time);
  else drawRidingCourier(ctx, player, time, speedShare);
  ctx.restore();
}

function drawRidingCourier(ctx, player, time, speedShare) {
  const flutter = Math.sin(time * (6 + speedShare * 10)) * (4 + speedShare * 9);
  const gliding = player.mode === "glide";

  // Glide wings unfold from the bike's spine. Span is 456 local units:
  // at glide scale that is ~235px on a 1280-wide screen (under a fifth
  // of the frame), not the old 610-unit span that read wider than a house.
  if (gliding) {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 18, -38);
      ctx.quadraticCurveTo(side * 162, -88 - flutter, side * 228, -30 + flutter);
      ctx.quadraticCurveTo(side * 142, -4, side * 40, 26);
      ctx.closePath();
      ctx.fillStyle = side < 0 ? "#e2703a" : "#ef8148";
      ctx.fill();
      ctx.strokeStyle = "rgba(120,45,20,0.65)";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(side * 30, -30);
      ctx.lineTo(side * 214, -34 + flutter);
      ctx.strokeStyle = "rgba(255,220,170,0.8)";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  // Hover glow under the hull.
  const glow = ctx.createRadialGradient(0, 92, 4, 0, 92, 150);
  glow.addColorStop(0, player.boosting ? "rgba(255,190,90,0.85)" : "rgba(123,224,211,0.65)");
  glow.addColorStop(1, "rgba(123,224,211,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.ellipse(0, 92, 150, 34, 0, 0, Math.PI * 2);
  ctx.fill();

  // Thruster flames.
  for (const side of [-1, 1]) {
    const flame = 34 + speedShare * 66 + Math.sin(time * 31 + side) * 9;
    ctx.beginPath();
    ctx.moveTo(side * 58 - 15, 62);
    ctx.lineTo(side * 58, 62 + flame);
    ctx.lineTo(side * 58 + 15, 62);
    ctx.closePath();
    ctx.fillStyle = player.boosting ? "#ffb347" : "#7be0d3";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(side * 58 - 7, 62);
    ctx.lineTo(side * 58, 62 + flame * 0.55);
    ctx.lineTo(side * 58 + 7, 62);
    ctx.closePath();
    ctx.fillStyle = "#ffffff";
    ctx.fill();
  }

  // Hull: a sleek teardrop seen from behind and above.
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.quadraticCurveTo(74, -70, 88, 8);
  ctx.quadraticCurveTo(92, 62, 52, 78);
  ctx.lineTo(-52, 78);
  ctx.quadraticCurveTo(-92, 62, -88, 8);
  ctx.quadraticCurveTo(-74, -70, 0, -118);
  ctx.closePath();
  const hull = ctx.createLinearGradient(-90, 0, 90, 0);
  hull.addColorStop(0, "#8c3b2e");
  hull.addColorStop(0.42, "#d96b43");
  hull.addColorStop(0.62, "#f08a54");
  hull.addColorStop(1, "#7c3327");
  ctx.fillStyle = hull;
  ctx.fill();
  ctx.strokeStyle = "rgba(70,28,18,0.8)";
  ctx.lineWidth = 4;
  ctx.stroke();

  // Brass spine and side fins.
  ctx.beginPath();
  ctx.moveTo(0, -112);
  ctx.quadraticCurveTo(16, -30, 10, 74);
  ctx.lineTo(-10, 74);
  ctx.quadraticCurveTo(-16, -30, 0, -112);
  ctx.fillStyle = "#e9b558";
  ctx.fill();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 76, 18);
    ctx.lineTo(side * 138, 58 + flutter * 0.4);
    ctx.lineTo(side * 82, 70);
    ctx.closePath();
    ctx.fillStyle = "#2e6f73";
    ctx.fill();
  }

  // Parcel box strapped behind the seat, stamped with the Skyring mark.
  if (player.carrying) {
    ctx.fillStyle = "#c99a5b";
    ctx.strokeStyle = "#7d5a30";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-44, 6, 88, 62, 8);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#8a6535";
    ctx.beginPath();
    ctx.moveTo(-44, 26);
    ctx.lineTo(44, 26);
    ctx.moveTo(0, 6);
    ctx.lineTo(0, 68);
    ctx.stroke();
    // Leather straps with brass buckles, and a stamped delivery label.
    ctx.fillStyle = "#7d4f28";
    ctx.fillRect(-31, 6, 9, 62);
    ctx.fillRect(22, 6, 9, 62);
    ctx.fillStyle = "#e9b558";
    ctx.fillRect(-30, 34, 7, 9);
    ctx.fillRect(23, 34, 7, 9);
    ctx.fillStyle = "#fff2d8";
    ctx.beginPath();
    ctx.roundRect(-17, 34, 34, 24, 3);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 46, 11, 5.5, -0.3, 0, Math.PI * 2);
    ctx.strokeStyle = "#c65d3b";
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.fillStyle = "#c65d3b";
    ctx.beginPath();
    ctx.arc(0, 46, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  drawRider(ctx, time, flutter, speedShare);

  // Tail-light bar across the hull's rear, brightening under boost.
  const tailGlow = ctx.createRadialGradient(0, 74, 2, 0, 74, 74);
  tailGlow.addColorStop(0, player.boosting ? "rgba(255,120,80,0.85)" : "rgba(255,90,80,0.55)");
  tailGlow.addColorStop(1, "rgba(255,90,80,0)");
  ctx.fillStyle = tailGlow;
  ctx.beginPath();
  ctx.ellipse(0, 74, 74, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-40, 66, 80, 13, 7);
  ctx.fillStyle = player.boosting ? "#ff7a52" : "#e2543e";
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-34, 69, 68, 4, 2);
  ctx.fillStyle = "rgba(255,230,210,0.9)";
  ctx.fill();
}

function drawRider(ctx, time, flutter, speedShare) {
  // Cloak streaming behind, wider the faster the ride.
  const spread = 54 + speedShare * 34;
  ctx.beginPath();
  ctx.moveTo(-34, -128);
  ctx.quadraticCurveTo(-spread, -52, -spread + flutter, 34 + flutter);
  ctx.quadraticCurveTo(0, 4, spread - flutter, 34 - flutter);
  ctx.quadraticCurveTo(spread, -52, 34, -128);
  ctx.closePath();
  const cloak = ctx.createLinearGradient(0, -140, 0, 40);
  cloak.addColorStop(0, "#31556e");
  cloak.addColorStop(1, "#1e3a4f");
  ctx.fillStyle = cloak;
  ctx.fill();
  ctx.strokeStyle = "#e9b558";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-30, -118);
  ctx.lineTo(34, -34);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,217,160,0.75)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-spread + flutter, 30 + flutter);
  ctx.quadraticCurveTo(0, 0, spread - flutter, 30 - flutter);
  ctx.stroke();
  // Embroidered Skyring emblem on the cloak's back, hem stitching below.
  ctx.save();
  ctx.translate(-6, -72);
  ctx.rotate(-0.32);
  ctx.beginPath();
  ctx.ellipse(0, 0, 27, 12, 0, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255,217,160,0.9)";
  ctx.lineWidth = 3.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 7.5, 0, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(123,224,211,0.75)";
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath();
  ctx.arc(-6, -72, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,217,160,0.85)";
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.arc(i * 15 + flutter * 0.3, 16 - Math.abs(i) * 3.4, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#8a5a34";
  ctx.beginPath();
  ctx.roundRect(26, -52, 40, 34, 7);
  ctx.fill();
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(40, -52, 11, 34);

  // Arms reaching to the bars.
  ctx.strokeStyle = "#31556e";
  ctx.lineWidth = 21;
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 30, -112);
    ctx.quadraticCurveTo(side * 74, -92, side * 82, -52);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(side * 82, -50, 12, 0, Math.PI * 2);
    ctx.fillStyle = "#e8b08a";
    ctx.fill();
  }

  // Boots on the pegs.
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#4a3220";
    ctx.beginPath();
    ctx.roundRect(side * 62 - 13, 34, 27, 40, 9);
    ctx.fill();
  }

  // Head, hair and the courier's amber scarf.
  ctx.beginPath();
  ctx.arc(0, -158, 31, 0, Math.PI * 2);
  ctx.fillStyle = "#e8b08a";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -166, 32, Math.PI * 0.95, Math.PI * 2.05);
  ctx.quadraticCurveTo(0, -196, -32, -166);
  ctx.fillStyle = "#3a2a22";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-30, -138);
  ctx.quadraticCurveTo(0, -122, 30, -138);
  ctx.lineTo(30, -120);
  ctx.quadraticCurveTo(0, -106, -30, -120);
  ctx.closePath();
  ctx.fillStyle = "#f2a541";
  ctx.fill();
  // Two scarf tails streaming in the slipstream, fringed at the ends.
  const wave = Math.sin(time * (7 + speedShare * 9)) * (5 + speedShare * 10);
  ctx.beginPath();
  ctx.moveTo(24, -126);
  ctx.quadraticCurveTo(78 + flutter, -106 + wave, 98 + flutter * 1.7, -54 + flutter + wave);
  ctx.quadraticCurveTo(60, -70 + wave * 0.5, 30, -104);
  ctx.closePath();
  ctx.fillStyle = "#e2703a";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-24, -124);
  ctx.quadraticCurveTo(-66 - flutter * 0.7, -100 - wave, -80 - flutter * 1.2, -62 - flutter - wave * 0.6);
  ctx.quadraticCurveTo(-48, -74, -28, -102);
  ctx.closePath();
  ctx.fillStyle = "#d9632f";
  ctx.fill();
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(88 + flutter * 1.55 - i * 7, -60 + flutter + wave + i * 4.5);
    ctx.lineTo(102 + flutter * 1.8 - i * 7, -50 + flutter + wave + i * 4.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-72 - flutter * 1.1 + i * 6, -66 - flutter - wave * 0.6 + i * 4);
    ctx.lineTo(-84 - flutter * 1.3 + i * 6, -56 - flutter - wave * 0.6 + i * 4);
    ctx.stroke();
  }

  // Three-quarter face: cheek light, ear, nose hint and the side of
  // the goggles, so the courier reads as a person, not a helmet back.
  ctx.beginPath();
  ctx.arc(17, -148, 13, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,214,178,0.85)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-27, -152, 7, 0, Math.PI * 2);
  ctx.fillStyle = "#d99a6e";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(29, -150, 5, 0, Math.PI * 2);
  ctx.fillStyle = "#d99a6e";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(20, -156, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = "#3a2a22";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(15, -138, 6, 0.15 * Math.PI, 0.75 * Math.PI);
  ctx.strokeStyle = "rgba(140,80,50,0.8)";
  ctx.lineWidth = 2.6;
  ctx.stroke();
  // Hair bun at the back of the head.
  ctx.beginPath();
  ctx.arc(-24, -178, 11, 0, Math.PI * 2);
  ctx.fillStyle = "#3a2a22";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-27, -182, 4, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,217,160,0.7)";
  ctx.fill();
  // Goggles strap and the amber lens catching the light on the side.
  ctx.fillStyle = "#6d4a2f";
  ctx.fillRect(-31, -168, 62, 9);
  ctx.beginPath();
  ctx.ellipse(24, -163, 11, 8, -0.15, 0, Math.PI * 2);
  ctx.fillStyle = "#f2a541";
  ctx.fill();
  ctx.strokeStyle = "#6d4a2f";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(20, -166, 4, 2.6, -0.4, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fill();
}

function drawWalkingCourier(ctx, player, time) {
  const step = Math.sin(time * 7) * (Math.abs(player.speed) > 8 ? 1 : 0.15);
  // The parked bike rests beside the courier.
  ctx.save();
  ctx.translate(112, 74);
  ctx.scale(0.42, 0.42);
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.quadraticCurveTo(74, -70, 88, 8);
  ctx.quadraticCurveTo(92, 62, 52, 78);
  ctx.lineTo(-52, 78);
  ctx.quadraticCurveTo(-92, 62, -88, 8);
  ctx.quadraticCurveTo(-74, -70, 0, -118);
  ctx.closePath();
  ctx.fillStyle = "#c65d3b";
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = "#2c4a63";
  ctx.lineWidth = 24;
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 14, 6);
    ctx.lineTo(side * 18 + step * side * 16, 86);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-38, -118);
  ctx.quadraticCurveTo(-52, -20, -40, 30);
  ctx.quadraticCurveTo(0, 8, 40, 30);
  ctx.quadraticCurveTo(52, -20, 38, -118);
  ctx.closePath();
  ctx.fillStyle = "#31556e";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -146, 30, 0, Math.PI * 2);
  ctx.fillStyle = "#e8b08a";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -154, 31, Math.PI * 0.95, Math.PI * 2.05);
  ctx.quadraticCurveTo(0, -184, -31, -154);
  ctx.fillStyle = "#3a2a22";
  ctx.fill();
  ctx.fillStyle = "#f2a541";
  ctx.fillRect(-29, -126, 58, 17);
  // Lantern in hand.
  const sway = Math.sin(time * 2.6) * 7;
  ctx.strokeStyle = "#6d4a2f";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(48, -62);
  ctx.lineTo(62 + sway, -28);
  ctx.stroke();
  const lamp = ctx.createRadialGradient(62 + sway, -8, 2, 62 + sway, -8, 52);
  lamp.addColorStop(0, "rgba(255,240,190,0.95)");
  lamp.addColorStop(1, "rgba(255,220,150,0)");
  ctx.fillStyle = lamp;
  ctx.beginPath();
  ctx.arc(62 + sway, -8, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath();
  ctx.roundRect(50 + sway, -24, 24, 32, 6);
  ctx.fill();
}

function drawDust(ctx, view, player, time, cx, groundY) {
  const speedShare = Math.min(1, Math.abs(player.speed) / 620);
  if (speedShare < 0.18 || player.altitude > 60) return;
  for (let i = 0; i < 26; i++) {
    const phase = (time * (0.7 + speedShare) + i * 0.173) % 1;
    const side = i % 2 ? 1 : -1;
    const x = cx + side * (36 + phase * 190) + Math.sin(i * 7.3) * 22;
    const y = groundY - 16 - phase * 66;
    const r = 5 + phase * 20;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.7, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(238,214,170,${0.26 * (1 - phase) * speedShare})`;
    ctx.fill();
  }
}

function drawSpeedLines(ctx, view, player, time) {
  const rush = Math.min(1, Math.abs(player.speed) / 850);
  ctx.strokeStyle = "rgba(255,246,225,0.5)";
  ctx.lineWidth = 2.8;
  ctx.lineCap = "round";
  for (let i = 0; i < 46; i++) {
    const phase = (time * 1.9 + i * 0.291) % 1;
    const angle = (i / 46) * Math.PI * 2;
    const inner = 0.34 + phase * 0.34;
    const outer = inner + 0.05 + phase * 0.09;
    const cx = view.w / 2;
    const cy = view.h * 0.52;
    ctx.globalAlpha = (1 - phase) * (0.45 + rush * 0.5);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * view.w * inner, cy + Math.sin(angle) * view.h * inner);
    ctx.lineTo(cx + Math.cos(angle) * view.w * outer, cy + Math.sin(angle) * view.h * outer);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
