export class Sound {
 private context:AudioContext|null=null
 private gain:GainNode|null=null
 private hum:GainNode|null=null
 volume=.45
 mute=false
 unlock(){
   try{
     if(!this.context){
       const c=new AudioContext(),gain=c.createGain();gain.connect(c.destination);this.context=c;this.gain=gain
       const drone=c.createOscillator(),hum=c.createGain();drone.frequency.value=55;drone.type='triangle';hum.gain.value=0;drone.connect(hum).connect(gain);drone.start();this.hum=hum
     }
     void this.context.resume().catch(()=>{});this.update()
   }catch{/* Audio is optional when unavailable. */}
 }
 update(){if(this.gain&&this.context)this.gain.gain.setTargetAtTime(this.mute?0:this.volume,this.context.currentTime,.03)}
 ambient(level:number){if(this.hum&&this.context)this.hum.gain.setTargetAtTime(level*.032,this.context.currentTime,.15)}
 tone(kind:'build'|'remove'|'ui'){
   const c=this.context;if(!c||!this.gain||this.mute)return
   const oscillator=c.createOscillator(),g=c.createGain(),now=c.currentTime
   oscillator.type=kind==='ui'?'sine':'triangle';oscillator.frequency.setValueAtTime(kind==='build'?180:kind==='remove'?280:470,now)
   oscillator.frequency.exponentialRampToValueAtTime(kind==='build'?510:95,now+.115);g.gain.setValueAtTime(.12,now);g.gain.exponentialRampToValueAtTime(.001,now+.14)
   oscillator.connect(g).connect(this.gain);oscillator.onended=()=>{oscillator.disconnect();g.disconnect()};oscillator.start();oscillator.stop(now+.15)
 }
 dispose(){void this.context?.close().catch(()=>{})}
}
