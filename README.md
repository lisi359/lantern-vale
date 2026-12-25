# lantern-vale

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/lisi359/lantern-vale/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/lisi359/lantern-vale/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**First Light in 90 seconds. Ride anywhere. Wake the seven sky-beacons — every one turns the sky toward dawn.**

**Skyring Courier** — a complete rebuild for [Make the best open world game on make.fun](https://make.fun/bounty/best-open-world-game-20261224-0000). The old top-down Lantern Vale was thrown away; this is a third-person open-world ride under a colossal tilted ring.

You are the courier of the vale: Mira's first parcel is already aboard — choose your own route across salt flats, canyon narrows, a glass lake, crystal fields, dune sea and farmland, and deliver it (E at the tower) to light Saltport Beacon inside 90 seconds. After each beacon, the next parcel waits in a town for pickup. Each lit beacon throws a beam to the Skyring, burns its own segment of the ring in its hue, and visibly brightens the whole vale — sky, sun, ground and windows — from dusk to full dawn. The glowing light road is only a suggestion — cutting across country, boosting the narrows or gliding over the lake is faster if you can hold the line.

## The world
- Seven beacon towers with keepers, six lived-in towns: 31 villagers wander their streets with lanterns, talk (E) for the fast line and the vale's story
- Ride, boost, glide on unfolding wings, or hop off and walk with a lantern
- Terrain that fights back: lake salt and dunes eat speed, canyons reward nerve
- Sky shards off the road refill boost energy; compass, minimap and a full route map (M)
- Synthesized hover hum, wind and beacon chimes — no audio files, no network

## Controls
- **W / S** — ride / brake · **A / D** — steer
- **Shift** — boost · **Space** — glide (at speed)
- **F** — walk / ride · **E** — pick up / deliver / talk / advance dialogue · **M** — map · **P** — pause · **R** — restart
- **Touch** — on-screen steer / ride / boost / glide / deliver / map buttons on phones and tablets
- Any dark beacon accepts a parcel: the marker suggests a route, the vale never forces one
- No installs, no network: serve `game/` statically and open it in any modern browser.

## Source layout
`game/src/world.js` places and data · `projection.js` chase camera ·
`scenery.js` sky, ground, towns and towers · `hero.js` courier and bike ·
`hud.js` quest, compass, maps and story dialogue · `audio.js` synthesized sound ·
`main.js` riding, gliding and the parcel quest.
