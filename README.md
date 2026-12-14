# Flickerloop

**A tavern wall of tiny looping films, drawn in ASCII and kept on gno.land.**

Flickerloop is a Gno realm for the Gnome Tavern Hackathon. You draw a short animation frame by frame (or with strangers, one frame each), publish it, and the realm page plays it: the frame on screen is picked from the current block height, so every refresh of gnoweb shows the next frame. There is no frontend and no off-chain player. The film, its credits, its applause and its NFT all live in one realm.

Realm path: `gno.land/r/<YOUR_G1_ADDRESS>/flickerloop`. Replace `<YOUR_G1_ADDRESS>` with the deployer's address (see Deploy). The checked-in `flickerloop/gnomod.toml` uses the placeholder `g1youraddresshere`; `scripts/prepare-deploy.sh` writes the real one.

## What it does

| Feature | How |
| --- | --- |
| Make a loop | `CreateLoop(title, width, height, fps)` then `AddFrame` 2 to 24 times, then `Publish`. Drafts can be fixed with `ReplaceFrame` and `RemoveFrame`. |
| Frames are validated | Up to 48 columns x 16 rows, printable ASCII (0x20 to 0x7E) without the backtick, which would break out of the code block. Rows are split by a newline or the two characters `\n`. Frames are padded to the loop's exact size so every frame lines up. Titles are up to 48 printable characters and are markdown-escaped on render. |
| Motion by block height | `frame = (height - publishedAt) mod frameCount`. A loop starts on frame 1 at the block it was published and moves one frame per block. `fps` is stored as a hint for off-chain players. |
| Filmstrip | `:anim/<id>/strip` lays all frames side by side between sprocket rows, wrapped at 96 columns. |
| Jams (exquisite corpse) | `OpenJam(title, prompt, width, height, fps, slots)` opens 2 to 24 empty slots. `DrawSlot(id, slot, frame)` claims and draws one slot in one transaction. One slot per address per jam, a drawn slot cannot be overwritten, and the last slot completes and publishes the loop. While a jam is open its page shows only the bottom row of each drawn frame (the fold). The frames are public chain data, so the fold is a rule of the game, not a secret. |
| NFTs | `Mint(id)` mints a published loop as a GRC721 token from `gno.land/p/nt/grc721/v0` (name Flickerloop, symbol FLKR, token id = loop id) to its creator (the host, for jams). Once per loop. Every frame's artist stays recorded on the loop (`Contributors(id)`, and the credits on its page). `TransferFrom`, `Approve`, `SetApprovalForAll`, `OwnerOf`, `BalanceOf`, `TotalSupply` and `TokenURI` are exposed. |
| Applause | `Applaud(id)`: one clap per address per published loop, not for a loop you made or drew in. `:top` ranks loops by claps from a sorted index that is updated on each clap, so the page never scans the whole wall. |
| Seeded wall | `init` hangs two loops (Gnome Lifts a Mug, Lantern Over the Door) and opens one jam (Last Call, 6 slots), credited to the deployer. |

Every state-changing function is a crossing function (`func F(cur realm, ...)`) that checks `cur.IsCurrent()` before reading the caller from `cur.Previous().Address()`, as the Gno security guide asks. Loop data is held in an unexported type and never leaves the realm as a pointer; the GRC721 `PrivateLedger` is unexported, so only `Mint` can mint.

## Web player

