"""離線單元測試：指標、評分範圍、JSON 清理、數字解析。不連網。"""
import json

import numpy as np
import pandas as pd
import pytest

from backend import indicators as ind
from backend import scoring
from backend.export import _clean
from backend.net import num, roc_to_iso


def fake_prices(code, n=260, seed=0, drift=0.0005):
    rng = np.random.default_rng(seed)
    c = 100 * np.exp(np.cumsum(rng.normal(drift, 0.02, n)))
    dates = pd.bdate_range("2025-06-01", periods=n).strftime("%Y-%m-%d")
    return pd.DataFrame({"date": dates, "code": code, "open": c * 0.995, "high": c * 1.01,
                         "low": c * 0.99, "close": c, "volume": rng.integers(1e6, 5e6, n).astype(float)})


def test_num_and_roc():
    assert num("1,234.5") == 1234.5
    assert num("--") is None and num("") is None and num(None) is None
    assert num("-0.76") == -0.76
    assert roc_to_iso("1151123") == "2026-11-23"
    assert roc_to_iso("115/01/05") == "2026-01-05"


def test_rsi_bounds_and_trend():
    up = pd.Series(np.linspace(10, 20, 50))
    assert ind.rsi(up).iloc[-1] > 95
    r = ind.rsi(pd.Series(np.random.default_rng(1).normal(0, 1, 300).cumsum() + 100))
    assert r.between(0, 100).all()


def test_add_all_columns():
    df = ind.add_all(fake_prices("A").set_index("date"))
    for c in ["ma20", "macd_hist", "rsi", "bb_pct", "atr", "adx", "k", "d", "vol_ratio"]:
        assert c in df and df[c].iloc[-1] == df[c].iloc[-1]  # 非 NaN
    assert (df["atr"].dropna() > 0).all()
    # MA20 與 pandas rolling 一致
    assert df["ma20"].iloc[-1] == pytest.approx(df["close"].tail(20).mean())


def test_pr_and_scores_range():
    s = pd.Series([1, 2, 3, np.nan])
    p = scoring.pr(s)
    assert p.iloc[2] == 100 and p.iloc[3] == 50
    assert scoring.pr(s, False).iloc[0] == 100


def make_d(codes):
    px = pd.concat([fake_prices(c, seed=i, drift=0.002 * (i - 2)) for i, c in enumerate(codes)])
    dates = sorted(px["date"].unique())
    chips = pd.DataFrame([{"date": d, "code": c, "foreign": (i - 2) * 1e5, "trust": i * 1e4, "dealer": 0,
                           "margin_bal": 1000 + j, "short_bal": 50, "margin_use": 10.0 + i}
                          for j, d in enumerate(dates[-30:]) for i, c in enumerate(codes)])
    uni = pd.DataFrame({"code": codes, "name": codes, "industry": ["半導體", "半導體", "航運", "航運", "金融保險"],
                        "shares": 1e9, "mcap": 1e11, "mcap_rank": range(1, 6), "tags": [["自選"]] * 5})
    fund = pd.DataFrame({"code": codes, "rev_yoy": [10, 20, -5, 3, 0], "rev_mom": 1.0, "rev_cum_yoy": [5, 8, -2, 1, 0],
                         "eps_q": [3, 2, 1, 0.5, 0.2], "op_margin": [40, 20, 10, 5, 30], "pe": [20, 15, 8, 30, 12],
                         "yield": [2, 3, 6, 1, 5], "pb": [5, 3, 1, 2, 1]})
    taiex = pd.DataFrame({"date": dates, "close": np.linspace(20000, 23000, len(dates))})
    ev = {"disposition": pd.DataFrame({"code": ["E"]}), "attention": pd.DataFrame(), "material": pd.DataFrame()}
    return {"prices": px, "chips": chips, "qfiis": pd.DataFrame(), "universe": uni, "fund": fund,
            "events": ev, "market": {"taiex": taiex}}


