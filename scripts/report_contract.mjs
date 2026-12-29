import fs from 'node:fs/promises';
import path from 'node:path';
import {validateDecisionReview} from './decision_review.mjs';

const present = x => typeof x === 'string' && x.trim().length > 0;
const included = r => r.included !== false && String(r.included).toLowerCase() !== 'false';
const unique = xs => [...new Set(xs)];
const need = (ok, message) => { if (!ok) throw new Error(message); };
export function flexibleMode(meta){
  const mode=meta.report_mode===undefined?'strict':meta.report_mode;
  need(['strict','flexible'].includes(mode),'请选择精细版 strict 或灵活版 flexible');
  return mode==='flexible';
}
export const sectionKeys = ['market_summary','head_brands','growth_brands','core_competitors','entrants','company_brand'];
export const scopeKeys = ['site','market','previous_period','current_period','company_brands','core_competitors','source_paths','reference_workbook_path'];

export function validateConfiguration(job) {
  const m = job.meta || {}, c = m.configuration || {};
  need(c.status === 'confirmed' && present(c.user_confirmation) && Number.isFinite(Date.parse(c.confirmed_at)),
    '配置未确认：必须先向用户询问并保存真实回答，不能自动填充确认。');
  need(present(c.purpose), '配置缺少决策用途。');
  for (const k of scopeKeys) {
    need(JSON.stringify(c.scope?.[k]) === JSON.stringify(m[k]) && m[k] !== undefined, `配置已变更或缺失：${k}，请重新确认受影响的设置。`);
  }
  for (const k of ['site','market','previous_period','current_period','reference_workbook_path']) need(present(m[k]), `配置缺少${k}。`);
  need(Array.isArray(m.source_paths) && m.source_paths.length > 0 && m.source_paths.every(present), '配置缺少源文件。');
  need(Array.isArray(m.company_brands) && ['named','none'].includes(c.company_mode), '必须明确自有品牌或无自有品牌。');
  need(c.company_mode === 'named' ? m.company_brands.length > 0 && m.company_brands.every(present) : m.company_brands.length === 0, '自有品牌配置与选择不一致。');
  need(Array.isArray(m.core_competitors) && ['named','data_selected'].includes(c.competitor_mode), '必须明确核心竞品或由数据选择。');
  need(c.competitor_mode === 'named' ? m.core_competitors.length > 0 && m.core_competitors.every(present) : m.core_competitors.length === 0, '核心竞品配置与选择不一致。');
  need(Array.isArray(c.limitations), '配置需记录已知限制（可以为空数组）。');
  return c;
}

export function parentTotals(job) {
  const out = new Map();
  for (const period of ['previous','current']) {
    const days = job.meta?.[`${period}_days`];
    need(Number.isFinite(days) && days > 0, `${period}期间天数必须明确。`);
    for (const r of (job[period] || []).filter(included)) {
      const value = r.monthly_sales_analysis ?? r.monthly_sales_raw;
      need(typeof value === 'number' && Number.isFinite(value) && value >= 0, `无效销量：${r.asin}`);
      const parent = String(r.parent_asin || r.asin || '').trim();
      need(present(r.brand) && parent, '纳入行缺少品牌或父体/ASIN。');
      const key = `${r.brand}\0${parent}`;
      if (!out.has(key)) out.set(key, {brand:r.brand,parent_asin:parent,previous:0,current:0});
      out.get(key)[period] += value / days;
    }
  }
  return [...out.values()].map(r => ({...r,delta:r.current-r.previous}));
}

export function coverageFor(parents, brand, selectedParents) {
  const pool = parents.filter(r => r.brand === brand), chosen = new Set(selectedParents);
  const gross = pool.reduce((s,r)=>s+Math.abs(r.delta),0);
  const selectedGross = pool.filter(r=>chosen.has(r.parent_asin)).reduce((s,r)=>s+Math.abs(r.delta),0);
  const sales = pool.reduce((s,r)=>s+Math.max(r.previous,r.current),0);
  const selectedSales = pool.filter(r=>chosen.has(r.parent_asin)).reduce((s,r)=>s+Math.max(r.previous,r.current),0);
  return {brand,gross,selectedGross,ratio:gross > 1e-9 ? selectedGross/gross : sales ? selectedSales/sales : 0,basis:gross>1e-9?'gross_movement':'sales'};
}

function checkReferences(ids, known, message) {
  need(Array.isArray(ids) && ids.length > 0 && ids.every(id=>known.has(id)), message);
}

