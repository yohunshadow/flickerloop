#!/usr/bin/env bash
# Run Flickerloop locally in gnodev (in-memory chain + gnoweb).
# The realm's gnomod.toml uses a placeholder namespace, so this copies the
# realm into a scratch workspace under the gnodev default deployer address.
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
DEV_ADDR="${DEV_ADDR:-g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5}"   # gnodev's default deploy key (test1)
WORK="${WORK:-/tmp/flickerloop-dev}"
rm -rf "$WORK" && mkdir -p "$WORK/flickerloop"
cp "$HERE"/flickerloop/*.gno "$WORK/flickerloop/"
printf 'module = "gno.land/r/%s/flickerloop"\ngno = "0.9"\n' "$DEV_ADDR" > "$WORK/flickerloop/gnomod.toml"
printf '# local dev workspace\n' > "$WORK/gnowork.toml"
cd "$WORK"
exec gnodev local -empty-blocks -empty-blocks-interval 2 \
  -web-listener "${WEB:-127.0.0.1:8888}" -node-rpc-listener "${RPC:-127.0.0.1:26657}" \
  "${@}" ./flickerloop
