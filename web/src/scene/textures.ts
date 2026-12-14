// Procedural textures: no image files, everything is drawn on canvases.
import * as THREE from "three";

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function valueNoise(seed: number) {
  const r = rng(seed);
  const p = new Float32Array(256 * 256).map(() => r());
  const at = (x: number, y: number) => p[((y & 255) << 8) | (x & 255)];
  const sm = (t: number) => t * t * (3 - 2 * t);
  return (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = sm(x - xi), yf = sm(y - yi);
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  };
}

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}

function tex(c: HTMLCanvasElement, repeat?: [number, number], srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  t.anisotropy = 8;
  return t;
}

/** Walnut floor planks running along the hall. */
export function walnutPlanks(size = 1024) {
  const [c, g] = canvas(size, size);
  const n = valueNoise(7);
  const r = rng(11);
  const planks = 8;
  const pw = size / planks;
  const img = g.createImageData(size, size);
  const tones: number[][] = [];
  for (let i = 0; i < planks; i++) {
    const k = 0.82 + r() * 0.3;
    tones.push([96 * k, 60 * k, 38 * k]);
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const p = Math.floor(x / pw);
      const [tr, tg, tb] = tones[p];
      const grain = Math.sin((x * 0.09 + n(x * 0.02 + p * 13, y * 0.004) * 9) * 3.1) * 0.5 + 0.5;
      const fine = n(x * 0.6, y * 0.03);
      const k = 0.78 + grain * 0.22 + (fine - 0.5) * 0.12;
      const seam = x % pw < 2 ? 0.45 : 1;
      const end = (y + p * 173) % 700 < 2 ? 0.5 : 1;
      const i = (y * size + x) * 4;
      img.data[i] = tr * k * seam * end;
      img.data[i + 1] = tg * k * seam * end;
      img.data[i + 2] = tb * k * seam * end;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return tex(c, [1, 6]);
}

/** Lime plaster, warm and slightly mottled. */
export function plaster(size = 512) {
  const [c, g] = canvas(size, size);
  const n = valueNoise(3);
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const v = n(x * 0.012, y * 0.012) * 0.55 + n(x * 0.05, y * 0.05) * 0.3 + n(x * 0.3, y * 0.3) * 0.15;
      const k = 0.86 + v * 0.16;
      const i = (y * size + x) * 4;
      img.data[i] = 226 * k;
      img.data[i + 1] = 206 * k;
      img.data[i + 2] = 172 * k;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return tex(c, [3, 1]);
}

/** Walnut wainscot with raised panels. */
export function wainscot(w = 1024, h = 256) {
  const [c, g] = canvas(w, h);
  const n = valueNoise(5);
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const grain = Math.sin(x * 0.05 + n(x * 0.01, y * 0.05) * 8) * 0.5 + 0.5;
      const k = 0.7 + grain * 0.18 + n(x * 0.4, y * 0.4) * 0.08;
      const i = (y * w + x) * 4;
      img.data[i] = 84 * k;
      img.data[i + 1] = 52 * k;
      img.data[i + 2] = 32 * k;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const panels = 4;
  const pw = w / panels;
  for (let p = 0; p < panels; p++) {
    const x0 = p * pw + 18, y0 = 28, x1 = (p + 1) * pw - 18, y1 = h - 34;
    g.strokeStyle = "rgba(255,220,170,0.16)";
    g.lineWidth = 3;
    g.strokeRect(x0, y0, x1 - x0, y1 - y0);
    g.strokeStyle = "rgba(20,10,4,0.55)";
    g.lineWidth = 4;
    g.strokeRect(x0 + 6, y0 + 6, x1 - x0 - 12, y1 - y0 - 12);
  }
  g.fillStyle = "rgba(20,10,4,0.6)";
  g.fillRect(0, 0, w, 6);
  return tex(c, [1, 1]);
}

/** Long runner rug: oxblood field, ochre border. */
export function runnerRug(w = 256, h = 1024) {
  const [c, g] = canvas(w, h);
  const n = valueNoise(9);
  g.fillStyle = "#5a1d17";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#b07a32";
  g.fillRect(14, 0, 10, h);
  g.fillRect(w - 24, 0, 10, h);
  g.fillStyle = "#3a120e";
  g.fillRect(30, 0, 6, h);
  g.fillRect(w - 36, 0, 6, h);
  g.fillStyle = "rgba(176,122,50,0.55)";
  for (let y = 40; y < h; y += 128) {
    g.save();
    g.translate(w / 2, y + 40);
    g.rotate(Math.PI / 4);
    g.strokeStyle = "rgba(196,140,60,0.7)";
    g.lineWidth = 6;
    g.strokeRect(-26, -26, 52, 52);
    g.fillRect(-8, -8, 16, 16);
    g.restore();
  }
  const img = g.getImageData(0, 0, w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    const k = 0.85 + n(x * 0.8, y * 0.8) * 0.2;
    img.data[i] *= k; img.data[i + 1] *= k; img.data[i + 2] *= k;
  }
  g.putImageData(img, 0, 0);
  return tex(c, [1, 4]);
}

/** Soft cloudy alpha for the floor fog sheets. */
export function fogSheet(size = 256, seed = 1) {
  const [c, g] = canvas(size, size);
  const n = valueNoise(seed);
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const v = n(x * 0.02, y * 0.02) * 0.6 + n(x * 0.06, y * 0.06) * 0.4;
    const a = Math.max(0, v - 0.35) / 0.65;
    const i = (y * size + x) * 4;
    img.data[i] = 255; img.data[i + 1] = 240; img.data[i + 2] = 220;
    img.data[i + 3] = a * 255;
  }
  g.putImageData(img, 0, 0);
  return tex(c, [2, 6]);
}

export function softDot(size = 64) {
  const [c, g] = canvas(size, size);
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, "rgba(255,236,200,1)");
  grd.addColorStop(0.4, "rgba(255,220,170,0.45)");
  grd.addColorStop(1, "rgba(255,210,150,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return tex(c);
}

/** Warm pool of light thrown on the wall by a picture lamp. */
export function lightPool(size = 256) {
  const [c, g] = canvas(size, size);
  const grd = g.createRadialGradient(size / 2, size * 0.05, 0, size / 2, size * 0.25, size * 0.75);
  grd.addColorStop(0, "rgba(255,214,150,0.9)");
  grd.addColorStop(0.45, "rgba(255,196,120,0.28)");
  grd.addColorStop(1, "rgba(255,190,110,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return tex(c);
}
