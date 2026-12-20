import {dist,sight,walkable} from './world.js'
import {startle} from './posture.js'

export const releaseTime=.8,recoveryTime=1.33,blastRadius=15
const minRange=22,maxRange=72

function available(p,time){
  const u=p.unit
  return p.hp&&p.grenades&&!p.aid&&!p.pulled&&!p.indoorPath?.length&&!(p.shock>time)&&
    !u.carrier&&!u.boarding&&!u.garrison&&!u.entering&&!u.dig&&!u.observe
}
function safe(game,team,q){
  return !game.units.some(u=>u.team===team&&u.hp&&!u.carrier&&
    (u.seats?dist(u,q)<blastRadius+3:u.men?.some(p=>p.hp&&dist(p,q)<blastRadius+3)))
}
function reaches(p,q){
  const d=dist(p,q)
  return d>=minRange&&d<=maxRange&&sight(p,q)
}
function begin(game,p,q,manual){
  const u=p.unit
  const g={x:q.x,z:q.z,team:u.team,thrower:p,start:game.time,manual,
    flight:.82+.009*dist(p,q),grenade:true}
  game.grenades.push(g)
  u.thrower=p;p.throwing=g
  if(p.prone){p.prone=false;p.riseAt=game.time}
  p.stayDown=0;p.aiming=p.moving=p.reacting=false
  p.aim=Math.atan2(q.z-p.z,q.x-p.x)
  p.firePlan=null;p.motion='throw';p.state='Prepara granada'
  p.fromX=p.x;p.fromZ=p.z;p.strideStep=0
}

// Use the same eligibility check for the cursor and the actual order.
export function grenadeAim(game,list,q){
  if(!walkable(q))return {error:'Terreno bloqueado'}
  if(!safe(game,0,q))return {error:'Aliados cerca'}
  let best,range=Infinity,ready=false
  for(const u of list){
    if(u.team||u.thrower||u.nextGrenade>game.time)continue
    for(const p of u.men||[]){
      if(!available(p,game.time))continue
      ready=true
      const d=dist(p,q)
      if(d<range&&reaches(p,q)){best=p;range=d}
    }
  }
  return best?{person:best}:{error:ready?'Sin tiro · 22–72 m':'Sin lanzador listo'}
}

export function autoGrenade(game,p,t){
  const u=p.unit
  if(!t?.unit||!t.hp||t.unit.garrison||u.thrower||u.nextGrenade>game.time||
    !available(p,game.time)||p.prone||p.underFire>game.time||p.morale<.35||game.time-p.fired<.32||
    !reaches(p,t)||!walkable(t)||!safe(game,u.team,t))return false
  // Commit to a patch of ground. The projectile cannot follow a fleeing target.
  if(game.grenades.some(g=>g.team===u.team&&dist(g,t)<blastRadius*1.5))return false
  begin(game,p,t,false)
  return true
}

export function handGrenades(game,report,sound,fx,hit){
  const list=game.grenades=[]
  game.throwGrenade=(units,q)=>{
    if(game.result)return false
    const {person,error}=grenadeAim(game,units,q)
    if(!person){report(error);return false}
    begin(game,person,q,true)
    report(person.name+' · Granada')
    return true
  }
  function blast(g){
    sound('grenade',g)
    fx(g,'grenade',2.4)
    startle(game,g,blastRadius+8)
    for(const u of game.units){
      if(!u.hp||u.carrier)continue
      if(u.men){
        let closest,d=blastRadius
        for(const p of u.men){
          if(!p.hp)continue
          const r=dist(p,g)
          if(r<d&&sight(g,p)){closest=p;d=r}
        }
        if(closest)hit(u,32,g,closest)
      }else if(u.seats&&dist(u,g)<blastRadius&&sight(g,u)){
        hit(u,21*(1-dist(u,g)/blastRadius),g)
      }
    }
  }
  return ()=>{
    for(let i=list.length-1;i>=0;i--){
      const g=list[i],p=g.thrower,u=p.unit,age=game.time-g.start
      if(!g.released){
        if(!available(p,game.time)||!g.manual&&p.underFire>game.time||p.throwing!==g||!reaches(p,g)||!safe(game,u.team,g)){
          if(g.manual)report('Lanzamiento cancelado')
          p.throwing=u.thrower=null
          list.splice(i,1)
          continue
        }
        if(age+1e-8<releaseTime)continue
        g.released=true
        g.origin={x:p.x,z:p.z}
        p.grenades--;p.cd=Math.max(.85,p.cd)
        u.nextGrenade=game.time+8
        sound('throw',p)
      }
      if(age>=recoveryTime||!p.hp||u.boarding||p.aid||p.shock>game.time||p.underFire>game.time){
        if(p.throwing===g){p.throwing=u.thrower=null;p.think=0}
      }
      const landed=age-releaseTime-g.flight
      if(landed>=0&&!g.bounced){g.bounced=true;sound('bounce',g)}
      if(landed>=.68){list.splice(i,1);blast(g)}
    }
  }
}
