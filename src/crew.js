import {seats,station,transit,riderPhase} from './transport.js'
import * as T from 'three'
import {crewFigure} from './infantry.js'
import {rigs,chain,turn,transform} from './infantry-motion.js'
import {guns} from './operations.js'
import {surface} from './world.js'
import {metre,stature} from './scale.js'

const V=(...a)=>new T.Vector3(...a)
const {sin,cos,PI}=Math
const up=V(0,1,0),smooth=T.MathUtils.smoothstep
// Hip point, steering shaft centre, rim radius, inclination and pedal station.
// All stations use the same local metres as the chassis, with +Z forward.
const cabs={
  jeep:[[.35,.905,-.271],[.36,1.12,.195],.219,PI/4,.735,.39],
  truck:[[.47,1.143,.798],[.47,1.53,1.24],.225,.927,1.053,1.42],
  zis5:[[.44,1.17,.505],[.44,1.56,1.08],.235,.863,1.07,1.175]
}
// Left handwheel, breech face, loading axis, cartridge length and radius.
// Account for the recentering of the carriage when its trails open.
const stations={
  pak:[[.33,.72,-.26],[0,.96,-.51],0,.72,.044],
  zis3:[[.345,.75,.053],[0,.875,-.608],0,.58,.043],
  m2a1:[[.406,.755,.319],[0,1.084,.232],.244,.65,.056],
  qf25:[[.38,1.076,.203],[0,1.317,-.35],0,.56,.049]
}
const brass=new T.MeshStandardMaterial({color:0xb79554,roughness:.47,metalness:.57})
const tip=new T.MeshStandardMaterial({color:0x454a31,roughness:.71,metalness:.28})
const band=new T.MeshStandardMaterial({color:0x885637,roughness:.6,metalness:.48})
const rounds=new Map()
function cartridge(kind,length,r){
  if(!rounds.has(kind)){
    const root=new T.Group()
    const spin=(mat,profile)=>{
      const g=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x*r,(y-1)*length)),24)
      const mesh=new T.Mesh(g.rotateX(PI/2),mat)
      mesh.castShadow=mesh.receiveShadow=true
      root.add(mesh)
    }
    spin(brass,[[0,0],[1.16,0],[1.16,.012],[1.04,.018],[1,.58],[.89,.64],[.89,.68],[0,.68]])
    spin(tip,[[.87,.68],[.87,.82],[.79,.87],[.55,.94],[.22,.99],[0,1]])
    spin(band,[[.88,.7],[.91,.706],[.91,.722],[.88,.728]])
    spin(brass,[[.34,.97],[.2,.995],[0,1]])
    rounds.set(kind,root)
  }
  return rounds.get(kind).clone()
}

