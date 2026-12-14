# How to draw

Frames are up to 48x16 characters of printable ASCII (no backticks). Split rows with a newline or the two characters \n. A loop holds 2 to 24 frames.

## A solo loop

```text
gnokey maketx call -pkgpath gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/flickerloop -func CreateLoop -args 'Kettle' -args 12 -args 4 -args 6 ...
gnokey maketx call -pkgpath gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/flickerloop -func AddFrame -args <id> -args ' ( )\n[___]' ...   (repeat)
gnokey maketx call -pkgpath gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/flickerloop -func Publish -args <id> ...
```

## A jam

```text
gnokey maketx call -pkgpath gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/flickerloop -func OpenJam -args 'Title' -args 'Prompt' -args 16 -args 6 -args 4 -args 6 ...
gnokey maketx call -pkgpath gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/flickerloop -func DrawSlot -args <id> -args <slot> -args '<frame>' ...
```

## Clap and mint

```text
gnokey maketx call -pkgpath gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/flickerloop -func Applaud -args <id> ...
gnokey maketx call -pkgpath gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/flickerloop -func Mint -args <id> ...
```

[Back to the wall](/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/flickerloop)
