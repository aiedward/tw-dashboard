"""由 PDF 預覽找出各標題頁碼，寫入 toc.json。用法：python3 toc_pages.py 預覽.pdf 標題清單.json"""
import json, re, subprocess, sys
pages = subprocess.run(["pdftotext", "-layout", sys.argv[1], "-"], capture_output=True, text=True).stdout.split("\f")
sq = lambda s: re.sub(r"\s+", "", s)
lines = [[sq(l) for l in p.splitlines()] for p in pages]
out, start = {}, next(i for i, p in enumerate(lines) if any(l == sq("前言 這份講義怎麼用") for l in p) and i > 1)
for t in json.load(open(sys.argv[2])):
    start = next(i for i in range(start, len(lines)) if sq(t) in lines[i])
    out[t] = start + 1
json.dump(out, open("toc.json", "w"), ensure_ascii=False, indent=1)
print(len(out), "個標題")
