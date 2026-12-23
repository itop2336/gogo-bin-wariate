(()=>{
 const tip=document.querySelector('#homeTip')
 const dialog=document.createElement('dialog')
 dialog.id='moveDialog'
 dialog.setAttribute('aria-labelledby','moveTitle')
 dialog.setAttribute('aria-describedby','moveText')
 const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 const how=ios?'共有ボタン →「ホーム画面に追加」→「追加」':'ブラウザのメニューから「ホーム画面に追加」を選択'
 tip.innerHTML='<button type="button" id="openMove">URL変更のお知らせ</button>'
 const style=document.createElement('style')
 style.textContent=`
 #openMove{border:0;background:none;color:var(--blue-dark);padding:6px 0;min-height:44px;font-size:14px}
 #moveDialog{color:#101d36;box-sizing:border-box;width:min(90vw,390px);max-height:90dvh;overflow:auto;margin:auto;background:#fff;border:1px solid #ffffffab;border-radius:23px;box-shadow:0 20px 80px #03133344;padding:24px;text-align:left}
 #moveDialog::backdrop{background:#06153782;backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px)}
 #moveDialog h2{font-size:clamp(19px,5vw,22px);margin:0;line-height:1.45;letter-spacing:-.02em}
 #moveDialog p{margin:12px 0;font-size:15px;line-height:1.7}
 #moveDialog small{display:block;color:#31578a;background:#eff5ff;border-radius:12px;padding:12px;margin:14px 0 20px;font-size:13px;line-height:1.65}
 #moveDialog :is(button,a){display:flex;align-items:center;justify-content:center;box-sizing:border-box;width:100%;min-height:46px;text-decoration:none;font-weight:700;color:#fff;background:#085bfa;border-radius:13px;border:0}
 #moveDialog a+form button{margin-top:7px;background:transparent;color:#52637c}
 `
 document.head.append(style)
 dialog.innerHTML='<h2 id="moveTitle">URLが変わりました</h2><p id="moveText">下のボタンから新しいサイトを開いて、もう一度ホーム画面に追加してください。</p><small></small><a href="https://gogo-sort.pages.dev/5257928374eb979560b91c94269c2ed4/" target="_blank" rel="noopener noreferrer nofollow">新しいサイトを開く</a><form method="dialog"><button>閉じる</button></form>'
 dialog.querySelector('small').textContent=how
 document.body.append(dialog)
 const show=()=>{if(!dialog.open)dialog.showModal()}
 document.querySelector('#openMove').onclick=show
 show()
})()
