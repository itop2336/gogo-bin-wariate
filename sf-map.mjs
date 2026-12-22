const colors=['#68778b','#ea1034','#17171f']
export function initMap(canvas,geo,base,select){
 const ctx=canvas.getContext('2d'), pts=new Map()
 let w,h,cx,cy,z,markers=[],stops=[],routes=[],filter=0,drag
 const xy=([x,y])=>[(x-cx)*z+w/2,(cy-y)*1.23*z+h/2]
 const ll=(x,y)=>[cx+(x-w/2)/z,cy-(y-h/2)/(1.23*z)]
 function fit(){
 const all=[base,...stops.map(s=>s.pt)],x=all.map(p=>p[0]),y=all.map(p=>p[1])
 cx=(Math.max(...x)+Math.min(...x))/2;cy=(Math.max(...y)+Math.min(...y))/2
 z=Math.max(20,Math.min((w-104)/Math.max(.025,Math.max(...x)-Math.min(...x)),(h-95)/1.23/Math.max(.025,Math.max(...y)-Math.min(...y)),6500))
 cx+=18/z;draw()
 }
 function draw(){
 if(!w||!z)return
 const c=ctx
 const path=arr=>{c.beginPath();for(const p of arr)c.lineTo(...xy(p))}
 const text=(s,x,y,color,size=13)=>{c.font='bold '+size+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.lineWidth=3;c.strokeStyle='white';c.strokeText(s,x,y);c.fillStyle=color;c.fillText(s,x,y)}
 c.fillStyle='#cbe7fa';c.fillRect(0,0,w,h)
 c.fillStyle='#f7f7f2';c.strokeStyle='#b5c1c5';c.lineWidth=1
 for(const a of geo.areas){path(a);c.fill();c.stroke()}
 c.strokeStyle='#d0d4d2';c.lineWidth=1.6
 for(const a of geo.tracks){path(a);c.stroke()}
 let used=[]
 for(const [name,...p] of [...geo.labels,...z>3200?geo.stations:[]]){
 let [x,y]=xy(p)
 if(x<10||x>w-10||y<10||y>h-10||used.some(([a,b])=>Math.abs(x-a)<59&&Math.abs(y-b)<23))continue
 used.push([x,y]);text(name,x,y,'#78858a',12)
 }
 routes.forEach(({order},i)=>{
 if(!order.length||filter&&filter!==i+1)return
 path([base,...order.map(s=>s.pt)]);c.strokeStyle=colors[i+1];c.globalAlpha=.72;c.setLineDash([5,4]);c.lineWidth=2.4;c.stroke();c.setLineDash([]);c.globalAlpha=1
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
 text('町丁目目安',w-47,h-14,'#52606b',11)
 }
 function zoom(f,x=w/2,y=h/2){
 const before=ll(x,y);z=Math.max(90,Math.min(85000,z*f));const after=ll(x,y)
 cx+=before[0]-after[0];cy+=before[1]-after[1];draw()
 }
 const pos=e=>{const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
 const span=()=>{let [a,b]=pts.values();return Math.hypot(a[0]-b[0],a[1]-b[1])}
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pts.set(e.pointerId,pos(e));drag=pts.size===1?pos(e):null}
 canvas.onpointermove=e=>{
 const old=pts.get(e.pointerId);if(!old)return
 const [x,y]=pos(e)
 if(pts.size===2){let d=span();pts.set(e.pointerId,[x,y]);if(d>1)zoom(span()/d,x,y);return}
 if(drag&&Math.hypot(x-drag[0],y-drag[1])<6)return
 drag=null;cx-=(x-old[0])/z;cy+=(y-old[1])/1.23/z;pts.set(e.pointerId,[x,y]);draw()
 }
 canvas.onpointercancel=e=>{pts.delete(e.pointerId);drag=null}
 canvas.onpointerup=e=>{
 pts.delete(e.pointerId);if(!drag)return
 const [x,y]=pos(e);drag=null
 const dist=m=>Math.hypot(m.x-x,m.y-y)
 select(markers.filter(m=>dist(m)<21).sort((a,b)=>dist(a)-dist(b))[0]?.s,ll(x,y))
 }
 new ResizeObserver(()=>{
 if(!canvas.clientWidth)return
 w=canvas.clientWidth;h=canvas.clientHeight;canvas.width=w*3;canvas.height=h*3;ctx.scale(3,3);fit()
 }).observe(canvas)
 return {fit,zoom,update(a,r,f,reset){stops=a.filter(s=>s.pt&&(!f||s.driver===f));routes=r;filter=f;if(reset&&w)fit();else draw()}}
}