export function validateJob(job, {stage='build'} = {}) {
  validateConfiguration(job);
  if (stage === 'configuration') return {stage};
  const m = job.meta, a = job.analysis || {};
  const flex=flexibleMode(m);
  const quality=(ok,msg)=>{if(!ok&&flex)console.warn('质量提醒 '+msg);else need(ok,msg)};
  if(flex)for(const key of sectionKeys)if(key!=='market_summary'&&a[key]===undefined)a[key]=[];
  need(m.schema_version === 3, '任务需迁移到schema_version=3，不允许旧任务绕过新增检查。');
  const parents = parentTotals(job);
  need(parents.length > 0, '任务没有可用源数据。');
  const priority = job.priority_brands || [];
  need(Array.isArray(priority) && priority.length > 0, '缺少重点品牌统一清单 priority_brands。');
  need(unique(priority.map(x=>x.brand)).length === priority.length && priority.every(x=>present(x.brand) && present(x.reason) && present(x.conclusion_section)), '重点品牌清单需唯一品牌、选择原因及结论归属。');
  const selected = new Set(job.selected_brands || []);
  for (const p of priority) {
    need(selected.has(p.brand), `重点品牌未进入 selected_brands：${p.brand}`);
    need(Array.isArray(p.selected_parents) && p.selected_parents.length > 0, `重点品牌缺少父体贡献清单：${p.brand}`);
    const coverage = coverageFor(parents,p.brand,p.selected_parents);
    quality(coverage.ratio >= 0.7-1e-9, `重点品牌${p.brand}选中父体只覆盖${(coverage.ratio*100).toFixed(1)}%毛变动，低于70%。`);
  }
  for (const r of job.brand_roles || []) {
    const p = priority.find(x=>x.brand===r.brand);
    need(p && p.display_role===r.role, `展示标注与重点品牌清单不一致：${r.brand}`);
    const section = r.role==='飙升品牌'?'growth_brands':r.role==='新进品牌'?'entrants':r.role==='竞品品牌'?'core_competitors':r.role==='公司品牌'?'company_brand':null;
    if (section) need((a[section]||[]).some(x=>x.subject===r.brand || x.covered_brands?.includes(r.brand)), `展示标注${r.role}未进入${section}结论：${r.brand}`);
  }
  for (const key of sectionKeys) need(Array.isArray(a[key]) && (a[key].length > 0 || (flex && key!=='market_summary')), `结论缺少${key}：不适用也须明确说明。`);
  for (const [key,brands] of [['company_brand',m.company_brands],['core_competitors',m.core_competitors]]) {
    for (const brand of brands) need(a[key].some(x=>x.subject === brand || (flex&&Array.isArray(x.covered_brands)&&x.covered_brands.includes(brand))), `结论${key}遗漏已确认品牌：${brand}`);
  }
  const root = job.root_cause_evidence || [], ids = new Set(root.map(x=>x.id));
  need(ids.size === root.length && root.every(x=>present(x.id)), '证据ID必须非空且唯一。');
  for (const r of job.brand_roles || []) {
    if (r.role !== '飙升品牌') continue;
    const available = new Set(root.filter(x=>x.brand===r.brand).map(x=>x.id));
    if (!available.size) continue;
    need((a.growth_brands||[]).some(x=>(x.subject===r.brand || x.covered_brands?.includes(r.brand)) && x.evidence_ids?.some(id=>available.has(id))), `增长品牌${r.brand}已有西柚证据但结论仍只引用源表。`);
  }
  const sourceIds = new Set((job.source_evidence || []).map(x=>x.id));
  const known = new Set([...sourceIds,...ids]);
  for (const item of sectionKeys.flatMap(k=>a[k])) {
    need(present(item.narrative) && present(item.subject), '结论必须人工撰写narrative和subject，不允许自动占位摘要。');
    need(['source','causal','hypothesis','scope'].includes(item.claim_type), `结论${item.subject}缺少claim_type。`);
    if (item.claim_type !== 'scope') checkReferences(item.evidence_ids, known, `结论${item.subject}缺少有效证据引用。`);
    if (item.claim_type === 'causal') need(item.evidence_ids.some(id=>ids.has(id)), `原因结论${item.subject}仅有源数据，缺少外部根因证据。`);
  }
  need(present(a.executive_summary), '缺少完成详细分析后回写的核心判断。');
  need(Array.isArray(a.strategies) && a.strategies.length > 0, '缺少经营策略或明确的不适用说明。');
  for (const s of a.strategies) {
    need(present(s.narrative) && ['operating','conditional_test','not_applicable'].includes(s.kind), '主面板策略必须为经营动作、条件测试或明确不适用，研究待办请移入research_followups。');
    if (s.kind !== 'not_applicable') {
      for (const k of ['action','reason','owner_or_scope','time_horizon','trigger','risk','success_metric']) need(present(s[k]), `策略缺少${k}。`);
      checkReferences(s.evidence_ids,known,'经营策略缺少有效发现/证据引用。');
    }
  }
  const required = Boolean(m.xiyou_requested || m.xiyou_available);
  if (required && !m.xiyou_completed) need(m.root_cause_status === 'incomplete' && present(m.xiyou_status_note), '根因未完成时必须明确标注原因。');
  if (m.root_cause_status === 'completed') need(m.xiyou_completed === true, 'completed与西柚证据状态不一致。');
  if (!m.xiyou_completed && !root.length) return {stage,root_cause_status:m.root_cause_status||'not_requested',parents:parents.length};

  const calls = job.xiyou_call_manifest || [], callIds = new Set(calls.filter(x=>x.status==='success').map(x=>x.id));
  need(calls.length > 0 && unique(calls.map(x=>x.id)).length === calls.length && calls.every(x=>present(x.id)), '每次工具调用必须有唯一ID，不允许把七次调用写成一条。');
  need(calls.every(x=>present(x.tool) && !x.tool.includes('|') && present(x.raw_path)), '调用记录需单个工具名和原始响应文件。');
  const windows = m.evidence_windows;
  need(windows?.previous && windows?.current, '缺少两个对齐的证据期间。');
  for (const w of Object.values(windows)) need(present(w.start) && present(w.end) && w.start <= w.end, '证据期间无效。');
  for (const e of root) {
    checkReferences(e.call_ids,callIds,`证据${e.id}没有成功调用支持。`);
    need(parents.some(p=>p.brand===e.brand && p.parent_asin===e.parent_asin),`证据${e.id}未对应源数据历史父体。`);
    need(Array.isArray(e.observations) && e.observations.length > 0, `证据${e.id}缺少带期间的观测。`);
    for (const o of e.observations) {
      need(present(o.id) && present(o.dimension) && present(o.summary), `证据${e.id}观测字段缺失。`);
      checkReferences(o.call_ids,callIds,`观测${o.id}缺少调用来源。`);
    }
    if (e.status === 'complete') {
      for (const dim of ['price_promotion','traffic_ads','bsr_or_orders','keywords']) {
        for (const [period,w] of Object.entries(windows)) {
          need(e.observations.some(o=>o.dimension===dim && o.period===period && o.start===w.start && o.end===w.end && o.coverage==='aligned'),
            `证据${e.id}缺少${period} ${dim}对齐观测；快照/首末7天不能替代月度。`);
        }
      }
      need(Array.isArray(e.alternatives_checked) && e.alternatives_checked.length > 0,'完整根因必须记录替代解释检查。');
    }
    for (const event of e.events || []) {
      need(/^\d{4}-\d{2}-\d{2}$/.test(event.date) && present(event.action),'动作时间线缺少日期或动作。');
      checkReferences(event.observation_ids,new Set(e.observations.map(o=>o.id)),'动作时间线引用不存在的观测。');
    }
  }
  if (!m.xiyou_completed) return {stage,root_cause_status:m.root_cause_status||'not_requested',parents:parents.length,successful_calls:callIds.size};
  const brands = unique([...(job.selected_brands||[]),...m.company_brands,...m.core_competitors]);
  need(brands.length > 0, '缺少重点品牌清单。');
  const coverage = brands.map(brand=>coverageFor(parents,brand,root.filter(e=>e.brand===brand && e.status==='complete').map(e=>e.parent_asin)));
  for (const row of coverage) need(row.ratio >= 0.7-1e-9, `${row.brand}完整证据覆盖${(row.ratio*100).toFixed(1)}%，低于70%（按${row.basis}，非品牌净变化）。`);
  return {stage,parents:parents.length,coverage,successful_calls:callIds.size};
}

