<h1 align="center">AI Party Games 🎮</h1>

Select **English** or **繁體中文** at the top of the lobby or any game. Each browser remembers its own choice. Players can use different menus in the same room. Player submissions stay in their original language.

<p align="center"><b>Same image, different prompts. Describe a reference, draw clues, pitch a disaster plan, or race to craft a target.</b></p>

<p align="center">
  <a href="package.json"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license (declared in package.json)"></a>
  <a href="package.json"><img src="https://img.shields.io/badge/version-1.1.0-8a63d2" alt="Version 1.1.0"></a>
  <img src="https://img.shields.io/badge/platform-desktop%20%7C%20mobile%20browser-087e8b" alt="Runs in desktop and mobile browsers">
  <img src="https://img.shields.io/badge/node-22%20%7C%2024-339933" alt="Node.js 22 or 24">
  <img src="https://img.shields.io/badge/tests-80%20passing-brightgreen" alt="80 Node tests passing locally on 2026-12-20">
  <a href="README.zh-TW.md"><img src="https://img.shields.io/badge/lang-繁體中文-green" alt="Read in Traditional Chinese"></a>
</p>

<p align="center"><img src="docs/screenshots/01-arcade.webp" width="42%" alt="Riverside festival home screen with nickname entry and four game cards"> &nbsp; <img src="docs/screenshots/06-mobile-arcade.webp" width="42%" alt="Host lobby with a QR ticket and three players"></p>

<p align="center">Create a room, then invite friends with the QR ticket. The room shown here has expired.</p>

## Use cases

AI Party Games is a Node.js server that hosts short party games in a browser. The host opens one screen, players join from their phones by scanning a QR code, and everyone plays the same round.

- **Icebreakers and team games.** Four games with short rounds, and solo practice modes for when a group is small.
- **Prompt-writing exercises.** Image Duel asks players to describe a fixed reference image. Scoring checks ten visible features in the text, so the feedback is about the words.
- **Discussion-led sessions.** AI Disaster Press Conference asks players to pitch a response and spot a planted draft. It runs without a model.

<p align="center"><img src="docs/screenshots/02-prompt-clash.webp" width="900" alt="Image Duel screen from a local build, showing the game title, room code, and round timer."></p>

<p align="center"><img src="docs/screenshots/03-only-teammates.webp" width="900" alt="Only Teammates Know room screen from a local build, showing the game title, room code, and host player chip."></p>

<p align="center"><img src="docs/screenshots/04-disaster-press.webp" width="900" alt="AI Disaster Press Conference room screen from a local build, showing the game title, room code, and host player chip."></p>

<p align="center"><img src="docs/screenshots/05-craft-relay.webp" width="900" alt="Craft Relay room screen from a local build, showing the game title, room code, and host player chip."></p>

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

## Usage

1. **Host.** Open the site on the host machine, enter a nickname, and create a room.
2. **Players.** Phones must reach the host's network address, not `localhost`. Open the host's LAN address (for example `http://192.168.x.x:3000`) on the host and let players scan the QR code from there. A QR code generated from `localhost` only works for testing on the same machine.
3. **Start.** Players scan the QR code and enter a nickname. The host picks one of the four games and starts it; everyone moves to that game together.

Other useful environment variables (see `server.js` and [docs/festival-host.md](docs/festival-host.md)):

| Variable | Purpose |
| --- | --- |
| `PROMPT_SECONDS` | Time limit for a prompt round (default 90). |
| `MAX_ROOMS` | Maximum rooms held in memory (default 30). |
| `PC_IMAGE_PROVIDER=agy` | Opt in to local Antigravity image generation. Off by default. |

## Field-tested

Only results that are recorded in this repository are listed here.

- **Automated tests.** `npm test` passed 80 of 80 tests locally on 2026-12-20. The suite does not call a live image provider.
- **Phone-sized browser run.** `tools/party-e2e` drives two 390 px phone browsers through all three new games to completion. It records 82 checks that pass, run twice ([docs/party-gallery/README.md](docs/party-gallery/README.md)).
- **Local image generation timing.** A single Antigravity image took 49 seconds in one local run. Two images in a two-player round both finished within 37 seconds in another run ([docs/festival-host.md](docs/festival-host.md)).

Not yet verified: a full game round with real image generation for every player, a real AI model in the party games, real-device touch testing beyond the emulated phone sizes, and real network interruptions. See [Limitations](#limitations).

## Why

- **Scoring is transparent.** Image Duel counts ten visible features in the prompt text. Nothing is hidden inside a vision model, so a player can see exactly which words earned points.
- **Image generation is off by default.** Player prompts are not sent to an image provider unless the host opts in. Rooms live in server memory and clear on restart.
- **It runs on a laptop.** There is no database and no build step. `npm ci` and `npm start` are the whole setup.

## How it works

1. The host's browser creates a room on the Node.js server. The server issues a room code and a QR code that points to the server's address.
2. Players join from their phones with a nickname. Each player receives a token that is stored in the tab's `sessionStorage`, so a refresh keeps their seat.
3. The host chooses a game. The server holds the game state and sends each client only the view that client is allowed to see.
4. Image Duel scores the submitted prompt against the features for the current reference. Other games use their own rules; each has a page under `docs/party-gallery/`.

Demo GIF: not yet recorded. A short clip of one Image Duel round would fit here.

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
Rooms are kept in memory. A server restart clears them, and the server does not share rooms across processes.

**Can I deploy this to GitHub Pages?**
No. The arcade needs a running Node.js server for rooms and game state.

## Limitations

- **Rooms are in memory.** They are lost on restart and cannot be shared across server processes.
- **Ordinary image generation is disabled.** Players' prompts are not sent to an image service by default. The optional Antigravity path is for local validation and carries the risks described in [docs/festival-host.md](docs/festival-host.md).
- **Scoring is keyword-based.** It checks features in the text and can miss or misjudge complex phrasing.
- **No live AI in the party games.** Without a model, they use scripted practice material.
- **Not for sensitive live content.** Game screens show other players' prompts, drawings, and clues at reveal time, so keep private material out of rounds.
- **Some flows are not verified.** See [Field-tested](#field-tested) for what has and has not been checked.

## Contributing

Run `npm ci --ignore-scripts` and `npm test` before opening a pull request. The GitHub Actions workflow runs the same tests on Node 22 and 24. The repository does not yet include a `CONTRIBUTING` guide.

## License

MIT, as declared in [`package.json`](package.json). The repository does not currently contain a `LICENSE` file; one should be added before a release. See the project owner's note in `docs/release-draft.md`.

---

[繁體中文 README](README.zh-TW.md) · [Game design notes](docs/party-gallery/README.md) · [Previous single-game version](https://github.com/jaylooloomi/ai-party-games/tree/108f3f64e4e5b1edb09fdfd40f4c8c507dd5ae06)

### Optional image scoring

Set PC_SCORING=vision and configure either JUDGE_LOCAL_URL (loopback /judge) or JUDGE_URL and JUDGE_MODEL (optional JUDGE_API_KEY). This sends the reference and submitted images to the configured judge. Only enable it with a trusted endpoint. JUDGE_SECONDS defaults to 45 for the round. With bots, missing images, an unavailable judge or invalid scores, everyone uses the default ten-feature prompt scoring.
