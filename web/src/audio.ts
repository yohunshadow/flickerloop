// A quiet tavern room tone made on the fly with WebAudio: a low hearth rumble,
// the odd crackle, and a soft wooden tock when a new block lands. Off until
// the visitor turns it on.
export class Ambience {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: number | undefined;
  on = false;

  private noiseBuffer(ctx: AudioContext, seconds: number, brown: boolean) {
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      } else d[i] = w;
    }
    return buf;
  }

  async start() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(ctx.destination);
      const rumble = ctx.createBufferSource();
      rumble.buffer = this.noiseBuffer(ctx, 6, true);
      rumble.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 260;
      const rg = ctx.createGain();
      rg.gain.value = 0.55;
      rumble.connect(lp).connect(rg).connect(this.master);
      rumble.start();
    }
    await this.ctx.resume();
    this.on = true;
    const t = this.ctx.currentTime;
    this.master!.gain.cancelScheduledValues(t);
    this.master!.gain.setTargetAtTime(0.5, t, 0.6);
    const crackle = () => {
      if (!this.on || !this.ctx || !this.master) return;
      this.crackle();
      this.timer = window.setTimeout(crackle, 90 + Math.random() * 520);
    };
    clearTimeout(this.timer);
    crackle();
  }

  stop() {
    this.on = false;
    clearTimeout(this.timer);
    if (this.ctx && this.master) {
      const t = this.ctx.currentTime;
      this.master.gain.setTargetAtTime(0, t, 0.25);
      window.setTimeout(() => !this.on && this.ctx?.suspend(), 900);
    }
  }

  private crackle() {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.03, false);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1800 + Math.random() * 2600;
    bp.Q.value = 1.4;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    const peak = 0.03 + Math.random() * 0.06;
    g.gain.setValueAtTime(peak, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03 + Math.random() * 0.05);
    src.connect(bp).connect(g).connect(this.master!);
    src.start(t);
  }

  /** A soft knock on wood, for each new block. */
  tock() {
    if (!this.on || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(210, t);
    o.frequency.exponentialRampToValueAtTime(120, t + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.16);
  }
}
