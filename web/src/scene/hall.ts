// The tavern gallery: a walnut-and-plaster hall built in three.js, with each
// Flickerloop loop hung as a gilded painting whose canvas texture plays the
// loop. Scroll progress drives the camera down the hall and into one frame.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { Jam, Loop, Wall } from "../data/types";
import { liveFrame } from "../data/wall";
import { drawJam, drawLoopFrame, drawPlaque, jamLayout, layoutFor, plaqueLine, type Layout } from "./painting";
import { fogSheet, lightPool, plaster, runnerRug, softDot, wainscot, walnutPlanks } from "./textures";

const HW = 3.0; // half width of the hall
const HH = 4.2; // ceiling height
const SPACING = 3.4; // distance between frames along the hall
const EYE = 1.62;
const WALK_END = 0.68; // share of the scroll spent walking, the rest is the dive

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

interface Painting {
  key: string;
  loop?: Loop;
  jam?: Jam;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  layout: Layout;
  texture: THREE.CanvasTexture;
  mat: THREE.MeshBasicMaterial;
  mesh: THREE.Mesh;
  worldW: number;
  worldH: number;
  center: THREE.Vector3;
  normal: THREE.Vector3;
  side: -1 | 0 | 1;
  z: number;
  lastIndex: number;
  plaque?: { ctx: CanvasRenderingContext2D; canvas: HTMLCanvasElement; tex: THREE.CanvasTexture; line: string };
}

export interface FrameParams {
  progress: number; // 0..1 over the hall scroll
  now: number;
  dt: number;
  height: number;
  heightAt: number;
  mode: "chain" | "lively";
  pointer: { x: number; y: number }; // -1..1
  warm: number; // 0..1 lamps warming up after Enter
}

export interface DiveInfo {
  t: number; // 0..1 dive progress
  overlay: number; // 0..1 how much the flat overlay should cover
  scale: number; // screen px per painting canvas px at the end of the dive
  canvas: HTMLCanvasElement;
  key: string;
  title: string;
}

export class Hall {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  private paintings: Painting[] = [];
  private byKey = new Map<string, Painting>();
  private heroKey = "";
  private selectedKey = "";
  private startZ = 5.5;
  private endZ = -30;
  private walkEndZ = -23;
  private dust!: THREE.Points;
  private dustVel!: Float32Array;
  private fogs: THREE.Mesh[] = [];
  private lights: { light: THREE.Light; base: number }[] = [];
  private glassMats: THREE.MeshStandardMaterial[] = [];
  private raycaster = new THREE.Raycaster();
  private tmp = { p0: new THREE.Vector3(), p1: new THREE.Vector3(), p2: new THREE.Vector3(), look: new THREE.Vector3(), qa: new THREE.Quaternion(), qb: new THREE.Quaternion(), m: new THREE.Matrix4() };
  private dive: DiveInfo | null = null;
  private w = 1;
  private h = 1;