`web/` is a cinematic player for the realm: a three.js tavern hall where every gilded frame plays a loop read live from the chain (RPC `vm/qrender` on the realm's own pages, synced to the block height), and scrolling walks down the hall and dives into one frame. Below it are the filmstrip, the open jam and copyable gnokey commands; no wallet connects. See [web/README.md](web/README.md).

`flickerloop2/` is the same realm with six more seeded tavern loops (`tools/seeds2.mjs`); `scripts/prepare-deploy2.sh <address>` builds `deploy/flickerloop2`.

## Files

- `flickerloop/loop.gno`: the loop type, limits, validation and frame-by-height logic
- `flickerloop/actions.gno`: crossing functions for loops, jams and applause, plus read-only getters
- `flickerloop/nft.gno`: the GRC721 collection and its wrappers
- `flickerloop/render.gno`: every gnoweb page (mux router)
- `flickerloop/seeds.gno`: `init` and the seeded loops
- `flickerloop/flickerloop_test.gno`: 15 tests
- `scripts/dev.sh`: run it locally in gnodev
- `scripts/demo-local.sh`: a scripted scenario against local gnodev (throwaway local keys only)
- `scripts/prepare-deploy.sh`: build `deploy/flickerloop` for your address
- `samples/`: real output captured from local gnodev
- `DEMO.md`: demo video script

## Render paths

| Path | Page |
| --- | --- |
| `` (realm root) | The wall: newest loops first, each showing its current frame, 4 per page (`?page=2`) |
| `:anim/<id>` | One loop playing by block height, with credits, mint status and the Applaud command. For an open jam: the fold view and the DrawSlot command |
| `:anim/<id>/strip` | Filmstrip of all frames |
| `:anim/<id>/frame/<n>` | One frame, with previous and next links (good for slow, frame-by-frame viewing) |
| `:jams` | Jams still taking frames |
| `:top` | Top 10 loops by claps |
| `:help` | gnokey cheat sheet |

## Sample output (local gnodev)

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

All captured pages are in `samples/`; `samples/demo-local-run.txt` is the transaction log of `scripts/demo-local.sh`, including the two calls that must fail (a second clap, a second slot).

## Call it with gnokey

Set these once (mainnet values shown; testnet values are under Deploy):

```sh
PKG=gno.land/r/<YOUR_G1_ADDRESS>/flickerloop
NET="-chainid gnoland-1 -remote https://rpc.gno.land:443"
FEE="-gas-fee 50000ugnot -gas-wanted 40000000 -max-deposit 2000000ugnot"
KEY=<your-key-name>
```

Use single quotes for frames so the shell leaves `\n` alone.

```sh
# solo loop: title, width, height, fps -> returns the id
gnokey maketx call -pkgpath $PKG -func CreateLoop -args "Steam Kettle" -args 10 -args 4 -args 6 $FEE -broadcast $NET $KEY
gnokey maketx call -pkgpath $PKG -func AddFrame -args 4 -args '    ~\n   _\n  (_)>\n [___]' $FEE -broadcast $NET $KEY
gnokey maketx call -pkgpath $PKG -func ReplaceFrame -args 4 -args 0 -args '   ~ ~\n   _\n  (_)>\n [___]' $FEE -broadcast $NET $KEY
gnokey maketx call -pkgpath $PKG -func RemoveFrame -args 4 -args 0 $FEE -broadcast $NET $KEY
gnokey maketx call -pkgpath $PKG -func Publish -args 4 $FEE -broadcast $NET $KEY

# jam: title, prompt, width, height, fps, slots -> returns the id
gnokey maketx call -pkgpath $PKG -func OpenJam -args "Door Swing" -args "The tavern door swings open" -args 9 -args 3 -args 4 -args 3 $FEE -broadcast $NET $KEY
# slot numbers start at 0 in calls (the page shows them from 1)
gnokey maketx call -pkgpath $PKG -func DrawSlot -args 5 -args 0 -args ' _____\n|  |  |\n|  |  |' $FEE -broadcast $NET $KEY

# applause and NFTs
gnokey maketx call -pkgpath $PKG -func Applaud -args 4 $FEE -broadcast $NET $KEY
gnokey maketx call -pkgpath $PKG -func Mint -args 5 $FEE -broadcast $NET $KEY
gnokey maketx call -pkgpath $PKG -func TransferFrom -args <from-g1> -args <to-g1> -args 5 $FEE -broadcast $NET $KEY
gnokey maketx call -pkgpath $PKG -func Approve -args <to-g1> -args 5 $FEE -broadcast $NET $KEY
gnokey maketx call -pkgpath $PKG -func SetApprovalForAll -args <operator-g1> -args true $FEE -broadcast $NET $KEY

# free reads
gnokey query vm/qrender -data "$PKG:anim/1" -remote https://rpc.gno.land:443
gnokey query vm/qeval -data "$PKG.CurrentFrame(1)" -remote https://rpc.gno.land:443
gnokey query vm/qeval -data "$PKG.Contributors(5)" -remote https://rpc.gno.land:443
gnokey query vm/qeval -data "$PKG.OwnerOf(\"5\")" -remote https://rpc.gno.land:443
```

Costs measured on local gnodev with mainnet's prices (gas 1 ugnot per 1000 gas, storage 100 ugnot per byte): a call uses about 8 to 15 million gas (about 0.01 GNOT), and each frame stored locks roughly 0.25 GNOT of storage deposit.

## Run it locally

```sh
# Go 1.24+ and the gno tools, from the branch mainnet runs
git clone -b chain/mainnet https://github.com/gnolang/gno && cd gno
make install   # gno, gnokey, gnodev

cd /path/to/this/repo/flickerloop && gno test -v .     # 15 tests
cd .. && scripts/dev.sh                                 # gnoweb on http://127.0.0.1:8888
```

`scripts/dev.sh` copies the realm under gnodev's default deployer namespace and turns on empty blocks every 2 seconds, so the wall animates locally too.

## Deploy

Deploying needs your own key; nothing in this repo holds one.

1. Install gnokey (above) or use the Adena wallet, and create a key: `gnokey add <name>`. Write the mnemonic down offline. Get the address with `gnokey list`.
2. Build the deploy folder for that address:
   ```sh
   scripts/prepare-deploy.sh <YOUR_G1_ADDRESS>     # writes deploy/flickerloop
   ```
3. **Testnet** (Onyx, chain id `onyx-1`, RPC `https://rpc.onyx.testnets.gno.land:443`, also reachable as `https://rpc.latest.testnets.gno.land:443`). Get test GNOT at https://faucet.gno.land, then:
   ```sh
   gnokey maketx addpkg \
     -pkgpath gno.land/r/<YOUR_G1_ADDRESS>/flickerloop \
     -pkgdir deploy/flickerloop \
     -gas-fee 200000ugnot -gas-wanted 150000000 -max-deposit 20000000ugnot \
     -broadcast -chainid onyx-1 -remote https://rpc.onyx.testnets.gno.land:443 \
     <your-key-name>
   ```
   Check it at `https://latest.testnets.gno.land/r/<YOUR_G1_ADDRESS>/flickerloop`. If a call right after deploy says the package is unknown, wait a few seconds; refusals are explained at https://gpas.latest.testnets.gno.land.
4. **Mainnet** (`gnoland-1`, RPC `https://rpc.gno.land:443`, no faucet). The deploy simulated at about 112 million gas and 116,388 bytes of storage, which locks about 11.64 GNOT, so hold about 13 GNOT plus something for calls:
   ```sh
   gnokey maketx addpkg \
     -pkgpath gno.land/r/<YOUR_G1_ADDRESS>/flickerloop \
     -pkgdir deploy/flickerloop \
     -gas-fee 200000ugnot -gas-wanted 150000000 -max-deposit 20000000ugnot \
     -broadcast -chainid gnoland-1 -remote https://rpc.gno.land:443 \
     <your-key-name>
   ```
   Live at `https://gno.land/r/<YOUR_G1_ADDRESS>/flickerloop`.

A package path can be deployed once per chain. To change code after deploying, deploy a new path (for example `flickerloop2`).

## Built against

`gnolang/gno` branch `chain/mainnet` at commit a3eb40fc (3 Dec 2026, mainnet line v1.8.x), with `gno.land/p/nt/{avl,avl/pager,grc721,mux,ufmt}/v0` and `gno.land/p/moul/md/v0`, all of which exist on mainnet.

## License

MIT
