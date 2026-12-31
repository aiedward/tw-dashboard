// 產生講義：NODE_PATH=$(npm root -g) node build_docx.js
const fs = require("fs"), path = require("path");
const { Document, Packer, Paragraph, TextRun, Header, Footer, PageNumber, AlignmentType, TableOfContents, BorderStyle } = require("docx");
const { BODY, HEAD, HEADS } = require("./helpers");
const T = "Vibe Coding 實戰：用 Claude Code 打造台股儀表板";
const c = (text, size, color, o = {}) => new Paragraph({ alignment: AlignmentType.LEFT, spacing: { before: o.before || 0, after: o.after || 120, line: o.line || 360 }, border: o.border, children: [new TextRun({ text, size, color, bold: o.bold, font: HEAD })] });
const cover = [
  c("Claude Code 手把手教學講義", 28, "2E75B6", { before: 2600, after: 200, bold: true }),
  c("Vibe Coding 實戰", 72, "1F4E79", { bold: true, after: 60, line: 480 }),
  c("用 Claude Code 打造會自動更新的台股儀表板", 36, "1F4E79", { bold: true, after: 400, line: 480, border: { bottom: { style: BorderStyle.SINGLE, size: 18, color: "2E75B6", space: 14 } } }),
  c("適用對象：沒有程式基礎的學員", 24, "404040"),
  c("課程時數：6 小時，8 個單元，18 個提示詞", 24, "404040"),
  c("教學案例：tw-dashboard（GitHub Pages 與 Vercel 實際上線專案）", 24, "404040", { after: 2400 }),
  c("先知智能 / 人工智慧博士 鄭育誠 AI 教學顧問團隊", 24, "1F4E79", { bold: true }),
  c("2026 年 12 月 31 日版", 22, "666666"),
  c("本教材僅供教學使用，內容不構成投資建議。", 22, "666666"),
];
const body = [1, 2, 3, 4].flatMap((n) => require(`./content_part${n}`));
// toc.json 由 toc_pages.py 依 PDF 預覽產生；Word 開啟後可再按 F9 更新成實際頁碼
const tocFile = path.join(__dirname, "toc.json");
const pages = fs.existsSync(tocFile) ? JSON.parse(fs.readFileSync(tocFile, "utf8")) : {};
const toc = [
  new Paragraph({ pageBreakBefore: true, spacing: { after: 200 }, children: [new TextRun({ text: "目錄", bold: true, size: 40, color: "1F4E79", font: HEAD })] }),
  new TableOfContents("目錄", { hyperlink: true, headingStyleRange: "1-2", cachedEntries: HEADS.filter((h) => h.level < 3).map((h) => ({ ...h, page: pages[h.title] || 0 })) }),
  new Paragraph({ spacing: { before: 200 }, children: [new TextRun({ text: "頁碼會因電腦字型略有差異。在 Word 開啟時若詢問是否更新欄位，請選「是」；也可以按 Ctrl 加 A 全選後按 F9 更新。", size: 20, color: "666666", font: BODY })] }),
];
const hs = (size, color, lv, before, after) => ({ run: { font: HEAD, size, bold: true, color }, paragraph: { spacing: { before, after, line: 400 }, keepNext: true, keepLines: true, outlineLevel: lv } });
const tocStyle = (id, left, bold) => ({ id, name: id === "TOC1" ? "toc 1" : "toc 2", basedOn: "Normal", next: "Normal", run: { font: BODY, size: 22, bold }, paragraph: { indent: { left }, spacing: { before: bold ? 60 : 0, after: 0, line: 270 }, tabStops: [{ type: "right", position: 9026, leader: "dot" }] } });
const doc = new Document({
  creator: "先知智能 鄭育誠 AI 教學顧問團隊", title: T, description: "Claude Code 手把手教學講義", features: { updateFields: process.env.UPDATE_FIELDS === "1" },
  styles: { paragraphStyles: [tocStyle("TOC1", 0, true), tocStyle("TOC2", 360, false)], default: { document: { run: { font: BODY, size: 24, language: { eastAsia: "zh-TW", value: "en-US" } } }, heading1: hs(40, "1F4E79", 0, 0, 240), heading2: hs(34, "2E75B6", 1, 320, 160), heading3: hs(28, "404040", 2, 240, 120) } },
  sections: [{
    properties: { titlePage: true, page: { size: { width: 11906, height: 16838 }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } },
    headers: { first: new Header({ children: [new Paragraph({ children: [] })] }), default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: `先知智能｜${T}`, size: 20, color: "666666", font: BODY })] })] }) },
    footers: { first: new Footer({ children: [new Paragraph({ children: [] })] }), default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: ["第 ", PageNumber.CURRENT, " 頁"].map((x) => new TextRun({ children: [x], size: 20, color: "666666", font: BODY })) })] }) },
    children: [...cover, ...toc, ...body],
  }],
});
const out = process.argv[2] || path.join(__dirname, "..", "Vibe_Coding_實戰講義_台股儀表板.docx");
Packer.toBuffer(doc).then((b) => { fs.writeFileSync(out, b); console.log(out, b.length); });
