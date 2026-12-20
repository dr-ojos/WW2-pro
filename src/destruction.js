import {directHit} from './shot-contact.js'
import {gunPower} from './recoil.js'
import {flashBatch} from './weapon-flash.js'
import {houseFires,vehicleFires} from './flames.js'
import {plume} from './exhaust.js'
import {smallArms} from './small-arms.js'
import {discharge} from './muzzle.js'
import * as T from 'three'
import {surface,clamp,onBridge,random} from './world.js'
import {impactGround,inWater} from './impact-ground.js'
import {grenadeArt} from './grenade-art.js'
import {blastPlumes} from './blast-plumes.js'
import {feedTime,plumeLife} from './building-blast.js'

export function destruction(scene,landscape){
  const ground=impactGround(scene,landscape.clock.ground,refitDebris)
  const {burst,smoke,fire,flames,flush}=blastPlumes(scene)
  const jets=flashBatch(scene,96,'Fogonazos de cañón')
  const events=[],seen=new WeakSet()
  const matrix=new T.Object3D(),color=new T.Color()
  const light=new T.PointLight(0xff9835,0,85,1.56)
  scene.add(light)
  const rough=new T.MeshStandardMaterial({roughness:.97})
  function batch(geo,mat,n){
    const m=new T.InstancedMesh(geo,mat,n)
    m.count=0;m.frustumCulled=false
    m.castShadow=m.receiveShadow=mat===rough
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(m)
    return m
  }
  const rock=batch(new T.DodecahedronGeometry(.5),rough,1900)
  const shard=batch(new T.BoxGeometry(),rough,1100)
  // Flying and settled fragments share geometry. Batch the latter separately
  // so a quiet battlefield does not upload thousands of matrices per frame.
  const rested=[rock,shard].map(m=>batch(m.geometry,rough,4200))
  // A later hit (or retirement of an old crater) changes the floor under
  // existing rubble. Preserve each piece's orientation and burial depth.
  function refitDebris(x,z,reach){
    for(const m of rested){
      const a=m.instanceMatrix.array
      let moved=false
      for(let i=0;i<m.count*16;i+=16){
        const px=a[i+12],pz=a[i+14]
        if((px-x)**2+(pz-z)**2>reach*reach)continue
        a[i+13]=ground.height(px,pz)+Math.hypot(a[i+4],a[i+5],a[i+6])*.31
        moved=true
      }
      if(moved)m.instanceMatrix.needsUpdate=true
    }
  }
  function fragment(mesh,x,y,z,w,h,d,rx,ry,rz,col){
    const limit=mesh.instanceMatrix.count
    if(mesh.count>=limit&&mesh.userData.cursor===undefined)return
    const i=mesh.count<limit?mesh.count++:mesh.userData.cursor++%limit
    matrix.position.set(x,y,z);matrix.scale.set(w,h,d);matrix.rotation.set(rx,ry,rz);matrix.updateMatrix()
    if(col!==undefined)mesh.setColorAt(i,color.set(col))
    mesh.setMatrixAt(i,matrix.matrix)
  }
  for(const m of rested)m.userData.cursor=0
  function scatter(e,radius){
    const r=random(e.seed+113)
    const n=e.collapse?94:e.water?44:e.shell?94:e.burning?58:27
    e.bits=[]
    for(let j=0;j<n;j++){
      const angle=r()*Math.PI*2
      const end=radius*((j%8===0?.13:.48)+r()**2*(e.collapse?1.52:1.22))
      const x=e.x+Math.cos(angle)*end,z=e.z+Math.sin(angle)*end
      const split=!e.water&&(e.collapse||e.structure||e.deck||e.burning)&&r()<(e.collapse?.79:.59)
      const width=(.29+r()**2*(e.water?.92:2.08))*e.size
      const beam=split&&e.collapse&&j%4===0
      const tint=e.water?0xc7dde3:beam?0x63432e:split?
        (e.burning&&!e.collapse?0x393737:e.deck?0x56514a:[0x95543c,0x72665a,0x45362e][j%3]):
        [0x423128,0x695140,0x271f1a,0x4f443a,0x342820][j%5]
      const duration=.39+r()*.91+end*.009
      e.bits.push({x,z,split,width,height:width*(.33+r()*.55),length:width*(beam?4.6:.69+r()*1.23),
        angle,roll:r()*.82-.41,duration,tint,land:!e.water&&!inWater(x,z)&&onBridge(x,z)===e.deck})
    }
  }
  function debris(e,t,visible){
    if(!e.bits)return
    let airborne=false
    for(const b of e.bits){
      if(b.done)continue
      const u=clamp(t/b.duration,0,1),settled=u===1
      if(settled)b.done=true
      else airborne=true
      if(settled?!b.land:!visible)continue
      const f=u<.84?u*1.14:.9576+.265*(u-.84)
      const x=e.x+(b.x-e.x)*f,z=e.z+(b.z-e.z)*f
      const arc=u<.84?27*b.duration*b.duration*u*(.84-u):18*(u-.84)*(1-u)
      const y0=e.y+(e.collapse?8:0)
      const y1=b.land?ground.height(b.x,b.z)+b.height*.31:0
      const fall=Math.min(1,u/.84)
      const y=y0+(y1-y0)*(e.structure?fall*fall:fall)+arc
      const spin=(1-u)*b.duration*8
      const m=settled?rested[+b.split]:b.split?shard:rock
      fragment(m,x,y,z,b.width,b.height,b.length,spin+b.roll,b.angle+spin*.7,spin*1.5,b.tint)
      if(settled){
        m.instanceMatrix.needsUpdate=true
        m.instanceColor.needsUpdate=true
      }
    }
    if(!airborne)e.bits=null
  }
  function spawn(e,time){
    const {x,z,type}=e
    const burning=type==='wreck',shell=type==='shell',small=type==='dust'
    const deck=onBridge(x,z),water=inWater(x,z)
    const grenade=type==='grenade'
    const force=burning?81:shell?104:type==='blast'?27:grenade?9:0
    const when=time-(e.total-e.life),seed=Math.floor(x*431+z*13+when*509)
    const y=water?.1:surface(x,z)+(burning?4:.48)
    const event={x,y,z,when,grenade,seed,water,deck,burning,small,shell,tracked:e.tracked,
      life:small?e.total:grenade?2.7:burning&&!water?20:water?2.6:shell?6:3.3,size:small?.28:grenade?.36:type==='blast'?.57:1}
    if(shell||e.target){
      event.ordnance=true
      event.size=shell?(e.kind==='qf25'?.8:1):.54*gunPower(e.kind)
      if(!water&&e.tip&&(e.target?.tank||e.target?.left!==undefined)){
        const hit=directHit(e.target,e.tip,new T.Vector3(x,surface(x,z),z),random(seed)())
        if(hit){
          // Keep battle damage at the simulation coordinates. Draw the
          // strike on the exposed face and leave no crater under a tank.
          event.face=hit.normal
          event.metal=hit.kind==='metal'
          Object.assign(event,hit.point)
          event.life=2.25
        }
      }
    }
    if(shell&&!water&&!event.face){
      const structure=landscape.village.shellContact?.(e)
      if(structure){
        event.structure=structure
        event.y=structure.y+.5
        // After a second hit, the old column detaches and drifts while the
        // new one grows from the fresh breach. Never restart the whole cloud.
        for(const prior of events)if(prior.structure?.id===structure.id){
          prior.stop=Math.min(prior.stop,when-prior.when)
        }
        event.stop=feedTime
        event.life=plumeLife
      }
    }
    if(burning&&!water)event.fires=vehicleFires(event,e.yaw,e.kind)
    if(force&&water){
      landscape.water.impact(x,z,when,force*.036)
      scatter(event,16)
    }else if(force){
      const impact={x,z,force,when,damage:e.damage}
      landscape.grove.impact(impact)
      landscape.grass.impact(impact)
      const hit=landscape.village.impact(impact)
      if(hit){
        const previous=events.findIndex(v=>v.house===hit)
        if(previous>=0)events.splice(previous,1)
        // Window fires belong to the facade and stop when its openings disappear.
        const vented=hit.root.userData.vents?.length
        const collapse={house:hit,fires:vented?null:houseFires(hit),x:hit.x,y:hit.root.position.y+3,z:hit.z,when,seed:seed+937,life:vented?2.7:16,
          burning:true,collapse:true,deck:false,size:1.27}
        scatter(collapse,19)
        events.push(collapse)
      }
      if(event.structure){
        scatter(event,22*event.size)
      }else if(!event.face)scatter(event,ground.mark(event))
    }
    events.push(event)
  }
  const grenades=grenadeArt(scene,ground)
  const shots=smallArms(scene,ground,landscape.water,smoke,fire,light,(wood,...args)=>fragment(wood?shard:rock,...args))
  const exhaustPuff=(x,y,z,size,opacity,tint,rot)=>smoke(x,y,z,size,size*.95,opacity,tint,rot,.42)
  return (game,center,span,depth,alpha=0)=>{
    for(const e of game.effects)if(!seen.has(e)&&['dust','blast','wreck','shell','grenade'].includes(e.type)){
      seen.add(e);spawn(e,game.time)
    }
    rock.count=shard.count=light.intensity=0
    for(const e of game.effects){
      if(e.type!=='exhaust'&&e.type!=='discharge')continue
      if((e.owner!==undefined&&!game.units[e.owner]?.visible)||Math.abs(e.x-center.x)>span/2+21||Math.abs(e.z-center.z)>depth/2+21)continue
      if(e.type==='discharge')discharge(e,alpha,smoke,fire,light,jets)
      else plume(e,exhaustPuff)
    }
    for(let i=events.length-1;i>=0;i--){
      const e=events[i],t=Math.max(0,game.time-e.when+alpha/30)
      const margin=e.structure?240:100
      const visible=Math.abs(e.x-center.x)<span/2+margin&&Math.abs(e.z-center.z)<depth/2+margin
      debris(e,t,visible)
      if(t>e.life){events.splice(i,1);continue}
      if(visible)burst(e,t,light)
    }
    grenades(game,alpha)
    shots(game,center,span,depth,alpha)
    landscape.village.smoulder?.(game.time+alpha/30,center,span,depth,smoke,flames,fire)
    jets.flush()
    flush()
    for(const m of [rock,shard])if(m.count){
      m.instanceMatrix.needsUpdate=true
      if(m.instanceColor)m.instanceColor.needsUpdate=true
    }
  }
}
