// 產生講義用的流程圖與統計圖：node build_figs.js <chart.umd.js 路徑>
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), D = require("./shared");
(async () => {
  const lib = fs.readFileSync(process.argv[2], "utf8");
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1150, height: 900 }, deviceScaleFactor: 2 });
  await p.setContent(fs.readFileSync(path.join(__dirname, "figs.html"), "utf8").replace('<script src="chart.js"></script>', () => `<script>${lib}</script>`));
  await p.evaluate(({ RUNS, HIST }) => draw({ RUNS, HIST }), D);
  for (const id of ["loop", "arch", "lag", "news", "hist"]) await (await p.$("#" + id)).screenshot({ path: path.join(__dirname, "img", `fig_${id}.png`) });
  await b.close();
})();
