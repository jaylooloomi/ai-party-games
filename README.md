<h1 align="center">Prompt Clash · AI Party Arcade 🎮</h1>

<p align="center"><b>Same image, different prompts. Draw clues, pitch a disaster plan, or race to craft a target.</b></p>

<p align="center">
  <a href="package.json"><img src="https://img.shields.io/badge/Node.js-18%2B-339933" alt="Node.js 18 or later"></a>
  <a href="docs/festival-host.md"><img src="https://img.shields.io/badge/arcade-preview-8a63d2" alt="Four-game arcade preview"></a>
  <img src="https://img.shields.io/badge/play-desktop%20%7C%20mobile-087e8b" alt="Desktop and mobile browsers">
  <a href="README.zh-TW.md"><img src="https://img.shields.io/badge/lang-繁體中文-green" alt="繁體中文"></a>
</p>

<p align="center"><img src="docs/screenshots/01-arcade.webp" width="920" alt="Pixel-art arcade home with four game cards in a fan layout"></p>

> Screenshots document a local pixel-art candidate, not a live deployment or a pixel-perfect match. This branch contains the four-game mobile lobby. Ordinary player image generation is disabled; Antigravity is available only for a fixed-prompt local validation path.

## Four ways to play

| Game | How it plays |
| --- | --- |
| **Image Duel** | Describe the reference. The score comes from ten visible features matched against the submitted prompt, not a vision model. |
| [Only Teammates Know](docs/party-gallery/only-teammates.md) | Draw a clue and give a short hint. Solo practice uses built-in computer clues. |
| [AI Disaster Press Conference](docs/party-gallery/disaster-press.md) | Pitch a disaster response and spot the planted draft. Without a model, play against scripted practice drafts. |
| [Craft Relay](docs/party-gallery/craft-relay.md) | Combine materials to reach a target in fewer steps. Solo play needs no model. |

## Quick start

```bash
npm ci --ignore-scripts
npm start
# http://localhost:3000
```

Use Node.js 22 or 24. The host creates a room and shares its QR code. Players join with a nickname; the host chooses one of the four games and starts everyone together.

## Gameplay screenshots

### 01 · Image Duel

<img src="docs/screenshots/02-prompt-clash.webp" width="900" alt="01 · Image Duel">

*Taipei night market reference: pixel-art adaptation of [the Wikimedia Commons original](https://commons.wikimedia.org/wiki/File:Night_markets_of_Taipei_-_TaipeiNM4950.jpg) by lumoplank ([CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)).*

### 02 · Only Teammates Know

<img src="docs/screenshots/03-only-teammates.webp" width="900" alt="02 · Only Teammates Know">

### 03 · AI Disaster Press Conference

<img src="docs/screenshots/04-disaster-press.webp" width="900" alt="03 · AI Disaster Press Conference">

### 04 · Craft Relay

<img src="docs/screenshots/05-craft-relay.webp" width="900" alt="04 · Craft Relay">

### Mobile arcade

<img src="docs/screenshots/06-mobile-arcade.webp" width="390" alt="Mobile arcade">

- [Mobile lobby, ten-feature scoring, and local validation](docs/festival-host.md)
- Run `npm test` for the automated suite; it does not call a live image provider.
- Rooms live in memory and clear after a restart. The arcade needs a Node.js server, not GitHub Pages.

[Previous single-game version](https://github.com/jaylooloomi/prompt-clash/tree/108f3f64e4e5b1edb09fdfd40f4c8c507dd5ae06) · [Game design notes](docs/party-gallery/README.md)
