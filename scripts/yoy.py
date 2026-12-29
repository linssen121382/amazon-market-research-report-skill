"""Generate an optional audited, static year-over-year brand snapshot."""
from collections import defaultdict
from copy import copy
from math import isfinite
from openpyxl.styles import PatternFill
from openpyxl.formatting.rule import CellIsRule

def require(ok,why):
    if not ok: raise ValueError(why)

def board(rows,days):
    require(type(days)==int and days>0,'缺期间天数')
    groups=defaultdict(lambda:[0,0,0])
    seen=set()
    for r in rows:
        if str(r.get('included',True)).lower()=='false':continue
        b=(r.get('brand') or '').strip()
        p=(r.get('parent_asin') or '').strip()
        require(b and p and p not in seen,'同比纳入行缺品牌、父体或重复父体 '+p)
        seen.add(p)
        groups[b][0]+=1
        for i,key in enumerate(('monthly_sales','monthly_revenue'),1):
            v=r.get(key+'_analysis')
            if v is None:v=r.get(key+'_raw')
            require(type(v) in (int,float) and isfinite(v) and v>=0,'同比缺量额 '+p)
            groups[b][i]+=v/days
    require(groups,'同比缺有效样本')
    totals=[sum(x[i] for x in groups.values()) for i in range(3)]
    def metrics(x):
        n,u,r=x
        return [n,u,r,r/u if u else None]+[v/t if t else None for v,t in zip(x,totals)]
    result={b:[i,b,*metrics(groups[b])] for i,b in enumerate(sorted(groups,key=lambda b:-groups[b][1]),1)}
    return result,['总计',None,*metrics(totals)]

def make_yoy(wb,ws,j,colors,m):
    if 'yoy' not in j:return
    y=j['yoy'];meta=j['meta']
    require(y.get('comparable') is True and y.get('source') and y.get('period') and y['period'] not in [meta['current_period'],meta['previous_period']],'确认同比期间、来源及可比性')
    import re
    prior,current=y['period'],meta['current_period']
    if re.fullmatch(r'[0-9]{4}-[0-9]{2}',current):
        require(prior==str(int(current[:4])-1)+current[4:],'同期月份不匹配')
    old,ot=board(y['rows'],y['days'])
    now,nt=board(j['current'],meta['current_days'])
    base=meta.get('yoy_baseline')
    require(base is None or abs(base-ot[3])<1e-6,'同期汇总与明细不一致')
    ws['L2']=y['period'];ws['L3']=ot[3];ws['P3']=nt[3]/ot[3]-1 if ot[3] else None
    sh=wb.create_sheet('同比数据展示')
    for k,d in ws.column_dimensions.items():
        if d.min and d.min>26:continue
        sh.column_dimensions[k].width=d.width
    for k in ['A1:Y1','A5:Y5','A6:I6','J6:R6','S6:Y6']:sh.merge_cells(k)
    last=8+max(len(old),len(now))
    for r in range(1,last+1):
        src=r if r<=7 else m['totalRow'] if r==last else 8
        sh.row_dimensions[r].height=ws.row_dimensions[src].height
        for c in range(1,27):
            cell=sh.cell(r,c)
            cell._style=copy(ws.cell(src,c)._style)
            if r<=7 and type(cell).__name__!='MergedCell' and ws.cell(src,c).data_type!='f':
                cell.value=ws.cell(src,c).value
            if r>=8:cell.fill=PatternFill()
    sh['A1']='同比品牌对比（按审定数据生成的快照）'
    sh['A5']='同期来源 '+str(y['source'])
    sh['A6']=y['period']+' 同期';sh['S6']='同比对比'
    for c in range(19,26):sh.cell(7,c).value=str(sh.cell(7,c).value).replace('环比','同比')
    for c in range(11,17):sh.cell(3,c).value=None
    sh['M2']='同期';sh['N2']='本期';sh['O2']='同比';sh['P2']=None;sh['L2']=None
    sh['K3']='日均销量';sh['M3']=ot[3];sh['N3']=nt[3];sh['O3']=ws['P3'].value
    roles={ws['K'+str(r)].value:ws['Z'+str(r)].value for r in range(8,m['totalRow'])}
    def put(r,c,v):
        cell=sh.cell(r,c);cell.value=v
        if isinstance(v,str):cell.data_type='s'
    for start,data,total in [(1,old,ot),(10,now,nt)]:
        for r,row in [*enumerate(data.values(),8),(last,total)]:
            for c,v in enumerate(row,start):put(r,c,v)
            role=roles.get(row[1])
            if role in colors:
                sh.cell(r,start+1).fill=PatternFill('solid',fgColor=colors[role][0])
                if start==10:
                    put(r,26,role);sh.cell(r,26).fill=PatternFill('solid',fgColor=colors[role][1])
            if start!=10:continue
            prev=ot if r==last else old.get(row[1])
            if not prev:continue
            for c,k in enumerate([3,4,2,0,5,7,8],19):
                x,z=prev[k],row[k]
                if x is None or z is None:continue
                if k==0:v=x-z if r!=last else None
                elif k in (3,4):v=z/x-1 if x else None
                else:v=z-x
                put(r,c,v)
    for op,color in [('greaterThan','E2F0D9'),('lessThan','FCE4D6')]:
        sh.conditional_formatting.add(f'S8:Y{last-1}',CellIsRule(operator=op,formula=['0'],fill=PatternFill('solid',fgColor=color)))
    m['yoy']={c.coordinate:c.value for row in sh for c in row if c.value is not None}
