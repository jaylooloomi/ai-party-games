<h1 align="center">AI Party Games · AI 團康遊戲館 🎮</h1>

在首頁或任一遊戲上方可切換 **English** 與 **繁體中文**。每個瀏覽器會記住自己的選擇，同房玩家可以使用不同語言。玩家提交的內容保留原文。

<p align="center"><b>看同一張圖，寫出不同的提示詞。也可以描述題圖、畫線索、提出救災方案，或比賽合成目標。</b></p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="license MIT"></a>
  <a href="package.json"><img src="https://img.shields.io/badge/version-1.1.0-informational" alt="version 1.1.0"></a>
  <img src="https://img.shields.io/badge/platform-%E6%A1%8C%E6%A9%9F%20%7C%20%E6%89%8B%E6%A9%9F%E7%80%8F%E8%A6%BD%E5%99%A8-lightgrey" alt="platform 桌機 | 手機瀏覽器">
  <img src="https://img.shields.io/badge/Node.js-22%20%7C%2024-339933" alt="Node.js 22 | 24">
  <a href="https://github.com/jaylooloomi/ai-party-games/actions/workflows/test.yml"><img src="https://github.com/jaylooloomi/ai-party-games/actions/workflows/test.yml/badge.svg?branch=main" alt="測試狀態"></a>
  <a href="README.md"><img src="https://img.shields.io/badge/lang-English-green" alt="lang English"></a>
</p>

<p align="center"><a href="https://jaylooloomi.github.io/ai-party-games/"><b>體驗互動大廳</b></a> · <a href="https://cdn.jsdelivr.net/gh/jaylooloomi/ai-party-games@main/docs/media/ai-party-games-intro.mp4"><b>觀看介紹影片（HD 含原創配樂）</b></a> · <a href="#安裝">開房教學</a></p>

<p align="center"><a href="https://cdn.jsdelivr.net/gh/jaylooloomi/ai-party-games@main/docs/media/ai-party-games-intro.mp4"><img src="docs/media/ai-party-games-demo.gif" width="100%" alt="AI Party Games 動態介紹：浮空群島四款遊戲、手機掃碼開房、多人對戰與頒獎排行榜"></a></p>

<p align="center"><sub>點擊上方動圖或開啟 <a href="https://cdn.jsdelivr.net/gh/jaylooloomi/ai-party-games@main/docs/media/ai-party-games-intro.mp4"><b>docs/media/ai-party-games-intro.mp4</b></a> 觀看完整 1280×720 介紹影片（附原創 6/8 拍浮空群島配樂）。</sub></p>

<p align="center"><a href="https://jaylooloomi.github.io/ai-party-games/"><img src="docs/screenshots/skybound-lobby.webp" width="100%" alt="進入浮空群島大廳，預覽四款遊戲"></a></p>

從浮空群島出發，選一款遊戲，輸入暱稱並**建立房間**。朋友用手機掃描等候室的 QR Code 即可加入。請從手機能連到的區網網址開房，例如 `http://192.168.1.20:3000`，並換成主持人電腦的 IP。下圖的示範房間已關閉。

右上角的喇叭可分別開關**背景音樂**和**遊戲音效**。兩者預設關閉，偏好會存在這個瀏覽器。進入新頁面後，瀏覽器可能要等你點一下才允許播放。開啟系統的「減少動態效果」可停用粒子、轉場和頒獎彩帶。

<p align="center"><img src="docs/screenshots/skybound-mobile.webp" width="23.5%" alt="手機直向大廳"> &nbsp; <img src="docs/screenshots/skybound-waiting.webp" width="73.5%" alt="三位玩家與等候室 QR Code"></p>

## 使用情境

AI Party Games 是以 Node.js 架設的派對小遊戲伺服器。主持人打開一個畫面，玩家用手機掃 QR code 加入，大家玩同一回合。

- **暖場與團隊遊戲。** 四款遊戲每回合都短，人少時也能用單人練習模式。
- **練習寫提示詞。** 生圖對決讓玩家描述固定的題圖，計分看提示詞是否涵蓋十項畫面特徵，回饋聚焦在文字本身。
- **討論型活動。** AI 災難記者會請玩家提出應變方案，並找出混進來的草稿；不接模型也能玩。

## 遊戲與結算畫面

生圖對決按累計分數排名，平手可並列冠軍。只有隊友懂顯示全隊成績，AI 災難記者會只在正式計分時列出排名，造物接力則比較隊伍達標的步數。每款遊戲的事件紀錄都直接顯示在頁面下方。

<p align="center"><img src="docs/screenshots/skybound-victory.webp" width="73.5%" alt="生圖對決頒獎與完整排行榜"> &nbsp; <img src="docs/screenshots/skybound-podium.webp" width="23.5%" alt="手機版完整名次"></p>