def test_compute_full():
    codes = list("ABCDE")
    d = make_d(codes)
    frames = scoring.stock_frames(d["prices"])
    S = scoring.compute(d, frames, {"A": 2.0, "B": -2.0}, {"tech": 30, "chip": 30, "fund": 20, "news": 10, "risk": 10})
    for k in scoring.DIMS + ["total"]:
        assert S[k].between(0, 100).all(), k
    assert S.loc["A", "news"] == 100 and S.loc["B", "news"] == 0
    assert S.loc["E", "signal"] == "處置"
    assert S.loc["E", "risk"] <= 60
    assert (S["stop"] < S["close"]).all() and (S["target"] > S["close"]).all()
    # 權重全給技術 → 總分 = 技術分
    S2 = scoring.compute(d, frames, {}, {"tech": 1, "chip": 0, "fund": 0, "news": 0, "risk": 0})
    assert (S2["total"] - S2["tech"]).abs().max() < 0.11


def test_portfolio_and_light():
    from backend import risk
    codes = list("ABCDE")
    d = make_d(codes)
    frames = scoring.stock_frames(d["prices"])
    S = scoring.compute(d, frames, {}, {"tech": 1, "chip": 1, "fund": 1, "news": 1, "risk": 1})
    h = {"capital": 1e6, "positions": [{"code": "A", "shares": 1000, "cost": 90}, {"code": "Z", "shares": 1, "cost": 1}]}
    p = risk.portfolio(h, frames, S, d["universe"])
    assert p["positions"][1]["error"]
    assert sum(r["weight"] for r in p["positions"] if "weight" in r) == pytest.approx(100)
    m = risk.market_light({"taiex": d["market"]["taiex"]}, None)
    assert m["light"] in ("green", "yellow", "red")


def test_clean_json():
    o = _clean({"a": np.float64("nan"), "b": np.int64(3), "c": [np.bool_(True), 1.23456789]})
    assert json.loads(json.dumps(o)) == {"a": None, "b": 3, "c": [True, 1.2346]}


def test_newer_close_uses_mi_index_when_openapi_lags(monkeypatch):
    from datetime import datetime
    from backend import data

    last = pd.DataFrame({"date": ["2026-12-16"] * 2, "code": ["2330", "2317"],
                         "close": [100.0, 50.0], "change": [1.0, -1.0]})
    calls = []

    def fake_daily(d):
        calls.append(d)
        if d != "20261217":
            return None
        return {"prices": pd.DataFrame({"date": ["2026-12-17"] * 2, "code": ["2330", "2317"],
                                        "open": [101.0, 49.0], "high": [103.0, 50.0], "low": [100.0, 48.0],
                                        "close": [102.0, 49.0], "volume": [1.0, 1.0], "value": [1.0, 1.0]}),
                "taiex": 1.0, "breadth": {}}

    monkeypatch.setattr(data.tw, "daily_by_date", fake_daily)
    # 12/18 凌晨 2:37 執行：15:00 前，從 12/17 開始找
    out = data.newer_close(last, log=lambda *_: None, now=datetime(2026, 12, 18, 2, 37))
    assert out["date"].max() == "2026-12-17"
    assert calls == ["20261217"]
    assert out.set_index("code")["change"].to_dict() == {"2330": 2.0, "2317": -1.0}

    # 當天晚上 21:40 執行：從當天找
    calls.clear()
    out = data.newer_close(last, log=lambda *_: None, now=datetime(2026, 12, 17, 21, 40))
    assert out["date"].max() == "2026-12-17" and calls == ["20261217"]

    # 證交所還沒有新資料 → 沿用原本的 last
    monkeypatch.setattr(data.tw, "daily_by_date", lambda d: None)
    out = data.newer_close(last, log=lambda *_: None, now=datetime(2026, 12, 17, 21, 40))
    assert out is last
