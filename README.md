# Flickerloop

**Live on testnet (onyx-1):** https://onyx.testnets.gno.land/r/g1hf2y5xz26mlx88v8wu0y9ju9yytatg6cnkfgmg/flickerloop3

**Web player:** https://yohunshadow.github.io/flickerloop/

**Live on mainnet (gnoland-1):**  
https://gno.land/r/g1hf2y5xz26mlx88v8wu0y9ju9yytatg6cnkfgmg/flickerloop3

Flickerloop is a tavern wall of tiny looping films, drawn in ASCII and kept on gno.land. It is an entry for the Gnome Tavern hackathon.

You draw a short animation frame by frame, or together with strangers in a "jam" where each address draws one frame. Once a loop is published, the realm page plays it: the frame on screen is chosen from the current block height, so every new block shows the next frame. The films, their credits, applause and NFTs all live in one Gno realm. A web player shows the same loops as paintings in a lamplit 3D tavern hall.

![The Flickerloop hall](docs/hall-desktop.jpg)

## The wall

The live realm `gno.land/r/g1hf2y5xz26mlx88v8wu0y9ju9yytatg6cnkfgmg/flickerloop3` starts with eight loops and one open jam, all credited to the deployer:

| # | Loop | Size | Frames |
| --- | --- | --- | --- |
| 1 | Gnome Lifts a Mug | 18x7 | 6 |
| 2 | Lantern Over the Door | 12x7 | 6 |
| 4 | Pouring a Pint | 22x11 | 8 |
| 5 | Candle on the Corner Table | 17x11 | 6 |
| 6 | Hearth Fire | 30x12 | 8 |
| 7 | The Bard Strums a Lute | 28x10 | 8 |
| 8 | Dice on the Barrel | 30x10 | 8 |
| 9 | Tavern Cat Naps | 24x8 | 8 |
| 3 | Last Call (open jam, 6 slots) | 24x4 | - |

## Screenshots

| Scrolling into a frame | A loop's page in the web player |
| --- | --- |
| ![Diving into a painting](docs/dive-desktop.jpg) | ![Loop detail page](docs/detail-desktop.jpg) |

<img src="docs/hall-mobile.jpg" alt="The hall on a phone" width="300">

## How it works on-chain

| Feature | How |
| --- | --- |
| Make a loop | `CreateLoop(title, width, height, fps)`, then `AddFrame` 2 to 24 times, then `Publish`. Drafts can be fixed with `ReplaceFrame` and `RemoveFrame`. |
| Frames are validated | Up to 48 columns x 16 rows, printable ASCII (0x20 to 0x7E) without the backtick, which would break out of the code block. Rows are split by a newline or the two characters `\n`. Frames are padded to the loop's exact size so every frame lines up. Titles are up to 48 printable characters and are markdown-escaped on render. |
| Motion by block height | `frame = (height - publishedAt) mod frameCount`. A loop starts on frame 1 at the block it was published and moves one frame per block. `fps` is stored as a hint for off-chain players. |
| Filmstrip | `:anim/<id>/strip` lays all frames side by side between sprocket rows, wrapped at 96 columns. |
| Jams (exquisite corpse) | `OpenJam(title, prompt, width, height, fps, slots)` opens 2 to 24 empty slots. `DrawSlot(id, slot, frame)` claims and draws one slot in one transaction. One slot per address per jam, a drawn slot cannot be overwritten, and the last slot completes and publishes the loop. While a jam is open its page shows only the bottom row of each drawn frame (the fold). The frames are public chain data, so the fold is a rule of the game, not a secret. |
| Applause | `Applaud(id)`: one clap per address per published loop, not for a loop you made or drew in. `:top` ranks loops by claps from a sorted index that is updated on each clap, so the page never scans the whole wall. |
| NFTs | `Mint(id)` mints a published loop as a GRC721 token from `gno.land/p/nt/grc721/v0` (name Flickerloop, symbol FLKR, token id = loop id) to its creator (the host, for jams), once per loop. Every frame's artist stays recorded on the loop (`Contributors(id)`, and the credits on its page). `TransferFrom`, `Approve`, `SetApprovalForAll`, `OwnerOf`, `BalanceOf`, `TotalSupply` and `TokenURI` are exposed. |
| Seeded wall | `init` hangs the eight loops above and opens the jam "Last Call". |

