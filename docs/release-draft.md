# 發布草稿（待主人審核）

> 狀態：草稿，尚未發布、未推送、未開 PR，未修改任何 GitHub 設定。

## GitHub description（一句）

Same image, different prompts: a Node.js party arcade with four short games, phone join by QR code, and prompt scoring based on ten visible features.

（中文參考：同一張圖，不同提示詞。Node.js 派對遊戲館，四款短遊戲，手機掃 QR code 加入，以十項可見特徵計分。）

## Topics（8 個）

`nodejs`, `party-games`, `prompt-engineering`, `multiplayer`, `qr-code`, `text-to-image`, `icebreaker`, `arcade`

說明：`text-to-image` 只描述題型，本版預設不呼叫生圖服務；若主人覺得容易誤會，可以刪掉。

## Release notes（草稿）

**版本號：** 待主人決定。`package.json` 目前是 `1.1.0`，本草稿沒有擅自升版。

### Highlights

- **四款遊戲同一房間：** 生圖對決、只有隊友懂、AI 災難記者會、造物接力。主持人開一個房間，玩家用手機掃 QR code 加入，全員一起開局。
- **生圖對決以提示詞計分：** 依十項可見特徵計分，不使用視覺模型評分。同義詞只計一次，有簡單的否定判斷。
- **手機版遊戲館：** 新版大廳與手機版面，已在 390 px 與 420 px CSS 寬度下測試。
- **選用本機生圖：** 設定 `PC_IMAGE_PROVIDER=agy` 才會啟用 Antigravity 本機生圖，預設關閉。

### Verification

- `npm test`：77 項 Node 測試通過（2026-12-20，本機）。
- 手機尺寸瀏覽器端對端測試：三款新遊戲各玩完整一局，82 項檢查通過，連跑兩次。
- 本機 Antigravity 單張生圖 49 秒；另一次雙人局兩張在 37 秒內完成。

### Known limitations

- 房間存在記憶體，伺服器重啟後清空。
- 派對遊戲沒有接真實 AI 模型；未設定時使用預寫練習素材。
- 整局每位玩家真實生圖、實機觸控、真實網路中斷等尚未驗證。
- 不適用於敏感的現場內容。

### Upgrade notes

- 需要 Node.js 22 或 24（CI 測試版本）。
- 預設不需要任何 API 金鑰。

## 給主人的待確認事項

1. **版本號。** 要發 `1.1.0`（與 `package.json` 相同）還是升版？
2. **LICENSE 檔案。** `package.json` 宣告 MIT，但倉庫沒有 `LICENSE` 檔。README 已標註，建議發布前補上。
3. **Node 版本。** `package.json` 的 `engines` 寫 `>=18`，但 CI 只測 22 與 24。README 以 22／24 為準；若要改 `engines`，請告知。
4. **test 數字徽章。** README 的 `tests-77 passing` 是靜態徽章，之後測試增減就會過時。可以改成 CI 動態徽章，或保留並定期更新。
5. **Dockerfile。** 倉庫有 Dockerfile，但這次沒有實際建置驗證。
6. **首圖與使用情境圖。** 沿用既有的 `docs/screenshots/01-arcade.webp` 作首圖，使用情境段落沿用 02–05 截圖，沒有另外產生圖片。首圖沒有前後對比或吉祥物；若要補，需另行製作，請決定是否要。
7. **示範 GIF。** 尚未錄製，README 的 Demo 段落目前只有待辦說明。
8. **專案網址。** README 的安裝步驟使用 `https://github.com/jaylooloomi/ai-party-games.git`，取自 `origin`。若要改用新的公開倉庫網址，請告知。
9. **舊版連結。** README 底部仍保留舊的單款版本連結（指向 commit `108f3f6`），是否保留請主人決定。
