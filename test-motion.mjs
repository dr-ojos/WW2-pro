import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Vector3,Matrix4} from 'three'
import {battle} from './src/battle.js'
import {cruisingSpeed} from './src/squad-motion.js'
import {animator,bones,ground} from './src/infantry-motion.js'
import {fieldPack} from './src/field-pack.js'
import {posture,startle,gait,advanceStride,soldierScale,strideProfile} from './src/posture.js'
import {protection,cornerSide} from './src/fieldcraft.js'
import {houses,dist,walkable} from './src/world.js'
import {metre} from './src/scale.js'
import bind from './assets/bind.json' with {type:'json'}

const game=battle(),u=game.units.find(v=>v.men),p=u.men[1]
const threat={x:p.x+65,z:p.z,hp:100},goal={x:p.x+5,z:p.z}
const state=()=>posture(p,game,threat,goal)
assert.equal(state(),'sneak')
p.underFire=3
assert.equal(state(),'drop')
p.stress=1
assert.equal(state(),'drop')
assert(!p.aiming)
game.time=.58
assert.equal(state(),'crawl')
p.stress=0
game.time=2
assert.equal(state(),'crawl')
game.time=3.5
assert.equal(state(),'rise')
game.time=4.2
p.hidden=true
p.cd=.7
assert.equal(posture(p,game,threat,p),'cover')
assert(!p.aiming)
p.cd=.14
assert.equal(posture(p,game,threat,p),'peek')
assert(p.aiming)
startle(game,p,20)
assert.equal(posture(p,game,threat,p),'cover')
assert(!p.aiming)
assert.equal(state(),'drop')
const h=houses[1],q={x:h.x+h.w/2+9,z:h.z+h.h/2+9}
const source={x:q.x-20,z:q.z+20}
q.corner=cornerSide(q,source)
assert(q.corner)
const safety=protection(q,source,{units:[],bays:[]})
q.peek=true
assert(safety<protection(q,source,{units:[],bays:[]}))

