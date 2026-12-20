import {heightGrid,landforms} from './landforms.js'
import {front,desert} from './theaters.js'
export const W=3600,H=2400, clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
export function random(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const river=z=>Math.sin((front.seed-88)*.03)*154+95*Math.sin(z*.005)+42*Math.sin(z*.012)+75*Math.cos(z*.0025)
export const sites=['Norte','Centro','Sur'].map((name,i)=>{
  const z=(i-1)*800
  return {name,z,x:river(z)+106,bridge:river(z)}
})
export const lane=z=>sites[Math.round(clamp(z/800+1,0,2))]
export const onBridge=(x,z)=>Math.abs(z-lane(z).z)<27&&Math.abs(x-lane(z).bridge)<99
export function bend(x,site){
  const d=x-site.bridge
  const fade=clamp((Math.abs(d)-100)/95,0,1)
  return fade*(11*Math.sin(d*.021+site.z)+7*Math.sin(x*.041)+8*Math.cos(x*.007+site.z*.2))
}
const crossings=[-1090,-450,540,1230]
export const road=(x,z)=>Math.abs(z-lane(z).z-bend(x,lane(z)))<16||crossings.some(a=>Math.abs(x-a-58*Math.sin(z*.006))<13)
export const forest=[],houses=[]
const rand=random(front.seed)
for(let i=0;i<front.woods;i++){
  const x=rand()*W-1800,z=rand()*H-1200
  if(Math.abs(x-river(z))>165&&Math.abs(z-lane(z).z)>130)forest.push({x,z,r:52+rand()*133})
}
for(const s of sites){
  for(const center of [-1120,-450,520,1200]){
    for(let i=-3;i<=3;i++)for(const side of [-1,1]){
      const z=s.z+side*(52+rand()*40)
      const x=center+i*59+rand()*12
      if((desert&&rand()<.46)||road(x,z)||Math.abs(x+450-58*Math.sin(z*.006))<33||rand()<.23)continue
      houses.push({x,z,w:23+rand()*16,h:16+rand()*8})
    }
  }
}
export const cell=10,cols=W/cell,rows=H/cell, toCell=(x,z)=>clamp(Math.floor((x+1800)/cell),0,cols-1)+cols*clamp(Math.floor((z+1200)/cell),0,rows-1)
const point=i=>({x:i%cols*cell-1795,z:Math.floor(i/cols)*cell-1195})
const data=new Uint8Array(cols*rows)
for(let i=0;i<data.length;i++){
  const p=point(i),{x,z}=p
  if(Math.abs(x-river(z))<58&&!onBridge(x,z))data[i]=1
  else if(houses.some(b=>Math.abs(b.x-x)<b.w/2+8&&Math.abs(b.z-z)<b.h/2+8))data[i]=2
  else if(!road(x,z)&&forest.some(f=>dist(f,p)<f.r))data[i]=3
}
export const cover=p=>data[toCell(p.x,p.z)]===3
export const walkable=p=>!blocked(toCell(p.x,p.z))&&Math.abs(p.x)<1800&&Math.abs(p.z)<1200
const blocked=i=>data[i]===1||data[i]===2
export function sight(a,b){
  let n=Math.ceil(dist(a,b)/5)
  for(let j=1;j<n;j++)if(data[toCell(a.x+(b.x-a.x)*j/n,a.z+(b.z-a.z)*j/n)]===2)return false
  return true
}
function nearest(p){
  const id=toCell(p.x,p.z)
  if(!blocked(id))return id
  for(let r=1;r<=12;r++)for(let j=-r;j<=r;j++)for(let k=-r;k<=r;k++){
    if(Math.abs(k)!==r&&Math.abs(j)!==r)continue
    const i=toCell(p.x+j*10,p.z+k*10)
    if(!blocked(i))return i
  }
  return id
}
export const dry=p=>point(nearest(p))
const costs=new Float32Array(data.length),prev=new Int32Array(data.length)
export function route(a,b){
  const start=nearest(a),end=nearest(b),dest=point(end)
  const heap=[]
  costs.fill(Infinity)
  costs[start]=0
  function push(id,g){
    let i=heap.length
    const v={id,g,f:g+dist(point(id),dest)*.104}
    while(i>0){
      const parent=(i-1)>>1
      if(heap[parent].f<=v.f)break
      heap[i]=heap[parent];i=parent
    }
    heap[i]=v
  }
  function pop(){
    const first=heap[0],v=heap.pop()
    if(heap.length){
      let i=0
      while(i*2+1<heap.length){
        let c=i*2+1
        if(heap[c+1]?.f<heap[c].f)c++
        if(heap[c].f>=v.f)break
        heap[i]=heap[c]; i=c
      }
      heap[i]=v
    }
    return first
  }
  push(start,0)
  while(heap.length){
    const {id,g}=pop()
    if(id===end){
      const path=[dest]
      for(let u=id;u!==start;){
        const v=prev[u]
        if(v!==start&&u-v!==v-prev[v])path.push(point(v))
        u=v
      }
      return path.reverse()
    }
    if(g>costs[id]+.001)continue
    for(const d of [-1,1,-cols,cols,-cols-1,-cols+1,cols-1,cols+1]){
      const k=id+d
      if(k<0||k>=data.length||Math.abs(k%cols-id%cols)>1||blocked(k))continue
      const diag=Math.abs(d)!==1&&Math.abs(d)!==cols
      if(diag&&(blocked(id+Math.sign(d)*cols)||blocked(k-Math.sign(d)*cols)))continue
      const next=g+(diag?1.414:1)*(data[k]===3?1.45:1)
      if(next<costs[k]-.001){costs[k]=next;prev[k]=id;push(k,costs[k])}
    }
  }
  return []
}

function countryside(){
  const {step,nx,nz,level,around,foundations,grade,altitude}=heightGrid(W,H)
  const normandy=front.id==='normandia'
  const shape=landforms(random(normandy?194407:front.seed+194406),front.id)
  // Place each village on a common low terrace so neighbouring foundations
  // cannot cut into one another where the valley narrows.
  const outskirts=new Float32Array(level.length).fill(1)
  for(const {x,z,w,h} of houses)around(x,z,100,(k,u,v)=>{
    const t=clamp((Math.hypot(u,v)-Math.hypot(w,h)*.5-7)/64,0,1)
    outskirts[k]=Math.min(outskirts[k],t*t*(3-2*t))
  })
  for(let j=0;j<nz;j++){
    const z=j*step-H/2,site=lane(z),bank=river(z),shift=58*Math.sin(z*.006)
    for(let i=0;i<nx;i++){
      const x=i*step-W/2
      const d=Math.abs(z-site.z-bend(x,site))-16
      let cross=Infinity
      for(const a of crossings)cross=Math.min(cross,Math.abs(x-a-shift)-13)
      if(normandy){
        const t=clamp((Math.abs(x-bank)-80)/136,0,1)
        const v=clamp((Math.abs(x)-98)/652,0,1),base=6+24*v*v*(3-2*v)
        const h=shape(x,z,Math.min(d,cross))
        level[j*nx+i]=t*t*(3-2*t)*(base+(h-base)*(.06+.94*outskirts[j*nx+i]))
        continue
      }
      const t=clamp((Math.abs(x-bank)-78)/110,0,1)
      const k=j*nx+i,h=shape(x,z,d)
      const terrace=2.5+(h-2.5)*(.035+.965*outskirts[k])
      const cut=clamp(1-cross/24,0,1)
      level[k]=t*t*(3-2*t)*Math.max(.1,terrace*front.relief*(1-.23*cut*cut*(3-2*cut)))
    }
  }
  for(const site of sites)around(site.bridge,site.z,160,(k,x,z)=>{
    const t=clamp(Math.max(Math.abs(x)-106,Math.abs(z)-35)/48,0,1)
    level[k]*=t*t*(3-2*t)
  })
  foundations(houses)
  // A nearby foundation must never lift the ground under a bridge.
  for(const site of sites)around(site.bridge,site.z,106,(k,x,z)=>{
    if(Math.abs(z)<=35)level[k]=0
  })
  grade()
  return altitude
}
export const altitude=countryside()
