import assert from 'node:assert/strict'
import {battle} from './src/battle.js'
import {injure,sync} from './src/soldiers.js'
import {nearMiss} from './src/posture.js'
import {dist,sight,walkable} from './src/world.js'
import {protection} from './src/fieldcraft.js'

function scenario(enemy=false){
  const g=battle(),u=g.units[11],v=g.units[14]
  for(const unit of g.units)if(unit!==u)unit.hp=0
  if(enemy){
    // A passive opponent keeps the whole squad in contact without
    // random casualties masking which soldier took over the rescue.
    Object.assign(v,{x:-265,z:5,hp:v.max,observe:true,halt:true})
    for(const p of v.men)Object.assign(p,{x:v.x,z:v.z,hp:1000})
  }
  function tick(n=1){for(let i=0;i<n;i++)g.step(1/30)}
  function wound(p){
    p.hp=1
    injure(g,u,6,v,()=>{},p)
    assert.equal(p.hp,0)
    return g.wounded.at(-1)
  }
  return {g,u,v,tick,wound}
}

{
  const {g,u,tick,wound}=scenario(true)
  g.order([u],{x:-220,z:5})
  const support=new Set(),moving=new Set()
  let overlap=0
  for(let i=0;i<150;i++){
    tick()
    if(u.men.some(p=>p.travel.holding)&&u.men.some(p=>p.moving))overlap++
    for(const p of u.men){
      if(p.travel.holding){
        assert(!p.moving)
        support.add(p)
      }
      if(p.motion==='low'&&p.moving)moving.add(p)
    }
  }
  assert(support.size>=4&&moving.size===5&&overlap>75)
  assert(u.x>-360&&u.men.every(p=>dist(p,u)<25))
  const w=wound(u.men[4]),x=u.x,medic=u.men[1]
  tick(45)
  assert(w.helper===medic&&medic.aid===w&&u.path.length&&u.x>x)
  assert(!medic.aiming)
  let pulling=0,shots=0
  for(let i=0;i<360&&!w.done;i++){
    tick()
    if(!w.drag)continue
    assert.equal(w.progress,0)
    assert(!medic.aiming&&medic.motion==='drag')
    assert(Math.abs(dist(medic,w)-2.85)<.001)
    shots+=u.men.filter(p=>p.fired===g.time&&p.covering===w).length
    pulling++
  }
  assert(pulling>40&&shots>0)
  assert(w.done&&w.person.revived&&!medic.aid&&u.moving)
  assert.equal(w.person.hp,w.person.max*.68)
  tick(155)
  assert(u.men.every(p=>dist(p,u)<26))
  console.log('Relevos, auxilio y regreso a la marcha bajo fuego',overlap,'/ 150')
}
{
  const {u,g,tick,wound}=scenario(true)
  g.order([u],{x:-220,z:5},null,true)
  tick(30)
  assert(!u.moving&&u.path.length&&u.men.every(p=>p.target))
  const w=wound(u.men[4])
  for(let i=0;i<300&&w.progress<1;i++)tick()
  assert.equal(w.helper?.slot,1)
  assert(w.progress>0)
  const progress=w.progress,second=wound(w.helper)
  tick(5)
  assert(w.helper&&w.helper.slot!==1&&!second.helper)
  assert.equal(u.men.filter(p=>p.aid).length,1)
  assert(w.progress>=progress)
  tick(250)
  assert(w.done&&w.person.revived)
  assert(second.helper&&!second.helper.aiming)
  g.order([u],{x:-510,z:5})
  tick(12)
  assert(u.moving&&!second.helper&&!u.men.some(p=>p.aid))
  console.log('Ataque detenido, sustitución del sanitario y retirada por orden')
}
{
  const {g,u,tick,wound}=scenario()
  const [,medic,man]=u.men
  for(const p of u.men)if(p!==medic&&p!==man)p.hp=0
  Object.assign(u,{x:130,z:-25})
  Object.assign(medic,{x:130,z:-40})
  Object.assign(man,{x:154,z:-10})
  sync(u)
  const w=wound(man)
  assert(!sight(medic,w))
  tick()
  assert(w.helper===medic&&w.path.length>0&&walkable(w.path[0]))
  for(let i=0;i<400&&!w.done;i++){
    tick()
    assert(walkable(medic)&&dist(medic,{x:medic.fromX,z:medic.fromZ})<.41)
    if(w.progress)assert(dist(medic,w)<3.6&&sight(medic,w))
  }
  assert(w.done&&man.revived)
  assert.equal(g.wounded.length,1)
  console.log('Rescate a la vuelta de la esquina de la estación')
}
{
  const {g,u,tick,wound}=scenario()
  const building=g.blocks[7]
  g.occupy([u],building)
  tick(360)
  assert(u.garrison===building)
  const w=wound(u.men[2])
  tick(320)
  assert(w.done&&w.person.revived)
  assert(u.men.every(p=>dist(p,p.post)<.01&&!p.aid))
  console.log('Auxilio dentro del edificio y retorno a las ventanas')
}
{
  const {g,u,v,tick}=scenario(true)
  g.bays=[{x:-362,z:5,face:1},{x:-385,z:5,face:-1}]
  tick(180)
  assert(u.men.every(p=>protection(p,v,g)===.34))
  for(const p of u.men)assert(u.men.every(m=>m===p||dist(p,m)>3))
  assert(u.men.some(p=>p.ammo<p.capacity))
  console.log('Cobertura orientada al adversario, separación y disparo')
}