Every state-changing function is a crossing function (`func F(cur realm, ...)`) that checks `cur.IsCurrent()` before reading the caller from `cur.Previous().Address()`, as the Gno security guide asks. Loop data is held in an unexported type and never leaves the realm as a pointer; the GRC721 `PrivateLedger` is unexported, so only `Mint` can mint.

### Render paths

| Path | Page |
| --- | --- |
| `` (realm root) | The wall: newest loops first, each showing its current frame, 4 per page (`?page=2`) |
| `:anim/<id>` | One loop playing by block height, with credits, mint status and the Applaud command. For an open jam: the fold view and the DrawSlot command |
| `:anim/<id>/strip` | Filmstrip of all frames |
| `:anim/<id>/frame/<n>` | One frame, with previous and next links |
| `:jams` | Jams still taking frames |
| `:top` | Top 10 loops by claps |
| `:help` | gnokey cheat sheet |

### Sample output (local gnodev)

Two refreshes of `:anim/4` one block apart (a kettle drawn by a test account):

```text
Block 48 shows frame 3 of 3.          Block 49 shows frame 1 of 3.
   ~ ~
   _ ~                                   _
  (_)>                                  (_)>
 [___]                                 [___]
```

`:anim/1/strip`, the seeded gnome (first row of the strip):

```text
+=o==o==o==o==o==o==o+=o==o==o==o==o==o==o+=o==o==o==o==o==o==o+=o==o==o==o==o==o==o+
|       /\           |       /\           |       /\           |       /\      ~ ~  |
|      /  \          |      /  \          |      /  \          |      /  \   c[_]   |
|     /____\         |     /____\         |     /____\  c[_]   |     /____\  /      |
|     (o  o)         |     (o  o)  c[_]   |     (-  -)_/       |     (^  ^) /       |
|    ( \__/ )        |    ( \__/ )/       |    ( \__/ )        |    ( \__/ )        |
|     |    |  c[_]   |     |    |         |     |    |         |     |    |         |
|   ==|____|=======  |   ==|____|=======  |   ==|____|=======  |   ==|____|=======  |
+=o==o==o==o==o==o==o+=o==o==o==o==o==o==o+=o==o==o==o==o==o==o+=o==o==o==o==o==o==o+
 1                    2                    3                    4
```

`:anim/3`, the seeded jam with two slots drawn, still folded:

```text
        +------------------------+
slot  1 |========================|  g1r06mv2...x5c6
slot  2 |========================|  g13589n9...rphj
slot  3 |........................|  open
slot  4 |........................|  open
slot  5 |........................|  open
slot  6 |........................|  open
        +------------------------+
```

More captured pages are in `samples/`; `samples/demo-local-run.txt` is the transaction log of `scripts/demo-local.sh`, including the two calls that must fail (a second clap, a second slot). The samples were captured from the first version of the realm, which renders the same way.

## Web player

`web/` is a player for the realm: a three.js tavern hall with walnut panelling, lanterns, dust and floor fog, where every gilded frame plays a loop from the chain. Scrolling walks the camera down the hall and then into one painting until it fills the screen. Below the hall are the filmstrip of the chosen loop, the open jam, and gnokey commands ready to copy for applauding, drawing a jam slot or hanging a loop.

- It reads the chain from the browser through the RPC: `/status` for the latest block height, and `abci_query` with path `vm/qrender` for the realm's own Render pages (`""`, `jams`, `anim/<id>`, `anim/<id>/strip`).
- The frame on screen follows the realm's rule, `(height - publishedAt) mod frames`. "Play at N fps" starts from that on-chain frame at each new block and plays on at the loop's intended speed; "Follow the chain" shows exactly the realm's frame, one per block.
- No wallet connects to the page. Transactions are made with gnokey using the commands shown on the page.
- If the RPC cannot be reached, it falls back to a bundled snapshot of the realm (`web/src/data/snapshot.json`).
- All textures are drawn procedurally on canvases; the ambient sound is synthesized with WebAudio and is off until turned on. Reduced motion is respected, and browsers without WebGL get the wall as a list of prints.

