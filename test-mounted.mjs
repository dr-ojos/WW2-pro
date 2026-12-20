import assert from 'node:assert/strict'
import {battle} from './src/battle.js'
import {mountedFire,rounds,supplyMounts} from './src/mounted-fire.js'
import {sight} from './src/world.js'

for(const kind of ['jeep','truck','zis5']){
  const g=battle()
  assert(g.request(kind))
  const v=g.units.at(-1),mg=!v.truck
  const enemies=g.units.filter(u=>u.team&&u.men)
  const [left,right]=enemies
  v.yaw=0
  function place(u,x,z){
    Object.assign(u,{x:v.x+x,z:v.z+z,visible:true})
    for(const p of u.men)Object.assign(p,{x:u.x,z:u.z,ammo:0})
  }
  place(left,mg?64:0,mg?0:-64)
  place(right,mg?-64:0,64)
  const shots=[],sounds=[]
  const tick=seconds=>{
    for(let j=0;j<seconds*30;j++){
      g.time+=1/30
      mountedFire(v,1/30,g,()=>{},(p,type,life,e)=>shots.push({w:e.shooter,t:g.time}),
        (type,origin,count)=>sounds.push({type,count}))
    }
  }
  // In motion the driver follows orders and the mounts respect their arcs.
  v.moving=true
  const full=rounds(v)
  tick(3)
  assert.equal(full-rounds(v),shots.length)
  assert(shots.length>=5)
  assert.equal(new Set(shots.map(x=>x.w)).size,mg?1:5)
  if(mg){
    assert.equal(sounds.length,shots.filter((s,i)=>!i||s.t-shots[i-1].t>.8).length)
    assert(sounds.every(s=>s.type==='heavy'&&s.count>=4&&s.count<=7))
    assert(shots.some((s,i)=>i&&s.t-shots[i-1].t>.8))
    assert.equal(v.mounts[0].victim.unit,left)
  }else{
    assert.equal(sounds.length,shots.length)
    assert(sounds.every(s=>s.type==='shot'))
    for(const w of v.mounts)assert.equal(w.victim.unit,w.side===1?left:right)
  }
  const count=shots.length
  place(left,mg?-60:60,0);place(right,mg?-70:70,0)
  tick(2)
  assert.equal(shots.length,count)
  place(left,mg?64:0,mg?0:-64)
  left.visible=false
  tick(2)
  assert.equal(shots.length,count)
  left.visible=true
  const last=v.mounts.map(w=>w.rider.ammo)
  const belt=v.belt
  v.moving=false
  v.cargo=0 // Prevent the dismounted squad from drawing fresh rounds before reboarding.
  assert(g.transport(v))
  tick(1)
  assert.equal(shots.length,count)
  left.hp=right.hp=0
  const step=seconds=>{for(let i=0;i<seconds*30;i++)g.step(1/30)}
  step(2)
  assert.equal(v.passengers,0)
  assert.equal(rounds(v),0)
  const u=v.lastSquad
  assert.deepEqual(u.men.slice(0,last.length).map(p=>p.ammo),last)
  assert(g.transport(v,u))
  step(4)
  assert.equal(v.passengers,v.seats)
  assert.equal(v.belt,belt)
  v.mounts.forEach((w,i)=>assert.equal(w.rider,u.men[i]))
  assert(supplyMounts(v))
  assert(rounds(v)>full-count)
  for(const w of v.mounts)w.rider.ammo=0
  if(mg)v.belt=0
  left.hp=90;left.visible=true
  tick(2)
  assert.equal(shots.length,count)
  console.log(kind,count,' disparos, sectores, embarque, munición y suministro')
}

// Exercise the actual order, sight, damage and tracer paths together.
for(const kind of ['jeep','truck','zis5']){
  const g=battle()
  assert(g.request(kind))
  const v=g.units.at(-1),enemy=g.units.find(u=>u.team&&u.men)
  for(const u of g.units)if(u!==enemy&&u!==v&&u.tank)u.hp=0
  Object.assign(v,{x:-845,z:5,yaw:0})
  Object.assign(enemy,{x:-775,z:5,visible:true})
  for(const p of enemy.men)Object.assign(p,{x:enemy.x,z:enemy.z,ammo:0})
  assert(sight(v,enemy))
  const hp=enemy.hp
  g.order([v],enemy,enemy)
  let fired=false
  for(let j=0;j<120;j++){
    g.step(1/30)
    fired ||= g.effects.some(e=>e.type==='shot'&&v.mounts.includes(e.shooter))
  }
  assert(fired&&enemy.hp<hp)
  assert.equal(v.x,-845)
  console.log(kind,'orden, giro, fuego y daño en partida')
}
