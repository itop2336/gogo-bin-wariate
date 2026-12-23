import {read,utils} from './vendor/xlsx.mjs';
import {area} from './parser.mjs';
import {driverLabel} from './driver.mjs';

export function readHistory(bytes,{allDrivers=false,stats=false}={}){
 const book=read(bytes,{type:'array'});
 const entries=[], seen=new Set();
 let matched=false;
 for(const sheet of book.SheetNames){
  const table=utils.sheet_to_json(book.Sheets[sheet],{header:1,raw:false,defval:'',...(stats?{dateNF:'yyyy-mm-dd'}:{})});
  const header=table.findIndex(row=>['作業者ユーザーコード','訪問順','訪問先名称','住所'].every(name=>row.includes(name)));
  if(header<0)continue;
  matched=true;
  const names=table[header].map(v=>String(v).normalize('NFKC').trim());
  for(const [offset,row] of table.slice(header+1).entries()){
   const dayColumn=names.indexOf('対象日')
   if(stats&&dayColumn>=0){
    const sheetData=book.Sheets[sheet],start=utils.decode_range(sheetData['!ref']).s
    const raw=sheetData[utils.encode_cell({r:start.r+header+1+offset,c:start.c+dayColumn})]?.v
    if(typeof raw==='number'&&raw>=36526&&raw<73051)row[dayColumn]=String(Math.floor(raw)+(book.Workbook?.WBProps?.date1904?1462:0))
   }
   const field=name=>String(row[names.indexOf(name)]??'').trim();
   const rawWorker=field('作業者ユーザーコード').normalize('NFKC');
   const worker=rawWorker.match(/^dy\s*(\d+)$/i);
   if(!rawWorker||(!worker&&!allDrivers))continue;
   const num=field('訪問順').normalize('NFKC');
   if(!/^\d+$/.test(num))continue;
   const driver=worker?'DY'+worker[1]:rawWorker.toUpperCase(),address=field('住所'),company=field('訪問先名称'),trip=field('便番号'),day=field('対象日');
   const visitCode=field('訪問先コード').normalize('NFKC');
   const driverName=worker?'':[
    field('作業者名称(姓)')||field('作業者氏名(姓)'),
    field('作業者名称(名)')||field('作業者氏名(名)')
   ].filter(Boolean).join(' ')||field('作業者氏名')||field('作業者名称')||field('作業者名');
   const id=JSON.stringify([day,driver,trip,num,visitCode,field('案件コード'),address,company]);
   if(seen.has(id))continue;
   seen.add(id);
   entries.push({driver,driverName,num:num.padStart(2,'0'),visitCode,address,company,trip,day,...area(address)});
  }
 }
 if(!matched)throw Error('案件ステータス履歴の列が見つかりません。「作業者ユーザーコード」「訪問順」「訪問先名称」「住所」のあるExcelを選んでください。');
 return entries.sort((a,b)=>a.day.localeCompare(b.day)||a.driver.localeCompare(b.driver)||Number(a.trip)-Number(b.trip)||Number(a.num)-Number(b.num));
}

function lines(ctx,text,width){
 const result=[];let line='';
 for(const char of text){
  if(char==='\n'||(line && ctx.measureText(line+char).width>width)){
   result.push(line);line='';
  }
  if(char!=='\n')line+=char;
 }
 result.push(line);
 return result;
}

// Use the device's Japanese fonts for a portable A4 list.
export async function makeExcelPDF(entries){
 const out=await PDFLib.PDFDocument.create(),labels=[];
 const width=1240,height=1754,columns=[45,145,525],widths=[90,355,665];
 let canvas,ctx,y,group;
 async function finish(){
  const jpg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.93));
  const image=await out.embedJpg(await jpg.arrayBuffer());
  out.addPage([595.28,841.89]).drawImage(image,{x:0,y:0,width:595.28,height:841.89});
  canvas.width=canvas.height=0;
 }
 function start(title){
  canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,width,height);
  ctx.fillStyle='#213b30';ctx.font='bold 36px sans-serif';ctx.fillText(title,45,75);
  ctx.font='bold 23px sans-serif';['荷物番号','訪問先名称','住所'].forEach((v,i)=>ctx.fillText(v,columns[i],132));
  ctx.font='23px sans-serif';y=155;labels.push(title);
 }
 for(const r of entries){
  const title=[driverLabel(r),r.day,r.trip && r.trip+'便'].filter(Boolean).join('　');
  const id=JSON.stringify([r.driver,title]);
  if(group!==id){if(canvas)await finish();group=id;start(title)}
  const cells=[r.num,r.company,r.address||'住所未記載'].map((v,i)=>lines(ctx,v,widths[i]));
  const rowHeight=20+30*Math.max(...cells.map(col=>col.length));
  if(y+rowHeight>height-45){await finish();start(title)}
  ctx.strokeStyle='#bdc8c0';ctx.beginPath();ctx.moveTo(45,y);ctx.lineTo(width-45,y);ctx.stroke();
  cells.forEach((col,i)=>col.forEach((line,j)=>ctx.fillText(line,columns[i],y+32+j*30)));
  y+=rowHeight;
 }
 if(canvas)await finish();
 return {out,entries,labels};
}
