import * as T from 'three'
import {flashBatch} from './weapon-flash.js'
import {right,down,cos,sin} from './camera.js'
import {random,surface,road} from './world.js'
import {contact,surfaces} from './shot-contact.js'

const V=(...p)=>new T.Vector3(...p)
const single=[0],burst=[0,.116,.242,.366]
const lean=(x,y,z)=>-Math.atan2(x*right.x+z*right.z,y*cos-(x*down.x+z*down.z)*sin)
const dust={
  ground:[0xd1c9bc,0x594231],sand:[0xcbb79a,0x816147],wood:[0xe4bf87,0x9f733c],
  wall:[0xe9c9ad,0xa45539],metal:[0xaca396,0x49403a],water:[0xdaf4ff,0xebfaff],
  body:[0x954139,0x642326],cloth:[0xbab3a1,0x726950]
}

// A chipped pale lip, dark recess and feathered soot, all in one draw.
function scars(scene,height){
  const n=64,rgba=new Uint8Array(n*n*4),r=random(937)
  for(let i=0;i<n*n;i++){
    const x=(i%n+.5)/32-1,y=(Math.floor(i/n)+.5)/32-1,a=Math.atan2(y,x)
    const d=Math.hypot(x,y)*(1+.16*Math.sin(a*5)+.09*Math.cos(a*9)+.27*r())
    const rim=d>.26&&d<.5&&r()>.16
    const c=rim?73+99*r():d<.31?16:69
    rgba.set([c,c*.91,c*.81,d<.34?242:Math.max(0,1-d)*r()*293],i*4)
  }
  const map=new T.DataTexture(rgba,n,n)
  map.colorSpace=T.SRGBColorSpace;map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=map.needsUpdate=true
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  }),192)
  mesh.name='Picaduras de bala';mesh.count=0;mesh.frustumCulled=false;mesh.renderOrder=2
  scene.add(mesh)
  const marks=[],tmp=new T.Object3D(),forward=V(0,0,1)
  return {
    add(hit,size,time){
      if(!['ground','wall','wood'].includes(hit.kind))return
      if(marks.length===mesh.instanceMatrix.count)marks.shift()
      marks.push({...hit,size,until:time+18})
    },
    draw(time){
      mesh.count=0
      for(let i=marks.length-1;i>=0;i--){
        const {point,normal,subject,root,size,until,kind}=marks[i]
        if(time>=until||root&&(!root.visible||surfaces.get(subject)!==root)){
          marks.splice(i,1);continue
        }
        tmp.position.copy(point)
        if(kind==='ground')tmp.position.y=height(point.x,point.z)
        tmp.position.addScaledVector(normal,.025)
        tmp.quaternion.setFromUnitVectors(forward,normal)
        tmp.rotateZ(point.x*13)
        const width=size*Math.min(1,until-time)
        tmp.scale.set(width,width*(.88+.19*Math.cos(point.x*1.17)),1)
        tmp.updateMatrix()
        mesh.setMatrixAt(mesh.count++,tmp.matrix)
      }
      if(mesh.count)mesh.instanceMatrix.needsUpdate=true
    }
  }
}

