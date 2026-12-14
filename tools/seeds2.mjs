// Flickerloop seed loops (the six extra tavern loops). Generates
//   history/flickerloop2/seeds_extra.gno  (unpadded seed source; tools/prepad_seeds.py
//                                        turns it into the pre-padded realm/seeds*.gno)
//   web/src/data/seeds2.json                (offline fallback copy for the web hall)
// Run: node tools/seeds2.mjs
import fs from "node:fs";
import path from "node:path";
const HERE = path.dirname(new URL(import.meta.url).pathname);
const ROOT = path.resolve(HERE, "..");

function grid(w, h) { return Array.from({ length: h }, () => Array(w).fill(" ")); }
function put(g, r, c, s) { for (let i = 0; i < s.length; i++) { if (r >= 0 && r < g.length && c + i >= 0 && c + i < g[0].length && s[i] !== "\u0000") g[r][c + i] = s[i]; } }
function putBlock(g, r, c, lines) { lines.forEach((l, i) => put(g, r + i, c, l)); }
function str(g) { return g.map(r => r.join("").replace(/\s+$/, "")).join("\n").replace(/\n+$/, ""); }

// 1. Barkeep pours a pint ------------------------------------------------
function pint() {
  const W = 22, H = 11, frames = [];
  // glass interior cols 7..11, rows 5..8
  const plan = [
    { lvl: 0, stream: false, drip: true },
    { lvl: 0, stream: true },
    { lvl: 1, stream: true },
    { lvl: 2, stream: true },
    { lvl: 3, stream: true },
    { lvl: 4, stream: true },
    { lvl: 4, stream: false, head: 1 },
    { lvl: 4, stream: false, head: 2 },
  ];
  for (const p of plan) {
    const g = grid(W, H);
    putBlock(g, 0, 4, [".-=======-.", "|  A L E  |", "'--.___.--'"]);
    putBlock(g, 4, 6, [".-----.", "|     |", "|     |__", "|     |  )", "|     |__)", "'-----'"]);
    put(g, 10, 1, "====================");
    for (let i = 0; i < p.lvl; i++) {
      const r = 8 - i;
      put(g, r, 7, i === p.lvl - 1 && !p.head ? "~~~~~" : ":::::");
    }
    if (p.head) { put(g, 5, 7, ":::::"); put(g, 4, 6, p.head === 1 ? "(o~O~o)" : "(O~o~O)"); put(g, 3, 6, p.head === 1 ? "  . o  " : "  o .  "); }
    const top = 8 - p.lvl; // first empty row above liquid
    if (p.stream) for (let r = 3; r <= top && r <= 8; r++) put(g, r, 9, "|");
    if (p.drip) put(g, 3, 9, ".");
    frames.push(str(g));
  }
  return { title: "Pouring a Pint", width: W, height: H, fps: 3, frames };
}

// 2. Candle on the corner table ---------------------------------------
function candle() {
  const W = 17, H = 11, frames = [];
  const flames = [
    ["   (   ", "  ) )  ", " ( ( ) "],
    ["    )  ", "   ( ( ", "  ) ) )"],
    ["   ,   ", "  ( )  ", " ( ( ) "],
    ["  (    ", " ) )   ", " ( ( ) "],
    ["   )   ", "  ( (  ", " ) ) ( "],
    ["   .   ", "  ( )  ", " (   ) "],
  ];
  const glow = [
    [" .           . ", "               "],
    ["   '       '   ", " .           . "],
    [" .           . ", "   '       '   "],
    ["               ", " '           ' "],
    ["   .       .   ", "               "],
    [" '           ' ", "   .       .   "],
  ];
  flames.forEach((f, i) => {
    const g = grid(W, H);
    put(g, 1, 1, glow[i][0]); put(g, 3, 1, glow[i][1]);
    putBlock(g, 0, 5, f);
    put(g, 3, 8, "|");
    putBlock(g, 4, 6, [".~'~.", "|   |", "|   |", "|   |"]);
    // a wax drip slides down the left side
    const d = Math.min(3, Math.floor(i / 2));
    put(g, 5 + d, 6, ":");
    putBlock(g, 8, 2, ["____|___|____", "\\___________/"]);
    put(g, 10, 0, "=================");
    frames.push(str(g));
  });
  return { title: "Candle on the Corner Table", width: W, height: H, fps: 5, frames };
}