// Skin indices reference the same vertices in both original mesh resolutions.
const skin=readFileSync('assets/skin.bin')
let cursor=0
for(let i=0;i<4;i++){
  const mesh=readFileSync('assets/figure'+i+'.bin')
  let off=0
  for(let lod=0;lod<2;lod++){
    const n=mesh.readUInt32LE(off),count=mesh.readUInt32LE(off+4)
    const used=new Set(),surfaces=new Set()
    for(let j=0;j<n;j++){
      const material=mesh[off+8+j*14+13]&15
      assert(material>0)
      surfaces.add(material)
      const pair=skin[cursor],weight=skin[cursor+1];cursor+=2
      assert((pair&15)<bones&&(pair>>4)<bones)
      if(weight!==255)used.add(pair&15)
      if(weight!==0)used.add(pair>>4)
    }
    assert.equal(used.size,bones)
    for(const material of [1,2,3,5,6,7,8,10])assert(surfaces.has(material),i+' / '+lod+' / '+material)
    assert.equal(surfaces.has(14),lod===0&&i%2===0)
    off+=8+n*14+count*4
  }
  assert.equal(off,mesh.length)
  const pose=animator(i)
  let time=0
  for(const motion of ['idle','walk','run','sneak','low','drop','crawl','prone','rise','aim','cover','peek','limp','flinch','aid','dig']){
    const prone=['drop','crawl','prone'].includes(motion)
    const man={motion,prone,aim:.35,heading:.05,drift:.12,stride:0,x:20,z:5,moving:!!gait[motion],
      aiming:['aim','prone','peek'].includes(motion),downAt:motion==='drop'?time:-Infinity,
      riseAt:motion==='rise'?time:-Infinity,fired:-Infinity,reacting:motion==='flinch'}
    for(let j=0;j<30;j++){
      man.stride=j/30
      const yaw=pose.update(time,man)
      assert(Number.isFinite(yaw))
      time+=1/30
      for(const mat of pose.matrices)assert(mat.elements.every(Number.isFinite)&&mat.determinant()>.7)
      for(const [side,id] of [['l',8],['r',13]]){
        const wrist=new Vector3(...bind[i][side][5])
        const hand=wrist.clone().applyMatrix4(pose.matrices[3])
        assert(wrist.applyMatrix4(pose.matrices[id]).distanceTo(hand)<.001)
      }
      const gun=new Matrix4().multiplyMatrices(pose.matrices[3],new Matrix4().fromArray(bind[i].gun))
      assert(Math.abs(gun.determinant()-1)<.00001)
      if(motion==='aim'&&j===29)assert(gun.elements[10]>.99)
    }
  }
}
assert.equal(cursor,skin.length)
// Independently posed hands follow the straps during the pull, then
// return to the weapon. Check actual transforms on all four rigs.
for(let i=0;i<4;i++){
  const pose=animator(i),man={motion:'drag',moving:true,aim:Math.PI,heading:0,
    stride:0,drift:1,style:strideProfile(i),downAt:-Infinity,riseAt:-Infinity,fired:-Infinity}
  for(let j=0;j<150;j++){
    if(j===60)Object.assign(man,{motion:'aid',moving:false,aid:true})
    if(j===100)Object.assign(man,{motion:'idle',aid:null})
    man.stride=j/24%1
    const yaw=pose.update(j/30,man,true)
    if(j<60)assert(Math.abs(yaw+Math.PI/2)<.001)
    for(const [side,key] of ['l','r'].entries()){
      const wrist=new Vector3(...bind[i][key][5])
      const hand=wrist.clone().applyMatrix4(pose.hands[side])
      assert(hand.distanceTo(wrist.clone().applyMatrix4(pose.matrices[8+side*5]))<.001)
      if(j<60)assert(hand.y<.56&&hand.z>.45)
      if(j===149)assert(hand.distanceTo(wrist.applyMatrix4(pose.matrices[3]))<.001)
    }
  }
  const directions=new Set(),heights=[]
  for(const p of u.men){
    const idle=animator(i)
    directions.add(idle.update(0,{...p,motion:'idle',aim:0},false))
    heights.push(new Vector3(...bind[i].neck).applyMatrix4(idle.matrices[1]).y)
  }
  assert.equal(directions.size,5)
  assert(Math.max(...heights)-Math.min(...heights)>.35)
}
console.log('Posturas en reposo, marcha atrás, agarres y recuperación del fusil verificados')
// A shift of weight must leave both feet planted. The pouch pivots at
// the straps in chest space, including when the runner starts to lean.
for(const team of [0,1]){
  const pose=animator(2+team),pack=fieldPack(1+team,team),base=new Matrix4()
  const feet=[],anchor=new Vector3()
  let swing=0
  for(let j=0;j<90;j++){
    const moving=j>=45
    pose.update(j/30,{motion:moving?'run':'idle',moving,heading:0,aim:0,
      drift:1.2+team,stride:j/15%1,fired:-Infinity,riseAt:-Infinity,downAt:-Infinity},true)
    if(!moving)for(const bone of [6,11]){
      feet[bone]??=pose.matrices[bone].clone()
      assert(feet[bone].equals(pose.matrices[bone]))
    }
    pack.follow(base,pose.matrices[1],pose.packSwing)
    const pivot=new Vector3(0,.09,.042).applyMatrix4(pack.matrix).applyMatrix4(pose.matrices[1].clone().invert())
    if(!j)anchor.copy(pivot)
    assert(pivot.distanceTo(anchor)<1e-6)
    swing=Math.max(swing,pose.packSwing)
  }
  assert(swing>.05&&swing<.2)
}
// Check a complete, settled stride. Hip and shoulder lines should oppose
// each other, including in a crouch. The sight line stays steadier than the
// carrier's shoulders while the upper spine bends on each footfall.
function checkRun(i,motion){
  const pose=animator(i),hip=[],chest=[],pitch=[],head=[],left=[],right=[]
  const p={motion,prone:false,aim:0,heading:0,drift:1.5,stride:0,moving:true,
    downAt:-Infinity,riseAt:-Infinity,fired:-Infinity}
  const span=a=>Math.max(...a)-Math.min(...a)
  for(let j=0;j<120;j++){
    p.stride=j%60/60
    pose.update(j/100,p,true)
    if(j<60)continue
    const m=pose.matrices
    hip.push(m[0].elements[8])
    chest.push(m[1].elements[8])
    pitch.push(m[1].elements[6])
    head.push(m[2].elements[8])
    left.push(new Vector3(...bind[i].l[2]).applyMatrix4(m[6]).y)
    right.push(new Vector3(...bind[i].r[2]).applyMatrix4(m[11]).y)
    const waist=new Vector3(...bind[i].pelvis).lerp(new Vector3(...bind[i].neck),.36)
    assert(waist.clone().applyMatrix4(m[1]).distanceTo(waist.applyMatrix4(m[14]))<1e-5)
  }
  assert(hip.filter((h,j)=>h*chest[j]<0).length>42)
  assert(span(chest)>.25&&span(pitch)>.064&&span(head)<span(chest)*.55)
  for(const foot of [left,right]){
    assert(Math.min(...foot)<.12&&Math.max(...foot)>.22)
    assert(Math.abs(foot[0]-foot.at(-1))<.065)
  }
}
for(let i=0;i<4;i++)for(const mode of ['run','low'])checkRun(i,mode)

