import {houses,random,ruins,clamp} from './world.js'
import {windowCount,streets,segments,gap,nearRails,wallDistance,plaza} from './stalingrad-map.js'

const roads=streets.flatMap(s=>segments(s.points).map(l=>({...l,r:s.width/2})))
// Cast perpendicular to each exposed facade. Keep a tapered path between
// wall and kerb, including the larger setbacks on the deployment avenues.
export function outlets(b){
  const result=[],r=random(7713+b.id*2871)
  for(let side=0;side<4;side++){
    if(b.shared&1<<side)continue
    const end=side%2,sign=side<2?1:-1
    const nx=sign*(end?b.c:-b.s),nz=sign*(end?b.s:b.c)
    const width=end?b.h:b.w,depth=(end?b.w:b.h)/2
    const ox=b.x+nx*depth,oz=b.z+nz*depth
    const banks=r()<.5?[1,-1]:[-1,1]
    for(const bank of banks){
      const off=bank*width*(.22+r()*.106)
      const x=ox+nz*off,z=oz-nx*off
      const site={x,z,nx,nz,side,id:b.id,seed:Math.floor(r()*1e8)}
      let road,kerb=68
      for(const l of roads){
        if(Math.abs(nx*l.dx+nz*l.dz)>.001)continue
        const dt=(x-l.x)*l.dx+(z-l.z)*l.dz
        if(dt<6||dt>l.length-6)continue
        const d=(l.x-x)*nx+(l.z-z)*nz-l.r
        if(d>1&&d<kerb){road=l;kerb=d}
      }
      if(!road||width<29&&kerb>18||kerb>50&&road.r<14)continue
      const cx=x+nx*kerb,cz=z+nz*kerb
      if(nearRails(cx,cz,17)||plaza(cx,cz))continue
      if(roads.some(l=>l!==road&&gap(cx,cz,l)<8))continue
      const n=windowCount(b.kind,width)
      const doorway=n%2?0:width/(2*n)
      const half=Math.min(15,width*.205,Math.abs(off-doorway)-3,width/2-Math.abs(off))
      if(half<3)continue
      // No spill through a second building or across a track.
      const nearby=houses.filter(o=>o.id!==b.id&&Math.abs(o.x-x)<126&&Math.abs(o.z-z)<126)
      let clear=true
      for(let d=1;d<=kerb+1&&clear;d+=3){
        const u=x+nx*d,v=z+nz*d
        if(nearRails(u,v,half+2)||nearby.some(o=>wallDistance(o,u,v)<half*.78))clear=false
      }
      if(!clear)continue
      // A broad apron lets the collapse fan out. Bias the long throws
      // inward, away from neighbouring lots, without covering the door.
      const drift=-bank*Math.min(half*.93,Math.max(0,kerb-12)*.37)
      result.push({...site,half,kerb,r:road.r,cx,cz,drift,angle:Math.atan2(nz,nx)})
      if(width<45||r()<.53)break
    }
  }
  return result
}
export const spills=houses.flatMap(b=>b.stage?outlets(b).map(f=>({...f,stage:b.stage})):[])

// The nose reaches into the outside lane. Heavy rubble remains on the
// building side, leaving a continuous centre strip and passable openings.
export function runout(f,stage){
  return f.kerb+Math.min(f.r-3.4,f.r*(stage===2?.78:.59))
}
export function spread(f,d){
  return clamp((d-8)/Math.max(8,f.kerb-8),0,1)
}
export function onFan(f,d,u){
  u+=f.drift*spread(f,d)
  return {x:f.x+f.nx*d+f.nz*u,z:f.z+f.nz*d-f.nx*u}
}

export function fireTrees(){
  const trees=[]
  for(const f of spills){
    const r=random(f.seed+6)
    if(r()>(f.stage===2?.78:.49))continue
    const off=(r()<.5?-1:1)*(f.half+2)
    const q=onFan(f,f.kerb-2.4,off)
    if(nearRails(q.x,q.z,11)||roads.some(l=>gap(q.x,q.z,l)<1.7))continue
    if(houses.some(b=>wallDistance(b,q.x,q.z)<5)||ruins.some(b=>wallDistance(b,q.x,q.z)<4))continue
    if(trees.some(o=>Math.hypot(o.x-q.x,o.z-q.z)<24))continue
    const size=12+r()*6.7
    trees.push({...q,type:0,burn:true,size,h:size*(1.12+r()*.4),width:size*.83,color:0x504036})
  }
  return trees
}

// Ground layer for the smallest fragments. Individual ash streaks and chips
// persist at tactical zoom, where the sub-metre geometry fades away.
export function dustTrails(ctx,patch){
  for(const f of spills){
    const r=random(f.seed),len=runout(f,f.stage)
    ctx.save();ctx.translate(f.x,f.z);ctx.rotate(f.angle)
    for(let i=0;i<20;i++){
      const t=r(),w=f.half*(.61+.39*t)
      const d=t*len,u=(r()-.5)*w*(1.64+t*.65)-f.drift*spread(f,d)
      patch(d,u,4+r()*9,2.3+w*r()*.74,i%3?'#5a3825':'#211e1c',.48+r()*.44,r()*.58-.29)
    }
    // Brighter pulverised plaster on the edge, darker brick dust in the ruts.
    for(let i=0;i<8;i++){
      const u=(r()-.5)*f.half*1.85-f.drift
      patch(f.kerb+r()*f.r*.41,u,5+r()*7,1.5+r()*3,i%2?'#985632':'#9b8870',.62,r()-.5)
    }
    for(let j=0;j<285;j++){
      const t=r(),u=(r()-.5)*f.half*(1.8+t*.86)
      const d=t*len,s=.43+r()**2*1.92
      ctx.fillStyle=['#261f19bf','#9c6e50af','#b5a99896','#451f0cbb'][j%4]
      ctx.fillRect(d,u-f.drift*spread(f,d),s*1.37,s*.74)
    }
    ctx.restore()
  }
}

export const burntTrees=fireTrees()
export function heapProfile(f,d,u,stage){
  const along=clamp(d/f.kerb,0,1)
  const width=f.half*(.73+.31*along)
  const flank=Math.max(0,1-(u/width)**2)
  const drop=1-clamp(d/Math.min(f.kerb+2,22),0,1)
  const toe=1-clamp(Math.abs(d-f.kerb)/(6+f.half*.45),0,1)
  const trail=along<1?.74*(.8+.43*Math.cos(d*.57+f.x)):0
  return (stage===2?1:.69)*flank*(4.84*drop*drop+1.98*toe+trail)
}
