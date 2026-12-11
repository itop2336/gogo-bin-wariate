// All matching runs locally against public data, not against an address lookup service.
const kanji='〇一二三四五六七八九';
const number=(v)=>{
 if(!v.includes('十'))return [...v].map(c=>kanji.indexOf(c)).join('');
 const [a,b]=v.split('十');return String((a?kanji.indexOf(a):1)*10+(b?kanji.indexOf(b):0));
};
export function normalizeAddress(value){
 return String(value??'').normalize('NFKC').trim().replace(/^〒?\s*\d{3}-?\d{4}\s*/,'')
  .replace(/\s/g,'').replace(/[−‐‑‒–—―－]/g,'-')
  .replace(/[〇一二三四五六七八九十]+(?=丁目)/g,number)
  .replace(/(\d+)丁目-?(?=\d|$)/g,'$1-').replace(/(\d+)(?:番地の|番地|番|の)(?=\d)/g,'$1-')
  .replace(/(\d+)(?:番地|番|号)(?!室)/g,'$1');
}
const coord=p=>Array.isArray(p)&&typeof p[0]==='number'&&typeof p[1]==='number'&&p[0]>=122&&p[0]<=154&&p[1]>=20&&p[1]<=46;
function comparison(s,k){return s.startsWith(k)&&(!/\d$/.test(k)||!/^\d/.test(s.slice(k.length)))}
export function findMunicipality(raw,index){
 const s=normalizeAddress(raw);
 const explicit=index.some(p=>s.startsWith(p.pref));
 const c=[];
 for(const p of index){
  const has=s.startsWith(p.pref);
  if(explicit&&!has)continue;
  const part=has?s.slice(p.pref.length):s;
  for(const m of p.cities??[]){
   const name=(m.city??'')+(m.ward??'');
   if(name&&part.startsWith(name))c.push({key:String(m.code),s:part.slice(name.length),pref:p.pref,name});
  }
 }
 c.sort((a,b)=>b.name.length-a.name.length);
 if(!c.length||c[1]?.name.length===c[0].name.length)return null;
 return c[0];
}
export function findTown(address,towns){
 const hits=[];
 for(const town of towns){
  const full=normalizeAddress(town.label);
  if(!full)continue;
  for(const name of new Set([full,full.replace(/^大字/,''),full.replace(/^大字/,'').replace(/-$/,'')])){
   if(!name)continue;
   if(comparison(address,name))hits.push({town,length:name.length,remaining:address.slice(name.length).replace(/^-/,''),ambiguity:false});
  }
 }
 hits.sort((a,b)=>b.length-a.length);
 if(!hits.length||hits.some(h=>h.length===hits[0].length&&h.town!==hits[0].town))return null;
 return hits[0];
}
export function locate(address,index,data){
 const city=findMunicipality(address,index);
 if(!city)return {kind:'missing',reason:'対象地域の市区町村を特定できません'};
 const towns=data[city.key]??[];
 const hit=findTown(city.s,towns);
 if(!hit)return {kind:'missing',reason:'町名・丁目の候補を一つに絞れません'};
 const {town,remaining}=hit;
 const nums=remaining.match(/^\d+(?:-\d+)*/)?.[0];
 const records=town.fixed??{};
 if(nums&&coord(records[nums]))return {kind:'exact',point:records[nums],label:city.name+town.label,reason:'公開データの住所番号まで一致'};
 if(coord(town.point))return {kind:'approx',point:town.point,label:city.name+town.label,reason:'住所が不正確な可能性があります。町名・丁目の代表点です。'};
 return {kind:'missing',reason:'住所に対応する座標が見つかりません'};
}

