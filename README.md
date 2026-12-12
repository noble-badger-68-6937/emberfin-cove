# Emberfin Cove

An original sunset fishing game for make.fun's "Make the best fishing
game" bounty ($100 shared by the top 50). It runs in a desktop browser
from static files with no network request: open `game/index.html` through
any static server (`node serve.ts`, then http://localhost:8080).

## The game

You are the angler on the pier at Emberfin Cove. Charge a cast into the
shallows, mid-water or the deep, watch a fish circle the bobber, hook it
the instant the **!** flashes, then ride the **tension meter** — hold to
reel, release while the fish surges — until it lands in the basket.
Every catch is counted in the HUD, weighed, valued, and written into the
species log. Sell the basket at the tackle shop, upgrade rod, bait and
line, unlock the Coral Reef Shallows and the Moonlit Pier, and beat the
320-coin day goal before dusk ends the day at 20:00.

- **8 original species** — Ember Minnow to the Legendary Golden
  Emberfin, each with its own colours, depth, fight and price per kilo.
- **3 fishing spots** with their own skies, water and species mix.
- **Tackle shop** — rods calm the tension, bait shifts rarity, braided
  and moon-silk lines survive tension spikes.
- **Catch log** — counts, personal-best weights, silhouettes of the
  species still out there.
- All art and sound are generated in code (canvas + WebAudio): waves,
  cast whoosh, bite plip, reel clicks, catch fanfare. No assets, no
  libraries, no network.

## Controls

- **Hold SPACE / mouse** — charge the cast, release to throw; hold to
  reel during a fight, release to rest the line.
- **Mouse / ← →** — aim the cast (farther = deeper, rarer water).
- **SPACE / click** on the **!** — hook the bite.
- **B** tackle shop · **L** catch log · **S** sell basket ·
  **1–3** travel between spots · **P** pause · **M** mute · **R** restart day.

## Layout

- `main.ts` — hand-in program: copies `game/` + `screenshots/` to
  `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json`.
- `vendor/makefun-game.ts` — kit library, copied unchanged.
- `game/index.html` + `game/src/` — the game: `config.js` (species,
  spots, shop data), `world.js` (cast/bite/tension simulation),
  `render.js` (painted cove, HUD, shop/log panels), `audio.js`
  (synthesized sound), `shots.js` (screenshot scenes + self-test),
  `main.js` (loop and input).
- `screenshots/` — four 1280×720 renders of the game's own code.
- `serve.ts` — local static server from the kit.
- `?selftest=1` runs a headless play-through (cast → hook → reel →
  counted catch → sell → buy → travel → day end) and reports in the
  page title.
