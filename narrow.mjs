import {key} from './parser.mjs';
const collator=new Intl.Collator('ja',{numeric:true});
const levels=['ward','town','chome','street'];
function value(row,field){
 if(field==='street'){
  const tail=row.address.slice(row.address.indexOf(row.town)+row.town.length);
  return key(tail).match(/\d+(?:-\d+){0,2}/)?.[0]||'番地を確認';
 }
 return row[field]||'その他';
}
export function narrow(rows,driver,path,query){
 const terms=query.trim().split(/\s+/).filter(Boolean).map(key);
 const candidates=rows.filter(row=>
  (!driver || row.driver===driver) &&
  path.every(step=>value(row,step.field)===step.label) &&
  terms.every(t=>(row.searchText??key(row.address+' '+row.company)).includes(t)));
 const start=path.length?levels.indexOf(path.at(-1).field)+1:0;
 for(const field of levels.slice(start)){
  if(candidates.length<2)break;
  const groups=new Map();
  for(const row of candidates){
   const label=value(row,field);
   groups.set(label,(groups.get(label)||0)+1);
  }
  if(groups.size>1)return {candidates,field,groups:[...groups].sort(([a],[b])=>collator.compare(a,b))};
 }
 return {candidates,groups:[]};
}