// Palm centres relative to each authored wrist. Both hands have independent
// bones, so the loading round and the rims can move without stretching fingers.
const palms=[
  [V(-.009,.008,.085),V(.061,-.046,.019)],
  [V(-.02,.007,.081),V(.068,-.038,-.003)]
]
function soldier(group,index,name,seed,armed=false){
  const mesh=crewFigure(index,seed%4<2,armed),rest=rigs[index],bones=mesh.userData.pose.matrices
  const phase=seed*2.39996
  let size=stature(phase)
  mesh.name=name
  mesh.scale.setScalar(size)
  mesh.material.userData.variation.x=cos(phase*1.72)
  mesh.material.userData.fieldOffset=sin(phase*1.6)
  group.add(mesh)
  function pose(time,hip,yaw,pitch,look,nod,hands,feet,seat=false,weapon=null){
    mesh.material.userData.clock.x=time
    mesh.position.copy(hip)
    mesh.rotation.y=yaw
    const local=p=>p.clone().sub(hip).applyAxisAngle(up,-yaw).divideScalar(size)
    const breath=sin(time*(2.3+.23*sin(phase))+phase)
    const lean=pitch+.012*breath
    bones[0].copy(transform(rest.pelvis,V(),turn(seat?.23:lean*.41)))
    bones[14].copy(transform(rest.pelvis,V(),turn(lean*.8)))
    const spine=rest.spine.clone().applyMatrix4(bones[14])
    bones[1].copy(transform(rest.spine,spine,turn(lean,look*.21,.017*breath)))
    const neck=rest.neck.clone().applyMatrix4(bones[1])
    bones[2].copy(transform(rest.neck,neck,turn(nod-.29+.017*breath,look)))
    for(let side=0;side<2;side++){
      const sign=side?-1:1,i=4+5*side
      const [joint,knee,ankle,shoulder,elbow,wrist]=rest.limbs[side]
      const a=joint.clone().applyMatrix4(bones[0])
      const foot=feet?local(feet[side]):V(sign*.105,-.774,0)
      chain(bones,i,joint,knee,ankle,a,foot,V(sign*(seat?.31:.28),0,1))
      bones[i+2].copy(transform(ankle,foot,turn(seat?-.33:0,sign*.12)))
      const s=shoulder.clone().applyMatrix4(bones[1])
      if(weapon){
        chain(bones,i+3,shoulder,elbow,wrist,s,wrist.clone().applyMatrix4(weapon),V(sign*.61,-1,-.54))
        bones[side?15:3].copy(weapon)
        continue
      }
      const palm=palms[index-2][side],reach=shoulder.distanceTo(elbow)+elbow.distanceTo(wrist)
      const target=local(hands[side])
      const direction=target.clone().sub(s).normalize()
      const w=target.clone().addScaledVector(direction,-palm.length())
      // Solve first for the elbow, then align the palm along the forearm.
      const solve=()=>chain(bones,i+3,shoulder,elbow,wrist,s,w,V(sign*.56,-1,-.46))
      solve()
      const e=elbow.clone().applyMatrix4(bones[i+3])
      const forward=target.clone().sub(e).normalize()
      w.copy(target).addScaledVector(forward,-palm.length())
      if(w.distanceTo(s)>reach)w.sub(s).setLength(reach).add(s)
      solve()
      const rotation=new T.Quaternion().setFromUnitVectors(palm.clone().normalize(),forward)
      bones[side?15:3].copy(transform(wrist,w,new T.Matrix4().makeRotationFromQuaternion(rotation)))
    }
  }
  return {mesh,pose,phase,get size(){return size},resize(drift){
    size=stature(drift)
    mesh.scale.setScalar(size)
  }}
}

// The preview cycles through the same poses without consuming ammunition.
function drill(time,i,jeep,side){
  const t=(time+.17*i)%6
  return {preview:true,raised:smooth(t,1.2,2.1)-smooth(t,4.35,5.2),
    yaw:jeep?.22*sin(time*1.4):side*PI/2+.23*sin(time+i*.66),
    pitch:jeep?.015:.048,shotAt:t>2.25&&t<4?time-(t-2.25)%(jeep?.15:1.24):-Infinity}
}

// A hot core and two fading lobes follow the bore in model space.
let flare
function flashMaterial(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=64
  const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(32,32,0,32,32,32)
  for(const [at,c] of [[0,'#ffffed'],[.14,'#fff5bd'],[.32,'#ffb03eb8'],[.65,'#fc651433'],[1,'#f65b0000']])gradient.addColorStop(at,c)
  ctx.fillStyle=gradient
  ctx.fillRect(0,0,64,64)
  return new T.SpriteMaterial({map:new T.CanvasTexture(canvas),blending:T.AdditiveBlending,depthWrite:false})
}
function muzzleFlash(group,mg){
  const jet=new T.Group()
  group.add(jet)
  for(const [z,size] of [[.23,1.19],[.64,1.65],[1.04,1.05],[1.32,.64]]){
    const sprite=new T.Sprite(flare??=flashMaterial())
    sprite.position.z=z;sprite.scale.setScalar(size)
    jet.add(sprite)
  }
  jet.visible=false
  return (w,time,point,axis)=>{
    jet.visible=!!point&&time-w.shotAt<.061
    if(!point)return
    if(!w.preview)w.muzzle=group.localToWorld(point.clone())
    if(!jet.visible)return
    jet.scale.setScalar((mg?.119:.068)*(1+.23*sin(141*w.shotAt)))
    jet.quaternion.setFromUnitVectors(V(0,0,1),axis)
    jet.position.copy(point)
  }
}