// Measure the heel and toe in the world, including the interpolation used
// between simulation ticks. Both should stay put while the torso turns.
function checkFootfalls(index,motion,frames,pace){
  const {style,drift}=u.men[index]
  const man={style,drift,stride:style.start,motion,moving:true,aiming:true,x:-390,z:5,
    fired:-Infinity,downAt:-Infinity,riseAt:-Infinity}
  const pose=animator(index),size=soldierScale(man),last=[],samples=[0,0]
  let slip=0,nearSlip=0,grounded=0,flight=0,longest=0
  const previous=[]
  for(let tick=0;tick<175;tick++){
    const distance=(pace+Math.min(pace,Math.max(0,tick-100)*.6))/30
    man.heading=.32*Math.sin(tick*.042)
    man.aim=man.heading+.45*Math.sin(tick*.09)
    const dx=distance*Math.cos(man.heading),dz=distance*Math.sin(man.heading)
    advanceStride(man,distance,1/30)
    man.x+=dx;man.z+=dz
    for(let frame=1;frame<=frames;frame++){
      const lag=1-frame/frames
      const x=man.x-lag*dx,z=man.z-lag*dz,phase=(1+man.stride-lag*man.strideStep)%1
      const yaw=pose.update((tick+1-lag)/30,man,false,phase,x,z)
      const root=new Matrix4().makeRotationY(yaw).scale(new Vector3(size,size,size)).setPosition(x,ground(x,z),z)
      let clearance=Infinity
      for(let side=0;side<2;side++){
        const distanceToCenter=Math.abs((phase+1.46-.5*side)%1-.5)*man.cycleDistance
        const sole=root.clone().multiply(pose.matrices[6+5*side])
        const ankle=new Vector3(...bind[index][side?'r':'l'][2])
        const pair=[-.067,.219].map(offset=>ankle.clone().add(new Vector3(0,-.104,offset)).applyMatrix4(sole))
        // Check actual sole height over the entire stride, including flight,
        // not just the nominal flat part of the clip.
        if(tick<100)for(const [j,v] of pair.entries()){
          const height=(v.y-ground(v.x,v.z))/size
          clearance=Math.min(clearance,height)
          const prev=previous[2*side+j]
          if(prev&&prev.height<.01&&height<.01){
            nearSlip=Math.max(nearSlip,Math.hypot(v.x-prev.v.x,v.z-prev.v.z)/size)
          }
          previous[2*side+j]={height,v}
        }
        if(distanceToCenter>.217){last[side]=null;continue}
        if(last[side]){
          samples[side]++
          for(const [j,v] of pair.entries())slip=Math.max(slip,v.distanceTo(last[side][j])/size)
        }
        last[side]=pair
      }
      if(tick<100){
        if(clearance<.012){grounded++;flight=0}
        else longest=Math.max(longest,++flight)
      }
    }
  }
  assert(samples.every(n=>n>0),[index,motion,frames,samples].join(' '))
  assert(grounded/(100*frames)>(motion==='low'?.6:.5),'Apoyo demasiado breve')
  assert(longest/(30*frames)<.145,'Vuelo demasiado largo')
  assert(nearSlip<.007,`${motion}: rozamiento de ${nearSlip*1000} mm`)
  assert(slip<.001,`${motion} / ${frames*30} fps / ${slip*1000} mm`)
  return samples[0]+samples[1]
}
let contacts=0
for(let i=0;i<4;i++)for(const mode of ['run','low'])for(const frames of [1,2,4]){
  // Keep the high-speed stress case as well as the new in-game pace.
  for(const pace of [cruisingSpeed,20])contacts+=checkFootfalls(i,mode,frames,pace)
}
console.log('Apoyos consecutivos verificados a 30, 60 y 120 fps',contacts)
for(const unit of game.units.filter(v=>v.men)){
  const cycles=unit.men.map(man=>{
    assert.deepEqual(man.style,strideProfile(man.id))
    const runner={...man,motion:'run'}
    let count=0
    for(let i=0;i<90;i++){advanceStride(runner,20/30,1/30);count+=runner.strideStep}
    return count
  })
  assert.equal(new Set(unit.men.map(man=>man.stride)).size,unit.men.length)
  assert(Math.max(...cycles)-Math.min(...cycles)>.5)
}

