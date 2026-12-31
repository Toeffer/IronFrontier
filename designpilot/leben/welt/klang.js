// What the planet sounds like.  Nothing is recorded: tones, noise and grains are made while they are heard.
// The ground tone is a compass for the ear.  Two voices, one of them drifts away the further one looks from magnetic north: facing it, the tone stands still.
import {Vector3} from '@babylonjs/core'
import {ToolSound} from './werkzeugton.js'
import {clamp,smooth,mix,hash,rausch,wetter,MAG} from './kugel.js'
import {ID} from './system.js'

// voices of the animals: pitch, ratio and depth of the modulation, seconds, glide, tones of one call, pause between calls
const RUF={nordling:[92,1.5,1.6,1.9,-.10,3,17],kreisel:[640,2.76,1.1,.30,.22,5,9],sandschreiber:[210,3.4,5,.55,-.5,2,13],angler:[330,1.0,.5,2.6,.35,2,16],blaetterer:[1250,3.9,2.4,.16,-.05,7,12],bogenreiter:[155,2.2,3.2,.8,.3,3,14],ringauge:[245,1.34,.8,2.8,-.18,2,19],tiefenreif:[54,1.5,2.2,4.2,-.30,2,22],reifling:[420,1.41,1.3,.42,.12,4,12],kettling:[760,2.1,1.8,.14,.5,6,10],sanftling:[138,1.0,.7,1.7,-.18,2,15],wolkenhals:[52,1.5,1.0,3.6,.22,2,21],zottel:[84,1.5,1.4,1.5,-.22,2,18],firnfuchs:[610,1.9,1.6,.13,.25,5,16],huepfer:[880,1.5,.7,.11,.35,4,8],segler:[1450,1.0,.4,.20,-.30,5,7],stelzer:[540,2.0,1.2,.34,.12,3,12],stapfer:[70,1.9,3,.7,-.35,2,12],straehne:[510,1.0,.3,2.2,.2,2,18]}
const WIND={wald:[330,.7,.5],himmel:[520,.6,1],moor:[190,.9,.45],glut:[150,.6,.9],wueste:[700,1.2,.8],eis:[980,2.4,.8],kristall:[1300,3,.55],gebirge:[430,.9,1],kueste:[380,.5,1],anger:[520,.9,.65],forst:[300,.6,.55],hochland:[450,1.3,1],marsch:[260,.6,.45],steppe:[640,1.2,.8],heide:[360,1.5,.85],firn:[820,2.4,.95],lagune:[400,.5,.6],see:[380,.5,1],grasland:[460,.7,.7],steinwald:[360,1.1,.7]}

