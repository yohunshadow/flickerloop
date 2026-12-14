#!/usr/bin/env bash
# Builds deploy/flickerloop: the realm without test files, with gnomod.toml
# pointing at YOUR address namespace. Usage:
#   scripts/prepare-deploy.sh g1youraddress...
set -euo pipefail
ADDR="${1:?usage: $0 <your-g1-address>}"
case "$ADDR" in g1*) ;; *) echo "address must start with g1" >&2; exit 1;; esac
HERE="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$HERE/deploy/flickerloop"
rm -rf "$OUT" && mkdir -p "$OUT"
for f in "$HERE"/flickerloop/*.gno; do
  case "$f" in *_test.gno) ;; *) cp "$f" "$OUT/";; esac
done
cp "$HERE/flickerloop/README.md" "$OUT/"
printf 'module = "gno.land/r/%s/flickerloop"\ngno = "0.9"\n' "$ADDR" > "$OUT/gnomod.toml"
echo "ready: $OUT"
echo "pkgpath: gno.land/r/$ADDR/flickerloop"