function passengers(group,kind,id,preview){
  const jeep=kind==='jeep',rest=rigs[2],mount=jeep&&group.parent.children[1]
  const riders=new T.Group()
  riders.name='Pasajeros'
  group.add(riders)
  const people=Array.from({length:seats[kind]},(_,i)=>{
    const gunner=jeep&&i===0
    const flash=(gunner||!jeep)?muzzleFlash(group,gunner):null
    const man=soldier(riders,2,gunner?'Artillero M2':'Pasajero '+(i+1),id*7+i*3+(kind==='zis5'?13:6),!gunner)
    const {x,y,z,side,out,landing}=station(kind,i)
    const seated=jeep?(i===1?-.055:side*.125):-side*PI/2
    const start=V(x,y,z),end=V(out,0,landing)
    const bones=man.mesh.userData.pose.matrices
    return (time,unit)=>{
      man.mesh.visible=preview||i<unit.passengers
      if(!man.mesh.visible){flash?.();return}
      man.resize(unit?.aboard?.[i]?.drift??riderPhase(kind,id,i))
      const t=time+man.phase,step=preview?0:transit(unit,i,time)
      const w=preview?drill(time,i,jeep,side):unit.mounts?.[i]
      const kick=Math.exp(-Math.max(0,time-(w?.shotAt??-Infinity))*26)
      const swing=smooth(step,.08,.54),drop=smooth(step,.54,.91),land=smooth(step,.91,1)
      const seatedYaw=seated+.045*sin(man.phase)
      const sway=unit?.moving?.014*sin(t*12):0
      const hip=start.clone().lerp(end,smooth(step,.2,.88))
      const rise=jeep?.39:.68
      hip.y=y+rise*swing-(y+rise-.726*man.size)*drop+.16*man.size*land+sway
      if(step>0){
        const p=group.localToWorld(end.clone())
        hip.y+=drop*T.MathUtils.clamp((surface(p.x,p.z)-p.y)/metre,-.25,.25)
      }
      if(gunner){
        const release=smooth(step,0,.35),a=w?.yaw??0
        mount.rotation.set((w?.pitch??0)-kick*.023,a,0,'YXZ')
        const at=(x,y,z)=>V(x,y,z).applyEuler(mount.rotation).add(mount.position)
        if(w)flash(w,time,at(0,.1,1.33),V(0,0,1).applyEuler(mount.rotation))
        const yaw=T.MathUtils.lerp(a*.78-.12,PI/2,swing)
        hip.lerp(V(.156-.24*a,1.298+sway,-1.202+.08*a*a),1-release)
        const hands=[1,-1].map(s=>at(s*.07,.09,-.56).lerp(
          V(s*.232,.13,.285).applyAxisAngle(up,yaw).add(hip),release))
        const feet=[1,-1].map(s=>V(.184+s*.14,.728,-.811+s*.053).lerp(
          V(s*.13,-.77+.164*sin(step*PI),.053).applyAxisAngle(up,yaw).add(hip),swing))
        man.pose(time,hip,yaw,.204+.12*swing-.052*kick,.086*sin(t)+a*.22,.027-.035*kick,hands,feet)
        return
      }
      const lift=jeep?0:(w?.raised??0)*(1-swing)
      const aim=smooth(lift,.26,1)
      const yaw=T.MathUtils.lerp(seatedYaw+(side*PI/2-seatedYaw)*swing,w?.yaw??0,smooth(lift,.1,.9))
      hip.x-=side*.532*lift
      hip.y+=(.197+.044*sin(man.phase))*lift
      const world=p=>p.multiplyScalar(man.size).applyAxisAngle(up,yaw).add(hip)
      const feet=[1,-1].map(sign=>{
        const k=smooth(step,.15+.04*sign,.87+.04*sign)
        const floor=jeep?.734:1.205
        const leg=V(sign*.124,T.MathUtils.lerp((floor-y)/man.size,-.78,k),T.MathUtils.lerp(jeep?(i===1?.536:.378):.44,0,k))
        leg.y+=.165*sin(k*PI)+.15*(drop-land)
        leg.z+=sign*.145*sin(k*PI)
        const foot=world(leg)
        if(lift)foot.lerp(V(side*(.176+sign*.068),floor,z-sign*.174*side),lift)
        return foot
      })
      const angle=(jeep?.28:.44)+.135*cos(man.phase)+.035*sin(1.6*t)
      const gun=turn(T.MathUtils.lerp(-PI/2+angle,(w?.pitch??0)-.055*kick,aim),
        (jeep?-.78+.16*sin(man.phase):1.07+.25*sin(man.phase))*(1-aim),-.2*(1-aim))
      const grip=V(-.036,.198+.022*sin(t*1.4),jeep?.323:.341)
      grip.lerp(V(-.119,.471,.099-.043*kick).sub(rest.butt.clone().applyMatrix4(gun)),aim)
      const lean=.12+.051*sin(man.phase)+.25*sin(step*PI)+sway+aim*(.163-.052*kick)
      // Keep both wrists on the stock while bringing it up to the shoulder.
      const weapon=new T.Matrix4()
      for(const [, , , shoulder,elbow,wrist] of rest.limbs){
        weapon.multiplyMatrices(gun.setPosition(grip),rest.gun)
        const span=wrist.clone().applyMatrix4(weapon).sub(shoulder.clone().sub(rest.pelvis).applyMatrix4(turn(lean)))
        const reach=shoulder.distanceTo(elbow)+elbow.distanceTo(wrist)-.015
        if(span.length()>reach)grip.addScaledVector(span,reach/span.length()-1)
      }
      weapon.multiplyMatrices(gun.setPosition(grip),rest.gun)
      if(flash&&w){
        if(lift)flash(w,time,world(rest.muzzle.clone().applyMatrix4(gun)),V(0,0,1).transformDirection(gun).applyAxisAngle(up,yaw))
        else flash()
      }
      man.pose(time,hip,yaw,lean,T.MathUtils.lerp(.45*sin(.73*t)+.13*cos(t*1.43),-.087,aim),
        .085+.075*sin(t*1.15)*(1-aim),null,feet,step<.49&&lift<.41,weapon)
      bones[16].copy(weapon)
    }
  })
  return (time,unit)=>{
    riders.visible=preview||unit.passengers>0
    for(const pose of people)pose(time,unit)
  }
}