  constructor(canvas: HTMLCanvasElement, wall: Wall, private opts: { lowPower: boolean; reducedMotion: boolean }) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !opts.lowPower, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.lowPower ? 1.5 : 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.05, 80);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.35;
    this.scene.background = new THREE.Color(0x1c120b);
    this.scene.fog = new THREE.Fog(0x22160e, 8, 38);
    this.build(wall);
  }

  // ---------------------------------------------------------------- build

  private build(wall: Wall) {
    const loops = wall.loops;
    const hero = loops.find((l) => l.key === "live-1") || loops[0];
    this.heroKey = hero.key;
    this.selectedKey = hero.key;
    const side: ({ loop: Loop } | { jam: Jam })[] = [];
    const rest = loops.filter((l) => l !== hero);
    // the jam hangs third on the left, where people look first
    rest.forEach((l, i) => {
      side.push({ loop: l });
      if (i === 1) wall.jams.forEach((j) => side.push({ jam: j }));
    });
    if (rest.length < 2) wall.jams.forEach((j) => side.push({ jam: j }));

    const n = side.length;
    const lastZ = -2 - Math.max(0, n - 1) * SPACING;
    this.endZ = lastZ - 6.6;
    this.walkEndZ = this.endZ + 7.4;
    const L = 8 - this.endZ; // hall length, entrance wall at z = 8
    const midZ = (8 + this.endZ) / 2;

    this.buildRoom(L, midZ, n);
    side.forEach((s, k) => {
      const sd: -1 | 1 = k % 2 === 0 ? -1 : 1;
      const z = -2 - k * SPACING;
      if ("loop" in s) this.addPainting({ loop: s.loop }, sd, z, 1.3);
      else this.addPainting({ jam: s.jam }, sd, z, 1.3);
    });
    this.addPainting({ loop: hero }, 0, this.endZ, 1.95);
    this.buildRope();
    this.buildLanterns();
    this.buildDust(L, midZ);
  }

  private buildRoom(L: number, midZ: number, n: number) {
    const s = this.scene;
    const planks = walnutPlanks(this.opts.lowPower ? 512 : 1024);
    planks.repeat.set(1, L / 5);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, L), new THREE.MeshStandardMaterial({ map: planks, roughness: 0.5, metalness: 0 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, midZ);
    s.add(floor);

    const rugTex = runnerRug();
    rugTex.repeat.set(1, (L - 4) / 6);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(1.5, L - 4), new THREE.MeshStandardMaterial({ map: rugTex, roughness: 1 }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.006, midZ + 1);
    s.add(rug);

    const pl = plaster();
    pl.repeat.set(L / 3.5, 1.2);
    const wallMat = new THREE.MeshStandardMaterial({ map: pl, roughness: 0.95 });
    const wsTex = wainscot();
    wsTex.repeat.set(L / 3, 1);
    const wsMat = new THREE.MeshStandardMaterial({ map: wsTex, roughness: 0.6 });
    const walnut = new THREE.MeshStandardMaterial({ color: 0x3a2416, roughness: 0.55 });
    const darkWood = new THREE.MeshStandardMaterial({ color: 0x24160d, roughness: 0.8 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xc9a050, metalness: 0.9, roughness: 0.3 });

    for (const sd of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(L, HH), wallMat);
      wall.position.set(sd * HW, HH / 2, midZ);
      wall.rotation.y = -sd * Math.PI / 2;
      s.add(wall);
      const ws = new THREE.Mesh(new THREE.PlaneGeometry(L, 1.05), wsMat);
      ws.position.set(sd * (HW - 0.012), 0.525, midZ);
      ws.rotation.y = -sd * Math.PI / 2;
      s.add(ws);
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, L, 8), brass);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(sd * (HW - 0.04), 1.06, midZ);
      s.add(rail);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, L), walnut);
      base.position.set(sd * (HW - 0.025), 0.07, midZ);
      s.add(base);
      const crown = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, L), walnut);
      crown.position.set(sd * (HW - 0.08), HH - 0.09, midZ);
      s.add(crown);
      // pilasters between frames
      for (let j = 0; j <= n; j++) {
        const z = -2 + SPACING / 2 - j * SPACING;
        if (z < this.endZ + 0.5) break;
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, HH, 0.3), walnut);
        p.position.set(sd * (HW - 0.06), HH / 2, z);
        s.add(p);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.38), brass);
        cap.position.set(sd * (HW - 0.08), HH - 0.42, z);
        s.add(cap);
      }
    }
    for (const z of [this.endZ, 8]) {
      const end = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, HH), wallMat);
      end.position.set(0, HH / 2, z);
      end.rotation.y = z > 0 ? Math.PI : 0;
      s.add(end);
      const ews = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, 1.05), wsMat);
      ews.position.set(0, 0.525, z + (z > 0 ? -0.012 : 0.012));
      ews.rotation.y = end.rotation.y;
      s.add(ews);
    }
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, L), darkWood);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, HH, midZ);
    s.add(ceil);
    for (let z = 7; z > this.endZ; z -= 2.6) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(HW * 2, 0.24, 0.26), walnut);
      beam.position.set(0, HH - 0.12, z);
      s.add(beam);
    }

    // floor fog: a few slow sheets of soft noise
    for (let i = 0; i < 3; i++) {
      const t = fogSheet(256, 21 + i);
      t.repeat.set(1.5, L / 8);
      const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: [0.2, 0.14, 0.08][i], depthWrite: false, color: 0xe6cfae });
      const f = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, L), m);
      f.rotation.x = -Math.PI / 2;
      f.position.set(0, 0.05 + i * 0.13, midZ);
      f.renderOrder = 2;
      s.add(f);
      this.fogs.push(f);
    }

    const hemi = new THREE.HemisphereLight(0xffe0b0, 0x3a2414, 0.7);
    s.add(hemi);
    this.lights.push({ light: hemi, base: 0.7 });
  }

  private addPainting(src: { loop?: Loop; jam?: Jam }, side: -1 | 0 | 1, z: number, targetH: number) {
    const layout = src.loop ? layoutFor(src.loop.width, src.loop.height, this.opts.lowPower ? 768 : 1024) : jamLayout(src.jam!);
    const canvas = document.createElement("canvas");
    canvas.width = layout.w;
    canvas.height = layout.h;
    const ctx = canvas.getContext("2d")!;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    let worldH = targetH;
    let worldW = (worldH * layout.w) / layout.h;
    const maxW = side === 0 ? 3.2 : 2.25;
    if (worldW > maxW) {
      worldW = maxW;
      worldH = (worldW * layout.h) / layout.w;
    }
    const y = side === 0 ? 2.05 : 1.95;
    const group = new THREE.Group();
    const normal = new THREE.Vector3();
    if (side === 0) {
      group.position.set(0, y, z + 0.07);
      normal.set(0, 0, 1);
    } else {
      group.position.set(side * (HW - 0.07), y, z);
      group.rotation.y = -side * Math.PI / 2;
      normal.set(-side, 0, 0);
    }
    const mat = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, color: 0xdcd4c4 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(worldW, worldH), mat);
    mesh.position.z = 0.03;
    group.add(mesh);

    // gilded frame: an extruded moulding around the canvas
    const b = side === 0 ? 0.16 : 0.12;
    const shape = new THREE.Shape();
    shape.moveTo(-worldW / 2 - b, -worldH / 2 - b);
    shape.lineTo(worldW / 2 + b, -worldH / 2 - b);
    shape.lineTo(worldW / 2 + b, worldH / 2 + b);
    shape.lineTo(-worldW / 2 - b, worldH / 2 + b);
    const hole = new THREE.Path();
    hole.moveTo(-worldW / 2, -worldH / 2);
    hole.lineTo(-worldW / 2, worldH / 2);
    hole.lineTo(worldW / 2, worldH / 2);
    hole.lineTo(worldW / 2, -worldH / 2);
    shape.holes.push(hole);
    const gold = new THREE.MeshStandardMaterial({ color: 0xc89b45, metalness: 0.92, roughness: 0.3, envMapIntensity: 1.2 });
    const frameGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 3, curveSegments: 1 });
    const frame = new THREE.Mesh(frameGeo, gold);
    group.add(frame);
    const lip = new THREE.Mesh(new THREE.PlaneGeometry(worldW + 0.04, worldH + 0.04), new THREE.MeshStandardMaterial({ color: 0x2a1a0f, roughness: 0.9 }));
    lip.position.z = 0.02;
    group.add(lip);

    // picture lamp and the pool of light it throws
    const brass = new THREE.MeshStandardMaterial({ color: 0xc9a050, metalness: 0.9, roughness: 0.3 });
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, Math.min(worldW * 0.6, 1.2), 12), brass);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, worldH / 2 + b + 0.16, 0.22);
    group.add(bar);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 6), brass);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(0, worldH / 2 + b + 0.16, 0.1);
    group.add(arm);
    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(worldW * 1.7 + 0.6, worldH * 1.3 + 0.8),
      new THREE.MeshBasicMaterial({ map: lightPool(), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    pool.position.set(0, worldH * 0.2 + 0.25, 0.005);
    group.add(pool);

    const p: Painting = {
      key: src.loop ? src.loop.key : src.jam!.key,
      loop: src.loop,
      jam: src.jam,
      canvas, ctx, layout, texture, mat, mesh, worldW, worldH,
      center: new THREE.Vector3(),
      normal,
      side,
      z,
      lastIndex: -1,
    };

    // brass plaque
    const pc = document.createElement("canvas");
    pc.width = 640;
    pc.height = 180;
    const pctx = pc.getContext("2d")!;
    const ptex = new THREE.CanvasTexture(pc);
    ptex.colorSpace = THREE.SRGBColorSpace;
    ptex.anisotropy = 8;
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, 0.62 * (180 / 640)),
      new THREE.MeshStandardMaterial({ map: ptex, metalness: 0.5, roughness: 0.4, emissive: 0xffffff, emissiveMap: ptex, emissiveIntensity: 0.35 }),
    );
    plaque.position.set(0, -worldH / 2 - b - 0.2, 0.02);
    group.add(plaque);
    p.plaque = { ctx: pctx, canvas: pc, tex: ptex, line: "" };
    this.drawPlaqueFor(p);

    mesh.userData.key = p.key;
    this.scene.add(group);
    group.updateMatrixWorld(true);
    mesh.getWorldPosition(p.center);
    this.paintings.push(p);
    this.byKey.set(p.key, p);
    this.redraw(p, 0, true);

    if (side === 0) {
      const spot = new THREE.SpotLight(0xffc27a, 40, 9, 0.55, 0.7, 1.4);
      spot.position.set(0, HH - 0.3, z + 3.2);
      spot.target.position.copy(p.center);
      this.scene.add(spot, spot.target);
      this.lights.push({ light: spot, base: 40 });
    }
  }

  private drawPlaqueFor(p: Painting) {
    if (!p.plaque) return;
    const title = p.loop ? p.loop.title : "Jam: " + p.jam!.title;
    const line = p.loop
      ? plaqueLine(p.loop)
      : p.jam!.slots.filter((s) => s.seam).length + " of " + p.jam!.slots.length + " slots drawn \u00b7 open to all";
    if (line === p.plaque.line) return;
    p.plaque.line = line;
    drawPlaque(p.plaque.ctx, p.plaque.canvas.width, p.plaque.canvas.height, title, line);
    p.plaque.tex.needsUpdate = true;
  }

  private buildRope() {
    const hero = this.byKey.get(this.heroKey)!;
    const z = this.endZ + 1.5;
    const brass = new THREE.MeshStandardMaterial({ color: 0xc9a050, metalness: 0.9, roughness: 0.28 });
    const velvet = new THREE.MeshStandardMaterial({ color: 0x6e1f18, roughness: 0.85 });
    const xs = [-1.5, 1.5];
    for (const x of xs) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 12), brass);
      post.position.set(x, 0.475, z);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.04, 20), brass);
      foot.position.set(x, 0.02, z);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), brass);
      knob.position.set(x, 0.98, z);
      this.scene.add(post, foot, knob);
    }
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      pts.push(new THREE.Vector3(lerp(xs[0], xs[1], t), 0.93 - Math.sin(Math.PI * t) * 0.22, z));
    }
    const rope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.028, 8), velvet);
    this.scene.add(rope);
    void hero;
  }

  private buildLanterns() {
    const brass = new THREE.MeshStandardMaterial({ color: 0xb98e44, metalness: 0.85, roughness: 0.35 });
    const zs: number[] = [];
    for (let z = 2.2; z > this.endZ + 2; z -= SPACING * 2) zs.push(z - SPACING * 0.5);
    zs.push(this.endZ + 3.2);
    zs.forEach((z, i) => {
      const g = new THREE.Group();
      g.position.set(0, HH - 1.05, z);
      const glassMat = new THREE.MeshStandardMaterial({ color: 0xffb860, emissive: 0xff9a3c, emissiveIntensity: 1.4, roughness: 0.4, transparent: true, opacity: 0.94 });
      this.glassMats.push(glassMat);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.22), glassMat);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.16, 4), brass);
      cap.rotation.y = Math.PI / 4;
      cap.position.y = 0.24;
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.26), brass);
      base.position.y = -0.18;
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.8, 4), brass);
      chain.position.y = 0.7;
      g.add(glass, cap, base, chain);
      // four thin posts at the corners
      for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.34, 0.02), brass);
        post.position.set(dx * 0.115, 0, dz * 0.115);
        g.add(post);
      }
      this.scene.add(g);
      if (!this.opts.lowPower || i % 2 === 0 || i === zs.length - 1) {
        const light = new THREE.PointLight(0xffb062, 7, 11, 1.5);
        light.position.set(0, HH - 1.1, z);
        this.scene.add(light);
        this.lights.push({ light, base: 7 });
      }
    });
  }

  private buildDust(L: number, midZ: number) {
    const N = this.opts.lowPower ? 260 : 800;
    const pos = new Float32Array(N * 3);
    this.dustVel = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() * 2 - 1) * (HW - 0.2);
      pos[i * 3 + 1] = 0.2 + Math.random() * (HH - 0.6);
      pos[i * 3 + 2] = midZ + (Math.random() - 0.5) * L;
      this.dustVel[i * 3] = (Math.random() - 0.5) * 0.03;
      this.dustVel[i * 3 + 1] = (Math.random() - 0.3) * 0.02;
      this.dustVel[i * 3 + 2] = (Math.random() - 0.5) * 0.03;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ size: 0.028, map: softDot(), color: 0xffdcae, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    this.dust = new THREE.Points(geo, mat);
    this.scene.add(this.dust);
  }

  // ---------------------------------------------------------------- runtime

  setWall(wall: Wall) {
    for (const l of wall.loops) {
      const p = this.byKey.get(l.key);
      if (p && p.loop) {
        p.loop = l;
        this.drawPlaqueFor(p);
      }
    }
    for (const j of wall.jams) {
      const p = this.byKey.get(j.key);
      if (p) {
        p.jam = j;
        p.lastIndex = -1;
        this.drawPlaqueFor(p);
      }
    }
  }

  get hero() {
    return this.heroKey;
  }

  setSelected(key: string) {
    if (this.byKey.has(key)) this.selectedKey = key;
  }

  canvasFor(key: string): HTMLCanvasElement | null {
    return this.byKey.get(key)?.canvas ?? null;
  }

  private redraw(p: Painting, idx: number, force = false) {
    if (!force && idx === p.lastIndex) return;
    p.lastIndex = idx;
    if (p.loop) drawLoopFrame(p.ctx, p.layout, p.loop, idx);
    else if (p.jam) drawJam(p.ctx, p.layout, p.jam, idx % 2 === 1);
    p.texture.needsUpdate = true;
  }

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private baseFov() {
    return this.camera.aspect < 0.8 ? 66 : this.camera.aspect < 1.2 ? 58 : 50;
  }

  private walkPose(wp: number, pos: THREE.Vector3, look: THREE.Vector3, now: number) {
    const z = lerp(this.startZ, this.walkEndZ, wp);
    const glance = 1 - smoothstep(0.82, 1, wp);
    let lx = 0;
    for (const p of this.paintings) {
      if (p.side === 0) continue;
      const d = z - 2.1 - p.z;
      lx += Math.exp((-d * d) / (2 * 1.5 * 1.5)) * p.side * (this.camera.aspect < 0.8 ? 3.4 : 2.0);
    }
    const motion = this.opts.reducedMotion ? 0 : 1;
    pos.set(Math.sin(wp * 11) * 0.12 * motion, EYE + Math.sin(now * 0.0007) * 0.012 * motion, z);
    look.set(lx * glance, 1.78, z - 5.2);
  }

  private finalDistance(p: Painting, fov: number) {
    const L = p.layout;
    const artW = (p.worldW * L.artW) / L.w;
    const artH = (p.worldH * L.artH) / L.h;
    const tanH = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const aspect = this.camera.aspect;
    const needH = Math.max(artH / 0.66, artW / (0.86 * aspect));
    return Math.max(0.35, needH / (2 * tanH));
  }

  frame(f: FrameParams) {
    const { p0, p1, p2, look, qa, qb, m } = this.tmp;
    const cam = this.camera;

    // paintings play
    for (const p of this.paintings) {
      if (p.loop) this.redraw(p, liveFrame(p.loop, f.height, f.heightAt, f.now, this.opts.reducedMotion ? "chain" : f.mode));
      else this.redraw(p, Math.floor(f.now / 650));
    }

    // walking is linear in scroll (the scroll smoothing gives the ease); the
    // dive leaves at the walking speed and settles softly on the frame
    const wl = clamp01(f.progress / WALK_END);
    const walkP = wl;
    const t = clamp01((f.progress - WALK_END) / (1 - WALK_END));
    const sel = this.byKey.get(this.selectedKey) || this.byKey.get(this.heroKey)!;
    const base = this.baseFov();
    const finalFov = base * 0.9;

    if (t <= 0) {
      this.walkPose(walkP, p0, look, f.now);
      cam.position.copy(p0);
      cam.fov = base;
      cam.lookAt(look.x + f.pointer.x * 0.35, look.y - f.pointer.y * 0.15, look.z);
    } else {
      this.walkPose(1, p0, look, f.now);
      m.lookAt(p0, look, cam.up);
      qa.setFromRotationMatrix(m);
      const d = this.finalDistance(sel, finalFov);
      p2.copy(sel.center).addScaledVector(sel.normal, d);
      if (sel.side === 0) p1.lerpVectors(p0, p2, 0.5);
      else p1.set(sel.center.x + sel.normal.x * 2.5, EYE + 0.1, sel.center.z);
      const e = 1 - Math.pow(1 - t, 2.2);
      const a = 1 - e;
      cam.position.set(
        a * a * p0.x + 2 * a * e * p1.x + e * e * p2.x,
        a * a * p0.y + 2 * a * e * p1.y + e * e * p2.y,
        a * a * p0.z + 2 * a * e * p1.z + e * e * p2.z,
      );
      m.lookAt(p2, sel.center, cam.up);
      qb.setFromRotationMatrix(m);
      cam.quaternion.slerpQuaternions(qa, qb, easeOutCubic(clamp01(t * 1.25)));
      cam.fov = lerp(base, finalFov, e);
    }
    cam.updateProjectionMatrix();

    // paintings brighten a touch as you get close, so the hand-off to the
    // flat overlay at the end of the dive is invisible
    // far away the paper takes the lamplight's amber cast
    for (const p of this.paintings) {
      const near = p === sel ? smoothstep(0.55, 1, t) : 0;
      const w = 0.35 + 0.65 * f.warm;
      p.mat.color.setRGB(lerp(0.9, 1, near) * w, lerp(0.84, 1, near) * w, lerp(0.72, 1, near) * w);
    }

    // dust and fog
    if (!this.opts.reducedMotion) {
      const pos = this.dust.geometry.attributes.position as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      const dt = Math.min(0.05, f.dt);
      const tt = f.now * 0.001;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] += (this.dustVel[i] + Math.sin(tt * 0.7 + i) * 0.01) * dt;
        arr[i + 1] += (this.dustVel[i + 1] + Math.cos(tt * 0.5 + i * 0.3) * 0.008) * dt;
        arr[i + 2] += this.dustVel[i + 2] * dt;
        if (arr[i + 1] > HH - 0.3) arr[i + 1] = 0.2;
        if (arr[i + 1] < 0.1) arr[i + 1] = HH - 0.4;
        if (Math.abs(arr[i]) > HW - 0.1) this.dustVel[i] *= -1;
      }
      pos.needsUpdate = true;
      this.fogs.forEach((fg, i) => {
        const map = (fg.material as THREE.MeshBasicMaterial).map!;
        map.offset.x = Math.sin(tt * 0.05 + i) * 0.2;
        map.offset.y = tt * (0.004 + i * 0.002);
      });
    }

    for (const { light, base: b } of this.lights) light.intensity = b * f.warm;
    for (const g of this.glassMats) g.emissiveIntensity = 1.4 * f.warm;
    this.renderer.toneMappingExposure = 0.25 + 0.9 * f.warm;

    const overlay = smoothstep(0.9, 1, t);
    const fovRad = THREE.MathUtils.degToRad(finalFov / 2);
    const dEnd = this.finalDistance(sel, finalFov);
    const scale = (sel.worldH / sel.layout.h) * (this.h / (2 * dEnd * Math.tan(fovRad)));
    this.dive = { t, overlay, scale, canvas: sel.canvas, key: sel.key, title: sel.loop?.title ?? sel.jam?.title ?? "" };

    if (overlay < 1) this.renderer.render(this.scene, cam);
  }

  diveInfo() {
    return this.dive;
  }

  pick(nx: number, ny: number): string | null {
    this.raycaster.setFromCamera(new THREE.Vector2(nx, ny), this.camera);
    const hits = this.raycaster.intersectObjects(this.paintings.map((p) => p.mesh), false);
    const hit = hits[0];
    if (!hit || hit.distance > 14) return null;
    return (hit.object.userData.key as string) || null;
  }

  dispose() {
    this.renderer.dispose();
  }
}
