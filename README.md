# TIDEBOUND ATLAS · 潮汐群岛图志

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/jfxb666/tidebound-atlas/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/jfxb666/tidebound-atlas/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

A hand-drawn tidal open world. Drag the moon on the tide dial and the whole archipelago
redraws around you: at **low tide** amber sandbar causeways surface for walking; at **high tide**
cyan sea lanes open for the crescent skiff. Cross the same islands two completely different ways,
gather six amber lamp-oil cans, and carry them to the five lighthouses — tying the harbour light
at Moonwake Village, the reef light by the wreck, the ring-reef light at Mirror Lagoon, the high
tower, and the wind-bent Tidecape light — while fourteen lost shells hide along the way.

Runs fully offline in a desktop browser from static files: plain HTML canvas and ES modules, no
build step, no network requests, no library. Every illustration, map, sound and melody is drawn or
synthesised by the game's own code.

![low-tide causeway](screenshots/1-tidebound-causeway.jpg)
![high-tide skiff on the sea lanes](screenshots/2-high-tide-skiff.jpg)
![all five beacons burning at High Tower](screenshots/3-five-beacons.jpg)
![the full archipelago atlas](screenshots/4-archipelago-atlas.jpg)

## The world

- **Three regions** — Moonwake Village (渔村) in the southwest, Shipwreck Bay (沉船湾) in the
  north-west, and High Tower Isle (高塔岛) plus Tidecape in the east/south-east.
- **One living tide** — the elevation field (480 × 320) paints sea, wet sand, shoal and foam every
  time the moon moves. Causeway ridges are carved to sit in the intertidal band and sea lanes are
  dredged into deep channels, so the map itself really changes.
- **Two route networks** — amber dashed low-tide causeways (`LOW_ROUTES`) marked by cloth stakes,
  and cyan dotted high-tide lanes (`HIGH_ROUTES`) marked by blinking buoys. Both appear on the
  world, on the minimap chart and on the full atlas.
- **Landmarks** — the stopped tide clock (停摆潮汐钟), the sea-breeze mill, the broken-mast wreck,
  the Mirror Lagoon ring reef, the tide-watch ruin and the cape standing stones, all labelled in
  the world and on the chart.
- **The task** — five lighthouses need lamp oil. Oil cans glow amber beside village, wreck, reef,
  lagoon, tower and cape paths; walk over one to carry it, then press `F` at an unlit lighthouse
  to pour the oil and light its sweeping beam.
- **Shells** — fourteen shells are scattered across dry land and low-tide sandbars; the ledger
  tracks them alongside the distance walked and sailed.
- **A curio-hunter's world** — drifting cloud shadows, animated sea sparkle and foam contours,
  gulls, stove smoke, turning mill sails, a rotating moon dial, procedural WebAudio music box
  waltz and surf, and a full-screen atlas (`Tab`) with ledger, route legend and satchel.

## Controls

| Action | Input |
| --- | --- |
| Walk / sail | `W A S D` or arrow keys |
| Sprint on foot | `Shift` |
| Interact: light a beacon, board / land the skiff | `F` |
| Change the tide | Drag the **moon** on the right-hand tide dial (or scroll over it) |
| Open / close the full atlas | `Tab` or `Q` |
| Pause / resume | `P` or `Esc` |
| Toggle sound | `M` |
| Begin / continue / restart | `Enter`, `Space` or click |

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or serve the static files directly, for example `python -m http.server 8123` inside `game/`.

Screenshot poses are reproducible in the browser: `?shot=causeway`, `?shot=high`,
`?shot=light`, `?shot=atlas`.

To hand the entry in (Node 22.18+):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Source layout

| File | Job |
| --- | --- |
| `game/index.html` | Page shell, canvas and styling |
| `game/src/config.js` | World size, tide constants, islands, beacons, routes, shells, screenshot poses |
| `game/src/terrain.js` | Elevation field, causeway/channel carving, painted terrain, foam contours |
| `game/src/world.js` | Entities, prop placement, progress state, save/restore, screenshot poses |
| `game/src/player.js` | Courier walking/wading, crescent skiff sailing, particles, interaction rules |
| `game/src/render.js` | World painter: terrain, sea texture, shoreline foam, charted routes, y-sorted scene |
| `game/src/sprites.js` | Vector-painted cottages, mill, clock, trees, wreck, ruin, lighthouses, characters |
| `game/src/hud.js` | Objective ledger, moon/tide dial, minimap chart, full atlas, title and ending cards |
| `game/src/audio.js` | Procedural WebAudio music box waltz and sound effects |
| `game/src/input.js` | Keyboard edge-triggered input |
| `game/src/shots.js` | Deterministic screenshot pose staging |
| `game/src/main.js` | Boot, game loop, tide dragging, interactions, saving |
| `tools/validate-map.mjs` | Headless check that both route networks and all pickups are reachable |

## Licence

MIT — see `LICENSE`.
