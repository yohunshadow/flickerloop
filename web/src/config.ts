// Where the hall reads its loops from. Defaults: the live testnet realm.
// Override at build time with VITE_* env vars (.env.example) or at runtime
// with ?realm=...&rpc=...&gnoweb=...&chain=... in the URL.
const env = import.meta.env;
const q = typeof location !== "undefined" ? new URLSearchParams(location.search) : new URLSearchParams();

export const ORIGINAL_REALM = "gno.land/r/g1hf2y5xz26mlx88v8wu0y9ju9yytatg6cnkfgmg/flickerloop";
export const DEFAULT_REALM = "gno.land/r/g1hf2y5xz26mlx88v8wu0y9ju9yytatg6cnkfgmg/flickerloop3";

export interface HallConfig {
  realm: string; // package path, e.g. gno.land/r/g1.../flickerloop
  rpc: string;
  gnoweb: string;
  chainId: string;
}

export const config: HallConfig = {
  realm: q.get("realm") || env.VITE_REALM_PATH || DEFAULT_REALM,
  rpc: (q.get("rpc") || env.VITE_RPC_URL || "https://rpc.onyx.testnets.gno.land:443").replace(/\/$/, ""),
  gnoweb: (q.get("gnoweb") || env.VITE_GNOWEB_URL || "https://onyx.testnets.gno.land").replace(/\/$/, ""),
  chainId: q.get("chain") || env.VITE_CHAIN_ID || "onyx-1",
};

/** gnoweb URL for a render path of the configured realm. */
export function gnowebLink(path = "", realm = config.realm): string {
  const base = config.gnoweb + realm.replace(/^gno\.land/, "");
  return path ? base + ":" + path : base;
}
