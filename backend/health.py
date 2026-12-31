"""資料健康檢查：AI 改用備援、資料過期、檔數不足。

每日更新把結果寫進 meta.json 給網站顯示；發佈後執行 `python -m backend.health`，
有 error 就以代碼 1 結束，讓 GitHub Actions 標示失敗。
"""
from __future__ import annotations

import json
import sys
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from .config import OUT_DIR

STALE_DAYS = 3          # 超過幾個交易日未更新就警告
NEW_LISTING_DAYS = 60   # 上市未滿幾天（日曆日）視為新股，K 線不足 30 根屬正常
AI_REASON = {"auth": "API 金鑰無效", "billing": "API 額度不足", "no_key": "未設定 API 金鑰", "other": "AI 服務呼叫失敗"}


def missed_trading_days(data_date: str, today: str, holidays=()) -> int:
    """資料日之後、今天之前，已經過了幾個交易日（docs/js/util.js 的 missedDays 用同一套規則）。"""
    d, end, off, n = date.fromisoformat(data_date), date.fromisoformat(today), set(holidays), 0
    while (d := d + timedelta(days=1)) < end:
        n += d.weekday() < 5 and d.isoformat() not in off
    return n


def coverage(universe, scored, cfg: dict, mode: str, today: str) -> dict:
    """應有檔數 = 市值前 N 檔 + 不在其中的自選股；universe 是評分前選出的股票池。"""
    scored, n = set(scored), cfg["top_n_by_mcap"] if mode == "all" else 0
    watch = set(cfg["watchlist"])
    top = set(universe.loc[universe["mcap_rank"] <= n, "code"])
    cutoff = (date.fromisoformat(today) - timedelta(days=NEW_LISTING_DAYS)).isoformat()
    listed = dict(zip(universe["code"], universe["listed"])) if "listed" in universe else {}
    lost = (top | watch) - scored
    new = {c for c in lost if isinstance(listed.get(c), str) and listed[c] >= cutoff}
    return {"expected": n + len(watch - top), "count": len(scored), "missing": sorted(lost - new), "new": sorted(new)}


def build_alerts(cov: dict, news: dict, data_date: str, today: str, holidays=()) -> list[dict]:
    """回傳 [{code, level, title, message}]；level：error 會讓工作失敗，warning 與 info 不會。"""
    out = []
    missed = missed_trading_days(data_date, today, holidays)
    if missed > STALE_DAYS:
        out.append({"code": "stale", "level": "error", "title": "資料已過期",
                    "message": f"資料日 {data_date}，已有 {missed} 個交易日未更新。"})
    if cov["count"] + len(cov["new"]) < cov["expected"]:
        miss = cov["missing"]
        names = f"缺少：{'、'.join(miss[:10])}{f' 等 {len(miss)} 檔' if len(miss) > 10 else ''}。" if miss else ""
        out.append({"code": "count", "level": "error", "title": "股票檔數不足",
                    "message": f"應有 {cov['expected']} 檔，實際 {cov['count']} 檔。{names}百分位分數可能失準。"})
    ai, lex = news.get("ai", 0), news.get("lexicon", 0)
    if lex:
        requested = news.get("requested", True)
        why = f"原因：{AI_REASON.get(news.get('reason'), AI_REASON['other'])}。" if requested else "這次更新設定為不使用 AI。"
        title = "今日消息面未使用 AI" if not ai else "今日消息面部分未使用 AI"
        how = "已改用關鍵字評分。" if not ai else f"{ai + lex} 檔有新聞的股票中，{lex} 檔改用關鍵字評分。"
        out.append({"code": "news", "level": "warning" if requested else "info", "title": title, "message": how + why})
    return out


def today_tw() -> str:
    return datetime.now(ZoneInfo("Asia/Taipei")).date().isoformat()


def main() -> int:
    alerts = json.loads((OUT_DIR / "meta.json").read_text(encoding="utf-8")).get("alerts")
    if alerts is None:
        print("::error::meta.json 沒有 alerts 欄位，無法判斷資料是否正常")
        return 1
    for a in alerts:
        kind = {"error": "error", "warning": "warning"}.get(a["level"], "notice")
        print(f"::{kind} title={a['title']}::{a['message']}")
    if not alerts:
        print("資料檢查正常")
    return int(any(a["level"] == "error" for a in alerts))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())
