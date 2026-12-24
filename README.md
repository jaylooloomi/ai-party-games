<h1 align="center">AI Party Games 🎮</h1>

Select **English** or **繁體中文** at the top of the lobby or any game. Each browser remembers its own choice. Players can use different menus in the same room. Player submissions stay in their original language.

<p align="center"><b>Same image, different prompts. Describe a reference, draw clues, pitch a disaster plan, or race to craft a target.</b></p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="license MIT"></a>
  <a href="package.json"><img src="https://img.shields.io/badge/version-1.1.0-informational" alt="version 1.1.0"></a>
  <img src="https://img.shields.io/badge/platform-desktop%20%7C%20mobile%20browser-lightgrey" alt="platform desktop | mobile browser">
  <img src="https://img.shields.io/badge/Node.js-22%20%7C%2024-339933" alt="Node.js 22 | 24">
  <a href="https://github.com/jaylooloomi/ai-party-games/actions/workflows/test.yml"><img src="https://github.com/jaylooloomi/ai-party-games/actions/workflows/test.yml/badge.svg?branch=main" alt="Test status"></a>
  <a href="README.zh-TW.md"><img src="https://img.shields.io/badge/lang-%E7%B9%81%E9%AB%94%E4%B8%AD%E6%96%87-green" alt="lang 繁體中文"></a>
</p>

<p align="center"><a href="https://jaylooloomi.github.io/ai-party-games/"><b>Explore the interactive lobby</b></a> · <a href="https://cdn.jsdelivr.net/gh/jaylooloomi/ai-party-games@main/docs/media/ai-party-games-intro.mp4"><b>Watch intro video (HD + music)</b></a> · <a href="#install">Host a game</a></p>

<p align="center"><a href="https://cdn.jsdelivr.net/gh/jaylooloomi/ai-party-games@main/docs/media/ai-party-games-intro.mp4"><img src="docs/media/ai-party-games-demo.gif" width="100%" alt="AI Party Games animated overview showing the four Skybound games, QR room join, multiplayer rounds and trophy podium"></a></p>

<p align="center"><sub>Click the preview above or open <a href="https://cdn.jsdelivr.net/gh/jaylooloomi/ai-party-games@main/docs/media/ai-party-games-intro.mp4"><b>docs/media/ai-party-games-intro.mp4</b></a> for the full 1280×720 intro video with the original 6/8 Skybound soundtrack.</sub></p>

<p align="center"><a href="https://jaylooloomi.github.io/ai-party-games/"><img src="docs/screenshots/en/skybound-lobby.webp" width="100%" alt="Explore the sky islands lobby with four illustrated game cards"></a></p>

Pick a game in the sky islands lobby, enter a nickname and choose **Create room**. Friends can scan the QR code in the waiting room. Host from a LAN address that phones can reach, such as `http://192.168.1.20:3000`, substituting your computer’s IP. The demo room below has closed.

Use the speaker in the upper right to switch **Music** and **Sound effects** on separately. Both start muted. Your browser saves the settings and may require a tap to resume playback after navigation. Enable reduced motion on your device to turn off particles, transitions and confetti.

<p align="center"><img src="docs/screenshots/en/skybound-mobile.webp" width="23.5%" alt="Phone lobby"> &nbsp; <img src="docs/screenshots/en/skybound-waiting.webp" width="73.5%" alt="Host waiting room with three players and QR code"></p>

## Use cases

AI Party Games is a Node.js server that hosts short party games in a browser. The host opens one screen, players join from their phones by scanning a QR code, and everyone plays the same round.

- **Icebreakers and team games.** Four games with short rounds, and solo practice modes for when a group is small.
- **Prompt-writing exercises.** Image Duel asks players to describe a fixed reference image. Scoring checks ten visible features in the text, so the feedback is about the words.
- **Discussion-led sessions.** AI Disaster Press Conference asks players to pitch a response and spot a planted draft. It runs without a model.

## Games and results

Image Duel ranks players by total points and honors tied winners. Only Teammates Know shows a shared score. AI Disaster Press lists standings for scored games. Craft Relay compares how many steps each team took to finish. The event timeline stays open below each game.

