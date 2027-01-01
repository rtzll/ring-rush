# Ring Rush

[Play Ring Rush](https://ring-rush.christianrotzoll.com/) · Pump the water, tilt the tank and catch all ten rings. Try **N** for night mode.

[![The last four rings land in night mode and the toy lights up with “All caught!”](docs/demo.gif)](docs/demo.mp4)

[Watch with sound · 10 seconds](docs/demo.mp4)

To play offline, [download Ring Rush.html](https://github.com/rtzll/ring-rush/raw/refs/heads/main/Ring%20Rush.html) and open it in a browser with gzip support through `DecompressionStream`. The file includes Three.js, both fonts, their licenses, the pump sample and all sound effects.

The full 3D view uses WebGL 2. If the browser blocks it, the game automatically draws the toy with Canvas 2D. Reflections and lighting are simpler. The ring physics, controls, sound, scoring and night mode work in both views.

Land all ten rings on either peg. Tap the two pumps or use A and D. Hold for repeat bursts, and let the rings sink between bursts. Drag sideways or use the arrow keys to steer. Catch rings less than 1.6 seconds apart to build a streak. R restarts the round. The clock starts on the first pump, and the best time is stored locally when browser storage is available.

After the final catch, the tank turns forward to display your time, personal best, and any streak of two or more rings. Click either replay button on the case, or press A, D, or R to reset. The next pump starts the clock.

## Explore the toy

- Click the moon or press **N** for night mode. The game remembers the lighting you chose.
- Drag the red lid to turn the case and see the back. You can also Shift-drag anywhere on the tank or press **S** for a spin.
- Tap the glass to send ripples through the water. Use **Space** to pump both sides together.

## On a phone

Hold either pump with a thumb, or press both together. Each thumb works independently. Hold your phone at a comfortable angle and tap **Enable tilt**. Allow motion access if prompted. The first reading sets the center, with a small dead zone to filter hand tremor. Turning the screen recalibrates steering. To recenter manually, toggle tilt off and on. Readings are processed locally and never stored.

For sensor access, serve the standalone HTML from an HTTPS origin and open it directly in the phone browser. The development server below is local to the computer. If the browser blocks sensor access, use drag steering. See [MDN on orientation permissions](https://developer.mozilla.org/en-US/docs/Web/API/DeviceOrientationEvent/requestPermission_static).

## Development

- `just setup` (or `bun install --frozen-lockfile`) installs the locked dependencies.
- `just run` (or `bun run dev`) serves the game at http://127.0.0.1:5178/ and rebuilds on refresh.
- `bun run typecheck` checks the game, build and tests with strict TypeScript.
- `bun test` runs the fast unit tests. `bun run test` also runs 500 [Tear](https://github.com/anomalyco/tear) sequences of 30 actions each. The model checks keyboard and pointer holds across focus changes, modifier keys, cancellations and resets. Use `bun run test:controls` to run it separately.
- `bun run test` also plays 50 generated sessions of whole rounds through the physics with a seeded random source, uneven frame times and resets, and checks the tank, score and pegs after every frame. Use `bun run test:round` to run it separately.
- With [just](https://github.com/casey/just), `just check` runs what CI runs: format check, type-aware lint, types, build and tests with fixed seeds. `just fmt` formats, `just dry-run` builds and checks the deployment without publishing, and `just stress` runs thousands of sequences from seed 42 (`just stress 7` picks another). A failure prints a command that replays it.
- `bun run build` writes **Ring Rush.html** and **dist/index.html**. Both contain the same JavaScript, audio and fonts. The downloadable file unpacks its embedded gzip stream locally. Serve the web build from `dist/` with HTTP compression so the browser can decode it directly.
- The web build includes the favicon and [social card](docs/social.jpg). To host it elsewhere, set `SITE_URL` to the final HTTPS base URL when running `bun run build`. This updates the canonical URL and both preview URLs.
- To compare them, run `bun run dev` and visit `/` for the web build or `/offline` for the last packed file. Try holding Space, tabbing to a button, then releasing Space. Both pumps should stop. On a phone, hold both pumps and lift one thumb. Only the other pump should keep firing.

The checked-in WOFF2 files are subsets of Titan One and Google Sans. Run `uv run --locked --script fonts/subset.py` after changing fonts or adding characters outside the existing sets, then rebuild. Python is only needed for regenerating fonts. The build embeds the original licenses.

## Deployment

On each push to `main`, Cloudflare Workers Builds runs `bun run build` and `bun run deploy` to publish `dist/` to [the live game](https://ring-rush.christianrotzoll.com/). GitHub Actions runs checks independently.

## How it works

The game uses a shallow 3D tank with damped motion, short-lived jet currents, soft collisions, and a small centering force near each peg to make catches easier.

The water surface uses a damped wave equation across the width of the tank. Ring orientation changes drag, and hitting the surface adds a wave. Enabling reduced motion in the operating system turns off the extra case movement, sparkles, ripples and brief slowdown on catches.

The acrylic shader samples the image behind the tank to bend light at the edges and around moving pressure waves. The glowing particles, shifting caustics and light on the tabletop use the same time and jet signals as the water.

The trailer uses scripted pump and tilt inputs with the same physics. The camera follows the rings, the results appear a little earlier and the music follows the catches.

## Credits and license

[MIT](LICENSE). [Three.js](docs/three.LICENSE) powers the 3D scene. [Titan One](fonts/RushDisplay.LICENSE) and [Google Sans](fonts/RushInterface.LICENSE) are subset and renamed under the SIL Open Font License.

The plastic pump sound in `src/pump.wav` is a trimmed, level-adjusted Sound effect. Shorter pitched versions play when rings collide and settle.
