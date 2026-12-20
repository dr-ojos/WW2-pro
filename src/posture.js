import {treating} from './rescue.js'
import {dist,random,sight} from './world.js'
import {metre,stature} from './scale.js'

// Movement is measured in travelled distance. The simulation compresses travel
// time, so place an upper bound on cadence when a straggler catches up.
export const gait={
  drag:[1.06,1.6],walk:[1.45,1.35],sneak:[1.04,1.35],run:[2.44,2.02],low:[2.38,2.08],crawl:[1.04,1.06],limp:[1.17,1.36]
}
// Separate from combat RNG. Spread the five cadences across each squad,
// changing the order and starting foot between squads.
export function strideProfile(id){
  const squad=Math.floor(id/5),slot=id%5
  const rng=random(Math.imul(id+1,0x9e3779b1))
  const rank=(slot*(1+squad%4)+squad)%5-2
  return {
    stance:rank+2,
    start:(squad*.618034+slot*.381966+.08*rng())%1,
    tempo:1+.036*rank+.022*(rng()-.5),pulse:1.3+rng(),
    lift:.9+.2*rng(),width:.024*(rng()-.5),lean:.077*(rng()-.5),
    swing:.84+.32*rng(),carry:.046*(rng()-.5)
  }
}
export const soldierScale=p=>metre*stature(p.drift)
// Shorter steps at a jog keep the recovery leg moving at a natural cadence.
export const runningStride=(mode,speed)=>Math.max(1.89,gait[mode][0]-.32*Math.max(0,3.9-speed))
export function advanceStride(p,delta,dt){
  if(delta<=0||dt<=0){p.strideStep=0;return}
  const [length,limit]=gait[p.motion]||gait.walk
  if(p.motion==='run'||p.motion==='low'){
    const style=p.style??=strideProfile(p.id??0)
    p.runTime=(p.runTime||0)+dt
    const metres=delta/soldierScale(p)
    const tempo=style.tempo+.021*Math.sin(p.runTime*style.pulse+p.drift)
    // Faster recovery raises cadence a little and shortens ground contact.
    // The remainder of the travel happens in the flight phase.
    const rate=limit+Math.min(.46,Math.max(0,metres/dt-5.7)*.099)
    p.strideStep=Math.min(metres/runningStride(p.motion,metres/dt),dt*rate/stature(0))*tempo
    p.cycleDistance=metres/p.strideStep
  }else p.strideStep=Math.min(delta/(metre*length),dt*limit*(1+.052*Math.sin(p.drift)))
  p.stride=(p.stride+p.strideStep)%1
}
export function incoming(p,from,now,duration){
  if(!(p.underFire>now)){
    p.think=0
    p.duckUntil=now+.36+.16*p.travel.reaction
    p.firePlan=null
  }
  p.underFire=Math.max(p.underFire||0,now+duration)
  p.lastThreat=from
}

export function nearMiss(target,from,now){
  for(const p of target.unit.men){
    if(p.hp&&dist(p,target)<10)incoming(p,from,now,2)
  }
}

export function startle(game,pos,radius,source=pos){
  for(const u of game.units){
    if(!u.men||!u.hp||u.carrier||dist(pos,u)>radius+65)continue
    for(const p of u.men){
      const d=dist(p,pos)
      if(!p.hp||d>=radius)continue
      p.shock=game.time+.34+.49*(1-d/radius)+.08*Math.cos(p.drift)
      p.flinchSide=Math.sin(Math.atan2(pos.z-p.z,pos.x-p.x)-p.aim)>0?1:-1
      incoming(p,source,game.time,3)
      p.stress=Math.min(1,p.stress+(1-d/radius)*.38)
    }
  }
}
// The formation can advance less than the arrival tolerance in one tick
// (woods, suppression, slow orders). Do not alternate idle and sprint.
export const arrival=p=>p.aid?.destination?0:p.unit.moving?.01:.55
export function posture(p,game,target,goal){
  const u=p.unit,now=game.time,fire=p.underFire>now
  const alert=!!target||fire||u.seeking||p.alertUntil>now
  const stagger=p.shock>now,assault=!!u.focus?.hp
  const moving=dist(p,goal)>arrival(p)
  const hiding=p.hidden&&!moving&&!p.aid&&!u.dig
  const canDrop=!hiding&&(!p.aid||moving)&&!u.dig&&!u.garrison
  const threshold=.49+.34*p.courage+.09*p.morale+Math.min(.08,p.xp*.002)
  if(canDrop&&(fire||p.stress>threshold||stagger&&p.stress>.48))p.stayDown=now+.65+.55*(1-p.courage)
  // Finish the crawl into shelter even when the last burst has stopped.
  const seeking=moving&&(u.seeking||p.firePlan?.shelter||u.flank?.posts.get(p)?.safety<1||u.bay&&!u.moving)
  const down=!!(canDrop&&(p.stayDown>now||p.prone&&seeking)||p.prone&&now-p.downAt<.48)
  if(!down&&p.prone){
    p.riseAt=now
    if(hiding)p.duckUntil=now+.65
  }
  const peek=hiding&&!down&&target&&p.ammo&&p.morale>=.24&&!stagger&&!(p.duckUntil>now)&&
    (p.cd<.21||now-p.fired<.15)
  p.peek=!!peek
  p.duck=!!(down||stagger||p.aid||u.dig||fire||p.stress>.4||hiding||u.seeking||p.travel?.holding||target&&(p.covering||!moving&&p.firePlan?.braced))
  if(down&&!p.prone){p.downAt=now;p.riseAt=-Infinity}
  p.prone=down
  p.reacting=stagger
  // Brace on the elbows for a short burst, then continue crawling.
  const brace=down&&moving&&!p.aid&&!p.hidden&&target&&p.morale>=.24&&!stagger&&p.ammo&&
    now-p.downAt>1.2&&dist(p,goal)>3&&(p.cd<=0||now-p.fired<.16)&&sight(p,target)
  const ready=!!(target&&!stagger&&!p.aid&&!u.dig&&(!hiding||peek)&&p.ammo&&
    (!moving||brace||!down&&(p.cd<.29||now-p.fired<.21))&&(!down||now-p.downAt>=.48)&&now-p.riseAt>=.56)
  if(ready&&!p.aiming)p.readyAt=now+.1+.07*(1-p.courage)
  p.aiming=ready
  if(treating(p)&&!stagger)return 'aid'
  if(u.dig&&!moving)return 'dig'
  if(down)return now-p.downAt<.48?'drop':moving&&!brace?'crawl':'prone'
  if(hiding)return peek?'peek':'cover'
  if(stagger)return 'flinch'
  if(now-p.riseAt<.56)return 'rise'
  if(!moving)return p.duck?'kneel':target?'aim':'idle'
  if(p.hp<p.max*.4)return 'limp'
  if(u.seeking||fire||p.stress>.4||p.aid&&target)return 'low'
  if(u.flank?.posts.has(p)||u.moving&&p.travel?.alert)return 'low'
  if(assault||p.aid||dist(p,goal)>(p.motion==='run'?6:11))return 'run'
  if(alert)return 'sneak'
  return u.moving?'run':'walk'
}
export const activity={walk:'Marcha',run:'Corre',low:'Avanza agachado',sneak:'Acecha',drop:'Cuerpo a tierra',crawl:'Se arrastra',prone:'Tendido',rise:'Se incorpora',flinch:'Se protege',limp:'Cojea',kneel:'Rodilla en tierra',peek:'Se asoma',cover:'Cubierto',aim:'Apunta',idle:'Vigila'}
