import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {checkDecisionReview,validateDecisionReview} from './decision_review.mjs';
const dir=await fs.mkdtemp(path.join(os.tmpdir(),'market-decision-test-'));
const j={analysis:{strategies:[{kind:'not_applicable'}],decision_review:{version:1,strategies:[{index:0,action_mode:'no_recommendation',basis_kind:'sample_absence',finding:'Not in this sample.',why_priority:'Cannot infer business performance.',scope:'sample only',alternative:'Brand exists outside sample.',evidence_ids:['s'],counterevidence:[{evidence_id:'s',finding:'Sampling is incomplete.'}]}],keyword_presence_checks:[]}},source_evidence:[{id:'s'}],xiyou_call_manifest:[]};
const tests=[];function pass(name,fn){fn();tests.push(name);}
pass('Sample absence allows no recommendation',()=>checkDecisionReview(j));
pass('Sample absence cannot justify pause/change',()=>{const x=structuredClone(j);x.analysis.decision_review.strategies[0].action_mode='change';assert.throws(()=>checkDecisionReview(x),/未入样/);});
pass('Missing target prevents conditional intervention',()=>{const x=structuredClone(j);x.analysis.strategies[0].kind='conditional_test';Object.assign(x.analysis.decision_review.strategies[0],{basis_kind:'observed',action_mode:'conditional_test',intervention:'Change target',continue_stop:'Compare outcomes'});assert.throws(()=>checkDecisionReview(x),/目标ASIN/);});
pass('Generic review cannot replace decision record',()=>{const x=structuredClone(j);delete x.analysis.decision_review;assert.throws(()=>checkDecisionReview(x),/缺少decision_review/);});
for(const [id,tool,data,request] of [['q','get_keyword_asin_analysis',{total:50,list:[{asin:'sibling',trafficSummary:{traffic:{organic:12}}}]},{keyword:'test term'}],['v','get_asin_variations',{parentAsin:'p',childAsins:['leader','sibling']},{}]]){
 const raw_path=path.join(dir,id+'.json');await fs.writeFile(raw_path,JSON.stringify({call_id:id,tool,request,response:{structuredContent:{status:200,data}}}));j.xiyou_call_manifest.push({id,tool,raw_path,status:'success'});
}
j.analysis.decision_review.keyword_presence_checks=[{query_call_id:'q',membership_call_id:'v',keyword:'test term',scope:'parent',subject:'p',claim:'none'}];
await assert.rejects(()=>validateDecisionReview(j,dir),/同范围自然流量反证/);tests.push('Sibling organic presence defeats parent absence');
j.analysis.decision_review.keyword_presence_checks[0].claim='observed';await validateDecisionReview(j,dir);tests.push('Observed sibling counterevidence accepted');
Object.assign(j.analysis.decision_review.keyword_presence_checks[0],{scope:'child',subject:'leader',claim:'none'});await assert.rejects(()=>validateDecisionReview(j,dir),/截断关键词榜单/);tests.push('Truncated list cannot prove absence');
j.analysis.decision_review.keyword_presence_checks[0].claim='unknown';await validateDecisionReview(j,dir);tests.push('Unknown coverage may remain unknown');
console.log(JSON.stringify({passed:tests.length,tests},null,2));
