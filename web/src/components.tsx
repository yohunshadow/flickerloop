import { useEffect, useMemo, useState } from "react";
import type { Jam, Loop } from "./data/types";
import { chainFrame, liveFrame } from "./data/wall";

export function useNow(fps: number, enabled = true) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    const id = window.setInterval(() => setNow(Date.now()), Math.max(60, 1000 / fps));
    return () => clearInterval(id);
  }, [fps, enabled]);
  return now;
}

export function AsciiPlayer(props: { loop: Loop; height: number; heightAt: number; mode: "chain" | "lively"; className?: string }) {
  const { loop, height, heightAt, mode } = props;
  const now = useNow(mode === "lively" ? loop.fps : 2);
  const i = liveFrame(loop, height, heightAt, now, mode);
  return (
    <pre className={"ascii " + (props.className || "")} style={{ ["--cols" as string]: loop.width, ["--rows" as string]: loop.height }} aria-label={loop.title + ", frame " + (i + 1) + " of " + loop.frames.length}>
      {loop.frames[i]}
    </pre>
  );
}

export function Filmstrip({ loop, height, heightAt, mode }: { loop: Loop; height: number; heightAt: number; mode: "chain" | "lively" }) {
  const now = useNow(mode === "lively" ? loop.fps : 2);
  const playing = liveFrame(loop, height, heightAt, now, mode);
  const onChain = chainFrame(loop, height);
  return (
    <div className="film" role="list" aria-label={"Filmstrip of " + loop.title}>
      {loop.frames.map((f, i) => (
        <figure key={i} role="listitem" className={"film-cell" + (i === playing ? " is-playing" : "") + (i === onChain ? " is-chain" : "")}>
          <pre className="ascii">{f}</pre>
          <figcaption>
            {i + 1}
            {i === onChain ? <em> on-chain now</em> : null}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

export function CopyBlock({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setDone(true);
    setTimeout(() => setDone(false), 1600);
  };
  return (
    <div className="copy">
      <pre className="cmd">{text}</pre>
      <button className="btn-quiet" onClick={copy} aria-label={"Copy: " + label}>
        {done ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

export function JamView({ jam, blink }: { jam: Jam; blink: boolean }) {
  const firstOpen = jam.slots.findIndex((s) => !s.seam);
  const rows = useMemo(() => jam.slots.map((s, i) => ({ ...s, i })), [jam]);
  return (
    <ol className="jam-slots">
      {rows.map((s) => (
        <li key={s.i} className={s.seam ? "drawn" : "open"}>
          <span className="slot-n">Slot {s.i + 1}</span>
          <code className="seam">{s.seam ?? (s.i === firstOpen && blink ? "_" : ".") + ".".repeat(jam.width - 1)}</code>
          <span className="slot-who">{s.seam ? s.artist : s.i === firstOpen ? "next up: you?" : "open"}</span>
        </li>
      ))}
    </ol>
  );
}