{
  const {g,u,v,tick,wound}=scenario()
  const bay={x:-396,z:20,face:1}
  g.bays=[bay]
  tick(120)
  Object.assign(v,{x:-265,z:5,hp:v.max,observe:true,halt:true})
  for(const p of v.men)Object.assign(p,{x:v.x,z:v.z,hp:1000})
  const w=wound(u.men[4])
  let travelled=0,shots=0
  for(let i=0;i<850&&!w.done;i++){
    const last={x:w.x,z:w.z}
    tick()
    const delta=dist(last,w)
    assert(delta<.14)
    travelled+=delta
    if(w.done)break
    assert(dist(w,w.person)<.001)
    if(w.drag){
      assert(walkable(w)&&walkable(w.helper)&&w.progress===0)
      assert(Math.abs(dist(w,w.helper)-2.85)<.001)
      for(const p of [w,w.helper]){
        assert(Math.abs(p.z-bay.z)>=15||Math.abs(Math.abs(p.x-bay.x)-5)>=2)
      }
      shots+=u.men.filter(p=>p.fired===g.time&&p.covering===w).length
    }
    if(w.progress){
      assert(w.sheltered&&!w.drag)
      assert.equal(protection(w.person,v,g),.34)
      assert.equal(protection(w.helper,v,g),.34)
    }
  }
  assert(travelled>25&&shots>0&&w.person.revived&&!u.rescue)
  console.log('Entrada por el extremo de la trinchera y atención a cubierto,',shots,'disparos de cobertura')
}
{
  const {g,u,tick,wound}=scenario(true)
  g.setObserve([u],true)
  const w=wound(u.men[4])
  for(let i=0;i<200&&!w.drag;i++)tick()
  assert(w.drag)
  tick(28)
  const dropped={x:w.x,z:w.z}
  g.order([u],{x:-520,z:5})
  tick(40)
  assert(!w.drag&&!w.helper&&!w.progress&&!u.rescue)
  assert(dist(dropped,w)===0&&dist(w,w.person)===0)
  assert(u.men.every(p=>p.ammo===p.capacity))
  console.log('Traslado interrumpido por retirada, observación sin disparar')
}

