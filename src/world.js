import {ruinSites} from './ruin-sites.js'
import {heightGrid} from './landforms.js'
import {sites,river,road,shore,districts,shellHoles,wallDistance,monuments} from './stalingrad-map.js'
export {sites,river,road}
import {front} from './theaters.js'
export const W=3600,H=2400, clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
export function random(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const lane=z=>sites[Math.round(clamp(z/800+1,0,2))]
export const onBridge=()=>false
export const bend=()=>0
export const forest=[],houses=districts(random(front.seed)),bocage=null
export const ruins=ruinSites(houses,random(42325))
export const craters=shellHoles(random(247),houses)
const rand=random(773)
for(let i=0;i<58;i++){
  const x=rand()*2950-1710,z=rand()*2220-1110
  if(Math.abs(z-lane(z).z)>145&&!road(x,z))forest.push({x,z,r:24+rand()*39})
}
// Five-unit sampling preserves narrow passages. Keep a wider clearance
// mask for vehicles so an infantry shortcut never becomes a tank route.
export const cell=5,cols=W/cell+1,rows=H/cell+1
export const toCell=(x,z)=>clamp(Math.round((x+1800)/cell),0,cols-1)+cols*clamp(Math.round((z+1200)/cell),0,rows-1)
const point=i=>({x:i%cols*cell-1800,z:Math.floor(i/cols)*cell-1200})
const data=new Uint8Array(cols*rows),walls=new Uint16Array(data.length)
const foot=new Uint8Array(data.length),motor=new Uint8Array(data.length)
for(let i=0;i<data.length;i++){
  const {x,z}=point(i)
  if(x>shore(z)-8||x===-1800||Math.abs(z)===1200||monuments.some(m=>Math.hypot(x-m.x,z-m.z)<m.r+3)){
    foot[i]=motor[i]=1
    continue
  }
  if(forest.some(f=>Math.abs(f.x-x)<f.r&&Math.abs(f.z-z)<f.r&&Math.hypot(f.x-x,f.z-z)<f.r)&&!road(x,z))data[i]=3
}
for(const b of houses){
  const u=b.width/2+17,v=b.depth/2+17
  for(let z=Math.ceil((b.z-v)/cell)*cell;z<b.z+v;z+=cell)
    for(let x=Math.ceil((b.x-u)/cell)*cell;x<b.x+u;x+=cell){
      const i=toCell(x,z),d=wallDistance(b,x,z)
      if(d<17)data[i]=3
      if(d<7)motor[i]=1
      if(d<3.6){foot[i]=1;walls[i]=b.id+1}
    }
}
// Keep both route grids clear of burnt-out chassis. Loose litter is passable.
for(const b of ruins){
  if(b.kind==='tip')continue
  for(let x=Math.ceil((b.x-18)/cell)*cell;x<=b.x+18;x+=cell)
    for(let z=Math.ceil((b.z-18)/cell)*cell;z<=b.z+18;z+=cell){
      const i=toCell(x,z),d=wallDistance(b,x,z)
      if(d<6)motor[i]=1
      if(d<1.2)foot[i]=1
      if(d<9)data[i]=3
    }
}
// Exclude disconnected pockets inside rubble before snapping destinations.
for(const grid of [foot,motor]){
  const queue=[toCell(-375,5)]
  grid[queue[0]]=2
  for(let j=0;j<queue.length;j++)for(const k of [queue[j]+1,queue[j]-1,queue[j]+cols,queue[j]-cols]){
    if(!grid[k]){grid[k]=2;queue.push(k)}
  }
  for(let i=0;i<grid.length;i++)grid[i]=grid[i]===2?0:1
}
export const cover=p=>data[toCell(p.x,p.z)]===3
export const walkable=p=>!foot[toCell(p.x,p.z)]&&Math.abs(p.x)<1800&&Math.abs(p.z)<1200
export function sight(a,b){
  const from=a.garrison?.id??a.unit?.garrison?.id,to=b.garrison?.id??b.unit?.garrison?.id
  // A window sees its outward half-plane. Ignore only the walls at the
  // endpoints of this ray, keeping all intervening buildings opaque.
  if(from!==to){
    if(a.post&&(b.x-a.x)*a.post.nx+(b.z-a.z)*a.post.nz<0)return false
    if(b.post&&(a.x-b.x)*b.post.nx+(a.z-b.z)*b.post.nz<0)return false
  }
  const n=Math.ceil(dist(a,b)/4)
  for(let j=1;j<n;j++){
    const id=walls[toCell(a.x+(b.x-a.x)*j/n,a.z+(b.z-a.z)*j/n)]
    if(id&&id-1!==from&&id-1!==to)return false
  }
  return true
}
function nearest(p,grid){
  const id=toCell(Math.min(p.x,shore(p.z)-14),p.z)
  if(!grid[id])return id
  for(let r=1;r<=30;r++)for(let j=-r;j<=r;j++)for(let k=-r;k<=r;k++){
    if(Math.abs(k)!==r&&Math.abs(j)!==r)continue
    const i=toCell(p.x+j*cell,p.z+k*cell)
    if(!grid[i])return i
  }
  return id
}
export const dry=p=>point(nearest({x:Math.floor(p.x/10)*10+5,z:Math.floor(p.z/10)*10+5},motor))
export const onFoot=p=>point(nearest(p,foot))
const costs=new Float32Array(data.length),prev=new Int32Array(data.length)
const seen=new Uint32Array(data.length)
let search=0
export function route(a,b){
  const grid=a.tank?motor:foot,blocked=i=>grid[i]
  const start=nearest(a,grid),end=nearest(b,grid),dest=point(end)
  const heap=[]
  // Reset only cells touched by a search. Most searches are very local.
  const stamp=++search
  costs[start]=0
  function push(id,g){
    let i=heap.length
    const v={id,g,f:g+dist(point(id),dest)*1.04/cell}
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
  seen[start]=stamp;push(start,0)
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
      if(seen[k]!==stamp||next<costs[k]-.001){seen[k]=stamp;costs[k]=next;prev[k]=id;push(k,costs[k])}
    }
  }
  return []
}

function cityTerrain(){
  const {step,nx,nz,level,around,altitude}=heightGrid(W,H)
  // One surveyed grade across town. Only the riverbank drops to the water.
  // Damage cuts down into the ground, never raises a lip across a sidewalk.
  for(let j=0;j<nz;j++){
    const bank=shore(j*step-H/2)
    for(let i=0;i<nx;i++){
      const t=clamp((bank-(i*step-W/2))/38,0,1)
      level[j*nx+i]=7*t*t*(3-2*t)
    }
  }
  for(const {x,z,r} of craters)around(x,z,r,(k,dx,dz)=>{
    const f=Math.max(0,1-(dx*dx+dz*dz)/(r*r))
    if(!f||road(x+dx,z+dz)||houses.some(b=>wallDistance(b,x+dx,z+dz)<9))return
    level[k]=Math.min(level[k],7-.064*r*f*f)
  })
  return altitude
}
export const altitude=cityTerrain()
export const surface=altitude,footing=altitude,trackSurface=altitude
