import {area} from './parser.mjs';

// YDH landscape manifest: the shipment ID is in the first column (not the phone column).
export function extractYdh(items,width){
 if(width<600)return [];
 const ratio=width/841.92;
 const centers=items.filter(i=>i.x>=49*ratio&&i.x<=85*ratio&&/^\d{12}$/.test(i.s.normalize('NFKC'))).sort((a,b)=>a.y-b.y);
 if(!centers.length)return [];
 function cell(parts){return parts.sort((a,b)=>Math.abs(a.y-b.y)<2?a.x-b.x:a.y-b.y).map(i=>i.s).join(' ').trim()}
 const out=centers.map((n,k)=>{
  const top=k?(centers[k-1].y+n.y)/2:n.y-12*ratio;
  const bottom=k+1<centers.length?(n.y+centers[k+1].y)/2:n.y+12*ratio;
  const band=items.filter(i=>i.y>=top&&i.y<bottom);
  const col=(a,b)=>band.filter(i=>i.x>=a*ratio&&i.x<b*ratio);
  const address=cell(col(379,641)), company=cell(col(214,376)), qty=cell(col(192,214));
  return {visitCode:n.s.normalize('NFKC'),address,company,qty:/^\d+$/.test(qty)?Number(qty):null,driver:'',trip:'',num:'',...area(address)};
 });
 const good=out.filter(r=>r.qty && (r.company||r.address));
 return good.length>=Math.ceil(centers.length*.75)?out:[];
}

export function codeCandidates(value){
 let s=String(value??'').slice(0,4096).normalize('NFKC').trim();
 try{s=decodeURIComponent(s)}catch{}
 const exact=s.replace(/[\s‐‑–—−-]/g,'');
 if(/^\d{12}$/.test(exact))return [exact];
 const result=new Set(Array.from(s.matchAll(/(?:^|[^0-9])(\d{12})(?=$|[^0-9])/g),m=>m[1]));
 for(const m of s.matchAll(/(?:^|[^0-9])(\d{3,4}(?:[‐‑–—− -]\d{3,4}){2,3})(?=$|[^0-9])/g)){
  const digits=m[1].replace(/\D/g,'');if(digits.length===12)result.add(digits);
 }
 return [...result];
}

export function codeIndex(rows){
 const map=new Map();
 for(const row of rows){
  if(!row.visitCode)continue;
  const list=map.get(row.visitCode)||[];
  list.push(row);map.set(row.visitCode,list);
 }
 return map;
}

export function matchCode(value,manifest,history){
 const codes=codeCandidates(value);
 if(!codes.length)return {kind:'invalid',rows:[]};
 const matches=codes.filter(code=>manifest.size?manifest.has(code):history.has(code));
 if(matches.length!==1)return {kind:matches.length?'ambiguous':'missing',rows:[]};
 const code=matches[0],supplies=manifest.get(code)||[],orders=history.get(code)||[];
 const rows=orders.length?orders.map(o=>({...o,qty:supplies.reduce((n,r)=>n+(r.qty||0),0)||null})):supplies;
 return {kind:orders.length?(orders.length>1?'multiple':'found'):'no-order',rows,code};
}

export function manifestRows(manifest,history){
 const map=codeIndex(history);
 return manifest.flatMap(item=>{
  const matches=map.get(item.visitCode);
  return matches?.length?matches.map(o=>({...item,...o,address:o.address||item.address,company:o.company||item.company})):[item];
 });
}