<p align="center"><img src="docs/screenshots/en/skybound-victory.webp" width="73.5%" alt="Image Duel trophy and full leaderboard"> &nbsp; <img src="docs/screenshots/en/skybound-podium.webp" width="23.5%" alt="Final standings on a phone"></p>

<p align="center"><img src="docs/screenshots/en/skybound-duel.webp" width="49%" alt="Image Duel live prompt round"> &nbsp; <img src="docs/screenshots/en/skybound-teammates.webp" width="49%" alt="Only Teammates Know drawing and guessing"></p>

<p align="center"><img src="docs/screenshots/en/skybound-press.webp" width="49%" alt="AI Disaster Press anonymous plans"> &nbsp; <img src="docs/screenshots/en/skybound-craft.webp" width="49%" alt="Craft Relay team crafting race"></p>

[Landscape phone layout](docs/screenshots/en/skybound-landscape.webp) · [Artwork and image prompts](docs/skybound-art.md)

## Install

Requires Node.js 22 or 24. The CI workflow tests both versions.

```bash
git clone https://github.com/jaylooloomi/ai-party-games.git
cd ai-party-games
npm ci --ignore-scripts
npm start
# open http://localhost:3000 on the host machine
```

The server listens on port 3000 by default. Set `PORT` to change it. A `Dockerfile` is included (base image `node:22-alpine`); I have not built or run it as part of this README update.

### Optional Antigravity images on a Windows host

All four games work after the basic install. By default, `npm start` uses bundled reference pictures and prompt scoring. No account or key is required. The npm packages do not install Antigravity. Players only need a browser.

