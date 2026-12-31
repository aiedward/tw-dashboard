# 📊 台股即時互動儀表操盤系統（tw-dashboard）

以 **GitHub Actions**（平日自動）或 **Google Colab**（手動）計算，發佈到 **GitHub Pages** 的台股操盤儀表板，也可以另外部署到 Vercel。前端是 PWA，網站、電腦和手機都能用，也可以安裝到主畫面。

- **五面向評分**：技術、籌碼、基本、消息（Claude AI 摘要）、風險，每個面向 0–100 分，前端可以用滑桿調整權重
- **大盤風險燈號**：指數趨勢、外資期貨未平倉、VIX、匯率、市場寬度
- **互動 K 線**：均線、布林通道、成交量，副圖可切換法人、MACD、KD、RSI、融資券；圖上標出停損停利線
- **持股管理**：損益、停損停利警示、產業曝險、組合 VaR 和 Beta、建議部位
- **異常警告**：AI 評分失效、資料過期、股票檔數不足時，每一頁上方都會顯示警告
- **盤中即時模式**：網站每 10 秒更新報價，來源是執行中的 Colab，或 Vercel 上常駐的 `/api/quotes`

> 僅供研究參考，不構成投資建議。

## 架構

```
計算（兩種方式執行同一套 backend/）
 ├─ GitHub Actions：.github/workflows/ 的「每日資料更新」，平日自動執行，快取存在 Actions cache
 ├─ Colab：手動執行 tw_dashboard.ipynb，程式碼與快取存在 Google 雲端硬碟 /MyDrive/tw-dashboard
 ├─ 抓資料：證交所 OpenAPI（全市場批次）、FinMind、Google News、yfinance
 ├─ 計算評分並輸出 docs/data/*.json
 ├─ 發佈：docs/ 以單一 commit 強制推到 gh-pages 分支（不留歷史，repo 不會膨脹）
 └─ Colab 即時模式：FastAPI + cloudflared 免費通道，網址寫進 data/live.json
GitHub
 ├─ main 分支：程式碼
 └─ gh-pages 分支：網站 + 資料 → https://<帳號>.github.io/tw-dashboard/
Vercel（選用）
 ├─ 網頁取自 main 分支的 docs/，/data/* 轉接 GitHub Pages 的資料
 └─ api/quotes.mjs：常駐即時報價，不必開著 Colab
```

## 第一次設定（約 15 分鐘）

### 1. 建立 GitHub repo 並上傳程式碼
1. 到 https://github.com/new 建立 **Public** repo，名稱填 `tw-dashboard`，**不要**勾選任何初始化選項。
2. 在本機專案資料夾執行：
   ```bash
   git remote add origin https://github.com/<帳號>/tw-dashboard.git
   git push -u origin main
   ```

### 2. 啟用每日自動更新（GitHub Actions）
1. repo → Settings → Secrets and variables → **Actions** → New repository secret，新增：
   - `ANTHROPIC_API_KEY`：Claude API key（建議，消息面 AI 評分用，沒有設定時改用關鍵字評分）
   - `FINMIND_TOKEN`：https://finmindtrade.com 免費註冊（選用，可以提高額度）
2. Actions 分頁 → **每日資料更新** → Run workflow 手動跑一次，確認成功。發佈用的權杖由 GitHub 自動提供，不必另外設定。
3. 接著做步驟 4 啟用 GitHub Pages。只用自動更新的話，步驟 3 可以略過。

AI 費用：使用 `claude-haiku-5-5`，原先以 150 檔估計每天約 0.05 美元，目前股票池為 300 檔，按比例推算約 0.1 美元。新聞沒變的股票走快取不計費，實際金額以 console.anthropic.com 的帳單為準。帳戶需先在 Plans & Billing 儲值。

### 3. 設定 Colab（選用：手動更新、盤中即時模式）
先建立 GitHub Token，讓 Colab 能發佈：
到 GitHub → Settings → Developer settings → **Fine-grained tokens** → Generate new token
- Repository access：Only select repositories → `tw-dashboard`
- Permissions → Repository → **Contents：Read and write**
- 複製產生的 token（`github_pat_...`）

接著設定筆記本：
1. 把 `tw_dashboard.ipynb` 上傳到 Google 雲端硬碟，用 Colab 開啟（或 Colab → 檔案 → 開啟筆記本 → GitHub 分頁 → 輸入 repo）。
2. 左側 🔑 **密鑰** 新增下列項目，並開啟「筆記本存取權」：
   - `GH_TOKEN`：上一步的 token
   - `ANTHROPIC_API_KEY`：同步驟 2
   - `FINMIND_TOKEN`：同步驟 2（選用）
3. 把第 ① 格的 `GITHUB_REPO` 改成 `<帳號>/tw-dashboard`。
4. 「執行階段 → 全部執行」。第一次要回補 2 年 K 線和 60 天籌碼，約 10 分鐘；之後每次約 4–7 分鐘（300 檔）。

### 4. 啟用 GitHub Pages
第一次執行完後，到 repo → Settings → Pages → Source 選 **Deploy from a branch**，Branch 選 **gh-pages / (root)** → Save。約 1 分鐘後網站上線。

### 5. 部署到 Vercel（選用）
1. 把 `vercel.json` 的 `aiedward.github.io` 改成 `<帳號>.github.io`，否則會讀到原作者的資料。
2. 在 Vercel 匯入 repo，Framework Preset 選 **Other**。
3. Settings → Git → Ignored Build Step 填入 `[ "$VERCEL_GIT_COMMIT_REF" != "main" ]`，避免 `gh-pages` 每次更新資料都觸發部署。
4. 開啟 `https://<網址>/api/health`，看到 `"ok":true` 代表報價 API 正常。

