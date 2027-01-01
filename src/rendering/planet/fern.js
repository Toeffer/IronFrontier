// The far picture of a planet as an array texture: layers 0-5 colour (alpha: water), 6-11 direction of the ground
import { RawTexture2DArray } from '@babylonjs/core/Materials/Textures/rawTexture2DArray'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Constants } from '@babylonjs/core/Engines/constants'
import {ORT} from './system.js'
export async function fernbilder(scene){
  const n=1024,all=new Uint8Array(n*n*4*12),c=new OffscreenCanvas(3*n,2*n),g=c.getContext('2d',{willReadFrequently:true}),lies=async k=>{const r=await fetch(`${ORT}fern_${k}.jpg`);if(!r.ok)throw new Error('fern_'+k);g.drawImage(await createImageBitmap(await r.blob(),{colorSpaceConversion:'none'}),0,0)}
  const seiten=(o,f)=>{for(let i=0;i<6;i++)f(g.getImageData(i%3*n,(i/3|0)*n,n,n).data,(o+i)*n*n*4)}
  await lies('farbe');seiten(0,(d,o)=>all.set(d,o));await lies('wasser');seiten(0,(d,o)=>{for(let i=0;i<d.length;i+=4)all[o+i+3]=d[i]});await lies('relief');seiten(6,(d,o)=>all.set(d,o))
  const t=new RawTexture2DArray(all,n,n,12,Constants.TEXTUREFORMAT_RGBA,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);t.anisotropicFilteringLevel=8;t.wrapU=t.wrapV=Texture.CLAMP_ADDRESSMODE;return t
}
