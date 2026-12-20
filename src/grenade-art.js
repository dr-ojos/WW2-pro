import * as T from 'three'
import {releaseTime} from './grenades.js'
import {clamp,surface} from './world.js'

const metal=new T.MeshStandardMaterial({color:0x45482b,roughness:.68,metalness:.36})
const edge=new T.MeshStandardMaterial({color:0xa09666,roughness:.48,metalness:.55})
const wood=new T.MeshStandardMaterial({color:0x8a623b,roughness:.86})
const shadow=new T.MeshBasicMaterial({color:0x1a1510,transparent:true,opacity:.49,depthWrite:false})
const trail=new T.LineBasicMaterial({transparent:true,vertexColors:true,depthWrite:false})
const steps=16

function create(scene){
  const root=new T.Group(),body=new T.Group(),egg=new T.Group(),stick=new T.Group()
  root.name='Granada de mano'
  body.add(egg,stick)
  root.add(body)
  function piece(parent,geo,material,x,y,z=0){
    const m=new T.Mesh(geo,material)
    // Draw after the occlusion mask so a grenade in hand doesn't tint the glove.
    m.renderOrder=8
    m.position.set(x,y,z);m.castShadow=true;parent.add(m)
    return m
  }
  piece(egg,new T.SphereGeometry(.15,12,10),metal,0,0).scale.y=1.34
  for(const h of [-.09,0,.09])piece(egg,new T.TorusGeometry(h?.135:.15,.013,5,14),edge,0,h).rotation.x=Math.PI/2
  piece(egg,new T.CylinderGeometry(.057,.085,.092,8),edge,0,.21)
  piece(egg,new T.BoxGeometry(.043,.28,.053),edge,.125,.106).rotation.z=.39
  piece(stick,new T.CylinderGeometry(.055,.05,.61,10),wood,0,0)
  piece(stick,new T.CylinderGeometry(.132,.132,.322,12),metal,0,.39)
  for(const h of [.24,.54,-.3])piece(stick,new T.CylinderGeometry(h<0?.066:.139,h<0?.066:.139,.033,12),edge,0,h)
  const shade=new T.Mesh(new T.CircleGeometry(1,16),shadow)
  shade.rotation.x=-Math.PI/2
  const geometry=new T.BufferGeometry()
  const points=new T.BufferAttribute(new Float32Array(steps*3),3)
  const colors=new T.BufferAttribute(new Float32Array(steps*4),4)
  for(let i=0;i<steps;i++)colors.setXYZW(i,1,.78,.4,.86*(1-i/(steps-1))**1.4)
  geometry.setAttribute('position',points);geometry.setAttribute('color',colors)
  const trace=new T.Line(geometry,trail)
  trace.frustumCulled=false
  root.add(trace,shade)
  scene.add(root)
  return {root,body,egg,stick,shade,trace,points}
}

// The hand is sampled from the animated rig. Only presentation depends on
// rendering the thrower. The simulation owns time, destination and damage.
function point(out,g,t){
  const a=g.launch,u=clamp(t/g.flight,0,1),bounce=clamp((t-g.flight)/.32,0,1)
  const f=.94*u+.06*bounce*(2-bounce)
  const x=a.x+(g.x-a.x)*f,z=a.z+(g.z-a.z)*f
  const floor=surface(x,z)+.22
  const arc=24*g.flight*g.flight*u*(1-u)+4.6*bounce*(1-bounce)
  return out.set(x,Math.max(floor,a.y+(floor-a.y)*u+arc),z)
}

export function grenadeArt(scene,ground){
  const pool=[],v=new T.Vector3()
  return (game,alpha)=>{
    let count=0
    const time=game.time+(alpha-1)/30
    for(const g of game.grenades||[]){
      const age=time-g.start,t=age-releaseTime
      if(age<.22||t<0&&(!g.hand||!g.thrower.unit.visible))continue
      const {root,body,egg,stick,shade,trace,points}=pool[count]??=create(scene)
      count++;root.visible=true
      egg.visible=!g.team;stick.visible=!!g.team
      trace.visible=t>0&&t<g.flight+.12
      shade.visible=t>=0
      if(t<0){
        body.position.copy(g.hand)
        body.rotation.set(-.42,g.thrower.aim,.25)
        body.scale.setScalar(1)
        continue
      }
      if(!g.launch){
        const a=g.origin||g.thrower
        g.launch=g.handAt>=g.start+releaseTime-.085?g.hand.clone():new T.Vector3(a.x,surface(a.x,a.z)+4.7,a.z)
      }
      point(body.position,g,t)
      const {x,z}=body.position
      const h=ground.height(x,z)
      const spin=Math.min(t,g.flight+.32)
      const rest=T.MathUtils.smoothstep(t,g.flight,g.flight+.32)
      body.rotation.set(.2+spin*8,spin*4,.7+spin*10)
      const roll=body.rotation
      const angle=(from,to)=>from+Math.atan2(Math.sin(to-from),Math.cos(to-from))*rest
      roll.x=angle(roll.x,Math.PI/2)
      roll.z=angle(roll.z,0)
      body.scale.setScalar(1+.47*Math.sin(Math.PI*clamp(t/g.flight,0,1)))
      shade.position.set(x,h+.06,z)
      shade.scale.setScalar(.25+.016*Math.max(0,body.position.y-h))
      if(trace.visible){
        for(let i=0;i<steps;i++){
          point(v,g,t-i*.012)
          points.setXYZ(i,v.x,v.y,v.z)
        }
        points.needsUpdate=true
      }
    }
    for(let i=count;i<pool.length;i++)pool[i].root.visible=false
  }
}
