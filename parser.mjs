const clean = s => s.normalize('NFKC').replaceAll('戶','戸');
export const key = s => clean(s).toLowerCase().replace(/(\d)\s+(?=\d)/g,'$1-').replace(/[‐‑−–—－]/g,'-').replace(/丁目|番地?|号/g,'-').replace(/\s+/g,'');
export function area(address){
 const a=clean(address).replace(/^(東京都|大阪府|京都府|北海道|.{2,3}県)/,'').trim();
 const m=a.match(/^(.+?[区市郡])\s*([^\d\s]+)\s*(\d+)?/);
 return {ward:m?.[1]||'',town:m?.[2]||'',chome:m?.[3]||''};
}
function join(items){
 let result='',prev;
 for(const i of items){
  if(prev && (i.x < prev.x-1 || i.y-prev.y>3 || i.x-prev.x-prev.w>1.1)) result+=' ';
  result+=clean(i.s);prev=i;
 }
 return result.trim();
}
export function extract(items){
 const header=items.find(i=>i.s==='作業者名');
 if(!header)return null;
 const workerText=join(items.filter(i=>Math.abs(i.y-header.y)<4 && i.x>header.x+1 && i.x<header.x+175));
 const dy=workerText.match(/^dy\s*(\d+)(?:\s+\1)?$/i);
 const other=workerText.match(/^([a-z]{1,12}\s*\d{1,12})(?:\s+\d{1,12})?$/i);
 const addr=items.find(i=>i.s==='住所'),phone=items.find(i=>i.s==='電話番号'),name=items.find(i=>i.s==='訪問先名');
 if((!dy&&!other) || !addr || !phone || !name)return null;
 const driver=dy?'DY'+dy[1]:other[1].replace(/\s/g,'').toUpperCase();
 const numbers=items.filter(i=>i.y>addr.y && i.x<name.x-15 && /^\d{1,3}$/.test(i.s));
 const start=addr.x-12,end=phone.x-10;
 const rows=numbers.map((n,k)=>{
  const top=k?(numbers[k-1].y+n.y)/2:addr.y+2;
  const bottom=k+1<numbers.length?(n.y+numbers[k+1].y)/2:n.y+25;
  const cells=items.filter(i=>i.y>=top && i.y<bottom);
  const address=join(cells.filter(i=>i.x>=start && i.x<end));
  const company=join(cells.filter(i=>i.x>n.x+9 && i.x<start));
  return {driver,num:n.s,address,company,...area(address)};
 });
 return {driver,rows};
}
