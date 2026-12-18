<h1 align="center">Prompt Clash · AI Party Arcade 🎮</h1>

<p align="center"><b>Same image, different prompts. Draw clues, pitch a disaster plan, or race to craft a target.</b></p>

<p align="center">
  <a href="package.json"><img src="https://img.shields.io/badge/Node.js-18%2B-339933" alt="Node.js 18 or later"></a>
  <a href="https://github.com/jaylooloomi/prompt-clash/tree/feature/image-queue-handoff"><img src="https://img.shields.io/badge/arcade-preview-8a63d2" alt="Four-game arcade preview"></a>
  <img src="https://img.shields.io/badge/play-desktop%20%7C%20mobile-087e8b" alt="Desktop and mobile browsers">
  <a href="README.zh-TW.md"><img src="https://img.shields.io/badge/lang-繁體中文-green" alt="繁體中文"></a>
</p>

<p align="center"><img src="docs/screenshots/01-arcade.webp" width="920" alt="Pixel-art arcade home with four game cards in a fan layout"></p>

> The screenshots show the **pixel-art candidate running locally**, not a live deployment. The default `main` branch still runs the original single-game Prompt Clash. The [four-game code preview](https://github.com/jaylooloomi/prompt-clash/tree/feature/image-queue-handoff) is separate. These screenshots do not establish that a live two-player image generation and AI judging round passed.

## Four ways to play (preview)

| Game | How it plays |
| --- | --- |
| **Image Duel** | Describe the reference, generate a new image, then let a compatible vision model score it. If an image fails, the round stays unranked instead of switching to player votes. |
| [Only Teammates Know](https://github.com/jaylooloomi/prompt-clash/blob/feature/image-queue-handoff/docs/party-gallery/only-teammates.md) | Draw a clue and give a short hint. Solo practice uses built-in computer clues. |
| [AI Disaster Press Conference](https://github.com/jaylooloomi/prompt-clash/blob/feature/image-queue-handoff/docs/party-gallery/disaster-press.md) | Pitch a disaster response and spot the planted draft. Without a model, play against scripted practice drafts. |
| [Craft Relay](https://github.com/jaylooloomi/prompt-clash/blob/feature/image-queue-handoff/docs/party-gallery/craft-relay.md) | Combine materials to reach a target in fewer steps. Solo play needs no model. |

## Quick start

Original game on `main`:

```bash
npm start
# http://localhost:3000
```

For the arcade, check out the [four-game preview branch](https://github.com/jaylooloomi/prompt-clash/tree/feature/image-queue-handoff) and run the same command. Pick a game at the home screen and share its five-character room code. Friends join using the same host URL. The source preview does not include this proposed pixel-art pack.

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

<details>
<summary><b>Setup, scoring, and deployment</b></summary>

- On `main`, the original game uses anonymous player voting and keyword scoring. Its text mode and fallback do not apply to the arcade's Image Duel.
- On the arcade branch, live Image Duel requires both an image generator and a vision judge. Configure providers server-side as documented on that branch; never commit API keys.
- These are Node.js multiplayer rooms, not a GitHub Pages app. Rooms are held in memory and clear on restart. Run `npm test` for the automated suite; it is not a live provider test.

</details>

[Arcade configuration and tests](https://github.com/jaylooloomi/prompt-clash/tree/feature/image-queue-handoff) · [Game design notes](https://github.com/jaylooloomi/prompt-clash/blob/feature/image-queue-handoff/docs/party-gallery/README.md)