// An ordinary order must leave room for individual decisions. Introduce a
// contact on the road after the squad has had time to reach cruising speed.
{
  const g=battle(),unit=g.units[11],enemy=g.units[14]
  for(const v of g.units)if(v!==unit&&v!==enemy)v.hp=0
  g.order([unit],{x:-60,z:0})
  const start=unit.x,departures=new Map(),stopped=new Set()
  let varied=0,mixed=0,peak=0,farthest=0,contactX
  for(let tick=0;tick<321;tick++){
    if(tick===111){
      contactX=unit.x
      for(const v of [enemy,...enemy.men]){
        v.x-=407;v.z+=42
        assert(walkable(v))
      }
    }
    g.step(1/30)
    const speeds=[]
    for(const man of unit.men.filter(m=>m.hp)){
      const speed=Math.hypot(man.x-man.fromX,man.z-man.fromZ)*30/metre
      speeds.push(speed)
      peak=Math.max(peak,speed)
      farthest=Math.max(farthest,dist(unit,man))
      if(speed&&!departures.has(man.id))departures.set(man.id,tick)
      if(tick>111&&!speed&&man.travel.wait>g.time)stopped.add(man.id)
    }
    if(tick>=30&&tick<111&&Math.max(...speeds)-Math.min(...speeds)>.3)varied++
    if(tick>111&&speeds.includes(0)&&Math.max(...speeds)>1)mixed++
  }
  const cruise=(contactX-start)*30/111/metre
  assert(cruise>3&&cruise<3.6&&peak<=4.66)
  assert(departures.size===5&&new Set(departures.values()).size>=3&&varied>45)
  assert(stopped.size>=2&&mixed>30&&farthest<26)
  assert(unit.x>contactX+15&&unit.x<contactX+cruise*metre*7)
  console.log('Escuadra en movimiento',cruise.toFixed(2),'m/s,',mixed,'fotogramas con avance y apoyo simultáneos')
}

const sim=battle(),seen=new Set()
sim.bases.forEach((b,i)=>sim.order(sim.units.filter(u=>!u.team&&u.group===i),b))
for(let j=0;j<5200&&!sim.result;j++){
  sim.step(1/30)
  for(const u of sim.units)for(const p of u.men||[])if(p.hp)seen.add(p.motion)
}
// On the wide avenues a tank can clear the defenders before the riflemen
// reach a corner. Exercise the south side of the square on foot as well.
const flank=battle()
for(const v of flank.units)if(v.group!==1||v.tank)v.hp=0
flank.order(flank.units.filter(v=>!v.team&&v.hp),{x:170,z:80})
for(let j=0;j<2600&&!flank.result;j++){
  flank.step(1/30)
  for(const u of flank.units)if(u.hp)for(const p of u.men||[])if(p.hp)seen.add(p.motion)
}
// A stationary target on the avenue forces the riflemen to raise their
// heads over the window sill, even if the main assault never takes cover.
const guard=battle(),defenders=guard.units[11],target=guard.units[13]
for(const u of guard.units)if(u!==defenders)u.observe=true
guard.occupy([defenders],guard.blocks[7])
for(let i=0;i<450;i++){
  if(i===300)Object.assign(target,{x:-368,z:12})
  guard.step(1/30)
  for(const p of defenders.men)if(p.hp&&p.post)seen.add(p.motion)
}
for(const id of ['drop','crawl','rise','run','low','sneak','peek','cover','aid','limp'])assert(seen.has(id),id)
console.log('Cuatro modelos, dos niveles de detalle, agarres, suelo y combate',...seen)
