import {altitude,houses,ruins,river,road,walkable,clamp} from './world.js'
import {wallDistance} from './stalingrad-map.js'

// Keep the squad positions intact. Between them the timber, earth, firing
// positions and cover all use the same centreline, even on a reverse bend.
const lines=new WeakMap()
export const lineFor=b=>lines.get(b)
function between(a,b,z){
  const t=clamp((z-a.z-5)/(b.z-a.z-10),0,1)
  return a.x+(b.x-a.x)*t*t*(3-2*t)
}
export function trenchX(b,z){
  const line=lines.get(b)
  return line?line.xAt(z):b.x
}
export function station(b,dz,offset=0){
  const z=b.z+dz
  return {x:trenchX(b,z)+offset,z}
}
export function inTrench(b,z,margin=0){
  const line=lines.get(b)
  return line?z>=line.start+margin&&z<=line.stop-margin:Math.abs(z-b.z)<=15-margin
}

function clear(x,z,base){
  if(!walkable({x,z})||Math.abs(x-river(z))<75||Math.abs(altitude(x,z)-base)>4)return false
  for(const dx of [-5,0,5])if(road(x+dx,z))return false
  if(road(x,z-4)||road(x,z+4))return false
  for(const obstacles of [houses,ruins])for(const h of obstacles){
    if(Math.abs(h.x-x)<100&&Math.abs(h.z-z)<100&&wallDistance(h,x,z)<6)return false
  }
  return true
}
function link(a,b){
  const dz=b.z-a.z
  if(dz<26||dz>37||Math.abs(a.x-b.x)>12||a.face!==b.face)return false
  const base=altitude(a.x,a.z)
  for(let z=a.z+2;z<b.z;z+=2)if(!clear(between(a,b,z),z,base))return false
  return true
}

// Endpoints are paired once, in order of best alignment. This also lets
// a newly dug middle position join two previously independent lines.
export function connectTrenches(bays){
  const next=new Map(),prev=new Map(),pairs=[]
  for(const a of bays)for(const b of bays)if(link(a,b)){
    pairs.push({a,b,cost:Math.abs(a.x-b.x)+Math.abs(b.z-a.z-30)})
  }
  for(const {a,b} of pairs.sort((p,q)=>p.cost-q.cost)){
    if(next.has(a)||prev.has(b))continue
    next.set(a,b);prev.set(b,a)
  }
  const result=[]
  for(const first of bays){
    if(prev.has(first))continue
    const members=[]
    for(let b=first;b;b=next.get(b))members.push(b)
    const old=lines.get(first)
    if(old&&old.members.length===members.length&&members.every((b,i)=>b===old.members[i])){
      result.push(old);continue
    }
    const last=members.at(-1),start=first.z-(first.back??15),stop=last.z+(last.ahead??15)
    function xAt(z){
      if(z<=first.z)return first.x
      for(let i=1;i<members.length;i++)if(z<=members[i].z)return between(members[i-1],members[i],z)
      return last.x
    }
    const line={members,start,stop,xAt,x:first.x,z:(start+stop)/2,face:first.face,end:(stop-start)/2}
    for(const b of members)lines.set(b,line)
    result.push(line)
  }
  return result
}

// Survey a full firing bay, shortening an exposed end by up to four units
// beside a street or wall. Keep room for the five riflemen at offsets ±9.
function survey(p,posts){
  const base=altitude(p.x,p.z)
  if(!clear(p.x,p.z,base)||houses.some(h=>wallDistance(h,p.x,p.z)<16))return false
  if(posts.some(b=>b.hp&&Math.abs(b.x-p.x)<19&&Math.abs(b.z-p.z)<27))return false
  for(const side of [-1,1]){
    let reach=0
    for(let d=1;d<=15;d+=2){
      if(!clear(p.x,p.z+side*d,base))break
      reach=d
    }
    if(reach<11)return false
    if(reach<15)p[side<0?'back':'ahead']=reach
  }
  return true
}
export function planTrench(origin,busy,posts=[],initial=false){
  if(!initial&&(!walkable(origin)||road(origin.x,origin.z)))return
  const contact=origin.target
  const facing=contact?.hp&&contact.visible&&Math.abs(contact.x-origin.x)>5
    ?Math.sign(contact.x-origin.x):Math.cos(origin.aim)<0?-1:1
  const candidates=[]
  // Stay within the squad's footprint. Prefer continuing a nearby parapet
  // over a separate cut, including when the men happen to face backwards.
  const lateral=initial?[0,-3,3,-6,6,-9,9,-12,12]:[0,-2,2,-4,4]
  for(const dz of [0,-2,2,-4,4])for(const dx of lateral){
    if(!initial&&Math.hypot(dx,dz)>4.5)continue
    const x=origin.x+dx,z=origin.z+dz
    const near=busy.filter(b=>Math.abs(b.x-x)<21&&Math.abs(b.z-z)<=37)
    if(near.some(b=>Math.abs(b.z-z)<26))continue
    const ends=near.filter(b=>Math.abs(b.x-x)<=12)
    const face=initial?origin.face:ends[0]?.face??facing
    const p={x,z,face}
    if(near.some(b=>Math.abs(b.z-z)<30&&!ends.includes(b)))continue
    if(ends.some(b=>b.face!==face))continue
    if(ends.length>2||ends.length===2&&(ends[0].z-z)*(ends[1].z-z)>0)continue
    const cost=Math.hypot(dx,dz)-ends.length*8
    candidates.push({p,ends,cost})
  }
  for(const {p,ends} of candidates.sort((a,b)=>a.cost-b.cost)){
    if(!survey(p,posts))continue
    if(ends.every(b=>b.z<p.z?link(b,p):link(p,b)))return p
  }
}

// Distance inwards from a true entrance, in local coordinates. The front
// bank curls further out than the low rear bank, opening a flared approach.
export function mouthWidth(line,side,z){
  const d=line.end-Math.abs(z)
  const front=side===line.face
  const t=clamp(1-d/(front?6.8:5.4),0,1)
  return (front?2.42:1.68)*t*t
}
export function mouthRise(line,z){
  const t=clamp((line.end-Math.abs(z)+.4)/5.5,0,1)
  return t*t*(3-2*t)
}
