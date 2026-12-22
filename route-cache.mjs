const dbName='gogo-sort-desk',storeName='current-route',cacheKey='latest';
let opening=null;

function database(){
 if(opening)return opening;
 opening=new Promise((resolve,reject)=>{
  const request=globalThis.indexedDB.open(dbName,1);
  request.onupgradeneeded=()=>request.result.createObjectStore(storeName);
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error||Error('route storage'));
  request.onblocked=()=>reject(Error('route storage unavailable'));
 }).then(db=>{
  db.onversionchange=()=>{db.close();opening=null};
  return db;
 }).catch(error=>{opening=null;throw error});
 return opening;
}
async function transaction(mode,fn){
 const db=await database();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(storeName,mode);
  tx.oncomplete=()=>resolve(value);
  tx.onabort=()=>reject(tx.error||Error('route storage transaction'));
  tx.onerror=()=>reject(tx.error||Error('route storage transaction'));
  let value;
  fn(tx.objectStore(storeName),v=>{value=v});
 });
}
function recordSource(source){
 return source?{kind:source.kind,name:source.name,entries:source.entries,labels:source.labels,blob:source.blob}:null;
}
function usable(record){
 if(!record||record.version!==1||!Number.isFinite(record.savedAt))return false;
 return ['manifest','history','classic'].some(kind=>record[kind]?.kind===kind&&Array.isArray(record[kind].entries)&&typeof record[kind].name==='string');
}
export function keepRoute({manifest,history,classic,exportKind},savedAt=Date.now()){
 return transaction('readwrite',store=>store.put({version:1,savedAt,exportKind,manifest:recordSource(manifest),history:recordSource(history),classic:recordSource(classic)},cacheKey));
}
export function getRoute(){
 return transaction('readwrite',(store,done)=>{
  const request=store.get(cacheKey);
  request.onsuccess=()=>{
   const record=request.result;
   if(usable(record))done(record);
   else if(record)store.delete(cacheKey);
  };
 });
}
export function clearRoute(){
 return transaction('readwrite',store=>store.delete(cacheKey));
}
export function keepSFFile(token,file){
 return transaction('readwrite',store=>store.put({token,file},'sf-document'))
}
export function getSFFile(){
 return transaction('readonly',(store,done)=>{
  const req=store.get('sf-document')
  req.onsuccess=()=>done(req.result)
 })
}
