#!/usr/bin/env bash
# Builds deploy/flickerloop2: the flickerloop2 realm (original realm + six more
# seeded tavern loops) without test files, with gnomod.toml pointing at YOUR
# address namespace. Regenerates the seeds first. Usage:
#   scripts/prepare-deploy2.sh g1youraddress...
set -euo pipefail
ADDR="${1:?usage: $0 <your-g1-address>}"
case "$ADDR" in g1*) ;; *) echo "address must start with g1" >&2; exit 1;; esac
HERE="$(cd "$(dirname "$0")/.." && pwd)"
node "$HERE/tools/seeds2.mjs" >/dev/null
OUT="$HERE/deploy/flickerloop2"
rm -rf "$OUT" && mkdir -p "$OUT"
for f in "$HERE"/flickerloop2/*.gno; do
  case "$f" in *_test.gno) ;; *) cp "$f" "$OUT/";; esac
done
cp "$HERE/flickerloop2/README.md" "$OUT/"
printf 'module = "gno.land/r/%s/flickerloop2"\ngno = "0.9"\n' "$ADDR" > "$OUT/gnomod.toml"
echo "ready: $OUT"
echo "pkgpath: gno.land/r/$ADDR/flickerloop2"
