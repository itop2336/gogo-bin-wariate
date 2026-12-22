import {library} from './route-map.mjs'
const colors=['#68778b','#ea1034','#17171f']
export async function initMap(canvas,geo,base,select){
 const L=await library(),host=document.getElementById('sfBase')
 const ctx=canvas.getContext('2d')
 let w,h,markers=[],stops=[],routes=[],filter=0,offline=false
 const ll=([x,y])=>[y,x]
 const view=L.map(host,{zoomControl:false,scrollWheelZoom:false,zoomAnimation:false,fadeAnimation:false,minZoom:5,maxZoom:18,attributionControl:false})
 const tiles=L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png',{minZoom:5,maxZoom:18,noWrap:true,referrerPolicy:'no-referrer',crossOrigin:'anonymous'})
 const credit=document.createElement('a')
 credit.href='https://maps.gsi.go.jp/development/ichiran.html';credit.target='_blank';credit.rel='noopener noreferrer';credit.id='sfCredit'
 canvas.after(credit)
 const xy=p=>{const a=view.latLngToContainerPoint(ll(p));return [a.x,a.y]}
 function fit(){
 if(!w)return
 view.invalidateSize({pan:false})
 view.fitBounds([ll(base),...stops.map(s=>ll(s.pt))],{paddingTopLeft:[32,38],paddingBottomRight:[77,46],maxZoom:stops.length?16:12,animate:false})
 draw()
 }
 function draw(c=ctx,local=offline){
 if(!w||!view.getCenter)return
 c.clearRect(0,0,w,h)
 const path=arr=>{c.beginPath();for(const p of arr)c.lineTo(...xy(p))}
 const text=(s,x,y,color,size=13)=>{c.font='bold '+size+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.lineWidth=3;c.strokeStyle='white';c.strokeText(s,x,y);c.fillStyle=color;c.fillText(s,x,y)}
 if(local){
 c.fillStyle='#cbe7fa';c.fillRect(0,0,w,h)
 c.fillStyle='#f7f7f2';c.strokeStyle='#b5c1c5';c.lineWidth=1
 for(const a of geo.areas){path(a);c.fill();c.stroke()}
 c.strokeStyle='#d0d4d2';c.lineWidth=1.6
 for(const a of geo.tracks){path(a);c.stroke()}
 let used=[]
 for(const [name,...p] of [...geo.labels,...view.getZoom()>12?geo.stations:[]]){
 let [x,y]=xy(p)
 if(x<10||x>w-10||y<10||y>h-10||used.some(([a,b])=>Math.abs(x-a)<59&&Math.abs(y-b)<23))continue
 used.push([x,y]);text(name,x,y,'#78858a',12)
 }
 }
 routes.forEach(({order},i)=>{
 if(!order.length||filter&&filter!==i+1)return
 path([base,...order.filter(s=>s.pt).map(s=>s.pt)]);c.strokeStyle=colors[i+1];c.globalAlpha=.72;c.setLineDash([5,4]);c.lineWidth=2.4;c.stroke();c.setLineDash([]);c.globalAlpha=1
 })
 const [bx,by]=xy(base);text('奥戸',bx,by,'#0053bc',14)
 markers=[]
 for(const s of stops){
 let [a,b]=xy(s.pt),x=a,y=b
 for(let k=1;k<120&&markers.some(m=>Math.hypot(m.x-x,m.y-y)<33);k++){
 const r=6+7*Math.ceil(k/10),angle=k*Math.PI/5+.27*Math.floor(k/10);x=a+r*Math.cos(angle);y=b+r*Math.sin(angle)
 if(a>0&&a<w&&b>0&&b<h){x=Math.min(w-17,Math.max(17,x));y=Math.min(h-17,Math.max(17,y))}
 }
 markers.push({s,x,y})
 if(a!==x||b!==y){
 c.strokeStyle='white';c.lineWidth=4;c.beginPath();c.moveTo(a,b);c.lineTo(x,y);c.stroke()
 c.strokeStyle=colors[s.driver];c.lineWidth=1.5;c.stroke()
 c.fillStyle=colors[s.driver];c.beginPath();c.arc(a,b,3,0,7);c.fill()
 }
 }
 for(const {s,x,y} of markers){
 c.beginPath();c.arc(x,y,14,0,7);c.fillStyle=colors[s.driver];c.fill();c.strokeStyle='white';c.lineWidth=2;c.stroke()
 c.fillStyle='#fff';c.font='bold 14px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(s.i,x,y)
 }

 }
 function visible(){
 const box=host.getBoundingClientRect()
 return [...host.querySelectorAll('img.leaflet-tile')].map(img=>{
 const b=img.getBoundingClientRect()
 return {img,x:b.left-box.left,y:b.top-box.top}
 }).filter(({x,y})=>x<w&&y<h&&x+256>0&&y+256>0)
 }
 function refresh(){
 const images=visible()
 offline=!!images.length&&images.some(({img})=>img.complete&&!img.naturalWidth)
 credit.textContent=offline?'概略図・国土数値情報':'国土地理院'
 draw()
 }
 tiles.on('load',refresh)
 view.on('move',()=>draw())
 view.on('click',e=>{
 const {x,y}=e.containerPoint,dist=m=>Math.hypot(m.x-x,m.y-y)
 select(markers.filter(m=>dist(m)<21).sort((a,b)=>dist(a)-dist(b))[0]?.s,[e.latlng.lng,e.latlng.lat])
 })
 new ResizeObserver(()=>{
 if(!canvas.clientWidth)return
 w=canvas.clientWidth;h=canvas.clientHeight;canvas.width=w*3;canvas.height=h*3;ctx.scale(3,3)
 fit()
 if(!view.hasLayer(tiles)){credit.textContent='国土地理院';tiles.addTo(view)}
 }).observe(canvas)
 window.addEventListener('online',()=>tiles.redraw())
 async function snapshot(){
 fit()
 if(tiles.isLoading())await new Promise(resolve=>{
 const finish=()=>{clearTimeout(timer);tiles.off('load',finish);resolve()}
 const timer=setTimeout(finish,8000);tiles.once('load',finish)
 })
 const out=document.createElement('canvas');out.width=canvas.width;out.height=canvas.height
 const c=out.getContext('2d');c.scale(3,3)
 const images=visible()
 if(!images.length||images.some(({img})=>!img.complete||!img.naturalWidth)){
 out.offline=true;draw(c,true)
 }else{
 for(const {img,x,y} of images)c.drawImage(img,Math.round(x),Math.round(y),256,256)
 c.drawImage(canvas,0,0,w,h)
 }
 return out
 }
 function zoom(f){view.setZoom(view.getZoom()+(f>1?1:-1),{animate:false})}
 return {fit,zoom,snapshot,update(a,r,f,reset){stops=a.filter(s=>s.pt&&(!f||s.driver===f));routes=r;filter=f;if(reset&&w)fit();else draw()}}
}