function driver(group,kind,id){
  const [seat,hub,r,angle,floor,z]=cabs[kind]
  const pilot=soldier(group,2,'Conductor',id+{jeep:2,truck:3,zis5:5}[kind])
  const feet=[1,-1].map(s=>V(seat[0]+s*.144,floor,z+s*.022))
  return (time,moving)=>{
    const t=time+pilot.phase
    const steering=.045*sin(t*1.7)+(moving?.19*sin(t*2.7):0)
    const hands=[1,-1].map(sign=>{
      const a=(kind==='jeep'?.43:.693)+sign*steering
      return V(...hub).add(V(sign*r*cos(a),r*sin(a)*cos(angle),r*sin(a)*sin(angle)))
    })
    const bounce=moving?.009*sin(13*t):0
    pilot.pose(time,V(...seat),0,(kind==='jeep'?.078:.26)+bounce,.21*sin(t*.89)+.09*cos(t*1.9),.036*sin(t*2)+bounce,hands,feet,true)
  }
}

function commander(group,kind,id,hatch){
  const [x,y,z,r]=hatch
  const man=soldier(group,['panther','panzer','stug','tiger'].includes(kind)?3:2,'Jefe de carro',id+5)
  const hands=[1,-1].map(s=>V(x+s*r*.676,y+.045,z+r*.785))
  return (time,moving,age)=>{
    const t=time+man.phase,duck=Math.exp(-age*4)
    const hip=V(x,y-.269*man.size-.07*duck+(moving?.008*sin(t*11):0),z-.066)
    man.pose(time,hip,0,.1+.17*duck,.62*sin(t*.74)+.21*cos(t*1.6),.09+.08*sin(t*1.5)+duck*.21,hands)
  }
}

