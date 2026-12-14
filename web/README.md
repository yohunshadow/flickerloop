# Flickerloop Hall

A cinematic web player for [Flickerloop](../README.md): walk a lamplit tavern hall where every
gilded frame plays a Flickerloop ASCII loop, then scroll straight into one until it fills the screen.
Below it: the filmstrip, the open jam, and copyable `gnokey` commands to applaud, draw a jam slot or
hang a loop of your own. No wallet ever connects to this page.

## How it reads the chain

The page calls the gno.land RPC from the browser (the onyx testnet RPC answers with
`Access-Control-Allow-Origin: *`):

- `/status` every 3 s for the latest block height;
- `abci_query` with path `vm/qrender` and data `<realm>:<path>` for the realm's own Render pages:
  `""` and `?page=N` (which loops exist), `jams`, `anim/{id}` (title, size, fps, published block,
  claps) and `anim/{id}/strip` (every frame).

The frame on screen follows the realm's rule, `(height - publishedAt) mod frames`. "Play at N fps"
starts from that on-chain frame at each new block and plays on at the loop's intended speed;
"Follow the chain" shows exactly the realm's frame, one per block.

If the RPC can't be reached, the hall uses `src/data/snapshot.json` (refresh it with
`npm run snapshot`).

## Point it at another realm

```
VITE_REALM_PATH=gno.land/r/<address>/<package> npm run build
```

or at runtime: `?realm=gno.land/r/<address>/<package>&rpc=https://rpc.gno.land:443&gnoweb=https://gno.land&chain=gnoland-1`.
See `.env.example`.

By default it reads the live testnet realm `flickerloop3`, which already holds all eight loops.
Only if it is pointed at the first realm, `.../flickerloop` (two seeded loops), the six extra
tavern loops (`../tools/seeds2.mjs`) are mixed in from `src/data/seeds2.json`, marked as not on-chain.

## Develop

```
npm install
npm run dev          # http://localhost:5173
npm run build        # dist/
npm run preview      # http://127.0.0.1:4173
node tools/shots.mjs # screenshots into shots/ (needs preview running and Chrome)
node tools/record.mjs # walkthrough MP4, rendered frame by frame
```

Stack: Vite, React, TypeScript, three.js. Every texture (walnut planks, plaster, wainscot, rug,
fog, paper) is drawn procedurally on canvases; the ambient sound is synthesized with WebAudio and
is off until you turn it on. Reduced motion is respected (no smoothing, no sway, no dust drift,
chain-clock playback), and browsers without WebGL get the wall as a list of prints.
