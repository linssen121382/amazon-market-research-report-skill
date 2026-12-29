import {chromium} from 'playwright';
import {writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import './bsr-reader.js';
export async function readBoard(page,url,node){
  if(!node||BsrReader.category(url)!==node||!['1',null].includes(new URL(url).searchParams.get('pg')))throw Error('Check first page and node');
  const pages=[];
  for(let pg=1;pg<=2;pg++){
    try {
      const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000});
      if(!response?.ok())throw Error('access_stopped');
      const result=await page.evaluate(id=>window.BsrReader.collectCurrentPage({categoryId:id}),node);
      if(result.page!==pg||result.records.some(x=>x.rank<1+(pg-1)*50||x.rank>pg*50))result.errors.push('PAGE_RANK_MISMATCH');
      pages.push(result);
      if(result.errors.length)break;
      if(pg===1){
        const next=result.pagination.find(link=>new URL(link).searchParams.get('pg')==='2');
        if(!next){result.errors.push('NO_SECOND_PAGE_LINK');break;}
        url=next;
      }
    }catch(e){pages.push({records:[],errors:[/CHALLENGE|access_stopped/.test(e.message)?'access_stopped':'page_read_failed']});break;}
  }
  const records=pages.flatMap(p=>p.records);
  if(pages.length===2&&pages[1].records.length&&pages[0].deliveryLocation!==pages[1].deliveryLocation)pages[1].errors.push('LOCATION_CHANGED');
  const quality=BsrReader.validate(records,pages,node);
  return {pages,records,quality,status:quality.pageErrors.includes('access_stopped')?'access_stopped':quality.complete?'complete':'partial'};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const [url,node,out,channel]=process.argv.slice(2);
  if(!out||!node||BsrReader.category(url)!==node)throw Error('Expected US BSR first-page URL, node, new output.json and optional chrome/msedge channel');
  const browser=await chromium.launch({headless:true,channel});
  try{
    const page=await browser.newPage();
    await page.addInitScript({path:fileURLToPath(new URL('./bsr-reader.js',import.meta.url))});
    const result=await readBoard(page,url,node);
    await writeFile(out,JSON.stringify(result,null,2),{flag:'wx'});
    console.log(result.status,result.quality);
    if(!result.quality.complete)process.exitCode=2;
  }finally{await browser.close();}
}
