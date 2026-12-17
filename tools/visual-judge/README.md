# 本機 DINOv2 視覺評審

在需要不用 API 金鑰評審的主機，可獨立啟用此服務。Node.js 22+、CPU 即可。服務只聽 `127.0.0.1`，不開放給玩家；所有比較在同一台主機完成，不留圖片或提示詞日誌。

1. 在這個目錄安裝 `npm install`。請使用相容的 Windows x64 或 Linux Node 環境。
2. 下載[固定版本的量化 DINOv2 Small ONNX](https://huggingface.co/onnx-community/dinov2-small-ONNX/resolve/08c606e/onnx/model_quantized.onnx)，設定 `DINO_MODEL_PATH` 為檔案位置。啟動時會驗 SHA-256 `7cfc69bd1874d20b9dbecdab057f21aeac7b90c2f560bd0fb66af86c78024f62`。權重不附在應用程式包。
3. 本目錄執行 `npm start`；遊戲伺服器設定 `JUDGE_LOCAL_URL=http://127.0.0.1:48175/judge`。可用 `DINO_PORT` 修改本機埠。
4. 先用已知相同、相近與不相關題圖檢查排序，再開房。數字是 DINOv2 圖片特徵 cosine 相似度換算的遊戲點數，不是百分比、不保證文化語意細節，也不生成虛假的細項評語。

[Meta DINOv2 模型卡與授權](https://github.com/facebookresearch/dinov2/blob/main/MODEL_CARD.md)。使用 ONNX Runtime Node 和 sharp；生圖服務另行設定。
