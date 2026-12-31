// node gleichmass.mjs [part of id …]  -> how much does the motion of a view repeat itself?  WELT=<folder> measures another state of the code, BILD=<folder> draws where (red = repeats).  LISTE=clips2.json: the second planet.
// 60 seconds at 5 pictures per second, 160 x 90 blocks.  For every block that moves: the highest peak of its autocorrelation between 1.6 and 25 seconds, 1 = a loop, 0 = never the same twice.
import {spawn} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
const root=dirname(fileURLToPath(import.meta.url)),{chromium}=createRequire(join(root,'..','..','babylon','package.json'))('@playwright/test'),want=process.argv.slice(2),BPS=5,DAUER=+(process.env.DAUER??60)
const ORTE=JSON.parse(readFileSync(join(root,process.env.LISTE??'clips.json'),'utf8')).filter(s=>want.length?want.some(w=>s.id==='clip-'+w||s.id==='clip-p2-'+w):/^clip-(brandung|wasserfall|wind|wald|fluss|bluete|reifling|riff)$/.test(s.id)).map(({bis,spiel,maus,...s})=>s)
const srv=spawn(process.execPath,[join(root,'serve.mjs'),'server'],{stdio:['ignore','pipe','inherit'],env:process.env}),url=await new Promise((ok,no)=>{let t='';srv.stdout.on('data',d=>{const m=/http:\S+/.exec(t+=d);if(m)ok(m[0])});srv.once('exit',()=>no(Error(t)))})
const b=await chromium.launch({channel:'msedge',headless:true,args:['--force_high_performance_gpu','--ignore-gpu-blocklist','--use-angle=d3d11']})
try{const p=await b.newPage({viewport:{width:480,height:270}});p.on('pageerror',e=>console.log('FEHLER',e.message));p.on('console',m=>{const t=m.text();if(/ERROR:/.test(t))console.log('FEHLER',t.match(/ERROR:[^\n]*/g).slice(0,3).join(' | '))})
  await p.goto(url+(ORTE[0].planet===2?'?planet=2&fest=1':'?fest=1'));await p.waitForFunction(()=>window.leben||window.lebenFehler,null,{timeout:180000})
  for(const s of ORTE){const r=await p.evaluate(async({s,BPS,DAUER,BILD})=>{await window.leben.shot(s);const c=new OffscreenCanvas(160,90),g=c.getContext('2d',{willReadFrequently:true}),n=DAUER*BPS,W=160*90,F=new Float32Array(n*W),q=document.querySelector('canvas')
      for(let i=0;i<n;i++){await window.leben.frame((s.t??6)+i/BPS,1/BPS,s,0);g.drawImage(q,0,0,160,90);const d=g.getImageData(0,0,160,90).data;for(let k=0;k<W;k++)F[i*W+k]=d[k*4]*.3+d[k*4+1]*.6+d[k*4+2]*.1}
      const A=[],H=new ImageData(160,90);for(let k=0;k<W;k++){H.data[k*4+2]=F[k]/2;H.data[k*4+3]=255;let m=0;for(let i=0;i<n;i++)m+=F[i*W+k];m/=n;const x=new Float32Array(n);let v=0;for(let i=0;i<n;i++){x[i]=F[i*W+k]-m;v+=x[i]*x[i]}if(v/n<16)continue
        const ac=l=>{let a=0,b=0,c=0;for(let i=0;i+l<n;i++){a+=x[i]*x[i+l];b+=x[i]*x[i];c+=x[i+l]*x[i+l]}return a/Math.sqrt(b*c+1e-9)};let tal=1,best=0,bl=0;for(let l=1;l<=25*BPS&&l<n*.6;l++){const a=ac(l);tal=Math.min(tal,a);if(l>=8&&a-Math.max(tal,0)>best){best=a-Math.max(tal,0);bl=l}}A.push([best,bl/BPS]);const o=k*4;H.data[o]=best*255;H.data[o+1]=bl*2;H.data[o+3]=255}   // a peak only counts from the valley before it
      A.sort((a,b)=>a[0]-b[0]);const h={};for(const[a,l]of A)if(a>.35){const z=l.toFixed(0);h[z]=(h[z]??0)+1}const z=[];if(BILD){g.putImageData(H,0,0);z.push(...new Uint8Array(await(await c.convertToBlob({type:'image/png'})).arrayBuffer()))}return{z,n:A.length,mitte:A[A.length>>1]?.[0]??0,oben:A[Math.floor(A.length*.9)]?.[0]??0,anteil:A.filter(a=>a[0]>.5).length/Math.max(1,A.length),takt:Object.entries(h).sort((a,b)=>b[1]-a[1])[0]?.[0]??'-'}},{s,BPS,DAUER,BILD:!!process.env.BILD});if(r.z.length)writeFileSync(join(process.env.BILD,s.id+'.png'),Buffer.from(r.z))
    console.log(s.id.slice(5).padEnd(14),'Wiederholung Mitte',r.mitte.toFixed(2),' oberes Zehntel',r.oben.toFixed(2),' Anteil über 0,5:',(r.anteil*100).toFixed(0)+' %',' häufigster Takt',r.takt+' s',' Bildpunkte',r.n)}
}finally{await b.close();srv.kill()}
