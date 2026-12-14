// Parsers for the markdown that flickerloop's Render() returns. They read the
// same pages a person sees on gnoweb, so the hall needs no extra realm API.
import type { Jam, Loop } from "./types";

const codeBlocks = (md: string): string[] => {
  const out: string[] = [];
  const re = /\x60\x60\x60text\n([\s\S]*?)\n\x60\x60\x60/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(md))) out.push(m[1]);
  return out;
};

const unescape = (s: string) => s.replace(/\\([\\`*_{}\[\]()#+\-.!|<>~])/g, "$1");

/** Loop ids linked from a page (home, jams, top). */
export function linkedIds(md: string): number[] {
  const ids = new Set<number>();
  const re = /:anim\/(\d+)\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(md))) ids.add(Number(m[1]));
  return [...ids];
}

/** A published loop's page: anim/{id}. */
export function parseLoopPage(md: string, id: number) {
  const title = unescape((md.match(/^# (.+)$/m) || [])[1] || "Untitled");
  const prompt = unescape((md.match(/^> (.+)$/m) || [])[1] || "");
  const credits = md.match(/- (Solo loop|Jam), (\d+)x(\d+), published at block (\d+)/);
  if (!credits) throw new Error("loop " + id + ": no credits line");
  const fps = Number((md.match(/Intended speed: (\d+) fps/) || [])[1] || 4);
  const creator = (md.match(/- Started by (g1[0-9a-z]+)/) || [])[1] || "";
  const claps = md.match(/^- (\d+) claps?$/m);
  const artists: string[] = [];
  const slotRe = /- Slot \d+ drawn by (g1[0-9a-z]+)/g;
  let m: RegExpExecArray | null;
  while ((m = slotRe.exec(md))) artists.push(m[1]);
  return {
    id,
    title,
    prompt,
    kind: credits[1] === "Jam" ? ("jam" as const) : ("solo" as const),
    width: Number(credits[2]),
    height: Number(credits[3]),
    publishedAt: Number(credits[4]),
    fps,
    creator,
    applause: claps ? Number(claps[1]) : 0,
    minted: /Minted as FLKR/.test(md),
    artists,
  };
}

/** The filmstrip page anim/{id}/strip: frames laid side by side between sprocket rows. */
export function parseStrip(md: string, width: number, height: number): string[] {
  const block = codeBlocks(md)[0];
  if (!block) throw new Error("no filmstrip block");
  const lines = block.split("\n");
  const frames: string[] = [];
  const cell = width + 2;
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].startsWith("+")) continue;
    const rows = lines.slice(i + 1, i + 1 + height);
    if (rows.length < height || !rows.every((r) => r.startsWith("|"))) continue;
    const count = Math.round((rows[0].length - 1) / (cell + 1));
    for (let k = 0; k < count; k++) {
      const start = 1 + k * (cell + 1) + 1;
      frames.push(rows.map((r) => r.slice(start, start + width).padEnd(width, " ")).join("\n"));
    }
    i += height + 1; // skip the closing sprocket row
  }
  return frames;
}

/** An open jam's page: anim/{id} while slots are still empty. */
export function parseOpenJam(md: string, id: number): Jam {
  const title = unescape((md.match(/^# Jam: (.+)$/m) || [])[1] || "Jam");
  const prompt = unescape((md.match(/^> (.+)$/m) || [])[1] || "");
  const size = md.match(/(\d+)x(\d+) characters each/);
  const block = codeBlocks(md)[0] || "";
  const slots: Jam["slots"] = [];
  for (const line of block.split("\n")) {
    const m = line.match(/^slot\s+\d+ \|(.*)\|  (.+)$/);
    if (!m) continue;
    const open = m[2].trim() === "open";
    slots.push({ seam: open ? null : m[1], artist: open ? null : m[2].trim() });
  }
  return { key: "jam-" + id, id, title, prompt, width: size ? Number(size[1]) : 24, height: size ? Number(size[2]) : 4, slots };
}

export function toLoop(meta: ReturnType<typeof parseLoopPage>, frames: string[]): Loop {
  return {
    key: "live-" + meta.id,
    onChain: true,
    ...meta,
    frames,
  };
}
