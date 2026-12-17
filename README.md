# Prompt Clash 🎨

**給團隊、工作坊和朋友聚會玩的 AI 團康。** 大家看同一張圖，各自寫一段 Prompt 讓 AI 重現它，再匿名投票選出最接近原圖的作品。第一次玩 AI 生圖也能參加，中英文都可以。

## AI 團康遊戲館

打開首頁選四款遊戲。開好房間後，可以把邀請連結傳給朋友。各款使用獨立房間與規則。

| 遊戲 | 怎麼玩 |
| --- | --- |
| [Prompt Clash](public/index.html) | 原版：看圖、生圖、投票結算。 |
| [只有隊友懂](docs/party-gallery/only-teammates.md) | 隊友和 AI 猜同一張圖。讓隊友答對，讓 AI 猜錯。 |
| [AI 災難記者會](docs/party-gallery/disaster-press.md) | 每人想一個好笑的應變方案，抓出混進來的 AI 草稿。 |
| [造物接力](docs/party-gallery/craft-relay.md) | 同材料、同目標，兩隊輪流合成，比誰用較少步數完成。 |

[24 款遊戲評分與機制拆解](docs/party-gallery/game-research.md)。詳見[遊戲館玩法和驗收](docs/party-gallery/README.md)。原版玩家也可直接開啟 `/prompt-clash`；舊的 `/?room=房間代號` 仍會進原版房間。

## 新遊戲的 AI 設定

只有隊友懂和 AI 災難記者會可使用部署者配置的相容 Chat Completions 視覺模型。設定 `PARTY_AI_URL`（完整端點，HTTPS 或本機 HTTP）、`PARTY_AI_MODEL`，並依需要以環境變數提供 `PARTY_AI_KEY`。未接 AI 時，《只有隊友懂》仍可練習但不計 AI 分；《AI 災難記者會》明確改成找預寫稿練習；《造物接力》不需要模型。交給模型的內容包括畫作、提示與匿名方案，避免輸入私人或機密內容。

## 原版 Prompt Clash 核心玩法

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
