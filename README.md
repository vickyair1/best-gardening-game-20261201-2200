[![best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/vickyair1/best-gardening-game-20261201-2200/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/vickyair1/best-gardening-game-20261201-2200/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)

# SUNLOAM — a year in the garden

A complete, original gardening game that runs offline in desktop Chrome from its own files. An entry for [make.fun's "Make the best gardening game" bounty](https://make.fun/c/best-gardening-game-20261201-2200).

You keep four raised beds through one 28-day year — four seasons of seven days each. Plant six crops on six different schedules, keep their soil watered and fed, guard them from aphids and crows, fill market orders, and turn one small garden into a fortune before the year-end report grades you S to D.

## What is in the game

- **Beds with crops at every stage**: 24 plots of tomatoes, carrots, pumpkins, sunflowers, berries and wheat, each drawn recognisably as seed, sprout, young, mature and ripe (gold ring) — plus wilting and withered states. Soil darkens as it drinks, so moisture reads at a glance.
- **The watering can in hand**: your gardener strolls to the selected plot and always carries the can; watering tilts it and throws a visible spray. The can holds a few waters and refills free at the well.
- **Seed and harvest inventory on screen**: the right-hand panel always shows every crop's seeds in the pouch, harvest in the basket, and today's selling price. One click chooses seeds, `+1` buys one, Sell all banks the basket.
- **The season calendar on screen**: all four seasons by seven days, today ringed, with today's weather and tomorrow's forecast — rain waters every bed for free, frost bites tender crops, storms wash soil thin.
- **A real planting choice**: each crop loves some seasons and sulks in others, drinks its own amount, tires the soil by its own amount, and sells on its own schedule. Water and fertility carry between days; compost restores tired soil and rich soil can give double bumper harvests.
- **Depth**: drifting market prices with trend arrows and season-love markers in the inventory, "N ripe" badges so you know what to pick, timed market orders with a progress bar and bonuses, aphid outbreaks that spread plot to plot, crows that steal crops left ripe too long, and four upgrades — bigger can, dawn sprinklers, scarecrow, and a glasshouse bed that ignores season and frost.
- **A complete loop**: title screen with a demo gardener, a day-one hint ribbon that teaches plant → water → harvest → sell, 80-second days with a sun track, morning reports, pause, help, a year-end report card with a grade ladder to S, and endless following years that keep your coins and upgrades. Best year is remembered between visits.
- **Feel and sound**: growth you can watch (stage pops, ripe glow and sparkles, a soft chime when a crop turns ripe), wet-soil sheen and splash rings from the can, harvest bursts, coins that fly to the counter when you sell, floating yield text, marigolds along every bed, a bee working the spring and summer beds, seasonal weather effects, butterflies and falling leaves — and synthesised WebAudio sound with no audio files. **M** mutes.
- **Deterministic screenshot scenes**: open with `?shot=garden|title|autumn|yearend&seed=7` to replay a fixed scene frame for frame.

## Play it

Serve `game/` with any static server and open `index.html` — no install, no network. With Node: `node serve.ts`, then http://localhost:8080.

Move with the arrow keys or W/A/D, or click a plot. Tools: **1** seeds, **2** water, **3** harvest, **4** compost, **5** spray; **Space** uses the tool. **Q/E** choose seeds, **B** buys a seed, **R** refills the can, **S** sells the basket, **N** ends the day, **P** pauses, **H** opens help, **Shift+1–4** buys upgrades.

## Files

- `main.ts` — the handover program; `vendor/makefun-game.ts` is the kit's file, unchanged.
- `game/` — the playable game as static files: `index.html`, `src/config.js` (layout, timing, palette), `src/crops.js` (the six-crop catalogue and weather), `src/random.js` (seeded RNG), `src/world.js` (garden rules: soil, growth, pests, market, orders, upgrades, the year), `src/render.js` (beds, crops, gardener, calendar and inventory panels, screens), `src/input.js` (keyboard and mouse), `src/audio.js` (WebAudio synth), `src/shots.js` (deterministic screenshot scenes), `src/main.js` (loop and screens).
- `screenshots/` — four real renders of the game: a lush mid-Summer garden, the title, an Autumn pumpkin harvest, and the year-end report.