export function smallArms(scene,ground,water,smoke,fire,light,chip){
  const cache=new WeakMap(),marks=scars(scene,ground.height),flashes=flashBatch(scene)
  // One short-lived batch of spinning, spent cases. Solve first contact
  // with the street and damp the bounce instead of clipping through it.
  const cases=new T.InstancedMesh(new T.CylinderGeometry(.035,.038,.155,7),
    new T.MeshStandardMaterial({color:0xcb9952,metalness:.46,roughness:.34}),128)
  cases.name='Vainas';cases.count=0;cases.frustumCulled=false
  cases.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(cases)
  const shell=new T.Object3D()
  function eject(state,shooter,t){
    const slot=shooter.slot
    const delay=slot===3||shooter.team&&slot!==0?.36:.035
    if(t<delay||cases.count>=cases.instanceMatrix.count)return
    t-=delay
    if(!state.casing){
      const r=random(state.seed^0x679ead),axis=state.axis
      const start=state.tip.clone().addScaledVector(axis,slot===0?-1.08:-1.79)
      const velocity=V(-axis.z,0,axis.x).multiplyScalar(3.7+r()*2.3).addScaledVector(axis,r()*3-2)
      velocity.y=2.7+2*r()
      const h=Math.max(0,start.y-ground.height(start.x,start.z))
      const landing=(velocity.y+Math.sqrt(velocity.y**2+50*h))/25
      state.casing={start,velocity,landing}
    }
    const {start,velocity,landing}=state.casing
    const bounce=Math.max(0,t-landing)
    shell.position.copy(start).addScaledVector(velocity,t-bounce*.68)
    const floor=ground.height(shell.position.x,shell.position.z)+.04
    shell.position.y=bounce?floor+Math.max(0,bounce*(2.31-12.5*bounce)):Math.max(floor,shell.position.y-12.5*t*t)
    const spin=Math.min(t,landing+.185)
    shell.rotation.set(spin*28,spin*17,state.seed%13+spin*24)
    shell.scale.setScalar(Math.min(1,(.99-t-delay)*6))
    if(shell.scale.x<=0)return
    shell.updateMatrix()
    cases.setMatrixAt(cases.count++,shell.matrix)
  }
  function capture(e,game,age){
    const {shooter,tx,tz,x,z}=e
    const axis=shooter.bore?.clone()??V(tx-x,0,tz-z).normalize()
    const tip=shooter.muzzle?.clone()??V(x,surface(x,z)+3,z).addScaledVector(axis,2.6)
    const hit=contact(e,tip,game,ground.height)
    const seed=e.seed??Math.round(game.time*431+x*23+z)
    const rng=random(seed^0xae1374)
    const slot=shooter.slot??shooter.rider?.slot
    const size=e.mg?1.22:slot===3?1.04:slot===0?.68:.88
    const length=size*(1.35+.98*rng()),spread=.68+.58*rng()
    const delay=hit?Math.min(.135,tip.distanceTo(hit.point)/1470):0
    const lag=age<.185?Math.max(0,age-.012):0
    return {axis,tip,size,hit,delay,lag,seed,length,spread}
  }
  function muzzle(e,state,age){
    const {axis:a,tip,size:s,lag,seed,length,spread}=state
    const phase=Math.max(0,age-lag)/(e.mg?.049:.056)
    if(phase<1){
      const p=e.shooter.muzzle??tip,axis=e.shooter.bore??a
      const power=(1-phase)**2*5*s*s
      flashes.emit(p,axis,length*(.74+.31*Math.sin(phase*3.8)),phase,seed%113,spread)
      if(power>light.intensity){
        light.position.copy(p).addScaledVector(axis,.25*s)
        light.intensity=power
      }
    }
    if(age>.69)return
    // Gas leaves the bore at speed and curls into the crosswind. Preserve
    // the launch position when the rifle is lowered between shots.
    const r=random(seed+111)
    for(let i=0;i<5;i++){
      const u=age-i*.009,life=.33+.32*r()
      const lateral=r()-.5,roll=r()-.5,density=.21+.12*r()
      if(u<0||u>life)continue
      const f=1-u/life,travel=1-Math.exp(-u*11),w=s*(.26+travel*(.53+i*.095)+u*1.8)
      const d=travel*s*(2.45-i*.45),swirl=travel*lateral*s
      const x=tip.x+a.x*d+a.z*swirl+u*1.9,y=tip.y+a.y*d+u*(1.52+roll)+.23*swirl,z=tip.z+a.z*d-a.x*swirl+u*.6
      smoke(x,y,z,w,w*(1.98-.79*travel),density*f**1.32,i<2?0xc8c2ae:0xaaaeb0,
        lean(a.x,a.y+u,a.z)+roll*travel*2,.06+.39*travel,i)
    }
  }
  // Choose all velocities once. Dust loses speed much faster than chips,
  // which leave the impact face, tumble, and drop under gravity.
  function ejecta(state){
    const {hit:{normal:n,point,kind},size:s,tip}=state
    const r=random(state.seed^0x51be98)
    const body=kind==='body',metal=kind==='metal',water=kind==='water'
    const hard=kind==='ground'&&road(point.x,point.z)
    const floor=kind==='ground'||kind==='sand'||water
    const [cloud,tint]=hard?[0xafa99f,0x524d48]:dust[kind]
    const incoming=point.clone().sub(tip).normalize()
    const tangent=incoming.clone().projectOnPlane(n)
    const side=V().crossVectors(n,Math.abs(n.y)>.89?V(1,0,0):V(0,1,0)).normalize()
    const up=V().crossVectors(n,side)
    const count=metal?16:water?12:body?6:kind==='cloth'?3:11
    const bits=[],mist=[]
    const spray=water?1.6:floor?1.07:body?.79:.9
    for(let i=0;i<count;i++){
      const angle=i*2.4+r(),radius=(.17+r()*.83)*(floor?.58:1.3)
      const v=n.clone().multiplyScalar(.38+r()*.79)
      v.addScaledVector(side,radius*Math.cos(angle)).addScaledVector(up,radius*Math.sin(angle))
      v.addScaledVector(tangent,metal?.89:hard?.66:floor?.45:.13)
      const speed=(metal?9+r()*27:water?9+r()*12:body?2+r()*6:4+r()*13)*s
      v.normalize().multiplyScalar(speed)
      const width=(.044+r()**2*.122)*s*(body?.51:1)
      const life=metal?.079+r()*.216:body?.12+r()*.14:water?.33+r()*.31:.39+r()*.42
      bits.push({v,width,life,angle,col:i%4?tint:cloud})
    }
    for(let i=0;i<(body?5:metal?4:8);i++){
      const a=i*2.4+r(),fast=i<3
      const radius=fast?.24+r()*.5:.58+r()*.94
      const drift=n.clone().multiplyScalar(fast?.83+r()*.82:.19+r()*.44)
      drift.addScaledVector(side,radius*Math.cos(a)).addScaledVector(up,radius*Math.sin(a))
      drift.addScaledVector(tangent,hard?.89:floor?.54:.14)
      drift.multiplyScalar(s*spray*(fast?1.42:.87))
      const scale=s*spray*(.63+r()*.57)
      const life=(fast?.29:.49)*(.72+r()*.91)*(body?.78:metal?.65:1)
      mist.push({drift,scale,life,fast,angle:r()*2-1,col:i===0&&!water?tint:cloud})
    }
    return {mist,bits,metal,water,body,hard}
  }
  function impact(state,game,t){
    const {point,normal:n,kind}=state.hit,{x,y,z}=point
    const s=state.size
    if(!state.spray){
      state.spray=ejecta(state)
      marks.add(state.hit,s*(kind==='ground'?1.24:.72),game.time)
      if(kind==='water')water.impact(x,z,game.time,.36)
    }
    const {mist,bits,metal,body,water:wet,hard}=state.spray
    if((metal||hard)&&t<.045){
      const w=(metal?1.14:.51)*s
      fire(x+n.x*.08,y+n.y*.08,z+n.z*.08,w,w,(1-t/.045)*1.11,0xffd79c,0,.72)
    }
    for(const {drift:d,life,scale,fast,angle,col} of mist){
      if(t>=life)continue
      const u=t/life,fade=(1-u)**1.56,move=1-Math.exp(-t*(fast?14:6))
      const w=scale*(fast?.23+u*1.53:.55+u*3.85)
      const h=fast?w+.81*move*d.length():w*1.12
      const roll=fast?lean(d.x,d.y,d.z)+angle*u:angle*3+u
      const opacity=fade*(body?.74:metal?.24:fast?.72:.46)*(hard?1.28:1)
      smoke(x+d.x*move+t*1.54,y+.059+d.y*move+t*(body?-.75:1.11),z+d.z*move+t*.45,
        w,h,opacity,col,roll,fast?.08:.19+u*.56,Math.floor((angle+1)*9))
    }
    for(const {v,width,life,angle,col} of bits){
      if(t>=life)continue
      const u=t/life,fall=body?8:12.51
      const px=x+v.x*t,py=y+v.y*t-fall*t*t,pz=z+v.z*t
      if(py<=ground.height(px,pz))continue
      const spark=metal||hard&&angle<4
      if(spark||wet){
        const w=width*(1-.48*u)
        const h=w+Math.min(.63,v.length()*(spark?.016:.007))*(1-u)
        const color=wet?0xcde3ea:u<.31?0xffe4a0:u<.62?0xff9e39:0xf9530a
        fire(px,py,pz,w,h,(wet?.76:2.1)*(1-u*u),color,lean(v.x,v.y-2*fall*t,v.z),.42)
      }else{
        const w=width*Math.min(1,4*(1-u))
        const spin=angle+t*(14+angle)
        chip(kind==='wood',px,py,pz,w,w*.69,w*(kind==='wood'?3.6:1.54),spin,spin*.79,angle,col)
      }
    }
  }
  return (game,center,span,depth,alpha)=>{
    cases.count=0
    const near=(x,z)=>Math.abs(x-center.x)<span/2+60&&Math.abs(z-center.z)<depth/2+60
    for(const e of game.effects){
      if(e.type!=='shot'||!e.shooter||!near(e.x,e.z)&&!near(e.tx,e.tz))continue
      const age=Math.max(0,e.total-e.life+(alpha-1)/30)
      // The bunker reports a whole burst with one damage result. The
      // Willys already reports each round separately.
      let rounds=cache.get(e)
      if(!rounds){
        const times=e.shooter.kind==='bunker'?burst:single
        rounds=times.map((at,i)=>({at,shot:i?{...e,hit:false,seed:e.seed+i*1319}:e}))
        cache.set(e,rounds)
      }
      for(const round of rounds){
        const t=age-round.at
        if(t<0)break
        const {shot}=round
        const state=round.state??=capture(shot,game,t)
        if(near(e.x,e.z)&&e.shooter.unit?.visible!==false&&e.shooter.hp!==0){
          muzzle(shot,state,t)
          if(e.shooter.unit&&!e.from)eject(state,e.shooter,t)
        }
        if(state.hit&&t>=state.delay)impact(state,game,t-state.delay)
      }
    }
    if(cases.count)cases.instanceMatrix.needsUpdate=true
    flashes.flush()
    marks.draw(game.time)
  }
}