function battery(group,kind,id,preview){
  const [wheel,port,angle,length,r]=stations[kind]
  const seed=id+{pak:1,m2a1:2,zis3:3,qf25:4}[kind]
  const layer=soldier(group,2,'Apuntador',seed)
  const loader=soldier(group,2,'Cargador',seed+2)
  const round=cartridge(kind,length,r)
  group.add(round)
  const center=V(...wheel),breech=V(...port)
  const high=kind==='qf25'
  // Work outside the wheel-side trail. The loader stands between split
  // trails or alongside the single box trail of the 25-pounder.
  const layerAt=center.clone().add(V(.495,0,-.365))
  const loadAt=breech.clone().add(high?V(-.65,0,-.45):V(-.319,0,-.738))
  const feet=(p,a,b)=>[a,b].map(([x,z])=>V(p.x+x,.104,p.z+z))
  const left=feet(layerAt,[.075,.147],[.131,-.237])
  const right=high?feet(loadAt,[.064,-.19],[-.065,.233]):feet(loadAt,[.154,.117],[-.121,-.151])
  const soles=[...left,...right]
  // Only the boots inside the QF deck rest on its steel plate.
  const heights=soles.map((f,i)=>.104*(i<2?layer:loader).size+(high&&(i===0||i===3)?.085:0))
  soles.forEach((f,i)=>f.y=heights[i])
  // Keep boots grounded in the same sloping frame as the gun, with a small
  // independent correction at each sole where terrain triangles meet.
  let last
  function plant(){
    if(preview||last===group.parent.rotation.y)return
    last=group.parent.rotation.y
    group.updateWorldMatrix(true,false)
    for(const [i,foot] of soles.entries()){
      const world=group.localToWorld(foot.clone().setY(0))
      foot.y=heights[i]+T.MathUtils.clamp((surface(world.x,world.z)-world.y)/metre,-.15,.15)
    }
  }
  return (time,moving,age)=>{
    plant()
    const t=time+layer.phase,shock=Math.exp(-age*6)
    const a=.73+.57*sin(t*1.31)
    const hands=[1,-1].map(s=>center.clone().add(kind==='pak'
      ?V(s*.085*cos(a),s*.085*sin(a),-.02)
      :V(.02,s*.094*cos(a),-s*.094*sin(a))))
    layer.pose(time,layerAt.clone().setY((high?.795:.57)+.025*sin(t)-.05*shock),-.955,
      .39+.13*shock,.18*sin(t*.79),.18+.12*sin(t*1.12),hands,left)
    // After firing, bring a fresh round up, align it and feed it forward.
    // Never start a second loading cycle until the gun actually fires again.
    const cycle=age/guns[kind].reload
    const lift=smooth(cycle,.12,.44),insert=smooth(cycle,.44,.7),withdraw=smooth(cycle,.68,.89)
    const effort=lift-withdraw
    const carry=V(high?-.169:.042,port[1]-.072,port[2]-.123)
    round.rotation.x=-angle-.146*(1-lift)
    round.position.copy(carry).lerp(breech,lift)
    const axis=V(0,0,1).applyEuler(round.rotation)
    round.position.addScaledVector(axis,insert*length)
    round.visible=cycle>=.12&&cycle<.7
    const forward=round.position.clone().addScaledVector(axis,-length*.28).add(V(.025,-r,0))
    const back=round.position.clone().addScaledVector(axis,-length*.87).add(V(-.046,-.012,0))
    // Release the nose at the breech. The rear hand completes the push.
    forward.z=Math.min(port[2]-.048,forward.z)
    back.z=Math.min(port[2]-.06,back.z)
    const rest=1-smooth(cycle,.016,.12)+withdraw
    forward.lerp(V(-.15,port[1]+.075,port[2]-.071),rest)
    back.lerp(V(high?-.57:-.322,high?1.01:.805,port[2]-.54),rest)
    const hip=loadAt.clone().setY((high?.897:.754)+.014*sin(time+loader.phase)-.067*shock-.04*effort)
    hip.x+=effort*.065
    hip.z+=effort*.067
    loader.pose(time,hip,high?1.14:.41,.23+.155*effort+.15*shock,
      .14+.16*sin(time*.93+loader.phase),.43+.19*effort,[forward,back],right)
  }
}

