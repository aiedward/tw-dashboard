"""異常警告：AI 改用備援、資料過期、檔數不足。不連網。"""
import json
import shutil
import subprocess
from types import SimpleNamespace as NS

import pandas as pd
import pytest

from backend import data, export, fetch_news as fnews, fetch_twse as tw, health, run_daily
from backend.config import ROOT
from test_core import make_d

OK_COV = {"expected": 3, "count": 3, "missing": [], "new": []}
OK_NEWS = {"requested": True, "ai": 3, "lexicon": 0, "reason": None}
# 資料日、今天、休市日、應過幾個交易日
DAYS = [
    ("2026-12-30", "2026-12-30", [], 0), ("2026-12-30", "2026-12-31", [], 0),
    ("2026-12-14", "2026-12-18", [], 3), ("2026-12-14", "2026-12-19", [], 4),   # 剛好 3 天與 4 天
    ("2026-12-18", "2026-12-21", [], 0), ("2026-12-18", "2026-12-22", [], 1),   # 跨週末
    ("2026-02-11", "2026-02-23", [], 7), ("2026-02-11", "2026-02-23", [f"2026-02-{d}" for d in range(12, 21)], 0),
]


def codes(alerts):
    return [(a["code"], a["level"]) for a in alerts]


def uni(ranks, listed=None):
    return pd.DataFrame({"code": list(ranks), "mcap_rank": list(ranks.values()),
                         "listed": [(listed or {}).get(c) for c in ranks]})


@pytest.mark.parametrize("start,today,off,want", DAYS)
def test_missed_trading_days(start, today, off, want):
    assert health.missed_trading_days(start, today, off) == want


@pytest.mark.skipif(not shutil.which("node"), reason="需要 Node.js")
def test_browser_counts_days_the_same_way():
    src = (ROOT / "docs/js/util.js").read_text(encoding="utf-8")
    fn = src[src.index("export function missedDays"):src.index("export function toast")].replace("export ", "")
    js = f"{fn};console.log(JSON.stringify({json.dumps([d[:3] for d in DAYS])}.map(a=>missedDays(...a))))"
    out = subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout
    assert json.loads(out) == [d[3] for d in DAYS]


def test_stale_only_after_three_trading_days():
    assert health.build_alerts(OK_COV, OK_NEWS, "2026-12-14", "2026-12-18") == []
    assert codes(health.build_alerts(OK_COV, OK_NEWS, "2026-12-14", "2026-12-19")) == [("stale", "error")]


def test_coverage():
    cfg = {"watchlist": ["1101", "9999"], "top_n_by_mcap": 3}
    u = uni({"2330": 1, "2317": 2, "7777": 3, "1101": 80}, {"7777": "2026-12-01"})
    c = health.coverage(u, ["2330", "2317", "1101"], cfg, "all", "2026-12-31")
    assert c == {"expected": 5, "count": 3, "missing": ["9999"], "new": ["7777"]}
    a = health.build_alerts(c, OK_NEWS, "2026-12-30", "2026-12-31")
    assert codes(a) == [("count", "error")] and "9999" in a[0]["message"] and "7777" not in a[0]["message"]
    # 新股不算缺漏；上市已久卻沒有 K 線就算
    cfg["watchlist"] = ["1101"]
    c = health.coverage(u, ["2330", "2317", "1101"], cfg, "all", "2026-12-31")
    assert health.build_alerts(c, OK_NEWS, "2026-12-30", "2026-12-31") == []
    c = health.coverage(uni({"2330": 1, "2317": 2, "7777": 3, "1101": 80}, {"7777": "2010-01-01"}), ["2330", "2317", "1101"], cfg, "all", "2026-12-31")
    assert c["missing"] == ["7777"]
    # 來源只給 1 檔、不知道缺哪幾檔，也要警告
    c = health.coverage(uni({"1101": 1}), ["1101"], cfg, "all", "2026-12-31")
    assert c["missing"] == [] and codes(health.build_alerts(c, OK_NEWS, "2026-12-30", "2026-12-31")) == [("count", "error")]
    # 自選股模式不受前 N 檔影響
    assert health.coverage(uni({"1101": 80}), ["1101"], cfg, "watchlist", "2026-12-31")["expected"] == 1


