// Smoke test: read a realm the way the hall does. Usage: npx tsx tools/check-realm.ts <realm> <rpc>
import { loadLiveWall } from "../src/data/load";
const w = await loadLiveWall(process.argv[3], process.argv[2]);
console.log("block", w.height, "loops", w.loops.length, "jams", w.jams.length);
for (const l of w.loops) console.log(" -", l.id, l.title, l.width + "x" + l.height, l.frames.length, "frames", l.fps, "fps");
for (const j of w.jams) console.log(" - jam", j.id, j.title, j.slots.length, "slots");