By default it reads the testnet realm `flickerloop3`. See [web/README.md](web/README.md) for pointing it at another realm or network.

## Repository layout

```text
realm/      the Flickerloop realm as deployed (package flickerloop3), with 16 tests
web/        the three.js hall player (Vite, React, TypeScript)
scripts/    dev.sh (local gnodev), demo-local.sh, prepare-deploy.sh
tools/      seeds2.mjs (draws the six extra tavern loops), prepad_seeds.py (pre-pads seed frames)
samples/    rendered pages captured from local gnodev
docs/       screenshots used in this README
history/    earlier versions: flickerloop (2 seeded loops) and flickerloop2 (8 loops, unpadded seeds)
DEMO.md     demo video script
```

## Call it with gnokey

Set these once for the live testnet realm:

```sh
PKG=gno.land/r/g1hf2y5xz26mlx88v8wu0y9ju9yytatg6cnkfgmg/flickerloop3
NET="-chainid onyx-1 -remote https://rpc.onyx.testnets.gno.land:443"
FEE="-gas-fee 400000ugnot -gas-wanted 40000000 -max-deposit 2000000ugnot"
KEY=<your-key-name>
```

Use single quotes for frames so the shell leaves `\n` alone.

```sh
# solo loop: title, width, height, fps -> returns the id
gnokey maketx call -pkgpath $PKG -func CreateLoop -args "Steam Kettle" -args 10 -args 4 -args 6 $FEE -broadcast $NET $KEY
gnokey maketx call -pkgpath $PKG -func AddFrame -args 10 -args '    ~\n   _\n  (_)>\n [___]' $FEE -broadcast $NET $KEY
gnokey maketx call -pkgpath $PKG -func ReplaceFrame -args 10 -args 0 -args '   ~ ~\n   _\n  (_)>\n [___]' $FEE -broadcast $NET $KEY
gnokey maketx call -pkgpath $PKG -func RemoveFrame -args 10 -args 0 $FEE -broadcast $NET $KEY
gnokey maketx call -pkgpath $PKG -func Publish -args 10 $FEE -broadcast $NET $KEY

# jam: title, prompt, width, height, fps, slots -> returns the id
gnokey maketx call -pkgpath $PKG -func OpenJam -args "Door Swing" -args "The tavern door swings open" -args 9 -args 3 -args 4 -args 3 $FEE -broadcast $NET $KEY
# slot numbers start at 0 in calls (the page shows them from 1)
gnokey maketx call -pkgpath $PKG -func DrawSlot -args 3 -args 0 -args '\n\n c[_]   \n========================' $FEE -broadcast $NET $KEY

# applause and NFTs
gnokey maketx call -pkgpath $PKG -func Applaud -args 4 $FEE -broadcast $NET $KEY
gnokey maketx call -pkgpath $PKG -func Mint -args 1 $FEE -broadcast $NET $KEY
gnokey maketx call -pkgpath $PKG -func TransferFrom -args <from-g1> -args <to-g1> -args 1 $FEE -broadcast $NET $KEY
gnokey maketx call -pkgpath $PKG -func Approve -args <to-g1> -args 1 $FEE -broadcast $NET $KEY
gnokey maketx call -pkgpath $PKG -func SetApprovalForAll -args <operator-g1> -args true $FEE -broadcast $NET $KEY

# free reads
gnokey query vm/qrender -data "$PKG:anim/1" -remote https://rpc.onyx.testnets.gno.land:443
gnokey query vm/qeval -data "$PKG.CurrentFrame(1)" -remote https://rpc.onyx.testnets.gno.land:443
gnokey query vm/qeval -data "$PKG.Contributors(3)" -remote https://rpc.onyx.testnets.gno.land:443
gnokey query vm/qeval -data "$PKG.OwnerOf(\"1\")" -remote https://rpc.onyx.testnets.gno.land:443
```

