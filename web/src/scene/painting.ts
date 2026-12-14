// Draws a loop frame as a small paper "painting" on a canvas. The same canvas
// is the WebGL texture in the hall and the full-screen picture after the dive,
// so the two always match.
import type { Jam, Loop } from "../data/types";
import { shortAddr } from "../data/wall";

export const PAPER = "#F3E9D2";
export const INK = "#2B1D14";
export const AMBER = "#C8742B";
export const MONO = "'IBM Plex Mono', ui-monospace, monospace";
export const SERIF = "'Fraunces Variable', 'Fraunces', Georgia, serif";

export interface Layout {
  cols: number;
  rows: number;
  font: number; // px
  cw: number; // char advance
  lh: number; // line height
  w: number; // canvas size
  h: number;
  artX: number; // art box inside the canvas
  artY: number;
  artW: number;
  artH: number;
}

let grainCache: HTMLCanvasElement | null = null;
export function grain(): HTMLCanvasElement {
  if (grainCache) return grainCache;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const img = g.createImageData(256, 256);
  let s = 42;
  for (let i = 0; i < img.data.length; i += 4) {
    s = (s * 16807) % 2147483647;
    const v = (s / 2147483647) * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 14;
  }
  g.putImageData(img, 0, 0);
  // a few long paper fibres
  g.strokeStyle = "rgba(120,90,50,0.06)";
  for (let k = 0; k < 40; k++) {
    s = (s * 16807) % 2147483647;
    const x = (s % 256), y = ((s >> 8) % 256);
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + 20, y + 6, x + 38, y - 4);
    g.stroke();
  }
  grainCache = c;
  return c;
}

/** Size a painting canvas for cols x rows of text, about maxPx on its long side. */
export function layoutFor(cols: number, rows: number, maxPx = 1024, minAspect = 0.9, maxAspect = 1.9): Layout {
  const charAspect = 0.6, lineK = 1.22;
  const artAspect = (cols * charAspect) / (rows * lineK);
  const aspect = Math.min(maxAspect, Math.max(minAspect, artAspect * 1.08));
  const w = aspect >= 1 ? maxPx : Math.round(maxPx * aspect);
  const h = aspect >= 1 ? Math.round(maxPx / aspect) : maxPx;
  const font = Math.floor(Math.min((w * 0.8) / (cols * charAspect), (h * 0.76) / (rows * lineK)));
  const cw = font * charAspect, lh = font * lineK;
  const artW = cols * cw, artH = rows * lh;
  return { cols, rows, font, cw, lh, w, h, artW, artH, artX: (w - artW) / 2, artY: (h - artH) / 2 };
}

function paper(g: CanvasRenderingContext2D, L: Layout) {
  g.fillStyle = PAPER;
  g.fillRect(0, 0, L.w, L.h);
  const pat = g.createPattern(grain(), "repeat");
  if (pat) {
    g.fillStyle = pat;
    g.fillRect(0, 0, L.w, L.h);
  }
}

function text(g: CanvasRenderingContext2D, L: Layout, lines: string[], x0 = L.artX, y0 = L.artY, color = INK) {
  g.font = "500 " + L.font + "px " + MONO;
  g.textBaseline = "top";
  // a faint second pass reads like ink soaking into paper
  g.fillStyle = "rgba(43,29,20,0.18)";
  lines.forEach((ln, r) => {
    for (let i = 0; i < ln.length; i++) if (ln[i] !== " ") g.fillText(ln[i], x0 + i * L.cw + 0.8, y0 + r * L.lh + 0.8);
  });
  g.fillStyle = color;
  lines.forEach((ln, r) => {
    for (let i = 0; i < ln.length; i++) if (ln[i] !== " ") g.fillText(ln[i], x0 + i * L.cw, y0 + r * L.lh);
  });
}

export function drawLoopFrame(g: CanvasRenderingContext2D, L: Layout, loop: Loop, index: number) {
  paper(g, L);
  text(g, L, loop.frames[index % loop.frames.length].split("\n"));
}

/** The jam painting: the folded film, one seam per drawn slot, like the realm's jam page. */
export function jamLayout(jam: Jam): Layout {
  return layoutFor(jam.width + 16, jam.slots.length + 5, 1024, 1.2, 1.7);
}

export function drawJam(g: CanvasRenderingContext2D, L: Layout, jam: Jam, blink: boolean) {
  paper(g, L);
  const w = jam.width;
  const rule = "+" + "-".repeat(w) + "+";
  const lines: string[] = [];
  const firstOpen = jam.slots.findIndex((s) => !s.seam);
  lines.push("JAM: " + jam.title.toUpperCase());
  lines.push("");
  lines.push("        " + rule);
  jam.slots.forEach((s, i) => {
    const num = String(i + 1).padStart(2, " ");
    let body = s.seam ?? ".".repeat(w);
    if (i === firstOpen && blink) body = "_" + body.slice(1);
    lines.push("slot " + num + " |" + body + "| " + (s.seam ? "drawn" : "open"));
  });
  lines.push("        " + rule);
  const drawn = jam.slots.filter((s) => s.seam).length;
  lines.push(drawn + " of " + jam.slots.length + " drawn");
  text(g, L, lines);
}

/** The small brass plaque under a frame. */
export function drawPlaque(g: CanvasRenderingContext2D, w: number, h: number, title: string, line: string) {
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, "#d9b46a");
  grd.addColorStop(0.5, "#b88a3e");
  grd.addColorStop(1, "#8f6528");
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = "rgba(60,36,12,0.6)";
  g.lineWidth = Math.max(2, h * 0.03);
  g.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#3a230e";
  let size = h * 0.3;
  g.font = "600 " + size + "px " + SERIF;
  while (g.measureText(title).width > w * 0.88 && size > 8) {
    size -= 1;
    g.font = "600 " + size + "px " + SERIF;
  }
  g.fillText(title, w / 2, h * 0.38);
  g.font = "italic 400 " + h * 0.17 + "px " + SERIF;
  g.fillStyle = "rgba(58,35,14,0.85)";
  g.fillText(line, w / 2, h * 0.72);
}

export function plaqueLine(loop: Loop) {
  return shortAddr(loop.creator) + "  \u00b7  " + loop.frames.length + " frames  \u00b7  " + loop.applause + (loop.applause === 1 ? " clap" : " claps");
}
