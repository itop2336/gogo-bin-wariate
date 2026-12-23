export const regions=["その他・未分類", "あきる野市", "さいたま市", "三宅村", "三郷市", "三鷹市", "世田谷区", "中央区", "中野区", "八丈町", "八潮市", "八王子市", "利島村", "北区", "千代田区", "千葉市", "台東区", "和光市", "品川区", "国分寺市", "国立市", "墨田区", "多摩市", "大島町", "大田区", "小平市", "小笠原村", "小金井市", "川口市", "川崎市", "市原市", "市川市", "府中市", "御蔵島村", "志木市", "戸田市", "所沢市", "文京区", "新宿区", "新島村", "新座市", "日野市", "春日部市", "昭島市", "朝霞市", "杉並区", "東久留米市", "東大和市", "東村山市", "松戸市", "板橋区", "柏市", "横浜市", "武蔵村山市", "武蔵野市", "江戸川区", "江東区", "流山市", "浦安市", "清瀬市", "渋谷区", "港区", "狛江市", "町田市", "目黒区", "相模原市", "神津島村", "福生市", "稲城市", "立川市", "笠間市", "練馬区", "羽村市", "習志野市", "船橋市", "草加市", "荒川区", "葛飾区", "蕨市", "西東京市", "調布市", "豊島区", "越谷市", "足立区", "野田市", "鎌ケ谷市", "青ヶ島村", "青梅市"]
export const today=()=>new Date(Date.now()+32400000).toISOString().slice(0,10)
export function dayOf(value){
 const s=String(value).normalize('NFKC').trim()
 const m=s.match(/^(20\d\d)[年.\/-]?(\d{1,2})[月.\/-]?(\d{1,2})日?(?:$|[ T(])/)
 const d=m?m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0'):/^\d{5}$/.test(s)?new Date((+s-25569)*86400000).toISOString().slice(0,10):''
 return d&&isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d)?d:''
}
export function summarize(rows,fallback=''){
 const days={},seen=new Set()
 for(const row of rows){
  const day=dayOf(row.day)||fallback
  if(!day)throw Error('対象日が不明です。日付を選んで1ファイルずつ登録してください。')
  const address=String(row.address||'').normalize('NFKC').replace(/\s/g,'').replace(/^(〒?\d{3}-?\d{4})?/,'').replace(/^(東京都|埼玉県|千葉県|神奈川県|茨城県)/,'')
  const key=JSON.stringify([day,row.driver,row.trip,row.num,address])
  if(seen.has(key))continue
  seen.add(key)
  const i=Math.max(0,regions.findIndex((name,i)=>i&&address.startsWith(name)))
  const areas=(days[day]??={areas:{}}).areas
  areas[i]=(areas[i]||0)+1
 }
 return days
}
export const total=a=>Object.values(a).reduce((a,b)=>a+b,0)
export function averages(records,time,area=''){
 return Array.from('月火水木金土日',(label,i)=>{
  const rows=Object.entries(records).filter(([d,r])=>new Date(d).getUTCDay()===(i+1)%7&&(time?r.time:r.areas))
  const n=rows.length
  const sum=rows.reduce((v,[d,r])=>v+(time?60*Number(r.time.slice(0,2))+Number(r.time.slice(3)):area===''?total(r.areas):r.areas[area]||0),0)
  const avg=Math.round(sum/n)
  return [label,!n?'—':time?[Math.floor(avg/60),avg%60].map(x=>String(x).padStart(2,'0')).join(':'):(sum/n).toFixed(1)+'件',n]
 })
}
