<h1 align="center">AI 遊戲局 · Prompt Clash 🎮</h1>

<p align="center"><b>看同一張圖，寫出不同的提示詞。也可以畫線索、救災或玩合成解謎。</b></p>

<p align="center">
  <a href="package.json"><img src="https://img.shields.io/badge/Node.js-18%2B-339933" alt="Node.js 18 or later"></a>
  <a href="https://github.com/jaylooloomi/prompt-clash/tree/feature/image-queue-handoff"><img src="https://img.shields.io/badge/arcade-preview-8a63d2" alt="Four-game arcade preview"></a>
  <img src="https://img.shields.io/badge/play-desktop%20%7C%20mobile-087e8b" alt="Desktop and mobile browsers">
  <a href="README.md"><img src="https://img.shields.io/badge/lang-English-informational" alt="English"></a>
</p>

<p align="center"><img src="docs/screenshots/01-arcade.webp" width="920" alt="像素風遊戲館首頁，四張遊戲卡呈扇形排列"></p>

> 截圖來自本機實際啟動的**像素版候選**，不是已上線的試玩站。GitHub 預設分支 `main` 仍是原版單款 Prompt Clash；[四款遊戲的程式預覽分支](https://github.com/jaylooloomi/prompt-clash/tree/feature/image-queue-handoff)是另一版本。截圖不代表雙人真生圖與 AI 評分驗收已通過。

## 四款怎麼玩（預覽版）

| 遊戲 | 玩法 |
| --- | --- |
| **生圖對決** | 看題圖寫提示詞，交給生圖服務生成，再由相容的 AI 視覺模型評分。任一張失敗就不排名，不改用玩家投票。 |
| [只有隊友懂](https://github.com/jaylooloomi/prompt-clash/blob/feature/image-queue-handoff/docs/party-gallery/only-teammates.md) | 用圖和短提示讓隊友猜到答案。單人可玩，電腦隊友用內建線索。 |
| [AI 災難記者會](https://github.com/jaylooloomi/prompt-clash/blob/feature/image-queue-handoff/docs/party-gallery/disaster-press.md) | 提出災難應變方案，找出混進來的草稿；未接模型時是預寫稿練習。 |
| [造物接力](https://github.com/jaylooloomi/prompt-clash/blob/feature/image-queue-handoff/docs/party-gallery/craft-relay.md) | 用有限材料合成目標、比較步數；單人不需模型。 |

## 本機啟動

原版 `main`：

```bash
npm start
# http://localhost:3000
```

四款遊戲預覽：[切到預覽分支](https://github.com/jaylooloomi/prompt-clash/tree/feature/image-queue-handoff)後一樣執行 `npm start`。在預覽版首頁選遊戲；多人開房後分享五碼房號，朋友用同一台主機的網址進入。這個分支是程式預覽，沒有打包這一批候選像素素材。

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

<details>
<summary><b>原版 main：玩法、設定與部署</b></summary>

**給團隊、工作坊和朋友聚會玩的 AI 團康。** 大家看同一張圖，各自寫一段 Prompt 讓 AI 重現它，再匿名投票選出最接近原圖的作品。第一次玩 AI 生圖也能參加，中英文都可以。

## 核心玩法

1. **開房揪團**：主持人選模式和回合數，把五碼房間代碼或邀請連結傳給大家。
2. **看圖寫 Prompt**：每輪公布一張原圖，玩家預設有 90 秒描述主體、背景、構圖、光線和風格。
3. **生圖、匿名投票**：AI 依各人的 Prompt 生成作品。玩家預設有 45 秒投給最接近原圖的一張，每人一票，不能投自己。
4. **看分數、揭曉冠軍**：關鍵字命中最高 100 分，每張得票加 100 分。回合結束才公布作品作者與命中的關鍵字，最後按累計分數決定冠軍，同分並列。

## 核心功能

- **即時多人房間**：每房最多 12 位（含機器人）；繁體中文介面，電腦和手機都能用瀏覽器加入。
- **兩種遊戲模式**：AI 生圖對決比圖；文字練習直接比匿名 Prompt，不呼叫生圖服務。若生圖有作品失敗，整輪改為文字投票。
- **主持控制**：房主可設定回合、加入或移除機器人、開始遊戲、進入下一輪及重開一局；也能自己開房加機器人先練。
- **回合進度與排行榜**：畫面顯示倒數、投稿與投票進度，並提供每輪結果和總成績。

## 開始玩

使用 Node.js 18 以上（建議目前受支援的 LTS），無第三方 npm 依賴。

```bash
npm start
# http://localhost:3000
```

同一區網的玩家，以瀏覽器開啟主持人電腦的內網網址，再輸入房間代碼。第一次帶活動，建議先開一輪測試原圖和生圖服務；沒有生圖服務也能用文字模式暖身。

## 生圖設定

保留原版 Pollinations URL 作為預設，但外部服務可能要求授權、限流或變更端點，**不保證可用**。
推薦配置自己的相容 GET 生圖服務，必須回傳 PNG、JPEG 或 WebP（3 MB 以內、不可重新導向）：

```bash
IMAGE_URL_TEMPLATE='https://your-service.example/gen?prompt={prompt}&seed={seed}' npm start
```

Prompt 與 seed 由伺服器編碼並請求；自訂模板僅應由可信任的部署人員設定。
如果任何有效作品超時或未成功回傳圖片，整回合一致改為文字比對。
文字練習模式不呼叫生圖服務，仍需要網路讀取題庫原圖（原版 Unsplash URL）。
機器人使用隱藏關鍵字近似寫作及投票，並非真正的 AI 視覺評審。

| 環境變數 | 預設 | 用途 |
| --- | --- | --- |
| PORT | 3000 | HTTP 埠號 |
| PROMPT_SECONDS | 90 | 寫 Prompt 秒數 |
| GENERATE_SECONDS | 45 | 生圖等待上限 |
| VOTE_SECONDS | 45 | 投票秒數 |
| IMAGE_URL_TEMPLATE | 原版 Pollinations URL | 自訂 GET 生圖 URL |
| MAX_ROOMS | 30 | 同時保留的房間上限 |

## 架構與部署

- `server.js`：房間、獨立玩家憑證、SSE 即時狀態、回合狀態機、計分與清理。
- `lib/game.js`：12 道原版題庫、同義詞關鍵字評分、隨機題目與機器人。
- `lib/images.js`：伺服器端生圖、格式與大小檢查、逾時中斷。
- `public/index.html`：RWD 前端，保留輸入草稿、顯示生成進度與斷線重連。
- `test/`：單元和 HTTP 整合測試，使用本機模擬生圖服務。

```bash
npm test
docker build -t prompt-clash .
docker run --rm -p 3000:3000 prompt-clash
```

同區網可使用伺服器內網 IP 連線；公開服務請透過 HTTPS 反向代理並關閉 SSE buffering。
GitHub Pages 僅支援靜態網站，不能直接執行本專案的 Node.js 多人伺服器。
本版是記憶體型單機派對遊戲，不適合直接做公開大流量服務：重啟會清空所有房間，
無人連線一小時後清理；尚未提供資料庫、帳號系統、跨伺服器同步、圖片語意模型或付費額度管理。
玩家憑證不可分享；反向代理請避免記錄含 token 的 SSE/狀態 URL，並限制請求頻率。

原版專案 package.json 指定 MIT 授權。

</details>

[四款預覽版：模型設定與測試](https://github.com/jaylooloomi/prompt-clash/tree/feature/image-queue-handoff) · [玩法與設計文件](https://github.com/jaylooloomi/prompt-clash/blob/feature/image-queue-handoff/docs/party-gallery/README.md)
