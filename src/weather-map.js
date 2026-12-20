import * as T from 'three'
import {random} from './world.js'

// A tileable height field. Different frequencies describe broad damp areas,
// eroded edges, fine grit and hairline cracks. Shared by every village.
function weatherMap(){
  const n=512,r=random(936),data=new Uint8Array(n*n*4)
  const layers=[4,8,16,32,64,128,256].map(size=>{
    const grid=Float32Array.from({length:size*size},r)
    const get=(x,y)=>grid[(y%size)*size+x%size]
    return (u,v)=>{
      const a=u*size,b=v*size,x=Math.floor(a),y=Math.floor(b)
      const s=a-x,t=b-y,f=s*s*(3-2*s),g=t*t*(3-2*t)
      return (1-g)*(get(x,y)*(1-f)+get(x+1,y)*f)+g*(get(x,y+1)*(1-f)+get(x+1,y+1)*f)
    }
  })
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/n,v=y/n,i=4*(y*n+x)
    const [a,b,c,d,e,f,h]=layers.map(fn=>fn(u,v))
    data[i]=255*(a*.35+b*.23+c*.16+d*.1+e*.07+f*.05+h*.04)
    data[i+1]=255*(a*.2+c*.28+e*.26+h*.26)
    data[i+2]=255*(h*.3+f*.2+e*.19+r()*.31)
    data[i+3]=255*Math.min(1,Math.abs(a*.72+b*.18+d*.07+e*.03-.49)*90)
  }
  const tex=new T.DataTexture(data,n,n)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter
  tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true
  return tex
}
export const wear=weatherMap()
