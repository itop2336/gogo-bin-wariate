import {codeIndex,matchCode} from './ydh.mjs';
import {addressCopyControl} from './copy.mjs';
import {continuousGate} from './continuous.mjs';
import {driverLabel} from './driver.mjs';
import {prepareScanTone,playScanTone} from './scan-tone.mjs';
const $=id=>document.getElementById(id);
let manifest=codeIndex([]),history=codeIndex([]),active=null,epoch=0,library;
const video=$('scanVideo'),cameraDialog=$('scanCamera');
const status=text=>{$('scanStatus').textContent=text};
const cameraGuide='QR・バーコードを枠にかざしてください。バーコードは左右の余白まで映してください。';
// This ZXing browser bundle exposes BarcodeFormat but not DecodeHintType.
// TRY_HARDER increases 1D scan-line coverage and allows rotated codes.
const ZXING_TRY_HARDER=3;
function stop(){
 epoch++;
 if(active){active.stop();active=null}
 const stream=video.srcObject;
 if(stream?.getTracks)for(const track of stream.getTracks())track.stop();
 video.srcObject=null;
 if(cameraDialog.open)cameraDialog.close();
 $('cameraResult').replaceChildren();
 $('startScan').disabled=!manifest.size&&!history.size;
}
export function decoder(){
 if(!library)library=new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src=new URL('./vendor/zxing-browser.min.js',import.meta.url).href;
  script.onload=()=>globalThis.ZXingBrowser?.BrowserMultiFormatReader?resolve(globalThis.ZXingBrowser):reject(Error('ZXing'));
  script.onerror=()=>reject(Error('ZXing'));
  document.head.append(script);
 }).catch(e=>{library=null;throw e});
 return library.then(z=>{
  const reader=new z.BrowserMultiFormatReader(undefined,{delayBetweenScanAttempts:220,delayBetweenScanSuccess:370});
  // Keep the fast QR/normal barcode scan unchanged. Retry a bounded center crop
  // with a denser 1D pass only when the normal decoder has no result.
  const fallback=new z.BrowserMultiFormatOneDReader(new Map([[ZXING_TRY_HARDER,true]]));
  const normal=reader.decodeFromCanvas.bind(reader);
  let crop,lastRetry=-Infinity;
  function retry1D(frame,turned){
   if(!crop)crop=frame.ownerDocument.createElement('canvas');
   const w=Math.round(frame.width*(turned ? .50 : .86)),h=Math.round(frame.height*(turned ? .86 : .54));
   const scale=Math.min(1,1120/Math.max(w,h));
   const sw=Math.round(w*scale),sh=Math.round(h*scale);
   crop.width=turned?sh:sw;
   crop.height=turned?sw:sh;
   const ctx=crop.getContext('2d',{willReadFrequently:true});
   if(turned){ctx.translate(crop.width,0);ctx.rotate(Math.PI/2)}
   ctx.drawImage(frame,Math.round((frame.width-w)/2),Math.round((frame.height-h)/2),w,h,0,0,sw,sh);
   return fallback.decodeFromCanvas(crop);
  }
  reader.decodeFromCanvas=frame=>{
   try{return normal(frame)}
   catch(error){
    const now=performance.now();
    if(now-lastRetry<700||!frame.width||!frame.height)throw error;
    lastRetry=now;
    try{return retry1D(frame,false)}
    catch{try{return retry1D(frame,true)}catch{throw error}}
   }
  };
  return reader;
 });
}
function resultLine(label,value){
 const row=document.createElement('div');row.className='scanHeadlineRow';
 const caption=document.createElement('span');caption.textContent=label;
 const main=document.createElement('strong');main.textContent=value;
 row.append(caption,main);return row;
}
function show(value,{camera=false,audible=camera}={}){
 const result=matchCode(value,manifest,history);
 const output=$(camera?'cameraResult':'scanResults');
 output.replaceChildren();output.scrollTop=0;
 const messages={
  invalid:audible?'コードは読み取れましたが、12桁の訪問先コードが含まれていません。':'12桁の訪問先コードを入力してください。',
  missing:manifest.size?'このコードは読み込み中のYDH午後便PDFにありません。':'このコードは読み込み中の案件履歴Excelにありません。',
  ambiguous:'読み取った内容に一致するコードが複数あります。荷札の番号を手入力してください。',
  'no-order':'YDH午後便PDFに一致。訪問順は、同じ便の案件履歴Excelを確認してください。',
  found:'一致しました。',
  multiple:'同じコードに複数の訪問順があります。担当・便・日付を確認してください。'
 };
 const label=messages[result.kind];
 if(camera)$('cameraStatus').textContent=result.kind==='found'?'読み取り済み。次の荷札をどうぞ。':label;
 else status(label);
 if(!result.rows.length)return false;
 for(const row of result.rows){
  const card=document.createElement('div');card.className='scanhit';
  const headline=document.createElement('div');headline.className='scanHeadline';
  if(camera)headline.setAttribute('role','status');
  headline.append(resultLine('担当者',driverLabel(row)||'未確認'),resultLine('荷物番号',row.num?String(Number(row.num)):'未確認'));
  const meta=document.createElement('b');meta.textContent=[row.trip&&row.trip+'便',row.day,row.qty&&row.qty+'個'].filter(Boolean).join(' ／ ');meta.hidden=!meta.textContent;
  const place=document.createElement('div');place.textContent=[row.company,row.address].filter(Boolean).join('　');
  const code=document.createElement('small');code.textContent='訪問先コード '+result.code;
  card.append(headline,meta);
  const detail=camera?document.createElement('details'):card;
  if(camera){const summary=document.createElement('summary');summary.textContent='住所・コードを見る';detail.append(summary);card.append(detail)}
  detail.append(place,code);if(row.address)detail.append(...addressCopyControl(row.address));output.append(card);
 }
 if(audible&&result.kind==='found')playScanTone();
}
async function start(){
 if(cameraDialog.open)return;
 prepareScanTone();
 stop();const my=++epoch;
 $('scanResults').replaceChildren();
 if(!navigator.mediaDevices?.getUserMedia){status('カメラを使えません。Safariなどで開くか、写真・手入力を使ってください。');return}
 const report=message=>{$('cameraStatus').textContent=message};
 const admit=continuousGate();let scanned=false;
 try{
  cameraDialog.showModal();$('startScan').disabled=true;status('');report('背面カメラを準備中…');
  const reader=await decoder();if(my!==epoch)return;
  const control=await reader.decodeFromConstraints({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}},video,(result,error,control)=>{
   if(my!==epoch){control?.stop();return}
   if(!result)return;
   const value=result.getText();
   if(admit(value,performance.now())){scanned=true;show(value,{camera:true})}
  });
  if(my!==epoch){control.stop();return}
  active=control;if(!scanned)report(cameraGuide);
 }catch(err){
  if(my!==epoch)return;
  stop();status(err.name==='NotAllowedError'?'カメラへのアクセスを許可するか、写真・手入力を使ってください。':'カメラを起動できませんでした。写真・手入力を使ってください。');
 }
}
$('startScan').onclick=start;
const closeCamera=()=>{stop();status('カメラを閉じました。')};
$('stopScan').onclick=closeCamera;
cameraDialog.addEventListener('cancel',e=>{e.preventDefault();closeCamera()});
$('codeForm').onsubmit=e=>{e.preventDefault();stop();show($('scanCode').value)};
$('pickScanImage').onclick=()=>{prepareScanTone();$('scanImage').click()};
$('scanImage').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 stop();const my=epoch;const url=URL.createObjectURL(file);status('写真のコードを読み取り中…');$('scanResults').replaceChildren();
 try{const reader=await decoder(),result=await reader.decodeFromImageUrl(url);if(my===epoch)show(result.getText(),{audible:true})}
 catch{if(my===epoch)status('写真から読み取れませんでした。荷札を大きく写すか、コードを手入力してください。')}
 finally{URL.revokeObjectURL(url)}
};
window.addEventListener('pagehide',stop);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&cameraDialog.open)closeCamera()});
export function setScanData(manifestRows,historyRows){
 manifest=codeIndex(manifestRows);history=codeIndex(historyRows);stop();
 const available=manifest.size||history.size;
 for(const id of ['pickScanImage','scanCode','submitCode'])$(id).disabled=!available;
 $('scanCode').value='';$('scanResults').replaceChildren();status('');
 $('scanHelp').textContent=history.size?(manifest.size?'全担当の案件履歴ExcelをYDH午後便PDFと照合します。':'案件履歴Excelから全担当の訪問順を探します。'):(manifest.size?'PDFだけでは訪問順が分かりません。同じ便の案件履歴Excelも追加してください。':'案件ステータス履歴Excelを読み込むと、荷物番号（訪問順）を確認できます。');
}
