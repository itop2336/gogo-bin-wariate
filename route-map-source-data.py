"""Bundle only public ABR data. No stop lists are used at build time."""
import concurrent.futures as cf, csv, json, pathlib, subprocess, urllib.parse
root=pathlib.Path(__file__).resolve().parent
dest=root/'map-data'; dest.mkdir(exist_ok=True)
index=json.loads(subprocess.check_output(['curl','-fLsS','https://japanese-addresses-v2.geoloniamaps.com/api/ja.json']))['data']
base="https://japanese-addresses-v2.geoloniamaps.com/api/ja/"
regions={
 '東京都':{'武蔵野市','三鷹市','狛江市','調布市','府中市','小金井市','西東京市','東久留米市','清瀬市','立川市','国立市','国分寺市','八王子市','町田市','多摩市','稲城市'},
 '千葉県':{'浦安市','市川市','船橋市','松戸市','鎌ケ谷市','習志野市','柏市','流山市','八千代市','千葉市'},
 '埼玉県':{'三郷市','八潮市','草加市','川口市','戸田市','蕨市','和光市','朝霞市','新座市','志木市','越谷市','吉川市','さいたま市'},
 '神奈川県':{'川崎市','横浜市'}
}
def save(path,data): path.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
def read(pref,city,ext):
 url=base+urllib.parse.quote(pref)+'/'+urllib.parse.quote(city+ext)
 return subprocess.run(['curl','-fLsS','--retry','1','--max-time','15',url],capture_output=True).stdout
def to_number(x):
 return str(int(x)) if x and x.isdecimal() else ''
def condense(pref,m):
 name=m['city']+(m.get('ward') or '')
 try:
  js=json.loads(read(pref,name,'.json'))['data']
 except (ValueError,KeyError):
  return (str(m['code']),None,name)
 texts={k:read(pref,name,'-'+k+'.txt') for k in ('住居表示','地番') if any(k in t.get('csv_ranges',{}) for t in js)}
 towns=[]
 for t in js:
  label=''.join(t.get(k) or '' for k in ('oaza_cho','chome','koaza')); point=t.get('point')
  if not label: continue
  d={'label':label}
  if point: d['point']=[round(x,6) for x in point]
  # In addressed areas do not confuse a land-parcel record with a building address.
  fmt='住居表示' if t.get('rsdt') else '地番'
  rg=t.get('csv_ranges',{}).get(fmt); points={}
  if rg and fmt in texts:
   raw=texts[fmt][rg['start']:rg['start']+rg['length']].decode('utf-8',errors='replace')
   for row in list(csv.reader(raw.splitlines()))[2:]:
    if len(row)!=5 or not row[-2] or not row[-1]: continue
    nums=[to_number(x) for x in row[:3] if x]; 
    if not nums or not all(nums): continue
    if fmt=='住居表示' and len(nums)<2: continue
    try: p=[round(float(x),6) for x in row[-2:]]
    except ValueError: continue
    if not 122<=p[0]<=154 or not 20<=p[1]<=46: continue
    key='-'.join(nums)
    if key in points and points[key]!=p: points[key]=None
    else: points[key]=p
  fixed={k:p for k,p in points.items() if p}
  if fixed: d['fixed']=fixed
  if point or fixed: towns.append(d)
 return (str(m['code']),towns,name)
ix=[]
with cf.ThreadPoolExecutor(max_workers=12) as pool:
 for p in index:
  pref=p['pref']
  if pref not in regions:continue
  cities=[m for m in p['cities'] if m['city'] in regions[pref] or pref=='東京都' and (m['city'].endswith('区') or str(m['code']).startswith('131'))]
  jobs=[pool.submit(condense,pref,m) for m in cities]
  out={}
  # Shard by municipality; iPhone never has to download all of Tokyo's address records.
  for job in cf.as_completed(jobs):
   code,value,name=job.result()
   if value is None: print('MISSING',pref,name,flush=True); continue
   out[code]=value
   save(dest/(code+'.json'),value)
   print(code,name,len(value),sum(len(t.get('fixed',{})) for t in value),flush=True)
  ix.append({'pref':pref,'cities':[{'code':m['code'],'city':m['city'],**({'ward':m['ward']} if m.get('ward') else {})} for m in cities if str(m['code']) in out]})
save(dest/'index.json',ix)