{
  const {g,u,v,tick}=scenario()
  tick(90)
  const log=u.men.map(p=>({x:p.x,z:p.z,poses:new Set(),moves:0,shots:0}))
  let lastChange=-Infinity
  for(let i=0;i<900;i++){
    tick()
    for(const p of u.men){
      const s=log[p.slot],w=p.watch
      assert(dist(p,s)<5&&walkable(p))
      if(w.changed===g.time){
        assert(w.stance!==w.previous&&w.changed-lastChange>=.54)
        lastChange=w.changed
      }
      s.poses.add(w.stance)
      if(p.moving)s.stepped=true
    }
  }
  assert(log.every(s=>s.poses.size>=3&&s.stepped))
  Object.assign(v,{x:-265,z:5,hp:v.max,observe:true,halt:true})
  for(const p of v.men)Object.assign(p,{x:v.x,z:v.z,hp:1000})
  for(let i=0;i<600;i++){
    tick()
    const moving=u.men.filter(p=>p.moving)
    assert(moving.length<=2)
    for(const p of u.men){
      const s=log[p.slot]
      if(p.moving&&!s.moving)s.moves++
      s.moving=p.moving
      if(p.fired===g.time)s.shots++
      assert(walkable(p)&&dist(p,u)<27)
    }
  }
  assert(log.every(s=>s.moves>=2&&s.shots>=5))
  console.log('Posturas distintas, cambios de posición y disparos',log.map(s=>[s.poses.size,s.moves,s.shots]))
}
{
  // A wall blocks two rifles at the station. The other three can see
  // the contact and keep firing while their teammates find an angle.
  const {u,v,tick}=scenario(true)
  Object.assign(u,{x:130,z:-13})
  for(const p of u.men)Object.assign(p,{x:130,z:-27+6*p.slot})
  Object.assign(v,{x:242,z:-9})
  for(const p of v.men)Object.assign(p,{x:v.x,z:v.z})
  const blocked=u.men.filter(p=>!sight(p,v))
  assert.equal(blocked.length,2)
  for(let i=0;i<180;i++){
    tick()
    assert(u.men.every(walkable))
    for(const p of blocked)if(!sight(p,v))assert.equal(p.ammo,p.capacity)
  }
  assert(blocked.every(p=>p.ammo<p.capacity&&sight(p,v)))
  console.log('Dos tiradores sin línea de visión encontraron posición en la esquina')
}
{
  const {u,g,v,tick}=scenario()
  g.occupy([u],g.blocks[7])
  tick(360)
  Object.assign(v,{x:-368,z:-17,hp:v.max,observe:true,halt:true})
  for(const p of v.men)Object.assign(p,{x:v.x,z:v.z,hp:1000})
  const blocked=u.men.filter(p=>!sight(p,v))
  assert(blocked.length>0)
  for(let i=0;i<210;i++){
    tick()
    assert.equal(new Set(u.men.map(p=>p.post)).size,5)
    assert(u.men.filter(p=>p.indoorPath?.length).length<=1)
  }
  assert(blocked.every(p=>p.lastWindow&&p.ammo<p.capacity&&sight(p,v)))
  assert(u.garrison===g.blocks[7])
  console.log('Cambios de ventana sin abandonar el edificio')
}
{
  // Give the enemy the first volley. Extra health isolates behaviour
  // from casualties throughout the approach and several firing cycles.
  const {g,u,v,tick}=scenario()
  const bay={x:-359,z:5,face:1}
  g.bays.push(bay)
  Object.assign(v,{x:-265,z:5,halt:true})
  for(const p of v.men)Object.assign(p,{x:v.x,z:v.z+(p.slot-2)*4,hp:1000,cd:0})
  for(const p of u.men)p.hp=1000
  tick(90)
  for(const p of u.men)p.cd=2.5
  v.hp=v.max
  const log=u.men.map(()=>({fell:false,crawl:0,shots:0,ducked:false}))
  for(let i=0;i<570;i++){
    tick()
    for(const p of u.men){
      const record=log[p.slot]
      if(p.motion==='drop')record.fell=true
      if(record.fell&&!p.hidden&&p.underFire>g.time)assert(p.prone)
      if(p.motion==='crawl'){
        assert(record.fell&&!p.aiming)
        record.crawl+=dist(p,{x:p.fromX,z:p.fromZ})
      }
      if(p.fired===g.time){
        assert(p.motion==='prone'||p.motion==='peek')
        if(p.peek){
          assert(protection(p,v,g)===.34&&!p.moving)
          record.shots++
        }
      }
      if(p.motion==='cover'){
        assert(!p.aiming)
        if(record.shots)record.ducked=true
      }
    }
  }
  assert(log.every(r=>r.fell&&r.crawl>2&&r.shots&&r.ducked))
  assert(u.men.every(p=>Math.abs(p.x-bay.x)<1.6))
  console.log('Bajo fuego, arrastre y regreso a cubierto tras disparar',log.map(r=>r.shots))
}
{
  const {g,u,tick}=scenario()
  const shooter={x:-265,z:5}
  const man=u.men[0]
  g.order([u],{x:-220,z:5})
  tick(45)
  assert(man.moving&&!man.prone)
  const health=man.hp,start=man.x
  for(let i=0;i<165;i++){
    if(i%40===0)nearMiss(man,shooter,g.time)
    tick()
    assert.equal(man.hp,health)
    assert.equal(man.motion,i<15?'drop':'crawl')
  }
  assert(man.x>start)
  tick(120)
  assert(!man.prone&&u.path.length)
  console.log('Disparos cercanos durante la marcha, arrastre sostenido y recuperación')
}

