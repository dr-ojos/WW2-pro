import assert from 'node:assert/strict'
import {battle} from './src/battle.js'
import {grenadeAim,releaseTime} from './src/grenades.js'
import {walkable,sight} from './src/world.js'

function encounter(){
  const calls=[]
  const game=battle(undefined,(type,p)=>calls.push({type,team:p.team,time:game.time}))
  const first=[0,1].map(team=>game.units.find(u=>u.team===team&&u.men))
  for(const u of game.units){
    if(!first.includes(u)){u.hp=0;continue}
    Object.assign(u,{x:u.team?-786:-816,z:5,visible:true,halt:true})
    for(const p of u.men)Object.assign(p,{x:u.x,z:5+(p.slot-2)*4,ammo:0,aim:u.team?Math.PI:0})
  }
  const tick=n=>{for(let i=0;i<n;i++)game.step(1/30)}
  return {game,calls,tick,a:first[0],b:first[1]}
}
{
  const {game,calls,tick,a,b}=encounter()
  tick(1)
  assert.equal(game.grenades.length,2)
  const throwers=game.grenades.map(g=>g.thrower)
  assert(throwers.every(p=>p.motion==='throw'&&p.grenades===1))
  tick(25)
  assert(throwers.every(p=>p.grenades===0))
  assert.equal(a.hp+b.hp,a.max+b.max)
  tick(80)
  for(const team of [0,1]){
    const events=calls.filter(e=>e.team===team&&['throw','bounce','grenade'].includes(e.type))
    assert.deepEqual(events.map(e=>e.type),['throw','bounce','grenade'])
    assert(events[0].time>=releaseTime&&events[2].time-events[1].time>.63)
  }
  assert(!game.grenades.length&&a.hp<a.max&&b.hp<b.max)
  assert(!a.thrower&&!b.thrower)
  console.log('Dos lanzamientos, dos rebotes, dos explosiones y daño en ambos bandos')
}
{
  const {game,calls,tick,a,b}=encounter()
  game.setObserve([a,b],true)
  tick(8)
  assert.equal(game.grenades.length,0)
  assert(!game.throwGrenade([a],b))
  game.setObserve([a],false)
  assert(!game.throwGrenade([a],a))
  assert(!game.throwGrenade([a],{x:-700,z:5}))
  const truck={team:0,hp:50,seats:5,x:b.x,z:b.z}
  game.units.push(truck)
  assert(!game.throwGrenade([a],b))
  game.units.pop()
  assert(game.throwGrenade([a],b))
  const p=a.thrower
  tick(8);game.setObserve([a],true);tick(40)
  assert(!calls.length&&p.grenades===1&&!p.throwing&&!game.grenades.length)
  game.setObserve([a],false)
  assert(game.throwGrenade([a],b))
  const second=a.thrower;tick(26)
  assert(!game.throwGrenade([a],b))
  assert.equal(game.grenades[0].released,true)
  game.setObserve([a],true)
  tick(80)
  assert.equal(calls.filter(e=>e.type==='grenade').length,1)
  assert(a.hp===a.max&&b.hp<b.max)
  assert.equal(second.grenades,0)
  game.posts.push({kind:'depot',hp:100,x:a.x,z:a.z,left:0})
  tick(240)
  assert.equal(second.grenades,1)
  console.log('Seguridad, observación, cancelación antes de soltar y detonación independiente')
}
{
  const {game,a}=encounter()
  const h=game.blocks.find(h=>h.angle===0&&h.w<48&&walkable({x:h.x-h.w/2-9,z:h.z})&&walkable({x:h.x+h.w/2+9,z:h.z}))
  const q={x:h.x+h.w/2+9,z:h.z}
  for(const p of a.men)Object.assign(p,{x:h.x-h.w/2-9,z:h.z})
  assert(!sight(a.men[0],q))
  assert(!grenadeAim(game,[a],q).person)
  console.log('Sin lanzamientos a través de edificios')
}
