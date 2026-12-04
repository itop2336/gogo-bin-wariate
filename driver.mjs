// Use the worker's name for display only; route assignment and filtering still
// use the original code. Never save a code-to-name list to the site or device.
export function driverLabel(row){
 return (/^DY\d+$/i.test(row.driver)?'':row.driverName)||row.driver||'';
}
export function driverFilterLabels(rows){
 const byCode=new Map(),byName=new Map();
 for(const row of rows){
  if(!row.driver)continue;
  const names=byCode.get(row.driver)||new Set();
  if(row.driverName&&!/^DY\d+$/i.test(row.driver))names.add(row.driverName);
  byCode.set(row.driver,names);
  if(row.driverName&&!/^DY\d+$/i.test(row.driver)){
   const codes=byName.get(row.driverName)||new Set();
   codes.add(row.driver);byName.set(row.driverName,codes);
  }
 }
 return new Map([...byCode].map(([code,names])=>{
  if(names.size!==1)return [code,code];
  const name=[...names][0];
  return [code,byName.get(name).size>1?name+'（'+code+'）':name];
 }));
}
