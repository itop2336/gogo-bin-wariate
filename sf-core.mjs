import {read,utils} from './vendor/xlsx.mjs'
export const norm=s=>String(s??'').normalize('NFKC').toUpperCase().replace(/\s/g,'').replace(/[‐‑–—−ーｰ]/g,'-')
const id=s=>norm(s).replace(/-/g,'').match(/^SF\d{8,20}$/)?.[0]
function row([no,q,w,name,addr]){
 const code=id(no)
 if(!code)return
 const qty=Number(norm(q)),kg=Number(norm(w))
 if(!(qty>=1&&Number.isInteger(qty))||!Number.isFinite(kg)||kg<0)throw Error(code+' の個数・重量を確認してください')
 return {code,qty,kg,name:String(name??'').trim(),addr:String(addr??'').trim(),ok:false}
}
export async function parse(bytes,pdf){
 if(!pdf){
 const book=read(bytes,{type:'array'})
 return book.SheetNames.map(title=>{
 const data=utils.sheet_to_json(book.Sheets[title],{header:1,defval:''})
 const h=data.findIndex(a=>a.some(s=>/HAWB|伝票番号/i.test(s)))
 const cols=[/HAWB|伝票番号/i,/個数|pcs/i,/重量|weight/i,/配達先名|deliveryname/i,/配達先住所|deliveryaddress/i].map(re=>data[h]?.findIndex(c=>re.test(norm(c))))
 return {title,rows:data.slice(h+1).map(a=>{let k=a.findIndex(id);if(k<0)return
 return row(cols.every(i=>i>=0)?cols.map(i=>a[i]):a.slice(k))}).filter(Boolean)}
 }).filter(s=>s.rows.length)
 }
 const lib=await import('./vendor/pdf.min.mjs')
 lib.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',import.meta.url).href
 const doc=await lib.getDocument({data:new Uint8Array(bytes.slice(0)),isEvalSupported:false}).promise
 const rows=[]
 try{for(let p=1;p<=doc.numPages;p++){
 const page=await doc.getPage(p)
 const items=(await page.getTextContent()).items.filter(i=>i.str?.trim()).map(i=>({s:i.str.trim(),x:i.transform[4]*842/page.view[2],y:i.transform[5]}))
 const lines=items.filter(i=>id(i.s)).sort((a,b)=>b.y-a.y)
 for(const [j,l] of lines.entries()){
 const cells=items.filter(i=>i.y<=l.y+Math.min(12,((lines[j-1]?.y??Infinity)-l.y)*.42)&&i.y>l.y-Math.min(18,(l.y-(lines[j+1]?.y??-Infinity))*.58)).sort((a,b)=>Math.abs(a.y-b.y)<3?a.x-b.x:b.y-a.y)
 const col=(a,b)=>cells.filter(i=>i.x>=a&&i.x<b).map(i=>i.s).join(' ')
 rows.push(row([l.s,col(155,196),col(196,230),col(230,328),col(328,628)]))
 }
 }}finally{await doc.destroy()}
 return rows.length?[{title:'',rows}]:[]
}
export function locate(addr,dict){
 const a=norm(addr).replace(/[ヶケヵ]/g,'ケ').replace(/^(東京都|千葉県|埼玉県|茨城県|神奈川県)/,'')
 const city=Object.keys(dict).find(c=>a.startsWith(c))
 const entries=dict[city]||[]
 return entries.find(([key])=>a.startsWith(key)&&(!/\d$/.test(key)||!/\d/.test(a[key.length]||'')))?.slice(1)
}
export function group(rows,dict){
 const stops=new Map(),seen=new Set()
 for(const r of rows){
 if(seen.has(r.code))throw Error('伝票番号が重複しています '+r.code)
 seen.add(r.code)
 const key=norm(r.addr)||r.code
 if(!stops.has(key))stops.set(key,{i:stops.size+1,addr:r.addr,pt:locate(r.addr,dict),driver:0,items:[]})
 stops.get(key).items.push(r)
 }
 return [...stops.values()]
}
export const sum=(a,k)=>a.reduce((t,r)=>t+r[k],0)
export const distance=(a,b)=>Math.hypot(90.4*(a[0]-b[0]),111*(a[1]-b[1]))
function greedy(list,opt){
 let left=[...list],order=[],p=opt.base
 while(left.length){
 let near=0
 for(let j=1;j<left.length;j++)if(distance(p,left[j].pt)<distance(p,left[near].pt))near=j
 const [s]=left.splice(near,1);order.push(s);p=s.pt
 }
 for(let pass=0;pass<3;pass++)for(let i=0;i<order.length-1;i++)for(let j=i+1;j<order.length;j++){
 const a=order[i-1]?.pt||opt.base,b=order[i].pt,c=order[j].pt,d=order[j+1]?.pt
 if(distance(a,b)+(d?distance(c,d):0)>distance(a,c)+(d?distance(b,d):0)+.001)order.splice(i,j-i+1,...order.slice(i,j+1).reverse())
 }
 return order
}
function measure(order,opt){
 const km=order.reduce((t,s,i)=>t+distance(order[i-1]?.pt||opt.base,s.pt)*1.35,0)
 const items=order.flatMap(s=>s.cargo),qty=sum(items,'qty'),kg=sum(items,'kg')
 return {order,km,qty,kg,min:Math.round(km*60/opt.speed+order.length*opt.work+(qty-order.length)*1+kg*.035)}
}
// Shortest open paths from the warehouse for every subset. A subset may end at any stop.
function paths(stops,base){
 const n=stops.length,size=1<<n,d=new Float64Array(size*n).fill(Infinity)
 const prev=new Int8Array(size*n).fill(-1),end=new Int8Array(size)
 const edges=stops.map(s=>stops.map(t=>distance(s.pt,t.pt)))
 for(let j=0;j<n;j++)d[(1<<j)*n+j]=distance(base,stops[j].pt)
 for(let mask=1;mask<size;mask++){
 let best=Infinity
 for(let m=mask;m;m&=m-1){
 const j=31-Math.clz32(m&-m),rest=mask^(1<<j),idx=mask*n+j
 for(let bits=rest;bits;bits&=bits-1){
 const k=31-Math.clz32(bits&-bits),v=d[rest*n+k]+edges[j][k]
 if(v<d[idx]){d[idx]=v;prev[idx]=k}
 }
 if(d[idx]<best){best=d[idx];end[mask]=j}
 }
 }
 return mask=>{
 const out=[]
 for(let j=end[mask];mask;){
 out.push(stops[j]);let k=prev[mask*n+j];mask^=1<<j;j=k
 }
 return out.reverse()
 }
}
export function route(list,opt){
 if(!list.length)return measure([],opt)
 return measure(list.length<=14?paths(list,opt.base)((1<<list.length)-1):greedy(list,opt),opt)
}
function orient(a,b,c){return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])}
function crossings(x,y,base){
 let count=0,a=base
 for(const {pt:b} of x){
 let c=base
 for(const {pt:d} of y){
 if(orient(a,b,c)*orient(a,b,d)<0&&orient(c,d,a)*orient(c,d,b)<0)count++
 c=d
 }
 a=b
 }
 return count
}
export function auto(stops,opt){
 const n=stops.length
 if(n<2){if(n)stops[0].driver=1;return}
 const near=[]
 for(let i=0;i<n;i++)for(let j=0;j<i;j++){
 const km=distance(stops[i].pt,stops[j].pt)
 if(km<2)near.push([stops[i],stops[j],km<.22?30:4*(2-km)**2])
 }
 const seen=new Set()
 let best=Infinity,winner
 function compare(a,b){
 const left=new Set(a),x=measure(a,opt),y=measure(b,opt)
 const split=near.reduce((t,[p,q,w])=>t+(left.has(p)!==left.has(q)?w:0),0)
 const gap=Math.abs(x.min-y.min)
 const cost=1.25*(x.km+y.km)*60/opt.speed+.6*gap+.85*Math.max(0,gap-15)
 +.8*Math.abs(x.qty-y.qty)+.036*Math.abs(x.kg-y.kg)+split+crossings(a,b,opt.base)*24
 if(cost<best){best=cost;winner=a}
 }
 if(n<=14){
 const get=paths(stops,opt.base),full=(1<<n)-1
 for(let m=1;m<full;m+=2)compare(get(m),get(full^m))
 }else{
 // Split along rotated axes, then test nearby transfers and swaps.
 function score(a){
 if(!a.length||a.length===n)return
 const set=new Set(a),b=stops.filter(s=>!set.has(s))
 const key=(set.has(stops[0])?a:b).map(s=>s.i).sort().join(',')
 if(seen.has(key))return
 seen.add(key)
 compare(greedy(a,opt),greedy(b,opt))
 }
 const angles=n>80?10:24
 for(let i=0;i<angles;i++){
 const t=i*Math.PI/angles,f=s=>s.pt[0]*90*Math.cos(t)+s.pt[1]*111*Math.sin(t)
 const a=[...stops].sort((x,y)=>f(x)-f(y))
 for(let j=1;j<n;j+=Math.max(1,Math.ceil(n/28)))score(a.slice(0,j))
 }
 if(n<=55)for(let pass=0;pass<4;pass++){
 const a=winner,b=stops.filter(x=>!a.includes(x))
 for(const x of a){
 const rest=a.filter(z=>z!==x);score(rest)
 for(const y of b)if(distance(x.pt,y.pt)<5)score([...rest,y])
 }
 for(const y of b)score([...a,y])
 if(a===winner)break
 }
 }
 // Keep driver labels stable when rerunning after small changes.
 const inA=new Set(winner)
 const vote=stops.reduce((t,s)=>t+(!s.driver?0:(s.driver===1)===inA.has(s)?1:-1),0)
 for(const s of stops)s.driver=inA.has(s)===(vote>=0)?1:2
}
