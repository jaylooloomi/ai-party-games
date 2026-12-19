> **Historical guide only.** Do not enable the legacy provider. The current branch uses ten prompt features, does not route untrusted player input to a signed-in agent, and has only fixed-prompt local Antigravity validation. See [current setup](festival-host.md).

# 圖片對戰：驗收與交接

**現況：** 四款流程已測；AI 相似度模型已用真實圖片驗過。兩次獨立生圖請求隔至少 50 秒，曾取得兩張不同的 JPEG；放到雙人完整對局，曾只生出一張或兩張都收到 HTTP 503，沒有通過真生圖加評分的驗收。隔 50 秒只處理免費服務的頻率限制，不能消除 503。

## 如何重跑

1. `npm test` 驗排隊、超時和計分合約，不會要求第三方生圖。
2. 在獨立環境啟動兩人房。免費 Classic 驗證模式需要明確設 `POLLINATIONS_CLASSIC_PACED=1`，不設定付費金鑰。所有請求共用佇列、結束後至少等 50 秒，遵守 Retry-After。此模式不是正式多人承載方案。
3. 同一局用兩個不同的提示詞，保存兩個成功的圖片回應（圖片雜湊須不同），及由真實相似度模型產生的兩個分數。若只回一張或供應商 503，該局不得排名；不要顯示假的 0 分或替代圖片當作生成結果。
4. 不更換現有試玩站、不購買額度、不寫入金鑰。正式方案應比較已獲授權的生成來源或本機模型，再量同局成功率、等待時間和成本。不要把已經驗過的其他三款流程綁進新模型的開發路徑。

**交接範圍：** 先在這條分支驗生圖介面和可靠來源。這是可交接的候選，不是已可發行的新版本。