export interface Loop {
  key: string; // stable id in the app: "live-1" or "seed-pouring-a-pint"
  id: number | null; // realm id, null when the loop is not on the configured realm
  onChain: boolean;
  kind: "solo" | "jam";
  title: string;
  prompt: string;
  creator: string;
  width: number;
  height: number;
  fps: number;
  frames: string[]; // each frame padded to width x height
  publishedAt: number;
  applause: number;
  minted: boolean;
  artists: string[]; // jam slot artists ("" = open)
}

export interface Jam {
  key: string;
  id: number;
  title: string;
  prompt: string;
  width: number;
  height: number;
  slots: { seam: string | null; artist: string | null }[]; // seam = bottom row of a drawn slot
}

export interface Wall {
  realm: string;
  height: number; // latest block height
  heightAt: number; // Date.now() when height was read
  loops: Loop[];
  jams: Jam[];
  source: "live" | "snapshot";
  fetchedAt: string;
}