export async function validateFiles(job, baseDir, {stage='build'} = {}) {
  for (const p of [...job.meta.source_paths,job.meta.reference_workbook_path]) await fs.access(path.resolve(baseDir,p));
  if (stage === 'configuration') return;
  await validateDecisionReview(job,baseDir);
  for (const call of job.xiyou_call_manifest || []) {
    if(call.status !== 'success' && !call.raw_path) continue;
    const raw = JSON.parse(await fs.readFile(path.resolve(baseDir,call.raw_path),'utf8'));
    need(raw.call_id === call.id && raw.tool === call.tool && raw.response !== undefined, `原始响应与清单不对应：${call.id}`);
    need(raw.request && typeof raw.request === 'object', `原始响应缺少请求参数：${call.id}`);
  }
}

// Conservative CJK/Latin width estimate with explicit line breaks. Visual QA remains required.
export function textRows(text, {widthPx=780,fontSize=10,rowHeight=18,paddingPx=14}={}) {
  const available = Math.max(20,widthPx-paddingPx), em = fontSize*96/72;
  let lines=0;
  for (const line of String(text).replace(/\\n/g,'\n').split('\n')) {
    let used=0; lines++;
    for (const ch of line) {
      const width = /[\u0000-\u007f]/.test(ch) ? (/[MW@#%]/.test(ch)?0.85:0.6)*em : em;
      if (used && used+width>available) {lines++;used=0;}
      used+=width;
    }
  }
  return Math.max(2,Math.ceil((lines*fontSize*1.45+8)/rowHeight));
}

export function conclusionSections(analysis) {
  const titles = ['市场变动','头部品牌','增长品牌','核心竞品','新进/退出品牌','自有品牌'];
  if(analysis.comparison?.length)titles.push("自有品牌与核心竞品差距");
  return (analysis.comparison?.length?[...sectionKeys,"comparison"]:sectionKeys).map((key,i)=>({key,title:analysis.section_titles?.[key]||titles[i],items:analysis[key]||[]}));
}

export function paragraphText(items) { return items.map(x=>x.narrative.trim().replace(/\\n/g,'\n')).join('\n\n'); }
