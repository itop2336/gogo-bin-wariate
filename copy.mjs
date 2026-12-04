function legacyCopy(value){
 const textarea=document.createElement('textarea');
 textarea.value=value;textarea.readOnly=true;
 textarea.style.cssText='position:fixed;left:-9999px;top:0;font-size:16px';
 const focus=document.activeElement;
 (focus?.closest?.('dialog[open]')||document.body).append(textarea);
 try{
  textarea.focus({preventScroll:true});textarea.select();textarea.setSelectionRange(0,value.length);
  return document.execCommand('copy')===true;
 }catch{return false}
 finally{textarea.remove();focus?.focus?.({preventScroll:true})}
}
export async function copyAddress(value){
 const looksLikeIOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
 if(looksLikeIOS&&legacyCopy(value))return true;
 try{
  if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(value);return true}
 }catch{}
 return !looksLikeIOS&&legacyCopy(value);
}
export function addressCopyControl(value,button=document.createElement('button')){
 button.type='button';button.textContent='住所をコピー';button.disabled=!value;
 const feedback=document.createElement('div');feedback.className='copyFeedback';feedback.setAttribute('role','status');
 const manual=document.createElement('input');manual.type='text';manual.readOnly=true;manual.value=value||'';manual.hidden=true;manual.setAttribute('aria-label','コピーする住所');
 manual.onclick=()=>manual.select();
 let timer;
 button.onclick=async()=>{
  clearTimeout(timer);button.disabled=true;feedback.textContent='';manual.hidden=true;
  const done=await copyAddress(value);
  button.disabled=false;
  if(done){
   button.textContent='コピーしました';feedback.textContent='住所をコピーしました';
   timer=setTimeout(()=>{button.textContent='住所をコピー';feedback.textContent=''},2300);
  }else{
   button.textContent='住所をコピー';feedback.textContent='自動でコピーできませんでした。下の住所を長押ししてコピーしてください。';
   manual.hidden=false;manual.focus();manual.select();
  }
 };
 return [button,feedback,manual];
}
