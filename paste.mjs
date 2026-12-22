// Only read file representations, never follow clipboard URLs.
export function pastedFiles(data){
 const files=Array.from(data?.files||[])
 if(files.length)return files
 return Array.from(data?.items||[]).filter(i=>i.kind==='file').map(i=>i.getAsFile()).filter(Boolean)
}
export async function documentFile(blob){
 if(!blob?.size)return null
 const data=new Uint8Array(await blob.slice(0,1024).arrayBuffer())
 const starts=(...bytes)=>bytes.every((v,i)=>data[i]===v)
 let ext
 if(new TextDecoder('latin1').decode(data).includes('%PDF-'))ext='pdf'
 else if(starts(80,75,3,4))ext='xlsx'
 else if(starts(208,207,17,224,161,177,26,225))ext='xls'
 else return null
 const name=blob.name||'配車表-'+Date.now()
 if(name.toLowerCase().endsWith('.'+ext))return blob
 return new File([blob],name.replace(/\.(pdf|xlsx?)$/i,'')+'.'+ext,{type:blob.type})
}
export function enablePaste(root,pick,importFiles,single=false){
 const button=document.createElement('button')
 button.type='button';button.textContent='ペースト';button.className='pasteButton'
 const actions=document.createElement('div');actions.className='fileActions'
 const drop=pick.parentElement
 pick.before(actions);actions.append(pick,button)
 const tray=document.createElement('div');tray.hidden=true;tray.className='pasteTray'
 const field=document.createElement('div')
 field.contentEditable='true';field.setAttribute('role','textbox');field.setAttribute('aria-label','PDF・Excelの貼り付け欄')
 field.setAttribute('inputmode','none');field.setAttribute('spellcheck','false')
 field.dataset.hint='ここを長押しして「ペースト」'
 field.onbeforeinput=e=>e.preventDefault()
 field.oninput=()=>field.replaceChildren()
 const note=document.createElement('div');note.setAttribute('role','status')
 tray.append(field,note);drop.after(tray)
 let busy=false,seq=0
 const sync=()=>button.disabled=busy||pick.disabled
 new MutationObserver(sync).observe(pick,{attributes:true,attributeFilter:['disabled']});sync()
 function show(message=''){
 tray.hidden=false;note.textContent=message;field.focus({preventScroll:true})
 }
 function close(){tray.hidden=true;note.textContent='';field.blur()}
 const missing='ファイル本体を取得できません。共有から「ファイルに保存」し、「ファイルを選ぶ」で開いてください。'
 async function accept(blobs){
 if(root.hidden||busy||pick.disabled)return
 if(!blobs.length)return show(missing)
 if(single&&blobs.length>1)return show('SFは1ファイルずつ貼り付けてください。')
 busy=true;sync()
 try{
 const files=await Promise.all(blobs.map(documentFile))
 if(files.some(f=>!f))return show('PDF・Excelの元ファイルをコピーしてください。')
 if(root.hidden||pick.disabled)return
 close();await importFiles(files)
 }catch{show(missing)}
 finally{busy=false;sync()}
 }
 document.addEventListener('paste',e=>{
 if(root.hidden||e.defaultPrevented||document.querySelector('dialog[open]'))return
 if(!field.contains(e.target)&&e.target.closest?.('input,textarea,select,[contenteditable]'))return
 const files=pastedFiles(e.clipboardData)
 if(!files.length&&tray.hidden)return
 e.preventDefault();seq++;void accept(files)
 })
 pick.addEventListener('click',()=>{seq++;close()})
 button.onclick=async()=>{
 const ticket=++seq
 if(!tray.hidden){close();return}
 // On iOS, the native paste menu can expose files omitted by clipboard.read().
 if(!navigator.clipboard?.read||/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)return show()
 try{
 const items=await navigator.clipboard.read(),files=[]
 for(const item of items){
 const format=item.types.find(t=>/^(web )?application\/(pdf|vnd.ms-excel|vnd.openxmlformats-officedocument.spreadsheetml.sheet|octet-stream|zip)$/i.test(t))
 if(format)files.push(await item.getType(format))
 }
 if(ticket===seq&&!root.hidden){
 if(files.length)await accept(files)
 else show('この欄に直接貼り付けてください。')
 }
 }catch{if(ticket===seq&&!root.hidden)show()}
 }
}
