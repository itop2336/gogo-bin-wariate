import {enablePaste} from "./paste.mjs"
import {narrow} from './narrow.mjs';
import {extract,key} from './parser.mjs';
import {extractYdh,manifestRows,codeIndex} from './ydh.mjs';
import {setScanData} from './scanner.mjs';
import {addressCopyControl} from './copy.mjs';
import {driverLabel,driverFilterLabels} from './driver.mjs';
import {getRoute,keepRoute,clearRoute} from './route-cache.mjs';
const $=id=>document.getElementById(id);
let rows=[],drivers=[],url='',loading=false,driver='',path=[];
let renderedRows=null,driverLabels=new Map();
let history=null,manifest=null,classic=null,exportKind=null,loadedAt=null;
const routeDate=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const routeDay=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',year:'numeric',month:'numeric',day:'numeric'});
const olderRoute=(savedAt,now=Date.now())=>savedAt!==null&&routeDay.format(savedAt)!==routeDay.format(now);
const cards=new Map();
const prompts={ward:'区・市を選ぶ',town:'町名を選ぶ',chome:'住所の最初の数字を選ぶ',street:'番地を選ぶ'};
function choice(label,action,count){
 const button=document.createElement('button');button.type='button';button.textContent=label;
 if(count!==undefined){const small=document.createElement('small');small.textContent=count+'件';button.append(small)}
 button.onclick=action;return button;
}
function render(){
 const {candidates,field,groups}=narrow(rows,driver,path,$('query').value);
 const modes=$('driverList');modes.replaceChildren();
 if(rows.length)for(const d of ['',...drivers]){
  const button=choice((d&&driverLabels.get(d))||d||'全車両',()=>{driver=d;clearFilters()});
  button.setAttribute('aria-pressed',String(driver===d));
  const group=document.createElement('span');group.className='routeDriverGroup';
  const mapButton=choice('地図で見る',async()=>{
   const stops=rows.filter(r=>!d||r.driver===d);
   const label=(d&&driverLabels.get(d))||d||'全車両';
   try{const {showRouteMap}=await import('./route-map.mjs');await showRouteMap(stops,label)}
   catch{window.alert('地図を開けませんでした。通信を確認して再試行してください。')}
  });
  mapButton.className='routeMapButton';
  mapButton.setAttribute('aria-label',((d&&driverLabels.get(d))||d||'全車両')+'の配達先を地図で見る');
  group.append(button,mapButton);modes.append(group);
 }
 const trail=$('trail');trail.replaceChildren();
 if(path.length){
  const breadcrumb=document.createElement('b');breadcrumb.textContent=path.map(s=>s.label).join(' › ');
  trail.append(choice('‹ 戻る',()=>{path.pop();render()}),breadcrumb);
 }
 $('stage').textContent=field?prompts[field]:'';
 $('choices').replaceChildren(...groups.map(([label,count])=>choice(label,()=>{path.push({field,label});render()},count)));
 const active=path.length || $('query').value;
 $('reset').hidden=!active;
 $('count').textContent=rows.length?(candidates.length===1?'この荷物です':candidates.length?'該当 '+candidates.length+' 件':'一致する荷物がありません。検索条件を変えてください。'):'配車表を読み込むと検索できます';
 if(renderedRows===rows){
  const visible=new Set(candidates);
  for(const [row,card] of cards){
   const hidden=!visible.has(row);
   if(card.hidden!==hidden)card.hidden=hidden;
  }
  return;
 }
 renderedRows=rows;
 cards.clear();
 const identities=new Map();
 for(const r of rows){
  const id=key(r.address)+'|'+key(r.company);
  identities.set(id,(identities.get(id)||0)+1);
 }
 const fragment=document.createDocumentFragment();
 for(const r of rows){
  const card=document.createElement('article');
  card.innerHTML='<div class="ticket"><b></b><small>荷物番号</small><strong></strong></div><div class="detail"><b></b><p></p><button>住所をコピー</button></div>';
  const ticket=card.firstElementChild,detail=card.lastElementChild;
  ticket.classList.toggle('alt',drivers.indexOf(r.driver)%2===1);
  ticket.firstChild.textContent=[driverLabel(r),r.trip&&r.trip+'便'].filter(Boolean).join(' ／ ')||'YDH';ticket.lastChild.textContent=r.num||'未確認';
  detail.firstChild.textContent=r.address||'住所を元のPDFで確認';detail.children[1].textContent=[r.company,r.visitCode&&'訪問先コード '+r.visitCode].filter(Boolean).join(' ／ ');
  if(identities.get(key(r.address)+'|'+key(r.company))>1){
   const note=document.createElement('small');note.textContent='同じ住所・訪問先の別番号あり。元の表で照合してください。';detail.children[1].append(document.createElement('br'),note);
  }
  const button=detail.lastChild;const [,feedback,manual]=addressCopyControl(r.address,button);detail.append(feedback,manual);cards.set(r,card);fragment.append(card);
 }
 $('results').replaceChildren(fragment);
}
function clearFilters(){path=[];$('query').value='';render()}
$('reset').onclick=clearFilters;$('query').oninput=render;
$('pick').onclick=()=>$('file').click();$('file').onchange=e=>{read(e.target.files);e.target.value=''};
const drop=$('drop');drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')};drop.ondragleave=()=>drop.classList.remove('over');drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');read(e.dataTransfer.files)};
let imageURL='', imageRequest=0;
function clearImage(){
 imageRequest++;
 $('imageResult').replaceChildren();
 if(imageURL){URL.revokeObjectURL(imageURL);imageURL=''}
}
async function showImage(pdfUrl,pageNumber,name){
 clearImage();
 const request=imageRequest;
 const result=$('imageResult');
 result.textContent='画像を準備中…';
 let doc;
 try{
  const lib=await import('./vendor/pdf.min.mjs');
  lib.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',import.meta.url).href;
  doc=await lib.getDocument({url:pdfUrl,isEvalSupported:false}).promise;
  const page=await doc.getPage(pageNumber);
  const viewport=page.getViewport({scale:2.5});
  const canvas=document.createElement('canvas');
  canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
  await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  canvas.width=canvas.height=0;
  if(request!==imageRequest)return;
  if(!blob)throw Error('PNG');
  imageURL=URL.createObjectURL(blob);
  const img=new Image();img.src=imageURL;img.alt=name;
  const link=document.createElement('a');link.href=imageURL;link.download=name+'.png';link.textContent='PNG画像を保存';
  const help=document.createElement('small');help.textContent='iPhoneは画像を長押しして「写真に保存」もできます。';
  result.replaceChildren(link,help,img);
 }catch{if(request===imageRequest)result.textContent='画像を作成できませんでした。ページを選び直してください。'}
 finally{if(doc)await doc.destroy()}
}
async function readPDF(bytes){
 let pdf;
 try{
  const lib=await import('./vendor/pdf.min.mjs');lib.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',import.meta.url).href;
  pdf=await lib.getDocument({data:bytes.slice(0),isEvalSupported:false}).promise;
  const pages=[],entries=[],labels=[],ydh=[];
  for(let p=1;p<=pdf.numPages;p++){
   const pg=await pdf.getPage(p);
   const items=(await pg.getTextContent()).items.filter(i=>i.str?.trim()).map(i=>({s:i.str.trim(),x:i.transform[4],y:pg.view[3]-i.transform[5],w:i.width}));
   const parsed=extract(items);
   if(parsed){pages.push(p-1);labels.push(parsed.driver);entries.push(...parsed.rows)}
   else ydh.push(...extractYdh(items,pg.view[2]-pg.view[0]));
  }
  if(!pages.length&&ydh.length)return {entries:ydh,labels:Array.from({length:pdf.numPages},()=> 'YDH午後便'),blob:new Blob([bytes],{type:'application/pdf'}),kind:'manifest'};
  if(!pages.length)throw Error('PDFの形式');
  await import('./vendor/pdf-lib.min.js');
  const source=await PDFLib.PDFDocument.load(bytes),out=await PDFLib.PDFDocument.create();
  for(const page of await out.copyPages(source,pages))out.addPage(page);
  return {out,entries,labels,kind:'classic'};
 }finally{if(pdf)await pdf.destroy()}
}
function setExport(data){
 exportKind=data?.blob?data.kind:null;
 clearImage();$('exports').hidden=!data?.blob;$('exports').open=false;$('preview').removeAttribute('href');$('pageButtons').replaceChildren();
 $('save').hidden=true;$('save').removeAttribute('href');if(url)URL.revokeObjectURL(url);url='';
 if(!data?.blob)return;
 url=URL.createObjectURL(data.blob);const save=$('save');
 save.href=url;save.download=data.name.replace(/\.(pdf|xlsx?)$/i,'')+(data.kind==='manifest'?'.pdf':'_全車両一覧.pdf');save.hidden=false;
 $('preview').href=url;
 data.labels.forEach((label,i)=>{
  const name=data.name.replace(/\.(pdf|xlsx?)$/i,'')+'_'+label+'_'+(i+1);
  $('pageButtons').append(choice(label+'（'+(i+1)+'ページ）',()=>showImage(url,i+1,name)));
 });
}
function refresh(){
 const m=manifest?.entries||[],h=history?.entries||[];
 const source=manifest?manifestRows(m,h):history?h:classic?.entries||[];
 rows=source.map(row=>({...row,searchText:key(row.address+' '+row.company+' '+(row.visitCode||''))}));
 drivers=[...new Set(rows.map(r=>r.driver).filter(Boolean))];driverLabels=driverFilterLabels(rows);driver='';
 const labels=[manifest&&'YDH: '+manifest.name,history&&'案件履歴: '+history.name,classic&&'配車表: '+classic.name].filter(Boolean);
 $('loadedSources').textContent=labels.join(' ／ ');$('loadedSources').hidden=!labels.length;$('clearData').hidden=!labels.length;
 $('controls').disabled=!rows.length;clearFilters();
 setScanData(m,h);
}
function localRouteText(text=''){
 const note=$('localRoute');note.textContent=text;note.hidden=!text;
}
function lockInput(value){
 loading=value;$('pick').disabled=value;$('clearData').disabled=value;
}
function routeNames(){
 return [manifest,history,classic].filter(Boolean).map(source=>source.name).join(' ＋ ');
}
async function restoreRoute(){
 lockInput(true);
 try{
  const saved=await getRoute();
  if(!saved)return;
  loadedAt=saved.savedAt;
  history=saved.history||null;manifest=saved.manifest||null;classic=saved.classic||null;
  const sources={history,manifest,classic};
  setExport(sources[saved.exportKind]||null);refresh();
  $('filename').textContent=routeNames();
  $('hint').textContent='この端末で読み込みます';
  const older=olderRoute(saved.savedAt);
  localRouteText('前回の配車表を復元しました（'+routeDate.format(saved.savedAt)+' 読み込み'+(rows.length?'・'+rows.length+'件':'')+'）。'+(older?'今日の分を仕分けるときは、新しい配車表を選んでください。':''));
 }catch{
  localRouteText('前回の配車表を復元できませんでした。ファイルを選び直してください。');
 }finally{lockInput(false)}
}
$('clearData').onclick=async()=>{
 if(loading)return;
 lockInput(true);
 loadedAt=null;history=manifest=classic=null;setExport(null);refresh();
 $('filename').textContent='配車表PDF・YDH午後便PDF・案件履歴Excel';$('hint').textContent='ここにドラッグ＆ドロップもできます';$('status').textContent='';
 try{
  await clearRoute();localRouteText('この端末の保存分も消去しました。');
 }catch{
  localRouteText('画面からは消去しました。端末の保存分を消せない場合はブラウザのサイトデータを削除してください。');
 }finally{lockInput(false)}
};
async function read(files){
 if(!files?.length||loading)return;
 lockInput(true);$('controls').disabled=true;
 $('filename').textContent=Array.from(files,f=>f.name).join(' ＋ ');$('hint').textContent='この端末で読み込みます';$('status').textContent='配車表を確認中…';
 const notes=[];let latest=null;
 const startedAt=Date.now(),replacePrevious=olderRoute(loadedAt,startedAt);
 try{
  for(const file of files){
   const isExcel=/\.xlsx?$/i.test(file.name);
   try{
    const bytes=await file.arrayBuffer();let data;
    if(isExcel){
     const {readHistory,makeExcelPDF}=await import('./excel.mjs');
     const entries=readHistory(bytes,{allDrivers:true});
     if(!entries.length)throw Error('訪問順のある案件がありません。');
     data={entries,labels:[],kind:'history'};
     if(entries.length){
      try{await import('./vendor/pdf-lib.min.js');const a=await makeExcelPDF(entries);data={...data,out:a.out,labels:a.labels}}
      catch{notes.push('Excelの検索は使えますが、一覧PDFは作成できませんでした。')}
     }
     if(!entries.some(r=>r.visitCode))notes.push('Excelに訪問先コードがないため、コード照合は使えません。');
    }else{data=await readPDF(bytes)}
    if(data.out)data.blob=new Blob([await data.out.save()],{type:'application/pdf'});
    data.name=file.name;
    if(!latest&&replacePrevious)history=manifest=classic=null;
    if(data.kind==='manifest'){manifest=data;classic=null}
    else if(data.kind==='history'){history=data;classic=null}
    else{classic=data;history=manifest=null}
    latest=data;
   }catch(e){
    notes.push(file.name+'：'+(isExcel&&e.message?.startsWith('案件ステータス履歴')?e.message:isExcel?'訪問順のある元の案件ステータス履歴を選んでください。':'対応する配車表またはYDH午後便の文字入りPDFを選んでください。'));
   }
  }
  if(latest){
   setExport(latest.blob?latest:manifest||null);refresh();
   const m=manifest?.entries||[],h=history?.entries||[],codes=codeIndex(h);
   const matched=m.filter(row=>codes.has(row.visitCode)).length;
   const info=manifest?(history?'YDH '+m.length+'件 ／ 照合 '+matched+'件'+(matched<m.length?' ／ 訪問順未確認 '+(m.length-matched)+'件':''):'YDH '+m.length+'件。訪問順を見るには、この便の案件履歴Excelも追加してください。'):drivers.map(d=>(driverLabels.get(d)||d)+'　'+rows.filter(r=>r.driver===d).length+'件').join('　／　');
   $('status').textContent=[info||'案件はありません。',...notes].join('　');
   const savedAt=loadedAt=startedAt;
   try{
    await keepRoute({history,manifest,classic,exportKind},savedAt);
    localRouteText('この端末に保存済み（'+routeDate.format(savedAt)+'）。次の配車表を読み込むか「読み込み内容を消す」まで残ります。');
   }catch{
    let previousCleared=false;
    try{await clearRoute();previousCleared=true}catch{}
    localRouteText('この端末に保存できませんでした。'+(previousCleared?'開き直したら再読み込みしてください。':'開き直すと前の配車表が出ることがあります。ファイル名を確認してください。'));
   }
   if(rows.length)requestAnimationFrame(()=>$('finder').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}));
  }else{if(routeNames())$('filename').textContent=routeNames();$('status').textContent=notes.join('　');$('controls').disabled=!rows.length}
 }finally{lockInput(false)}
}
render();
restoreRoute();
if('serviceWorker' in navigator){
 const workers=navigator.serviceWorker;
 let controller=workers.controller;
 workers.addEventListener('controllerchange',()=>{
  const previous=controller;
  controller=workers.controller;
  if(!previous || !controller || previous===controller)return;
  if(!loading && !history && !manifest && !classic){location.reload();return}
  $('updateNotice').hidden=false;
 });
 workers.register('./sw.js',{updateViaCache:'none'}).then(registration=>{
  const check=()=>{if(document.visibilityState==='visible')registration.update().catch(()=>{})};
  document.addEventListener('visibilitychange',check);
  window.addEventListener('pageshow',check);
  check();
 }).catch(()=>{});
}
enablePaste($('ydh'),$('pick'),read)
