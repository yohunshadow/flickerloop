#!/usr/bin/env bash
# Plays a short scenario against a local gnodev (see scripts/dev.sh) using
# throwaway local keys alice, bob and carol in $KEYHOME. Never point this at a
# real network.
set -uo pipefail
KEYHOME="${KEYHOME:-/tmp/flk-devkeys}"
REMOTE="${REMOTE:-127.0.0.1:26657}"
PKG="${PKG:-gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/flickerloop3}"

call() { # call <key> <func> [args...]
  local key=$1 fn=$2; shift 2
  local a=(); for x in "$@"; do a+=(-args "$x"); done
  echo ">> $key $fn $*" | head -c 160; echo
  printf 'devpass\n' | gnokey maketx call -pkgpath "$PKG" -func "$fn" "${a[@]}" \
    -gas-fee 1000000ugnot -gas-wanted 30000000 -chainid dev -remote "$REMOTE" \
    -home "$KEYHOME" -insecure-password-stdin "$key" 2>&1 | grep -E '^\(|OK!|GAS USED|panic|Error|error' | head -4
}

# A solo loop by alice: a kettle that steams.
call alice CreateLoop "Steam Kettle" 10 4 6
call alice AddFrame 4 '\n   _\n  (_)>\n [___]'
call alice AddFrame 4 '    ~\n   _\n  (_)>\n [___]'
call alice AddFrame 4 '   ~ ~\n   _ ~\n  (_)>\n [___]'
call alice Publish 4

# Applause, with one duplicate that must fail.
call bob Applaud 4
call carol Applaud 4
call bob Applaud 4

# A three-hand jam that completes, then gets minted.
call alice OpenJam "Door Swing" "The tavern door swings open, one hinge at a time." 9 3 4 3
call alice DrawSlot 5 0 ' _____\n|  |  |\n|  |  |'
call bob DrawSlot 5 1 ' ___\n|  |\\\n|  | |'
call bob DrawSlot 5 2 'second slot must fail'
call carol DrawSlot 5 2 ' _\n|  |\n|  |'
call alice Mint 5

# Two hands on the seeded "Last Call" jam, which stays open.
call bob DrawSlot 3 0 '\n\n c[_]\n========================'
call carol DrawSlot 3 1 '\n\n     c[_]\n========================'