// 3. Hearth fire --------------------------------------------------------
function hearth() {
  const W = 30, H = 12, N = 8, frames = [];
  const inner = 22, left = 4; // fire columns 4..25
  for (let f = 0; f < N; f++) {
    const g = grid(W, H);
    putBlock(g, 0, 0, [
      "  __________________________",
      " |  ______________________  |",
      " | |                      | |",
      " | |                      | |",
      " | |                      | |",
      " | |                      | |",
      " | |                      | |",
      " | |                      | |",
      " | |                      | |",
      " |_|__[__][__][__][__]____|_|",
      "/____________________________\\",
    ]);
    put(g, 11, 0, "  '.____.'      '.____.'  ");
    // flames: rows 4..8, height per column from a smooth shape plus a flicker
    for (let c = 0; c < inner; c++) {
      const x = c / (inner - 1);
      const shape = Math.sin(Math.PI * x) * 4.2 + 0.6;
      const flick = Math.sin(c * 1.7 + f * 2.1) * 0.9 + Math.sin(c * 0.6 - f * 1.3) * 0.7;
      const h = Math.max(1, Math.min(5, Math.round(shape + flick)));
      for (let k = 0; k < h; k++) {
        const r = 8 - k;
        let ch;
        if (k === h - 1) ch = (c + f) % 3 === 0 ? "'" : (c + f) % 3 === 1 ? "," : ".";
        else if (k === 0) ch = (c + f) % 2 ? "(" : ")";
        else ch = (c + k + f) % 2 ? ")" : "(";
        put(g, r, left + c, ch);
      }
    }
    // logs under the fire
    put(g, 8, 6, "_)__(___)__(___)__(_");
    // sparks rise up the flue
    const sp = [[3, 9 + ((f * 3) % 12)], [2, 18 - ((f * 2) % 8)], [3, 14 + ((f * 5) % 7)]];
    sp.forEach(([r, c], i) => { if ((f + i) % 3 !== 2) put(g, Math.max(2, r - (f % 2)), c, i === 1 ? "*" : "."); });
    frames.push(str(g));
  }
  return { title: "Hearth Fire", width: W, height: H, fps: 6, frames };
}

// 4. The bard strums a lute ---------------------------------------------
function bard() {
  const W = 28, H = 10, N = 8, frames = [];
  const notes = ["d", "b", "~d", "d~"];
  for (let f = 0; f < N; f++) {
    const g = grid(W, H);
    putBlock(g, 2, 2, [
      "    /\\",
      "   /  \\",
      "  /____\\",
      f === 5 ? "  (-  -)" : "  (o  o)",
      " ( \\__/ )",
    ]);
    // body with lute; strumming hand alternates
    put(g, 7, 2, "  |    |");
    put(g, 7, 10, f % 2 ? "(@)=#=#=#==<" : "(@)=#=#=#==<");
    put(g, 7, 8, f % 2 ? "\\" : "/");
    put(g, 8, 2, "  |____|");
    put(g, 9, 0, "  ==========================");
    // three notes rising on a diagonal, staggered
    for (let n = 0; n < 3; n++) {
      const t = (f + n * 3) % N; // 0..7
      if (t > 5) continue;
      const r = 6 - t;
      const c = 14 + t * 2 + n;
      put(g, r, c, notes[(n + Math.floor((f + n) / 2)) % notes.length]);
    }
    frames.push(str(g));
  }
  return { title: "The Bard Strums a Lute", width: W, height: H, fps: 4, frames };
}