1. Follow [Google’s CLI installation guide](https://antigravity.google/docs/getting-started/?app=antigravity&tab=cli) to install **Antigravity CLI** at the default Windows path `%LOCALAPPDATA%\agy\bin\agy.exe`. Check for the CLI even if you already have the IDE.
2. Open a new PowerShell window as the Windows user who will host the game. From the repository root, complete the initial setup and browser sign-in.

```powershell
agy --version
agy login
npm.cmd run check:agy
```

The check verifies the executable, required flags and login without generating an image. If PowerShell cannot find `agy`, reopen it or run `& "$env:LOCALAPPDATA\agy\bin\agy.exe" login`. The account still needs image access and quota. This integration uses the CLI session, without a project API key.

3. **Startup does not generate reference images by default.** The server uses cached images or bundled photos. Player images use only matched features from a fixed vocabulary. Players see the original text at reveal. Use a trusted LAN. Choose one launch mode.

```powershell
# Start or restart the background server on port 3100 with Antigravity
powershell.exe -NoProfile -File .\tools\start-live.ps1
```

To test on port 3100 without signing in, use this command instead.

```powershell
powershell.exe -NoProfile -File .\tools\start-live.ps1 -NoImages
```

To stop the background service, run the following command. The script refuses to stop a process unless the port owner, launch path and `live.pid` match. Verify and stop any older, unmarked instance manually before switching to this script.

```powershell
powershell.exe -NoProfile -File .\tools\start-live.ps1 -Stop
```

For foreground use, set `$env:PC_IMAGE_PROVIDER = 'agy'` and run `npm.cmd start` in the same PowerShell window (port 3000 by default). Stop with Ctrl+C and unset with `Remove-Item Env:PC_IMAGE_PROVIDER`. Image failures fall back to prompt scoring. The other games’ AI and vision judging have separate settings.

### Image generation budget

Run `npm run quota` in the repository root to see today's local attempts, limit and cooldown. This command does not contact Antigravity or report the account balance. There is no additional local cap by default.

| Action | Command |
| --- | --- |
| Set a daily limit, for example 10 attempts | `npm run quota -- --limit 10` |
| Pause new requests | `npm run quota -- --limit 0` |
| Remove the local cap without clearing usage | `npm run quota -- --unlimited` |

All rooms share the cap. Changes apply to new calls without interrupting active ones. Each attempt counts just before the CLI runs, including failed attempts. Bots, unmatched prompts, cache hits and requests cancelled while queued do not count. Usage resets at midnight on the host. If Antigravity reports an exhausted quota, a separate cooldown lasts until the reported retry time or one hour if unspecified. Prompt scoring continues.

Usage, settings and cooldowns survive restarts in `.agy-quota/usage.json`. To use a different directory, set `PC_AGY_QUOTA_DIR` for both the CLI and server. To fill missing reference images, pass `-WarmScenes` to the live script or set `PC_AGY_WARM_SCENES=1` for a foreground server. **This uses the same budget as player images and can make up to five calls.**

### Resume after a restart

Keep the original tab open and restart on the same host and port. The server restores unexpired rooms. Deadlines include downtime. If image generation was interrupted, completed images are preserved and prompt scoring finishes the round without resubmitting it. Unsent drafts are not saved on the server.

Rooms are stored under `.room-state/<port>/`. **These unencrypted files include seat tokens, names, submissions and images. Keep them private.** Idle rooms expire after one hour. If the server is stopped, expired snapshots are removed at the next launch. Set `PC_ROOM_DIR` to a private directory for one process only, or to `off` for memory-only play. Mount a writable volume at `/app/.room-state` to retain rooms when replacing a container.

## Usage

1. **Host.** Open the site on the host machine, enter a nickname, and create a room.
2. **Players.** Phones must reach the host's network address, not `localhost`. Open the host's LAN address (for example `http://192.168.x.x:3000`) on the host and let players scan the QR code from there. A QR code generated from `localhost` only works for testing on the same machine.
3. **Start.** Players scan the QR code and enter a nickname. The host picks one of the four games and starts it; everyone moves to that game together.

Other useful environment variables (see `server.js` and [docs/festival-host.md](docs/festival-host.md)):

| Variable | Purpose |
| --- | --- |
| `PROMPT_SECONDS` | Time limit for a prompt round (default 90). |
| `MAX_ROOMS` | Maximum Image Duel rooms (default 30). |
| `PC_IMAGE_PROVIDER=agy` | Opt in to local Antigravity image generation. Off by default. |

## Field-tested

Only results that are recorded in this repository are listed here.

- **Automated tests.** `npm test` passed 95 of 95 tests locally on 2026-12-20, including process restarts, CLI argument checks, daily image limits and provider cooldowns. Image providers were mocked.
- **Phone-sized browser run.** `tools/party-e2e` drives two 390 px phone browsers through all three new games to completion. It records 82 checks that pass, run twice ([docs/party-gallery/README.md](docs/party-gallery/README.md)).
- **Responsive layouts.** All four games passed 232 layout checks per engine in Chromium and WebKit across 11 viewport sizes. See [how to run the checks](tools/party-e2e/README.md).
- **Local image generation timing.** A single Antigravity image took 49 seconds in one local run. Two images in a two-player round both finished within 37 seconds in another run ([docs/festival-host.md](docs/festival-host.md)).

Not yet verified: a full game round with real image generation for every player, a real AI model in the party games, real-device touch testing beyond the emulated phone sizes, and real network interruptions. See [Limitations](#limitations).

## Why

- **Scoring is transparent.** Image Duel counts ten visible features in the prompt text. Nothing is hidden inside a vision model, so a player can see exactly which words earned points.
- **Image generation is off by default.** When enabled, Antigravity receives only matching game features for player images.
- **It runs on a laptop.** There is no database and no build step. `npm ci` and `npm start` are the whole setup.

## How it works

1. The host's browser creates a room on the Node.js server. The server issues a room code and a QR code that points to the server's address.
2. Players join from their phones with a nickname. Each player receives a token that is stored in the tab's `sessionStorage`, so a refresh keeps their seat.
3. The host chooses a game. The server holds the game state and sends each client only the view that client is allowed to see.
4. Image Duel scores the submitted prompt against the features for the current reference. Other games use their own rules; each has a page under `docs/party-gallery/`.

## Works well with

- A laptop or mini PC on the same Wi-Fi as the players' phones.
- A projector or TV for the host screen, with phones as the controllers.
- Optional: [Antigravity CLI](docs/festival-host.md) for local image generation. It stays off unless `PC_IMAGE_PROVIDER=agy` is set.

## Compatibility

- **Node.js:** 22 and 24 in CI (`.github/workflows/test.yml`). `package.json` declares `>=18`, but only 22 and 24 are tested.
- **Browsers:** Desktop and mobile browsers. Mobile layouts were tested at 390 px and 420 px CSS widths.
- **Operating system:** Development and the local Antigravity path were exercised on Windows. CI runs on Ubuntu.
- **Network:** Plain HTTP on a local network works. Some browsers block automatic clipboard copy over plain HTTP, so the page shows a link that can be copied by hand.

## What's in the box

| Path | Contents |
| --- | --- |
| `server.js` | HTTP server, room handling, and the Image Duel flow. |
| `lib/` | Game logic, scoring, scene data, and image providers. |
| `party/` | Room system and the three newer games (Only Teammates Know, AI Disaster Press Conference, Craft Relay). |
| `public/` | Front-end pages, styles, and reference art. |
| `test/` | Node test suite (`npm test`). |
| `tools/` | Local validation helpers, including the phone end-to-end runner. |
| `docs/` | Game specs, the festival host notes, screenshots, and images. |

## FAQ

**Do I need an API key?**
No. The default setup needs no key and no account. The optional Antigravity path uses a CLI that the host has already signed in to.

**How is a prompt scored?**
Image Duel checks the prompt for ten visible features of the reference, with synonym handling and a simple negation check. It does not use a vision model. Complex negation, irony, and synonyms that are not in the list can be misjudged.

**Can players join from their phones without an app?**
Yes. They scan the QR code and use the browser. The host must open the server by its LAN address for the QR code to point to a phone-reachable URL.

**Why did my room disappear?**
Check the room expiry, server data directory and original browser tab. Closing the tab, clearing site data or switching the host address can lose your seat.

**Can I deploy this to GitHub Pages?**
The [GitHub Pages preview](https://jaylooloomi.github.io/ai-party-games/) lets you browse the four games, view screenshots and try the audio controls. To play, [run the Node.js server](#install). Build the static preview from the lobby with `npm run build:pages`. The output is in `dist/`.

## Limitations

- **Single-server storage.** Multiple processes cannot share snapshots. Rooms lost before storage was enabled cannot be recovered.
- **Ordinary image generation is disabled.** Players' prompts are not sent to an image service by default. The optional Antigravity path is for local validation and carries the risks described in [docs/festival-host.md](docs/festival-host.md).
- **Scoring is keyword-based.** It checks features in the text and can miss or misjudge complex phrasing.
- **No live AI in the party games.** Without a model, they use scripted practice material.
- **Not for sensitive live content.** Game screens show other players' prompts, drawings, and clues at reveal time, so keep private material out of rounds.
- **Some flows are not verified.** See [Field-tested](#field-tested) for what has and has not been checked.

## Contributing

Run `npm ci --ignore-scripts` and `npm test` before opening a pull request. The GitHub Actions workflow runs the same tests on Node 22 and 24. The repository does not yet include a `CONTRIBUTING` guide.

## License

MIT — free to use, modify, and use commercially; just keep the author credit and a link to this repo.

See [LICENSE](LICENSE). Author: jaylooloomi · Repo: https://github.com/jaylooloomi/ai-party-games

---

[Game design notes](docs/party-gallery/README.md) · [Previous single-game version](https://github.com/jaylooloomi/ai-party-games/tree/108f3f64e4e5b1edb09fdfd40f4c8c507dd5ae06)

### Optional image scoring

Set PC_SCORING=vision and configure either JUDGE_LOCAL_URL (loopback /judge) or JUDGE_URL and JUDGE_MODEL (optional JUDGE_API_KEY). This sends the reference and submitted images to the configured judge. Only enable it with a trusted endpoint. JUDGE_SECONDS defaults to 45 for the round. With bots, missing images, an unavailable judge or invalid scores, everyone uses the default ten-feature prompt scoring.