@pytest.fixture
def news_env(tmp_path, monkeypatch):
    monkeypatch.setattr(fnews, "CACHE", tmp_path / "news_ai.json")
    monkeypatch.setattr(fnews, "google_news", lambda q: [{"title": q, "link": "", "source": "s", "time": "2026-12-30 10:00", "kind": "news"}])

    def run(error=None, bad=(), key="x", use_ai=True):
        def create(**kw):
            if error and (not bad or any(b in kw["messages"][0]["content"] for b in bad)):
                raise RuntimeError(error)
            return NS(stop_reason="end_turn", content=[NS(type="text", text='{"overall":1,"summary":"a","items":[]}')])
        import anthropic
        monkeypatch.setattr(anthropic, "Anthropic", lambda api_key: NS(messages=NS(create=create)))
        monkeypatch.setattr(fnews, "get_secret", lambda k: key)
        st = {}
        fnews.collect(pd.DataFrame({"code": ["2330", "2317"], "name": ["台積電", "鴻海"]}), None, use_ai=use_ai, log=lambda *a: None, status=st)
        return st, health.build_alerts(OK_COV, st, "2026-12-30", "2026-12-31")
    return run


@pytest.mark.parametrize("kw,level,text", [
    (dict(error="Error code: 401 - invalid x-api-key"), "warning", "API 金鑰無效"),
    (dict(error="Your credit balance is too low"), "warning", "API 額度不足"),
    (dict(error="overloaded"), "warning", "AI 服務呼叫失敗"),
    (dict(key=None), "warning", "未設定 API 金鑰"),
    (dict(use_ai=False), "info", "設定為不使用 AI"),
])
def test_ai_fallback_is_visible(news_env, kw, level, text):
    st, a = news_env(**kw)
    assert st["ai"] == 0 and st["lexicon"] == 2
    assert codes(a) == [("news", level)] and a[0]["title"] == "今日消息面未使用 AI" and text in a[0]["message"]
    assert "401" not in a[0]["message"]          # 不公開原始錯誤


def test_ai_ok_and_partial(news_env):
    st, a = news_env(error="boom", bad=["2317"])
    assert st == {"requested": True, "ai": 1, "lexicon": 1, "reason": "other"}
    assert "2 檔有新聞的股票中，1 檔" in a[0]["message"]
    assert news_env()[1] == []


def test_holidays_and_listing_date(monkeypatch):
    rows = [{"Name": "中華民國開國紀念日", "Date": "1150101", "Description": "依規定放假1日。"},
            {"Name": "國曆新年開始交易日", "Date": "1150102", "Description": "國曆新年開始交易。"},
            {"Name": "農曆春節前最後交易日", "Date": "1150211", "Description": "農曆春節前最後交易。"},
            {"Name": "市場無交易，僅辦理結算交割作業", "Date": "1150212", "Description": ""}]
    monkeypatch.setattr(tw, "get", lambda url: rows)
    assert tw.holidays() == ["2026-01-01", "2026-02-12"]
    assert tw._date8("19940905") == "1994-09-05" and tw._date8("") is None and tw._date8(None) is None


@pytest.mark.parametrize("watch,exit_code", [(list("ABCDE"), 0), (list("ABCDE") + ["9999"], 1)])
def test_daily_run_writes_alerts_and_exit_code(tmp_path, monkeypatch, capsys, watch, exit_code):
    d = make_d(list("ABCDE"))
    e = pd.DataFrame()
    d["market"].update(fut_oi=e, usd=e, vix=e, inst_total=e)
    d.update(latest="2026-12-30", last_all=e, holidays=["2026-01-01"])
    d["events"]["material"] = pd.DataFrame({"code": [], "title": [], "date": []})
    (tmp_path / "stocks").mkdir()
    for m in (export, health):
        monkeypatch.setattr(m, "OUT_DIR", tmp_path)
    monkeypatch.setattr(fnews, "CACHE", tmp_path / "c.json")
    monkeypatch.setattr(fnews, "google_news", lambda q: [{"title": q, "link": "", "source": "s", "time": "2026-12-30 10:00", "kind": "news"}])
    monkeypatch.setattr(fnews, "get_secret", lambda k: None)
    monkeypatch.setattr(health, "today_tw", lambda: "2026-12-31")
    monkeypatch.setattr(data, "update_all", lambda *a: d)
    run_daily.main(watchlist=watch, top_n=0, log=lambda *a: None)
    meta = json.loads((tmp_path / "meta.json").read_text(encoding="utf-8"))
    assert meta["expected"] == len(watch) and meta["stale_days"] == 3 and meta["holidays"] == ["2026-01-01"]
    capsys.readouterr()
    assert health.main() == exit_code
    out = capsys.readouterr().out
    assert "::warning title=今日消息面未使用 AI::" in out and ("::error title=股票檔數不足::" in out) == bool(exit_code)
