import { qrender, latestHeight } from "./rpc";
import { linkedIds, parseLoopPage, parseOpenJam, parseStrip, toLoop } from "./parse";
import type { Jam, Loop, Wall } from "./types";

/** Reads the whole wall from the realm: every published loop and open jam. */
export async function loadLiveWall(rpc: string, realm: string): Promise<Wall> {
  const height = await latestHeight(rpc);
  const heightAt = Date.now();
  const ids: number[] = [];
  for (let page = 1; page <= 12; page++) {
    const md = await qrender(rpc, realm, page === 1 ? "" : "?page=" + page);
    const found = linkedIds(md).filter((id) => !ids.includes(id));
    if (!found.length) break;
    ids.push(...found);
    if (!md.includes("page=" + (page + 1))) break;
  }
  const jamIds = linkedIds(await qrender(rpc, realm, "jams"));

  const loops: Loop[] = (
    await Promise.all(
      ids.map(async (id) => {
        const [page, strip] = await Promise.all([qrender(rpc, realm, "anim/" + id), qrender(rpc, realm, "anim/" + id + "/strip")]);
        const meta = parseLoopPage(page, id);
        const frames = parseStrip(strip, meta.width, meta.height);
        if (!frames.length) throw new Error("loop " + id + " has no frames");
        return toLoop(meta, frames);
      }),
    )
  ).sort((a, b) => (a.id ?? 0) - (b.id ?? 0));

  const jams: Jam[] = await Promise.all(jamIds.map(async (id) => parseOpenJam(await qrender(rpc, realm, "anim/" + id), id)));
  if (!loops.length) throw new Error("no loops on the wall");
  return { realm, height, heightAt, loops, jams, source: "live", fetchedAt: new Date().toISOString() };
}
