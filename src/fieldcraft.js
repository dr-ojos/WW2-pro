import {connectTrenches,planTrench,trenchX,inTrench} from './trench-line.js'
import {local,worldPoint,wallDistance} from './stalingrad-map.js'
import {walkable,sites,dist,houses,cover,sight,route,dry} from './world.js'

// Each bay is a firing position. Its bank faces east (+1) or west (-1).
let layout
export function defensiveLines(){
  if(!layout){
    layout=[]
    for(const s of sites){
      for(const [base,face] of [[s.x-173,1],[s.x+165,-1],[-218,1]]){
        for(const side of [-1,1]){
          // Try nearby parallel alignments as a whole. Moving the first
          // bay a little can open a corridor for the next two.
          let best=[],score=0
          for(const offset of [0,-12,12,-24,24]){
            const run=[]
            let shift=offset,joins=0,drift=0
            for(const [j,dx] of [0,-9,-6].entries()){
              const x=base+face*dx,z=s.z+side*(35+j*30)
              const p=planTrench({x:x+shift,z,face},layout.concat(run),[],true)
              if(!p||Math.abs(p.x-x)>32)continue
              const last=run.at(-1)
              if(last&&Math.abs(p.z-last.z)<=37&&Math.abs(p.x-last.x)<=12)joins++
              run.push(p);shift=p.x-x;drift+=Math.abs(shift)
            }
            const value=joins*45+run.length*14-drift*.5
            if(value>score&&(offset===0||joins)){score=value;best=run}
            if(joins===2)break
          }
          layout.push(...best)
        }
      }
    }
  }
  const bays=layout.map(b=>({...b}))
  connectTrenches(bays)
  return bays
}
export function canDig(p,bays){
  return !!planTrench(p,bays)
}
export function occupiedBay(p,bays){
  return bays.find(b=>Math.abs(p.z-b.z)<=18.5&&inTrench(b,p.z,1)&&Math.abs(p.x-trenchX(b,p.z))<7)
}
export function protection(u,from,game){
  if(u.tank)return 1
  const building=u.garrison||u.unit?.garrison
  if(building)return building.stage?.48:.31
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
export function wreckCover(origin,from,game,radius){
  const positions=[]
  for(const w of game.units)if(w.tank&&!w.hp&&dist(w,origin)<radius){
    const f=13/(dist(from,w)||1)
    positions.push({x:w.x+(w.x-from.x)*f,z:w.z+(w.z-from.z)*f})
  }
  return positions
}
export function seekCover(u,from,game){
  if(u.garrison||u.entering||u.boarding||u.moving||(!u.team&&u.path.length)||u.dig||u.halt||u.focus||u.nextMove>game.time||protection(u,from,game)<1)return
  // A hit from the same contact must not send the entire supporting
  // group to the shelter already reserved for the flanking pair.
  if(u.flank?.sheltered&&u.flank.target===(from.unit||from))return
  u.nextMove=game.time+3
  const candidates=game.bays.filter(b=>dist(b,u)<54&&(from.x-b.x)*b.face>dist(b,from)*.43)
  candidates.push(...wreckCover(u,from,game,42).map(dry))
  for(const p of candidates.sort((a,b)=>dist(u,a)-dist(u,b))){
    if(game.units.some(v=>v!==u&&v.hp&&dist(v.path.at(-1)||v,p)<12))continue
    if(!sight(u,p)||!sight(p,from)||protection({...p,team:u.team},from,game)>=1)continue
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
    const busy=game.bays.concat(game.units.filter(u=>u.hp&&u.dig).map(u=>u.excavation||u))
    let n=0,extend=false
    for(const u of units){
      if(!u.hp||u.carrier||u.boarding||u.garrison||u.entering||u.tank||u.team||u.dig)continue
      const plan=planTrench(u,busy,game.posts)
      if(!plan)continue
      extend||=busy.some(b=>Math.abs(b.x-plan.x)<=12&&Math.abs(b.z-plan.z)<=37)
      u.excavation=plan
      u.path=[];u.focus=null;u.attackMove=false;u.dig=8;u.seeking=false;u.halt=false
      busy.push(plan);n++
    }
    report(n?(extend?'Prolongando trinchera · 8 s':'Excavando · 8 s'):'Sitúa la infantería en terreno llano y libre, fuera del camino')
    return n
  }
  return dt=>{
    for(const u of game.units){
      u.aid=u.rescue=null
      if(!u.hp||u.carrier||u.boarding||u.tank)continue
      u.stress=Math.max(0,u.stress-dt*.32)
      if(u.dig>0){
        u.dig=u.dig<dt+1e-8?0:u.dig-dt
        if(!u.dig){
          game.bays.push(u.excavation??{x:u.x,z:u.z,face:Math.cos(u.aim)<0?-1:1})
          u.excavation=null
          connectTrenches(game.bays)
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
    if(Math.abs(p.x-h.x)>90||Math.abs(p.z-h.z)>90)continue
    const {x,z}=local(h,p.x,p.z)
    if(Math.abs(Math.abs(x)-h.w/2-9)>5||Math.abs(Math.abs(z)-h.h/2-9)>5)continue
    const source=local(h,from.x,from.z),dx=source.x-x,dz=source.z-z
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
      const q=worldPoint(h,a*(h.w/2+9),b*(h.h/2+9))
      const d=dist(p,q)
      if(d>=best||dist(p.unit,q)>24||!walkable(q)||!sight(p,q)||!cornerSide(q,from))continue
      if(p.unit.men.some(m=>m!==p&&m.hp&&dist(m.goal||m,q)<4))continue
      nearest=q;best=d
    }
  }
  return nearest
}