<p align="center"><img src="docs/screenshots/skybound-duel.webp" width="49%" alt="生圖對決看圖寫提示詞"> &nbsp; <img src="docs/screenshots/skybound-teammates.webp" width="49%" alt="只有隊友懂多人猜圖"></p>

<p align="center"><img src="docs/screenshots/skybound-press.webp" width="49%" alt="AI 災難記者會匿名方案投票"> &nbsp; <img src="docs/screenshots/skybound-craft.webp" width="49%" alt="造物接力雙隊合成接力"></p>

[手機橫向畫面](docs/screenshots/skybound-landscape.webp) · [四款主視覺與繪圖提示詞](docs/skybound-art.md)

## 安裝

需要 Node.js 22 或 24。CI 會測試這兩個版本。

```bash
git clone https://github.com/jaylooloomi/ai-party-games.git
cd ai-party-games
npm ci --ignore-scripts
npm start
# 在主機上開啟 http://localhost:3000
```

伺服器預設使用 3000 埠，可用 `PORT` 改埠。專案附有 `Dockerfile`（基底映像 `node:22-alpine`），但這次改寫 README 時我沒有實際建置或執行它。

### 選用 Antigravity 生圖（Windows 主持人）

只要執行上面的安裝步驟，四款遊戲就能玩。一般 `npm start` 使用內建題圖與文字計分，不需要帳號或金鑰。安裝 npm 套件不會安裝 Antigravity。手機玩家只需要瀏覽器。

