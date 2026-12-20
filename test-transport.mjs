import {battle} from './src/battle.js'
import {seats} from './src/transport.js'
import assert from 'node:assert/strict'
for(const [kind,n] of Object.entries(seats)){
  const g=battle(),tick=seconds=>{for(let i=0;i<seconds*30;i++)g.step(1/30)}
  assert(g.request(kind))
  const v=g.units.at(-1),total=g.units.length
  assert.equal(v.passengers,n)
  assert(g.transport(v))
  assert(!g.transport(v))
  g.order([v],{x:0,z:0})
  assert.equal(v.path.length,0)
  tick(3)
  const u=v.lastSquad
  assert.equal(u.men.length,n)
  assert.equal(v.passengers,0)
  u.men[1].xp=31
  u.men[1].hp=8
  assert(g.transport(v,u))
  tick(4)
  assert.equal(v.passengers,n)
  assert.equal(u.carrier,v)
  assert(!u.visible)
  g.order([v,u],{x:v.x+30,z:v.z})
  assert(!g.transport(v))
  tick(3)
  assert.equal(v.x,u.x)
  assert(g.transport(v))
  tick(3)
  assert.equal(v.lastSquad,u)
  assert.equal(u.men[1].xp,31)
  assert.equal(u.men[1].hp,8)
  assert.equal(g.units.length,total+1)
  assert(u.visible)
  assert(g.transport(v,u))
  tick(4)
  g.shells.push({x:v.x,z:v.z,force:900,radius:8,delay:0})
  tick(.1)
  assert(!v.hp&&u.visible&&!u.carrier)
  console.log(kind,n,'pasajeros, embarque, movimiento, desembarque y evacuación')
}

// Other squads can board, but men left behind cannot be silently reassigned.
{
  const g=battle(),tick=seconds=>{for(let i=0;i<seconds*30;i++)g.step(1/30)}
  assert(g.request('jeep'))
  const v=g.units.at(-1),other=g.units.find(u=>!u.team&&u.men&&u.group===1)
  assert(g.transport(v))
  tick(3)
  const unit=v.lastSquad
  assert(!g.transport(v,other))
  assert(g.transport(v,unit))
  g.cancelPickup(v)
  assert(!unit.boarding&&!v.pickup&&unit.visible)
  const hurt=unit.men[1]
  hurt.hp=0
  g.wounded.push({person:hurt,owner:unit,x:hurt.x,z:hurt.z,time:38,progress:0})
  assert(!g.transport(v,unit))
  g.wounded[0].done=true
  assert(g.transport(v,unit))
  tick(4)
  assert.equal(v.passengers,2)
  assert(!unit.visible&&unit.carrier===v)
  // Embarked infantry cannot take a sector, even if the jeep is on it.
  const site=g.bases[0]
  for(const enemy of g.units.filter(u=>u.team))enemy.hp=0
  Object.assign(v,{x:site.x,z:site.z})
  tick(1)
  assert.equal(site.progress,0)
  assert(g.transport(v))
  tick(3)
  assert.equal(hurt.hp,0)
  assert.equal(unit.men.filter(p=>p.hp).length,2)
  assert(site.progress>0)
}
