(()=>{
 const tip=document.querySelector('#homeTip'),card=tip.querySelector('details'),close=tip.querySelector('button')
 const standalone=matchMedia('(display-mode: standalone)'),slot='dispatch-install-seen-1'
 const installed=()=>navigator.standalone===true||standalone.matches
 const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 if(ios||/Android/.test(navigator.userAgent)){
  document.querySelector('#homeHow').textContent=ios?'共有ボタン →「ホーム画面に追加」→「追加」':'Chromeの「︙」→「ホーム画面に追加」を選択'
 }
 let seen=false
 try{seen=localStorage.getItem(slot)==='1';localStorage.setItem(slot,'1')}catch{}
 function compact(){
  tip.classList.remove('firstVisit');close.hidden=true;card.open=false
 }
 if(!seen&&!installed()){
  tip.classList.add('firstVisit');card.open=true;close.hidden=false
  close.onclick=()=>{compact();card.querySelector('summary').focus({preventScroll:true})}
  card.addEventListener('toggle',()=>{if(!card.open)compact()})
 }
 standalone.addEventListener?.('change',()=>{if(installed())compact()})
 window.addEventListener('appinstalled',compact)
})()
