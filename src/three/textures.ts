import * as THREE from "three";

/** Soft radial-gradient circle — used for snowflakes & puffs. */
export function makeSoftCircleTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.45, "rgba(255,255,255,0.85)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Blotchy smoke/snow puff sprite. */
export function makePuffTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, "rgba(255,255,255,0.95)");
  g.addColorStop(0.55, "rgba(255,255,255,0.55)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  // blotchiness so it doesn't look like a perfectly smooth ball
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 12 + Math.random() * 34;
    const x = 64 + Math.cos(a) * r;
    const y = 64 + Math.sin(a) * r;
    const rad = 6 + Math.random() * 14;
    const gg = ctx.createRadialGradient(x, y, 0, x, y, rad);
    gg.addColorStop(0, "rgba(255,255,255,0.5)");
    gg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gg;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Warm glow for lamps / headlights. */
export function makeGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, "rgba(255,236,180,1)");
  g.addColorStop(0.28, "rgba(255,206,120,0.85)");
  g.addColorStop(0.7, "rgba(255,160,60,0.22)");
  g.addColorStop(1, "rgba(255,150,50,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Warning sign texture — Parody of an Indian Railways foot-crossing board. */
export function makeSignTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext("2d")!;
  // board
  ctx.fillStyle = "#f3e6bb";
  ctx.fillRect(0, 0, 512, 320);
  ctx.strokeStyle = "#a33327";
  ctx.lineWidth = 26;
  ctx.strokeRect(16, 16, 480, 288);
  ctx.fillStyle = "#a33327";
  ctx.textAlign = "center";
  ctx.font = "900 74px 'Arial Black', Arial, sans-serif";
  ctx.fillText("FOOT", 256, 118);
  ctx.fillText("CROSSING", 256, 200);
  ctx.font = "900 34px Arial, sans-serif";
  ctx.fillStyle = "#241f18";
  ctx.fillText("RECKLESS CHILDREN AHEAD", 256, 250);
  ctx.font = "700 22px Arial, sans-serif";
  ctx.fillStyle = "#5a5344";
  ctx.fillText("— POLAR LINE AUTHORITY · EST. 1911 —", 256, 288);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
