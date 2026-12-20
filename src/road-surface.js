// Bake just the occupied tiles into the existing terrain masks. At each pixel
// all adjoining lanes contribute to ONE roadbed. No shoulder can overpaint a
// through road and no polygon ends with a hard cap inside another path.
import * as T from 'three'
import {linkRoads} from './road-junctions.js'
import {bocage,W,H,random,lane} from './world.js'

const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
const lerp=(a,b,t)=>a+(b-a)*t
const size=80,cols=W/size
const tones={gravel:189,earth:169,lane:177,cart:157,drive:153}
const gauge=width=>Math.min(width*.31,2.55+width*.11)

// Measure depressions on the finished mesh, including road cuts, crossroads
// and graded village approaches. A uniform slope has zero curvature.
export function roadBasins(plane){
  const p=plane.attributes.position,stride=plane.parameters.widthSegments+1
  const basin=new Uint8ClampedArray(p.count).fill(128)
  for(let k=stride;k<p.count-stride;k++){
    if(k%stride===0||k%stride===stride-1)continue
    const rim=(p.getZ(k-1)+p.getZ(k+1)+p.getZ(k-stride)+p.getZ(k+stride))*.25
    basin[k]=128+295*(rim-p.getZ(k))
  }
  plane.setAttribute('basin',new T.BufferAttribute(new Uint8Array(basin.buffer),1,true))
}

function occupiedTiles(paths){
  const tiles=new Map()
  for(const road of paths){
    const pad=road.width/2+8
    for(let i=1;i<road.points.length;i++){
      const [x,z]=road.points[i-1],[a,b]=road.points[i]
      const len=road.at[i]-road.at[i-1]
      if(len<.001)continue
      const left=Math.min(x,a)-pad,right=Math.max(x,a)+pad,top=Math.min(z,b)-pad,bottom=Math.max(z,b)+pad
      const seg={left,right,top,bottom,x,z,dx:(a-x)/len,dz:(b-z)/len,len,start:road.at[i-1]}
      for(let row=Math.max(0,Math.floor((top+H/2)/size));row*size<Math.min(H,bottom+H/2);row++){
        for(let col=Math.max(0,Math.floor((left+W/2)/size));col*size<Math.min(W,right+W/2);col++){
          const id=row*cols+col
          if(!tiles.has(id))tiles.set(id,new Map())
          const tile=tiles.get(id)
          if(!tile.has(road))tile.set(road,[])
          tile.get(road).push(seg)
        }
      }
    }
  }
  return tiles
}

