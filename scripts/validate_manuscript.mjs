import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {flexibleMode,sectionKeys,validateJob,validateFiles} from './report_contract.mjs';

const present=x=>typeof x==='string'&&!!x.trim();
export function review(job){
 const errors=[], check=(ok,msg)=>{if(!ok)errors.push(msg)};
 const a=job.analysis,m=job.meta, comparison=a.comparison||[];
 const flex=flexibleMode(m);
 const style=(ok,msg)=>{if(!ok&&flex)console.warn('质量提醒 '+msg);else check(ok,msg)};
 const disclosed=(g,t)=>present(g.notice)&&(t.includes(g.notice)||(flex&&present(g.disclosure)&&t.includes(g.disclosure)));
 const items=[...sectionKeys.flatMap(k=>a[k]),...comparison];
 const full=items.map(i=>i.narrative).join('\n');
 const known=new Set([...(job.source_evidence||[]),...(job.root_cause_evidence||[])].map(e=>e.id));
 check(Array.isArray(job.gaps),'须先记录缺口检查 job.gaps');
 for(const g of job.gaps||[]){
  check(['high','medium','low'].includes(g.level)&&['resolved','limited'].includes(g.status)&&[g.issue,g.impact,g.request].every(present),'缺口尚未处理或未说明影响和补法');
  if(g.level!=='low'&&(!flex||g.level==='high'))check(present(g.question),'中高风险缺少补充询问');
  if(g.level==='high')check(present(g.reply),'高风险缺少实际答复');
  if(g.status==='limited')check(disclosed(g,full),'正文未披露限制 '+g.issue);
 }
 if(m.root_cause_status==='incomplete')check(job.gaps?.some(g=>g.status==='limited'),'根因不完整须交代未解决的证据缺口');
 const own=m.company_brands, rivals=m.core_competitors.length?m.core_competitors:a.core_competitors.filter(i=>i.claim_type!=='scope').map(i=>i.subject);
 if(own.length&&rivals.length)style(comparison.length>0,'缺自有与竞品对比或不可比原因');
 for(const i of comparison){
  check(present(i.subject)&&present(i.narrative)&&['source','causal','hypothesis','scope'].includes(i.claim_type),'对比段格式错误');
  if(i.claim_type!=='scope')check(i.evidence_ids?.length&&i.evidence_ids.every(e=>known.has(e)),'对比缺证据');
  if(i.claim_type==='causal')check(i.evidence_ids?.some(id=>job.root_cause_evidence?.some(e=>e.id===id)),'对比归因缺外部证据');
 }
 if(comparison.length){
  const t=comparison.map(i=>i.narrative).join('\n');
  for(const b of [...own,...rivals])style(t.includes(b),'对比正文遗漏 '+b);
 }
 for(const item of items){
  if(item.claim_type==='scope')style(/缺|无法|不适用|未|无|不可比|不足|没有|unavailable|no |not /i.test(item.narrative),'说明不适用原因 '+item.subject);
  else check(item.narrative.trim()!==a.executive_summary.trim(),'摘要重复代替正文 '+item.subject);
 }
 check(a.market_summary.some(i=>i.claim_type!=='scope'&&/\d/.test(i.narrative)),'市场正文缺少量化判断');
 const targets=[...job.priority_brands];
 for(const p of targets){
  const parents=new Set([...job.previous,...job.current].filter(r=>String(r.included).toLowerCase()!=='false'&&r.brand===p.brand).map(r=>String(r.parent_asin||r.asin).trim()));
  check(p.selected_parents.every(id=>parents.has(id)),'父体不属于该品牌样本 '+p.brand);
 }
 for(const [key,brands] of [['company_brand',own],['core_competitors',rivals]]){
  for(const brand of brands)if(!targets.some(p=>p.brand===brand&&p.conclusion_section===key))targets.push({brand,conclusion_section:key,selected_parents:[]});
 }
 for(const p of targets){
  const list=(a[p.conclusion_section]||[]).filter(i=>i.subject===p.brand||(flex&&Array.isArray(i.covered_brands)&&i.covered_brands.includes(p.brand)));
  const txt=list.map(i=>i.narrative).join('\n');
  check(list.length&&txt.includes(p.brand),'重点品牌须独立署名 '+p.brand);
  if(!list.length)continue;
  if(list.every(i=>i.claim_type==='scope')){
   check(!p.selected_parents.length&&job.gaps?.some(g=>g.status==='limited'&&disclosed(g,txt)),'重点品牌不得用范围说明替代分析 '+p.brand);continue;
  }
  const lines=txt.split(/\n|\\n/).map(l=>l.trim()).filter(Boolean);
  style(lines.length>=2&&/\d/.test(txt),'缺品牌判断与独立量化段 '+p.brand);
  if(flex)continue;
  const used=new Set();
  for(const id of p.selected_parents){
   const i=lines.findIndex((l,n)=>n>0&&!used.has(n)&&l.includes(id)&&/\d/.test(l.replaceAll(id,'').replaceAll(p.brand,'')));
   style(i>0,'缺单独父体贡献段 '+p.brand+' '+id);
   used.add(i);
  }
 }
 if(errors.length)throw Error(errors.join('\n'));
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const f=path.resolve(process.argv[2]),j=JSON.parse(fs.readFileSync(f,'utf8'));
 validateJob(j);await validateFiles(j,path.dirname(f));review(j);
 console.log('模式',flexibleMode(j.meta)?'灵活版':'精细版');
 console.log('PASS 结构与引用通过，仍需复核原始证据、适用范围、用户真实答复和反证');
}
