export async function copyAddress(value){
 if(!value)return false;
 try{
  if(!navigator.clipboard?.writeText)return false;
  await navigator.clipboard.writeText(value);
  return true;
 }catch{return false}
}
export function addressCopyControl(value,button=document.createElement('button')){
 value=typeof value==='string'?value.replace(/[\u200B\uFEFF]/g,'').replace(/[\r\n\t]+/g,' ').trim():'';
 button.type='button';button.textContent='住所をコピー';button.disabled=!value;
 const feedback=document.createElement('div');feedback.className='copyFeedback';feedback.setAttribute('role','status');
 const manual=document.createElement('input');manual.type='text';manual.readOnly=true;manual.value=value||'';manual.hidden=true;manual.setAttribute('aria-label','コピーする住所');
 manual.onclick=()=>manual.select();
 const fallback=document.createElement('button');fallback.type='button';fallback.textContent='貼れないとき';fallback.hidden=true;
 function showManual(){manual.hidden=false;status.textContent='下の住所を長押ししてコピーしてください。';}
 fallback.onclick=()=>{fallback.hidden=true;showManual();manual.focus();manual.select();};
 const status=document.createElement('span');feedback.append(status,fallback);
 let timer;
 button.onclick=async()=>{
  clearTimeout(timer);fallback.hidden=true;button.disabled=true;status.textContent='';manual.hidden=true;
  const done=await copyAddress(value);
  button.disabled=false;
  if(done){
   button.textContent='コピーしました';status.textContent='住所をコピーしました';
   fallback.hidden=false;
   timer=setTimeout(()=>{button.textContent='住所をコピー';if(manual.hidden)status.textContent=''},2300);
  }else{
   button.textContent='住所をコピー';status.textContent='自動でコピーできませんでした。下の住所を長押ししてコピーしてください。';
   manual.hidden=false;
  }
 };
 return [button,feedback,manual];
}
