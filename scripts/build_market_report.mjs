import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import fs from "node:fs/promises";
import path from "node:path";
import { FileBlob, SpreadsheetFile, Workbook } from "@oai/artifact-tool";
import { validateJob, validateFiles, textRows, conclusionSections, paragraphText } from './report_contract.mjs';
import { loadReferenceProfile, applyReferenceProfile } from './reference_layout.mjs';

const COLORS = {
  navy: "#1F4E78", white: "#FFFFFF", green: "#A9D18E", greenLight: "#E2F0D9",
  blue: "#D9EAF7", gold: "#F9E399", sand: "#FFF2CC", gray: "#F2F2F2",
  redLight: "#FCE4D6", border: "#B4C6E7", red: "#9C0006", darkGreen: "#006100",
  company: "#9DC3E6", competitor: "#C6E0B4", surge: "#FFD966", entrant: "#F4B183",
  canonicalTitle: "#C7E4B3", previousBand: "#F8CDAB", currentBand: "#E3F1D9",
  compareBand: "#FCF1CC", canonicalBorder: "#1F2329", conclusionBody: "#F6FBF4",
};

function argsOf(argv) {
  const out = {};
  for (let i = 2; i < argv.length; i += 2) out[argv[i].replace(/^--/, "")] = argv[i + 1];
  return out;
}

function colLetter(n) {
  let value = n;
  let out = "";
  while (value > 0) {
    const r = (value - 1) % 26;
    out = String.fromCharCode(65 + r) + out;
    value = Math.floor((value - 1) / 26);
  }
  return out;
}

function safeSheetName(label, fallback) {
  const name = `${label || fallback}源数据`.replace(/[\\/?*:[\]]/g, "-");
  return name.slice(0, 31);
}

