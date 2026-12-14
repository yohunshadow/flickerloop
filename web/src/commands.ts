import { config } from "./config";
import type { Jam, Loop } from "./data/types";

// Fee flags as in the README; the visitor signs with their own gnokey key.
const FEE = "-gas-fee 100000ugnot -gas-wanted 50000000 -max-deposit 2000000ugnot";
const NET = () => "-broadcast -chainid " + config.chainId + " -remote " + config.rpc;


const call = (fn: string, args: (string | number)[]) =>
  [
    "gnokey maketx call -pkgpath " + config.realm + " -func " + fn,
    ...args.map((a) => "  -args " + (typeof a === "number" ? String(a) : "'" + a + "'")),
    "  " + FEE,
    "  " + NET(),
    "  YOUR_KEY",
  ].join(" \\\n");

export function applaudCmd(loop: Loop) {
  return call("Applaud", [loop.id ?? 0]);
}

/** A ready-to-run DrawSlot for the first open slot of a jam, with a sketch for "Last Call". */
export function drawSlotCmd(jam: Jam) {
  const slot = Math.max(0, jam.slots.findIndex((s) => !s.seam));
  const n = jam.slots.length;
  const x = Math.round((slot * (jam.width - 4)) / Math.max(1, n - 1));
  const rows = Array.from({ length: jam.height }, () => "");
  rows[jam.height - 2] = " ".repeat(x) + "c[_]";
  rows[jam.height - 1] = "=".repeat(jam.width);
  return { slot, cmd: call("DrawSlot", [jam.id, slot, rows.join("\\n")]) };
}

export function ownLoopCmds() {
  return [
    call("CreateLoop", ["Steam Off the Stew", 12, 5, 4]),
    "# it prints the new loop id; add two or more frames, then publish",
    call("AddFrame", ["<id>", "  ~ \\n (   )\\n[_____]"]).replace("'<id>'", "<id>"),
    call("AddFrame", ["<id>", "   ~\\n (   )\\n[_____]"]).replace("'<id>'", "<id>"),
    call("Publish", ["<id>"]).replace("'<id>'", "<id>"),
  ].join("\n\n");
}
