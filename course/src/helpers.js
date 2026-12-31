const fs = require("fs"), path = require("path");
const { Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, BorderStyle, AlignmentType, VerticalAlign, HeadingLevel, ImageRun, Bookmark } = require("docx");
const { PROMPTS } = require("./shared");
const JH = "微軟正黑體";
const BODY = { ascii: "Times New Roman", hAnsi: "Times New Roman", cs: "Times New Roman", eastAsia: JH };
const HEAD = { ascii: "Arial", hAnsi: "Arial", cs: "Arial", eastAsia: JH };
const MONO = { ascii: "Consolas", hAnsi: "Consolas", cs: "Consolas", eastAsia: JH };
const W = 9026; // A4 扣掉左右 1 吋

// 行內標記：**粗體**、`程式碼`
function runs(t, o = {}) {
  return t.split(/(\*\*[^*]+\*\*|`[^`]+`)/).filter(Boolean).map((s) =>
    s.startsWith("**") ? new TextRun({ text: s.slice(2, -2), bold: true, font: BODY, ...o })
    : s.startsWith("`") ? new TextRun({ text: s.slice(1, -1), ...o, font: MONO, size: (o.size || 24) - 2, color: o.color || "9C2A00" })
    : new TextRun({ text: s, font: BODY, ...o }));
}
const P = (t, o = {}) => new Paragraph({ children: runs(t, o.run), spacing: { line: 360, after: 120 }, ...o.p });
const HEADS = []; // 供目錄預先填入標題與書籤
const H = (lv) => (t) => { const id = `h${HEADS.length + 1}`; HEADS.push({ title: t, level: lv, href: id }); return new Paragraph({ heading: [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3][lv - 1], pageBreakBefore: lv === 1, children: [new Bookmark({ id, children: [new TextRun({ text: t })] })] }); };
const H1 = H(1), H2 = H(2), H3 = H(3);
const line = (c, s = 4) => ({ style: BorderStyle.SINGLE, size: s, color: c });
const none = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const gap = (n = 120) => new Paragraph({ spacing: { before: 0, after: 0, line: n, lineRule: "exact" }, children: [] });

// 單格方塊：指令、提示詞、提醒
function box(children, { fill, bar }) {
  return new Table({
    width: { size: W, type: WidthType.DXA }, columnWidths: [W],
    rows: [new TableRow({ children: [new TableCell({
      width: { size: W, type: WidthType.DXA }, shading: { type: ShadingType.CLEAR, fill, color: "auto" },
      margins: { top: 120, bottom: 120, left: 200, right: 200 },
      borders: { top: none, bottom: none, right: none, left: line(bar, 24) }, children,
    })] })],
  });
}
const label = (t, color) => new Paragraph({ keepNext: true, spacing: { line: 280, after: 60 }, children: [new TextRun({ text: t, bold: true, font: HEAD, size: 21, color })] });
const cmd = (title, text) => [box([label(title, "404040"), ...text.split("\n").map((l) => new Paragraph({ spacing: { line: 290, after: 0 }, children: [new TextRun({ text: l || " ", font: MONO, size: 21 })] }))], { fill: "F2F2F2", bar: "7F7F7F" }), gap(180)];
const prompt = (id) => {
  const [t, mode, text] = PROMPTS[id];
  return [box([label(`提示詞 ${id}　${t}（${mode}）`, "1F4E79"), ...text.split("\n").filter(Boolean).map((l) => P(l, { p: { spacing: { line: 320, after: 40 } } }))], { fill: "EAF2FA", bar: "2E75B6" }), gap(180)];
};
const rawPrompt = (t, text) => [box([label(t, "1F4E79"), ...text.split("\n").filter(Boolean).map((l) => P(/^#/.test(l) ? `**${l}**` : l, { p: { keepNext: /^#/.test(l), spacing: { line: 320, before: /^#/.test(l) ? 120 : 0, after: 40 } } }))], { fill: "EAF2FA", bar: "2E75B6" }), gap(180)];
const note = (t, text) => [box([label(t, "8A5A00"), P(text, { p: { spacing: { line: 320, after: 0 } } })], { fill: "FFF6E0", bar: "E0A100" }), gap(180)];
const step = (n, t) => new Paragraph({ spacing: { line: 360, after: 120 }, indent: { left: 960, hanging: 960 }, children: [new TextRun({ text: `步驟 ${n}　`, bold: true, font: HEAD, color: "2E75B6" }), ...runs(t)] });

function table(head, rows, widths, { size = 21, center = [] } = {}) {
  const sum = widths.reduce((a, b) => a + b, 0), ws = widths.map((w) => Math.round((w / sum) * W));
  ws[ws.length - 1] += W - ws.reduce((a, b) => a + b, 0);
  const b = line("BFBFBF"), borders = { top: b, bottom: b, left: b, right: b };
  const cell = (t, i, h) => new TableCell({
    width: { size: ws[i], type: WidthType.DXA }, borders, verticalAlign: VerticalAlign.CENTER,
    margins: { top: 70, bottom: 70, left: 110, right: 110 },
    shading: h ? { type: ShadingType.CLEAR, fill: "2E75B6", color: "auto" } : undefined,
    children: [new Paragraph({ alignment: center.includes(i) || h ? AlignmentType.CENTER : AlignmentType.LEFT, spacing: { line: 290, after: 0 },
      children: h ? [new TextRun({ text: t, bold: true, color: "FFFFFF", font: HEAD, size })] : runs(String(t), { size }) })],
  });
  return [new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: ws, rows: [
    new TableRow({ tableHeader: true, cantSplit: true, children: head.map((t, i) => cell(t, i, true)) }),
    ...rows.map((r) => new TableRow({ cantSplit: true, children: r.map((t, i) => cell(t, i, false)) }))] }), gap(200)];
}
let figN = 0;
function img(file, caption, w = 600) {
  const data = fs.readFileSync(path.join(__dirname, "img", file));
  const iw = data.readUInt32BE(16), ih = data.readUInt32BE(20);
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 60 }, children: [new ImageRun({ type: "png", data, transformation: { width: w, height: Math.round((w * ih) / iw) }, altText: { title: caption, description: caption, name: file } })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { line: 300, after: 200 }, children: [new TextRun({ text: `圖 ${++figN}　${caption}`, font: BODY, size: 21, color: "595959" })] }),
  ];
}
module.exports = { HEADS, P, H1, H2, H3, cmd, prompt, rawPrompt, note, step, table, img, gap, runs, BODY, HEAD, MONO, W };
