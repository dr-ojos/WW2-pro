import {walkable,sites,dist,road,river,altitude,houses,cover,sight,route,dry} from './world.js'

// Each bay is a firing position. Its bank faces east (+1) or west (-1).
export function defensiveLines(){
  const bays=[]
  for(const s of sites){
    for(const [base,face] of [[s.bridge-173,1],[s.bridge+165,-1],[-218,1]]){
      for(const side of [-1,1])for(const [j,dx] of [0,-9,-6].entries()){
        const p={x:base+face*dx,z:s.z+side*(35+j*30),face}
        if(canDig(p,bays))bays.push(p)
      }
    }
  }
  return bays
}
export function canDig(p,bays){
  if(road(p.x,p.z))return false
  const base=altitude(p.x,p.z)
  for(const dz of [-15,0,15]){
    const y=altitude(p.x,p.z+dz)
    if(Math.abs(p.x-river(p.z+dz))<75||Math.abs(y-base)>4)return false
  }
  return !bays.some(b=>Math.abs(p.x-b.x)<21&&Math.abs(p.z-b.z)<29)
    && !houses.some(b=>Math.abs(p.x-b.x)<b.w/2+12&&Math.abs(p.z-b.z)<b.h/2+16)
}
export function occupiedBay(p,bays){
  return bays.find(b=>Math.abs(p.x-b.x)<7 && Math.abs(p.z-b.z)<14)
}
export function protection(u,from,game){
  if(u.tank)return 1
  if(!u.team&&game.posts?.some(b=>b.hp&&!b.left&&b.kind==='bunker'&&dist(b,u)<23))return .25
  const bay=occupiedBay(u,game.bays)
  if(bay && (from.x-u.x)*bay.face>dist(u,from)*.43)return .34
  // A wreck only protects troops in its shadow as seen by the attacker.
  for(const w of game.units){
    if(!w.tank||w.hp||dist(w,u)>22)continue
    const dx=from.x-u.x,dz=from.z-u.z,d=dx*dx+dz*dz
    const t=((w.x-u.x)*dx+(w.z-u.z)*dz)/d
    if(t>0&&t<1&&Math.hypot(u.x+t*dx-w.x,u.z+t*dz-w.z)<7)return .49
  }
  if(u.corner&&cornerSide(u,from))return u.peek?.78:.46
  return cover(u)?.55:1
}
export function seekCover(u,from,game){
  if(u.boarding||u.moving||(!u.team&&u.path.length)||u.dig||u.halt||u.focus||u.nextMove>game.time||protection(u,from,game)<1)return
  u.nextMove=game.time+3
  const candidates=game.bays.filter(b=>dist(b,u)<54&&(from.x-b.x)*b.face>dist(b,from)*.43)
  for(const w of game.units)if(w.tank&&!w.hp&&dist(w,u)<42){
    const f=13/(dist(from,w)||1)
    candidates.push(dry({x:w.x+(w.x-from.x)*f,z:w.z+(w.z-from.z)*f}))
  }
  for(const p of candidates.sort((a,b)=>dist(u,a)-dist(u,b))){
    if(game.units.some(v=>v!==u&&v.hp&&dist(v.path.at(-1)||v,p)<12))continue
    if(!sight(u,p)||!sight(p,from)||protection(p,from,game)>=1)continue
    if(game.bases.some(b=>dist(b,u)<72&&dist(b,p)>71))continue
    const path=route(u,p)
    if(!path.length||path.length>4)continue
    u.path=path;u.seeking=true
    return
  }
}
export function fieldOrders(game,report){
  game.bays=defensiveLines()
  game.wounded=[]
  game.dig=units=>{
    const busy=game.bays.concat(game.units.filter(u=>u.hp&&u.dig))
    let n=0
    for(const u of units){
      if(!u.hp||u.carrier||u.boarding||u.tank||u.team||!canDig(u,busy))continue
      u.path=[];u.focus=null;u.attackMove=false;u.dig=8;u.seeking=false;u.halt=false
      busy.push(u);n++
    }
    report(n?'Excavando · 8 s':'Sitúa la infantería en terreno llano y libre, fuera del camino')
    return n
  }
  return dt=>{
    for(const u of game.units){
      u.aid=null
      if(!u.hp||u.carrier||u.boarding||u.tank)continue
      u.stress=Math.max(0,u.stress-dt*.32)
      if(u.dig>0){
        u.dig=u.dig<dt+1e-8?0:u.dig-dt
        if(!u.dig){
          game.bays.push({x:u.x,z:u.z,face:Math.cos(u.aim)<0?-1:1})
          report('Trinchera preparada')
        }
      }
      u.bay=occupiedBay(u,game.bays)
    }
  }
}

// Only exposed corners with a clear ray to the threat can serve as firing
// positions. The navigation grid includes an eight-unit margin around walls.
export function cornerSide(p,from){
  for(const h of houses){
    const x=p.x-h.x,z=p.z-h.z
    if(Math.abs(Math.abs(x)-h.w/2-9)>5||Math.abs(Math.abs(z)-h.h/2-9)>5)continue
    const dx=from.x-p.x,dz=from.z-p.z
    if(x*dx>=0&&z*dz>=0)continue
    if(!sight(p,from))continue
    return x*dz-z*dx>0?1:-1
  }
  return 0
}
export function nearbyCorner(p,from){
  let nearest=null,best=23
  for(const h of houses){
    if(dist(h,p)>60)continue
    for(const a of [-1,1])for(const b of [-1,1]){
      const q={x:h.x+a*(h.w/2+9),z:h.z+b*(h.h/2+9)}
      const d=dist(p,q)
      if(d>=best||dist(p.unit,q)>24||!walkable(q)||!sight(p,q)||!cornerSide(q,from))continue
      if(p.unit.men.some(m=>m!==p&&m.hp&&dist(m.goal||m,q)<4))continue
      nearest=q;best=d
    }
  }
  return nearest
}
