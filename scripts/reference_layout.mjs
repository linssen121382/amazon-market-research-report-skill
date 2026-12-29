import {FileBlob,SpreadsheetFile} from '@oai/artifact-tool';
import {textRows} from './report_contract.mjs';
const hex = x => typeof x?.value === 'string' && /^[0-9a-f]{6,8}$/i.test(x.value) ? `#${x.value.slice(-6)}` : undefined;
export const col = n => {let s='';while(n){n--;s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26);}return s;};

export async function formatAt(wb,cell) {
  const r = await wb.inspect({kind:'computedStyle',sheetId:wb.worksheets.items.find(x=>x.name==='环比数据展示')?.name||'数据展示',range:cell,maxChars:5000});
  const s = r.ndjson.split(/\r?\n/).map(x=>JSON.parse(x)).find(x=>x.kind==='computedStyle')?.style;
  if (!s) throw new Error(`母版样式缺失：${cell}`);
  const result = {font:{size:s.font?.fontSize||10,name:s.font?.typeface||'宋体',bold:Boolean(s.font?.bold)},wrapText:Boolean(s.wrapText)};
  const fill=hex(s.fill?.color),color=hex(s.font?.fill?.color);
  if(fill)result.fill=fill;if(color)result.font.color=color;
  for(const k of ['horizontalAlignment','verticalAlignment'])if(s[k])result[k]=s[k];
  result.borders={};
  for(const k of ['top','bottom','left','right'])if(s.border?.[k]?.style)result.borders[k]={style:s.border[k].style,...(hex(s.border[k].color)?{color:hex(s.border[k].color)}:{})};
  return result;
}

export async function loadReferenceProfile(filename) {
  const ref = await SpreadsheetFile.importXlsx(await FileBlob.load(filename));
  const sheet=ref.worksheets.items.find(x=>x.name==='环比数据展示')||ref.worksheets.getItem('数据展示');
  const values=sheet.getRange('AA1:AA150').values;
  const sectionRows=values.map((r,i)=>({row:i+1,text:String(r[0]||'')})).filter(r=>/^[一二三四五六七八九十\d]+[、.]/.test(r.text) && r.row>=8);
  const first=sectionRows[0]?.row;
  const strategy=sectionRows.find(r=>/策略/.test(r.text))?.row;
  const single=String(sheet.getRange('AA6').values[0][0]).includes('指标分析') && ['B7','K7','S7','Z7'].every(a=>sheet.getRange(a).values[0][0]);
  if (!single && (!first || !strategy || !String(sheet.getRange('AA6').values[0][0]).includes('结论'))) throw new Error('母版不是受支持的A:Y表格、AA:AF结论布局；需按该母版调整脚本，不能静默套通用主题。');
  const samples={title:'A1',market:'A5',previous:'A6',current:'J6',compare:'S6',header:'A7',compareHeader:'S7',panel:'AA6',summary:'AA7',section:`AA${first}`,body:`AA${first+1}`,strategy:`AA${strategy}`,strategyBody:`AA${strategy+1}`,data:'A8',company:'Z8',competitor:'Z9',surge:'Z10',entrant:'Z11'};
  if(single)Object.assign(samples,{body:'AA7',section:'AA7',strategy:'AA7',strategyBody:'AA7',company:'Z2',competitor:'Z3',surge:'Z4',entrant:'Z5'});
  const formats={};
  for(const [key,cell] of Object.entries(samples))formats[key]=await formatAt(ref,cell);
  const widths=Array.from({length:32},(_,i)=>sheet.getRange(`${col(i+1)}1`).format.columnWidth);
  // Blank continuation columns inherit AA's width in this reference layout.
  for(let i=26;i<32;i++)if(!Number.isFinite(widths[i]) || widths[i]<12)widths[i]=widths[26];
  const heights=Object.fromEntries([1,5,6,7].map(r=>[r,sheet.getRange(`A${r}`).format.rowHeight]));
  const bodyFont=formats.body.font.size;
  if(bodyFont<9)throw new Error('参考正文小于9pt，请确认可读性而非继续缩小。');
  return {filename,widths,heights,formats,samples};
}

