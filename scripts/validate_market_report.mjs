import fs from "node:fs/promises";
import path from "node:path";
import { FileBlob, SpreadsheetFile } from "@oai/artifact-tool";
import {validateJob,validateFiles} from './report_contract.mjs';


const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, "")] = process.argv[i + 1];
if (!args.file) throw new Error("Usage: node validate_market_report.mjs --file <report.xlsx> [--reference <reference.xlsx>] [--job <job.json>] [--preview-dir <dir>]");
if (!args.job || !args.reference) throw new Error('终版校验必须提供--job和--reference，不能跳过配置、结论和母版检查。');
const checkedJob=JSON.parse(await fs.readFile(args.job,'utf8'));
import {review} from './validate_manuscript.mjs';
const contentCheck = validateJob(checkedJob);
review(checkedJob);
await validateFiles(checkedJob,path.dirname(path.resolve(args.job)));

const wb = await SpreadsheetFile.importXlsx(await FileBlob.load(args.file));
const layoutManifest=JSON.parse(await fs.readFile(`${args.file}.layout.json`,'utf8'));
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {conclusionSections,paragraphText} from './report_contract.mjs';
if(Boolean(checkedJob.yoy)!==Boolean(layoutManifest.yoy))throw Error('同比明细与交付页不匹配');
const a=checkedJob.analysis;
const expected=['核心判断：'+(checkedJob.meta.root_cause_status==='incomplete'?'根因分析未完成。':'')+a.executive_summary,...conclusionSections(a).filter(s=>s.items.length).map((s,i)=>(i+1)+'、'+s.title+'\n'+paragraphText(s.items))];
expected.push(expected.length+'、下月策略\n'+a.strategies.map((x,i)=>(i+1)+'. '+x.narrative).join('\n\n'));
if(layoutManifest.fullText!==expected.join('\n\n'))throw Error('正文与任务不一致');
execFileSync(process.env.MARKET_PYTHON||'python',['-B',fileURLToPath(new URL('./validate_brand_layout.py',import.meta.url)),args.file,args.file+'.layout.json'],{stdio:'inherit'});
const summary = await wb.inspect({ kind: "sheet", include: "id,name", maxChars: 6000 });
const names = [...summary.ndjson.matchAll(/"name":"([^"]+)"/g)].map((m) => m[1]);
const required = ["数据说明", "品牌透视表", "品牌链接拆解", "西柚根因证据", "数据展示"];
const missing = required.filter((x) => !names.includes(x));
if (missing.length) throw new Error(`Missing required sheets: ${missing.join(", ")}`);
const fixedOrder = ["数据说明", "品牌透视表", "品牌链接拆解", "西柚根因证据", "数据展示"];
for (let i = 0; i < fixedOrder.length; i += 1) {
  if (names[i + 2] !== fixedOrder[i]) throw new Error(`Unexpected sheet order at ${i + 3}: expected ${fixedOrder[i]}, got ${names[i + 2] || "missing"}`);
}

const errors = await wb.inspect({ kind: "match", searchTerm: "#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A", options: { useRegex: true, maxResults: 300 }, summary: "formula errors", maxChars: 6000 });
if (/"matches":\s*[1-9]/.test(errors.ndjson) || /"cell"/.test(errors.ndjson)) throw new Error(`Formula errors found:\n${errors.ndjson}`);

if (args.job) {
  const job = JSON.parse(await fs.readFile(args.job, "utf8"));
  const meta = job.meta || {};
  const xiyouRequired = Boolean(meta.xiyou_requested || meta.xiyou_available);
  const incompleteAllowed = meta.root_cause_status === "incomplete";
  if (xiyouRequired && !meta.xiyou_completed && !incompleteAllowed) throw new Error("Xiyou evidence gate failed: requested/available but not completed.");
  if (meta.xiyou_completed) {
    const successfulCalls = (job.xiyou_call_manifest || []).filter((x) => x.status === "success");
    if (!successfulCalls.length) throw new Error("Xiyou evidence gate failed: no successful calls in manifest.");
    if (!(job.root_cause_evidence || []).length) throw new Error("Xiyou evidence gate failed: no root-cause evidence rows.");
    const evidenceText = JSON.stringify(job.root_cause_evidence);
    if (!/(自然|广告|SP|SB|SBV|SOR|关键词|流量|订单|BSR)/.test(evidenceText)) throw new Error("Xiyou evidence gate failed: evidence rows lack traffic/advertising/keyword/order signals.");
  }
}

