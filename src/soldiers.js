import {trenchX,inTrench} from './trench-line.js'
import {autoGrenade,blastRadius} from './grenades.js'
import {firingPosition,shiftWindow} from './firing-position.js'
import {coordinate,flankGoal,coverShot} from './flank.js'
import {watch,watchGoal} from './watch.js'
import {assign,release,treating,beginDrag,pull} from './rescue.js'
import {moveInside} from './garrison.js'
import {random,dist,sight,walkable,clamp,cover,route} from './world.js'
import {posture,activity,advanceStride,strideProfile,arrival,incoming,nearMiss} from './posture.js'
import {formation,movement,offsets,travelGoal,travelSpeed} from './squad-motion.js'
import {protection,occupiedBay,cornerSide} from './fieldcraft.js'

const names=[
  'Miller Davis Brooks Moore Nelson Clark Cole Evans Jones Baker Hall Price Walker Reid King Lee Taylor Brown Allen Ross Ford Bell Wright Ward Boyd'.split(' '),
  'Becker Weber Koch Wolf Klein Bauer Hahn Braun Roth Hartmann Keller Weiss Koch Maier Lange Kraus Engel Frank Winter Richter Müller Stein Haas König Schulz'.split(' ')
]
const initials='JPMRSTEAKCLVHDG'
export const grade=p=>p.slot===0?(p.xp>=32?'Cap.':'Tte.'):p.xp>=32?'Sgto.':p.xp>=12?'Cabo':'Sdo.'
export function loadout(slot){
  const capacity=slot===3?18:36
  return {slot,grenades:1,xp:slot?0:14,ammo:capacity,capacity}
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
      state:'Vigila',motion:'idle',style,watch:watch(id,style.stance),stride:style.start,fired:-Infinity,downAt:-Infinity,riseAt:-Infinity,moving:false,travel:movement(id,i),pace:.93+rng()*.14,drift:rng()*6.28,rng}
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
    const range=from.grenade?dist(from,p):dist(target,p)
    if(from.grenade&&(range>=blastRadius||!sight(from,p)))continue
    const factor=protection(p,from,game)
    const dmg=from.grenade?amount*(1-range/blastRadius)*factor*(p.prone?.62:1):
      (p===target?amount*(area?.62:1):area?amount*.24*Math.max(0,1-range/23):0)*factor
    p.stress=clamp(p.stress+(dmg*.055+.13*Math.max(0,1-range/18))*(1.36-p.courage*.65),0,1)
    if(dmg>0||range<12)incoming(p,from,game.time,4)
    p.hp=Math.max(0,p.hp-dmg)
    if(!p.hp){
      p.state='Caído';p.target=null;p.aid=null;p.aiming=p.moving=false
      if(!p.revived){
        p.state='Herido'
        game.wounded.push({owner:unit,person:p,x:p.x,z:p.z,time:38,progress:0,fellAt:game.time,building:unit.garrison||null})
        if(!unit.team)report(p.name+' herido · Pide auxilio')
      }
    }
  }
  sync(unit)
  return target
}
function think(p,game){
  const u=p.unit,range=p.slot===3?228:164
  p.think=.24+p.rng()*.21
  p.target=null
  let score=Infinity
  const rescue=u.rescue
  const attacker=rescue?.person.lastThreat
  if(!u.observe)for(const v of game.units){
    if(!v.hp||v.carrier||v.team===p.team||dist(p,v)>range+40)continue
    for(const enemy of v.men||[v]){
      if(!enemy.hp)continue
      const d=dist(p,enemy)
      const covering=rescue&&(enemy===attacker||v===attacker||enemy.target===rescue.helper||v.target===rescue.helper.unit)
      const priority=d-(covering?145:0)+(v.tank?65:0)-(u.focus===v?500:u.flank?.target===v?115:0)-(p.slot===3&&enemy.slot===0?50:0)+p.rng()*19
      if(d<=range&&priority<score&&sight(p,enemy)){score=priority;p.target=enemy}
    }
  }
  if(!p.target&&u.target?.left!==undefined)p.target=u.target
  if(u.garrison){shiftWindow(p,game,range);p.goal=p.post;return}
  if(u.flank?.men.includes(p)&&p.ammo){p.goal=u.flank.posts.get(p)||formation(p);return}
  p.goal=firingPosition(p,game,formation(p),range)
}
function walk(p,q,dt){
  p.moving=false
  if(dist(p,q)<=arrival(p)||p.motion==='aid'||p.motion==='prone'){p.travel.speed=0;return}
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
    w.fromX=w.x;w.fromZ=w.z
    w.time-=dt
    if(w.time<=0||!w.owner.hp){
      w.done=true;w.person.state='Caído'
      release(w)
      continue
    }
    assign(w,game)
    const p=w.helper
    if(!p)continue
    p.unit.aid=w
    for(const u of [w.owner,p.unit]){
      if(u.observe||u.dig||u.entering||u.boarding||u.carrier||u.orderedAt>w.fellAt&&u.path.length)continue
      if(!u.rescue||w.drag)u.rescue=w
    }
    if(!treating(p)||p.shock>game.time)continue
    if(w.destination){beginDrag(w);continue}
    w.person.state='En atención'
    w.progress+=dt*(p.slot===1?2:1)
    if(w.progress>=6-1e-8){
      w.done=true;release(w);p.xp+=8
      const man=w.person
      man.goal=man.path=man.target=null;man.think=0;man.travel.station=null
      man.revived=true;man.hp=man.max*.68;man.stress=.37;man.state='Recuperado'
      sync(w.owner)
      if(!p.team)report(p.name+' ha atendido a '+man.name)
    }
  }
}
// Keep the aim point at trigger time, even if the casualty is moved or
// the squad leaves its building before the next rendered frame.
export function smallShot(fx,origin,shooter,target,hit,mg,time){
  const {x:tx,z:tz}=target
  fx(origin,'shot',1.05,{tx,tz,shooter,target,hit,mg,tank:false,
    low:target.prone,station:target.unit?.garrison,from:origin.unit?.garrison,
    seed:Math.round(time*997+origin.x*431+origin.z*97+tx*31+tz*11)>>>0})
  if(hit&&target.unit){
    target.struckAt=time+Math.min(.135,dist(origin,target)/1470)
    target.struckFrom=Math.atan2(origin.z-tz,origin.x-tx)
  }
}
export function soldiers(u,dt,game,hit,fx,sound){
  coordinate(u,game)
  const command=u.men[0].hp>0
  for(const p of u.men){
    if(!p.hp)continue
    p.stress=Math.max(0,p.stress-dt*(command?.27:.18))
    p.morale=clamp(.35+p.courage*.46+u.hp/u.max*.18+(command?.1:0)-p.stress*.69+p.xp*.002,0,1)
    p.think-=dt;p.cd-=dt
    const exerting=p.moving&&(p.motion==='run'||p.motion==='low')
    p.travel.effort=clamp(p.travel.effort+dt*(exerting?.024:-.094),0,1)
    if(u.moving||p.aid||u.garrison||u.boarding||u.dig||u.halt)p.firePlan=null
    if(p.indoorPath?.length){
      moveInside(p,dt)
      if(p.aid)p.state='Al rescate'
      continue
    }
    if(u.boarding){
      p.fromX=p.x;p.fromZ=p.z;p.strideStep=0
      p.travel.order=p.travel.point=p.travel.station=null;p.travel.holding=false
      p.motion=dist(p,p.pickup)>4?'run':'walk';p.aiming=false;p.target=null;p.state='Embarcando'
      walk(p,p.pickup,dt)
      if(!p.moving)p.motion='idle'
      p.aim=p.heading??u.yaw
      continue
    }
    if(p.aid?.drag){
      const delta=pull(p,dt,game.time)
      advanceStride(p,delta,dt)
      continue
    }
    if(p.covering!==u.rescue){
      p.covering=u.rescue;p.think=0
    }
    if(p.think<=0||!p.goal)think(p,game)
    const t=p.target?.hp&&!p.target.unit?.carrier?p.target:null
    if(p.throwing||autoGrenade(game,p,t)){
      p.fromX=p.x;p.fromZ=p.z;p.strideStep=0
      p.state=p.throwing.released?'Lanza granada':'Prepara granada'
      continue
    }
    const threat=p.underFire>game.time&&p.lastThreat||t||(u.moving&&u.contactThreat)
    const flank=flankGoal(p,game.time)
    const assigned=flank||(u.garrison?p.aid?.site||p.post:travelGoal(p,game,threat))
    const goal=watchGoal(p,assigned,game,dt)
    p.corner=threat&&!u.garrison?cornerSide(p,threat):0
    p.hidden=!!u.garrison||cover(p)||(threat?protection(p,threat,game)<1:!!occupiedBay(p,game.bays))
    p.motion=posture(p,game,t,goal)
    p.nearBay=game.bays.find(b=>Math.abs(b.z-p.z)<20&&inTrench(b,p.z,-.5)&&Math.abs(trenchX(b,p.z)-p.x)<15)
    // The simulation is fixed at 30 Hz. Retain one step for the renderer.
    p.fromX=p.x;p.fromZ=p.z;p.strideStep=0
    if(u.garrison)p.moving=false
    else walk(p,goal,dt)
    const direction=p.aid?(p.moving?null:p.aid):t||(!p.moving&&threat)
    p.aim=direction?Math.atan2(direction.z-p.z,direction.x-p.x):p.moving?p.heading:p.post?Math.atan2(p.post.nz,p.post.nx):u.bay?(u.bay.face<0?Math.PI:0):u.aim
    p.state=p.aid?(p.motion==='aid'?'Atiende':'Al rescate'):
      u.dig?'Cava':p.prone?activity[p.motion]:!p.ammo?'Sin munición':
      flank&&p.moving?(u.flank.side>0?'Flanquea por la derecha':'Flanquea por la izquierda'):
      p.firePlan?.moving&&p.moving?'Cambia de posición':p.covering&&t&&!p.moving?'Cubre rescate':
      p.travel.holding?'Cubre el avance':activity[p.motion]
    if(u.observe||!p.aiming||game.time<p.readyAt||p.cd>0||p.morale<.24||!sight(p,t))continue
    const sniper=p.slot===3
    p.cd=(sniper?2.75:.84+p.rng()*.42)*(1.45-p.morale*.52)/(1+Math.min(.22,p.xp*.004))
    p.ammo--;p.state=p.covering||coverShot(p,t,game.time)?'Fuego de cobertura':'Dispara';p.fired=game.time
    sound('shot',p)
    const exposure=t.prone?.76:t.motion==='low'?.9:1
    const success=p.rng()<exposure*(.65+p.morale*.27-(p.moving?.13:0)+Math.min(.1,p.xp*.003))
    smallShot(fx,p,p,t,success,false,game.time)
    if(success){
      const target=t.unit||t
      hit(target,(target.tank?.97:sniper?9:3.65)*(.88+p.rng()*.24),p,t.unit?t:null)
      p.xp+=t.hp?1:5
    }else if(t.unit){t.stress=Math.min(1,t.stress+.12);nearMiss(t,p,game.time)}
  }
  sync(u)
}
