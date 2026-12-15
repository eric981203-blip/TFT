# 聯盟戰棋 TFT 策略與陣容搭配空間（OP.GG 每日同步）

繁體中文聯盟戰棋（TFT）陣容搭配與攻略網站：
- 🧭 開局依英雄與散裝智能推薦強勢陣容（支援自動判斷可合成成裝）
- ⬡ 互動式 4×7 六角棋盤試組與即時中文羈絆計算
- ⚔️ 散裝合成查詢器與全裝備強度評比
- ✨ 全中文海克斯強化評比（S/A/B/C 分級）
- 🔄 直接同步 OP.GG（zh-TW）數據，伺服器運行期間每 24 小時自動更新

## 本機啟動

```bash
node server.mjs
```
開啟瀏覽器前往 `http://localhost:3456`。

## 免費雲端部署（給朋友 24 小時隨時使用）

本專案採用純原生 Node.js（Node >= 20，無需 `npm install` 外部套件），可直接部署至 **Render**、**Zeabur** 或 **Railway**：

1. 在 GitHub 建立新倉庫（New Repository），將整個資料夾內的檔案上傳（`server.mjs`、`package.json`、`render.yaml`、`scripts/`、`public/`、`data/`）。
2. 到 **Render**（https://render.com）或 **Zeabur**（https://zeabur.com）選擇「Deploy from GitHub」：
   - **Build Command**：`node --version`（或留空）
   - **Start Command**：`node server.mjs`
   - **Health Check Path**：`/api/health`
3. 部署完成後，把產生的公開網址傳給朋友即可共用！
   - 若要避免公開頁面被頻繁手動重複抓資料，`POST /api/sync` 已有 10 分鐘冷卻保護。
   - 伺服器每天會自動檢查一次 `syncedAt`，超過 24 小時即自動從 OP.GG 同步最新數據。