export class Klang{
  constructor(w,ctx){
    this.w=w;const c=this.c=ctx??new AudioContext(),G=(v,to)=>{const g=c.createGain();g.gain.value=v;g.connect(to);return g},O=(f,typ,to)=>{const o=c.createOscillator();o.type=typ;o.frequency.value=f;o.connect(to);o.start();return o}
    this.aus=G(0,c.destination);const druck=c.createDynamicsCompressor();druck.threshold.value=-16;druck.ratio.value=5;druck.connect(this.aus);this.dumpf=c.createBiquadFilter();this.dumpf.type='lowpass';this.dumpf.frequency.value=16000;this.dumpf.connect(druck)
    // a wide, dark room: noise that dies away
    const n=Math.round(c.sampleRate*3.2),ir=c.createBuffer(2,n,c.sampleRate);for(const k of[0,1]){const d=ir.getChannelData(k);let y=0;for(let i=0;i<n;i++){y+=((Math.random()*2-1)-y)*(.55-.42*i/n);d[i]=y*Math.pow(1-i/n,3.2)}}
    const raum=c.createConvolver();raum.buffer=ir;const nass=G(.55,this.dumpf);raum.connect(nass);this.hin=G(1,this.dumpf);this.hin.connect(raum)
    const r=c.createBuffer(1,c.sampleRate*4,c.sampleRate),d=r.getChannelData(0);let b=0;for(let i=0;i<d.length;i++){b=.985*b+.17*(Math.random()*2-1);d[i]=b*.55+.10*(Math.random()*2-1)}this.rausch=r
    const R=()=>{const s=c.createBufferSource();s.buffer=r;s.loop=true;s.start(0,Math.random()*3);return s}
    // field: a steady voice in the middle, one on each side that drift apart
    this.feld=G(0,this.hin);const seite=x=>{const p=c.createStereoPanner();p.pan.value=x;p.connect(this.feld);return p},li=seite(-.6),re=seite(.6);this.stimmen=[[1,.5,'triangle',this.feld],[1,.30,'sine',li],[1,.30,'sine',re],[1.5,.16,'sine',li],[2,.12,'sine',re],[3,.045,'sine',this.feld]].map(([f,v,typ,to],i)=>({f,schwebt:i===1||i===4?1:i===2||i===3?-1:0,o:O(110*f,typ,G(v,to))}))
    // wind, surf, showers of iron, the wave
    const band=(q,typ='bandpass')=>{const f=c.createBiquadFilter();f.type=typ;f.Q.value=q;const g=G(0,this.hin);R().connect(f);f.connect(g);return{f,g}};this.wind=band(.7);this.boe=band(2.2);this.brand=band(.4,'lowpass');this.guss=band(.9);this.guss.f.frequency.value=5200;this.welle=band(3)
    this.wellenton=G(0,this.hin);this.wo=[O(70,'sawtooth',G(.10,this.wellenton)),O(70.6,'sine',G(.5,this.wellenton)),O(105,'sine',G(.25,this.wellenton))]
    this.werk=new ToolSound(c,G(.8,this.hin))
    this.an=true;this.naechst=new Map();this.korn=0;this.schlagT=-1
  }
  setz(p,v,s=.4){p.setTargetAtTime(v,this.c.currentTime,s)}
  // the tools in the hands (haende.js counts the strokes, turns the drill and unrolls the cable): every sound belongs to a movement one sees
  werkzeug(h){const W=this.werk,A=this.alt??={hieb:h.hieb,takt:0,rolle:h.rolle,laeuft:false},an=h.was==='hammer'&&h.druck>.25
    if(an&&Math.floor(h.hieb)>Math.floor(A.hieb)){W.blow(0,.55+.45*h.druck,h.beisst?1:.15);if(h.beisst&&Math.random()<.12)W.crumbs(.03)}if(A.laeuft&&!an)W.air();A.laeuft=an;A.hieb=h.hieb
    W.drill(h.was==='bohrer'?h.druck:0,h.beisst?1:0,0,.05)
    if(h.was==='kabel'){if(A.takt<.55&&h.takt>=.55){W.reel();W.lock(.30)}if(Math.floor(h.rolle/.22)!==Math.floor(A.rolle/.22))W.tooth(0,.45)}A.takt=h.takt;A.rolle=h.rolle}
  // one tone of an animal: a carrier, its modulator, a glide, from where it stands
  ton([f,q,tiefe,dauer,gleit],laut,pan,wann,h){
    const c=this.c,t=c.currentTime+wann,o=c.createOscillator(),m=c.createOscillator(),mg=c.createGain(),g=c.createGain(),p=c.createStereoPanner(),F=f*(1+.16*(h-.5));o.frequency.setValueAtTime(F,t);o.frequency.exponentialRampToValueAtTime(F*(1+gleit),t+dauer);m.frequency.value=F*q;mg.gain.setValueAtTime(F*tiefe,t);mg.gain.exponentialRampToValueAtTime(F*tiefe*.05+.01,t+dauer)
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(laut,t+Math.min(.35,dauer*.25));g.gain.exponentialRampToValueAtTime(.0001,t+dauer);p.pan.value=pan;m.connect(mg);mg.connect(o.frequency);o.connect(g);g.connect(p);p.connect(this.hin);o.start(t);m.start(t);o.stop(t+dauer+.05);m.stop(t+dauer+.05)}
  // the second planet has no iron to hum: birds that answer each other by day, chirping in the grass by night, silence in the shadow, and the rain after it
  lebendig(t,dt,w,h,S){
    const land=!w.tief&&w.erde.height(w.cam.position.normalizeToNew())>0&&w.cam.position.length()-w.erde.R<120,gruen={anger:1,forst:1.6,marsch:1,hochland:.6,heide:.35,steppe:.45,kueste:.3}[w.bio]??0,f=h.hier??0,k=w.regen?.k??0;S(this.guss.f.frequency,2300+500*Math.sin(t*.3),.6);S(this.guss.g.gain,.075*k,.6);if(!land||!gruen)return
    const tag=(1-h.nacht)*(1-f)*(1-k),nacht=h.nacht*(1-f)*(1-k);this.vogel=(this.vogel??1)-dt*tag*gruen*.55;if(this.vogel<0){this.vogel=.5+1.6*Math.random();const art=Math.floor(Math.random()*4),F=[1750,2350,3100,2050][art],pan=Math.random()*1.8-.9,v=.010+.020*Math.random();let s=0;for(let i=0,n=[3,5,2,7][art];i<n;i++){const d=[.24,.09,.42,.07][art];this.ton([F*(1+[.0,.05,-.2,.03][art]*i),1,[.02,.1,.03,.3][art],d,[.25,-.18,.32,.12][art]],v,pan,s,.5);s+=d*[1.3,1.25,1.5,1.1][art]}}
    this.grille=(this.grille??0)-dt*nacht*gruen*2.2;if(this.grille<0){this.grille=.25+.9*Math.random();const F=3300+1500*hash(Math.floor(Math.random()*6),3),pan=hash(Math.round(F),1)*1.8-.9;for(let i=0;i<3;i++)this.ton([F,1,.01,.045,0],.0065,pan,i*.06,.5)}}
  update(t,dt){
    const w=this.w,h=w.him,p=w.cam.position,R=w.erde.R,u=p.normalizeToNew(),alt=p.length()-R,m=Vector3.Dot(u,MAG),S=(q,v,s)=>this.setz(q,v,s);S(this.aus.gain,this.an?.75:0,.25);if(w.haende?.l)this.werkzeug(w.haende.ton());S(this.dumpf.frequency,w.tief?420:16000,.25)
    const nord=MAG.subtract(u.scale(m)).normalize(),schau=w.cam.getDirection(new Vector3(0,0,-1)),q=schau.subtract(u.scale(Vector3.Dot(schau,u))).normalize(),ab=(1-Vector3.Dot(q,nord))/2,luft=1-smooth(alt,250,900),puls=w.puls[1]
    const grund=mix(118,82,Math.abs(m));for(const s of this.stimmen)S(s.o.frequency,grund*s.f+s.schwebt*(.04+3.4*ab*ab+ab*.7),.5);S(this.feld.gain,(ID===2?0:1)*(.050+.05*smooth(Math.abs(m),.86,1)+.03*h.nacht)*(1-.5*(w.tief?1:0)),.8)
    const W=WIND[w.bio]??WIND.grasland,hoch=clamp((alt-(w.erde.height(u)))/80),[bo]=wetter(p,t),l=(.30+.85*bo)*luft*(w.tief?.12:1)*(1-.9*w.puls[3]*smooth((w.puls[0]-Math.acos(clamp(m,-1,1)))*R,40,-60));S(this.wind.f.frequency,W[0]*(.75+.6*bo+hoch),.6);S(this.wind.g.gain,.16*W[2]*l*(1+hoch),.6);S(this.boe.f.frequency,W[0]*2.4*(.6+.9*rausch(t*.4,5)),.5);S(this.boe.g.gain,.05*W[1]*W[2]*Math.min(1,bo*bo)*luft*(w.tief?0:1),.5)
    const wog=Math.pow(rausch(t*.31,8)*.65+rausch(t*.83,9)*.35,1.5),meer=w.tief?.5:smooth(w.erde.height(u),4,.2)*smooth(alt,30,3)*(w.bio==='moor'?.15:1);S(this.brand.f.frequency,w.tief?160:420+500*wog,.3);S(this.brand.g.gain,.22*meer*(.35+.65*wog),.35)
    const k=ID===2?0:w.regen?.k??0;if(ID===2)this.lebendig(t,dt,w,h,S);else S(this.guss.g.gain,.035*k+.022*(w.sand?.nah??0)*(1-puls),.5);this.korn+=dt*k*46;while(this.korn>1){this.korn--;const f=1900+5200*Math.random()**2;this.ton([f,2.76,.5,.05+.16*Math.random(),-.02],.010+.016*Math.random(),Math.random()*1.8-.9,Math.random()*.1,.5)}
    // the wave: a swell that comes from the pole, passes and goes
    const front=(w.puls[0]-Math.acos(clamp(m,-1,1)))*R,nah=puls>0?Math.exp(-Math.abs(front)/(front<0?170:420)):0;S(this.wellenton.gain,.34*nah,.25);for(const[i,o]of this.wo.entries())S(o.frequency,[70,70.6,105][i]*(1+.5*clamp(1+front/600,0,1.4)),.3);S(this.welle.f.frequency,500+2600*nah,.2);S(this.welle.g.gain,.30*nah*nah,.2)
    // the heart below the magnetic pole
    const d=Vector3.Distance(p,MAG.scale(R+17)),x=Math.floor(t*.42-.10)+(((t*.42-.10)%1+1)%1>.24?.5:0);if(x!==this.schlagT){if(this.schlagT>=0&&d<420){const v=.55*Math.pow(1-d/420,2.2);this.ton([58,1,.9,.55,-.45],x%1?v*.7:v,0,0,.5);this.ton([116,1,1.2,.28,-.5],v*.35,0,0,.5)}this.schlagT=x}
    // plants that sound: strings answer steps, sparks buzz upwards, plates hold one tone until their figure changes
    if(t-(this.tp??-9)>.3){this.tp=t;let best={};for(const[key,z]of w.dinge.zellen){const n=/^(harfe|jakob|tonteller)/.exec(key)?.[1];if(!n)continue;for(let i=0;i<z.n;i++){const x=z.pos[i*4]-p.x,y=z.pos[i*4+1]-p.y,q=z.pos[i*4+2]-p.z,l=Math.hypot(x,y,q);if(l<(best[n]?.[0]??26))best[n]=[l,x,y,q,Math.round(z.pos[i*4]*7)]}}
      const re=w.cam.getDirection(new Vector3(1,0,0)),pan=b=>clamp((b[1]*re.x+b[2]*re.y+b[3]*re.z)/Math.max(b[0],2),-1,1),TON=[0,3,5,7,10,12,15,17],h=best.harfe,j=best.jakob,k=best.tonteller
      if(h&&Math.random()<(h[0]<6?.25+.35*w.tempo:.05))this.ton([196*2**(TON[Math.floor(Math.random()*8)]/12),1.005,.35,1.6+Math.random(),-.004],.11*Math.pow(1-h[0]/26,1.5),pan(h),Math.random()*.2,.5)
      if(j&&Math.random()<.16)this.ton([96,.5,7,1.1,1.3],.05*Math.pow(1-j[0]/26,1.6),pan(j),0,Math.random())
      if(k&&k[0]<14&&t-(this.tt??-9)>2.2){this.tt=t;const n=hash(k[4],Math.floor(t/11));this.ton([330*2**(Math.floor(n*17)/12),2.01,.15,3.2,0],.045*(1-k[0]/14),pan(k),0,.5)}}
    // animals nearby speak now and then, each kind in its own way
    for(const[key,H]of w.leben.aktiv){const a=H?.list?.[0],q=RUF[key.kind],o=(a?.list?.[0]?.a??a)?.root?.position;if(!q||!o)continue;const e=Vector3.Distance(o,p);if(e>75)continue;const wann=this.naechst.get(key);if(wann==null){this.naechst.set(key,t+q[6]*(.2+.8*Math.random()));continue}if(t<wann)continue;this.naechst.set(key,t+q[6]*(.7+.9*Math.random()))
      const re=w.cam.getDirection(new Vector3(1,0,0)),v=.16*Math.pow(1-e/75,1.6),pan=clamp(Vector3.Dot(o.subtract(p).normalize(),re)*.9,-1,1);for(let i=0,s=0;i<q[5];i++){this.ton(q,v*(1-.09*i),pan,s,hash(i,Math.round(t)));s+=q[3]*(.55+.5*Math.random())}}
  }
}
