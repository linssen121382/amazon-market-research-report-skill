// For a user-authorized Playwright Page with SellerSprite already open.
// No browser launch, navigation, login, private API or profile access.
import {mkdir,mkdtemp,stat} from 'node:fs/promises';
import {join} from 'node:path';

export async function exportBSR(page,{host,node,output,timeout=15000}){
  if(!/^www\.amazon\.(com|ca|com\.mx|com\.br|co\.uk|de|fr|es|it|co\.jp|com\.au|in|nl|se|pl|ae|sa|com\.tr|sg|com\.be|ie)$/.test(host) || !/^\d+$/.test(node))throw Error('invalid scope');
  const start=page.url();
  async function guard(){
    const url=new URL(page.url());
    if(url.href!==start||url.protocol!=='https:'||url.hostname!==host||!new RegExp('/zgbs/[^/]+/'+node+'(?:/|$)').test(url.pathname))throw Error('wrong_or_changed_bsr_page');
    if(await page.locator('input#captchacharacters,form[action*="validateCaptcha"],#checkpointForm').count()||
       /enter the characters you see|verify you are human|automated access|人机验证|请先登录|登录后使用|额度不足|权限不足/i.test(await page.locator('body').innerText({timeout})))throw Error('access_stopped');
  }
  await guard();
  // Select the smallest panel containing the three visible controls.
  const query=page.getByText(/^(产品查询|Product Research|Product Lookup)$/i,{exact:true});
  const panel=query.locator('xpath=ancestor::*[.//*[normalize-space(.)="ASIN"] and .//*[normalize-space(.)="导出" or normalize-space(.)="Export"]][1]');
  const button=label=>panel.getByText(label,{exact:true});
  const exp=button(/^(导出|Export)$/i);
  if(await panel.count()!==1||await exp.count()!==1||!await exp.isVisible()||
     !await panel.evaluate(el=>!['HTML','BODY'].includes(el.tagName)&&/卖家精灵|sellersprite/i.test(el.innerText+' '+el.id+' '+el.className)))throw Error('open_sellersprite_or_use_visible_controls');
  const more=button(/^(加载更多|Load more)$/i);
  const count=async()=>new Set((await panel.innerText({timeout})).match(/\b[A-Z0-9]{10}\b/g)||[]).size;
  const initial=await count();
  if(initial>0&&initial<100&&await more.count()===1&&await more.isVisible()&&await more.isEnabled()){
    await guard();await more.click({timeout});
    const end=Date.now()+timeout;
    while(Date.now()<end){await guard();if(await count()>=100)break;await page.waitForTimeout(500);}
  }
  await guard();
  const [download]=await Promise.all([page.waitForEvent('download',{timeout}),exp.click({timeout})]);
  if(!/\.xlsx$/i.test(download.suggestedFilename()))throw Error('unexpected_download');
  await mkdir(output,{recursive:true});
  const dir=await mkdtemp(join(output,'bsr-'));
  const filename=download.suggestedFilename();
  if(!/^[^\\/:*?"<>|\x00-\x1f]+\.xlsx$/i.test(filename))throw Error('unexpected_filename');
  const file=join(dir,filename);
  await download.saveAs(file);
  if(!(await stat(file)).size)throw Error('empty_download');
  return {file,source:start,observedAt:new Date().toISOString(),status:'needs_validation'};
}
