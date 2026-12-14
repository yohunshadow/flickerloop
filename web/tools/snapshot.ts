// Writes src/data/snapshot.json from the live realm, the fallback the hall
// uses when the RPC can't be reached. Run: npm run snapshot [-- <realm> <rpc>]
import fs from "node:fs";
import { loadLiveWall } from "../src/data/load";

const realm = process.argv[2] || "gno.land/r/g1hf2y5xz26mlx88v8wu0y9ju9yytatg6cnkfgmg/flickerloop3";
const rpc = process.argv[3] || "https://rpc.onyx.testnets.gno.land:443";
const wall = await loadLiveWall(rpc, realm);
const out = { ...wall, source: "snapshot" };
fs.writeFileSync(new URL("../src/data/snapshot.json", import.meta.url), JSON.stringify(out, null, 1));
console.log("snapshot:", wall.loops.length, "loops,", wall.jams.length, "jams at block", wall.height);
for (const l of wall.loops) console.log(" -", l.id, l.title, l.width + "x" + l.height, l.frames.length, "frames, fps", l.fps, "pub", l.publishedAt);
for (const j of wall.jams) console.log(" - jam", j.id, j.title, j.slots.length, "slots");
console.log(wall.loops[0].frames.join("\n--\n"));
