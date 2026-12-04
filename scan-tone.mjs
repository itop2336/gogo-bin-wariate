// Unlock sound during the user's tap, before asynchronous decoding starts.
let audio;
export function prepareScanTone(){
 try{
  const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
  if(!Audio)return;
  audio??=new Audio();
  if(audio.state!=='running')void audio.resume().catch(()=>{});
 }catch{/* Audio availability does not affect scanning. */}
}
export function playScanTone(){
 if(!audio||audio.state!=='running')return;
 try{
  const now=audio.currentTime;
  for(const [frequency,delay,length] of [[784,0,.12],[1174.66,.085,.24]]){
   const start=now+delay;
   const note=audio.createOscillator(), envelope=audio.createGain();
   note.type='sine';note.frequency.value=frequency;
   envelope.gain.setValueAtTime(.0001,start);
   envelope.gain.exponentialRampToValueAtTime(.21,start+.012);
   envelope.gain.exponentialRampToValueAtTime(.0001,start+length);
   note.connect(envelope);envelope.connect(audio.destination);
   note.onended=()=>{note.disconnect();envelope.disconnect()};
   note.start(start);note.stop(start+length);
  }
 }catch{/* Always retain the visual result, even with audio disabled. */}
}
