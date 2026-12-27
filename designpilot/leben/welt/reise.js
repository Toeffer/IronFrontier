// The trial ride from anchor to anchor.  Only one planet is ever loaded: the one that is left is drawn by itself while it is near, then both are drawn from outside, and meanwhile the other one loads behind the picture in a frame of its own.
// It runs in the outermost page, because that one outlives the worlds.  Everything it shows follows from one number, s, in fahrt() of system.js.
import {Engine} from '@babylonjs/core'
import {Aussen} from './aussen.js'
import {FAHRZEIT,fahrt} from './system.js'
const NAH=430,BLENDE=1.6                                        // up to this height a world shows itself; seconds of the soft change
export async function fahren(W,{tempo=1,spur=null}={}){
  if(window.unterwegs)return;window.unterwegs=true
  const von=W.leben.ID,nach=3-von,f=W.leben.richtungHier(),D=document,feld=D.createElement('canvas'),zeile=D.createElement('div');feld.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;z-index:9;opacity:0;pointer-events:none';zeile.style.cssText='position:fixed;z-index:10;left:50%;bottom:32px;transform:translateX(-50%);background:#101618e0;color:#f2f4f3;border-radius:4px;padding:.45rem .9rem;font:500 15px/1.5 "Segoe UI",system-ui,sans-serif';zeile.setAttribute('role','status')
  zeile.textContent='Die Fahrt beginnt …';D.body.append(feld,zeile);W.leben.halt()
  const bild=new Engine(feld,true,{alpha:false,powerPreference:'high-performance'}),A=await new Aussen(bild).load();A.fov=W.leben.w.fov
  let s=0,zeit=W.leben.w.zeit,alt=W,neu=null,fertig=false,blende=0,letzte=performance.now(),stufe='ab'
  const merke=(wer,q)=>spur?.push([wer,s,...q.ort,...q.blick,...q.oben])
  await new Promise((ende,fehler)=>{const schritt=()=>{try{
    const jetzt=performance.now(),dt=Math.min(.05,(jetzt-letzte)/1000)*tempo;letzte=jetzt
    const frei=fertig?1:Math.max(0,Math.min(1,(.497-s)/.05));s=Math.min(1,s+dt/FAHRZEIT*frei);zeit+=dt/tempo;const q=fahrt(s,von,f)
    if(stufe==='ab'&&q.hoehe>NAH)stufe='hinaus';if(stufe==='hinaus'){blende=Math.min(1,blende+dt/BLENDE);if(blende===1){stufe='aussen'
      if(alt.frameElement&&alt!==window)alt.frameElement.remove();else alt.leben.weg();alt=null
      const r=neu=D.createElement('iframe');r.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;border:0;z-index:5';r.title='Der andere Planet';r.src=`/?planet=${nach}&ankunft=1`;D.body.append(r);const warte=()=>{const l=r.contentWindow?.leben;r.contentWindow?.lebenFehler?fehler(new Error(r.contentWindow.lebenFehler)):l?.da?fertig=true:setTimeout(warte,200)};warte()}}
    if(stufe==='aussen'&&fertig&&q.drueben<NAH)stufe='hinein';if(stufe==='hinein'){blende=Math.max(0,blende-dt/BLENDE);if(!blende)stufe='an'}
    zeile.textContent=stufe==='aussen'&&!fertig&&s>.44?'Halbzeit. Drüben wird noch geladen …':q.hoehe<q.drueben?`${Math.round(q.hoehe)} m über dem Boden`:`noch ${Math.round(q.drueben)} m`
    if(alt)merke('welt',alt.leben.fahrtbild(q,zeit,dt/tempo))
    if(stufe!=='ab'&&stufe!=='an'){bild.resize();const p=q.ort;A.auf(p,p.map((x,i)=>x+q.blick[i]),q.oben);A.zeichne(zeit);merke('aussen',A.lage())}
    if(neu&&(stufe==='hinein'||stufe==='an'))merke('welt',neu.contentWindow.leben.fahrtbild(q,zeit,dt/tempo))
    feld.style.opacity=blende
    s<1?requestAnimationFrame(schritt):ende()}catch(e){fehler(e)}};schritt()}).finally(()=>{bild.dispose();feld.remove();zeile.remove();window.unterwegs=false})
  neu.contentWindow.leben.weiter(f.map(x=>-x));neu.contentWindow.focus();return{von,nach,zeit}
}
