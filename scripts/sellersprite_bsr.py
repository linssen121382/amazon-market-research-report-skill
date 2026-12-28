"""Read local SellerSprite BSR exports. Python 3.9+ and openpyxl. No network."""
import argparse, datetime as dt, hashlib, json, re
from pathlib import Path
import openpyxl

FIELDS = {
    'rank': ['#','榜单排名','榜单序号','榜位','list rank'],
    'asin': ['asin','子asin','child asin'],
    'parent_asin':['父asin','parent asin'],
    'brand':['品牌','brand'], 'title':['商品标题','标题','product title'],
    'leaf_category':['小类目','leaf category','subcategory'],
    'category_path':['类目路径','category path'],
    'sub_bsr':['小类bsr','subcategory bsr'],
    'monthly_sales':['月销量','近30天销量','monthly sales'],
    'monthly_revenue':['月销售额','monthly revenue'],
    'child_sales':['子体销量','child sales'],
    'price':['价格','price'], 'detail_url':['商品详情页链接','product url']
}
def norm(x):
    return re.sub(r'\s+', ' ', str(x or '').strip().lower().replace('’',"'"))
def header(x):
    return re.sub(r'[(（][^()（）]*[）)]$', '', norm(x)).strip()
def extract(file,site,leaf,date):
    match=re.search(r'-([A-Za-z]{2})-(\d{8})(?: \(\d+\))?\.xlsx$',file.name,re.I)
    if match and (match[1].upper()!=site or match[2]!=date.replace('-','')):
        raise ValueError('site/date conflicts with filename: '+file.name)
    wb=openpyxl.load_workbook(file,read_only=True,data_only=True,keep_links=False)
    try:
        found=[]
        for sheet in wb:
            sheet.reset_dimensions()
            for num,row in enumerate(sheet.iter_rows(max_row=10,values_only=True),1):
                cols=[header(x) for x in row]
                keys={k:next((cols.index(a) for a in names if a in cols),None) for k,names in FIELDS.items()}
                if all(keys[k] is not None for k in ('asin','rank','leaf_category')):
                    if re.fullmatch('[A-Z]{2}',sheet.title) and sheet.title!=site:
                        raise ValueError('site conflicts with sheet name')
                    found.append((sheet,num,keys,row))
                    break
        if len(found)!=1: raise ValueError('need one detail sheet with #, ASIN and leaf category')
        sheet,num,keys,headers=found[0]
        rows=[]
        for i,row in enumerate(sheet.iter_rows(min_row=num+1,values_only=True),num+1):
            if not any(x is not None and x!='' for x in row): continue
            rec={k:row[j] if j is not None and j<len(row) else None for k,j in keys.items()}
            raw=str(rec['rank']).strip().lstrip('#').strip()
            rec['rank']=int(raw) if raw.isdigit() and 1<=int(raw)<=100 else None
            rec['asin']=str(rec['asin'] or '').strip().upper()
            rec.update(row=i,file=file.name)
            rows.append(rec)
        if not rows or not any(norm(r['leaf_category'])==norm(leaf) for r in rows):
            raise ValueError('empty or leaf category not found: '+file.name)
        return rows,dict(file=str(file.resolve()),sheet=sheet.title,sha256=hashlib.sha256(file.read_bytes()).hexdigest(),
            headers={k:headers[v] for k,v in keys.items() if v is not None})
    finally: wb.close()

def collect(files,site,leaf,date):
    dt.date.fromisoformat(date)
    rows=[]; sources=[]; ranks={}; asins={}; issues=[]
    for f in files:
        batch,meta=extract(f,site,leaf,date)
        if meta['sha256'] in [x['sha256'] for x in sources]: continue
        sources.append(meta); rows.extend(batch)
    for r in rows:
        flags=[]; rank=r['rank']; asin=r['asin']
        if rank is None: flags.append('invalid_rank')
        if not re.fullmatch('[A-Z0-9]{10}',asin): flags.append('invalid_asin')
        if norm(r['leaf_category'])!=norm(leaf): flags.append('check_leaf')
        if rank and rank in ranks: flags.append('duplicate_rank' if ranks[rank]==asin else 'rank_conflict')
        if asin and asin in asins and asins[asin]!=rank: flags.append('repeated_asin')
        if rank and 'invalid_asin' not in flags:
            ranks.setdefault(rank,asin);asins.setdefault(asin,rank)
        if flags: issues.append(dict(file=r['file'],row=r['row'],flags=flags))
    missing=sorted(set(range(1,101))-ranks.keys())
    return dict(site=site,leaf=leaf,snapshot=date,source='SellerSprite export',sales_window='unverified',
        status='needs_review' if issues else 'partial' if missing else '100_positions',
        positions=len(ranks),missing=missing,issues=issues,sources=sources,rows=rows)

if __name__=='__main__':
    arg=argparse.ArgumentParser()
    for key in ['site','leaf','date','out']:arg.add_argument('--'+key,required=True)
    arg.add_argument('files',type=Path,nargs='+')
    args=arg.parse_args()
    data=collect(args.files,args.site.upper(),args.leaf,args.date)
    result=json.dumps(data,ensure_ascii=False,default=str,allow_nan=False)
    with Path(args.out).open('x',encoding='utf8') as output:output.write(result)
    print(json.dumps({k:data[k] for k in ['status','snapshot','positions','missing']}))
