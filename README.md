# Prompt Clash 🎨

看圖寫 Prompt、生圖比接近的多人派對遊戲。繁體中文介面，適合桌面和手機。

## 開始玩

使用 Node.js 18 以上（建議目前受支援的 LTS），無第三方 npm 依賴。

```bash
npm start
# http://localhost:3000
```

1. 建房時選擇 1–10 回合與模式，分享五碼邀請代碼。
2. 最多 12 人；房主可以增加或移除機器人，也可以一人練習。
3. 觀察原圖，限時 90 秒寫 Prompt（1–500 字）。
4. AI 生圖模式等全部作品完成後開始匿名投票；文字練習模式直接進入匿名文字比對。
5. 限時 45 秒投票，不能投自己或未送出的作品，一人一票。
6. 每命中一組關鍵字得該組分數，最高 100 分；每票 100 分。最後一輪自動公布總冠軍（同分並列）。
7. 房主可回到大廳重玩；同一瀏覽器分頁重新整理可恢復連線。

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