function columnName(index) {
  let n = index;
  let result = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    result = String.fromCharCode(65 + r) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

function normalizeStyle(style) {
  return {
    fill: style?.fill?.color?.value || null,
    bold: Boolean(style?.font?.bold),
    fontFamily: style?.font?.typeface ?? null,
    fontSize: style?.font?.fontSize ?? null,
    wrapText: Boolean(style?.wrapText),
    horizontalAlignment: style?.horizontalAlignment || null,
    topBorder: style?.border?.top?.style || null,
    bottomBorder: style?.border?.bottom?.style || null,
    topBorderColor: style?.border?.top?.color?.value || null,
    bottomBorderColor: style?.border?.bottom?.color?.value || null,
  };
}

async function styleAt(workbook, cell) {
  const result = await workbook.inspect({ kind: "computedStyle", sheetId: workbook.worksheets.items.find(x=>x.name==="环比数据展示")?.name||"数据展示", range: cell, maxChars: 5000 });
  const line = result.ndjson.split(/\r?\n/).find((x) => x.includes('"kind":"computedStyle"'));
  if (!line) throw new Error(`No computed style returned for 数据展示!${cell}`);
  return normalizeStyle(JSON.parse(line).style);
}

if (args.reference) {
  const reference = await SpreadsheetFile.importXlsx(await FileBlob.load(args.reference));
  const anchors = ["A1", "A5", "A6", "J6", "S6", "A7", "S7", "AA6"];
  const keys = ["fill", "bold", "fontSize", "fontFamily", "wrapText", "horizontalAlignment", "topBorder", "bottomBorder", "topBorderColor", "bottomBorderColor"];
  const drift = [];
  for (const anchor of anchors) {
    const expected = await styleAt(reference, anchor);
    const actual = await styleAt(wb, anchor);
    for (const key of keys) if (expected[key] !== actual[key]) drift.push(`${anchor}.${key}: expected=${expected[key]} actual=${actual[key]}`);
  }
  const refDisplay = reference.worksheets.items.find(x=>x.name==="环比数据展示")||reference.worksheets.getItem("数据展示");
  const outDisplay = wb.worksheets.getItem("数据展示");
  for (let col = 1; col <= 32; col += 1) {
    const letter = columnName(col);
    const expected = refDisplay.getRange(`${letter}1`).format.columnWidth;
    const actual = outDisplay.getRange(`${letter}1`).format.columnWidth;
    if (typeof expected === "number" && typeof actual === "number" && Math.abs(expected - actual) > 0.15) drift.push(`${letter}.columnWidth: expected=${expected} actual=${actual}`);
  }
  const aaWidth = outDisplay.getRange("AA1").format.columnWidth;
  if (typeof aaWidth === "number" && aaWidth > 25) drift.push(`AA.columnWidth=${aaWidth}; conclusion panel must span multiple columns instead of one wide cell`);
  for (const row of [1, 5, 6, 7]) {
    const expected = refDisplay.getRange(`A${row}`).format.rowHeight;
    const actual = outDisplay.getRange(`A${row}`).format.rowHeight;
    if (typeof expected === "number" && typeof actual === "number" && Math.abs(expected - actual) > 1.1) drift.push(`row${row}.height: expected=${expected} actual=${actual}`);
  }
  for (let row = 8; row <= 60; row += 1) {
    const height = outDisplay.getRange(`A${row}`).format.rowHeight;
    if (typeof height === "number" && height > 32) drift.push(`row${row}.height=${height}; conclusion text is inflating market-table rows`);
  }
  if (drift.length) throw new Error(`Reference-format gate failed:\n${drift.join("\n")}`);
}

const pivot = await wb.inspect({ kind: "table", range: "'品牌透视表'!A1:U20", include: "values,formulas", tableMaxRows: 20, tableMaxCols: 21, maxChars: 10000 });
const display = await wb.inspect({ kind: "table", range: "'数据展示'!A1:AF70", include: "values,formulas", tableMaxRows: 70, tableMaxCols: 32, maxChars: 22000 });
const links = await wb.inspect({ kind: "table", range: "'品牌链接拆解'!A1:O40", include: "values,formulas", tableMaxRows: 40, tableMaxCols: 15, maxChars: 14000 });
const evidence = await wb.inspect({ kind: "table", range: "'西柚根因证据'!A1:O30", include: "values,formulas", tableMaxRows: 30, tableMaxCols: 15, maxChars: 14000 });
if (args["preview-dir"]) {
  await fs.mkdir(args["preview-dir"], { recursive: true });
  for (const name of names) {
    const img = await wb.render({ sheetName: name, autoCrop: "all", scale: 1, format: "png" });
    await fs.writeFile(path.join(args["preview-dir"], `${name}-validated.png`), new Uint8Array(await img.arrayBuffer()));
  }
}
console.log(summary.ndjson);
console.log(JSON.stringify({contentCheck,conclusionSections:layoutManifest.layout.map(x=>({section:x.key,range:x.range})),note:'结构/内容引用校验通过；因果质量和渲染可读性仍须人工检查。'},null,2));
console.log(errors.ndjson);
console.log("VALIDATION=PASS");
