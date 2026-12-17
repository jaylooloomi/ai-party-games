# AI 遊戲局 · Prompt Clash

**給團隊、工作坊和朋友聚會玩的 AI 團康。** 大家看同一張圖，各自寫一段 Prompt 讓 AI 重現它，再匿名投票選出最接近原圖的作品。第一次玩 AI 生圖也能參加，中英文都可以。

## AI 團康遊戲館

打開首頁選四款遊戲。開好房間後，可以把邀請連結傳給朋友。各款使用獨立房間與規則。

| 遊戲 | 怎麼玩 |
| --- | --- |
| [生圖對決](public/index.html) | 看圖、生成作品、由 AI 比對；不中途改為玩家投票。 |
| [只有隊友懂](docs/party-gallery/only-teammates.md) | 隊友和 AI 猜同一張圖。讓隊友答對，讓 AI 猜錯。 |
| [AI 災難記者會](docs/party-gallery/disaster-press.md) | 每人想一個好笑的應變方案，抓出混進來的 AI 草稿。 |
| [造物接力](docs/party-gallery/craft-relay.md) | 同材料、同目標，兩隊輪流合成，比誰用較少步數完成。 |

[24 款遊戲評分與機制拆解](docs/party-gallery/game-research.md)。詳見[遊戲館玩法和驗收](docs/party-gallery/README.md)。原版玩家也可直接開啟 `/prompt-clash`；舊的 `/?room=房間代號` 仍會進原版房間。

## 新遊戲的 AI 設定

只有隊友懂和 AI 災難記者會可使用部署者配置的相容 Chat Completions 視覺模型。設定 `PARTY_AI_URL`（完整端點，HTTPS 或本機 HTTP）、`PARTY_AI_MODEL`，並依需要以環境變數提供 `PARTY_AI_KEY`。未接 AI 時，《只有隊友懂》仍可練習但不計 AI 分；《AI 災難記者會》明確改成找預寫稿練習；《造物接力》不需要模型。交給模型的內容包括畫作、提示與匿名方案，避免輸入私人或機密內容。

## 生圖對決核心玩法

1. 看有場景、光線與構圖的同一張題圖，限時各寫一份提示詞。
2. 每份投稿都嘗試生圖，再由 AI 視覺評審看原圖與成品給分。沒有文字模式或玩家投票。
3. 顯示生成圖、得分與理由；無法生圖或評分時，不混算。已成功的生成圖會保留。
4. 可在該輪開啟 Log，看生成、評分的狀態；服務端只記事件、結果、計數與階段，不記提示詞、答案或憑證。

設定 `JUDGE_URL`、`JUDGE_MODEL`（需要時再以部署環境提供 `JUDGE_API_KEY`）以啟用相容視覺評審。無評審時仍可生成作品，但不評分。題圖授權同網站 `/reference-credits`。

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
如果任何有效作品超時或未成功回傳圖片，整回合不計分，不切換到其他模式。
題圖隨程式一同部署，生圖服務仍須可連線。
機器人使用隱藏關鍵字近似寫作及投票，並非真正的 AI 視覺評審。

| 環境變數 | 預設 | 用途 |
| --- | --- | --- |
| PORT | 3000 | HTTP 埠號 |
| PROMPT_SECONDS | 90 | 寫 Prompt 秒數 |
| GENERATE_SECONDS | 45 | 生圖等待上限 |
| JUDGE_SECONDS | 45 | AI 評分等待上限 |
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

四款都有測試記錄（Log）；三款新增遊戲均可單人開局。單人《只有隊友懂》的電腦隊友是內建線索，不冒稱模型。《AI 災難記者會》明確區分 AI 與預寫練習。《造物接力》單人三步挑戰不需要 AI。

### 選用本機視覺相似度（免 API 金鑰）

[本機評審部署說明](tools/visual-judge/README.md)。本機模式顯示實際模型的相似度指數，不是還原百分比，不會冒充主體等四項文字評語。模型只做評分；生圖供應商仍需獨立設定。

**新生成的 Pollinations 接法：**在部署環境設定 `POLLINATIONS_API_KEY`，可加 `POLLINATIONS_IMAGE_MODEL`。只把 Authorization header 給官方 `https://gen.pollinations.ai/image/…`，不在瀏覽器或網址暴露，不應把密鑰貼入聊天室或提交。舊匿名入口不保證能產生新圖；遇到 HTTP 402 會記錄並留存已生成的作品，不計分、不購買額度。也可以指定已授權的 `IMAGE_URL_TEMPLATE`。