// 5. Dice on the barrel -------------------------------------------------
function dice() {
  const W = 30, H = 10, frames = [];
  const sq = (face) => [".---.", face, "'---'"];
  const rot = [" /\\ ", "<  >", " \\/ "];
  const faces = { 1: "| o |", 3: "|o o|", 5: "|o:o|", 6: "|:::|" };
  const path = [
    { x: 1, y: 0, k: "rot" },
    { x: 5, y: 2, k: 1 },
    { x: 9, y: 0, k: "rot" },
    { x: 13, y: 2, k: 3 },
    { x: 16, y: 1, k: "rot" },
    { x: 19, y: 3, k: 5 },
    { x: 20, y: 3, k: 6 },
    { x: 20, y: 3, k: 6, shine: true },
  ];
  for (const p of path) {
    const g = grid(W, H);
    put(g, 6, 0, "______________________________");
    putBlock(g, 7, 1, [")  |  |  |  |  |  |  |  |  (", ")==|==|==|==|==|==|==|==|==(", ")  |  |  |  |  |  |  |  |  ("]);
    if (p.k === "rot") putBlock(g, p.y, p.x, rot);
    else putBlock(g, p.y, p.x, sq(faces[p.k]));
    if (p.k === 5) { put(g, 5, p.x - 1, "("); put(g, 5, p.x + 5, ")"); }
    if (p.shine) { put(g, 2, p.x + 6, "*"); put(g, 1, p.x + 4, "."); }
    
    frames.push(str(g));
  }
  return { title: "Dice on the Barrel", width: W, height: H, fps: 4, frames };
}

// 6. The tavern cat naps --------------------------------------------------
function cat() {
  const W = 24, H = 8, N = 8, frames = [];
  for (let f = 0; f < N; f++) {
    const g = grid(W, H);
    const inhale = f % 4 < 2;
    put(g, 2, 3, f === 6 ? "/|_/\\" : "/\\_/\\");
    put(g, 3, 2, "( -.- )");
    put(g, 4, 3, inhale ? "> ^ <.----." : "> ^ <______");
    put(g, 5, 2, "(          )");
    put(g, 6, 2, "(__)(__)____)");
    // tail flicks every other beat
    put(g, 5, 14, ["~", "~", "_", ")", "~", "~", "_", ")"][f]);
    if (f % 4 === 3) put(g, 4, 15, "(");
    // z z rising
    for (let k = 0; k < 2; k++) {
      const t = (f + k * 4) % N;
      if (t > 3) continue;
      put(g, 2 - Math.floor(t / 2), 11 + t * 2, t < 2 ? "z" : "Z");
    }
    put(g, 7, 0, "  .~~~~~~~~~~~~~~~~~~.");
    frames.push(str(g));
  }
  return { title: "Tavern Cat Naps", width: W, height: H, fps: 3, frames };
}

const loops = [pint(), candle(), hearth(), bard(), dice(), cat()];
for (const l of loops) {
  if (l.frames.length < 6 || l.frames.length > 12) throw new Error(l.title + " frame count");
  for (const f of l.frames) {
    const rows = f.split("\n");
    if (rows.length > l.height) throw new Error(l.title + " too tall " + rows.length);
    for (const r of rows) {
      if (r.length > l.width) throw new Error(l.title + " too wide: " + JSON.stringify(r));
      if (/[^\x20-\x7e]|`/.test(r)) throw new Error(l.title + " bad char");
    }
  }
}

// gno file
let gno = "package flickerloop2\n\n// Code generated by tools/seeds2.mjs. DO NOT EDIT.\n\n";
gno += "type seedLoop struct {\n\ttitle  string\n\twidth  int\n\theight int\n\tfps    int\n\tframes []string\n}\n\n";
gno += "// extraSeeds hang on the wall after the two original loops and the jam.\nvar extraSeeds = []seedLoop{\n";
for (const l of loops) {
  gno += "\t{\n\t\ttitle: " + JSON.stringify(l.title) + ", width: " + l.width + ", height: " + l.height + ", fps: " + l.fps + ",\n\t\tframes: []string{\n";
  for (const f of l.frames) gno += "\t\t\t" + JSON.stringify(f) + ",\n";
  gno += "\t\t},\n\t},\n";
}
gno += "}\n";
const gdir = path.join(ROOT, "history/flickerloop2");
if (fs.existsSync(gdir)) fs.writeFileSync(path.join(gdir, "seeds_extra.gno"), gno);
const wdir = path.join(ROOT, "web/src/data");
fs.mkdirSync(wdir, { recursive: true });
fs.writeFileSync(path.join(wdir, "seeds2.json"), JSON.stringify(loops, null, 1));
if (process.argv.includes("--print")) for (const l of loops) { console.log("== " + l.title); l.frames.forEach((f, i) => console.log("-- " + i + "\n" + f)); }
console.log("ok", loops.map(l => l.title + "(" + l.frames.length + ")").join(", "));
