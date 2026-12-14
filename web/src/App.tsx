import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Ambience } from "./audio";
import { applaudCmd, drawSlotCmd, ownLoopCmds } from "./commands";
import { AsciiPlayer, CopyBlock, Filmstrip, JamView, useNow } from "./components";
import { config, gnowebLink } from "./config";
import { latestHeight } from "./data/rpc";
import type { Wall } from "./data/types";
import { chainFrame, loadWall, shortAddr } from "./data/wall";
import { Hall, smoothstep } from "./scene/hall";
import { PAPER, grain } from "./scene/painting";

type Phase = "loading" | "ready" | "entered";
const HALL_VH = 720; // scroll length of the walk + dive, in viewport heights
const fmt = (n: number) => n.toLocaleString("en-US");

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

const MUG_EMPTY = [" .-------.", " |       |__", " |       |  |", " |       |  |", " |       |__|", " '-------'"];
function mugArt(p: number) {
  const fill = Math.round(p * 4);
  return MUG_EMPTY.map((row, r) => {
    if (r < 1 || r > 4) return row;
    const fromBottom = 4 - r; // 0..3
    if (fromBottom < fill) {
      const ch = fromBottom === fill - 1 ? (p >= 1 ? "~" : "~") : ":";
      return " |" + ch.repeat(7) + row.slice(9);
    }
    return row;
  })
    .concat(p >= 1 ? [] : [])
    .join("\n");
}