Replace the loop ids with the ones your calls return. Calls on your own deployment work the same way with your own package path. Costs measured on local gnodev with mainnet's prices (gas 1 ugnot per 1000 gas, storage 100 ugnot per byte): a call uses about 8 to 15 million gas (about 0.01 GNOT), and each frame stored locks roughly 0.25 GNOT of storage deposit.

## Run it locally

```sh
# Go and the gno tools, from the branch mainnet runs
git clone -b chain/mainnet https://github.com/gnolang/gno && cd gno
make install   # gno, gnokey, gnodev

cd /path/to/flickerloop/realm && gno test -v .     # 16 tests
cd .. && scripts/dev.sh                           # gnoweb on http://127.0.0.1:8888
```

`scripts/dev.sh` copies the realm under gnodev's default deployer namespace and turns on empty blocks every 2 seconds, so the wall animates locally too. `PKG=gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/flickerloop3 scripts/demo-local.sh` plays a short scenario with throwaway local keys.

The web player:

```sh
cd web
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/
```

To regenerate the seed loops: `node tools/seeds2.mjs && python3 tools/prepad_seeds.py`.

## Deploy

Deploying needs your own key; nothing in this repo holds one.

1. Install gnokey (above), and create a key: `gnokey add <name>`. Write the mnemonic down offline. Get the address with `gnokey list`.
2. Build the deploy folder for that address:
   ```sh
   scripts/prepare-deploy.sh <YOUR_G1_ADDRESS>              # writes deploy/flickerloop3
   scripts/prepare-deploy.sh <YOUR_G1_ADDRESS> <other-name> # for a new package name
   ```
3. **Testnet** (Onyx, chain id `onyx-1`, RPC `https://rpc.onyx.testnets.gno.land:443`). Get test GNOT at https://faucet.gno.land, then:
   ```sh
   gnokey maketx addpkg \
     -pkgpath gno.land/r/<YOUR_G1_ADDRESS>/flickerloop3 \
     -pkgdir deploy/flickerloop3 \
     -gas-fee 400000ugnot -gas-wanted 250000000 -max-deposit 30000000ugnot \
     -broadcast -chainid onyx-1 -remote https://rpc.onyx.testnets.gno.land:443 \
     <your-key-name>
   ```
   Then check that the package was enabled:
   ```sh
   gnokey query vm/qpkgmeta_json -data gno.land/r/<YOUR_G1_ADDRESS>/flickerloop3 -remote https://rpc.onyx.testnets.gno.land:443
   ```
4. **Mainnet** (`gnoland-1`, RPC `https://rpc.gno.land:443`, no faucet): the same `addpkg` with `-chainid gnoland-1 -remote https://rpc.gno.land:443`. Storage is charged at 100 ugnot per byte, so keep some GNOT beyond the storage deposit and gas.

A package path can be deployed once per chain. To change code after deploying, deploy under a new name.

### Note on the testnet deploy

On the onyx testnet a newly deployed package waits in a pending state until an approver enables it, and the approver only pays up to about 100M gas for that step. `flickerloop2`, the first version with eight seeded loops, ran the checked frame normalizer over every seed frame in `init()`. That cost about 400M gas, so the package was accepted but never enabled, and its page stayed 404. `flickerloop3` stores the seed frames already padded to their final size (`tools/prepad_seeds.py`), so `init()` only appends them. Its enable step measured about 40M gas, and it went live. `history/flickerloop2` keeps the earlier version for comparison.

## Built against

`gnolang/gno` branch `chain/mainnet` (mainnet line v1.8.x), with `gno.land/p/nt/{avl,avl/pager,grc721,mux,ufmt}/v0` and `gno.land/p/moul/md/v0`, all of which exist on mainnet.

## License

MIT. See [LICENSE](LICENSE).