### 6. 安裝成 App
- Android 或電腦的 Chrome、Edge：網址列右側的「安裝」圖示
- iPhone Safari：分享 → 加入主畫面

## 每日使用
平日不必動手，排程會自動更新。排程設定在台灣時間 21:40，但 GitHub 不保證準時：2026-12-17 到 12-30 的 10 次排程，實際晚了 4.7–9.8 小時才開始，資料多半在隔天清晨更新。需要當晚看到結果時，請手動執行。

| 需求 | 動作 |
|---|---|
| 當晚就要更新 | 21:30 後到 Actions → 每日資料更新 → Run workflow，或在 Colab「全部執行」 |
| 盤中即時報價 | 用 Vercel 網址開啟，或在 Colab 執行第 ①、⑤ 格 |
| 確認資料正常 | 看網站上方有沒有警告，處理方式見下表 |

資料公布時間：收盤價 14:30、三大法人約 15:00、融資券約 21:00。15:00 後執行也可以，只是融資券會是前一天的資料。

### 異常警告
| 網站顯示 | 意思 | Actions 結果 | 處理方式 |
|---|---|---|---|
| 今日消息面未使用 AI（黃色） | 改用關鍵字評分，並註明原因 | 成功，附警告 | 依原因更換 `ANTHROPIC_API_KEY`，或到 Plans & Billing 儲值，再手動執行一次 |
| 資料已過期（紅色） | 超過 3 個交易日沒有新資料 | 執行後仍過期才失敗 | 看 Actions 是否停止排程或執行失敗 |
| 股票檔數不足（紅色） | 實際評分檔數少於 `universe.yaml` 的設定 | 失敗，但網站仍會更新 | 依缺少的代號檢查：代號錯誤、上櫃股、當天停止交易，或 K 線回補失敗 |

過期與否由瀏覽器依今天的日期判斷，排程整個停掉時也會顯示。交易日會扣除週末與證交所公布的休市日；抓不到休市表時只扣週末，連假可能誤報。新上市、K 線不足 30 根的股票不算缺漏。

## 調整股票池
`config/universe.yaml` 是股票池的唯一設定，Actions、Colab 和本機都讀這個檔案。修改後推送到 `main`，下次執行就會生效。

| 欄位 | 說明 |
|---|---|
| `watchlist` | 自選股，永遠納入（上市普通股） |
| `top_n_by_mcap` | 市值前 N 檔，目前 300；0 = 不納入 |

Colab 第 ② 格的自選股和前 N 檔留空，就使用上述設定；填了只影響當次執行，不會改寫檔案。

> 從舊版筆記本升級：舊版會改寫雲端硬碟裡的 `universe.yaml`，造成第 ① 格 `git pull 失敗`。請在 Colab 執行一次下列指令，把本機改動收進 stash（不會刪除），再從 GitHub 重新開啟筆記本並全部執行。
> ```
> !git -C /content/drive/MyDrive/tw-dashboard -c user.name=colab -c user.email=colab@localhost stash push -- config/universe.yaml tw_dashboard.ipynb
> ```

## 評分方法
每個因子先在股票池內取百分位（0–100），面向分數 = 因子的加權平均，總分 = 五個面向依權重加權。

| 面向 | 因子 |
|---|---|
| 技術 | 20/60 日報酬、均線多頭排列、MACD 柱、RSI 接近 60、ADX 方向、量比、創 20 日新高 |
| 籌碼 | 外資、投信 5/20 日買超占股本；投信連買；融資 5 日增減（反向）；券資比；外資持股變化 |
| 基本 | 月營收 YoY/MoM/累計 YoY、單季 EPS、營益率、同產業本益比與淨值比（反向）、殖利率 |
| 消息 | 近 7 日新聞和重大訊息，Claude Haiku 給 −2～+2 分，近 3 日權重最高 |
| 風險 | 20 日波動、Beta、60 日最大回撤、VaR、融資使用率；處置股扣 40、注意股扣 20 |

訊號：**關注買點** = 總分 ≥ 70 且近 3 日技術翻多；**多頭續抱** = 總分 ≥ 65 且均線多頭；**警示** = 總分 < 40，或跌破季線、MACD 為負且總分 < 50。

## 本機開發
```bash
python -m venv .venv && .venv/Scripts/pip install -r requirements.txt
python -m pytest tests                          # 單元測試（離線）
python -m backend.run_daily --mode watchlist --no-ai   # 跑 10 檔自選股
python tests/run_notebook.py watchlist          # 模擬執行整本筆記本（發佈推到本機暫存 repo）
cd docs && python -m http.server 8080           # 預覽網站
python tools/build_notebook.py                  # 重新產生筆記本
```
如果遇到 SSL 錯誤（防毒軟體攔截 HTTPS），把 certifi 和防毒軟體的憑證合併後，設定 `REQUESTS_CA_BUNDLE` 指向合併後的檔案。

## 檔案結構
```
backend/   config, net, store, fetch_twse, fetch_finmind, fetch_news, indicators,
           scoring, risk, health, export, publish, live_server, run_daily
config/    universe.yaml（自選股、股票池）, weights.json, holdings.json
.github/   workflows/（每日自動更新）
api/       Vercel 即時報價 API（quotes.mjs, health.mjs）
docs/      PWA 前端（index.html, js/, css/, sw.js, manifest）＋ data/（產生的資料，不進 main）
tests/     單元測試、筆記本模擬
tools/     build_notebook.py（筆記本由此產生，請勿直接改 ipynb）
```
