import {codeCandidates} from './ydh.mjs';

// Repeated frames from the same label are not new reads. A different label is
// admitted immediately; the same one can be read again after it leaves view.
export function continuousGate(rearmMs=950){
 let previous=null,lastSeen=0;
 return (value,now)=>{
  if(value==null)return false;
  const codes=codeCandidates(value);
  const key=codes.length?codes.sort().join('|'):String(value).slice(0,4096);
  const fresh=key!==previous||now-lastSeen>=rearmMs;
  previous=key;lastSeen=now;
  return fresh;
 };
}
