import {random,dist,sight,walkable,clamp,cover,dry,route} from './world.js'
import {posture,activity,advanceStride,strideProfile,arrival} from './posture.js'
import {formation,movement,offsets,travelGoal,travelSpeed} from './squad-motion.js'
import {protection,occupiedBay,cornerSide,nearbyCorner} from './fieldcraft.js'

const names=[
  'Miller Davis Brooks Moore Nelson Clark Cole Evans Jones Baker Hall Price Walker Reid King Lee Taylor Brown Allen Ross Ford Bell Wright Ward Boyd'.split(' '),
  'Becker Weber Koch Wolf Klein Bauer Hahn Braun Roth Hartmann Keller Weiss Koch Maier Lange Kraus Engel Frank Winter Richter Müller Stein Haas König Schulz'.split(' ')
]
const initials='JPMRSTEAKCLVHDG'
export const grade=p=>p.slot===0?(p.xp>=32?'Cap.':'Tte.'):p.xp>=32?'Sgto.':p.xp>=12?'Cabo':'Sdo.'
export function loadout(slot){
  const capacity=slot===3?18:36
  return {slot,xp:slot?0:14,ammo:capacity,capacity}
}
export function enlist(u){
  const rng=random(991+u.id*43)
  u.men=offsets.map(([x,z],i)=>{
    const role=['Oficial','Sanitario','Ingeniero','Francotirador','Fusilero'][i]
    const id=u.id*5+i,side=u.team?-1:1
    const style=strideProfile(id)
    const name=initials[(id*7+u.group)%15]+'. '+names[u.team][(id+u.group*7)%25]
    const point={x:u.x+side*x,z:u.z+side*z}
    return {id,role,name,unit:u,team:u.team,...loadout(i),...(walkable(point)?point:uPoint(u)),aim:u.aim,
      hp:u.max/5,max:u.max/5,
      courage:.43+rng()*.5,morale:.8+rng()*.2,stress:0,cd:rng(),think:rng()*.25,
      state:'Vigila',motion:'idle',style,stride:style.start,fired:-Infinity,downAt:-Infinity,riseAt:-Infinity,moving:false,travel:movement(id,i),pace:.93+rng()*.14,drift:rng()*6.28,rng}
  })
}
const uPoint=u=>({x:u.x,z:u.z})
export function sync(u){
  u.hp=u.men.reduce((sum,p)=>sum+p.hp,0)
  u.stress=Math.max(...u.men.map(p=>p.hp?p.stress:0))
}
export function injure(game,unit,amount,from,report,victim){
  const living=unit.men.filter(p=>p.hp)
  if(!living.length)return
  const target=victim?.hp?victim:living.sort((a,b)=>dist(a,from)-dist(b,from))[0]
  const area=amount>12
  for(const p of living){
    const range=dist(target,p)
    const factor=protection(p,from,game)
    const dmg=(p===target?amount*(area?.62:1):area?amount*.24*Math.max(0,1-range/23):0)*factor
    p.stress=clamp(p.stress+(dmg*.055+.13*Math.max(0,1-range/18))*(1.36-p.courage*.65),0,1)
    if(dmg>0||range<12){p.lastThreat=from;p.underFire=game.time+4}
    p.hp=Math.max(0,p.hp-dmg)
    if(!p.hp){
      p.state='Caído';p.target=null;p.aid=null
      if(!p.revived){
        p.state='Herido'
        game.wounded.push({owner:unit,person:p,x:p.x,z:p.z,time:38,progress:0})
        if(!unit.team)report(p.name+' herido · Acerca un sanitario')
      }
    }
  }
  sync(unit)
}
function think(p,game){
  const u=p.unit,range=p.slot===3?228:164
  p.think=.24+p.rng()*.21
  p.target=null
  let score=Infinity
  if(!u.observe)for(const v of game.units){
    if(!v.hp||v.carrier||v.team===p.team||dist(p,v)>range+40)continue
    for(const enemy of v.men||[v]){
      if(!enemy.hp)continue
      const d=dist(p,enemy)
      const priority=d+(v.tank?65:0)-(u.focus===v?500:0)-(p.slot===3&&enemy.slot===0?50:0)+p.rng()*19
      if(d<=range&&priority<score&&sight(p,enemy)){score=priority;p.target=enemy}
    }
  }
  if(!p.target&&u.target?.left!==undefined)p.target=u.target
  p.goal=formation(p)
  if(u.dig||u.halt||u.moving||p.aid||dist(p,u)>24)return
  const threat=p.target||(p.underFire>game.time&&p.lastThreat)
  if(!threat)return
  let best=protection(p.goal,threat,game)
  // Compare individual positions in the firing line, woodland and behind wrecks.
  for(const b of game.bays){
    if(dist(u,b)>27)continue
    const q={x:b.x,z:b.z+(p.slot-2)*4.5}
    const value=protection(q,threat,game)
    if(value<best&&walkable(q)&&sight(p,q)){best=value;p.goal=q}
  }
  for(let i=0;i<8&&best>.35;i++){
    const a=i*.785+p.drift,r=7+(1-p.courage)*13
    const q={x:u.x+r*Math.cos(a),z:u.z+r*Math.sin(a)}
    if(!walkable(q)||!sight(p,q))continue
    const value=protection(q,threat,game)
    if(value<best){best=value;p.goal=q}
  }
  if(best>.46){
    const corner=nearbyCorner(p,threat)
    if(corner){p.goal=corner;return}
  }
  if(best===1&&p.stress>p.courage){
    const d=dist(u,threat)||1
    const q={x:u.x+(u.x-threat.x)*14/d,z:u.z+(u.z-threat.z)*14/d}
    if(walkable(q)&&sight(p,q))p.goal=q
  }
}
function walk(p,q,dt){
  p.moving=false
  if(dist(p,q)<=arrival(p)||p.motion==='aid'){p.travel.speed=0;return}
  const speed=travelSpeed(p,q,dt)
  function towards(goal){
    const f=Math.min(1,dt*speed/(dist(p,goal)||1))
    return {x:p.x+(goal.x-p.x)*f,z:p.z+(goal.z-p.z)*f}
  }
  let next=towards(q)
  if(!walkable(next)){
    if(!p.path?.length||dist(p.path.at(-1),q)>18)p.path=route(p,q)
    if(p.path.length&&dist(p,p.path[0])<1)p.path.shift()
    if(!p.path.length)return
    next=towards(p.path[0])
  }else p.path=null
  if(!walkable(next))return
  const delta=dist(p,next)
  p.moving=delta>.0001
  if(p.moving){
    p.travel.speed=delta/dt
    p.heading=Math.atan2(next.z-p.z,next.x-p.x)
    advanceStride(p,delta,dt)
    Object.assign(p,next)
  }
}
export function aid(game,dt,report){
  for(const w of game.wounded){
    if(w.done)continue
    w.time-=dt
    if(w.time<=0||!w.owner.hp){
      w.done=true;w.person.state='Caído'
      if(w.helper)w.helper.aid=null
      continue
    }
    const canHelp=p=>p.hp&&!p.unit.carrier&&!p.unit.boarding&&!p.unit.dig&&!p.unit.path.length&&p.stress<.64&&
      (!p.target||p.slot===1)&&dist(p,w)<(p.slot===1?57:32)&&sight(p,w)
    if(w.helper&&!canHelp(w.helper)){w.helper.aid=null;w.helper=null}
    if(!w.helper){
      let score=Infinity
      for(const u of game.units){
        if(!u.men||!u.hp||u.team!==w.owner.team||dist(u,w)>75)continue
        for(const p of u.men){
          if(p.aid||!canHelp(p))continue
          const cost=dist(p,w)+(p.slot===1?0:48)
          if(cost<score){score=cost;w.helper=p}
        }
      }
    }
    const p=w.helper
    if(!p)continue
    p.aid=w;p.unit.aid=w
    if(dist(p,w)>4)continue
    w.progress+=dt*(p.slot===1?2:1)
    if(w.progress>=6-1e-8){
      w.done=true;p.aid=null;p.xp+=8
      const man=w.person
      man.revived=true;man.hp=man.max*.68;man.stress=.37;man.state='Recuperado'
      sync(w.owner)
      if(!p.team)report(p.name+' ha atendido a '+man.name)
    }
  }
}
export function soldiers(u,dt,game,hit,fx,sound){
  const command=u.men[0].hp>0
  for(const p of u.men){
    if(!p.hp)continue
    p.stress=Math.max(0,p.stress-dt*(command?.27:.18))
    p.morale=clamp(.35+p.courage*.46+u.hp/u.max*.18+(command?.1:0)-p.stress*.69+p.xp*.002,0,1)
    p.think-=dt;p.cd-=dt
    const exerting=p.moving&&(p.motion==='run'||p.motion==='low')
    p.travel.effort=clamp(p.travel.effort+dt*(exerting?.024:-.094),0,1)
    if(u.boarding){
      p.fromX=p.x;p.fromZ=p.z;p.strideStep=0
      p.travel.order=p.travel.point=p.travel.station=null
      p.motion=dist(p,p.pickup)>4?'run':'walk';p.aiming=false;p.target=null;p.state='Embarcando'
      walk(p,p.pickup,dt)
      if(!p.moving)p.motion='idle'
      p.aim=p.heading??u.yaw
      continue
    }
    if(p.think<=0||!p.goal)think(p,game)
    const t=p.target?.hp&&!p.target.unit?.carrier?p.target:null
    const threat=t||(p.underFire>game.time&&p.lastThreat)
    const goal=travelGoal(p,game,threat)
    p.corner=threat?cornerSide(p,threat):0
    p.hidden=!!occupiedBay(p,game.bays)||cover(p)||!!(threat&&protection(p,threat,game)<1)
    p.motion=posture(p,game,t,goal)
    // The simulation is fixed at 30 Hz. Retain one step for the renderer.
    p.fromX=p.x;p.fromZ=p.z;p.strideStep=0
    walk(p,goal,dt)
    const direction=t||p.aid||(!p.moving&&threat)
    p.aim=direction?Math.atan2(direction.z-p.z,direction.x-p.x):p.moving?p.heading:u.bay?(u.bay.face<0?Math.PI:0):u.aim
    p.state=p.aid?(p.moving?'Al rescate':'Atiende'):u.dig?'Cava':!p.ammo?'Sin munición':activity[p.motion]
    if(u.observe||!p.aiming||game.time<p.readyAt||p.cd>0||p.morale<.24||!sight(p,t))continue
    const sniper=p.slot===3
    p.cd=(sniper?2.75:.84+p.rng()*.42)*(1.45-p.morale*.52)/(1+Math.min(.22,p.xp*.004))
    p.ammo--;p.state='Dispara';p.fired=game.time
    fx(p,'shot',.105,{tx:t.x,tz:t.z,tank:false,shooter:p})
    if(p.slot===0||sniper)sound('shot',p)
    const exposure=t.prone?.76:t.motion==='low'?.9:1
    if(p.rng()<exposure*(.65+p.morale*.27-(p.moving?.13:0)+Math.min(.1,p.xp*.003))){
      const target=t.unit||t
      hit(target,(target.tank?.97:sniper?9:3.65)*(.88+p.rng()*.24),p,t.unit?t:null)
      p.xp+=t.hp?1:5
    }else if(t.unit){t.stress=Math.min(1,t.stress+.12);t.underFire=game.time+2;t.lastThreat=p}
  }
  sync(u)
}
