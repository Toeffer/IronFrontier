// Serves the living landscape on this computer only.  node serve.mjs            -> opens the browser
//                                                      node serve.mjs bilder [part of a name ...]   -> pictures of bilder.json
//                                                      node serve.mjs pruefen [part ...]            -> self-check; parts: steine wuchs fuesse gurt klang schlund tiere hart (count things), tasten fluss orte (depend on speed: nothing else may run)
//                                                      node serve.mjs clips [part of a name ...]    -> short films of clips.json
//                                                      node serve.mjs gang <animal> [clip ...]      -> twelve pictures over exactly one cycle, fixed camera, as a sheet out/gang-<animal>-<clip>.jpg
//                                                      node serve.mjs gang <picture> <seconds> [from] -> the same for a place of bilder.json over that many seconds
import {createRequire} from 'node:module'
import {createServer} from 'node:http'
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {join,normalize,extname,sep} from 'node:path'

const root=fileURLToPath(new URL('.',import.meta.url)),lab=join(root,'..','..','babylon'),need=createRequire(join(lab,'package.json'))
const {build}=createRequire(need.resolve('vite'))('esbuild')
const bundle=await build({entryPoints:[join(root,process.env.WELT??'welt','main.js')],nodePaths:[join(lab,'node_modules')],platform:'browser',format:'iife',bundle:true,write:false,minify:true,logLevel:'error'})
const SCHNELL=['--force_high_performance_gpu','--ignore-gpu-blocklist','--use-angle=d3d11']   // draw on the fast graphics card
const TYPES={'.html':'text/html;charset=utf-8','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.jpg':'image/jpeg','.png':'image/png','.webm':'video/webm'}
const DIRS={modelle:join(root,'modelle'),texturen:join(root,'texturen'),quellen:join(root,'quellen'),planet:join(root,'planet'),spiel:join(root,'..','spiel')}
// ---------------------------------------------------------------- self-check
const ok=(name,v,mehr='')=>{console.log(v?'ok  ':'FALSCH',name,mehr);if(!v)process.exitCode=1}
// Walks, swims, dives and flies with the real keys, then once around the planet.
async function controls(page){
  const da=()=>page.evaluate(()=>{const w=window.leben.w,a=q=>[q.x,q.y,q.z];return{p:a(w.pos),f:a(w.fwd),nick:w.nick,modus:w.modus,phi:w.phi,t:w.t,hoch:w.pos.length()-w.erde.R}}),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],minus=(a,b)=>a.map((v,i)=>v-b[i]),kreuz=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const hold=async(k,ms=600)=>{const a=await da();await page.keyboard.down(k);await page.waitForTimeout(ms);await page.keyboard.up(k);const b=await da();return{a,b,d:minus(b.p,a.p)}},bis=(f,arg)=>page.waitForFunction(f,arg,{timeout:15000}).then(()=>true,()=>false)
  const rechts=a=>kreuz(a.f,a.p).map(v=>v/Math.hypot(...a.p))
  await page.waitForTimeout(1500);const w=await hold('w',1000),d=await hold('d',1000);ok('W geht nach vorn',dot(w.d,w.a.f)>.3);ok('Jeder Schritt schickt Strom in den Boden',await page.evaluate(()=>{const w=window.leben.w;return w.sT.t>0&&w.t-w.sT.t<3&&w.sT.p.subtract(w.pos).length()<1.2}));ok('D geht nach rechts',dot(d.d,rechts(d.a))>.3)
  // the real mouse: a click catches it, then its way turns the view
  const{width:bx,height:by}=page.viewportSize();let mx=bx/2,my=by/2;await page.mouse.click(mx,my);ok('Klick fängt die Maus',await bis(()=>document.pointerLockElement===document.querySelector('canvas')))
  const maus=async(x,y)=>{const a=await da();await page.mouse.move(mx+=x,my+=y);await page.waitForTimeout(150);return[a,await da()]}
  const[r0,r1]=await maus(100,0);ok('Maus nach rechts dreht nach rechts',dot(r1.f,rechts(r0))>.1);const[u0,u1]=await maus(0,100);ok('Maus nach unten blickt nach unten',u1.nick<u0.nick-.1)
  const sprung=await page.evaluate(async()=>{const w=window.leben.w,h=()=>w.pos.length()-w.erde.R,a=h();dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}));let m=0;for(let i=0;i<12;i++){await new Promise(r=>setTimeout(r,60));m=Math.max(m,h()-a)}dispatchEvent(new KeyboardEvent('keyup',{code:'Space'}));return m});ok('Leertaste springt',sprung>.4&&sprung<1.6,sprung.toFixed(2)+' m')
  for(const n of['hammer','bohrer','kabel','leer']){await page.keyboard.press('h');ok('Taste H nimmt: '+n,await bis(n=>window.leben.w.haende.was===n,n))}
  const laut=await page.evaluate(async()=>{const h=window.leben.w.haende,k=window.leben.w.klang,A=k.c.createAnalyser(),d=new Float32Array(A.fftSize),R={},rast=()=>new Promise(r=>setTimeout(r,15));k.werk.out.connect(A);for(const n of['hammer','bohrer','kabel','leer']){h.nimm(n);while(h.was!==n||h.hub>0)await rast();await new Promise(r=>setTimeout(r,250));let m=0;h.schlag(true);for(const t=performance.now();performance.now()-t<900;await rast()){A.getFloatTimeDomainData(d);for(const x of d)m=Math.max(m,Math.abs(x))}h.schlag(false);R[n]=m;await new Promise(r=>setTimeout(r,500))}return R})
  ok('Jedes Werkzeug klingt, leere Hände nicht',laut.hammer>.08&&laut.bohrer>.03&&laut.kabel>.03&&laut.leer<.004,Object.entries(laut).map(([n,m])=>n+' '+m.toFixed(3)).join(', '))
  await page.keyboard.press('v');ok('Taste V zeigt die Figur',await bis(()=>window.leben.w.figur?.root.isEnabled()));await page.waitForTimeout(300)
  const stand=await page.evaluate(()=>{const w=window.leben.w,p=w.figur.root.position;return p.length()-w.erde.R-w.erde.height(p.normalizeToNew())});ok('Figur steht auf dem Boden',Math.abs(stand)<.12,stand.toFixed(2)+' m');await page.keyboard.press('v');await page.waitForTimeout(200)
  ok('Zweites V zeigt sie aufrecht von vorn',await page.evaluate(()=>{const l=window.leben,w=l.w,q=w.cam.rotationQuaternion,V=l.Vector3,dreh=v=>v.applyRotationQuaternion(q),u=w.pos.normalizeToNew();return V.Dot(dreh(new V(0,0,-1)),w.pos.subtract(w.cam.position).normalize())>.9&&V.Dot(dreh(new V(0,1,0)),u)>.8&&V.Dot(w.cam.position.subtract(w.pos),w.fwd)>1}));await page.keyboard.press('v')
  const phi=(await da()).phi;await page.keyboard.press('t');await page.waitForTimeout(700);ok('Taste T ändert die Tageszeit',Math.abs((await da()).phi-phi)>.2)
  await page.keyboard.press('k');ok('Taste K zeigt die Sternbilder',await page.evaluate(()=>window.leben.w.him.linie===1));await page.keyboard.press('k');await page.keyboard.press('l');ok('Taste L schaltet die Lampe',await bis(()=>window.leben.w.lampe.intensity>20));await page.keyboard.press('l')
  await page.keyboard.press('p');const t=(await da()).t;await page.waitForTimeout(250);ok('Taste P hält die Zeit an',t===(await da()).t);await page.keyboard.press('p')
  await page.keyboard.press('f');await page.evaluate(()=>{window.unten=window.leben.w.pos.length()});await page.keyboard.down('Space');ok('Taste F fliegt, Leertaste steigt',await bis(()=>window.leben.w.modus==='fliegen'&&window.leben.w.pos.length()>window.unten+2));await page.keyboard.up('Space');await page.evaluate(()=>{const p=window.leben.w.pos;p.scaleInPlace(1+40/p.length())});/* above whatever stands there: this is about the pose */await page.keyboard.press('v');await page.keyboard.down('w');ok('Im Flug liegt die Figur gestreckt in der Luft, ohne Schwimmzüge',await bis(()=>{const[n,l,s]=window.leben.w.lage??[1,0,0];return n<.05&&l>.95&&s>.9}),await page.evaluate(()=>{const w=window.leben.w;return`${w.modus}, ${w.tempo.toFixed(1)} m/s, ${(w.pos.length()-w.erde.R-w.erde.height(w.pos.normalizeToNew())).toFixed(1)} m über dem Boden, Lage ${w.lage?.map(x=>x.toFixed(2))}`}));await page.keyboard.up('w');await page.keyboard.press('v');await page.keyboard.press('v');await page.keyboard.press('f')
  await page.keyboard.press('m');const riff=page.getByRole('button',{name:'Riff',exact:true});ok('Taste M öffnet die Reiseliste',await riff.isVisible());await riff.click();ok('Reise ins Riff, dort schwimmt man',await bis(()=>window.leben.w.modus==='schwimmen'&&document.querySelector('#stand').hidden),await page.evaluate(()=>{const w=window.leben.w,m=w.scene.meshes.find(m=>m.isEnabled()&&m.getTotalVertices()&&!m.isReady(true));return`${w.modus}, ${(w.pos.length()-w.erde.R).toFixed(1)} m${m?', wartet auf '+m.name:''}`}))
  const c=await hold('c',900);ok('C taucht ab',c.b.hoch<c.a.hoch-.3)
  // what the animals do about the player: tops come to whoever stands still, the book of ice shuts
  const nahe=await page.evaluate(async()=>{const l=window.leben,w=l.w,out={},warte=s=>new Promise(r=>setTimeout(r,s*1000)),hin=async kind=>{const h=w.erde.p.herden.find(h=>h.kind===kind&&!h.weg);await l.reise(new l.Vector3(...h.d),{hoehe:1.75});let H;for(let i=0;i<100&&!(H=w.leben.aktiv.get(h));i++)await warte(.05);await warte(.4);return H.list[0]}
    const k=await hin('kreisel'),p=k.list[0].a.lokal,x=p[0]+(p[0]>0?-6:6);w.pos.copyFrom(k.ort.point(x,k.ort.height(x,p[2])+1.75,p[2]));/* towards the middle of the herd: they care for nobody who stands outside of it */let weit=99;for(const t0=w.t,r0=performance.now();w.t-t0<16&&performance.now()-r0<90e3&&weit>3.2;){await warte(.1);const c=k.spieler(),q=k.list[0].a.lokal;weit=Math.hypot(q[0]-c[0],q[2]-c[2])}out.kreisel=weit
    const b=await hin('blaetterer');await warte(.6);const v=b.g.zu0??0,q=b.list[0].a.lokal;w.pos.copyFrom(b.ort.point(q[0]+2.5,b.ort.height(q[0]+2.5,q[2])+1.75,q[2]));await warte(1.8);out.blatt=[v,b.g.zu0];return out})
  ok('Kreisel kommen zu einem Spieler, der stillsteht',nahe.kreisel<3.2,nahe.kreisel.toFixed(1)+' m');ok('Das Eisbuch schließt sich vor dem Spieler',nahe.blatt[1]>.8,nahe.blatt.map(x=>x.toFixed(2)).join(' -> '))
  const rund=await page.evaluate(()=>{const l=window.leben,w=l.w,V=l.Vector3;w.engine.stopRenderLoop();w.setze({lat:19,lon:-3.6,kurs:70,y:200});const a=w.pos.normalizeToNew(),R=w.erde.R;w.lauf=new V();let s=0,alt=w.pos.clone(),fern=0,naht=0;const taste=(...k)=>k.includes('KeyW')||k.includes('ShiftLeft')?1:0;for(let i=0;i<4000;i++){w.bewege(.05,taste);w.kamera();const q=V.Distance(w.pos,alt);naht=Math.max(naht,q);s+=q;alt=w.pos.clone();const c=V.Dot(a,w.pos.normalizeToNew());fern=Math.min(fern,c);if(fern<-.99&&c>.9999)return{s,naht,U:2*Math.PI*R,da:true}}return{s,naht,fern}})
  ok('Geradeaus geflogen, wieder am Start angekommen',rund.da&&rund.naht<4,rund.da?`${Math.round(rund.s)} m, Umfang am Boden ${Math.round(rund.U)} m`:JSON.stringify(rund))
}
// The pictures below stop the game and draw one place again and again.  This runs it: whatever makes work only while time goes on shows here and nowhere else.
async function fluss(page){
  for(const[id,,lat,lon,kurs]of await page.evaluate(()=>window.leben.REISE)){const n=await page.evaluate(async({lat,lon,kurs})=>{const l=window.leben,g=Math.PI/180,warte=s=>new Promise(r=>setTimeout(r,s*1000));await l.reise(new l.Vector3(Math.cos(lat*g)*Math.sin(lon*g),Math.sin(lat*g),Math.cos(lat*g)*Math.cos(lon*g)),{kurs});await warte(1.2)
      let n=0;const a=performance.now();while(performance.now()-a<1500){await new Promise(r=>requestAnimationFrame(r));n++}return n/(performance.now()-a)*1000},{lat,lon,kurs});ok('Im Spiel '+id,n>=45,n.toFixed(0)+' Bilder je Sekunde');await page.waitForTimeout(700)}
}
// Every place still, by day, in the evening and at night: how long the card needs for a picture.
async function orte(page,errors){
  for(const[id,,lat,lon,kurs,nick,,mehr]of await page.evaluate(()=>window.leben.REISE)){if(process.env.ORTE&&!process.env.ORTE.split(',').includes(id))continue;const ms=[];for(const stunde of[10,18.4,23]){await page.evaluate(s=>window.leben.shot(s),{lat,lon,kurs,nick,stunde,haende:'leer',...mehr});ms.push(await page.evaluate(()=>window.leben.speed(40)))}
    ok('Ort '+id,!errors.length&&Math.max(...ms)<=11,ms.map(x=>x.toFixed(1)).join(' / ')+' ms je Bild (Tag / Abend / Nacht)')}
}
// WELT=<folder> measures another state of the code, ORTE=eis,wald only these places: for comparing two states on the same warm machine.
// Nobody gets through what looks solid: walks and flies at two of every kind and at the factory; the way of the body must not cross a triangle.
async function hart(page){
  const r=await page.evaluate(async()=>{const l=window.leben,w=l.w,D=w.dinge,F=w.fest,V=l.Vector3,out={};w.engine.stopRenderLoop();const vor=(...k)=>k.includes('KeyW')?1:0
    const quer=({g:{P},m,o:n,I},a,b)=>{const lo=q=>{const x=q.x-m[n+12],y=q.y-m[n+13],z=q.z-m[n+14];return[0,3,6].map(k=>x*I[k]+y*I[k+1]+z*I[k+2])},A=lo(a),B=lo(b),d=B.map((v,k)=>v-A[k]),X=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],S=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
      for(let t=0;t<P.length;t+=9){const e=[0,1,2].map(k=>P[t+3+k]-P[t+k]),f=[0,1,2].map(k=>P[t+6+k]-P[t+k]),h=X(d,f),q=S(e,h);if(Math.abs(q)<1e-12)continue;const s=[0,1,2].map(k=>A[k]-P[t+k]),u=S(s,h)/q;if(u<0||u>1)continue;const c=X(s,e),v=S(d,c)/q,x=S(f,c)/q;if(v>=0&&u+v<=1&&x>=0&&x<=1)return true}return false}
    const lauf=(name,o,weg,ding,hoch=3)=>{const u=o.normalizeToNew(),e=V.Cross(u,new V(.3,.5,.8)).normalize(),n=V.Cross(u,e),z=out[name]??=[0,0];for(const[art,w0]of[['gehen',.3],['gehen',3.4],['fliegen',1.9],['fliegen',5]]){
      const a=e.scale(Math.cos(w0)).add(n.scale(Math.sin(w0)));w.setze({d:o.add(a.scale(weg)).normalize(),hoehe:art==='gehen'?1.75:hoch});w.modus=art;w.lauf=new V();w.fwd=a.scale(-1);w.kamera();const da=[ding()].flat();let alt=w.pos.clone(),durch=false
      for(let i=0;i<(art==='gehen'?weg/2*60:weg/14*60)*1.2;i++){w.bewege(1/60,vor);if(art==='fliegen'||i%3===2){const q=w.pos.normalizeToNew();for(const h of w.modus==='gehen'?[.3,1.3]:[0,.5])durch||=da.some(k=>quer(k,alt.subtract(q.scale(h)),w.pos.subtract(q.scale(h))));alt=w.pos.clone()}}z[0]++;if(durch)z[1]++}}
    for(const name in D.vor){if(!D.hartes(name))continue;const box=await D.art(name);D.arten[name].fertig=box;let n=0;for(let c=5;c<D.mitten.length&&n<2;c+=D.vor[name].n.at(-1)<800?1:13){if(D.vor[name].n[c+1]===D.vor[name].n[c])continue;const z=D.zelle(name,c);if(!(Math.hypot(z.mats[4],z.mats[5],z.mats[6])>.3))continue;n++
        const o=new V(z.mats[12],z.mats[13],z.mats[14]);lauf(name,o,/rippe|bogen|scheibe1|oelkrone1|segel/.test(name)?15:8,()=>{F.neu=true;F.umgebung(o);const k=F.nah.find(k=>k.m===z.mats&&k.o===0);F.neu=true;return k})}}
    for(const kind of['reifling','kettling','stapfer','nordling','kreisel','angler','blaetterer','tiefenreif']){const h=w.erde.p.herden.find(q=>q.kind===kind&&!q.weg),H=h&&await w.leben.herde(h);if(!H)continue;w.leben.aktiv.set(h,H);const a=H.list[0];a.spieler=()=>null;a.update(0);a.update(.1)   // they stand still for this, and the player runs into them
      // at the biggest part within reach of somebody on foot; what floats higher is flown at
      const teile=Object.values(a.teile).flatMap(q=>Array.from({length:q.n},(_,i)=>{const b=q.b,v=new V(...b.slice(i*16+12,i*16+15));return{b,i,v,y:v.length()-w.erde.R-w.erde.height(v.normalizeToNew()),r:q.m.getBoundingInfo().boundingSphere.radius*Math.hypot(...b.slice(i*16+4,i*16+7))}})).sort((x,y)=>y.r-x.r),t=teile.find(t=>t.y>.2&&t.y<2)??teile[0]
      F.neu=true;lauf('Tier '+kind,t.v,6,()=>{F.neu=true;F.umgebung(t.v);return F.leb.slice()},Math.max(1,t.y+.25));w.leben.los(H);w.leben.aktiv.delete(h)}
    lauf('fabrik',new l.Ort(w.erde,w.erde.p.fabrikDir).dir(.3,0).scale(w.erde.R+w.erde.p.stand),9,()=>F.haus[0]);return out})
  const alle=Object.values(r).reduce((a,b)=>a+b[0],0),durch=Object.entries(r).filter(([,q])=>q[1]);const tiere=Object.keys(r).filter(k=>k.startsWith('Tier ')).length;ok('Niemand kommt durch Stämme, Steine, Tiere und Gebäude',alle>100&&tiere===8&&!durch.length,`${alle} Versuche an ${Object.keys(r).length} Arten, davon ${tiere} Tiere${durch.length?', durch: '+durch.map(([k,q])=>k+' '+q.join('/')).join(', '):''}`)
}
// The law of the planet: a needle walker points along the field whichever way it goes.
async function nadeln(page){
  const r=await page.evaluate(async()=>{const l=window.leben,w=l.w;w.engine.stopRenderLoop();let schief=0,kurse=[];for(const h of w.erde.p.herden.filter(h=>h.kind==='nordling'&&!h.weg).slice(0,6)){const H=await w.leben.herde(h),a=H.list[0];a.spieler=()=>null
      for(let t=0;t<120;t+=.5){a.update(t);for(const[i,q]of a.list.entries()){const m=a.teile.Nadel.b,z=new l.Vector3(m[i*16+8],m[i*16+9],m[i*16+10]),u=q.a.root.position.normalizeToNew(),M=l.MAG,f=u.scale(l.Vector3.Dot(M,u)).subtract(M).scale(l.Vector3.Dot(u,M)<0?-1:1),v=z.subtract(u.scale(l.Vector3.Dot(z,u)));schief=Math.max(schief,Math.acos(Math.min(1,Math.abs(l.Vector3.Dot(v.normalize(),f.normalize())))));kurse.push(q.a.kurs)}}
      w.leben.los(H)}
    return[schief,Math.max(...kurse.map(Math.sin))-Math.min(...kurse.map(Math.sin))]})
  ok('Nordlinge zeigen immer entlang der Feldlinie',r[0]<.25&&r[1]>1.5,`höchstens ${(r[0]*57.3).toFixed(0)}° daneben, sie laufen dabei in alle Richtungen`)
}
// Sound: audible, never clipped.  The samples are kept in out/ to listen to.
async function klang(page){
  const orte={wiese:[{lat:25.1386,lon:-5.8943,kurs:332,hoehe:2,stunde:10}],regen:[{lat:25.1386,lon:-5.8943,kurs:340,hoehe:2,stunde:10,regen:[0,0]}],schlund:[{lat:50.75,lon:-28.6,kurs:150,hoehe:2,stunde:22}],tief:[{lat:-4.3,lon:-80.62,kurs:300,hoehe:5,stunde:11}],puls:[{lat:25.1386,lon:-5.8943,kurs:340,hoehe:2,finster:0,puls:[.32,1]}],drehen:[{lat:25.1386,lon:-5.8943,kurs:332,hoehe:2,stunde:10},.314]},werte=[]
  for(const[name,[s,dreh]]of Object.entries(orte)){
    const k=await page.evaluate(async([s,dreh])=>{await window.leben.shot({frames:1,...s});return window.leben.klang(20,dreh)},[s,dreh??0]),n=k[0].length,b=Buffer.alloc(44+n*4);b.write('RIFF');b.writeUInt32LE(36+n*4,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(24000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*4,40)
    let e=0,p=0;for(let i=0;i<n;i++)for(const j of[0,1]){const x=k[j][i];b.writeInt16LE(x,44+i*4+j*2);if(i>n/8){e+=x*x;p=Math.max(p,Math.abs(x))}}await writeFile(join(root,'out','klang-'+name+'.wav'),b);werte.push([name,Math.sqrt(e/n/1.75)/32767,p/32767])}
  ok('Klang ist hörbar und übersteuert nicht',werte.every(([,e,p])=>e>.004&&p<.95),werte.map(([n,e,p])=>`${n} ${(20*Math.log10(e)).toFixed(0)}/${(20*Math.log10(p)).toFixed(0)} dB`).join(', '))
}
// Feet must stand still while they carry weight: speed of the lowest foot points compared with the walking speed, on a level place.
async function feet(page){
  const r=await page.evaluate(async()=>{
    const l=window.leben,w=l.w,out={},d=new l.Vector3(...w.erde.p.fabrik),ort=new l.Ort(w.erde,d);ort.height=()=>10;w.engine.stopRenderLoop()
    for(const[kind,clip]of[['figur_a','Gehen'],['figur_a','Laufen']]){
      const a=await w.leben.dazu({kind,clip,x:0,z:0,heading:.7,walk:true},ort),v=clip==='Laufen'?a.info.run:clip==='Springen'?a.info.leap:a.info.speed,feet=a.root.getChildTransformNodes(false).filter(n=>/_3$/.test(n.name)),d=1/120,slip=[]
      const wege=feet.map(()=>[]);for(let t=0;t<a.info.clips[clip]*2;t+=d){a.update(t);for(const[i,f]of feet.entries()){const c=[];for(let n=f;n;n=n.parent)c.unshift(n);c.forEach(q=>q.computeWorldMatrix(true));const p=f.getAbsolutePosition(),q=ort.local(p.normalizeToNew());wege[i].push([q[0],p.length(),q[1]])}}
      for(const p of wege){const lo=Math.min(...p.map(q=>q[1])),hi=Math.max(...p.map(q=>q[1]));for(let i=1;i<p.length;i++)if(p[i][1]<lo+.04*(hi-lo)&&p[i-1][1]<lo+.04*(hi-lo))slip.push(Math.hypot(p[i][0]-p[i-1][0],p[i][2]-p[i-1][2])/d/v)}
      let nah=9;for(let i=0;i<feet.length;i++)for(let j=0;j<i;j++){const e=wege[i].map((p,t)=>Math.hypot(p[0]-wege[j][t][0],p[2]-wege[j][t][2]));nah=Math.min(nah,Math.min(...e)/(e.reduce((x,y)=>x+y)/e.length))}
      slip.sort((x,y)=>x-y);out[kind+' '+clip]=[feet.length,+slip[slip.length>>1]?.toFixed(2),nah]}
    // Animals without legs in their real way of moving, on level ground: what touches the ground stands still.  Hoop: the lowest point of the rim while it rolls.  Coil: every ring that lies.  Needle walker: the lower ends of its legs.  Book of ice: the outer edge of the page that stands.
    for(const kind of['reifling','stapfer','nordling','blaetterer']){const H=await w.leben.herde(w.erde.p.herden.find(q=>q.kind===kind&&!q.weg)),a=H.list[0],d=1/120,rutsch=[],V=l.Vector3,R=w.erde.R;let weg=0,alt=null,ort0=null;H.ort.height=()=>10;a.s=-1;w.phi=w.him.winkel(H.ort.c,11)   // by day: at night they rest
      const punkte=t=>{a.update(t);if(kind==='reifling'){const b=a.teile.Reif.b,q=[];for(let k=0;k<72;k++){const c=Math.cos(k*Math.PI/36)*.9,s=Math.sin(k*Math.PI/36)*.9;q.push([b[4]*c+b[8]*s+b[12],b[5]*c+b[9]*s+b[13],b[6]*c+b[10]*s+b[14]])}return q}
        if(kind==='nordling'||kind==='blaetterer'){const b=a.teile[kind==='nordling'?'Unter':'Seite'].b,h=kind==='nordling'?-.63:1.62,q=[];for(let k=0;k<(kind==='nordling'?4:11);k++)q.push([12,13,14].map((o,j)=>b[k*16+o]+b[k*16+4+j]*h));return q}
        const q=[];for(let k=0;k<20;k++){const[b,o]=a.M[k]??a.M[0];q.push([b[o+12],b[o+13],b[o+14]])}return q}
      for(let t=20;t<50;t+=d){const q=punkte(t),r=a.list[0].a.root.position.clone(),lo=Math.min(...q.map(p=>Math.hypot(...p)));if(alt){for(const[k,p]of q.entries()){const y=Math.hypot(...p);if(kind==='reifling'?y<lo+.0005&&V.Distance(r,ort0)/d>2:y<R+10+({nordling:.035,blaetterer:.02}[kind]??.05))rutsch.push(Math.hypot(p[0]-alt[k][0],p[1]-alt[k][1],p[2]-alt[k][2])/d)}weg+=V.Distance(r,ort0)}alt=q;ort0=r}
      rutsch.sort((x,y)=>x-y);const v=rutsch[rutsch.length*.9|0]??9;out[kind+' Bodenkontakt']=[weg>4?1:0,v/(kind==='reifling'?3.5:1),1,`${weg.toFixed(1)} m in 30 s, am Boden höchstens ${v.toFixed(2)} m/s`];w.leben.los(H)}
    w.leben.leer();return out})
  for(const[k,[n,s,nah,text]]of Object.entries(r)){ok('Füße '+k,n&&s<.2,text??`${n} Füße, Rutschen ${s}`);if(!text&&!/^figur/.test(k)&&!/Springen/.test(k))ok('Abstand '+k,nah>.5,`Nachbarfüße kommen sich höchstens auf ${Math.round(100*nah)} % ihres mittleren Abstands nahe`)}
}
// Two minutes of every herd: animals stay on the ground or in their element, and never jump.
async function animals(page,teil,teile){
  const r=await page.evaluate(async([teil,teile])=>{
    const w=window.leben.w,L=w.leben,out=[],zahl={};w.engine.stopRenderLoop()
    for(const[n,h]of w.erde.p.herden.entries()){if(n%teile!==teil||h.weg)continue
      const H=await L.herde(h),alle=H.list.flatMap(a=>a.list?a.list.map(q=>q.a):[a]);let schlecht=null;zahl[h.kind]=(zahl[h.kind]??0)+alle.length
      for(const a of H.list)a.update(0);for(const a of alle)a.pose=()=>{}   // the poses were tried once, now only the ways
      const nass=/^(nadel|tiefen)/.test(h.kind),luft=/^(straehne|ringauge|angler)/.test(h.kind),schwebt=/^(spanschwarm|kettling|kreisel|bogenreiter)$/.test(h.kind),frei=nass||luft||schwebt,flach={stapfer:-.7}[h.kind]??-.12,sprung=h.kind==='bogenreiter'?4.2:3.2,letzte=new Map()
      for(let t=0;t<120&&!schlecht;t+=.2){for(const a of H.list)a.update(t);for(const[i,a]of alle.entries()){
        const p=a.root.position,y=frei&&a.lokal?a.lokal[1]:p.length()-w.erde.R,b=w.erde.height(p.normalizeToNew()),f=letzte.get(i),wo=` ${i} bei ${t.toFixed(1)} s: ${y.toFixed(1)} über Boden ${b.toFixed(1)}`
        if(!Number.isFinite(y))schlecht='kein Ort'+wo;else if(frei?y<b+(h.kind==='bogenreiter'?-.6:schwebt?.05:luft?1.5:.15):Math.abs(y-b)>.75*Math.max(1,a.scale))schlecht=(y<b?'im Boden':'schwebt')+wo;else if(nass&&y>-.2)schlecht='über dem Wasser'+wo;else if(!nass&&!luft&&h.kind!=='spanschwarm'&&b<flach)schlecht='im Wasser'+wo;else if(f&&Math.hypot(p.x-f.x,p.y-f.y,p.z-f.z)>sprung)schlecht='springt im Weg'+wo
        letzte.set(i,p.clone())}}
      if(schlecht)out.push(`${h.kind} ${w.erde.p.herden.filter(q=>q.kind===h.kind).indexOf(h)}: ${schlecht}`);L.los(H)}
    return{out,zahl}},[teil,teile])
  return r
}
// The belt of mountains: free of the land all the way round; the small ones can be boarded from the ridge and carry the player along; the belt stands still in the eclipse.
async function gurt(page){
  const r=await page.evaluate(async()=>{const l=window.leben,w=l.w,R=w.erde.R,V=l.Vector3,D=w.dinge,E=w.erde,S=E.p.steg,S0=E.p.schwebe;w.engine.stopRenderLoop();const u=new V();let eng=1e9;const mag=l.MAG
    for(const[n,b]of S0.entries()){const s=b.s,tief=[0,58,38,74][b.m]*s,c=new V(...b.d);if(n>=S0.length-7&&n>S0.length-7)continue;for(let a=0;a<2*Math.PI;a+=.004){const q=l.Quaternion.RotationAxis(mag,a);c.rotateByQuaternionToRef(q,u);eng=Math.min(eng,b.y-tief-E.height(u))}}
    // no pane of ice stands so high that a mountain would run into it
    const Bm=S0.map(b=>[Math.asin(V.Dot(new V(...b.d),mag)),b.y-[0,58,38,74][b.m]*b.s,24*b.s]);let platte=1e9;for(let c=0;c<D.mitten.length;c++){if(!D.vor.scheibe1||D.vor.scheibe1.n[c+1]===D.vor.scheibe1.n[c])continue;const z=D.zelle('scheibe1',c),M=z.mats;for(let o=0;o<M.length;o+=16){const p=new V(M[o+12]+M[o+4]*17.5,M[o+13]+M[o+5]*17.5,M[o+14]+M[o+6]*17.5),y=p.length()-R,m=Math.asin(V.Dot(p.normalizeToNew(),mag));for(const[q,h,r]of Bm)if(Math.abs(q-m)*R<r)platte=Math.min(platte,h-y)}}
    // walks from the ridge over the edge at the moment the small mountain is there
    const da=S.ankunft;let stufe=0,auf=false;D.dreheGurt(da);const k=new V(...S.kante),z=new V(...S.ziel);let y=0,wege=[];const quer=V.Cross(mag,k).normalize();for(let j=-10;j<=10;j++){let y1=E.height(k),st=0;const zug=[];for(let i=0;i<=80;i++){V.LerpToRef(k,z,i/80,u);u.addInPlace(quer.scale(j*.5/R)).normalize();const p=u.scale(R+y1+1.75),h=E.floor(p);st=Math.max(st,Math.abs(h-y1));y1=h;zug.push(+h.toFixed(1))}wege.push([st,E.auf,y1,zug,j])}wege.sort((a,b)=>b[1]-a[1]||a[0]-b[0]);[stufe,auf,y]=wege[0];z.addInPlace(quer.scale(wege[0][4]*.5/R)).normalize()
    w.setze({d:z.clone(),y:y+1.75,kurs:0,nick:0});w.modus='gehen';w.festerPuls=false;w.wG=da;w.tG=100;w.him.finst=0;w.v=0;w.lauf=new V();const p0=w.pos.clone();let oben=true;for(let i=1;i<=1200;i++){w.gurt(100+i/60);w.bewege(1/60,()=>0);oben&&=E.auf}
    const weit=V.Distance(p0,w.pos),fuss=w.pos.length()-R-1.75;w.him.finst=1;const vor=w.wG;w.gurt(130);w.gurt(130.5);return{eng,platte,stufe,auf,oben,weit,fuss,zug:wege[0][3].filter((_,i)=>i%4===0).join(' '),steht:w.wG===vor}})
  ok('Gürtel frei über dem Land',r.eng>2,`engste Stelle ${r.eng.toFixed(1)} m`);ok('Eisplatten bleiben unter den Bergen',r.platte>1,`engste Stelle ${r.platte.toFixed(1)} m`);ok('Vom Steg auf den kleinen Berg',r.auf&&r.stufe<1.1,`höchste Stufe ${r.stufe.toFixed(2)} m, Höhen ${r.zug}`)
  ok('Der Berg nimmt den Spieler mit',r.oben&&r.weit>30,`${r.weit.toFixed(0)} m in 20 s, Füße auf ${r.fuss.toFixed(1)} m`);ok('Der Gürtel steht in der Finsternis',r.steht)
  // the filings that rise from the ground: often, but not all the time, always on dry ground, never in a herd, and they go again
  const e=await page.evaluate(async()=>{const{w,Vector3:V}=window.leben,b=w.bluete,o={da:0,alle:0,lose:0,tier:0,an:0,mal:0};for(const r of window.leben.REISE.slice(0,10)){await window.leben.shot({lat:r[2],lon:r[3],kurs:r[4],stunde:r[6],nick:0,frames:1});b.platz=0
    const sah=new Set();for(let t=0;t<560;t+=9){b.update(t);for(const q of b.b)if(!sah.has(q.n)){sah.add(q.n);o.alle++;if(q.da){o.da++;const d=q.ort.normalizeToNew();if(Math.abs(q.ort.length()-w.erde.R-w.erde.height(d))>.05||w.erde.height(d)<.3)o.lose++;for(const H of w.leben.aktiv.values())for(const a of H?.list??[])if(a.lokal&&V.Distance(H.ort.point(...a.lokal),q.ort)<7)o.tier++}}}
    for(let t=0;t<54;t+=2){b.update(t);o.mal++;if(b.b.some(q=>q.m.isEnabled()))o.an++}}return o})
  ok('Eisenblüten steigen auf festem Boden und nicht in Herden',e.da>40&&e.da<e.alle*.6&&!e.lose&&!e.tier&&e.an<e.mal,`${e.da} von ${e.alle} Gelegenheiten, zu ${(e.an/e.mal*100).toFixed(0)} % der Zeit ist eine zu sehen`)
}
// The shaft at the magnetic north pole: whoever walks over its lip sinks to the hollow around the heart without touching the wall, hangs there, and the field carries him up again.
async function schlund(page){
  const r=await page.evaluate(()=>{const{w,Vector3:V}=window.leben,E=w.erde,R=E.R,M=new V(...w.schlund.achse),quer=p=>{const h=V.Dot(p,M);return[h-R,Math.sqrt(Math.max(0,p.lengthSquared()-h*h))]},d=M.clone();const seit=V.Cross(M,new V(0,1,0)).normalize(),zu=V.Cross(seit,M).normalize()
    w.setze({d:M.scale(R).add(zu.scale(24)).normalize(),hoehe:1.75,kurs:0,nick:0});w.modus='gehen';w.v=0;w.lauf=new V();const start=w.pos.length()-R,fwd=()=>{const u=w.pos.normalizeToNew(),f=M.scale(R).subtract(w.pos);f.subtractInPlace(u.scale(V.Dot(f,u)));w.fwd=f.length()>.5?f.normalize():V.Cross(u,seit).normalize()}
    let tief=0,wand=9;const lauf=(s,...taste)=>{for(let i=0;i<s*60;i++){fwd();w.bewege(1/60,(...k)=>k.some(x=>taste.includes(x))?1:0);const[h,q]=quer(w.pos);tief=Math.min(tief,h);if(h<0&&h>-500)wand=Math.min(wand,E.rohr(h-5)-q)}}
    lauf(6,'KeyW');lauf(50);const unten=quer(w.pos)[0];lauf(4,'KeyS');lauf(45,'Space');lauf(9,'Space','KeyS');lauf(4);const[oben,weg]=quer(w.pos);return{start,tief,unten,oben,weg,wand}})
  ok('Der Schacht führt bis vor das Herz und wieder hinauf',r.start>5&&r.unten<-500&&r.unten>-580&&r.oben>5&&r.weg>22&&r.wand>0,`Start ${r.start.toFixed(1)} m, unten ${r.unten.toFixed(0)} m, danach ${r.oben.toFixed(1)} m hoch und ${r.weg.toFixed(0)} m neben der Achse, Abstand zur Wand mindestens ${r.wand.toFixed(1)} m`)
}
// No stone may show its underside: the ground at its rim has to lie above its lower edge.
async function steine(page){
  const r=await page.evaluate(async()=>{const w=window.leben.w,D=w.dinge,R=w.erde.R,out={},d=new window.leben.Vector3();let zahl=0
    for(const name of Object.keys(D.vor).filter(k=>/^(fels|basalt|karst|obsidian|pilzfels|raucher|riffblock|sinter|eiszacken|kristall[12]|rippe|spangrat)/.test(k)&&k!=='fels_bogen'&&k!=='fels_wand')){
      const q=await D.art(name),m=q.stufen[0][0],pos=m.getVerticesData('position');let lo=1e9;for(let i=1;i<pos.length;i+=3)lo=Math.min(lo,pos[i]);const hi=Math.max(...m.getBoundingInfo().maximum.asArray());let rand=0;for(let i=0;i<pos.length;i+=3)if(pos[i+1]<lo+.12*(hi-lo))rand=Math.max(rand,Math.hypot(pos[i],pos[i+2]))
      let n=0,bad=0,schlimm=0;for(let c=0;c<D.mitten.length;c+=7){if(D.vor[name].n[c+1]===D.vor[name].n[c])continue;const z=D.zelle(name,c)
        for(let i=0;i<z.n;i++){const M=z.mats.subarray(i*16,i*16+16),s=Math.hypot(M[4],M[5],M[6]);if(s<.01)continue;n++;let frei=0
          for(let a=0;a<8;a++){const x=Math.cos(a*.785)*rand*.8,y=lo+.02*(hi-lo),q=Math.sin(a*.785)*rand*.8;d.set(M[0]*x+M[4]*y+M[8]*q+M[12],M[1]*x+M[5]*y+M[9]*q+M[13],M[2]*x+M[6]*y+M[10]*q+M[14]);const l=d.length();frei=Math.max(frei,l-R-w.erde.height(d.scaleInPlace(1/l)))}
          if(frei>.12){bad++;schlimm=Math.max(schlimm,frei)}}}
      zahl+=n;out[name]=[n,bad,+schlimm.toFixed(2)]}
    return{out,zahl}})
  for(const[k,[n,bad,s]]of Object.entries(r.out))ok('Steine '+k,bad<=n*.01,`${n} geprüft, ${bad} mit freier Unterseite${bad?', höchstens '+s+' m':''}`)
}
// No plant may hang in the air: the lowest part of its model has to reach the ground on every side.
async function wuchs(page){
  const r=await page.evaluate(async()=>{const w=window.leben.w,D=w.dinge,R=w.erde.R,out={},d=new window.leben.Vector3()
    for(const name of Object.keys(D.vor)){const q=await D.art(name);if(q.fels||!q.stufen[0].length||q.werte[2]>0||name.startsWith('wismut'))continue   // these hover on purpose
      let lo=1e9,hi=-1e9;const P=q.stufen[0].map(m=>m.getVerticesData('position'));for(const p of P)for(let i=1;i<p.length;i+=3){lo=Math.min(lo,p[i]);hi=Math.max(hi,p[i])}
      const F=[];for(const p of P)for(let i=0;i<p.length;i+=3)if(p[i+1]<lo+.025*(hi-lo))F.push([p[i],p[i+1],p[i+2]]);const rand=Array.from({length:8},(_,k)=>F.reduce((a,b)=>b[0]*Math.cos(k*.785)+b[2]*Math.sin(k*.785)>a[0]*Math.cos(k*.785)+a[2]*Math.sin(k*.785)?b:a))
      let n=0,bad=0,schlimm=0;for(let c=0;c<D.mitten.length;c+=7){if(D.vor[name].n[c+1]===D.vor[name].n[c])continue;const z=D.zelle(name,c)
        for(let i=0;i<z.n;i++){const M=z.mats.subarray(i*16,i*16+16),s=Math.hypot(M[4],M[5],M[6]);if(s<.01)continue;n++;let frei=-9
          for(const[x,y,q]of rand){d.set(M[0]*x+M[4]*y+M[8]*q+M[12],M[1]*x+M[5]*y+M[9]*q+M[13],M[2]*x+M[6]*y+M[10]*q+M[14]);const l=d.length();frei=Math.max(frei,l-R-w.erde.height(d.scaleInPlace(1/l)))}
          if(frei>.06){bad++;schlimm=Math.max(schlimm,frei)}}}
      if(n)out[name]=[n,bad,+schlimm.toFixed(2),Math.max(...rand.map(p=>Math.hypot(p[0],p[2])))]}
    return out})
  for(const[k,[n,bad,s,fuss]]of Object.entries(r))ok('Wuchs '+k,bad<=n*.01,`Fuß ${fuss.toFixed(2)} m, ${n} geprüft, ${bad} mit Luft unter dem Fuß${bad?', höchstens '+s+' m':''}`)
}
const server=createServer(async(req,res)=>{
  const path=decodeURIComponent(new URL(req.url,'http://x').pathname),end=(c,t,b)=>{res.writeHead(c,{'Content-Type':t,'Cache-Control':'no-cache'});res.end(b)}
  try{
    if(path==='/')return end(200,TYPES['.html'],await readFile(join(root,'szene.html')))
    if(path==='/scene.js')return end(200,TYPES['.js'],bundle.outputFiles[0].contents)
    const[,dir,...rest]=path.split('/'),base=DIRS[dir],file=base&&normalize(join(base,...rest))
    if(!file||!file.startsWith(base+sep))return end(404,'text/plain','')
    end(200,TYPES[extname(file)]??'application/octet-stream',await readFile(file))
  }catch{end(404,'text/plain','')}
})
await new Promise((ok,no)=>server.once('error',no).listen(0,'127.0.0.1',ok))
const url=`http://127.0.0.1:${server.address().port}/`,[mode,...want]=process.argv.slice(2)
if(mode==='server')console.log(url)
else if(!mode){
  // An ordinary browser draws on the slow graphics chip of the processor and cannot be told otherwise by a page.  A window with a profile of its own takes the flag for the fast card even while the browser is running.
  const E=process.env,exe=[E['ProgramFiles(x86)'],E.ProgramFiles,E.LOCALAPPDATA].filter(Boolean).flatMap(p=>[join(p,'Microsoft/Edge/Application/msedge.exe'),join(p,'Google/Chrome/Application/chrome.exe')]).find(existsSync)
  console.log(url,'\nFenster offen lassen, solange die Landschaft gebraucht wird. Beenden mit Strg+C.')
  if(exe)spawn(exe,['--app='+url,'--user-data-dir='+join(root,'out','fenster'),...SCHNELL,'--start-maximized','--no-first-run','--no-default-browser-check'],{stdio:'ignore'})
  else{console.log('Weder Edge noch Chrome gefunden: Im normalen Browser kann es ruckeln.');spawn('cmd',['/c','start','',url],{stdio:'ignore'})}}
else{
  const {chromium}=need('@playwright/test'),clips=mode==='clips',check=mode==='pruefen',probe=mode==='probe',gang=mode==='gang'
  const list=check||gang?[]:JSON.parse(await readFile(process.env.LISTE??join(root,clips?'clips.json':probe?'probe.json':'bilder.json'),'utf8')).filter((s,_,l)=>!want.length||want.some(w=>l.some(q=>q.id===w)?s.id===w:s.id.includes(w)))
  const out=process.env.ZIEL??join(root,probe?'out':'abnahme');   // LISTE=<file.json> ZIEL=<folder> takes other views into another folderawait mkdir(out,{recursive:true})
  const browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-background-networking',...SCHNELL]})
  let bad=0
  const bps=+(process.env.BPS??30)                            // pictures per second of the films; BPS=4 STREIFEN=1 gives a quick look, four stills per film in out/
  try{
    const page=await browser.newPage({viewport:clips||probe?{width:1280,height:720}:{width:1920,height:1080}});let errors=[]
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    if(probe)page.on('console',m=>{if(m.type()==='log'&&m.text().startsWith('#')||m.type()==='error')console.log(m.text().slice(0,900))});page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'||probe&&m.type()==='warning'&&!/fehlt|GPU stall/.test(m.text()))errors.push(m.text().slice(0,600))})
    await page.goto(check?url:url+'?fest=1')
    await page.waitForFunction(()=>window.leben||window.lebenFehler,null,{timeout:120000})
    const f=await page.evaluate(()=>window.lebenFehler);if(f)throw new Error(f+'\n'+errors.join('\n'))
    if(check){
      // Five pages side by side do what only counts; what depends on speed has the computer to itself afterwards, each part in a page of its own (a second world in one page is slower than the first).
      const seite=async(w=1920,h=1080,mehr='')=>{const p=await browser.newPage({viewport:{width:w,height:h}});p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});p.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load'))errors.push(m.text().slice(0,600))});await p.goto(url+mehr);await p.waitForFunction(()=>window.leben||window.lebenFehler,null,{timeout:120000});return p}
      const TEILE={fuesse:async p=>{await nadeln(p);await feet(p)},steine,wuchs,gurt,klang,schlund,hart},ZEIT={tasten:controls,fluss,orte:p=>orte(p,errors)},will=n=>!want.length||want.includes(n);await page.close()
      const zahl={},falsch=[],tiere=i=>async p=>{const r=await animals(p,i,2);falsch.push(...r.out);for(const k in r.zahl)zahl[k]=(zahl[k]??0)+r.zahl[k]}
      const spuren=[...[['steine','gurt','klang','schlund'],['fuesse','wuchs']].map(l=>l.filter(will).map(n=>TEILE[n])),will('tiere')?[tiere(0)]:[],will('tiere')?[tiere(1)]:[],will('hart')?[hart]:[]].filter(l=>l.length)
      await Promise.all(spuren.map(async l=>{const p=await seite(640,360,'?fest=1');for(const f of l)await f(p);await p.close()}))
      for(const k in zahl){const l=falsch.filter(q=>q.startsWith(k+' '));ok('Tiere '+k,!l.length,`${zahl[k]} Tiere${l.length?', '+l.length+' Herden falsch: '+l.slice(0,3).join(' | '):''}`)}
      for(const n in ZEIT)if(will(n)){const p=await seite();await ZEIT[n](p);await p.close()}
      ok('Keine Fehlermeldung im Browser',!errors.length,[...new Set(errors)].slice(0,3).join(' | '))}
    if(gang){const[was,...mehr]=want,orte=JSON.parse(await readFile(join(root,'bilder.json'),'utf8')),ort=orte.find(q=>q.id===was),jobs=ort?[[mehr[1]?{...ort,t:+mehr[1]}:ort,+mehr[0]||6]]:(mehr.length?mehr:[undefined]).map(c=>[was,c])
      for(const[a,b]of jobs){const r=await page.evaluate(([a,b])=>window.leben.gang(a,b),[a,b]),ziel=join(root,'out',`gang-${was}${r.clip?'-'+r.clip:''}.jpg`);await writeFile(ziel,Buffer.from(r.bild,'base64'));console.log(ziel,r.dauer.toFixed(2)+' s',errors.length?'FEHLER '+[...new Set(errors)].slice(0,3).join(' | '):'')}}
    for(const s of list){
      const t0=Date.now();await page.evaluate(s=>window.leben.shot(s),s)
      if(clips){
        const ff=join(process.env.LOCALAPPDATA,'ms-playwright'),exe=join(ff,(await readdir(ff)).find(d=>d.startsWith('ffmpeg')),'ffmpeg-win64.exe')
        const p=spawn(exe,['-y','-loglevel','error','-f','image2pipe','-c:v','mjpeg','-r',String(bps),'-i','pipe:0','-c:v','libvpx','-b:v','6M','-crf','8','-qmin','4','-qmax','32','-deadline','good','-cpu-used','2','-threads','8',join(out,s.id+'.webm')],{stdio:['pipe','inherit','inherit']})
        for(let i=0;i<s.dauer*bps;i++){
          const b=await page.evaluate(async([t,s,k,bps])=>{await window.leben.frame(t,1/bps,s,k);return document.querySelector('canvas').toDataURL('image/jpeg',.93).slice(23)},[(s.t??6)+i/bps,s,i/(s.dauer*bps-1),bps])
          const n=Math.round(s.dauer*bps),bild=Buffer.from(b,'base64');if(i===n>>1)await writeFile(join(out,s.id+'.jpg'),bild);if(process.env.STREIFEN&&i%(n/4|0)===0)await writeFile(join(root,'out',`${s.id}-${i/(n/4|0)}.jpg`),bild)
          if(!p.stdin.write(bild))await new Promise(r=>p.stdin.once('drain',r))
        }
        p.stdin.end();await new Promise((ok,no)=>p.on('close',c=>c?no(new Error('ffmpeg '+c)):ok()))
      }else await page.locator('canvas').screenshot({path:join(out,s.id+'.jpg'),type:'jpeg',quality:90})
      const ms=want.includes('tempo')||s.tempo?await page.evaluate(()=>window.leben.speed()):null
      if(want.includes('teuer'))console.log((await page.evaluate(()=>{const{w,speed}=window.leben,G={},T={},t0=speed(150);   // which kind costs how much here
        for(const m of w.scene.meshes)if(m.isEnabled()&&m.getTotalVertices()){const k=m.name.replace(/[_\d].*$/,'').slice(0,14);(G[k]??=[]).push(m);T[k]=(T[k]??0)+m.getTotalIndices()/3*(m.thinInstanceCount||1)}
        for(const[k,q]of Object.entries(w.dinge.arten)){const L=(q.stufen??q.fertig?.stufen??[]).flat().filter(m=>m.isEnabled());if(L.length){for(const l of Object.values(G))for(const m of L){const i=l.indexOf(m);if(i>=0)l.splice(i,1)}G['* '+k]=L;T['* '+k]=L.reduce((n,m)=>n+m.getTotalIndices()/3*m.thinInstanceCount,0)}}
        const out=[];for(const[k,l]of Object.entries(G)){if(!l.length)continue;l.forEach(m=>m.isVisible=false);const d=t0-speed(60,5);l.forEach(m=>m.isVisible=true);out.push([d,k,T[k]])}
        const a=performance.now();for(let i=0;i<100;i++){w.tick(w.t+.016);w.licht()}const re=(performance.now()-a)/100,b=performance.now();for(let i=0;i<40;i++)w.scene.render();const ze=(performance.now()-b)/40;
        const M={};for(const H of w.leben.aktiv.values())if(H){const c=performance.now();for(let i=0;i<200;i++)for(const l of H.list)l.update(w.t+i*.016);const q=M[H.h.kind]??=[0,0];q[0]+=(performance.now()-c)/200;q[1]++}   // what the animals cost the processor
        out.push(...Object.entries(M).map(([k,[z,n]])=>[z,`Prozessor ${n} Herden ${k}`,0]));
        return `alles ${t0.toFixed(1)} ms, davon Prozessor ${re.toFixed(1)} ms Bewegung und ${ze.toFixed(1)} ms Zeichenbefehle\n`+out.sort((a,b)=>b[0]-a[0]).slice(0,14).map(([d,k,t])=>`${d.toFixed(2)} ms  ${k}  ${(t/1000).toFixed(0)}k`).join('\n')})))
      console.log(s.id,((Date.now()-t0)/1000).toFixed(1)+' s',ms?ms.toFixed(1)+' ms je Bild':'',errors.length?'FEHLER '+[...new Set(errors)].sort((a,b)=>/ERROR:|Offending/.test(b)-/ERROR:|Offending/.test(a)).slice(0,3).join(' | '):'');bad+=errors.length;errors=[]
    }
  }finally{await browser.close();server.close()}
  if(bad)process.exitCode=1
}