for(const side of [-1,1]){
  const {g,u,v,tick}=scenario()
  tick(80)
  const bay={x:-363,z:5+side*19,face:1}
  g.bays.push(bay)
  Object.assign(v,{x:-265,z:5,hp:v.max,observe:true,halt:true})
  for(const p of v.men)Object.assign(p,{x:v.x,z:v.z,hp:1000})
  for(const p of u.men)p.cd=.9
  tick(12)
  const plan=u.flank,first=new Map(plan.posts)
  assert.equal(plan.side,side)
  assert.equal(first.size,2)
  assert.equal(plan.fire,-Infinity)
  assert(u.men.every(p=>!p.moving))
  const counts=[0,0]
  let takeover=false,second=false
  for(let i=0;i<370&&u.flank;i++){
    tick()
    if(!u.flank)break
    for(const p of u.men){
      assert(walkable(p))
      if(p.moving){
        assert(plan.posts.has(p)&&g.time-plan.fire<1.71)
        if(plan.phase===2){
          assert(takeover&&!first.has(p))
          second=true
        }
      }
      if(p.fired!==g.time)continue
      if(first.has(p)&&dist(p,first.get(p))<=.55){
        assert.equal(protection(p,v,g),.34)
        takeover=true
      }
      if(!plan.posts.has(p)&&u.men.some(m=>m.moving)){
        assert.equal(p.state,'Fuego de cobertura')
        counts[plan.phase-1]++
      }
    }
  }
  assert(takeover&&second&&counts.every(n=>n>0))
  for(const [p,q] of first){
    assert(Math.abs(q.x-bay.x)<1&&side*(q.z-u.z)>=10)
    assert(dist(p,q)<=.55)
  }
  console.log('Flanco',side<0?'izquierdo':'derecho','y disparos de cobertura por turno',counts)
}
{
  const {g,u,v,tick}=scenario(true)
  tick(30)
  assert(u.flank)
  g.setObserve([u],true)
  const ammo=u.men.map(p=>p.ammo)
  tick(40)
  assert(!u.flank&&u.men.every(p=>!p.travel.holding))
  assert.deepEqual(u.men.map(p=>p.ammo),ammo)
  g.order([u],v,v)
  tick(220)
  g.order([u],{x:-545,z:5})
  tick(20)
  assert(!u.flank&&u.moving&&u.x<-375)
  console.log('Observación y retirada interrumpen el flanqueo')
}
{
  const {g,u,tick}=scenario(true)
  tick(15)
  const plan=u.flank
  assert(plan&&plan.phase===1&&plan.fire>0)
  const team=plan.men.filter(p=>!plan.posts.has(p))
  for(const p of team)p.cd=5
  for(let i=0;i<60&&g.time-plan.fire<1.8;i++)tick()
  assert(g.time-plan.fire>=1.8)
  const stops=[...plan.posts.keys()].map(p=>({p,x:p.x,z:p.z}))
  tick(6)
  assert(stops.every(q=>dist(q,q.p)===0))
  for(const p of team)p.cd=0
  tick(9)
  assert(u.flank===plan&&stops.some(q=>dist(q,q.p)>.1))
  for(const p of team)p.ammo=0
  tick()
  assert(!u.flank)
  console.log('Pausa al cesar la cobertura, reanudación y cancelación sin munición')
}
