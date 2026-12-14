# AI-powered workflow story: SkyFlick

How an AI coding agent and JetBrains tooling built a booth-ready game in one focused session.

## The workflow

1. **Rules into a spec.** The agent read the official rules and the Category 3 "Submission Specifics" and turned every judging line into a requirement. Examples: "playable loop start → play → score screen", "resets cleanly between players", "responsive during sustained use", "local leaderboard without Wi-Fi is a massive plus" and "original names, artwork, assets".
2. **Testable architecture first.** The key design decision was to make the whole game a pure state machine (`src/core/game.js`) that receives timestamps instead of reading the clock. That let the AI write and run 28 tests, including a 150-player soak simulation, without a browser.
3. **Balancing with simulation.** An autoplayer (`src/core/bot.js`) at three skill levels ran 40 games each. The first balance pass had a decent player scoring about 20,000, with flick combos dominating. The combo cap went from x3 to x2 and the rank thresholds were rescaled. Now a decent player scores about 12,000 and an excellent one about 15,000, which spreads fans across the five rank titles.
4. **IntelliJ IDEA as the quality gate.** The project is a full IntelliJ project (`.idea/` is committed) with run configurations, a custom inspection profile, code style and a dictionary. IntelliJ's inspection engine runs headlessly through `scripts/jetbrains-inspect.sh`. The first pass found 24 items, all fixed or whitelisted, and the result is now 0 problems.
5. **A real browser smoke test caught what unit tests could not.** A headless Chrome run played a full session from attract through saved screen, then checked the second-screen board, the service worker registration and soak mode. Its first run showed a **blank canvas**: an escaped `<\/script>` closing tag in the HTML meant the module never ran. Bisecting test pages pinned it down in minutes. The fix now has a regression test in `test/assets.test.js`.

## What AI changed

| Without AI | With AI |
|---|---|
| Manual playtesting to find bugs | 150 simulated players per test run, in under 1 s |
| Guessing at score balance | Data-driven tuning from bot runs at 3 skill levels |
| "It works on my machine" | Headless browser end-to-end smoke test plus IDE inspections in CI style |

## Numbers

- 28 automated tests and 0 IntelliJ inspection problems
- 0 runtime dependencies and 0 external network requests (works offline at the booth)
- About 60 s per run and about 1.5 minutes from tap to initials on the board
