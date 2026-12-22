import {findMunicipality,locate} from './route-address.mjs';
import {driverLabel} from "./driver.mjs";
const make=(tag,text,klass)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(klass)e.className=klass;return e};
let ui,map,serial=0,firstIndex;
const regions=new Map();
const local=(path)=>new URL(path,import.meta.url);
const json=async(path)=>{
 const res=await fetch(local(path),{credentials:'same-origin',redirect:'error'});
 if(!res.ok)throw Error('住所データを読み込めません');
 return res.json();
};
function data(pack){
 if(!regions.has(pack)){
  const pending=(async()=>{
   const response=await fetch(local('./route-map-data-'+pack+'.json.gz'),{credentials:'same-origin',redirect:'error'});
   if(!response.ok)throw Error('住所データを読み込めません');
   if(!('DecompressionStream' in window))throw Error('対応ブラウザが必要です');
   // Some hosts transparently decompress .gz files. Detect that case by magic bytes.
   const buf=await response.arrayBuffer(),bytes=new Uint8Array(buf);
   const parser=bytes[0]===31&&bytes[1]===139?new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))):new Response(buf);
   return parser.json();
  })().catch(e=>{regions.delete(pack);throw e});
  regions.set(pack,pending);
  if(regions.size>8)regions.delete(regions.keys().next().value);
 }
 return regions.get(pack);
}
export function library(){
 if(window.L?.version==='1.9.4')return Promise.resolve(window.L);
 let node=document.querySelector('script[data-route-leaflet]');
 if(!node){node=make('script');node.src=local('./route-leaflet.js');node.dataset.routeLeaflet='true';document.head.append(node)}
 return new Promise((res,rej)=>{
  node.addEventListener('load',()=>res(window.L),{once:true});
  node.addEventListener('error',()=>{node.remove();rej(Error('地図を読み込めません'))},{once:true});
 });
}
function getUI(){
 if(ui)return ui;
 const dialog=make('dialog',undefined,'routeMapDialog');
 dialog.id='routeMapDialog';
 dialog.setAttribute('aria-labelledby','routeMapTitle');
 const head=make('header',undefined,'routeMapHead');
 const title=make('h2');title.id='routeMapTitle';
 const close=make('button','閉じる');close.type='button';close.onclick=()=>dialog.close();
 head.append(title,close);
 const status=make('p',undefined,'routeMapStatus');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const canvas=make('div',undefined,'routeMapCanvas');canvas.setAttribute('aria-label','訪問先地図');
 const legend=make('p','● 住所番号まで一致　 🟠 推定位置（現地・配達前に住所確認）','routeMapLegend');
 const details=make('ol',undefined,'routeMapList');
 const credit=make('p',undefined,'routeMapCredit');const a=make('a','東京23区・近隣の対応エリア。住所データ：デジタル庁 ABR / Geolonia（CC BY 4.0、加工済み）');
 a.href='https://github.com/geolonia/japanese-addresses-v2#%E5%87%BA%E5%85%B8';a.target='_blank';a.rel='noopener noreferrer';credit.append(a);
 dialog.append(head,status,canvas,legend,details,credit);
 document.body.append(dialog);
 dialog.addEventListener('close',()=>{serial++;map?.remove();map=null;details.replaceChildren();status.textContent='';title.textContent=''});
 ui={dialog,title,status,canvas,details};
 return ui;
}
const titleFor=r=>r.num?'荷物番号 '+r.num:'荷物番号 未確認';
const appendCompany=(parent,r)=>{
 const company=String(r.company??'').trim();
 if(company)parent.append(make('p',company,'routeMapCompany'));
};
const driverFor=r=>[driverLabel(r),r.trip?String(r.trip)+'便':''].filter(Boolean).join(' ／ ');
const markerNumber=r=>String(r.num??'').trim().slice(0,10)||'?';
export async function showRouteMap(rows,label){
 const {dialog,title,status,canvas,details}=getUI();
 if(!rows.length)return;
 const ticket=++serial;
 map?.remove();map=null;
 title.textContent=label+'の配達先';
 status.textContent='配達先の位置を照合中…';
 details.replaceChildren();canvas.hidden=false;
 if(!dialog.open)dialog.showModal();
 try{
  firstIndex??=json('./route-map-index.json').catch(e=>{firstIndex=null;throw e});
  const [L,{index,packs}]=await Promise.all([library(),firstIndex]);
  const all=new Map();
  const codes=new Set(rows.map(r=>findMunicipality(r.address,index)).filter(Boolean).map(c=>packs[c.key]).filter(Boolean));
  const failures=new Set();
  await Promise.all([...codes].map(async c=>{try{Object.entries(await data(c)).forEach(([key,value])=>all.set(key,value))}catch{failures.add(c)}}));
  if(ticket!==serial||!dialog.open)return;
  const lookup=Object.fromEntries(all);
  const located=rows.map(r=>{
   const c=findMunicipality(r.address,index);
   return {r,...(c&&failures.has(packs[c.key])?{kind:'missing',reason:'この地域の参照データを読み込めません'}:locate(r.address,index,lookup))};
  });
  const pins=new Map();
  for(const p of located)if(p.point){
   const k=p.point.join(',');
   if(!pins.has(k))pins.set(k,[]);
   pins.get(k).push(p);
  }
  if(pins.size){
   map=L.map(canvas,{maxZoom:18,minZoom:5,scrollWheelZoom:false,attributionControl:true});
   map.attributionControl.setPrefix(false);
   L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png',{minZoom:5,maxZoom:18,
    noWrap:true,referrerPolicy:'no-referrer',
    attribution:'<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener noreferrer">国土地理院</a>'}).addTo(map);
   const bounds=[];
   for(const group of pins.values()){
    const [lng,lat]=group[0].point;
    bounds.push([lat,lng]);
    const approx=group.some(p=>p.kind==='approx');
    const raw=group.slice(0,3).map(p=>markerNumber(p.r)).join('・')+(group.length>3?' ＋'+(group.length-3):'');
    const icon=make('span',raw,'routePin'+(approx?' estimated':''));
    const marker=L.marker([lat,lng],{icon:L.divIcon({className:'routePinAnchor',html:icon,iconSize:[0,0]}),title:group.map(p=>titleFor(p.r)).join('、'),riseOnHover:true});
    const popup=make('div',undefined,'routeMapPopup');
    for(const p of group){
     const section=make('section');section.append(make('strong',titleFor(p.r)),make('small',driverFor(p.r)));
     appendCompany(section,p.r);
     section.append(make('p',p.r.address||'住所なし'),make('small',p.reason,p.kind));
     popup.append(section);
     p.marker=marker;
    }
    marker.bindPopup(popup,{maxHeight:200,maxWidth:240}).addTo(map);
   }
   map.fitBounds(bounds,{padding:[35,38],maxZoom:15,animate:false});
  }else canvas.hidden=true;
  const approx=located.filter(p=>p.kind==='approx').length;
  const missing=located.filter(p=>p.kind==='missing').length;
  status.textContent=located.length+'件 ／ 住所番号まで一致 '+(located.length-approx-missing)+'件 ／ 推定 '+approx+'件 ／ ピンなし '+missing+'件';
  for(const p of located){
   const item=make('li');
   const top=p.marker?make('button',titleFor(p.r)):make('strong',titleFor(p.r));
   if(p.marker){top.type='button';top.onclick=()=>{map.panTo(p.marker.getLatLng(),{animate:false});p.marker.openPopup();canvas.scrollIntoView({block:'nearest'})}}
   item.append(top,make('small',driverFor(p.r)));
   appendCompany(item,p.r);
   item.append(make('div',p.r.address||'住所なし'),make('small',p.reason,p.kind));
   details.append(item);
  }
 }catch{
  if(ticket!==serial||!dialog.open)return;
  canvas.hidden=true;status.textContent='地図または住所データを読み込めません。閉じてからもう一度お試しください。';
  for(const r of rows){const li=make('li');li.append(make('strong',titleFor(r)));appendCompany(li,r);li.append(make('div',r.address||'住所なし'));details.append(li)}
 }
}

// Fetch packaged area files only. Never include delivery details in a request.
export async function refineSF(stops){
 firstIndex??=json('./route-map-index.json').catch(e=>{firstIndex=null;throw e})
 const {index,packs}=await firstIndex
 const batches=new Map()
 for(const stop of stops){
 if(stop.fixed)continue
 const city=findMunicipality(stop.addr,index),pack=packs[city?.key]
 if(!pack)continue
 if(!batches.has(pack))batches.set(pack,[])
 batches.get(pack).push(stop)
 }
 const todo=[...batches]
 async function worker(){
 while(todo.length){
 const [pack,rows]=todo.pop()
 try{
 const lookup=await data(pack)
 for(const stop of rows){
 const r=locate(stop.addr,index,lookup)
 if(!stop.fixed&&r.point&&(r.kind==='exact'||!stop.pt)){
 stop.pt=r.point;stop.exact=r.kind==='exact'
 }
 }
 }catch{/* Keep the bundled town coordinates offline. */}
 }
 }
 await Promise.all([worker(),worker(),worker()])
}