export function App() {
  const reduced = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const lowPower = useMemo(() => window.matchMedia("(max-width: 820px), (pointer: coarse)").matches, []);
  const webgl = useMemo(hasWebGL, []);
  const [phase, setPhase] = useState<Phase>("loading");
  const [stage, setStage] = useState("Lighting the lamps");
  const [load, setLoad] = useState(0);
  const [shown, setShown] = useState(0);
  const [wall, setWall] = useState<Wall | null>(null);
  const [height, setHeight] = useState(0);
  const [heightAt, setHeightAt] = useState(Date.now());
  const [selected, setSelected] = useState("");
  const [mode, setMode] = useState<"chain" | "lively">(reduced ? "chain" : "lively");
  const [sound, setSound] = useState(false);
  const [blockPulse, setBlockPulse] = useState(0);

  const glRef = useRef<HTMLCanvasElement>(null);
  const topRef = useRef<HTMLElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const diveCapRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const hallRef = useRef<Hall | null>(null);
  const hallScrollRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLElement>(null);
  const audio = useRef(new Ambience());
  const live = useRef({ height: 0, heightAt: Date.now(), mode: "lively" as "chain" | "lively", warmStart: 0, entered: false });
  live.current.height = height;
  live.current.heightAt = heightAt;
  live.current.mode = mode;

  // ---- loading: fonts, chain, scene
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoad(0.08);
      await Promise.all([
        document.fonts.load("500 32px 'IBM Plex Mono'"),
        document.fonts.load("600 32px 'Fraunces Variable'"),
        document.fonts.load("italic 400 32px 'Fraunces Variable'"),
      ]).catch(() => undefined);
      if (cancelled) return;
      setLoad(0.25);
      setStage("Reading the wall from " + config.chainId);
      const w = await loadWall(config);
      if (cancelled) return;
      setWall(w);
      setHeight(w.height);
      setHeightAt(w.heightAt);
      setLoad(0.75);
      setStage(w.source === "live" ? "Block " + fmt(w.height) + ": " + w.loops.length + " loops, " + w.jams.length + " jam" : "Chain is quiet, hanging the saved wall");
      await new Promise((r) => setTimeout(r, 250));
      if (webgl && glRef.current) {
        try {
          const hall = new Hall(glRef.current, w, { lowPower, reducedMotion: reduced });
          hallRef.current = hall;
          hall.resize(window.innerWidth, window.innerHeight);
          setSelected(hall.hero);
        } catch (e) {
          console.warn("[flickerloop] WebGL hall failed", e);
        }
      }
      if (!hallRef.current) setSelected(w.loops.find((l) => l.key === "live-1")?.key || w.loops[0].key);
      setStage("Hanging the frames");
      setLoad(1);
    })();
    return () => {
      cancelled = true;
    };
  }, [webgl, lowPower, reduced]);

  // preloader counter eases toward the real progress
  useEffect(() => {
    if (shown >= 1) {
      const t = setTimeout(() => setPhase((p) => (p === "loading" ? "ready" : p)), 350);
      return () => clearTimeout(t);
    }
    const id = setTimeout(() => setShown((s) => Math.min(load, s + Math.max(0.01, (load - s) * 0.18))), 30);
    return () => clearTimeout(id);
  }, [shown, load]);

  // ---- chain clock: poll the latest block
  useEffect(() => {
    if (!wall || wall.source !== "live") return;
    let stop = false;
    const tick = async () => {
      try {
        const h = await latestHeight(config.rpc);
        if (!stop && h !== live.current.height) {
          setHeight(h);
          setHeightAt(Date.now());
          setBlockPulse((n) => n + 1);
          audio.current.tock();
        }
      } catch {
        /* keep the last height */
      }
    };
    const id = window.setInterval(tick, 3000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [wall]);

  // refresh claps and jam slots now and then
  useEffect(() => {
    if (!wall || wall.source !== "live") return;
    const id = window.setInterval(async () => {
      const w = await loadWall(config);
      if (w.source === "live") {
        setWall(w);
        hallRef.current?.setWall(w);
      }
    }, 60000);
    return () => clearInterval(id);
  }, [wall?.source]);

  useEffect(() => {
    if (selected) hallRef.current?.setSelected(selected);
  }, [selected]);

  // ---- render loop
  useEffect(() => {
    const hall = hallRef.current;
    if (!hall || phase === "loading") return;
    let raf = 0;
    let last = performance.now();
    let cur = 0;
    let capSeq = -1;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove);
    const onResize = () => hall.resize(window.innerWidth, window.innerHeight);
    window.addEventListener("resize", onResize);

    const loop = (t: number) => {
      const dt = Math.min(0.1, (t - last) / 1000);
      last = t;
      const el = hallScrollRef.current!;
      const span = Math.max(1, el.offsetHeight - window.innerHeight);
      const target = Math.min(1, Math.max(0, window.scrollY / span));
      cur = reduced ? target : cur + (target - cur) * (1 - Math.exp(-dt * 7));
      if (Math.abs(target - cur) < 0.0002) cur = target;
      pointer.x += (pointer.tx - pointer.x) * (1 - Math.exp(-dt * 3));
      pointer.y += (pointer.ty - pointer.y) * (1 - Math.exp(-dt * 3));
      const L = live.current;
      // capture mode (tools/record.mjs): time and lamp warmth come from the recorder
      const cap = (window as unknown as { __flCapture?: { now: number; warm: number; seq: number } }).__flCapture;
      if (cap) {
        // render exactly once per recorded frame
        if (cap.seq === capSeq) {
          raf = requestAnimationFrame(loop);
          return;
        }
        capSeq = cap.seq;
        cur = target;
      }
      const warm = cap ? cap.warm : L.entered ? smoothstep(0, 1, (performance.now() - L.warmStart) / 1800) : 0.15;
      const deep = window.scrollY > span + window.innerHeight * 1.6; // the detail page covers everything
      if (deep) document.documentElement.dataset.zone = "paper";
      document.documentElement.dataset.solid = window.scrollY > span + window.innerHeight * 0.9 ? "1" : "0";
      if (!deep) {
        hall.frame({ progress: cur, now: cap ? cap.now : Date.now(), dt: cap ? 1 / 30 : dt, height: L.height, heightAt: L.heightAt, mode: L.mode, pointer: reduced ? { x: 0, y: 0 } : pointer, warm });
        const info = hall.diveInfo();
        document.documentElement.dataset.zone = (info?.overlay ?? 0) > 0.5 ? "paper" : "hall";
        if (info) {
          const ov = overlayRef.current!;
          ov.style.opacity = String(info.overlay);
          if (info.overlay > 0) {
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            const W = Math.round(window.innerWidth * dpr), H = Math.round(window.innerHeight * dpr);
            if (ov.width !== W || ov.height !== H) {
              ov.width = W;
              ov.height = H;
            }
            const g = ov.getContext("2d")!;
            const s = info.scale * dpr;
            const cw = info.canvas.width * s, ch = info.canvas.height * s;
            const x0 = (W - cw) / 2, y0 = (H - ch) / 2;
            g.setTransform(1, 0, 0, 1, 0, 0);
            g.fillStyle = PAPER;
            g.fillRect(0, 0, W, H);
            // same paper grain as the painting, at the same scale and phase, so its edge disappears
            const pat = g.createPattern(grain(), "repeat");
            if (pat) {
              pat.setTransform(new DOMMatrix([s, 0, 0, s, x0, y0]));
              g.fillStyle = pat;
              g.fillRect(0, 0, W, H);
            }
            g.imageSmoothingQuality = "high";
            g.drawImage(info.canvas, x0, y0, cw, ch);
          }
          if (introRef.current) introRef.current.style.opacity = String(1 - smoothstep(0.01, 0.07, cur));
          if (hintRef.current) hintRef.current.style.opacity = String(1 - smoothstep(0.02, 0.06, cur));
          if (diveCapRef.current) {
            const a = smoothstep(0.02, 0.15, info.t) * (1 - smoothstep(0.55, 0.8, info.t));
            diveCapRef.current.style.opacity = String(a);
            diveCapRef.current.textContent = "Stepping into \u201c" + info.title + "\u201d";
          }
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", onResize);
    };
  }, [phase, reduced]);

  // click a painting in the hall to step into it
  const onHallClick = useCallback((e: React.MouseEvent) => {
    const hall = hallRef.current;
    if (!hall) return;
    const key = hall.pick((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    if (!key) return;
    setSelected(key);
    const el = hallScrollRef.current!;
    window.scrollTo({ top: el.offsetHeight - window.innerHeight, behavior: reduced ? "auto" : "smooth" });
  }, [reduced]);
  const onHallMove = useCallback((e: React.MouseEvent) => {
    const hall = hallRef.current;
    if (!hall) return;
    const key = hall.pick((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    (e.currentTarget as HTMLElement).style.cursor = key ? "pointer" : "default";
  }, []);

  const enter = () => {
    live.current.entered = true;
    live.current.warmStart = performance.now();
    setPhase("entered");
    if (sound) audio.current.start();
  };
  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    if (phase === "entered" || next === false) next ? audio.current.start() : audio.current.stop();
  };

  useEffect(() => {
    document.documentElement.classList.toggle("locked", phase !== "entered");
  }, [phase]);
  useEffect(() => {
    if (phase === "entered" && !hallRef.current) {
      document.documentElement.dataset.zone = "paper";
      document.documentElement.dataset.solid = "1";
    }
  }, [phase]);

  const loopSel = wall?.loops.find((l) => l.key === selected);
  const jamSel = wall?.jams.find((j) => j.key === selected);
  const focusLoop = loopSel || wall?.loops.find((l) => l.key === "live-1") || wall?.loops[0];
  const jam = wall?.jams[0];
  const blinkNow = useNow(1.6, !!jam);
  const blink = Math.floor(blinkNow / 650) % 2 === 1;
  const slot = jam ? drawSlotCmd(jam) : null;
  const scrollToDetail = () => detailRef.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
  const pickFromIndex = (key: string) => {
    setSelected(key);
    detailRef.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
  };

  return (
    <main className={"app phase-" + phase + (webgl && hallRef.current ? "" : " no-gl")}>
      <canvas ref={glRef} className="gl" aria-hidden="true" onClick={onHallClick} onMouseMove={onHallMove} />
      <canvas ref={overlayRef} className="dive-overlay" aria-hidden="true" />

      {/* ---------- preloader */}
      <div className={"preloader" + (phase === "entered" ? " gone" : "")} aria-live="polite">
        <div className="pre-top">A tavern wall of tiny films</div>
        <div className="pre-center">
          <h1 className="pre-title">Flickerloop</h1>
          <pre className="pre-mug" aria-hidden="true">{mugArt(shown)}</pre>
          <p className="pre-stage">{phase === "loading" ? stage + "\u2026" : "The first round is poured."}</p>
          <div className={"pre-actions" + (phase === "ready" ? " show" : "")}>
            <button className="btn-enter" onClick={enter} disabled={phase !== "ready"} autoFocus>
              Step inside
            </button>
            <button className="btn-quiet" onClick={() => setSound((s) => !s)} aria-pressed={sound}>
              Sound {sound ? "on" : "off"}
            </button>
          </div>
          <p className={"pre-note" + (phase === "ready" ? " show" : "")}>
            Scroll slowly. Click any frame to step into it.
          </p>
        </div>
        <div className="pre-bottom">Live from a Gno realm on gno.land</div>
      </div>

      {/* ---------- top bar */}
      <header className="topbar" ref={topRef}>
        <a className="wordmark" href="#" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" }); }}>
          Flickerloop
        </a>
        <nav>
          <span className="chain" title={config.realm}>
            <i key={blockPulse} className="tick" aria-hidden="true" />
            {wall ? (wall.source === "live" ? "Block " + fmt(height) + " on " + config.chainId : "Saved wall from block " + fmt(wall.height)) : "Connecting"}
          </span>
          <button className="btn-link" onClick={scrollToDetail}>The wall</button>
          <button className="btn-link" onClick={toggleSound} aria-pressed={sound}>Sound {sound ? "on" : "off"}</button>
        </nav>
      </header>

      {/* ---------- hall overlays */}
      <div className="hud">
        <div className="intro" ref={introRef}>
          <h2>A tavern wall of tiny&nbsp;films.</h2>
          <p>
            Every frame is ASCII, every film lives on-chain in a Gno realm, and the wall plays one frame per block. Walk in, then step into a frame.
          </p>
        </div>
        <div className="hint" ref={hintRef}>
          Scroll to walk in
          <pre aria-hidden="true">{" |\n\\|/\n v"}</pre>
        </div>
        <div className="dive-cap" ref={diveCapRef} />
      </div>

      {!hallRef.current && wall && phase === "entered" ? (
        <section className="fallback-wall">
          <p className="fallback-note">
            This browser can't draw the 3D hall (WebGL is off), so here is the wall as prints. Everything below still reads live from the chain.
          </p>
          <div className="prints">
            {wall.loops.map((l) => (
              <button key={l.key} className="print" onClick={() => pickFromIndex(l.key)}>
                <AsciiPlayer loop={l} height={height} heightAt={heightAt} mode={mode} />
                <span>{l.title}</span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <div ref={hallScrollRef} className="hall-scroll" style={{ height: hallRef.current ? HALL_VH + "vh" : "0" }} />

      {/* ---------- inside the painting */}
      {hallRef.current && focusLoop ? (
        <section className="inside">
          <div className="inside-cap">
            <h2>{loopSel ? loopSel.title : jamSel ? "Jam: " + jamSel.title : focusLoop.title}</h2>
            {loopSel ? (
              <p>
                Block {fmt(height)} shows frame {chainFrame(loopSel, height) + 1} of {loopSel.frames.length} on-chain. {mode === "lively" ? "Playing at " + loopSel.fps + " fps between blocks." : "One frame per block."}
              </p>
            ) : jamSel ? (
              <p>{jamSel.slots.filter((s) => s.seam).length} of {jamSel.slots.length} slots drawn. The film stays folded until the last one is in.</p>
            ) : null}
            <button className="btn-link dark" onClick={scrollToDetail}>Filmstrip, credits and how to add a frame</button>
          </div>
        </section>
      ) : null}

      {/* ---------- detail */}
      {wall && focusLoop ? (
        <section className="detail" ref={detailRef} id="wall">
          <div className="detail-inner">
            {jamSel ? null : (
              <article className="loop-detail">
                <p className="since">
                  {focusLoop.kind === "jam" ? "A jam" : "A solo loop"} by {shortAddr(focusLoop.creator)}, on the wall since block {fmt(focusLoop.publishedAt)}
                </p>
                <h2 className="loop-title">{focusLoop.title}</h2>
                <div className="loop-grid">
                  <div className="frame-wood">
                    <AsciiPlayer loop={focusLoop} height={height} heightAt={heightAt} mode={mode} className="big" />
                  </div>
                  <div className="loop-facts">
                    <p className="facts-lede">
                      {focusLoop.width}&times;{focusLoop.height} characters, {focusLoop.frames.length} frames, meant to play at {focusLoop.fps}&nbsp;fps.{" "}
                      {focusLoop.applause} {focusLoop.applause === 1 ? "clap" : "claps"} so far{focusLoop.minted ? ", minted as FLKR #" + focusLoop.id : ""}.
                    </p>
                    <p>
                      The realm picks the frame from the block height: <em>(height &minus; published) mod frames</em>. At block {fmt(height)} that is frame{" "}
                      <strong>{chainFrame(focusLoop, height) + 1}</strong>.
                    </p>
                    <div className="mode" role="radiogroup" aria-label="Playback">
                      <button role="radio" aria-checked={mode === "lively"} className={mode === "lively" ? "on" : ""} onClick={() => setMode("lively")}>
                        Play at {focusLoop.fps} fps
                      </button>
                      <button role="radio" aria-checked={mode === "chain"} className={mode === "chain" ? "on" : ""} onClick={() => setMode("chain")}>
                        Follow the chain, one frame per block
                      </button>
                    </div>
                    {focusLoop.onChain ? (
                      <p className="links">
                        <a href={gnowebLink("anim/" + focusLoop.id)} target="_blank" rel="noreferrer">Open on gnoweb</a>
                        <a href={gnowebLink("anim/" + focusLoop.id + "/strip")} target="_blank" rel="noreferrer">Filmstrip on gnoweb</a>
                        <a href={gnowebLink("")} target="_blank" rel="noreferrer">The realm</a>
                      </p>
                    ) : (
                      <p className="links">
                        <a href={gnowebLink("")} target="_blank" rel="noreferrer">The realm on gnoweb</a>
                      </p>
                    )}
                  </div>
                </div>
                <h3>Every frame</h3>
                <Filmstrip loop={focusLoop} height={height} heightAt={heightAt} mode={mode} />
              </article>
            )}

            {jam && slot ? (
              <article className={"jam" + (jamSel ? " jam-focus" : "")}>
                <p className="since">An open jam, one frame per address</p>
                <h2 className="loop-title">{jam.title}</h2>
                <blockquote>{jam.prompt}</blockquote>
                <p>
                  Each address draws one {jam.width}&times;{jam.height} frame. You only see the bottom edge of the frames already drawn; the whole film unfolds when the last slot is filled.
                </p>
                <JamView jam={jam} blink={blink} />
                <a className="gnoweb" href={gnowebLink("anim/" + jam.id)} target="_blank" rel="noreferrer">See the jam on gnoweb</a>
              </article>
            ) : null}

            <article className="join">
              <h2 className="section-title">Join in from your terminal</h2>
              <p>
                No wallet connects to this page. Copy a command, swap <code>YOUR_KEY</code> for the name of your gnokey key, and sign it yourself. Network: {config.chainId}.
              </p>
              {focusLoop.onChain && focusLoop.id ? (
                <>
                  <h3>Applaud &ldquo;{focusLoop.title}&rdquo;</h3>
                  <p>One clap per address, and not for your own loop.</p>
                  <CopyBlock text={applaudCmd(focusLoop)} label="Applaud command" />
                </>
              ) : null}
              {jam && slot ? (
                <>
                  <h3>Draw slot {slot.slot + 1} of &ldquo;{jam.title}&rdquo;</h3>
                  <p>The sketch puts the mug where slot {slot.slot + 1} should have it. Rows split with \n; printable ASCII, no backticks.</p>
                  <CopyBlock text={slot.cmd} label="DrawSlot command" />
                </>
              ) : null}
              <h3>Hang a loop of your own</h3>
              <p>Up to 48&times;16 characters, 2 to 24 frames. Create it, add frames, publish.</p>
              <CopyBlock text={ownLoopCmds()} label="CreateLoop, AddFrame and Publish commands" />
            </article>

            <article className="index">
              <h2 className="section-title">The whole wall</h2>
              <div className="prints">
                {wall.loops.map((l) => (
                  <button key={l.key} className={"print" + (l.key === selected ? " is-selected" : "")} onClick={() => pickFromIndex(l.key)}>
                    <AsciiPlayer loop={l} height={height} heightAt={heightAt} mode={mode} />
                    <span className="print-title">{l.title}</span>
                    <span className="print-meta">
                      {l.frames.length} frames &middot; {l.applause} {l.applause === 1 ? "clap" : "claps"}
                    </span>
                  </button>
                ))}
              </div>
            </article>

            <footer className="foot">
              <p>
                Flickerloop is a Gno realm: <code>{config.realm}</code>. This page reads it over the gno.land RPC ({wall.source === "live" ? "live" : "saved copy, RPC unreachable"}) and draws every frame from the realm&rsquo;s own Render pages.
              </p>
              <p>Made by Yeat Motion for Gnome Tavern.</p>
            </footer>
          </div>
        </section>
      ) : null}
    </main>
  );
}
