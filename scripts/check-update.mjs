// Node 18+ and Git. Only manage a standalone installed skill, never a checkout.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';

const source='https://github.com/linssen121382/amazon-market-research-report-skill.git';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const parent=path.dirname(root);
const home=path.join(path.dirname(parent),'skill-backups','amazon-market-research-report');
const lock=path.join(home,'updating.lock');
const print=(status,extra={})=>console.log(JSON.stringify({status,...extra}));
function check(ok,msg){if(!ok) throw Error(msg);}
function git(cwd,...args){
  try{return execFileSync('git',['-c','http.version=HTTP/1.1','-c','credential.helper=','-c','core.hooksPath='+path.join(home,'no-hooks'),...args],
    {cwd,env:{...process.env,GIT_TERMINAL_PROMPT:'0',GCM_INTERACTIVE:'Never'},timeout:18000,maxBuffer:16*1024*1024,stdio:['ignore','pipe','pipe']});}
  catch(e){throw Error(e.code==='ENOENT'?'Git unavailable':e.code==='ETIMEDOUT'?'Git timed out':'Git/network check failed');}
}
function hash(buf){return createHash('sha1').update('blob '+buf.length+'\0').update(buf).digest('hex');}
function local(dir,rel='',rows=[]){
  for(const ent of fs.readdirSync(path.join(dir,rel),{withFileTypes:true})){
    const f=rel+ent.name;
    check(!ent.isSymbolicLink() && (ent.isDirectory()||ent.isFile()),'unsupported local link');
    if(ent.isDirectory()) local(dir,f+'/',rows);
    else rows.push(f+'\t'+hash(fs.readFileSync(path.join(dir,f))));
  }
  return rows.sort().join('\n');
}
function tree(repo,rev){
  return git(repo,'ls-tree','-rz',rev).toString().split('\0').filter(Boolean).map(row=>{
    const m=/^100644 blob ([0-9a-f]{40})\t([a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)*)$/.exec(row);
    check(m && !m[2].split('/').some(p=>p.startsWith('.')||p.endsWith('.')),'unexpected remote file');
    return m[2]+'\t'+m[1];
  }).sort().join('\n');
}
function run(){
  check(path.basename(parent)==='skills' && !fs.existsSync(path.join(root,'.git')),'not a standalone skill install');
  fs.mkdirSync(home,{recursive:true});
  try{fs.mkdirSync(lock);}catch(e){if(e.code==='EEXIST')return print('busy',{lock});throw e;}
  let tmp;
  try{
    const head=git(home,'ls-remote','--exit-code',source,'refs/heads/main').toString().split(/\s/)[0];
    check(/^[a-f0-9]{40}$/.test(head),'invalid branch response');
    const before=local(root);
    const state=path.join(home,'verified.json');
    if(fs.existsSync(state)){
      let prev;
      try{prev=JSON.parse(fs.readFileSync(state,'utf8'));}catch{}
      if(prev?.head===head && prev?.files===before)return print('current',{head});
    }
    tmp=fs.mkdtempSync(path.join(home,'stage-'));
    const repo=path.join(tmp,'repo');
    git(tmp,'clone','--bare','--single-branch','--branch','main',source,repo);
    check(git(repo,'rev-parse','HEAD').toString().trim()===head,'branch changed, retry later');
    const latest=tree(repo,head);
    const remember=()=>{try{fs.writeFileSync(state,JSON.stringify({head,files:latest}));}catch{}};
    if(before===latest){remember();return print('current',{head});}
    const history=git(repo,'rev-list','--first-parent','--max-count=150',head).toString().trim().split('\n');
    // A Windows checkout may have changed only line endings. Verify each text blob.
    const sameText=rev=>{
      const files=tree(repo,rev).split('\n'), installed=before.split('\n');
      if(files.length!==installed.length)return false;
      return files.every((line,i)=>{
        if(line===installed[i])return true;
        const [file,id]=line.split('\t');
        if(file!==installed[i].split('\t')[0]||!/\.(md|yaml|mjs|js|py)$/.test(file))return false;
        const normalize=b=>b.toString('latin1').replace(/\r\n/g,'\n');
        return normalize(fs.readFileSync(path.join(root,file)))===normalize(git(repo,'cat-file','blob',id));
      });
    };
    if(sameText(head))return print('current',{head});
    const from=history.slice(1).find(id=>tree(repo,id)===before||sameText(id));
    if(!from)return print('local_changes_or_unknown_version',{head});
    const next=path.join(tmp,'next');
    for(const row of latest.split('\n')){
      const [name,id]=row.split('\t');
      const data=git(repo,'cat-file','blob',id);
      check(hash(data)===id,'content mismatch');
      const file=path.join(next,name);
      fs.mkdirSync(path.dirname(file),{recursive:true});
      fs.writeFileSync(file,data,{flag:'wx'});
    }
    const skill=fs.readFileSync(path.join(next,'SKILL.md'),'utf8');
    check(/^---\r?\nname: amazon-market-research-report\r?\ndescription: .+\r?\n---/m.test(skill),'invalid skill');
    for(const name of ['scripts/check-update.mjs','scripts/build_market_report.mjs','agents/openai.yaml','assets/canonical-market-report-template.xlsx',...Array.from(skill.matchAll(/\]\(((?:references|scripts|assets)\/[^)]+)\)/g),m=>m[1])])
      check(fs.existsSync(path.join(next,name)),'missing '+name);
    check(local(next)===latest && local(root)===before,'files changed during check');
    const backup=path.join(home,new Date().toISOString().replace(/[:.]/g,'-')+'-'+from.slice(0,10));
    fs.renameSync(root,backup);
    try{fs.renameSync(next,root);}
    catch(e){try{fs.renameSync(backup,root);}catch{return print('restore_required',{backup,root});}throw e;}
    remember();
    print('updated',{from,head,backup});
  }finally{
    try{if(tmp)fs.rmSync(tmp,{recursive:true,force:true});}finally{fs.rmdirSync(lock);}
  }
}
try{run();}catch(e){print('skipped',{reason:e.code||e.message});}
