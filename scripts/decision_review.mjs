import fs from 'node:fs/promises';
import path from 'node:path';
const ok=(x,m)=>{if(!x)throw new Error(`经营判断校验：${m}`);};
const text=x=>typeof x==='string'&&x.trim().length>0;
export function checkDecisionReview(job){
 const r=job.analysis?.decision_review;
 ok(r?.version===1,'缺少decision_review v1；旧稿必须实质复核，不能仅补确认标记。');
 const strategies=job.analysis.strategies;
 ok(Array.isArray(r.strategies)&&r.strategies.length===strategies.length,'每条策略必须有一条依据审查。');
 const ids=new Set([...(job.source_evidence||[]),...(job.root_cause_evidence||[])].map(x=>x.id));
 const indices=new Set();
 for(const d of r.strategies){
  ok(Number.isInteger(d.index)&&d.index>=0&&d.index<strategies.length&&!indices.has(d.index),'策略索引无效或重复');indices.add(d.index);
  ok(['change','conditional_test','no_recommendation'].includes(d.action_mode),'未知动作类型');
  ok(['observed','sample_absence','missing_data'].includes(d.basis_kind),'未知依据类型');
  for(const k of ['finding','why_priority','scope','alternative'])ok(text(d[k]),`缺少${k}`);
  ok(Array.isArray(d.evidence_ids)&&d.evidence_ids.length>0&&d.evidence_ids.every(x=>ids.has(x)),'策略审查证据不存在');
  ok(Array.isArray(d.counterevidence)&&d.counterevidence.length>0&&d.counterevidence.every(x=>ids.has(x.evidence_id)&&text(x.finding)),'必须记录实际反证/替代解释检查及有效证据');
  if(d.basis_kind!=='observed')ok(d.action_mode==='no_recommendation','未入样或缺数据只能不作经营建议，不能推导暂停、维持或减投');
  if(d.action_mode==='no_recommendation')ok(strategies[d.index].kind==='not_applicable','不作建议不能包装成经营动作');
  else {
   ok(strategies[d.index].kind!=='not_applicable','动作与不适用声明冲突');
   ok(text(d.intervention)&&text(d.continue_stop),'测试需具体干预和继续/停止条件，不能只有核查待办');
   ok(d.target_verified===true&&Array.isArray(d.target_asins)&&d.target_asins.length>0&&d.target_asins.every(text),'经营动作需已核实目标ASIN；缺少目标先补充，不能臆造目标');
  }
 }
 ok(Array.isArray(r.keyword_presence_checks),'需记录关键词缺口的反证检查，可为空但不得遗漏实际缺口主张');
 return r;
}
function payload(raw){if(raw.response?.structuredContent?.status===200)return raw.response.structuredContent.data;throw new Error('经营判断校验：反证检查需要成功原始响应');}
export async function validateDecisionReview(job,baseDir){
 const r=checkDecisionReview(job),calls=new Map((job.xiyou_call_manifest||[]).map(c=>[c.id,c]));
 const read=async id=>{const c=calls.get(id);ok(c?.status==='success','引用的原始调用不存在或失败');const raw=JSON.parse(await fs.readFile(path.resolve(baseDir,c.raw_path),'utf8'));ok(raw.call_id===id&&raw.tool===c.tool,'调用原件身份不一致');return raw;};
 for(const c of r.keyword_presence_checks){
  ok(['observed','none','unknown'].includes(c.claim),'关键词主张无效');
  const raw=await read(c.query_call_id);ok(raw.tool==='get_keyword_asin_analysis','关键词反查检查必须引用对应工具');
  ok(raw.request.keyword===c.keyword,'关键词检查与原始查询不一致');
  ok(['child','parent'].includes(c.scope),'关键词缺口不得未经全品牌覆盖直接上推品牌');
  let members;
  if(c.scope==='parent'){
   const v=await read(c.membership_call_id),p=payload(v);ok(v.tool==='get_asin_variations'&&p.parentAsin===c.subject,'父体关系检查不匹配');members=new Set(p.childAsins||[]);
   ok(members.size>0,'缺少父体子体范围');
  } else {ok(text(c.subject),'缺少子体');members=new Set([c.subject]);}
  const d=payload(raw),rows=(d.list||[]).filter(x=>members.has(x.asin));
  const positive=rows.filter(x=>Number(x.trafficSummary?.traffic?.organic)>0);
  if(c.claim==='none'){
   ok(positive.length===0,`“${c.keyword}”存在同范围自然流量反证：${positive.map(x=>x.asin).join(',')}`);
   // Even a complete provider result only establishes no observed signal, not no demand/conversion.
   ok(Number.isInteger(d.total)&&d.list.length>=d.total,'截断关键词榜单不能证明自然流量不存在；改为unknown并限制范围');
  }
  if(c.claim==='observed')ok(positive.length>0,'主张自然流量存在但无对应原始记录');
 }
 return {reviewedStrategies:r.strategies.length,keywordPresenceChecks:r.keyword_presence_checks.length,note:'结构与原始反证检查通过不等于因果或策略收益已证实'};
}