export function applyReferenceProfile(sheet,p,{first,last,totalRow,endRow,layout,prev,curr,roleMap}) {
  const ranges={title:'A1:Y1',market:'A5:Y5',previous:'A6:I6',current:'J6:R6',compare:'S6:Y6',header:'A7:R7',compareHeader:'S7:Y7',panel:'AA6:AF6',summary:'AA7:AF7'};
  for(const [key,range] of Object.entries(ranges))sheet.getRange(range).format=p.formats[key];
  for(let i=0;i<32;i++)sheet.getRange(`${col(i+1)}1:${col(i+1)}${endRow}`).format.columnWidth=p.widths[i];
  for(const [r,height] of Object.entries(p.heights))sheet.getRange(`A${r}:AF${r}`).format.rowHeight=height;
  // Preserve source-template body typography without overwriting conditional fills/numeric formats.
  sheet.getRange(`A${first}:Y${last}`).format.font={size:p.formats.data.font.size,name:p.formats.data.font.name};
  const roleKeys={'公司品牌':'company','竞品品牌':'competitor','飙升品牌':'surge','新进品牌':'entrant'};
  let legendRow=2;
  for(const [role,key] of Object.entries(roleKeys)) {
    sheet.getRange(`Z${legendRow}`).values=[[role]];sheet.getRange(`Z${legendRow}`).format=p.formats[key];legendRow++;
    for(const [items,brandCol] of [[prev,'B'],[curr,'K']])items.forEach((r,i)=>{const actual=roleMap.get(r.brand)||'';if(actual===role)sheet.getRange(`${brandCol}${first+i}`).format.fill=p.formats[key].fill;});
  }
  for(const block of layout){
    sheet.getRange(block.header).format=p.formats[block.key==='strategies'?'strategy':'section'];
    sheet.getRange(block.range).format={...p.formats[block.key==='strategies'?'strategyBody':'body'],wrapText:true,verticalAlignment:'top'};
  }
}

export function verifyPanel(sheet,manifest,analysis) {
  const expectedKeys=['market_summary','head_brands','growth_brands','core_competitors','entrants','company_brand','strategies'];
  if(JSON.stringify(manifest.layout.map(x=>x.key))!==JSON.stringify(expectedKeys))throw new Error('结论章节遗漏或顺序错误。');
  const widthPx=Array.from({length:6},(_,i)=>sheet.getRange(`${col(i+27)}1`).format.columnWidth*7+5).reduce((a,b)=>a+b,0);
  if(sheet.getRange('AA7').values[0][0] !== manifest.core) throw new Error('核心判断内容丢失。');
  // Summary stays compact because it shares the table-header row.
  if(textRows(manifest.core,{widthPx,fontSize:10})*18 > sheet.getRange('AA7').format.rowHeight+8) throw new Error('核心判断过长：请只保留核心判断，详细解释放市场正文。');
  for(const b of manifest.layout){
    const expected=b.key==='strategies' ? analysis.strategies.map((s,i)=>`${i+1}. ${s.narrative}`).join('\n\n') : analysis[b.key].map(x=>x.narrative.trim().replace(/\\n/g,'\n')).join('\n\n');
    const actual=sheet.getRange(b.range.split(':')[0]).values[0][0];
    if(actual!==expected || b.text!==expected)throw new Error(`结论文字缺失或被改写：${b.key}`);
    const needed=textRows(expected,{widthPx,fontSize:b.fontSize})*18;
    let available=0;for(let r=b.start;r<=b.end;r++)available+=sheet.getRange(`AA${r}`).format.rowHeight;
    if(available+0.1<needed)throw new Error(`结论可能裁切：${b.key}，需要${needed}pt，实际${available}pt。`);
  }
}
