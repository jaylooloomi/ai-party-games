<h1 align="center">AI Party Games · AI 團康遊戲館 🎮</h1>

在首頁或任一遊戲上方可切換 **English** 與 **繁體中文**。每個瀏覽器會記住自己的選擇，同房玩家可以使用不同語言。玩家提交的內容保留原文。

<p align="center"><b>看同一張圖，寫出不同的提示詞。也可以描述題圖、畫線索、提出救災方案，或比賽合成目標。</b></p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="license MIT"></a>
  <a href="package.json"><img src="https://img.shields.io/badge/version-1.1.0-informational" alt="version 1.1.0"></a>
  <img src="https://img.shields.io/badge/platform-%E6%A1%8C%E6%A9%9F%20%7C%20%E6%89%8B%E6%A9%9F%E7%80%8F%E8%A6%BD%E5%99%A8-lightgrey" alt="platform 桌機 | 手機瀏覽器">
  <img src="https://img.shields.io/badge/Node.js-22%20%7C%2024-339933" alt="Node.js 22 | 24">
  <a href="test"><img src="https://img.shields.io/badge/tests-80%20passing-brightgreen" alt="tests 80 passing"></a>
  <a href="README.md"><img src="https://img.shields.io/badge/lang-English-green" alt="lang English"></a>
</p>

<p align="center"><img src="docs/screenshots/01-arcade.webp" width="42%" alt="河畔夜祭首頁，輸入暱稱並滑動選擇四款遊戲"> &nbsp; <img src="docs/screenshots/06-mobile-arcade.webp" width="42%" alt="主持人等候室，顯示入場票券和三位玩家"></p>

<p align="center">建立房間後，朋友就能掃描票券上的 QR Code 加入。圖中的示範房間已關閉。</p>

## 使用情境

AI Party Games 是以 Node.js 架設的派對小遊戲伺服器。主持人打開一個畫面，玩家用手機掃 QR code 加入，大家玩同一回合。

- **暖場與團隊遊戲。** 四款遊戲每回合都短，人少時也能用單人練習模式。
- **練習寫提示詞。** 生圖對決讓玩家描述固定的題圖，計分看提示詞是否涵蓋十項畫面特徵，回饋聚焦在文字本身。
- **討論型活動。** AI 災難記者會請玩家提出應變方案，並找出混進來的草稿；不接模型也能玩。

<p align="center"><img src="docs/screenshots/02-prompt-clash.webp" width="900" alt="本機版生圖對決畫面，顯示遊戲標題、房號與回合計時。"></p>

<p align="center"><img src="docs/screenshots/03-only-teammates.webp" width="900" alt="本機版只有隊友懂房間畫面，顯示遊戲標題、房號與主持人座位標籤。"></p>

<p align="center"><img src="docs/screenshots/04-disaster-press.webp" width="900" alt="本機版 AI 災難記者會房間畫面，顯示遊戲標題、房號與主持人座位標籤。"></p>

<p align="center"><img src="docs/screenshots/05-craft-relay.webp" width="900" alt="本機版造物接力房間畫面，顯示遊戲標題、房號與主持人座位標籤。"></p>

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

## 使用方式

1. **主持人。** 在主機上打開網站、輸入暱稱並開房。
2. **玩家。** 手機必須連得到主機的網路位址，不能用 `localhost`。請在主機上打開區網位址（例如 `http://192.168.x.x:3000`），再讓玩家從那裡掃 QR code。從 `localhost` 產生的 QR code 只適合同一台機器測試。
3. **開局。** 玩家掃 QR code、輸入暱稱。主持人選一款遊戲按開始，大家一起進入。

其他常用環境變數（見 `server.js` 與 [docs/festival-host.md](docs/festival-host.md)）：

| 變數 | 用途 |
| --- | --- |
| `PROMPT_SECONDS` | 提示詞回合的時限（預設 90 秒）。 |
| `MAX_ROOMS` | 記憶體中最多保留的房間數（預設 30）。 |
| `PC_IMAGE_PROVIDER=agy` | 選擇啟用本機 Antigravity 生圖，預設關閉。 |

## 實際驗證

以下只列出本倉庫有記錄的結果。

- **自動化測試。** 2026-12-20 本機執行 `npm test`，80 項全數通過。測試不呼叫正式生圖服務。
- **手機尺寸瀏覽器測試。** `tools/party-e2e` 用兩個 390 px 手機瀏覽器，把三款新遊戲各玩到結束；記錄為 82 項檢查全數通過，連跑兩次（見 [docs/party-gallery/README.md](docs/party-gallery/README.md)）。
- **本機生圖時間。** 單張 Antigravity 生圖在一次本機實測中用了 49 秒；另一次雙人局中，兩張圖都在 37 秒內完成（見 [docs/festival-host.md](docs/festival-host.md)）。

尚未驗證：整局每位玩家都真的生圖、派對遊戲接真實 AI 模型、模擬手機尺寸以外的實機觸控，以及真實網路中斷。見 [限制](#限制)。

## 為什麼

- **計分透明。** 生圖對決計算提示詞中十項可見特徵，不藏在視覺模型裡，玩家看得出哪些字得分。
- **預設不生圖。** 玩家的提示詞不會送往生圖服務，除非主持人主動開啟。房間存在伺服器記憶體中，重啟即清空。
- **筆電就能跑。** 沒有資料庫，也不需要建置步驟。`npm ci` 與 `npm start` 就是全部設定。

## 運作方式

1. 主持人的瀏覽器在 Node.js 伺服器上開房。伺服器發出房號，以及指向伺服器位址的 QR code。
2. 玩家用手機與暱稱加入。每位玩家取得一組權杖，存在分頁的 `sessionStorage`，重新整理後仍保有座位。
3. 主持人選遊戲。伺服器保管遊戲狀態，只把該客戶端有權看見的畫面送出去。
4. 生圖對決依提示詞命中的特徵計分。其他遊戲有各自規則，規格放在 `docs/party-gallery/`。

示範 GIF：尚未錄製。適合放一回合生圖對決的短片。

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
房間存在記憶體中，伺服器重啟就會清空，也不會在多個程序之間共用。

**可以部署到 GitHub Pages 嗎？**
不行。遊戲館需要執行中的 Node.js 伺服器來管理房間與遊戲狀態。

## 限制

- **房間存在記憶體。** 重啟即失，也不能跨多個伺服器程序共用。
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

[English README](README.md) · [玩法與設計文件](docs/party-gallery/README.md) · [舊版單款遊戲](https://github.com/jaylooloomi/ai-party-games/tree/108f3f64e4e5b1edb09fdfd40f4c8c507dd5ae06)

### 選用 AI 看圖評分

設定 PC_SCORING=vision，並指定 JUDGE_LOCAL_URL（本機 /judge），或設定 JUDGE_URL、JUDGE_MODEL 及選用的 JUDGE_API_KEY。題目圖與玩家作品會送往指定的評分服務，請只使用可信任的服務。JUDGE_SECONDS 預設為整輪 45 秒。若有電腦玩家、缺圖、評分服務無法使用或分數無效，全員改用預設的十項文字計分。
