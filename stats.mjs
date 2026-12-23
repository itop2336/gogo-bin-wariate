import {regions,summarize,averages,dayOf,total,today} from './totals.mjs'
import {getRoute} from './route-cache.mjs'
const root=document.querySelector('#ydhStats'), $=id=>root.querySelector('#st'+id)
const endpoint='https://dy-shiwake-desk.itopp.chatgpt.site/ydh-stats'
const slot='ydh-team-v1',valid=/^[a-f0-9]{64}$/
let key='',time=false,revision=0,records={},busy=false,ready=false,pending
try{key=localStorage.getItem(slot)||''}catch{}
function remember(value){
 key=value
 try{localStorage.setItem(slot,key)}catch{}
}
function join(){
 const value=location.hash.slice(6)
 if(!location.hash.startsWith('#team=')||!valid.test(value))return
 history.replaceState(null,'',location.pathname+location.search)
 if(!key||key===value||confirm('別の共有先に切り替えますか？ 元の共有先に戻るには以前のリンクが必要です。'))remember(value)
}
join()
window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#team=')){join();location.reload()}})
root.innerHTML=`
<div class="pair tabs"><button id="stCount" aria-expanded="false">平均件数</button><button id="stTime" aria-expanded="false">平均到着時刻</button></div>
<div id="stPanel" hidden>
<div id="stStart"><p>チームの共有リンクを開いてください。</p><button id="stCreate">新しい共有リンクを作成</button></div>
<div id="stBody" hidden>
<p id="stTitle"></p><select id="stArea" aria-label="集計エリア"></select>
<table><thead><tr><th>曜日</th><th id="stHead"></th><th>記録日数</th></tr></thead><tbody id="stRows"></tbody></table>
<details id="stEdit"><summary id="stLabel"></summary>
<div class="pair"><input type="date" id="stDate" aria-label="対象日"><button id="stToday">今日</button></div>
<div id="stClock"><p class="pair"><input type="time" id="stHour" aria-label="到着時刻"><button id="stNow">現在時刻</button></p></div>
<div id="stManual"><div id="stLines"></div><button id="stAdd">＋ エリア</button><p id="stSum"></p></div>
<button class="action" id="stSave">保存</button></details>
<details id="stBatch"><summary>Excelからまとめて登録</summary>
<p><small>全車両の訪問件数。日別に全件を更新します。対象日がない場合は1ファイルのみ選択。</small></p>
<div class="pair"><button id="stCurrent">読込中のExcel</button><button id="stBrowse">Excelを選択</button></div>
<input type="file" accept=".xlsx,.xls,.xlsm" multiple hidden id="stFiles">
<label id="stFallback" hidden>対象日<input type="date" id="stOther"></label>
<div id="stPreview"></div><button id="stApply" hidden class="action">登録する</button></details>
<div class="pair"><button id="stSync">更新</button><button id="stCopy">共有リンクをコピー</button></div>
<p><small>リンクを知る人全員が閲覧・編集できます。日付・エリア別件数・到着時刻のみ共有。</small></p>
</div><div role="status" id="stMsg"></div><button id="stRetry" hidden>再読み込み</button></div>`
const msg=s=>$('Msg').textContent=s
function option(value,label){return new Option(label,value)}
async function api(changes){
 const res=await fetch(endpoint,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error',body:JSON.stringify({key,revision,changes})})
 if(res.status===409)throw Error('他の端末で更新されました。「更新」後に再入力してください。')
 if(!res.ok)throw Error('共有できません。日付と件数、通信状態を確認してください。')
 const data=await res.json()
 if(!Number.isInteger(data.revision)||!data.records)throw Error('共有先を確認できません。')
 ;({revision,records}=data)
 ready=true
}
async function run(fn){
 if(busy)return
 busy=true;root.inert=true;msg('処理中…')
 try{await fn()}catch(e){msg(e instanceof TypeError||e instanceof SyntaxError?'通信できません。接続を確認してください。':e.message);$('Retry').hidden=ready||!key}
 finally{busy=false;root.inert=false}
}
function table(){
 const area=$('Area').value
 $('Rows').replaceChildren()
 for(const row of averages(records,time,area)){
  const tr=$('Rows').insertRow()
  row.forEach((v,i)=>tr.insertCell().textContent=v+(i===2?'日':''))
 }
}
function display(){
 $('Start').hidden=!!key;$('Body').hidden=!ready;$('Retry').hidden=true
 if(!ready)return
 $('Title').textContent=time?'東葛西倉庫への到着':'全車両の配達先'
 $('Head').textContent=time?'平均到着時刻':'平均件数'
 $('Label').textContent=time?'到着時刻を記録・修正':'件数を記録・修正'
 $('Area').hidden=$('Manual').hidden=$('Batch').hidden=time
 $('Clock').hidden=!time
 const old=$('Area').value
 $('Area').replaceChildren(option('','全体'))
 const used=new Set(Object.values(records).flatMap(r=>Object.keys(r.areas||{})))
 regions.forEach((name,i)=>{if(used.has(String(i)))$('Area').add(option(i,name))})
 if(used.has(old))$('Area').value=old
 table();edit()
}
function sum(){ $('Sum').textContent='合計 '+[...$('Lines').querySelectorAll('input')].reduce((s,n)=>s+Number(n.value),0)+'件' }
function line(i=0,n=''){
 const div=document.createElement('div');div.className='line'
 div.innerHTML='<select aria-label="エリア"></select><input aria-label="件数" type="number" min="0" max="9999" inputmode="numeric" placeholder="件数"><button aria-label="行を外す">−</button>'
 const [sel,num,remove]=div.children
 regions.forEach((v,j)=>sel.add(option(j,v)))
 sel.value=i;num.value=n;num.oninput=sum;remove.onclick=()=>{div.remove();sum()}
 $('Lines').append(div);sum()
}
function edit(){
 const r=records[$('Date').value]||{}
 $('Hour').value=r.time||'';$('Lines').replaceChildren()
 if(r.areas&&total(r.areas))Object.entries(r.areas).forEach(([i,n])=>line(i,n))
 else line(0,r.areas?0:'')
}
function clearBatch(){
 pending=null;$('Preview').textContent='';$('Apply').hidden=$('Fallback').hidden=true;$('Files').value=''
}
async function refresh(){
 await api();clearBatch();display();msg('')
}
function toggle(clock){
 const button=clock?$('Time'):$('Count'),close=button.getAttribute('aria-expanded')==='true'
 time=clock
 $('Time').setAttribute('aria-expanded',String(clock&&!close));$('Count').setAttribute('aria-expanded',String(!clock&&!close))
 $('Panel').hidden=close
 if(close)return
 $('Edit').open=$('Batch').open=false
 msg('');display()
 if(key)run(refresh)
}
$('Count').onclick=()=>toggle(false);$('Time').onclick=()=>toggle(true)
$('Create').onclick=()=>{
 if(!confirm('新しいチーム用のリンクを作成します。既に共有リンクがある場合はそちらを開いてください。'))return
 remember(Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join(''))
 display();run(async()=>{await refresh();msg('「共有リンクをコピー」でチームに送ってください。')})
}
$('Copy').onclick=async()=>{
 const link=location.origin+location.pathname+'#team='+key
 try{await navigator.clipboard.writeText(link);msg('共有リンクをコピーしました。')}catch{prompt('共有リンクをコピー',link)}
}
$('Retry').onclick=$('Sync').onclick=()=>run(refresh)
$('Date').value=$('Other').value=today();$('Date').onchange=edit
$('Today').onclick=()=>{$('Date').value=today();edit()}
$('Area').onchange=table;$('Add').onclick=()=>line()
$('Now').onclick=()=>{$('Date').value=today();$('Hour').value=new Date(Date.now()+32400000).toISOString().slice(11,16)}
async function save(changes){
 const days=Object.keys(changes),edited=days.filter(d=>records[d]?.[time?'time':'areas']!==undefined)
 if(edited.length&&!confirm(edited.length+'日分の'+(time?'到着時刻':'全エリアの件数')+'を上書きしますか？')){msg('');return}
 await api(changes);clearBatch();display();msg(days.length+'日分を保存しました。')
}
$('Save').onclick=()=>run(async()=>{
 const d=dayOf($('Date').value)
 if(!d)throw Error('日付を選択してください。')
 if(time){
  if(!$('Hour').value)throw Error('到着時刻を入力してください。')
  return save({[d]:{time:$('Hour').value}})
 }
 const areas={}
 if(!$('Lines').children.length)throw Error('件数を入力してください。')
 for(const div of $('Lines').children){
  const [sel,num]=div.children
  if(!num.value||!num.validity.valid)throw Error('件数を0〜9999で入力してください。')
  if(+num.value)areas[sel.value]=(areas[sel.value]||0)+Number(num.value)
 }
 await save({[d]:{areas}})
})
function preview(){
 $('Apply').hidden=true
 const changes=summarize(pending,$('Fallback').hidden?'':$('Other').value)
 const days=Object.keys(changes).sort()
 if(!days.length)throw Error('対象の訪問がありません。')
 $('Preview').textContent=days.map(d=>d+'　'+total(changes[d].areas)+'件'+(records[d]?.areas?'（更新）':'')+'\n'+Object.entries(changes[d].areas).map(([i,n])=>regions[i]+' '+n).join(' ／ ')).join('\n')
 $('Apply').hidden=false;msg('')
}
async function batch(files){
 clearBatch()
 let rows=[]
 if(files){
  const {readHistory}=await import('./excel.mjs')
  for(const file of files){
   const items=readHistory(await file.arrayBuffer(),{allDrivers:true,stats:true})
   if(!items.length)throw Error('訪問データのないExcelがあります。')
   rows.push(...items)
  }
 }else rows=(await getRoute())?.history?.entries||[]
 if(!rows.length)throw Error('Excelを選択してください。')
 const missing=rows.filter(r=>!dayOf(r.day)).length
 if(missing&&(files?.length>1||missing!==rows.length))throw Error('対象日が不明な行があります。日付を確認し、個別に登録してください。')
 pending=rows;$('Fallback').hidden=!missing;preview()
}
$('Current').onclick=()=>run(()=>batch())
$('Browse').onclick=()=>$('Files').click()
$('Files').onchange=e=>{const files=[...e.target.files];if(files.length)run(()=>batch(files))}
$('Other').onchange=()=>run(preview)
$('Apply').onclick=()=>run(()=>save(summarize(pending,$('Fallback').hidden?'':$('Other').value)))