1. 按 [Google 官方 CLI 安裝指南](https://antigravity.google/docs/getting-started/?app=antigravity&tab=cli) 安裝 Windows 版 **Antigravity CLI**，使用預設路徑 `%LOCALAPPDATA%\agy\bin\agy.exe`。只安裝 IDE 無法保證有此執行檔。
2. 以日後開房的 Windows 使用者開新 PowerShell，切到專案根目錄。執行下列指令，依畫面提示完成首次設定和瀏覽器登入。

```powershell
agy --version
agy login
npm.cmd run check:agy
```

檢查會確認 CLI、必要參數和登入狀態，不會生圖。若找不到 `agy`，重開終端機或用 `& "$env:LOCALAPPDATA\agy\bin\agy.exe" login`。帳號還需要有圖片生成權限和足夠額度。這個整合使用已登入的 CLI，不讀取專案內的 API 金鑰。

3. **預設啟動不會生成題圖。** 伺服器優先使用快取，缺圖時使用內建照片。真人投稿命中題庫特徵才會嘗試生圖。伺服器只把固定特徵送給 CLI，玩家原文仍會在同房揭曉。只在可信任的區網使用。請按需求擇一啟動。

```powershell
# 背景執行，3100 埠，含 Antigravity。重跑會重啟本專案的 live
powershell.exe -NoProfile -File .\tools\start-live.ps1
```

若只要測試連線，可改用以下指令，無須登入。

```powershell
powershell.exe -NoProfile -File .\tools\start-live.ps1 -NoImages
```

結束後，使用以下指令關閉。若 3100 埠的程序、啟動路徑與 `live.pid` 不符，腳本會拒絕停止它。舊版腳本啟動的程序沒有新版識別標記，須先確認來源再手動關閉。

```powershell
powershell.exe -NoProfile -File .\tools\start-live.ps1 -Stop
```

若偏好前景執行，可在同一個 PowerShell 設 `$env:PC_IMAGE_PROVIDER = 'agy'` 後執行 `npm.cmd start`（預設 3000 埠）。按 Ctrl+C 停止，再用 `Remove-Item Env:PC_IMAGE_PROVIDER` 取消設定。遊戲生圖失敗會改用文字計分。其他遊戲的即時 AI 與看圖評分需另行設定。詳見[開房與額度說明](docs/festival-host.md)。

### 生圖額度管理

在專案根目錄執行 `npm.cmd run quota` 查看今天的生圖嘗試次數、上限和暫停狀態。這是本機計數，不會查詢或消耗 Antigravity 帳號額度。預設不額外設限。

| 操作 | 指令 |
| --- | --- |
| 設定每日上限，例如 10 次 | `npm.cmd run quota -- --limit 10` |
| 暫停新的生圖請求 | `npm.cmd run quota -- --limit 0` |
| 取消本機上限，保留當天計數 | `npm.cmd run quota -- --unlimited` |

所有房間共用上限，修改後從下一次呼叫起生效，已開始的請求會繼續。每次準備呼叫 CLI 時先計一次，失敗也計入。電腦玩家、未命中特徵、使用快取及在排隊中取消的請求不計。每日按主機時間午夜歸零。供應商回報額度不足時會另外暫停，直到回報的重試時間，未提供時間時先等一小時。期間遊戲照常用文字計分。

用量、設定和暫停時間保存在 `.agy-quota/usage.json`，重啟後保留。可用 `PC_AGY_QUOTA_DIR` 指定目錄，管理指令與伺服器要用同一路徑。只想補齊缺少的題圖時，在啟動腳本加上 `-WarmScenes`，或在前景伺服器啟動前設 `PC_AGY_WARM_SCENES=1`。**補圖與玩家生圖共用上限，最多會消耗五次呼叫。**

### 重啟後繼續遊戲

保留原本分頁，以相同主機網址和埠重啟。未過期的房間會自動載入，倒數包含停機時間。若生圖中斷，會保留已完成的圖片並以文字結算，不會重送該回合的生圖請求。未送出的草稿不會存到伺服器。

預設將房間寫入 `.room-state/<埠>/`。檔案包含座位權杖、暱稱、提交內容及圖片，**未加密，請限制存取，不要上傳或分享**。閒置一小時後清理，停機期間過期的資料在下次啟動時清理。可用 `PC_ROOM_DIR` 指定專用的私人目錄，或設成 `off` 只用記憶體。不要讓多個程序共用相同目錄。容器重建時要保留資料，請掛載可寫入的持久化磁碟區到 `/app/.room-state`。

## 使用方式

1. **主持人。** 在主機上打開網站、輸入暱稱並開房。
2. **玩家。** 手機必須連得到主機的網路位址，不能用 `localhost`。請在主機上打開區網位址（例如 `http://192.168.x.x:3000`），再讓玩家從那裡掃 QR code。從 `localhost` 產生的 QR code 只適合同一台機器測試。
3. **開局。** 玩家掃 QR code、輸入暱稱。主持人選一款遊戲按開始，大家一起進入。

其他常用環境變數（見 `server.js` 與 [docs/festival-host.md](docs/festival-host.md)）：

| 變數 | 用途 |
| --- | --- |
| `PROMPT_SECONDS` | 提示詞回合的時限（預設 90 秒）。 |
| `MAX_ROOMS` | 生圖對決的房間數上限（預設 30）。 |
| `PC_IMAGE_PROVIDER=agy` | 選擇啟用本機 Antigravity 生圖，預設關閉。 |

## 實際驗證

以下只列出本倉庫有記錄的結果。

- **自動化測試。** 2026-12-20 本機執行 `npm test`，95 項全數通過，包含跨程序重啟、生圖參數、每日上限與額度暫停時間檢查。測試使用模擬生圖服務。
- **手機尺寸瀏覽器測試。** `tools/party-e2e` 用兩個 390 px 手機瀏覽器，把三款新遊戲各玩到結束；記錄為 82 項檢查全數通過，連跑兩次（見 [docs/party-gallery/README.md](docs/party-gallery/README.md)）。
- **跨裝置排版。** 四款遊戲在 Chromium 與 WebKit 各完成 232 次版面檢查，涵蓋 11 種螢幕尺寸。參見[重跑方式](tools/party-e2e/README.md)。
- **本機生圖時間。** 單張 Antigravity 生圖在一次本機實測中用了 49 秒；另一次雙人局中，兩張圖都在 37 秒內完成（見 [docs/festival-host.md](docs/festival-host.md)）。

尚未驗證：整局每位玩家都真的生圖、派對遊戲接真實 AI 模型、模擬手機尺寸以外的實機觸控，以及真實網路中斷。見 [限制](#限制)。

## 為什麼

- **計分透明。** 生圖對決計算提示詞中十項可見特徵，不藏在視覺模型裡，玩家看得出哪些字得分。
- **預設不生圖。** 啟用 Antigravity 後，生圖對決只會送出命中的固定特徵。
- **筆電就能跑。** 沒有資料庫，也不需要建置步驟。`npm ci` 與 `npm start` 就是全部設定。

## 運作方式

1. 主持人的瀏覽器在 Node.js 伺服器上開房。伺服器發出房號，以及指向伺服器位址的 QR code。
2. 玩家用手機與暱稱加入。每位玩家取得一組權杖，存在分頁的 `sessionStorage`，重新整理後仍保有座位。
3. 主持人選遊戲。伺服器保管遊戲狀態，只把該客戶端有權看見的畫面送出去。
4. 生圖對決依提示詞命中的特徵計分。其他遊戲有各自規則，規格放在 `docs/party-gallery/`。

## 搭配環境

- 與玩家手機在同一個 Wi-Fi 的筆電或迷你電腦。
- 給主持畫面用的投影機或電視，玩家用手機操作。
- 選用：[Antigravity CLI](docs/festival-host.md) 本機生圖。未設定 `PC_IMAGE_PROVIDER=agy` 時不啟用。

## 相容性

- **Node.js：**CI 測試 22 與 24（`.github/workflows/test.yml`）。`package.json` 宣告 `>=18`，但只測試 22 與 24。
- **瀏覽器：**桌機與手機瀏覽器。手機版面在 390 px 與 420 px CSS 寬度下測過。
- **作業系統：**開發與本機 Antigravity 路徑在 Windows 上執行；CI 跑在 Ubuntu。
- **網路：**區域網路上的純 HTTP 可以用。部分瀏覽器在純 HTTP 下無法自動複製剪貼簿，頁面會顯示可手動複製的連結。

## 專案內容

| 路徑 | 內容 |
| --- | --- |
| `server.js` | HTTP 伺服器、房間處理與生圖對決流程。 |
| `lib/` | 遊戲邏輯、計分、場景資料與圖片供應商。 |
| `party/` | 房間系統，以及另外三款遊戲（只有隊友懂、AI 災難記者會、造物接力）。 |
| `public/` | 前端頁面、樣式與參考美術。 |
| `test/` | Node 測試（`npm test`）。 |
| `tools/` | 本機驗證工具，包含手機端對端測試。 |
| `docs/` | 遊戲規格、手機開房說明、截圖與圖片。 |

## 常見問題

**需要 API 金鑰嗎？**
不需要。預設設定不需要金鑰或帳號。選用的 Antigravity 路徑使用主持人已登入的 CLI。

**提示詞怎麼計分？**
生圖對決檢查提示詞是否涵蓋題圖的十項可見特徵，有同義詞處理與簡單的否定判斷，不使用視覺模型。複雜否定、反諷，以及不在清單中的同義詞可能判錯。

**玩家需要裝 App 嗎？**
不需要。玩家掃 QR code，用瀏覽器即可。要讓 QR code 指向手機連得到的網址，主持人必須用區網位址打開伺服器。

**房間為什麼不見了？**
請確認房間未過期、分頁仍保有原本的座位權杖，且伺服器使用同一份存檔及相同網址。關閉分頁、清除網站資料或變更主機位址可能讓瀏覽器失去原有座位。

**可以部署到 GitHub Pages 嗎？**
[GitHub Pages 展示頁](https://jaylooloomi.github.io/ai-party-games/)可以切換四款遊戲、查看實際畫面和試聽音效。要開房遊玩，請先[啟動 Node.js 伺服器](#安裝)。執行 `npm run build:pages` 可從遊戲大廳產生靜態頁，輸出至 `dist/`。

## 限制

- **單機存檔。** 不支援多程序共享，也無法復原啟用存檔前已遺失的房間。
- **一般生圖功能停用。** 預設不會把玩家的提示詞送往生圖服務。選用的 Antigravity 路徑用於本機驗證，風險見 [docs/festival-host.md](docs/festival-host.md)。
- **計分依關鍵字。** 只檢查文字中的特徵，遇到複雜說法可能漏判或誤判。
- **派對遊戲未接即時 AI。** 沒有模型時使用預寫的練習素材。
- **不適用於敏感的現場內容。** 遊戲畫面會在揭曉時顯示其他玩家的提示詞、畫作與線索，請勿把私密內容放進回合中。
- **部分流程未驗證。** 已驗與未驗項目見 [實際驗證](#實際驗證)。

## 參與貢獻

提交 PR 前請先執行 `npm ci --ignore-scripts` 與 `npm test`。GitHub Actions 會在 Node 22 與 24 上跑同一組測試。目前倉庫還沒有 `CONTRIBUTING` 指南。

## 授權

MIT 授權：可自由使用、修改與商用，只要附上作者與來源連結即可。

詳見 [LICENSE](LICENSE)。作者：jaylooloomi · 倉庫：https://github.com/jaylooloomi/ai-party-games

---

[玩法與設計文件](docs/party-gallery/README.md) · [舊版單款遊戲](https://github.com/jaylooloomi/ai-party-games/tree/108f3f64e4e5b1edb09fdfd40f4c8c507dd5ae06)

### 選用 AI 看圖評分

設定 PC_SCORING=vision，並指定 JUDGE_LOCAL_URL（本機 /judge），或設定 JUDGE_URL、JUDGE_MODEL 及選用的 JUDGE_API_KEY。題目圖與玩家作品會送往指定的評分服務，請只使用可信任的服務。JUDGE_SECONDS 預設為整輪 45 秒。若有電腦玩家、缺圖、評分服務無法使用或分數無效，全員改用預設的十項文字計分。
