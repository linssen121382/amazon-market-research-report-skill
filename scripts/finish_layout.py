"""Finalize the generated workbook without changing the approved narrative."""
import json, math, sys, unicodedata, zipfile, tempfile, os
from pathlib import Path
from copy import copy
from openpyxl import load_workbook
from openpyxl.cell.rich_text import CellRichText, TextBlock
from openpyxl.cell.text import InlineFont
from openpyxl.styles import PatternFill,Alignment
from openpyxl.drawing.image import Image
from PIL import Image as Raster, ImageDraw
from lxml import etree as ET
from validate_brand_layout import check

def finalize(raw,out,manifest,jobfile):
    m=json.loads(Path(manifest).read_text('utf8'))
    job=json.loads(Path(jobfile).read_text('utf8'))
    wb=load_workbook(raw)
    ws=wb['数据展示']
    colors={'飙升品牌':('FFF258','FFD966'),'公司品牌':('049FD7','9DC3E6'),'竞品品牌':('64E8D6','C6E0B4'),'新进品牌':('F4B7BE','F4B183')}
    for rng in list(ws.merged_cells.ranges):
        if rng.min_col==27 and rng.min_row>=7:
            ws.unmerge_cells(str(rng))
            ws.cell(rng.min_row,27).value=None
    parts=[(m['core'],True)]
    for b in m['layout']:
        parts.extend([('\n\n'+b['title']+'\n',True),(b['text'],False)])
    text=''.join(v for v,_ in parts)
    if len(text.encode('utf-16-le'))//2>32767 or text.count('\n')>253:
        raise ValueError('Excel 单格上限，保留原稿并请用户确认替代版式')
    lines=sum(max(1,math.ceil(sum(2 if unicodedata.east_asian_width(c) in 'WF' else 1 for c in line)/90)) for line in text.split('\n'))
    end=max(m['totalRow'],9+math.ceil(lines*1.3))
    ws.merge_cells(f'AA7:AF{end}')
    ws['AA7']=CellRichText([TextBlock(InlineFont(rFont='宋体',sz=11 if bold else 10,b=bold,color='155B48' if bold else '243247'),v) for v,bold in parts])
    ws['AA7'].alignment=Alignment(wrap_text=True,vertical='top',horizontal='left')
    ws['AA6']='二、指标分析'
    for j,role in enumerate(('公司品牌','竞品品牌','飙升品牌','新进品牌'),2):ws[f'Z{j}'].fill=PatternFill('solid',fgColor=colors[role][1])
    current={ws[f'K{i}'].value:ws[f'Z{i}'].value for i in range(8,m['totalRow']) if ws[f'K{i}'].value}
    for i in range(8,m['totalRow']):
        for col in ('B','K','Z'):
            role=current.get(ws[f'K{i}' if col=='Z' else f'{col}{i}'].value)
            if role in colors:ws[f'{col}{i}'].fill=PatternFill('solid',fgColor=colors[role][int(col=='Z')])
    from yoy import make_yoy
    make_yoy(wb,ws,job,colors,m)
    images=job.get('auxiliary_images',[])
    anchor=7
    with tempfile.TemporaryDirectory() as tmp:
        if not images:
            # Derive an auditable top-brand chart when no external exhibits are specified.
            top=m['chart'][:10]
            if not top:raise ValueError('没有可绘图的本期销量')
            im=Raster.new('RGB',(650,70+36*len(top)),'white')
            draw=ImageDraw.Draw(im)
            draw.text((18,15),'Daily units by current rank (J:M)',fill='#164639',font_size=21)
            for i,x in enumerate(top):
                y=56+i*36
                draw.text((16,y),f'#{i+1}',fill='black',font_size=16)
                draw.rectangle((65,y,65+425*x/(top[0] or 1),y+18),fill='#208270')
                draw.text((505,y),f'{x:,.2f}',fill='black',font_size=16)
            images=[str(Path(tmp).resolve()/'chart.png')]
            im.save(images[0])
        for item in images:
            pic=Image(str(Path(jobfile).resolve().parent/item))
            ratio=min(1,860/pic.width)
            pic.width=round(pic.width*ratio);pic.height=round(pic.height*ratio)
            ws.add_image(pic,'AG'+str(anchor))
            anchor+=math.ceil(pic.height/18)+3
        tmpfile=Path(tmp)/'render.xlsx'
        wb.save(tmpfile)
        # openpyxl clears formula caches. Restore only the same formula at the same coordinate.
        with zipfile.ZipFile(raw) as old,zipfile.ZipFile(tmpfile) as new,zipfile.ZipFile(out,'x',zipfile.ZIP_DEFLATED) as dest:
            for k in new.namelist():
                buf=new.read(k)
                if k.startswith('xl/worksheets/sheet') and k.endswith('.xml') and k in old.namelist():
                    orig=ET.fromstring(old.read(k))
                    doc=ET.fromstring(buf)
                    saved={c.get('r'):c for c in orig.findall('.//{*}c') if c.find('{*}f') is not None}
                    for c in doc.findall('.//{*}c'):
                        prev=saved.get(c.get('r'))
                        if prev is None or prev.findtext('{*}f')!=c.findtext('{*}f'):continue
                        val=prev.findtext('{*}v')
                        if val is not None and c.find('{*}v') is not None and prev.get('t','n') in ('n','str','b'):
                            c.set('t',prev.get('t','n'));c.find('{*}v').text=val
                    buf=ET.tostring(doc,encoding='UTF-8')
                dest.writestr(k,buf)
    check(out)
    if str(load_workbook(out,read_only=True)['数据展示']['AA7'].value)!=text:raise ValueError('正文回读不一致')
    m.update(fullText=text,range=f'AA7:AF{end}',imageCount=len(images))
    for b in m['layout']:b.update(range=m['range'],start=7,end=end,header='AA6:AF6')
    Path(manifest).write_text(json.dumps(m,ensure_ascii=False),encoding='utf8')

if __name__=='__main__':finalize(*sys.argv[1:])
