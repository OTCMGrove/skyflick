# SkyFlick: a booth-ready aim and reaction game

**Cloud9 x JetBrains "Sky's The Limit" Hackathon 2026, Category 3 (Event Mini Game)**

▶ **Play it now:** https://otcmgrove.github.io/skyflick/  ·  📺 **Second-monitor leaderboard:** https://otcmgrove.github.io/skyflick/leaderboard.html

SkyFlick is a 60-second arcade game built for a line of fans at a Cloud9 booth. One run tests three real competitive-gaming skills back to back:

| Stage | Skill | What you do | Time |
|---|---|---|---|
| 1 · REFLEX | Reaction time | Click the instant the sky flashes (5 trials, early clicks punished) | ~10 s |
| 2 · FLICK | Flick aim | Snap to orbs that shrink and expire faster the better you do; combos up to x2 | 25 s |
| 3 · TRACK | Tracking aim | Keep your cursor on an orb that drifts faster and faster | 15 s |

At the end the player gets a score, a rank title, a skill breakdown (average and best reaction in ms, flick accuracy and best streak, time on target), and how they compare with everyone else who played today. Then they tap their initials onto the board.

| Attract screen | Flick stage (soak-test bot playing) |
|---|---|
| ![Attract](docs/screenshots/attract.png) | ![Flick](docs/screenshots/flick.png) |
| **Initials pad (mouse/touch only)** | **Second-monitor live leaderboard** |
| ![Initials](docs/screenshots/initials.png) | ![Leaderboard](docs/screenshots/leaderboard.png) |

## Why it works at a booth

The category asks for a game that is fast, works with no tutorial, and is **booth-ready**: it resets cleanly between players and stays responsive over a long day. Every booth feature below is covered by an automated test.

- **Under 3 minutes, start to finish.** About 60 s of play plus results and initials. Mouse-only or touch-only, with keyboard optional.
- **A fair daily seed.** Every player on a given day faces the exact same orb positions, flash delays and tracking path. The leaderboard compares skill, not luck, and fans can talk strategy in line ("the 3rd orb is top-left!"). The pattern changes at midnight.
- **A local live leaderboard on a second monitor, with no Wi-Fi.** Open `leaderboard.html` in a second window of the same browser and drag it to the second screen. It updates the instant a score is saved (BroadcastChannel plus the storage event). It shows today's top 10, the all-time top 5, and the fastest reaction, best accuracy and longest streak of the day.
- **Works offline.** A service worker precaches everything after one online load. There are no external fonts, images, sounds, analytics or CDNs: all art is drawn on a canvas in code and all sound is synthesized with Web Audio.
- **Walk-away safe.** If a player leaves on the results or initials screen, the score auto-saves as `???` after 20 s and the game returns to its attract screen for the next fan.
- **Initials pad for mouse or touch, with a profanity filter.** It works on kiosks with no keyboard and blocks offensive three-letter combinations.
- **Anti-cheat on reflex.** A click less than 100 ms after the flash counts as a guess, because humans cannot react that fast, and so does any click before the flash. Frame-time clamping means a stalled tab cannot inflate tracking time.
- **Staff panel** (`Ctrl+Shift+S`): open the leaderboard window, go fullscreen, mute, **export all scores to CSV** (for giveaways and prize draws), and clear today's board or all scores.
- **Built-in soak test** (`?soak=1`): a bot plays back-to-back sessions forever and shows the session count, FPS and heap size, so staff can check booth hardware before doors open. Soak scores go to a throwaway in-memory board and never touch the real leaderboard.
- **The screen stays awake.** It uses the Screen Wake Lock API where the browser supports it.

## Run it

It needs no build step and no dependencies.

```bash
git clone https://github.com/OTCMGrove/skyflick && cd skyflick
npm test          # 28 tests, Node 20+ built-in test runner (no installs)
npm start         # serves on http://localhost:8080 (python3 http.server); any static server works
```

To set up a booth:
1. Open the game in Chrome or Edge and press **F11** or use the staff panel's Fullscreen button.
2. Press `Ctrl+Shift+S`, choose **Open leaderboard window**, and drag that window to the second monitor.
3. Optionally run `?soak=1` for a few minutes to check the hardware, then reload without it.

## How it's built

```
src/core/   pure game logic, no DOM and no clock: fully unit-testable
  game.js        state machine: attract → brief → reflex → flick → track → results → initials → saved → attract
  scoring.js     reaction / flick / tracking scoring, combos, rank titles
  leaderboard.js offline leaderboard: ranking, daily filter, bounded storage, percentile, CSV export, profanity filter
  rng.js         deterministic PRNG and the daily seed
  initials.js    mouse-only initials pad layout and hit-testing
  bot.js         autoplayer used by the soak test (in-browser and in CI)
src/ui/     canvas renderer (fixed 1600×900 world scaled to any screen), input, Web Audio sound, second-screen board
test/       node:test suites, including a 150-session soak simulation
```

The core never reads the clock or the DOM. The UI passes in timestamps, so CI can simulate **150 back-to-back players at 60 fps** in under a second. The simulation checks that every session finishes, that the game returns to a clean attract state each time, that effects stay bounded, that every run is saved, and that a typical player lands in the middle ranks.

## JetBrains tools used

- **IntelliJ IDEA (2025.2.5)** is the project's IDE setup. The committed [`.idea/`](.idea) folder holds the project model, run configurations (**All tests (npm test)** and **Serve locally (npm start)**), a custom **SkyFlick inspection profile**, the code style and a project dictionary.
- **IntelliJ IDEA's inspection engine is the quality gate.** [`scripts/jetbrains-inspect.sh`](scripts/jetbrains-inspect.sh) runs the SkyFlick profile headlessly with `bin/inspect.sh`: HTML targets and attributes, script tags, JSON compliance and spelling. The current result is **0 problems**. The first run flagged 24 items, which were fixed or added to the project dictionary.

See [AI_SHOWCASE.md](AI_SHOWCASE.md) for the full AI-assisted workflow story.

## Original work and trademarks

All code, art (procedural canvas drawing) and sound (synthesized) are original to this project. SkyFlick takes general inspiration from aim trainers but uses no names, artwork, assets or presentation from any Riot Games title. "Cloud9" and "JetBrains" are trademarks of their owners and are used only to name the hackathon and the booth this game was designed for. This project is not endorsed by Cloud9, JetBrains or Riot Games. It uses no GRID data.

## License

[MIT](LICENSE) © 2026 Perpetual Grove Software Engineering and Research (OTCMGrove)