// Crew is bound after cloning: skinned meshes must never share a skeleton.
export function manVehicle(model,kind,id=0,preview=false){
  const hatch=model.userData.hatch
  const group=new T.Group()
  group.name='Tripulación'
  group.visible=false
  const parent=hatch?model.children[kind==='stug'?0:1]:model
  parent.add(group)
  const animate=hatch?commander(group,kind,id,hatch):cabs[kind]?driver(group,kind,id):battery(group,kind,id,preview)
  const carried=seats[kind]?passengers(group,kind,id,preview):null
  const men=[]
  group.traverse(m=>{if(m.isSkinnedMesh)men.push(m)})
  let last=-Infinity,detail
  model.userData.dismiss=()=>{
    group.removeFromParent()
    for(const m of men)m.userData.dispose()
  }
  model.userData.crew=(time,unit,k=Infinity)=>{
    group.visible=preview||!!unit.hp&&!unit.left
    if(!group.visible)return
    const close=k>9
    if(close!==detail){
      for(const m of men)m.userData.detail(close)
      detail=close
    }
    if(time>=last&&time-last<(close?1/60:1/18))return
    last=time
    const age=preview&&guns[kind]?time%guns[kind].reload:time-(unit?.firedAt??-Infinity)
    animate(time,unit?.moving,age)
    carried?.(time,unit)
  }
  if(preview)model.userData.crew(0)
}

// Frame the station in the model's own coordinate system in the workshop.
export function crewView(model,kind,target,eye,passengers=false){
  const m=model.getObjectByName('Tripulación').children[0]
  m.getWorldPosition(target)
  const scale=model.scale.x
  if(passengers&&kind==='jeep'){
    target.set(0,1.248,-.113).multiplyScalar(scale)
    eye.set(-4.14,1.565,3.13)
  }else if(passengers&&seats[kind]){
    target.set(0,1.688,-1.34).multiplyScalar(scale)
    eye.set(4.1,2.41,-4.82)
  }else if(passengers&&guns[kind]){
    const box=new T.Box3().setFromObject(model.children[0],true)
    target.set(0,box.max.y*.78,box.max.z*.51)
    eye.set(2.69,1.05,3.38)
  }else if(guns[kind]){
    target.set(0,.83,stations[kind][1][2]-.17).multiplyScalar(scale)
    eye.set(1.3,2.2,-3.95)
  }else if(model.userData.hatch){
    target.y+=.42*scale
    eye.set(kind==='sherman'?-1.44:1.35,.94,2.05)
  }else if(kind==='jeep'){
    target.y+=.35*scale
    eye.set(2.15,1.03,1.66)
  }else{
    target.y+=.52*scale
    eye.set(.36,.075,2.45)
  }
  eye.multiplyScalar(scale).add(target)
}
