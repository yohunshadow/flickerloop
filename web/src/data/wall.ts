import { ORIGINAL_REALM, type HallConfig } from "../config";
import { loadLiveWall } from "./load";
import snapshotJson from "./snapshot.json";
import seeds2Json from "./seeds2.json";
import type { Loop, Wall } from "./types";

interface SeedLoop { title: string; width: number; height: number; fps: number; frames: string[] }

const pad = (f: string, w: number, h: number) => {
  const rows = f.split("\n").map((r) => r.padEnd(w, " ").slice(0, w));
  while (rows.length < h) rows.push(" ".repeat(w));
  return rows.join("\n");
};

/**
 * NOT YET ON-CHAIN: the six extra tavern loops from flickerloop2's seeds
 * (tools/seeds2.mjs -> src/data/seeds2.json). They are only mixed into the
 * hall while it points at the original flickerloop realm, so the wall looks
 * full before flickerloop2 is deployed. Once the hall points at flickerloop2
 * (VITE_REALM_PATH or ?realm=), these same loops come live from the chain and
 * this snapshot copy is skipped.
 */
function extraSeedLoops(wall: Wall): Loop[] {
  const deployer = wall.realm.split("/")[2] || "";
  const pub = wall.loops[0]?.publishedAt ?? wall.height;
  const have = new Set(wall.loops.map((l) => l.title));
  return (seeds2Json as SeedLoop[])
    .filter((s) => !have.has(s.title))
    .map((s) => ({
      key: "seed-" + s.title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      id: null,
      onChain: false,
      kind: "solo" as const,
      title: s.title,
      prompt: "",
      creator: deployer,
      width: s.width,
      height: s.height,
      fps: s.fps,
      frames: s.frames.map((f) => pad(f, s.width, s.height)),
      publishedAt: pub,
      applause: 0,
      minted: false,
      artists: [],
    }));
}

function finish(wall: Wall): Wall {
  wall.loops = wall.loops.map((l) => ({ ...l, frames: l.frames.map((f) => pad(f, l.width, l.height)) }));
  if (wall.realm === ORIGINAL_REALM) wall.loops = [...wall.loops, ...extraSeedLoops(wall)];
  return wall;
}

export function snapshotWall(): Wall {
  const s = structuredClone(snapshotJson) as unknown as Wall;
  return finish({ ...s, source: "snapshot", heightAt: Date.now() });
}

export async function loadWall(cfg: HallConfig): Promise<Wall> {
  try {
    const live = await Promise.race([
      loadLiveWall(cfg.rpc, cfg.realm),
      new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), 15000)),
    ]);
    return finish(live);
  } catch (e) {
    console.warn("[flickerloop] live read failed, using the bundled snapshot:", e);
    return snapshotWall();
  }
}

/** Frame the realm shows at a block height: (height - publishedAt) mod frames. */
export function chainFrame(loop: Loop, height: number): number {
  const n = loop.frames.length;
  if (!n) return 0;
  return Math.max(0, height - loop.publishedAt) % n;
}

/**
 * Frame to draw right now. In "chain" mode it is exactly the realm's frame.
 * In "lively" mode it starts from the realm's frame at the last block we saw
 * and plays on at the loop's intended fps until the next block re-anchors it.
 */
export function liveFrame(loop: Loop, height: number, heightAt: number, now: number, mode: "chain" | "lively"): number {
  const base = chainFrame(loop, height);
  if (mode === "chain") return base;
  const extra = Math.floor(((now - heightAt) / 1000) * loop.fps);
  return (base + Math.max(0, extra)) % loop.frames.length;
}

export const shortAddr = (a: string) => (a.length > 14 ? a.slice(0, 8) + "..." + a.slice(-4) : a);
