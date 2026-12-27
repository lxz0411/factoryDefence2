import * as T from 'three'
import {random,clamp,X,Z,HOME,GRID as SIZE,DUNE_R as R,ORES} from '../game/data.js'

function texture(data,n,repeat=false){
  const t=new T.DataTexture(data,n,n,T.RGBAFormat)
  if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping
  t.magFilter=T.LinearFilter
  t.generateMipmaps=repeat
  t.minFilter=repeat?T.LinearMipmapLinearFilter:T.LinearFilter
  t.needsUpdate=true
  return t
}

export function geologyTexture(){
  const n=512,r=random(21417)
  const data=new Uint8Array(n*n*4)
  const values=new Float32Array(n*n)
  let amp=1,total=0
  for(let m=4;m<=n;m*=2){
    const layer=Float32Array.from({length:m*m},()=>r())
    for(let y=0;y<n;y++){
      const v=m*y/n,b=Math.floor(v)
      const t=(v-b)**2*(3-2*(v-b)),v0=b*m,v1=((b+1)%m)*m
      for(let x=0;x<n;x++){
        const u=m*x/n,a=Math.floor(u)
        const s=(u-a)**2*(3-2*(u-a)),u1=(a+1)%m
        const l=layer[a+v0]*(1-s)+layer[u1+v0]*s
        const h=layer[a+v1]*(1-s)+layer[u1+v1]*s
        values[x+y*n]+=(l*(1-t)+h*t)*amp
      }
    }
    total+=amp
    amp*=.8
  }
  // Alpha stores an eroded Voronoi edge mask for hairline fractures.
  const count=17
  const points=Array.from({length:count*count},()=>[r(),r()])
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const j=x+y*n
    const u=x*count/n,v=y*count/n,bx=Math.floor(u),by=Math.floor(v)
    let closest=3,second=3
    for(let b=by-1;b<=by+1;b++)for(let a=bx-1;a<=bx+1;a++){
      const pt=points[(a+count)%count+(b+count)%count*count]
      const d=(pt[0]+a-u)**2+(pt[1]+b-v)**2
      if(d<closest){second=closest;closest=d}
      else if(d<second)second=d
    }
    const c=values[j]/total
    const dx=values[(x+1)%n+y*n]-values[(x-1+n)%n+y*n]
    const dz=values[x+(y+1)%n*n]-values[x+(y-1+n)%n*n]
    data[j*4]=clamp((c-.5)*360+127,0,255)
    data[j*4+1]=clamp(dx*380+127,0,255)
    data[j*4+2]=clamp(dz*380+127,0,255)
    data[j*4+3]=clamp((Math.sqrt(second)-Math.sqrt(closest))*1160,0,255)
  }
  return texture(data,n,true)
}

// R: explored density, G: contact occlusion, B: acid basins, A: industrial foundation.
export function fieldTexture(game,existing){
  const s=10,n=SIZE*s
  const data=existing?.image.data||new Uint8Array(n*n*4)
  const w=new Float32Array(n*n)
  const o=new Float32Array(n*n).fill(1)
  const acid=new Float32Array(n*n)
  const pad=new Float32Array(n*n)
  function dab(arr,i,r,scale=1,shape='add'){
    const px=(X(i)+R+.5)*s,pz=(Z(i)+R+.5)*s,rad=r*s
    const z0=Math.max(0,Math.floor(pz-rad)),z1=Math.min(n,Math.ceil(pz+rad))
    const x0=Math.max(0,Math.floor(px-rad)),x1=Math.min(n,Math.ceil(px+rad))
    for(let z=z0;z<z1;z++) for(let x=x0;x<x1;x++){
      const d=((x+.5-px)**2+(z+.5-pz)**2)/(rad*rad)
      if(d>1)continue
      const j=x+z*n,k=(1-d)**2*scale
      if(shape==='add') arr[j]+=k
      else if(shape==='shade')arr[j]*=1-k
      else arr[j]=Math.max(arr[j],k)
    }
  }
  dab(o,HOME,2.74,.99,'shade')
  dab(pad,HOME,3.64,1.7,'max')
  for(let i=0;i<game.seen.length;i++) {
    if(!game.seen[i])continue
    dab(w,i,1.93,.264)
    const t=game.terrain[i]
    if(t==='pool')dab(acid,i,.972,1.4)
    if(t==='ridge'||t==='ruins'||t==='nest'||t==='cache'||ORES[t]){
      dab(o,i,1.32,.78,'shade')
    }
    if(t==='ruins'&&!game.desert)dab(pad,i,1.49,.8,'max')
  }
  for(const b of game.buildings.values()){
    dab(o,b.i,1.04,.857,'shade')
    dab(pad,b.i,1.46,1.04,'max')
  }
  for(let j=0;j<n*n;j++){
    data[4*j]=Math.min(255,w[j]*255)
    data[4*j+1]=Math.max(40,o[j]*255)
    data[4*j+2]=Math.min(255,acid[j]*255)
    data[4*j+3]=Math.min(255,pad[j]*255)
  }
  if(existing){existing.needsUpdate=true;return existing}
  return texture(data,n)
}

export function falloffTexture(smoke=false){
  const n=smoke?128:64,data=new Uint8Array(n*n*4)
  const r=random(3916)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const j=(x+y*n)*4,d=Math.hypot(x-.5*n,y-.5*n)/(.5*n)
    const v=smoke?Math.pow(Math.max(0,1-d*d),2)*(.89+.11*r()):Math.pow(Math.max(0,1-d),2.96)
    data[j]=data[j+1]=data[j+2]=255
    data[j+3]=v*255
  }
  return texture(data,n)
}
