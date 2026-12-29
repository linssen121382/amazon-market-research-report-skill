"""Read-only release gate for the approved brand comparison layout."""
import sys,re,zipfile
from xml.etree import ElementTree as ET
from posixpath import dirname,join,normpath,basename
def check(file,manifest=None):
 with zipfile.ZipFile(file) as z:
  def xml(k):return ET.fromstring(z.read(k))
  def rel(k):
   return {n.get('Id'):normpath(join(dirname(k),n.get('Target'))).lstrip('/') for n in xml(join(dirname(k),'_rels',basename(k)+'.rels'))}
  def link(n):return next(v for k,v in n.attrib.items() if k.endswith('}id'))
  def require(ok,why):
   if not ok:raise ValueError(why)
  k='xl/workbook.xml';sheets={n.get('name'):rel(k)[link(n)] for n in xml(k).find('{*}sheets')}
  name='环比数据展示' if '环比数据展示' in sheets else '数据展示'
  k=sheets[name];s=xml(k);cells={c.get('r'):c for c in s.iter() if c.tag.endswith('}c')}
  strings=xml('xl/sharedStrings.xml') if 'xl/sharedStrings.xml' in z.namelist() else []
  def value(a):
   if a not in cells:return ''
   c=cells[a];v=c.findtext('{*}v','')
   if c.get('t')=='s':c=strings[int(v)]
   return ''.join(n.text or '' for n in c.findall('.//{*}t')) or v
  merges=[m.get('ref') for m in s.findall('.//{*}mergeCell')]
  require(all(t in merges for t in ['A6:I6','J6:R6','S6:Y6','AA6:AF6']),'母表区域不匹配')
  require(all(value(c) for c in ['B7','K7','S7','Z7','AA6','AA7']),'缺少比较表头或正文')
  require([m for m in merges if re.match(r'AA(?!6:)',m)]==[m for m in merges if re.fullmatch(r'AA7:AF[0-9]+',m)] and len([m for m in merges if m.startswith('AA7:AF')])==1,'正文必须是 AA7:AF末行 一个合并区')
  require(not any(re.fullmatch(r'A[A-F][0-9]+',a) and int(a[2:])>7 and value(a) for a in cells),'正文分散')
  require(0<value('AA7').count('\n')<=253 and len(value('AA7'))<=32767,'正文分区或 Excel 容量异常')
  count=0
  for d in s.findall('{*}drawing'):
   for obj in xml(rel(k)[link(d)]):
    if obj.find('.//{*}pic') is None:continue
    require(int(obj.findtext('{*}from/{*}col','-1'))>=32,'辅助图片必须在 AG 及以右')
    count+=1
  require(count>0,'缺辅助图')
  prose_len=len(value('AA7'))
  if manifest:
   import json
   with open(manifest,encoding='utf8') as f:m=json.load(f)
   require(value('AA7')==m['fullText'] and count==m['imageCount'],'正文或图片数量不一致')
  styles=xml('xl/styles.xml')
  def color(addr):
   xf=styles.find('{*}cellXfs')[int(cells[addr].get('s',0))]
   fill=styles.find('{*}fills')[int(xf.get('fillId',0))]
   fg=fill.find('.//{*}fgColor')
   return fg.get('rgb','')[-6:].upper() if fg is not None else ''
  palette={'飙升品牌':('FFF258','FFD966'),'公司品牌':('049FD7','9DC3E6'),'竞品品牌':('64E8D6','C6E0B4'),'新进品牌':('F4B7BE','F4B183')}
  for title in [name,'同比数据展示']:
   if title not in sheets:continue
   sh=xml(sheets[title]);cells={c.get('r'):c for c in sh.iter() if c.tag.endswith('}c')}
   previous={value(k).strip().casefold():k for k in cells if re.fullmatch('B[0-9]+',k) and int(k[1:])>=8 and value(k)}
   for addr in cells:
    if not re.fullmatch('Z[0-9]+',addr) or int(addr[1:])<8 or value(addr) not in palette:continue
    role=value(addr);a='K'+addr[1:];brand=value(a).strip().casefold()
    require(brand and (color(a),color(addr))==palette[role],title+' 请核对 '+a+' 与 '+addr+' 的角色色 '+role)
    if brand in previous:
     require(color(previous[brand])==color(a),title+' 对比期品牌漏色 '+previous[brand]+' '+brand)
  if manifest and 'yoy' in m:
   require('同比数据展示' in sheets,'缺同期明细页')
   cells={c.get('r'):c for c in xml(sheets['同比数据展示']).iter() if c.tag.endswith('}c')}
   for addr,v in m['yoy'].items():
    raw=value(addr)
    require(raw==v if isinstance(v,str) else bool(raw) and abs(float(raw)-v)<1e-8*max(1,abs(v)),'同比不一致 '+addr)
   require(not any(value(a) and a not in m['yoy'] for a in cells),'同比出现额外值')
  print('PASS',name,prose_len,count)
if __name__=='__main__':check(*sys.argv[1:])

