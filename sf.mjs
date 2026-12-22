import {enablePaste} from "./paste.mjs"
import {keepSFFile,getSFFile} from './route-cache.mjs'
function original(file){
 const a=$('original')
 if(a.hasAttribute('href'))URL.revokeObjectURL(a.href)
 a.href=URL.createObjectURL(file);a.download=file.name;a.hidden=false
}
import {parse,norm,group,sum,locate,auto,route} from './sf-core.mjs'
import {decoder} from './scanner.mjs'
import {copyAddress} from './copy.mjs'
import {playScanTone,prepareScanTone} from './scan-tone.mjs'
import {initMap} from './sf-map.mjs'
import {exportPDF} from './sf-pdf.mjs'
const $=id=>document.getElementById(id),msg=(id,v)=>$(id).textContent=v
const el=(tag,str,cls='')=>{const a=document.createElement(tag);a.textContent=str;a.className=cls;return a}
const btn=(label,fn)=>{const b=el('button',label);b.onclick=fn;return b}
const opt={speed:40,work:5},key='sf-dispatch-v1'
let state={name:'',stops:[],only:false},map,geo,active=[],routes=[],brush=1,moving=null,undo=[],url,ready,sourceFile
function tab(sf){
 document.body.classList.toggle('red',sf);$('ydh').hidden=sf;$('sf').hidden=!sf
 $('tabY').setAttribute('aria-pressed',!sf);$('tabS').setAttribute('aria-pressed',sf)
 document.querySelector('meta[name=theme-color]').content=sf?'#141418':'#035aff'
 try{localStorage.setItem('delivery-tab',sf?'SF':'YDH')}catch{}
 if(sf)ready??=boot().catch(e=>{ready=null;msg('sfMsg','地図データを開けません。再接続してSFを選択してください。')})
}
$('tabY').onclick=()=>tab(false);$('tabS').onclick=()=>tab(true)
function save(){
 try{
 localStorage.setItem(key,JSON.stringify({...state,work:opt.work,speed:opt.speed,version:2},(k,v)=>k==='cargo'?undefined:v))
 msg('sfWarn','')
 }catch{msg('sfWarn','端末に保存できません。空き容量・ブラウザ設定を確認してください。')}
}
async function improve(stops){
 const temp=stops.map(({pt,addr,fixed})=>({pt,addr,fixed}))
 const {refineSF}=await import('./route-map.mjs')
 await Promise.race([refineSF(temp),new Promise(resolve=>setTimeout(resolve,8000))])
 temp.forEach((v,i)=>{if(!stops[i].fixed&&v.pt){stops[i].pt=v.pt;if(v.exact)stops[i].exact=true}})
}
async function boot(){
 $('sfPick').disabled=true
 geo=await (await fetch('./tokyo.json')).json()
 opt.base=locate('葛飾区奥戸1-29-1',geo.dict)
 try{const old=JSON.parse(localStorage.getItem(key));if(old){state=old;if(!old.version&&old.speed===20)old.speed=40;for(const k of ['speed','work'])$(k).value=opt[k]=old[k]||opt[k]}}catch{msg('sfWarn','前回の状態を復元できませんでした')}
 if(!state.version&&state.stops.length){try{await improve(state.stops)}catch{};save()}
 if(state.token)try{const doc=await getSFFile();if(doc?.token===state.token)original(doc.file)}catch{}
 map=await initMap($('sfMap'),geo,opt.base,(s,p,hits)=>{
 if(moving){remember();moving.pt=p;moving.fixed=true;msg('picked','ピン'+moving.i+' の位置を変更');moving=null;render();return}
 if(hits.length>1){
 const dialog=el('dialog','','pinPicker')
 const title=el('h3',brush?brush+'台目に割り当てる':'割り当てを解除')
 dialog.append(title)
 for(const stop of hits){
 const button=btn('',()=>{dialog.close();assign(stop,brush)})
 button.append(el('b',String(stop.i).padStart(2,'0'),'badge d'+stop.driver),el('span',stop.addr||stop.items[0].name||stop.items[0].code))
 dialog.append(button)
 }
 dialog.append(btn('キャンセル',()=>dialog.close()))
 dialog.onclose=()=>dialog.remove()
 $('sf').append(dialog);dialog.showModal();return
 }
 if(s)assign(s,brush)
 })
 $('scope').selectedIndex=+state.only
 $('sfPick').disabled=false
 render(true,false)
}
function remember(){
 undo.push(state.stops.map(s=>[s.driver,s.pt,s.fixed]));if(undo.length>30)undo.shift()
}
$('undo').onclick=()=>{const a=undo.pop();if(!a)return;state.stops.forEach((s,i)=>[s.driver,s.pt,s.fixed]=a[i]);moving=null;msg('picked','直前の配車・位置変更を戻しました');render()}
function assign(s,d){
 if(!s.cargo.length)return
 if(s.driver!==d){remember();s.driver=d}
 msg('picked','ピン'+s.i+'　'+(d?d+'台目':'未割当')+'　'+s.addr);render()
}
function setBrush(d){
 brush=d;moving=null
 for(const b of $('brush').children)b.setAttribute('aria-pressed',+b.dataset.d===d)
 msg('picked',d?d+'台目'+' に割り当てるピンをタップ':'解除するピンをタップ')
}
for(const b of $('brush').children)b.onclick=()=>setBrush(+b.dataset.d)
setBrush(1)
const all=()=>state.stops.flatMap(s=>s.items)
const summary=rows=>rows.length+'伝票・'+sum(rows,'qty')+'個'
async function load(file){
 if(!file||!geo)return
 $('sfSheets').replaceChildren();msg('sfMsg','読み込み中…');$('sfPick').disabled=true
 const ticket=sourceFile=file
 try{
 const sheets=await parse(await file.arrayBuffer(),/\.pdf$/i.test(file.name))
 if(ticket!==sourceFile)return
 if(!sheets.length)throw Error('SF伝票が見つかりません。明細Excelまたは文字入りPDFを選んでください。')
 async function apply(sh){
 try{
 const stops=group(sh.rows,geo.dict)
 if(state.stops.length&&!confirm(summary(sh.rows)+' に入れ替えますか？ 現在のSFの入荷チェック・配車はリセットされます。'))return
 $('sfSheets').replaceChildren();$('sfPick').disabled=true
 msg('sfMsg','配達先の位置を照合中…')
 try{
 await improve(stops)
 }catch{}
 if(ticket!==sourceFile)return
 $('sfPick').disabled=false
 state={token:crypto.randomUUID(),name:file.name+(sh.title?' ／ '+sh.title:''),stops,only:false}
 $('sfSheets').replaceChildren();$('lookup').value='';for(const k of ['scope','show','filter'])$(k).selectedIndex=0
 original(file);keepSFFile(state.token,file).catch(()=>msg('sfMsg','元ファイルを端末に保持できませんでした'))
 undo=[];setBrush(1);msg('sfMsg','');msg('scanInfo','');$('manualCopy').hidden=true
 render(true)
 }catch(e){msg('sfMsg',e.message)}
 }
 if(sheets.length===1){msg('sfMsg','');await apply(sheets[0])}
 else{msg('sfMsg','読み込むシートを選択');for(const sh of sheets)$('sfSheets').append(btn(sh.title+'　'+summary(sh.rows),()=>apply(sh)))}
 }catch(e){msg('sfMsg',e.message.startsWith('SF')?e.message:'読み込めません。個数・重量とファイル形式を確認してください。')}
 finally{if(ticket===sourceFile)$('sfPick').disabled=false}
}
$('sfPick').onclick=()=>$('sfFile').click()
$('sfFile').onchange=e=>{load(e.target.files[0]);e.target.value=''}
$('sfDrop').ondragover=e=>{e.preventDefault();$('sfDrop').classList.add('over')}
$('sfDrop').ondragleave=()=>$('sfDrop').classList.remove('over')
$('sfDrop').ondrop=e=>{e.preventDefault();$('sfDrop').classList.remove('over');load(e.dataTransfer.files[0])}
function checkList(){
 const q=norm($('lookup').value),f=$('filter').selectedIndex,box=$('checkList'),top=box.scrollTop
 box.replaceChildren()
 for(const s of state.stops){
 const items=s.items.filter(r=>norm(r.code+r.name+s.addr).includes(q)&&[true,!r.ok,r.ok,!s.driver,s.driver===1,s.driver===2][f])
 if(!items.length)continue
 const card=el('div','','sfRow'),head=el('div','','flex')
 const badge=el('b',s.i,'badge d'+(s.cargo.length?s.driver:0))
 const addr=el('b',s.addr||'住所未記載','addr')
 head.append(badge,addr)
 const choice=el('select','');choice.setAttribute('aria-label','ピン'+s.i+'の担当')
 for(const v of ['未割当','1台目','2台目'])choice.add(new Option(v))
 choice.value=s.driver?s.driver+'台目':'未割当';choice.disabled=!s.cargo.length
 choice.onchange=()=>assign(s,choice.selectedIndex);head.append(choice);card.append(head)
 for(const r of items){
 const l=el('label','','sfItem'),ch=el('input','');ch.type='checkbox';ch.checked=r.ok
 ch.onchange=()=>{r.ok=ch.checked;render()}
 const desc=el('span',r.code);desc.append(el('small',(r.name||'宛名なし')+'　'+r.qty+'個 ／ '+r.kg+'kg'))
 l.append(ch,desc);card.append(l)
 }
 const actions=el('div','','flex compact')
 actions.append(btn(s.pt?(s.fixed?'位置・修正済':s.exact?'位置・番地一致':'位置・推定'):'位置を指定',()=>{
 moving=s;$('show').selectedIndex=0;map.update(active,routes,0,false);$('mapBox').scrollIntoView({block:'center'})
 msg('picked','ピン'+s.i+' の位置をタップ ／ '+s.addr)
 $('picked').append(btn('取消',()=>setBrush(brush)))
 }),btn('住所をコピー',async e=>{const b=e.currentTarget;b.textContent=await copyAddress(s.addr)?'コピー済':'コピー失敗'}))
 card.append(actions);box.append(card)
 }
 if(!box.childElementCount&&state.stops.length)box.append(el('p','該当なし'))
 box.scrollTop=top
}
$('filter').onchange=$('lookup').oninput=checkList
const kg=n=>+n.toFixed(2)+'kg'
const time=n=>(n>=60?Math.floor(n/60)+'時間':'')+n%60+'分'
function render(reset=false,persist=true){
 if(!map)return
 const rows=all(),yes=rows.filter(r=>r.ok)
 if(persist)save()
 if(url)URL.revokeObjectURL(url)
 $('saveResult').replaceChildren();$('manualCopy').hidden=true
 msg('sfName',state.name||'提貨明細・SF PDF')
 msg('sfTotal',rows.length?state.stops.length+'件・'+summary(rows)+'・'+kg(sum(rows,'kg')):'Excel・PDFをドロップ')
 msg('progress',yes.length+' / '+rows.length+' 伝票')
 for(const k of ['sfScan','sfPhoto','lookup','filter','scope'])$(k).disabled=!rows.length
 $('yesCopy').disabled=!yes.length;$('noCopy').disabled=yes.length===rows.length
 $('undo').disabled=!undo.length
 for(const s of state.stops)s.cargo=s.items.filter(r=>!state.only||r.ok)
 active=state.stops.filter(s=>s.cargo.length)
 const missing=active.filter(s=>!s.pt),free=active.filter(s=>!s.driver)
 msg('remaining','未割当 '+free.length+'件'+(missing.length?' ／ 位置未設定 '+missing.length+'件':''))
 $('sfAuto').disabled=!active.some(s=>s.pt)
 $('stats').replaceChildren();$('orders').replaceChildren()
 routes=[1,2].map(d=>{
 const list=active.filter(s=>s.driver===d)
 const r=route(list.filter(s=>s.pt),opt)
 const unknown=list.filter(s=>!s.pt)
 for(const s of unknown){r.order.push(s);r.qty+=sum(s.cargo,'qty');r.kg+=sum(s.cargo,'kg')}
 if(unknown.length)r.min=null
 const stat=el('div','','stat d'+d)
 stat.append(el('b',d+'台目'+(unknown.length?'':'　'+r.km.toFixed(1)+' km')),el('strong',r.min===null?'位置未設定':'約'+time(r.min)),el('small',list.length+'件・'+r.qty+'個・'+kg(r.kg)))
 $('stats').append(stat)
 if(list.length){
 $('orders').append(el('h3',d+'台目'+'　'+list.length+'件'))
 r.order.forEach((s,i)=>{
 const line=el('div','','flex sfOrder')
 line.append(el('b',s.i,'badge d'+d),el('span',(i+1)+'. '+s.addr+'　'+sum(s.cargo,'qty')+'個','addr'),btn((3-d)+'台目'+'へ',()=>assign(s,3-d)))
 $('orders').append(line)
 })
 }
 return r
 })
 checkList();map.update(active,routes,$('show').selectedIndex,reset)
 msg('estimate','奥戸発・平均'+opt.speed+'km/h ／ 所要時間はあくまで目安です。')
 const incomplete=free.length>0||!active.length
 $('pdfBoth').disabled=incomplete;$('pdfOne').disabled=incomplete||!routes[0].order.length;$('pdfTwo').disabled=incomplete||!routes[1].order.length
 $('mapSave').disabled=!active.some(s=>s.pt)
 msg('outStatus',(state.only?'入荷済のみ':'全伝票')+'　'+summary(active.flatMap(s=>s.cargo))+(free.length?' ／ 未割当 '+free.length+'件':''))
}
$('sfAuto').onclick=()=>{
 remember();moving=null
 auto(active.filter(s=>s.pt),opt)
 $('show').selectedIndex=0;msg('picked',active.some(s=>!s.pt)?'位置未設定の配達先は一覧から指定してください':'自動割り振り済み ／ ピンで変更')
 render(true)
}
$('scope').onchange=()=>{state.only=!!$('scope').selectedIndex;moving=null;render(true)}
$('show').onchange=()=>map.update(active,routes,$('show').selectedIndex,true)
for(const k of ['speed','work'])$(k).onchange=e=>{
 const v=e.target;v.value=opt[k]=Math.min(+v.max,Math.max(1,+v.value||opt[k]));render()
}
$('plus').onclick=()=>map.zoom(1.5);$('minus').onclick=()=>map.zoom(1/1.5);$('fit').onclick=()=>map.fit()
function deliver(blob,name){
 if(url)URL.revokeObjectURL(url)
 url=URL.createObjectURL(blob)
 const a=el('a',name+' を保存');a.href=url;a.download=name
 const open=el('a','開く');open.href=url;open.target='_blank'
 $('saveResult').replaceChildren(a,open);a.click()
}
$('mapSave').onclick=async()=>{
 const save=$('mapSave')
 save.disabled=true;save.textContent='地図を準備中…'
 let m
 try{m=await map.snapshot()}catch{msg('picked','地図を再表示してから保存してください');return}
 finally{save.disabled=!active.some(s=>s.pt);save.textContent='地図を画像で保存'}
 const c=document.createElement('canvas');c.width=m.width;c.height=m.height+326
 const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(m,0,110)
 g.font='bold 46px system-ui';g.fillStyle='#111';g.fillText('SF   '+$('show').value+'   ／   奥戸発　'+$('scope').value,28,72,c.width-60)
 routes.forEach((r,i)=>{g.fillStyle=i?'#17171f':'#ea1034';g.font='bold 37px system-ui';g.fillText((i+1)+'台目'+'     '+r.order.length+'件   '+r.qty+'個   '+kg(r.kg)+'   '+(r.min===null?'位置未設定':'約'+time(r.min)),28,m.height+165+i*50,c.width-56)})
 g.font='bold 28px system-ui';g.fillStyle='#343640';g.fillText('平均'+opt.speed+'km/h　所要時間はあくまで目安です。',28,m.height+266,c.width-56)
 g.font='24px system-ui';g.fillStyle='#444';g.fillText((m.offline?'概略図・国土数値情報（国土交通省）':'地理院タイル（国土地理院）')+'・Geolonia（CC BY 4.0）加工　'+$('remaining').textContent,28,c.height-20,c.width-56)
 const name='SF-'+$('show').value+'.png'
 c.toBlob(blob=>{
 if(!blob){msg('picked','画像を作成できませんでした');return}
 const dialog=$('sfImage'),image=$('mapImage'),link=$('pngLink'),share=$('shareImage')
 const address=URL.createObjectURL(blob)
 image.src=link.href=address;link.download=name
 const file=new File([blob],name,{type:'image/png'})
 share.hidden=!navigator.canShare?.({files:[file]})
 share.onclick=async()=>{try{await navigator.share({files:[file]})}catch(e){if(e.name!=='AbortError')share.hidden=true}}
 $('imgClose').onclick=()=>dialog.close()
 dialog.onclose=()=>{URL.revokeObjectURL(address);image.removeAttribute('src');link.removeAttribute('href')}
 if(!dialog.open)dialog.showModal()
 },'image/png')
}
for(const [i,k] of ['pdfBoth','pdfOne','pdfTwo'].entries())$(k).onclick=async()=>{
 msg('saveResult','PDF作成中…')
 try{deliver(await exportPDF(routes,i,state.name,$('scope').value),'SF-'+(i?i+'台目':'1台目-2台目')+'.pdf')}catch{msg('saveResult','PDFを作成できませんでした')}
}
for(const [k,flag] of [['yesCopy',true],['noCopy',false]])$(k).onclick=async()=>{
 const list=all().filter(r=>r.ok===flag).map(r=>'・'+r.code)
 const t=list.join('\n')
 if(await copyAddress(t))msg('scanInfo',(flag?'入荷済':'未確認')+' '+list.length+'伝票をコピーしました')
 else{const a=$('manualCopy');a.value=t;a.hidden=false;a.select()}
}
function scan(raw){
 const v=norm(raw).replace(/-/g,''),hits=all().filter(r=>v.includes(r.code)||v===r.code.slice(2))
 let note='該当する伝票がありません'
 if(hits.length===1){
 const r=hits[0];note=(r.ok?'確認済み　':'入荷　')+r.code+'　'+r.qty+'個　'+r.name
 if(!r.ok){r.ok=true;playScanTone();render()}
 }else if(hits.length)note='複数の伝票が該当します'
 msg('sfRead',note);msg('scanInfo',note)
}
let control,epoch=0
const cam=$('sfCamera'),video=$('sfVideo')
function stop(){epoch++;control?.stop();control=null;video.srcObject?.getTracks().forEach(t=>t.stop());video.srcObject=null;if(cam.open)cam.close()}
$('sfStop').onclick=cam.oncancel=stop
window.addEventListener('pagehide',stop);document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
$('sfScan').onclick=async()=>{
 prepareScanTone();const token=++epoch;cam.showModal();msg('sfRead','QR・バーコードを映してください')
 let last='',at=0
 try{
 const reader=await decoder();if(epoch!==token)return
 const handle=await reader.decodeFromConstraints({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}},video,(r,e,h)=>{
 if(token!==epoch){h?.stop();return}
 if(r&&(r.getText()!==last||Date.now()-at>2500)){at=Date.now();last=r.getText();scan(last)}
 })
 if(token!==epoch)handle.stop();else control=handle
 }catch{if(token===epoch){stop();msg('scanInfo','カメラの許可を確認するか、写真から読み取ってください')}}
}
$('sfPhoto').onclick=()=>{prepareScanTone();$('sfImg').click()}
$('sfImg').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return
 const u=URL.createObjectURL(f)
 try{scan((await (await decoder()).decodeFromImageUrl(u)).getText())}catch{msg('scanInfo','コードを読み取れませんでした')}finally{URL.revokeObjectURL(u)}
}
try{tab(localStorage.getItem('delivery-tab')==='SF')}catch{tab(false)}
enablePaste($('sf'),$('sfPick'),files=>load(files[0]),true)
