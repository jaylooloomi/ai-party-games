<h1 align="center">AI 遊戲局 · Prompt Clash 🎮</h1>

<p align="center"><b>看同一張圖，寫出不同的提示詞。也可以畫線索、救災或玩合成解謎。</b></p>

<p align="center">
  <a href="package.json"><img src="https://img.shields.io/badge/Node.js-18%2B-339933" alt="Node.js 18 or later"></a>
  <a href="docs/festival-host.md"><img src="https://img.shields.io/badge/arcade-preview-8a63d2" alt="Four-game arcade preview"></a>
  <img src="https://img.shields.io/badge/play-desktop%20%7C%20mobile-087e8b" alt="Desktop and mobile browsers">
  <a href="README.md"><img src="https://img.shields.io/badge/lang-English-informational" alt="English"></a>
</p>

<p align="center"><img src="docs/screenshots/01-arcade.webp" width="920" alt="像素風遊戲館首頁，四張遊戲卡呈扇形排列"></p>

> 截圖是本機像素版候選，不是已部署的試玩站，也不是一比一驗收。本版包含四款遊戲的手機開房；一般玩家自由生圖尚未開放，Antigravity 只供固定題的本機驗證。

## 四款怎麼玩

| 遊戲 | 玩法 |
| --- | --- |
| **生圖對決** | 看題圖寫提示詞，依提示詞命中的十項畫面特徵計分，不拿生成圖評分。 |
| [只有隊友懂](docs/party-gallery/only-teammates.md) | 用圖和短提示讓隊友猜到答案。單人可玩，電腦隊友用內建線索。 |
| [AI 災難記者會](docs/party-gallery/disaster-press.md) | 提出災難應變方案，找出混進來的草稿；未接模型時是預寫稿練習。 |
| [造物接力](docs/party-gallery/craft-relay.md) | 用有限材料合成目標、比較步數；單人不需模型。 |

## 本機啟動

```bash
npm ci --ignore-scripts
npm start
# http://localhost:3000
```

使用 Node.js 22 或 24。主持人開房分享 QR code，玩家掃碼輸入暱稱；主持人選好遊戲、按開始，所有人一起進入。

## 實機截圖

### 01・生圖對決

<img src="docs/screenshots/02-prompt-clash.webp" width="900" alt="01・生圖對決">

*臺北夜市題圖：依 lumoplank 的 [Wikimedia Commons 原圖](https://commons.wikimedia.org/wiki/File:Night_markets_of_Taipei_-_TaipeiNM4950.jpg) 像素化改作（[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)）。*

### 02・只有隊友懂

<img src="docs/screenshots/03-only-teammates.webp" width="900" alt="02・只有隊友懂">

### 03・AI 災難記者會

<img src="docs/screenshots/04-disaster-press.webp" width="900" alt="03・AI 災難記者會">

### 04・造物接力

<img src="docs/screenshots/05-craft-relay.webp" width="900" alt="04・造物接力">

### 手機版遊戲館

<img src="docs/screenshots/06-mobile-arcade.webp" width="390" alt="手機版遊戲館">

- [手機開房、十特徵計分與本機驗證](docs/festival-host.md)
- `npm test` 跑自動化測試，不呼叫正式生圖服務。
- 設定 `PC_IMAGE_PROVIDER=agy` 可改用本機 Antigravity 生圖（預設關閉），說明與風險見 [docs/festival-host.md](docs/festival-host.md)。
- 房間存在記憶體，伺服器重啟後清空。需要 Node.js 伺服器，不是 GitHub Pages 靜態網站。

[舊版單款遊戲](https://github.com/jaylooloomi/prompt-clash/tree/108f3f64e4e5b1edb09fdfd40f4c8c507dd5ae06) · [玩法與設計文件](docs/party-gallery/README.md)
