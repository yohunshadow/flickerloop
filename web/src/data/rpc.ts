// Minimal Tendermint2 RPC client for gno.land. The onyx testnet RPC sends
// Access-Control-Allow-Origin: *, so browsers can call it directly.
function hex(s: string): string {
  let out = "";
  for (const b of new TextEncoder().encode(s)) out += b.toString(16).padStart(2, "0");
  return out;
}

function b64decode(s: string): string {
  const bin = atob(s);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

async function getJSON(url: string, timeoutMs = 8000): Promise<any> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error("HTTP " + r.status);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

/** Render(path) of a realm, through abci_query vm/qrender. */
export async function qrender(rpc: string, realm: string, path: string): Promise<string> {
  const url = rpc + '/abci_query?path=%22vm/qrender%22&data=0x' + hex(realm + ":" + path);
  const j = await getJSON(url);
  const base = j?.result?.response?.ResponseBase;
  if (!base) throw new Error("bad abci response");
  if (base.Error) throw new Error("qrender error: " + JSON.stringify(base.Error).slice(0, 200));
  return b64decode(base.Data || "");
}

export async function latestHeight(rpc: string): Promise<number> {
  const j = await getJSON(rpc + "/status", 6000);
  const h = Number(j?.result?.sync_info?.latest_block_height);
  if (!Number.isFinite(h) || h <= 0) throw new Error("bad status");
  return h;
}
