#!/usr/bin/env bash
# 重新產生講義與簡報。用法：bash build.sh <chart.umd.js 路徑> <gh-pages 的 data 資料夾>
set -euo pipefail
cd "$(dirname "$0")"; export NODE_PATH="$(npm root -g)"
CHART=$1; DATA=$2; T=$(mktemp -d); F="../Vibe_Coding_實戰講義_台股儀表板.docx"
node build_figs.js "$CHART"
node -e 'for(const n of [1,2,3,4])require("./content_part"+n);console.log(JSON.stringify(require("./helpers").HEADS.filter(h=>h.level<3).map(h=>h.title)))' > "$T/heads.json"
for i in 1 2; do  # 第 1 次取得頁碼，第 2 次寫入目錄
  node build_docx.js "$T/h.docx"
  soffice --headless --convert-to pdf --outdir "$T" "$T/h.docx" >/dev/null 2>&1
  python3 toc_pages.py "$T/h.pdf" "$T/heads.json"
done
node build_docx.js "$F"; zip -qd "$F" '*/' || true
[ -f build_slides.js ] && node build_slides.js "$CHART" "$DATA"
echo "預覽 PDF：$T/h.pdf"
