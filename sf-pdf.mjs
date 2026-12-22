export async function exportPDF(routes,which,title,scope){
 await import('./vendor/pdf-lib.min.js')
 const pdf=await globalThis.PDFLib.PDFDocument.create()
 const canvas=document.createElement('canvas');canvas.width=1240;canvas.height=1754
 const c=canvas.getContext('2d')
 function put(str,x,y,size=25,color='#171920',max=1110,bold=false){
 c.fillStyle=color;c.font=(bold?'bold ':'')+size+'px system-ui,sans-serif';c.fillText(str,x,y,max)
 }
 async function finish(){
 put('SF   /   '+title,60,1700,20,'#596170',990);put(String(pdf.getPageCount()+1),1130,1700,20)
 const img=await pdf.embedJpg(canvas.toDataURL('image/jpeg',.94))
 pdf.addPage([595,842]).drawImage(img,{x:0,y:0,width:595,height:842})
 }
 for(const [i,r] of routes.entries()){
 if(which&&i+1!==which||!r.order.length)continue
 let y
 function start(){
 c.fillStyle='white';c.fillRect(0,0,1240,1754)
 c.fillStyle=i?'#16171a':'#e91032';c.fillRect(0,0,1240,140)
 put('SF    '+(i+1)+'台目    配達先一覧',60,91,48,'white',600,true)
 put(r.order.length+'件   '+r.qty+'個   '+(+r.kg.toFixed(2))+' kg',715,89,32,'white',460,true)
 put((r.min==null?'奥戸発   時間未算出    ':'奥戸発   約'+r.min+'分    ')+scope+'    ／    所要時間はあくまで目安です。',60,195,24)
 y=238
 }
 start()
 for(const [j,s] of r.order.entries()){
 let header=true
 for(const item of s.cargo){
 if(y+154>1650){await finish();start();header=true}
 if(header){
 c.fillStyle='#eef1f5';c.fillRect(55,y,1130,65)
 put((j+1)+'  |  ピン'+s.i,68,y+43,24,'#343946',163,true)
 put(s.addr||'住所未記載',250,y+43,27,'#10121b',913,true)
 y+=69;header=false
 }
 put((item.ok?'入荷済':'未確認')+'   '+item.code,70,y+42,25,'#16171a',355,true)
 put(item.name||'—',448,y+42,25,'#222',470)
 put(item.qty+'個   '+item.kg+' kg',950,y+42,23,'#363c49',215)
 y+=69
 }
 y+=14
 }
 await finish()
 }
 return new Blob([await pdf.save()],{type:'application/pdf'})
}