export function roads(c,tint,paths){
  const network=bocage?[...bocage.roads,...bocage.turns]:linkRoads(paths).paths
  // Keep the rut profile independent of field erosion, shadows and puddles.
  const {width:stride,height:rows}=c.canvas
  const relief=new Uint8Array(stride*rows)
  const r=random(4183),scale=c.canvas.width/W,n=size*scale
  const tile=document.createElement('canvas')
  tile.width=tile.height=n
  const ctx=tile.getContext('2d'),image=ctx.createImageData(n,n)
  const field=()=>new Float32Array(n*n)
  const distance=field(),side=field(),along=field(),mask=field(),weight=field(),light=field(),ruts=field(),grass=field()
  for(const [id,groups] of occupiedTiles(network)){
    const ox=(id%cols)*size-W/2,oz=Math.floor(id/cols)*size-H/2
    for(const f of [mask,weight,light,ruts,grass])f.fill(0)
    for(const [road,segments] of groups){
      const {kind,width,length,from,to}=road
      distance.fill(Infinity)
      let left=n,top=n,right=0,bottom=0
      // Project onto the nearest segment before drawing offsets. This also
      // avoids double wheel tracks where short segments meet on a bend.
      for(const s of segments){
        const x0=Math.max(0,Math.floor((s.left-ox)*scale)),x1=Math.min(n,Math.ceil((s.right-ox)*scale))
        const z0=Math.max(0,Math.floor((s.top-oz)*scale)),z1=Math.min(n,Math.ceil((s.bottom-oz)*scale))
        left=Math.min(left,x0);top=Math.min(top,z0);right=Math.max(right,x1);bottom=Math.max(bottom,z1)
        for(let j=z0;j<z1;j++)for(let i=x0;i<x1;i++){
          const dx=ox+(i+.5)/scale-s.x,dz=oz+(j+.5)/scale-s.z,k=j*n+i
          const u=Math.max(0,Math.min(s.len,dx*s.dx+dz*s.dz))
          const d=(dx-u*s.dx)**2+(dz-u*s.dz)**2
          if(d<distance[k]){
            distance[k]=d;along[k]=s.start+u
            side[k]=dz*s.dx-dx*s.dz<0?-1:1
          }
        }
      }
      const track=kind==='cart'||kind==='drive'
      for(let j=top;j<bottom;j++)for(let i=left;i<right;i++){
        const k=j*n+i,d=Math.sqrt(distance[k])
        if(d>width/2+6)continue
        const x=ox+(i+.5)/scale,z=oz+(j+.5)/scale
        const grain=Math.sin(.102*x+.071*z)+.53*Math.sin(.26*z-.147*x)
        const wash=1.22*Math.sin(.23*x-.17*z)+.73*Math.sin(.45*z+.33*x)+.47*Math.sin(.86*z-.71*x)
        // Widen the road into the flared abutment. Match the muddy setts
        // and wheel spacing before the mesh starts to rise from the ground.
        const site=lane(z)
        const ramp=Math.abs(z-site.z)<26?smooth((151-Math.abs(x-site.bridge))/63):0
        const border=lerp(width*.5,13.5,ramp)+(grain+wash)*(track?.54:1)*(1-ramp)-d
        const bed=smooth((border+4.5)/7)
        if(!bed)continue
        const s=along[k],t=s/length
        let spacing=gauge(width),tone=tones[kind],strength=1
        if(from){
          const u=smooth(t)
          tone=lerp(tones[from.kind],tones[to.kind],u)
          spacing=lerp(gauge(from.width),gauge(to.width),u)
          strength=.83*smooth(t*7)*smooth((1-t)*7)
        }else{
          const [start,end]=road.ends
          if(start)strength*=smooth((s/start-.28)/.65)
          if(end)strength*=smooth(((length-s)/end-.28)/.65)
        }
        tone=lerp(tone,175,ramp)
        // Wheels drift together. An older pass veers away and disappears
        // wherever firmer soil has retained little impression.
        const drift=(.98*Math.sin(s*.063)+.51*Math.sin(s*.139+.7)+.18*grain)*(track?.44:1)
        const wheel=lerp(spacing+side[k]*drift,4.8,ramp)
        const rut=Math.abs(d-wheel)
        const soft=smooth(.55+.29*grain+.22*wash)
        const tread=1-smooth((rut-.22)/(track?1.24:1.57+1.06*soft))
        const old=Math.abs(d-spacing+side[k]*(2.54*Math.sin(s*.043+.9)-.57*grain))
        const scar=track?0:(1-smooth(old/1.83))*.78*soft*(1-ramp)
        const w=bed*(from?.68:1)
        mask[k]=Math.max(mask[k],bed)
        weight[k]+=w
        light[k]+=tone*w
        // Repeated passes cut the deepest holes where the tracks overlap.
        const pass=Math.max(tread*(.4+.6*soft),scar)*strength
        ruts[k]=Math.min(1,Math.max(ruts[k],pass)+.26*Math.min(ruts[k],pass)+.17*tread*scar*strength)
        if(track&&!from)grass[k]+=w*strength*(1-smooth(d/spacing))
      }
    }
    image.data.fill(0)
    const start=(oz+H/2)*scale*stride+(ox+W/2)*scale
    for(let k=0;k<n*n;k++){
      if(!weight[k])continue
      const tone=light[k]/weight[k],green=grass[k]/weight[k],rut=ruts[k]
      const x=ox+(k%n)/scale,z=oz+Math.floor(k/n)/scale
      const wear=Math.sin(x*.047+z*.072)*8+Math.sin(x*.21-z*.135)*5
      const gravel=(r()-.5)*47
      const verge=1-mask[k]
      image.data[4*k]=219+gravel-115*green-75*verge+wear+24*rut
      image.data[4*k+1]=tone+wear+gravel-51*verge-29*green-rut*(36+.5*wear)
      image.data[4*k+3]=255*smooth(mask[k]+(r()-.5)*verge*.62)
      // First third is shoulder coverage, the rest is compressed depth.
      relief[start+Math.floor(k/n)*stride+k%n]=Math.round(mask[k]*(85*(1-.67*green)+170*rut))
    }
    ctx.putImageData(image,0,0)
    c.drawImage(tile,ox,oz,size,size)
    if(!tint)continue
    // Suppress crop colour only under the shared surface, feathering out
    // into the verge with exactly the same coverage.
    ctx.globalCompositeOperation='source-in'
    ctx.fillStyle='#808080';ctx.fillRect(0,0,n,n)
    ctx.globalCompositeOperation='source-over'
    tint.drawImage(tile,ox,oz,size,size)
  }
  const map=new T.DataTexture(relief,stride,rows,T.RedFormat)
  map.flipY=true
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}