function n(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function text(value) {
  return value == null ? "" : String(value);
}

function included(row) {
  return row.included !== false && String(row.included).toLowerCase() !== "false";
}

function analysisSales(row) {
  return n(row.monthly_sales_analysis ?? row.monthly_sales_raw);
}

function analysisRevenue(row) {
  if (typeof row.monthly_revenue_analysis === "number" && Number.isFinite(row.monthly_revenue_analysis)) return row.monthly_revenue_analysis;
  const raw = n(row.monthly_revenue_raw);
  return raw;
}

function normalizeRows(rows) {
  return (rows || []).map((row) => ({
    ...row,
    asin: text(row.asin).trim(),
    parent_source_missing: !text(row.parent_asin).trim(),
    parent_asin: text(row.parent_asin || row.asin).trim(),
    brand: text(row.brand || "未识别品牌").replace(/\s+/g, " ").trim(),
    included: included(row),
    raw: row.raw && typeof row.raw === "object" ? row.raw : {},
  }));
}

function aggregateBrands(previous, current, previousDays, currentDays) {
  const map = new Map();
  for (const [period, rows, days] of [["previous", previous, previousDays], ["current", current, currentDays]]) {
    for (const row of rows.filter(included)) {
      if (!map.has(row.brand)) map.set(row.brand, {
        brand: row.brand, previous: 0, current: 0, previousRevenue: 0, currentRevenue: 0,
        previousAsins: new Set(), currentAsins: new Set(), previousParents: new Set(), currentParents: new Set(),
      });
      const item = map.get(row.brand);
      item[period] += analysisSales(row) / days;
      item[`${period}Revenue`] += analysisRevenue(row) / days;
      item[`${period}Asins`].add(row.asin);
      item[`${period}Parents`].add(row.parent_asin);
    }
  }
  return [...map.values()].map((r) => ({
    ...r,
    previousAsinCount: r.previousAsins.size, currentAsinCount: r.currentAsins.size,
    previousParentCount: r.previousParents.size, currentParentCount: r.currentParents.size,
  })).sort((a, b) => b.current - a.current || b.previous - a.previous || a.brand.localeCompare(b.brand));
}

function brandReconciliation(previous, current, previousDays, currentDays, brandAgg) {
  const byBrand = new Map();
  for (const row of brandAgg) byBrand.set(row.brand, { ...row });
  const maps = (rows, days) => {
    const result = new Map();
    for (const row of rows.filter(included)) {
      if (!result.has(row.brand)) result.set(row.brand, new Map());
      result.get(row.brand).set(row.asin, {
        sales: analysisSales(row) / days, parent: row.parent_asin, bsr: row.sub_bsr ?? row.bsr ?? null,
        price: n(row.price_snapshot) || null, title: row.title || row.raw?.["商品标题"] || "",
      });
    }
    return result;
  };
  const p = maps(previous, previousDays); const c = maps(current, currentDays);
  return brandAgg.map((agg, index) => {
    const pm = p.get(agg.brand) || new Map(); const cm = c.get(agg.brand) || new Map();
    const same = [...pm.keys()].filter((asin) => cm.has(asin));
    const entered = [...cm.keys()].filter((asin) => !pm.has(asin));
    const exited = [...pm.keys()].filter((asin) => !cm.has(asin));
    const sameDelta = same.reduce((s, asin) => s + cm.get(asin).sales - pm.get(asin).sales, 0);
    const enteredSales = entered.reduce((s, asin) => s + cm.get(asin).sales, 0);
    const exitedSales = exited.reduce((s, asin) => s + pm.get(asin).sales, 0);
    let judgment = "数量稳定；以持续链接变化为主";
    if (agg.currentAsinCount > agg.previousAsinCount) judgment = "数量扩张；新增链接贡献必须单列";
    else if (agg.currentAsinCount < agg.previousAsinCount) judgment = "数量收缩；持续、退出与轮换贡献分开解释";
    else if (!same.length && (entered.length || exited.length)) judgment = "数量稳定但入榜链接全部轮换；不可直接写父体增长";
    else if (entered.length || exited.length) judgment = "数量稳定但有链接轮换；持续与轮换分开解释";
    return { ...agg, currentRank: agg.current ? index + 1 : null, sameDelta, enteredSales, exitedSales, judgment, previousMap: pm, currentMap: cm };
  });
}

function autoParentRows(previous, current, previousDays, currentDays) {
  const byKey = new Map();
  const add = (period, rows, days) => {
    for (const row of rows.filter(included)) {
      const key = `${row.brand}\u0000${row.parent_asin}`;
      if (!byKey.has(key)) byKey.set(key, { brand: row.brand, parent_asin: row.parent_asin, previous: [], current: [] });
      byKey.get(key)[period].push({ asin: row.asin, sales: analysisSales(row) / days });
    }
  };
  add("previous", previous, previousDays);
  add("current", current, currentDays);
  return [...byKey.values()].map((item) => {
    const p = item.previous.reduce((s, r) => s + r.sales, 0);
    const c = item.current.reduce((s, r) => s + r.sales, 0);
    const pAsins = new Set(item.previous.map((r) => r.asin));
    const cAsins = new Set(item.current.map((r) => r.asin));
    const continuity = p && c ? (pAsins.size === cAsins.size && [...pAsins].every((x) => cAsins.has(x)) ? "持续父体/同子体" : "持续父体/子体替换") : c ? "新增父体" : "退出父体";
    return {
      brand: item.brand, parent_asin: item.parent_asin, previous_sales: p, current_sales: c,
      sales_change: c - p,
      child_changes: `上期：${[...pAsins].filter(Boolean).join(", ") || "—"}\n本期：${[...cAsins].filter(Boolean).join(", ") || "—"}`,
      continuity, source_conflict: "", evidence_summary: "仅源数据计算，外部根因待补充",
      judgment: continuity.includes("替换") ? "先按父体连续性判断，避免把子体替换写成增长" : "按父体销量变化继续核验",
      confidence: p && c ? "中" : "低",
    };
  }).sort((a, b) => Math.abs(b.sales_change) - Math.abs(a.sales_change));
}

function defaultAnalysis(job, brandAgg) {
  const previousTotal = brandAgg.reduce((s, r) => s + r.previous, 0);
  const currentTotal = brandAgg.reduce((s, r) => s + r.current, 0);
  const delta = currentTotal - previousTotal;
  const pct = previousTotal ? delta / previousTotal : null;
  const fmtPct = pct == null ? "不可比" : `${(pct * 100).toFixed(1)}%`;
  const movers = brandAgg.map((r) => ({ ...r, change: r.current - r.previous })).sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
  const top = brandAgg.slice(0, 5).map((r) => ({ subject: r.brand, conclusion: "本期头部品牌，需下钻父体与流量证据。", evidence: `日销量 ${r.previous.toFixed(1)} → ${r.current.toFixed(1)}`, confidence: "中", next_check: "核验父体、BSR、流量、价格与广告" }));
  const growth = movers.filter((r) => r.change > 0).slice(0, 4).map((r) => ({ subject: r.brand, conclusion: "销量增长已由源数据验证，具体原因需结合父体与外部证据。", evidence: `日销量增加 ${r.change.toFixed(1)}`, confidence: "中", next_check: "拆分持续/新增父体贡献" }));
  const entrants = brandAgg.filter((r) => !r.previous && r.current).map((r) => ({ subject: r.brand, conclusion: "本期进入样本，不等于真实新品。", evidence: `本期日销量 ${r.current.toFixed(1)}`, confidence: "低", next_check: "核验上架时间与上期可见性" }));
  const shares = brandAgg.map((r) => currentTotal ? r.current / currentTotal : 0);
  const previousSorted = [...brandAgg].sort((a,b)=>b.previous-a.previous);
  const topShare = (rows, key, count, total) => total ? rows.slice(0,count).reduce((s,r)=>s+r[key],0)/total : 0;
  const top2Previous = topShare(previousSorted,"previous",2,previousTotal); const top2Current = topShare(brandAgg,"current",2,currentTotal);
  const hhi = shares.reduce((s,x)=>s+(x*100)**2,0);
  return {
    market_summary: [{ subject: "市场", conclusion: `样本日销量${delta >= 0 ? "增长" : "下降"}${Math.abs(delta).toFixed(1)}，变化率${fmtPct}；Top2份额${(top2Previous*100).toFixed(1)}%→${(top2Current*100).toFixed(1)}%，本期HHI ${hhi.toFixed(0)}。`, evidence: "基于完整纳入样本；集中度下降不自动等于长尾普遍受益", confidence: "中", next_check: "完成品牌与父体分析后重写市场总结" }],
    head_brands: top, growth_brands: growth, core_competitors: [], entrants,
    company_brand: [], strategies: [], caveats: (job.analysis?.caveats || []),
  };
}

function titleBand(sheet, range, value) {
  sheet.mergeCells(range);
  const cell = range.split(":")[0];
  sheet.getRange(cell).values = [[value]];
  sheet.getRange(range).format = { fill: COLORS.greenLight, font: { bold: true, color: "#000000", size: 16 }, horizontalAlignment: "center", verticalAlignment: "center", borders: { preset: "outside", style: "medium", color: "#548235" } };
  sheet.getRange(range).format.rowHeight = 30;
}

function sectionBand(sheet, range, value) {
  sheet.mergeCells(range);
  sheet.getRange(range.split(":")[0]).values = [[value]];
  sheet.getRange(range).format = { fill: COLORS.green, font: { bold: true, size: 12 }, borders: { preset: "outside", style: "thin", color: COLORS.border } };
}

function styleHeader(range, fill = COLORS.blue) {
  range.format = { fill, font: { bold: true }, horizontalAlignment: "center", verticalAlignment: "center", wrapText: true, borders: { preset: "all", style: "thin", color: COLORS.border } };
  range.format.rowHeight = 34;
}

function styleTable(range) {
  range.format = { verticalAlignment: "center", borders: { preset: "all", style: "thin", color: COLORS.border } };
}

function buildSourceSheet(sheet, rows, days, tableName, currency) {
  const rawHeaders = [];
  const seen = new Set();
  for (const row of rows) for (const key of Object.keys(row.raw)) if (!seen.has(key)) { seen.add(key); rawHeaders.push(key); }
  const std = ["标准ASIN", "标准品牌", "分析父ASIN", "父体回退标记", "纳入标记", "排除/异常原因", "原始月销量", "分析月销量", "月销售额原值", "分析月销售额", "价格快照", "日销量(估算)", "日销售额(估算)", "父ASIN去重标记", "数据粒度"];
  const headers = [...rawHeaders, ...std];
  const matrix = rows.map((row) => [
    ...rawHeaders.map((h) => row.raw[h] ?? null), row.asin, row.brand, row.parent_asin, row.parent_source_missing ? "Y" : "N",
    row.included ? "Y" : "N", text(row.exception), row.monthly_sales_raw ?? null, row.monthly_sales_analysis ?? row.monthly_sales_raw ?? null, row.monthly_revenue_raw ?? null, row.monthly_revenue_analysis ?? null,
    n(row.price_snapshot) || null, null, null, null, text(row.sales_grain || "未判定"),
  ]);
  sheet.showGridLines = false;
  sheet.getRangeByIndexes(0, 0, matrix.length + 1, headers.length).values = [headers, ...matrix];
  styleHeader(sheet.getRange(`A1:${colLetter(headers.length)}1`), COLORS.navy);
  sheet.getRange(`A1:${colLetter(headers.length)}1`).format.font = { bold: true, color: COLORS.white };
  const idx = Object.fromEntries(headers.map((h, i) => [h, i + 1]));
  const last = Math.max(2, rows.length + 1);
  const a = Object.fromEntries(Object.entries(idx).map(([k, v]) => [k, colLetter(v)]));
  if (rows.length) {
    sheet.getRange(`${a["日销量(估算)"]}2`).formulas = [[`=IF(${a["纳入标记"]}2="Y",${a["分析月销量"]}2/${days},0)`]];
    sheet.getRange(`${a["日销量(估算)"]}2:${a["日销量(估算)"]}${last}`).fillDown();
    sheet.getRange(`${a["日销售额(估算)"]}2`).formulas = [[`=IF(${a["纳入标记"]}2<>"Y",0,IF(ISNUMBER(${a["分析月销售额"]}2),${a["分析月销售额"]}2/${days},${a["月销售额原值"]}2/${days}))`]];
    sheet.getRange(`${a["日销售额(估算)"]}2:${a["日销售额(估算)"]}${last}`).fillDown();
    sheet.getRange(`${a["父ASIN去重标记"]}2`).formulas = [[`=IF(OR(${a["纳入标记"]}2<>"Y",${a["分析父ASIN"]}2=""),0,--(COUNTIFS($${a["纳入标记"]}$2:${a["纳入标记"]}2,"Y",$${a["标准品牌"]}$2:${a["标准品牌"]}2,${a["标准品牌"]}2,$${a["分析父ASIN"]}$2:${a["分析父ASIN"]}2,${a["分析父ASIN"]}2)=1))`]];
    sheet.getRange(`${a["父ASIN去重标记"]}2:${a["父ASIN去重标记"]}${last}`).fillDown();
  }
  styleTable(sheet.getRange(`A2:${colLetter(headers.length)}${last}`));
  sheet.getRange(`${a["分析月销量"]}2:${a["分析月销量"]}${last}`).format.numberFormat = "#,##0";
  sheet.getRange(`${a["月销售额原值"]}2:${a["日销售额(估算)"]}${last}`).format.numberFormat = `"${currency}"#,##0.0`;
  sheet.getRange(`${a["日销量(估算)"]}2:${a["日销量(估算)"]}${last}`).format.numberFormat = "#,##0.0";
  sheet.getRange(`${a["纳入标记"]}2:${a["排除/异常原因"]}${last}`).format.fill = COLORS.sand;
  for (let c = 1; c <= headers.length; c += 1) sheet.getRange(`${colLetter(c)}1:${colLetter(c)}${last}`).format.columnWidth = c <= rawHeaders.length ? 15 : 17;
  sheet.getRange(`${a["排除/异常原因"]}1:${a["排除/异常原因"]}${last}`).format.columnWidth = 38;
  sheet.getRange(`${a["标准品牌"]}1:${a["标准品牌"]}${last}`).format.columnWidth = 22;
  sheet.freezePanes.freezeRows(1);
  sheet.freezePanes.freezeColumns(Math.min(6, headers.length));
  if (rows.length) sheet.tables.add(`A1:${colLetter(headers.length)}${last}`, true, tableName);
  return { last, brand: a["标准品牌"], parent: a["分析父ASIN"], include: a["纳入标记"], dailySales: a["日销量(估算)"], dailyRevenue: a["日销售额(估算)"] , parentFlag: a["父ASIN去重标记"] };
}

function buildInfo(sheet, job, previousSheet, currentSheet) {
  const m = job.meta;
  titleBand(sheet, "A1:H1", `${m.site || "Amazon"} ${m.market || "品类"}｜市场调研报告数据说明`);
  sheet.getRange("A3:B3").values = [["项目", "说明"]]; styleHeader(sheet.getRange("A3:B3"));
  const rows = [
    ["分析范围", `${m.site || "站点未识别"}｜${m.market || "品类未识别"}`],
    ["对比期间", `${m.previous_label || m.previous_period || "上期"} vs ${m.current_label || m.current_period || "本期"}`],
    ["期间口径", `上期：${m.previous_period_type || "未说明"} / ${m.previous_days || 30}天；本期：${m.current_period_type || "未说明"} / ${m.current_days || 30}天`],
    ["采样规则", m.sampling_rule || "未提供，市场容量不可外推"],
    ["销售主口径", "主结论使用分析日销量与销量份额；先核品牌全链接，再按每期历史父ASIN汇总。"],
    ["销售额口径", "使用已核实的同期样本金额，第三方估值不代表实际成交额。"],
    ["父体证据边界", "源表父ASIN仅代表对应历史快照；西柚当前父体不得覆盖或合并历史关系。"],
    ["西柚根因状态", m.xiyou_completed ? `已完成；成功调用${(job.xiyou_call_manifest || []).filter((x) => x.status === "success").length}次` : (m.root_cause_status === "incomplete" ? `根因分析未完成：${m.xiyou_status_note || "西柚不可用或调用失败"}` : "本任务未要求西柚根因分析")],
    ["已确认业务配置", `自有品牌：${m.company_brands.join('、') || '本次不适用'}；核心竞品：${m.core_competitors.join('、') || '由数据选择'}；用途：${m.configuration.purpose}`],
    ["建议边界", m.configuration.limitations.join('；') || '无另行提供的业务限制'],
    ["同比口径", job.yoy ? "按已确认同期明细生成静态同比页，源数据变化后重新生成。" : m.yoy_baseline == null ? "缺少可比同期源数据，不展示同比结论。" : `使用已记录同期基准：${m.yoy_baseline}`],
    ["源数据页", `${previousSheet}；${currentSheet}`],
  ];
  sheet.getRange(`A4:B${3 + rows.length}`).values = rows;
  sheet.getRange(`A4:A${3 + rows.length}`).format = { fill: COLORS.gray, font: { bold: true } };
  styleTable(sheet.getRange(`A4:B${3 + rows.length}`));
  sheet.getRange(`A4:B${3 + rows.length}`).format.wrapText = true;
  const qRow = 5 + rows.length;
  sectionBand(sheet, `A${qRow}:H${qRow}`, "数据质量与修正");
  const notes = [...(job.mapping_notes || []).map((x) => ["字段映射", text(x)]), ...(job.exceptions || []).map((x) => ["异常/修正", typeof x === "string" ? x : JSON.stringify(x)]), ...(m.source_notes||[]).map(x=>['证据口径',text(x)])];
  const quality = notes.length ? notes : [["状态", "未记录额外修正；仍需按源表完成缺失、重复、粒度和范围检查。"]];
  sheet.getRange(`A${qRow + 1}:B${qRow + quality.length}`).values = quality;
  styleTable(sheet.getRange(`A${qRow + 1}:B${qRow + quality.length}`));
  sheet.getRange(`A${qRow + 1}:A${qRow + quality.length}`).format = { fill: COLORS.sand, font: { bold: true } };
  sheet.getRange(`A${qRow + 1}:B${qRow + quality.length}`).format.wrapText = true;
  const sRow = qRow + quality.length + 2;
  sectionBand(sheet, `A${sRow}:H${sRow}`, "工作簿结构");
  const structure = [[previousSheet, "保留上期原始字段并追加标准分析列"], [currentSheet, "保留本期原始字段并追加同口径计算字段"], ["数据说明", "口径、来源、异常与修正"], ["品牌透视表", "公式驱动的品牌规模、份额、排名与变化"], ["品牌链接拆解", "先核全品牌链接，再按父体和子体解释贡献"], ["西柚根因证据", "价格、月内节奏、自然/广告、关键词、BSR/订单与页面证据"], ["数据展示", "双期并排表、变化指标、品牌角色与分段结论"]];
  sheet.getRange(`A${sRow + 1}:B${sRow + structure.length}`).values = structure;
  styleTable(sheet.getRange(`A${sRow + 1}:B${sRow + structure.length}`));
  sheet.getRange(`A${sRow + 1}:A${sRow + structure.length}`).format = { fill: COLORS.gray, font: { bold: true } };
  sheet.getRange(`A1:A${sRow + structure.length}`).format.columnWidth = 22;
  sheet.getRange(`B1:B${sRow + structure.length}`).format.columnWidth = 100;
  sheet.getRange(`A1:B${sRow + structure.length}`).format.wrapText = true;
  for(let r=4;r<=sRow+structure.length;r++){const v=sheet.getRange(`B${r}`).values[0][0];if(v)sheet.getRange(`A${r}:B${r}`).format.rowHeight=Math.max(20,textRows(String(v),{widthPx:705,fontSize:10})*18);}
  sheet.freezePanes.freezeRows(3); sheet.showGridLines = false;
}

function buildPivot(sheet, brands, pMeta, cMeta, pSheet, cSheet, currency) {
  const headers = ["本期排名", "品牌", "上期父ASIN数", "上期日销量", "上期日销售额", "上期客单价代理", "上期销量份额", "上期销售额份额", "本期父ASIN数", "本期日销量", "本期日销售额", "本期客单价代理", "本期销量份额", "本期销售额份额", "日销量变化", "日销量变化率", "日销售额变化", "日销售额变化率", "父ASIN数变化", "排名变化(正=上升)", "数据状态"];
  titleBand(sheet, "A1:U1", "品牌维度数据透视｜上期 vs 本期");
  sheet.getRange("A2:U2").values = [headers]; styleHeader(sheet.getRange("A2:U2"));
  const lastData = 2 + brands.length; const total = lastData + 1;
  if (brands.length) sheet.getRange(`B3:B${lastData}`).values = brands.map((b) => [b]);
  const pr = (col) => `'${pSheet}'!$${col}$2:$${col}$${pMeta.last}`;
  const cr = (col) => `'${cSheet}'!$${col}$2:$${col}$${cMeta.last}`;
  for (let r = 3; r <= lastData; r += 1) {
    sheet.getRange(`A${r}`).formulas = [[`=IF(J${r}=0,"",COUNTIF($J$3:$J$${lastData},">"&J${r})+1)`]];
    sheet.getRange(`C${r}:U${r}`).formulas = [[
    `=SUMIFS(${pr(pMeta.parentFlag)},${pr(pMeta.brand)},$B${r})`, `=SUMIFS(${pr(pMeta.dailySales)},${pr(pMeta.brand)},$B${r})`, `=SUMIFS(${pr(pMeta.dailyRevenue)},${pr(pMeta.brand)},$B${r})`, `=IFERROR(E${r}/D${r},0)`, `=IFERROR(D${r}/$D$${total},0)`, `=IFERROR(E${r}/$E$${total},0)`,
    `=SUMIFS(${cr(cMeta.parentFlag)},${cr(cMeta.brand)},$B${r})`, `=SUMIFS(${cr(cMeta.dailySales)},${cr(cMeta.brand)},$B${r})`, `=SUMIFS(${cr(cMeta.dailyRevenue)},${cr(cMeta.brand)},$B${r})`, `=IFERROR(K${r}/J${r},0)`, `=IFERROR(J${r}/$J$${total},0)`, `=IFERROR(K${r}/$K$${total},0)`,
    `=J${r}-D${r}`, `=IFERROR(J${r}/D${r}-1,"")`, `=K${r}-E${r}`, `=IFERROR(K${r}/E${r}-1,"")`, `=I${r}-C${r}`, `=IF(OR(D${r}=0,J${r}=0),"",COUNTIF($D$3:$D$${lastData},">"&D${r})+1-(COUNTIF($J$3:$J$${lastData},">"&J${r})+1))`, `=IF(AND(C${r}=0,I${r}>0),"本期新增",IF(AND(C${r}>0,I${r}=0),"本期退出","两期在列"))`
    ]];
  }
  sheet.getRange(`A${total}:U${total}`).values = [["总计", "", ...Array(19).fill(null)]];
  for (const [col, formula] of Object.entries({ C:`=SUM(C3:C${lastData})`, D:`=SUM(D3:D${lastData})`, E:`=SUM(E3:E${lastData})`, F:`=IFERROR(E${total}/D${total},0)`, G:`=SUM(G3:G${lastData})`, H:`=SUM(H3:H${lastData})`, I:`=SUM(I3:I${lastData})`, J:`=SUM(J3:J${lastData})`, K:`=SUM(K3:K${lastData})`, L:`=IFERROR(K${total}/J${total},0)`, M:`=SUM(M3:M${lastData})`, N:`=SUM(N3:N${lastData})`, O:`=J${total}-D${total}`, P:`=IFERROR(J${total}/D${total}-1,0)`, Q:`=K${total}-E${total}`, R:`=IFERROR(K${total}/E${total}-1,0)`, S:`=I${total}-C${total}` })) sheet.getRange(`${col}${total}`).formulas = [[formula]];
  styleTable(sheet.getRange(`A3:U${total}`)); sheet.getRange(`A${total}:U${total}`).format = { fill: COLORS.greenLight, font: { bold: true }, borders: { preset: "all", style: "thin", color: COLORS.border } };
  sheet.getRange(`C3:C${total}`).format.numberFormat = "#,##0"; sheet.getRange(`D3:D${total}`).format.numberFormat = "#,##0.0"; sheet.getRange(`I3:I${total}`).format.numberFormat = "#,##0"; sheet.getRange(`J3:J${total}`).format.numberFormat = "#,##0.0";
  for (const col of ["E","F","K","L","Q"]) sheet.getRange(`${col}3:${col}${total}`).format.numberFormat = `"${currency}"#,##0.0`;
  for (const col of ["G","H","M","N","P","R"]) sheet.getRange(`${col}3:${col}${total}`).format.numberFormat = "0.0%";
  for (const col of ["O","P","Q","R"]) { sheet.getRange(`${col}3:${col}${lastData}`).conditionalFormats.add("cellIs", { operator: "greaterThan", formula: 0, format: { fill: COLORS.greenLight, font: { color: COLORS.darkGreen } } }); sheet.getRange(`${col}3:${col}${lastData}`).conditionalFormats.add("cellIs", { operator: "lessThan", formula: 0, format: { fill: COLORS.redLight, font: { color: COLORS.red } } }); }
  for (let c = 1; c <= 21; c += 1) sheet.getRange(`${colLetter(c)}1:${colLetter(c)}${total}`).format.columnWidth = c === 2 ? 24 : 14;
  sheet.freezePanes.freezeRows(2); sheet.freezePanes.freezeColumns(2); sheet.showGridLines = false;
  if (brands.length) sheet.tables.add(`A2:U${total}`, true, "BrandPivotTable");
  // Table styles may replace the dark header fill; retain readable dark labels.
  sheet.getRange("A2:U2").format.font.color = "#1F2329";
  sheet.getRange(`O3:O${total}`).format.numberFormat = "#,##0.0";
  return { lastData, total };
}

function buildParents(sheet, reconciliation, parents, previous, current, previousDays, currentDays, currency) {
  titleBand(sheet, "A1:O1", "品牌—父体—子ASIN变化拆解｜先核数量，再做链接归因");
  sheet.mergeCells("A2:O2");
  sheet.getRange("A2").values = [["读取规则：每期源表父ASIN只代表对应历史快照；当前父体关系不能倒推历史。品牌变化 = 同ASIN变化贡献 + 新入链接日销量 − 退出链接日销量。"]];
  sheet.getRange("A2:O2").format = { fill: COLORS.sand, wrapText: true };
  const summaryHeaders = ["本期排名","品牌","上期ASIN数","本期ASIN数","ASIN变化","上期源表父体数","本期源表父体数","父体变化","上期日销量","本期日销量","日销量变化","同ASIN变化贡献","新入链接日销量","退出链接日销量","结构判断"];
  sheet.getRange("A4:O4").values = [summaryHeaders]; styleHeader(sheet.getRange("A4:O4"), COLORS.gold);
  const sLast = 4 + Math.max(1, reconciliation.length);
  const summaryRows = reconciliation.length ? reconciliation : [{brand:"—",judgment:"无可用品牌记录"}];
  sheet.getRange(`A5:O${sLast}`).values = summaryRows.map((r)=>[
    r.currentRank ?? null, r.brand || "", r.previousAsinCount || 0, r.currentAsinCount || 0, (r.currentAsinCount||0)-(r.previousAsinCount||0),
    r.previousParentCount || 0, r.currentParentCount || 0, (r.currentParentCount||0)-(r.previousParentCount||0),
    r.previous || 0, r.current || 0, (r.current||0)-(r.previous||0), r.sameDelta || 0, r.enteredSales || 0, r.exitedSales || 0, r.judgment || ""
  ]);
  styleTable(sheet.getRange(`A5:O${sLast}`)); sheet.getRange(`I5:N${sLast}`).format.numberFormat = "#,##0.0";
  sheet.getRange(`K5:K${sLast}`).conditionalFormats.add("cellIs", {operator:"greaterThan",formula:0,format:{fill:COLORS.greenLight,font:{color:COLORS.darkGreen}}});
  sheet.getRange(`K5:K${sLast}`).conditionalFormats.add("cellIs", {operator:"lessThan",formula:0,format:{fill:COLORS.redLight,font:{color:COLORS.red}}});

  const pBand = sLast + 2; sectionBand(sheet, `A${pBand}:L${pBand}`, "父体贡献拆解｜先看父体整体，再下钻主推子体");
  const pHeader = pBand + 1;
  sheet.getRange(`A${pHeader}:L${pHeader}`).values = [["品牌","父ASIN","上期日销量","本期日销量","变化","父体/小类BSR","子体变化","连续性","来源冲突","证据摘要","判断","置信度"]];
  styleHeader(sheet.getRange(`A${pHeader}:L${pHeader}`), COLORS.gold);
  const parentRows = parents.length ? parents : [{brand:"—",parent_asin:"—",judgment:"未提供父体证据",confidence:"低"}];
  const pFirst = pHeader + 1; const pLast = pHeader + parentRows.length;
  sheet.getRange(`A${pFirst}:L${pLast}`).values = parentRows.map((r)=>[
    r.brand||"",r.parent_asin||"",n(r.previous_sales),n(r.current_sales),n(r.sales_change ?? (n(r.current_sales)-n(r.previous_sales))),r.parent_rank||"",
    r.child_changes||"",r.continuity||"",r.source_conflict||"",r.evidence_summary||"",r.judgment||"",r.confidence||""
  ]);
  styleTable(sheet.getRange(`A${pFirst}:L${pLast}`)); sheet.getRange(`A${pFirst}:L${pLast}`).format = {font:{size:9},verticalAlignment:"top",wrapText:true,borders:{preset:"all",style:"thin",color:COLORS.border}};
  sheet.getRange(`C${pFirst}:E${pLast}`).format.numberFormat = "#,##0.0";

  const pMaps = new Map(); const cMaps = new Map();
  for (const row of previous.filter(included)) pMaps.set(`${row.brand}\u0000${row.asin}`, row);
  for (const row of current.filter(included)) cMaps.set(`${row.brand}\u0000${row.asin}`, row);
  const keys = new Set([...pMaps.keys(), ...cMaps.keys()]);
  const rankMap = new Map(reconciliation.map((r)=>[r.brand,r.currentRank || 9999]));
  const linkRows = [...keys].map((key)=>{
    const p=pMaps.get(key); const c=cMaps.get(key); const source=c||p;
    const ps=p?analysisSales(p)/previousDays:0; const cs=c?analysisSales(c)/currentDays:0;
    const status=p&&c?"持续ASIN":c?"新入链接":"退出链接";
    const parentCheck=p&&c&&p.parent_asin!==c.parent_asin?"历史父体字段变化":status;
    return [source.brand,source.asin,p?.parent_asin||"",c?.parent_asin||"",ps,cs,cs-ps,status,parentCheck,p?.sub_bsr??p?.bsr??"",c?.sub_bsr??c?.bsr??"",n(p?.price_snapshot)||null,n(c?.price_snapshot)||null,source.leaf_category||"",source.title||source.raw?.["商品标题"]||""];
  }).sort((a,b)=>(rankMap.get(a[0])-rankMap.get(b[0]))||b[5]-a[5]);
  const lBand=pLast+2; sectionBand(sheet,`A${lBand}:O${lBand}`,"ASIN链接明细｜历史父体、销量、排名与价格快照");
  const lHeader=lBand+1; sheet.getRange(`A${lHeader}:O${lHeader}`).values=[["品牌","ASIN","上期源表父ASIN","本期源表父ASIN","上期日销量","本期日销量","变化","链接状态","父体字段核验","上期类目排名","本期类目排名","上期价格快照","本期价格快照","产品类型","标题摘要"]]; styleHeader(sheet.getRange(`A${lHeader}:O${lHeader}`),COLORS.gold);
  if(linkRows.length){const lFirst=lHeader+1,lLast=lHeader+linkRows.length;sheet.getRange(`A${lFirst}:O${lLast}`).values=linkRows;styleTable(sheet.getRange(`A${lFirst}:O${lLast}`));sheet.getRange(`E${lFirst}:G${lLast}`).format.numberFormat="#,##0.0";sheet.getRange(`L${lFirst}:M${lLast}`).format.numberFormat=`"${currency}"#,##0.0`;sheet.getRange(`A${lFirst}:O${lLast}`).format.wrapText=true;}
  const widths=[18,16,17,17,13,13,13,15,22,14,14,15,15,22,48]; for(let c=1;c<=15;c+=1) sheet.getRange(`${colLetter(c)}1:${colLetter(c)}${lHeader+linkRows.length}`).format.columnWidth=widths[c-1];
  sheet.freezePanes.freezeRows(4); sheet.freezePanes.freezeColumns(2); sheet.showGridLines=false;
}

function buildEvidence(sheet, evidence, meta, analysis) {
  titleBand(sheet, "A1:O1", "西柚根因证据｜父体贡献、价格、广告位、关键词与推广节奏");
  sheet.mergeCells("A2:O2"); sheet.getRange("A2").values=[["口径：西柚父体只代表当前关系；历史父体只引用各期源表。价格使用期间每日非空展示价均值；销售额不参与根因归因。"]]; sheet.getRange("A2:O2").format={fill:COLORS.sand,wrapText:true};
  const headers = ["品牌","父ASIN","父体/小类BSR","ASIN","价格与促销","月内推广节奏","自然/广告结构","SP/SB/SBV/SOR","关键流量词","BSR/订单","页面/变体","根因判断","置信度","下期复核","来源URL"];
  sheet.getRange("A3:O3").values=[headers]; styleHeader(sheet.getRange("A3:O3"), COLORS.gold);
  const rows = evidence.length
    ? evidence
    : [{judgment:meta.root_cause_status === "incomplete" ? `根因分析未完成：${meta.xiyou_status_note || "西柚不可用或调用失败"}` : "本任务未启用西柚根因分析；仅可陈述源数据结果。",confidence:"低",next_check:"完成价格、流量、广告类型/位置、关键词与BSR/订单核验后再下因果结论。"}];
  sheet.getRange(`A4:O${3+rows.length}`).values=rows.map((r)=>[r.brand||"",r.parent_asin||"",r.parent_rank||"",r.asin||"",r.price_promo||"",r.promotion_rhythm||"",r.traffic_structure||"",r.ad_types_positions||"",r.keywords||"",r.bsr_orders||"",r.page_timing||"",r.judgment||"",r.confidence||"",r.next_check||"",r.source_url||""]);
  styleTable(sheet.getRange(`A4:O${3+rows.length}`)); sheet.getRange(`A4:O${3+rows.length}`).format={font:{size:9},verticalAlignment:"top",wrapText:true,borders:{preset:"all",style:"thin",color:COLORS.border}};
  const widths=[17,16,14,15,28,34,28,30,32,26,28,38,11,28,40]; for(let c=1;c<=15;c+=1) sheet.getRange(`${colLetter(c)}1:${colLetter(c)}${3+rows.length}`).format.columnWidth=widths[c-1];
  const values=sheet.getRange(`A4:O${3+rows.length}`).values;
  values.forEach((values,i)=>{const height=Math.max(...values.map((v,j)=>textRows(String(v||''),{widthPx:widths[j]*7+5,fontSize:9})*18));if(height>400)throw new Error('证据单行超过Excel可读高度，请把长证据拆成多行。');sheet.getRange(`A${i+4}:O${i+4}`).format.rowHeight=height;});
  let next=rows.length+6;
  sectionBand(sheet,`A${next}:O${next}`,'策略测试条件与复核');next++;
  sheet.getRange(`A${next}:G${next}`).values=[['动作','原因','对象/范围','时限','触发条件','风险','成功指标']];styleHeader(sheet.getRange(`A${next}:G${next}`));next++;
  for(const s of analysis.strategies){const values=[s.action||'本次不适用',s.reason||s.narrative,s.owner_or_scope||'',s.time_horizon||'',s.trigger||'',s.risk||'',s.success_metric||''];sheet.getRange(`A${next}:G${next}`).values=[values];sheet.getRange(`A${next}:G${next}`).format={font:{size:9},wrapText:true,verticalAlignment:'top'};sheet.getRange(`A${next}:G${next}`).format.rowHeight=Math.max(...values.map((v,j)=>textRows(v,{widthPx:widths[j]*7+5,fontSize:9})*18));next++;}
  for(const r of analysis.research_followups||[]){sheet.mergeCells(`B${next}:G${next}`);sheet.getRange(`A${next}`).values=[[r.subject]];sheet.getRange(`B${next}`).values=[[r.next_check]];sheet.getRange(`A${next}:G${next}`).format={font:{size:9},wrapText:true,verticalAlignment:'top'};sheet.getRange(`A${next}:G${next}`).format.rowHeight=36;next++;}
  sheet.freezePanes.freezeRows(3); sheet.freezePanes.freezeColumns(4); sheet.showGridLines=false;
}

function flattenAnalysis(analysis) {
  return conclusionSections(analysis);
}

function analysisParagraph(items) {
  return paragraphText(items);
}

function roleFor(brand, roleMap, row) {
  if (roleMap.has(brand)) return roleMap.get(brand);
  return "";
}

function buildDisplay(sheet, analysis, previousLabel, currentLabel, currency, reconciliation, brandRoles, meta, profile) {
  const layout = [];
  const panelWidthPx = profile.widths.slice(26,32).reduce((sum,w)=>sum+w*7+5,0);
  const mergeBlock = (range, value, format) => {
    sheet.mergeCells(range);
    sheet.getRange(range.split(":")[0]).values = [[value]];
    sheet.getRange(range).format = format;
  };
  const allBorder = { preset: "all", style: "thin", color: COLORS.canonicalBorder };
  mergeBlock("A1:Y1", `${currentLabel}${meta.market || "Amazon品类"}市场月报`, {
    fill: COLORS.canonicalTitle, font: { bold: true, size: 19, name: "Carlito" },
    horizontalAlignment: "center", verticalAlignment: "center", borders: allBorder,
  });
  sheet.getRange("A1:Y1").format.rowHeight = 24;
  const previousTotal=reconciliation.reduce((s,r)=>s+r.previous,0); const currentTotal=reconciliation.reduce((s,r)=>s+r.current,0);
  const previousRevenueTotal=reconciliation.reduce((s,r)=>s+r.previousRevenue,0); const currentRevenueTotal=reconciliation.reduce((s,r)=>s+r.currentRevenue,0);
  sheet.getRange("L2:P2").values=[[meta.yoy_label || "同比基准",previousLabel,currentLabel,"环比","同比"]];
  sheet.getRange("K3:P3").values=[["日均销量",meta.yoy_baseline??null,previousTotal,currentTotal,previousTotal?currentTotal/previousTotal-1:null,meta.yoy_baseline?currentTotal/meta.yoy_baseline-1:null]];
  sheet.getRange("L2:P2").format={font:{size:10},horizontalAlignment:"center"};
  sheet.getRange("K3:P3").format={font:{size:10},horizontalAlignment:"center"};
  sheet.getRange("K3").format.font={bold:true,size:10};
  sheet.getRange("L3:N3").format.numberFormat="#,##0.0"; sheet.getRange("O3:P3").format.numberFormat="0.0%";
  sheet.getRange("O3:P3").format={fill:"#FFF258",font:{bold:true,size:10},horizontalAlignment:"center"};
  sheet.getRange("Z2:Z5").values=[["公司品牌"],["竞品品牌"],["飙升品牌"],["新进品牌"]];
  const roleColors=[COLORS.company,COLORS.competitor,COLORS.surge,COLORS.entrant]; for(let i=0;i<4;i+=1) sheet.getRange(`Z${i+2}`).format={fill:roleColors[i],font:{bold:true,size:10},horizontalAlignment:"center",borders:allBorder};
  mergeBlock("A5:Y5", "一、市场体量情况分析", {fill:COLORS.canonicalTitle,font:{bold:true,size:13},horizontalAlignment:"center",verticalAlignment:"center",borders:allBorder});
  sheet.getRange("A5:Y5").format.rowHeight=20;
  mergeBlock("A6:I6",`${previousLabel}市场体量情况`,{fill:COLORS.previousBand,font:{bold:true,size:13},horizontalAlignment:"center",verticalAlignment:"center",borders:allBorder});
  mergeBlock("J6:R6",`${currentLabel}市场体量情况`,{fill:COLORS.currentBand,font:{bold:true,size:13},horizontalAlignment:"center",verticalAlignment:"center",borders:allBorder});
  mergeBlock("S6:Y6","数据对比",{fill:COLORS.compareBand,font:{bold:true,size:12},horizontalAlignment:"center",verticalAlignment:"center",borders:allBorder});
  sheet.getRange("A6:Y6").format.rowHeight=24;
  sheet.getRange("A7:I7").values=[["排名","品牌","ASIN数量","日销量","日销售额","客单价","ASIN占比","市容占比","销售额占比"]];
  sheet.getRange("J7:R7").values=[["排名","品牌","ASIN数量","日销量","日销售额","客单价","ASIN占比","市容占比","销售额占比"]];
  sheet.getRange("S7:Y7").values=[["销量环比","销售额环比","ASIN环比","排名对比","客单对比","市占率环比","销售额份额环比"]];
  sheet.getRange("A7:R7").format={fill:COLORS.canonicalTitle,font:{size:10},horizontalAlignment:"center",verticalAlignment:"center",wrapText:true,borders:allBorder};
  sheet.getRange("S7:Y7").format={fill:COLORS.gold,font:{size:10},horizontalAlignment:"center",verticalAlignment:"center",wrapText:true,borders:allBorder};
  sheet.getRange("Z7").values=[["品牌情况"]]; sheet.getRange("Z7").format={fill:COLORS.company,font:{bold:true,size:10},horizontalAlignment:"center",verticalAlignment:"center",wrapText:true,borders:allBorder};
  sheet.getRange("A7:Z7").format.rowHeight=31;
  const prev=[...reconciliation].filter(r=>r.previousAsinCount>0).sort((a,b)=>b.previous-a.previous); const curr=[...reconciliation].filter(r=>r.currentAsinCount>0).sort((a,b)=>b.current-a.current);
  const previousAsinTotal=prev.reduce((s,r)=>s+r.previousAsinCount,0); const currentAsinTotal=curr.reduce((s,r)=>s+r.currentAsinCount,0);
  const previousRank=new Map(prev.map((r,i)=>[r.brand,i+1])); const roleMap=new Map((brandRoles||[]).map((r)=>[r.brand,r.role]));
  const dataRows=Math.max(prev.length,curr.length,1); const first=8,last=first+dataRows-1;
  const left=[]; const right=[]; const compare=[]; const roles=[];
  for(let i=0;i<dataRows;i+=1){
    const p=prev[i]; const c=curr[i];
    left.push(p?[i+1,p.brand,p.previousAsinCount,p.previous,p.previousRevenue,p.previous? p.previousRevenue/p.previous:0,previousAsinTotal?p.previousAsinCount/previousAsinTotal:0,previousTotal?p.previous/previousTotal:0,previousRevenueTotal?p.previousRevenue/previousRevenueTotal:0]:Array(9).fill(null));
    right.push(c?[i+1,c.brand,c.currentAsinCount,c.current,c.currentRevenue,c.current?c.currentRevenue/c.current:0,currentAsinTotal?c.currentAsinCount/currentAsinTotal:0,currentTotal?c.current/currentTotal:0,currentRevenueTotal?c.currentRevenue/currentRevenueTotal:0]:Array(9).fill(null));
    compare.push(c?[c.previous?c.current/c.previous-1:null,c.previousRevenue?c.currentRevenue/c.previousRevenue-1:null,c.currentAsinCount-c.previousAsinCount,previousRank.has(c.brand)?previousRank.get(c.brand)-(i+1):null,(c.current?c.currentRevenue/c.current:0)-(c.previous?c.previousRevenue/c.previous:0),(currentTotal?c.current/currentTotal:0)-(previousTotal?c.previous/previousTotal:0),(currentRevenueTotal?c.currentRevenue/currentRevenueTotal:0)-(previousRevenueTotal?c.previousRevenue/previousRevenueTotal:0)]:Array(7).fill(null));
    roles.push([c?roleFor(c.brand,roleMap,c):""]);
  }
  sheet.getRange(`A${first}:I${last}`).values=left; sheet.getRange(`J${first}:R${last}`).values=right; sheet.getRange(`S${first}:Y${last}`).values=compare; sheet.getRange(`Z${first}:Z${last}`).values=roles;
  sheet.getRange(`A${first}:Z${last}`).format={font:{size:10,name:"Carlito"},verticalAlignment:"center",horizontalAlignment:"center",borders:allBorder};
  for(const c of ["D","M"]) sheet.getRange(`${c}${first}:${c}${last}`).format.numberFormat="#,##0.0";
  for(const c of ["E","F","N","O","W"]) sheet.getRange(`${c}${first}:${c}${last}`).format.numberFormat=`"${currency}"#,##0.0`;
  for(const c of ["G","H","I","P","Q","R","S","T","X","Y"]) sheet.getRange(`${c}${first}:${c}${last}`).format.numberFormat="0.0%";
  for(let r=first;r<=last;r+=1){
    sheet.getRange(`A${r}:AF${r}`).format.rowHeight=18;
    const role=sheet.getRange(`Z${r}`);const value=roles[r-first][0];const fill=value==="公司品牌"?COLORS.company:value==="竞品品牌"?COLORS.competitor:value==="飙升品牌"?COLORS.surge:value==="新进品牌"?COLORS.entrant:null;if(fill)role.format={fill,font:{bold:true,size:10},horizontalAlignment:"center",borders:allBorder};
    for(let c=19;c<=25;c+=1){const valueAt=compare[r-first][c-19];if(typeof valueAt!=="number"||valueAt===0)continue;sheet.getRange(`${colLetter(c)}${r}`).format={fill:valueAt>0?COLORS.greenLight:COLORS.redLight,font:{color:valueAt>0?COLORS.darkGreen:COLORS.red,size:10},horizontalAlignment:"center",borders:allBorder};}
  }
  const totalRow=last+1;
  const previousUnit=previousTotal?previousRevenueTotal/previousTotal:0; const currentUnit=currentTotal?currentRevenueTotal/currentTotal:0;
  sheet.getRange(`A${totalRow}:Y${totalRow}`).values=[["总计","",previousAsinTotal,previousTotal,previousRevenueTotal,previousUnit,1,1,1,"总计","",currentAsinTotal,currentTotal,currentRevenueTotal,currentUnit,1,1,1,previousTotal?currentTotal/previousTotal-1:null,previousRevenueTotal?currentRevenueTotal/previousRevenueTotal-1:null,currentAsinTotal-previousAsinTotal,null,currentUnit-previousUnit,0,0]];
  sheet.getRange(`A${totalRow}:Y${totalRow}`).format={fill:COLORS.canonicalTitle,font:{bold:true,size:10},horizontalAlignment:"center",borders:allBorder};
  for(const c of ["D","M"])sheet.getRange(`${c}${totalRow}`).format.numberFormat="#,##0.0";
  for(const c of ["E","F","N","O","W"])sheet.getRange(`${c}${totalRow}`).format.numberFormat=`"${currency}"#,##0.0`;
  for(const c of ["G","H","I","P","Q","R","S","T","X","Y"])sheet.getRange(`${c}${totalRow}`).format.numberFormat="0.0%";
  sheet.getRange(`A${totalRow}:AF${totalRow}`).format.rowHeight=22;

  mergeBlock("AA6:AF6","二、结论分析｜品牌→链接→动作→流量→关键词→策略",{fill:COLORS.green,font:{bold:true,size:13,name:"宋体"},horizontalAlignment:"center",verticalAlignment:"center",borders:allBorder});
  const core=(meta.root_cause_status === 'incomplete' ? '根因分析未完成。' : '') + analysis.executive_summary;
  mergeBlock("AA7:AF7",`核心判断：${core}`,{fill:COLORS.sand,font:{bold:true,size:10,name:"宋体",color:"#7F6000"},wrapText:true,verticalAlignment:"center",horizontalAlignment:"left",borders:allBorder});
  sheet.getRange("AA6:AF6").format.rowHeight=24; sheet.getRange("AA7:AF7").format.rowHeight=30;
  let row=8; const numbered=flattenAnalysis(analysis); let sectionNo=1;
  for(const section of numbered){
    if(!section.items.length)continue;
    const paragraph=analysisParagraph(section.items);
    // Reserve a normal-height row for CJK/Latin wrapping and renderer font fallback.
    const bodyRows=textRows(paragraph,{widthPx:panelWidthPx,fontSize:profile.formats.body.font.size})+1;
    mergeBlock(`AA${row}:AF${row}`,`${sectionNo}、${section.title}`,{fill:COLORS.canonicalTitle,font:{bold:true,size:11,name:"宋体"},verticalAlignment:"center",borders:allBorder});
    sheet.getRange(`AA${row}:AF${row}`).format.rowHeight=22; row+=1;
    mergeBlock(`AA${row}:AF${row+bodyRows-1}`,paragraph,{fill:COLORS.conclusionBody,font:{size:10,name:"宋体"},wrapText:true,verticalAlignment:"top",horizontalAlignment:"left",borders:allBorder});
    layout.push({title:sectionNo+"、"+section.title,key:section.key,header:`AA${row-1}:AF${row-1}`,range:`AA${row}:AF${row+bodyRows-1}`,start:row,end:row+bodyRows-1,text:paragraph,fontSize:profile.formats.body.font.size});
    for(let rr=row;rr<row+bodyRows;rr+=1)sheet.getRange(`A${rr}:AF${rr}`).format.rowHeight=18;
    row+=bodyRows; sectionNo+=1;
  }
  const strategies=analysis.strategies||[];
  if(strategies.length){
    const paragraph=strategies.map((x,i)=>`${i+1}. ${x.narrative}`).join("\n\n");
    const bodyRows=textRows(paragraph,{widthPx:panelWidthPx,fontSize:profile.formats.strategyBody.font.size})+1;
    mergeBlock(`AA${row}:AF${row}`,`${sectionNo}、下月策略`,{fill:COLORS.gold,font:{bold:true,size:11,name:"宋体"},verticalAlignment:"center",borders:allBorder});
    sheet.getRange(`AA${row}:AF${row}`).format.rowHeight=22; row+=1;
    mergeBlock(`AA${row}:AF${row+bodyRows-1}`,paragraph,{fill:COLORS.sand,font:{size:10,name:"宋体"},wrapText:true,verticalAlignment:"top",horizontalAlignment:"left",borders:allBorder});
    layout.push({title:sectionNo+'、下月策略',key:'strategies',header:`AA${row-1}:AF${row-1}`,range:`AA${row}:AF${row+bodyRows-1}`,start:row,end:row+bodyRows-1,text:paragraph,fontSize:profile.formats.strategyBody.font.size});
    for(let rr=row;rr<row+bodyRows;rr+=1)sheet.getRange(`A${rr}:AF${rr}`).format.rowHeight=18;
    row+=bodyRows;
  }
  const widths=[8,17,8,9,11,8,8,8,9,8,17,8,9,11,8,8,8,9,7,7,7,8,8,8,8,12,18,18,18,18,18,18]; for(let c=1;c<=32;c+=1) sheet.getRange(`${colLetter(c)}1:${colLetter(c)}${Math.max(totalRow,row)}`).format.columnWidth=widths[c-1];
  sheet.freezePanes.freezeRows(7); sheet.freezePanes.freezeColumns(2); sheet.showGridLines=false;
  applyReferenceProfile(sheet,profile,{first,last,totalRow,endRow:Math.max(totalRow,row),layout,prev,curr,roleMap});
  return {layout,chart:curr.map(x=>x.current),panelWidthPx,totalRow,endRow:Math.max(totalRow,row),core:`核心判断：${core}`};
}

function buildConclusions(sheet, job, analysis) {
  titleBand(sheet,"A1:G1","结论分析｜销量主导，品牌变化下钻至父体与关键ASIN"); let row=3;
  for(const section of flattenAnalysis(analysis)){if(!section.items.length)continue;sectionBand(sheet,`A${row}:G${row}`,section.title);row+=1;sheet.getRange(`A${row}:G${row}`).values=[["对象","结论","关键证据","父体/ASIN","置信度","下期复核","备注"]];styleHeader(sheet.getRange(`A${row}:G${row}`),COLORS.gold);row+=1;const items=section.items;sheet.getRange(`A${row}:G${row+items.length-1}`).values=items.map((x)=>[x.subject||"",x.conclusion||"",x.evidence||"",[x.parent_asin,x.parent_rank,x.asin].filter(Boolean).join(" / "),x.confidence||"",x.next_check||"",""]);styleTable(sheet.getRange(`A${row}:G${row+items.length-1}`));sheet.getRange(`A${row}:G${row+items.length-1}`).format={wrapText:true,verticalAlignment:"top",borders:{preset:"all",style:"thin",color:COLORS.border}};row+=items.length+1;}
  sectionBand(sheet,`A${row}:G${row}`,"策略与下月复核");row+=1;sheet.getRange(`A${row}:G${row}`).values=[["动作","原因","范围","时限","触发条件","风险","成功指标"]];styleHeader(sheet.getRange(`A${row}:G${row}`));row+=1;const strategies=(analysis.strategies||[]).length?analysis.strategies:[{action:"建立父体连续性复核",reason:"避免样本与子体切换被误判为增长",owner_or_scope:"重点品牌",time_horizon:"下次月报前",trigger:"父体或子体发生变化",risk:"历史关系证据不足",success_metric:"品牌变化与父体贡献对账"}];sheet.getRange(`A${row}:G${row+strategies.length-1}`).values=strategies.map((x)=>[x.action||"",x.reason||"",x.owner_or_scope||"",x.time_horizon||"",x.trigger||"",x.risk||"",x.success_metric||""]);styleTable(sheet.getRange(`A${row}:G${row+strategies.length-1}`));sheet.getRange(`A${row}:G${row+strategies.length-1}`).format={wrapText:true,verticalAlignment:"top",borders:{preset:"all",style:"thin",color:COLORS.border}};
  const widths=[20,48,42,26,12,28,30];for(let c=1;c<=7;c+=1)sheet.getRange(`${colLetter(c)}1:${colLetter(c)}${row+strategies.length}`).format.columnWidth=widths[c-1];sheet.freezePanes.freezeRows(3);sheet.showGridLines=false;
}

const cli = argsOf(process.argv);
if (!cli.job || !cli.out) throw new Error("Usage: node build_market_report.mjs --job <job.json> --out <report.xlsx> [--preview-dir <dir>]");
const job = JSON.parse(await fs.readFile(cli.job, "utf8"));
import {review} from './validate_manuscript.mjs';
const jobCheck = validateJob(job);
review(job);
await validateFiles(job,path.dirname(path.resolve(cli.job)));
job.meta ||= {}; if(![job.meta.previous_days,job.meta.current_days].every(x=>Number.isInteger(x)&&x>0))throw Error("请核对两期实际天数"); job.meta.currency_symbol ||= "$";
const xiyouRequired = Boolean(job.meta.xiyou_requested || job.meta.xiyou_available);
const xiyouIncompleteAllowed = job.meta.root_cause_status === "incomplete";
if (xiyouRequired && !job.meta.xiyou_completed && !xiyouIncompleteAllowed) {
  throw new Error("Xiyou evidence gate failed: tools were requested/available but xiyou_completed is false. Call Xiyou MCP or explicitly mark root_cause_status=incomplete with a status note.");
}
if (job.meta.xiyou_completed) {
  const successfulCalls = (job.xiyou_call_manifest || []).filter((x) => x.status === "success");
  if (!successfulCalls.length) throw new Error("Xiyou evidence gate failed: xiyou_completed=true but no successful call manifest exists.");
  if (!(job.root_cause_evidence || []).length) throw new Error("Xiyou evidence gate failed: successful calls exist but root_cause_evidence is empty.");
}
const previous = normalizeRows(job.previous); const current = normalizeRows(job.current);
if (!previous.some(included) || !current.some(included)) throw new Error("双期生成器要求两期均有纳入行");
const pName = safeSheetName(job.meta.previous_label || job.meta.previous_period, "上期"); const cName = safeSheetName(job.meta.current_label || job.meta.current_period, "本期");
if (pName === cName) throw new Error("Previous and current source sheet names collide; supply distinct labels.");
for (const row of [...previous,...current].filter(included)){
  for (const key of ['monthly_sales','monthly_revenue']) {
    const value=row[key+'_analysis']??row[key+'_raw'];
    if(typeof value!=='number'||!Number.isFinite(value)||value<0)throw Error('纳入行缺有效量额，先补录或经用户认可后仅按量额齐全样本统计：'+row.asin+' '+key);
  }
}
const brandAgg = aggregateBrands(previous, current, job.meta.previous_days, job.meta.current_days); const brands = brandAgg.map((x)=>x.brand);
const reconciliation = brandReconciliation(previous,current,job.meta.previous_days,job.meta.current_days,brandAgg);
const parentRows = (job.parent_evidence || []).length ? job.parent_evidence : autoParentRows(previous,current,job.meta.previous_days,job.meta.current_days);
const analysis = job.analysis;
for (const key of ["market_summary","head_brands","growth_brands","core_competitors","entrants","company_brand","strategies","caveats"]) if (!Array.isArray(analysis[key])) analysis[key]=[];

const wb = Workbook.create(); const pSheet=wb.worksheets.add(pName); const cSheet=wb.worksheets.add(cName); const info=wb.worksheets.add("数据说明"); const pivot=wb.worksheets.add("品牌透视表"); const parents=wb.worksheets.add("品牌链接拆解"); const evidence=wb.worksheets.add("西柚根因证据"); const display=wb.worksheets.add("数据展示"); const conclusions=job.meta.create_separate_conclusion_sheet ? wb.worksheets.add("结论分析") : null;
const pMeta=buildSourceSheet(pSheet,previous,job.meta.previous_days,"PreviousSourceTable",job.meta.currency_symbol); const cMeta=buildSourceSheet(cSheet,current,job.meta.current_days,"CurrentSourceTable",job.meta.currency_symbol);
const profile=await loadReferenceProfile(path.resolve(path.dirname(path.resolve(cli.job)),job.meta.reference_workbook_path));
buildInfo(info,job,pName,cName); const pivotMeta=buildPivot(pivot,brands,pMeta,cMeta,pName,cName,job.meta.currency_symbol); buildParents(parents,reconciliation,parentRows,previous,current,job.meta.previous_days,job.meta.current_days,job.meta.currency_symbol); buildEvidence(evidence,job.root_cause_evidence||[],job.meta,analysis);
const layoutManifest=buildDisplay(display,analysis,job.meta.previous_label||job.meta.previous_period||"上期",job.meta.current_label||job.meta.current_period||"本期",job.meta.currency_symbol,reconciliation,job.brand_roles||[],job.meta,profile); if(conclusions) buildConclusions(conclusions,job,analysis);
// Link displayed metrics to the formula summary. Brand ordering is a report snapshot;
// values and shares update with source inputs without silently re-sorting the narrative.
const pivotRows=new Map(brands.map((brand,i)=>[brand,i+3]));
const pr=[...reconciliation].filter(r=>r.previousAsinCount>0).sort((a,b)=>b.previous-a.previous);
const cr=[...reconciliation].filter(r=>r.currentAsinCount>0).sort((a,b)=>b.current-a.current);
const pt=pivotMeta.total,dt=layoutManifest.totalRow;
for(const [items,offset,mapping] of [[pr,0,{D:'D',E:'E',F:'F',H:'G',I:'H'}],[cr,9,{M:'J',N:'K',O:'L',Q:'M',R:'N',S:'P',T:'R'}]])items.forEach((r,i)=>{
  const row=i+8,pivotRow=pivotRows.get(r.brand);
  for(const [dest,source] of Object.entries(mapping))display.getRange(`${dest}${row}`).formulas=[[`='品牌透视表'!${source}${pivotRow}`]];
  if(offset===9 && pr.some(p=>p.brand===r.brand))display.getRange("V"+row).values=[[pr.findIndex(p=>p.brand===r.brand)-i]];
  if(offset===9&&!pr.some(p=>p.brand===r.brand)){display.getRange(`S${row}:Y${row}`).clear({applyTo:"contents"});}else if(offset===9){display.getRange(`W${row}:Y${row}`).formulas=[[`='品牌透视表'!L${pivotRow}-'品牌透视表'!F${pivotRow}`,`='品牌透视表'!M${pivotRow}-'品牌透视表'!G${pivotRow}`,`='品牌透视表'!N${pivotRow}-'品牌透视表'!H${pivotRow}`]];}
});
for(const [dest,source] of Object.entries({D:'D',E:'E',F:'F',M:'J',N:'K',O:'L',S:'P',T:'R'}))display.getRange(`${dest}${dt}`).formulas=[[`='品牌透视表'!${source}${pt}`]];
display.getRange('M3:O3').formulas=[[`='品牌透视表'!D${pt}`,`='品牌透视表'!J${pt}`,`='品牌透视表'!P${pt}`]];
for(const c of ['S','T','U','V','W','X','Y']){display.getRange(`${c}8:${c}${dt-1}`).conditionalFormats.add('cellIs',{operator:'greaterThan',formula:0,format:{fill:COLORS.greenLight,font:{color:COLORS.darkGreen}}});display.getRange(`${c}8:${c}${dt-1}`).conditionalFormats.add('cellIs',{operator:'lessThan',formula:0,format:{fill:COLORS.redLight,font:{color:COLORS.red}}});}

await fs.mkdir(path.dirname(path.resolve(cli.out)),{recursive:true});
const temp=await fs.mkdtemp(path.join(path.dirname(path.resolve(cli.out)),'.report-'));
const raw=path.join(temp,'raw.xlsx'), finished=path.join(temp,'finished.xlsx'),manifest=path.join(temp,'layout.json');
await fs.writeFile(manifest,JSON.stringify({...layoutManifest,reference:profile.filename,jobCheck},null,2),'utf8');
const output=await SpreadsheetFile.exportXlsx(wb);await output.save(raw);
execFileSync(process.env.MARKET_PYTHON||'python',['-B',fileURLToPath(new URL('./finish_layout.py',import.meta.url)),raw,finished,manifest,path.resolve(cli.job)],{stdio:'inherit'});
await fs.copyFile(finished,cli.out);
await fs.copyFile(manifest,cli.out+'.layout.json');
await fs.rm(temp,{recursive:true,force:true});
if(cli['preview-dir']){
  const finalBook=await SpreadsheetFile.importXlsx(await FileBlob.load(cli.out));
  await fs.mkdir(cli['preview-dir'],{recursive:true});
  for(const name of cli['preview-sheets']?.split(',')||[pName,cName,'数据说明','品牌透视表','品牌链接拆解','西柚根因证据','数据展示']){
    const img=await finalBook.render({sheetName:name,autoCrop:'all',scale:1,format:'png'});
    await fs.writeFile(path.join(cli['preview-dir'],path.basename(name)+'.png'),new Uint8Array(await img.arrayBuffer()));
  }
}
const check=await wb.inspect({kind:"table",range:`'品牌透视表'!A1:U${pivotMeta.total}`,include:"values,formulas",tableMaxRows:8,tableMaxCols:21,maxChars:6000}); console.log(check.ndjson);
const errors=await wb.inspect({kind:"match",searchTerm:"#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A",options:{useRegex:true,maxResults:100},summary:"final formula error scan",maxChars:3000}); console.log(errors.ndjson);
console.log(`OUTPUT=${path.resolve(cli.out)}`);
