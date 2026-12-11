"""Package sanitized ABR city files into small deterministic map data packs."""
from pathlib import Path
import gzip,json
base=Path(__file__).resolve().parent
d=base/'map-data'
index=json.loads((d/'index.json').read_text())
groups={}
for entry in index:
 for city in entry['cities']:
  key=str(city['code'])
  groups.setdefault(key[:2],[]).append((key,(d/(key+'.json')).read_bytes()))
packs={}
for pref,items in groups.items():
 pack={}; last=0; i=0
 def flush():
  global pack,last,i
  if not pack:return
  i+=1;n=f'{pref}-{i}'
  body=b'{'+b','.join(b'"'+k.encode()+b'":'+v for k,v in pack.items())+b'}'
  (base/f'route-map-data-{n}.json.gz').write_bytes(gzip.compress(body,compresslevel=7,mtime=0))
  packs.update({k:n for k in pack});pack={};last=0
 for key,body in items:
  if last+len(body)>3_000_000:flush()
  pack[key]=body;last+=len(body)
 flush()
(base/'route-map-index.json').write_text(json.dumps({'index':index,'packs':packs},ensure_ascii=False,separators=(',',':')))
