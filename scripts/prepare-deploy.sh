#!/usr/bin/env bash
# Builds deploy/<name>: the realm (realm/, package flickerloop3) without test
# files, with gnomod.toml pointing at YOUR address namespace. Usage:
#   scripts/prepare-deploy.sh <your-g1-address> [package-name]
# The package name defaults to flickerloop3, the name of the live realm.
# A package path can only be deployed once per chain, so pass a new name for a
# new deployment of changed code.
set -euo pipefail
ADDR="${1:?usage: $0 <your-g1-address> [package-name]}"
NAME="${2:-flickerloop3}"
case "$ADDR" in g1*) ;; *) echo "address must start with g1" >&2; exit 1;; esac
case "$NAME" in [a-z]*) ;; *) echo "package name must start with a lowercase letter" >&2; exit 1;; esac
case "$NAME" in *[!a-z0-9_]*) echo "package name may only contain a-z, 0-9 and _" >&2; exit 1;; esac
HERE="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$HERE/deploy/$NAME"
rm -rf "$OUT" && mkdir -p "$OUT"
for f in "$HERE"/realm/*.gno; do
  case "$f" in *_test.gno) ;; *) sed "s/^package flickerloop3$/package $NAME/" "$f" > "$OUT/$(basename "$f")";; esac
done
cp "$HERE/realm/README.md" "$OUT/"
printf 'module = "gno.land/r/%s/%s"\ngno = "0.9"\n' "$ADDR" "$NAME" > "$OUT/gnomod.toml"
echo "ready: $OUT"
echo "pkgpath: gno.land/r/$ADDR/$NAME"
