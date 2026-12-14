# Flickerloop demo video (75 to 85 seconds)

Goal: in under 90 seconds a judge should see the wall move, see a jam fold and unfold, and see a loop minted with its artists on-chain. Show real screens only; no mockups.

## Look

- Palette for title cards and lower thirds: tavern paper `#F3E9D2` background, walnut ink `#2B1D14` text, one lantern-amber accent `#C8742B`. No dark neon, no glow, no glass cards.
- Type: a warm serif or slab for titles (e.g. Fraunces or Roboto Slab), monospace only where the ASCII art itself is shown.
- gnoweb in its light theme, browser zoomed to 150% so the ASCII reads on a phone.
- Cuts land on refreshes. A soft wooden "tock" on each refresh is the only sound effect; low acoustic or lo-fi bed under the voice-over.

## Before recording

1. Deploy to testnet or mainnet (README, Deploy) or run `scripts/dev.sh` locally, which makes a block every 2 seconds.
2. Have three accounts ready to draw the jam (your key plus two friends or two more of your own keys).
3. Draw one solo loop of your own in advance (Yeat Motion style, e.g. a tiny logo sting), so the wall has your work on it.

## Shot list

| Time | Picture | Voice-over / on-screen text |
| --- | --- | --- |
| 0:00-0:06 | Cold open: the Gnome Lifts a Mug page in gnoweb. Press refresh 6 times, cut on each refresh so the gnome lifts and sips. | Text card after: **Flickerloop**. "Tiny films on gno.land." |
| 0:06-0:14 | The wall (realm root), scroll slowly past the lantern and the gnome. | VO: "Flickerloop is a tavern wall of ASCII films. No frontend, no video files. The realm picks the frame from the block height, so every refresh is the next frame." |
| 0:14-0:30 | Terminal, sped up 4x: `CreateLoop`, three `AddFrame`, `Publish`. Hard cut to the new loop's page, refresh twice. | VO: "Make one in a few transactions: up to 48 by 16 characters, 2 to 24 frames, validated on-chain." Lower third: `frame = (height - published) mod frames` |
| 0:30-0:38 | `:anim/<id>/strip` filmstrip, slow pan left to right. | VO: "Every loop also has a filmstrip." |
| 0:38-0:55 | Jam: split screen of three terminals each running `DrawSlot`. Between them, the jam page showing only the folded bottom edges. On the last slot, cut to the completed loop playing. | VO: "Or open a jam: an exquisite corpse for animation. Every address draws one frame and only sees the edges of the others. The last frame unfolds the film." |
| 0:55-1:05 | `Applaud` from a second account, then `:top`. Then `Mint`, and the credits list: slots, artists, "Minted as FLKR #...". | VO: "One clap per person. The host can mint the finished loop as a GRC721 token, with every artist recorded." |
| 1:05-1:15 | Editor with `actions.gno` (the `caller(cur)` check), then the terminal running `gno test -v .` ending on `ok`. | VO: "Written in current Gno: crossing functions, avl indexes, the standard GRC721 package, 15 tests." |
| 1:15-1:22 | Back to the wall, refreshing. End card with the mainnet link and repo link. | VO: "The Last Call jam is open. Come draw a frame." Text: `gno.land/r/<address>/flickerloop3` |

## Tips

- If blocks are slow on mainnet, use the `:anim/<id>/frame/<n>` pages and click Next for the cold open; it looks the same.
- Record the terminal with a large font (20pt+) and the light theme to match the paper palette.
- Keep the voice-over to about 150 words; the script above is 140.
