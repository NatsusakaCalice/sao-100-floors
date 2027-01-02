// 七首原創外航錄音，按區域延遲載入；漸入漸出、錯誤退回原程式配樂。
// 保留原《最後一渡》Boss 樂段與音量控制。
export const TRACKS=['saltlamp','antler','glass-floe','rivet','blue-gate','sealed-hearth','echo-wheel'];
export const cueOf=i=>Number.isInteger(i)&&i>=0&&i<8?'region-'+(i===7?0:i):null;
export class RegionScore{
 constructor(ac,music){this.ac=ac;this.bus=ac.createGain();this.bus.connect(music);this.track=null;this.cache=new Map();this.pending=new Map();this.failed=new Set()}
 async read(id){
  const tag=globalThis.document?.getElementById('f029-region-scores'),url=tag?JSON.parse(tag.textContent)[id]:new URL('../assets/music/'+id+'.mp3',import.meta.url).href;
  if(!url)return false;const r=await fetch(url);if(!r.ok)return false;
  const b=await this.ac.decodeAudioData(await r.arrayBuffer());if(b.duration<59)return false;
  if(this.cache.size>=2)this.cache.delete(this.cache.keys().next().value);this.cache.set(id,b);return true
 }
 warm(id){
  if(this.pending.has(id)||this.cache.has(id)||this.failed.has(id))return;
  this.pending.set(id,this.read(id).catch(()=>false).then(v=>{this.pending.delete(id);if(!v)this.failed.add(id);return v}))
 }
 stop(fade=.8){
  const t=this.track;if(!t)return;this.track=null;const now=this.ac.currentTime;t.gain.gain.cancelScheduledValues(now);t.gain.gain.setTargetAtTime(0,now,fade/5);try{t.source.stop(now+fade)}catch{}
 }
 play(mode){
  const idx=typeof mode==='string'&&/^region-[0-6]$/.test(mode)?Number(mode.slice(7)):-1,id=TRACKS[idx];
  if(!id){this.stop();return false}
  if(this.track?.id===id)return true;
  if(!this.cache.has(id)){this.stop();this.warm(id);return false}
  this.stop();const now=this.ac.currentTime,source=this.ac.createBufferSource(),gain=this.ac.createGain();
  source.buffer=this.cache.get(id);source.loop=true;source.loopStart=0;source.loopEnd=source.buffer.duration;source.connect(gain).connect(this.bus);
  gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.83,now+1.3);
  source.onended=()=>{source.disconnect();gain.disconnect()};source.start(now,0);this.track={id,source,gain};return true
 }
}
