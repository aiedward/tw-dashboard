"""股票池設定只有一個來源：config/universe.yaml。不連網。"""
import json

import yaml

from backend.config import CONFIG_DIR, ROOT, load_universe_cfg

CFG = CONFIG_DIR / "universe.yaml"


def run_param_cell(**form):
    """執行筆記本第 ② 格，form 為使用者在表單填的值。"""
    nb = json.loads((ROOT / "tw_dashboard.ipynb").read_text(encoding="utf-8"))
    src = next(s for s in ("".join(c["source"]) for c in nb["cells"]) if s.startswith("#@title ②"))
    for k, v in form.items():
        assert f'{k} = ""' in src
        src = src.replace(f'{k} = ""', f"{k} = {v!r}")
    ns = {}
    exec(src, ns)
    return ns


def test_notebook_defaults_to_config_file():
    before, want = CFG.read_bytes(), yaml.safe_load(CFG.read_text(encoding="utf-8"))
    ns = run_param_cell()
    assert ns["watchlist"] is None and ns["top_n"] is None
    assert ns["cfg"]["top_n_by_mcap"] == want["top_n_by_mcap"]
    assert ns["cfg"]["watchlist"] == want["watchlist"]
    assert CFG.read_bytes() == before


def test_notebook_override_is_for_this_run_only():
    before = CFG.read_bytes()
    ns = run_param_cell(TOP_N="50", WATCHLIST="2330, 2317")
    assert ns["cfg"]["top_n_by_mcap"] == 50 and ns["cfg"]["watchlist"] == ["2330", "2317"]
    assert CFG.read_bytes() == before
    assert load_universe_cfg(top_n=0)["top_n_by_mcap"] == 0      # 0 = 不納入，不可當成沒填


def test_main_passes_overrides(monkeypatch):
    from backend import run_daily

    seen = {}

    def stop(cfg, mode, log):
        seen.update(cfg)
        raise InterruptedError

    monkeypatch.setattr(run_daily.data, "update_all", stop)
    try:
        run_daily.main(watchlist=["2330"], top_n=7)
    except InterruptedError:
        pass
    assert seen["top_n_by_mcap"] == 7 and seen["watchlist"] == ["2330"]
