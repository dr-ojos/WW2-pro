import * as T from 'three'
import {random,surface} from './world.js'
import {front,winter} from './theaters.js'
import {gustAt} from './wind.js'

// A curled blade, darker on the folded side, with a narrow stem.
function dryLeaf(){
  const p=[],colors=[],indices=[]
  const rows=[[0,-.64,.015],[.01,-.39,.024],[.055,-.22,.21],[.08,.03,.31],[.135,.26,.185],[.23,.52,.009]]
  for(const [y,z,w] of rows){
    const i=p.length/3
    p.push(-w,y-.28*w,z, .01,y,z, w*.91,y-.49*w,z+.06*w)
    const v=i<4?.44:1
    colors.push(.57*v,.46*v,.35*v,1.22*v,1.14*v,.94*v,.83*v,.68*v,.56*v)
    if(i)for(let j=i;j<i+2;j++)indices.push(j-3,j,j-2,j-2,j,j+1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

export function fallingLeaves(scene,crowns){
  const r=random(5429+front.seed),capacity=160
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,emissive:0x291709})
  const mesh=new T.InstancedMesh(dryLeaf(),mat,capacity)
  mesh.name='Hojas secas'
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.count=0
  scene.add(mesh)
  const palette=[0xce8334,0x986234,0xb9a049,0xa75623,0xe3ae51,0xb27126]
  const pool=Array.from({length:capacity},(_,i)=>{
    mesh.setColorAt(i,new T.Color(palette[i%palette.length]))
    return {p:new T.Vector3()}
  })
  // Pack live leaves at the front. The colour stays with the particle when
  // another leaf settles and its slot is reused.
  const dummy=new T.Object3D(),matrix=new T.Matrix4(),point=new T.Vector3()
  const tint=new T.Color(),oldTint=new T.Color()
  function release(tree,time,dx,dz,force){
    const {crown,slot}=tree
    crown.getMatrixAt(slot,matrix)
    const {index,attributes:{position}}=crown.geometry
    if(!index.count)return
    const leaf=pool[mesh.count++]
    // Sample actual leaf cards from the active LOD, even on torn trees.
    // Prefer the leeward edge so the leaf can clear the canopy.
    let best=-Infinity
    for(let j=0;j<7;j++){
      const base=6*Math.floor(r()*(index.count/6))
      point.fromBufferAttribute(position,index.getX(base)).applyMatrix4(matrix)
      const score=(point.x-tree.x)*dx+(point.z-tree.z)*dz+.31*(point.y-tree.y)+r()*tree.width*.23
      if(score>best){leaf.p.copy(point);best=score}
    }
    const flex=.043*tree.h*force
    leaf.p.x+=dx*flex
    leaf.p.z+=dz*flex
    leaf.start=time
    leaf.speed=(5+r()*6)*force
    leaf.phase=r()*6.28
    leaf.spin=(r()<.5?-1:1)*(2.2+r()*4)
    leaf.size=.48+r()*.48
    leaf.sink=3.9+r()*2.8
    leaf.rest=0
  }
  let last
  return (wind,center,w,d,k)=>{
    const {x:time,y:dx,z:dz,w:power}=wind
    const dt=last===undefined?0:Math.min(.4,Math.max(0,time-last))
    last=time
    if(k<1.5){mesh.count=0;return}
    if(!dt)return
    for(const t of crowns){
      if(mesh.count===capacity)break
      if(t.down!==undefined||t.burn||time<t.nextDrop||
        Math.abs(t.x-center.x)>.5*w+36||Math.abs(t.z-center.z)>.5*d+40)continue
      const gust=gustAt(time-Math.min(.55,t.h*.013),t.x,t.z)
      if(gust<.38+.36*Math.abs(Math.sin(t.spin*9)))continue
      t.nextDrop=time+3.5+r()*1.5
      if(winter&&r()<.75)continue
      const count=1+Math.floor(r()*(t.dry?5:3))
      for(let j=0;j<count&&mesh.count<capacity;j++)release(t,time,dx,dz,gust*power)
    }
    const detail=T.MathUtils.smoothstep(k,1.5,3.2)
    for(let i=0;i<mesh.count;i++){
      const leaf=pool[i],{p,phase,spin,start}=leaf
      const age=time-start,roll=age*spin+phase
      if(!leaf.rest&&age>0){
        const load=gustAt(time,p.x,p.z)*power
        leaf.speed+=((1.65+load*13)-leaf.speed)*(1-Math.exp(-dt*2.9))
        const drift=2.1*Math.sin(roll)+1.35*Math.cos(age*2.1+phase)
        p.x+=(dx*leaf.speed-dz*drift)*dt
        p.z+=(dz*leaf.speed+dx*drift)*dt
        p.y+=(1.8*Math.sin(roll*1.64)+2.6*load-leaf.sink*(1-Math.exp(-age*3)))*dt
        const ground=surface(p.x,p.z)+.09
        if(p.y<=ground){p.y=ground;leaf.rest=time}
      }
      if(age>15||leaf.rest&&time-leaf.rest>1.7){
        mesh.getColorAt(i,oldTint)
        mesh.getColorAt(mesh.count-1,tint)
        mesh.setColorAt(i,tint)
        mesh.setColorAt(mesh.count-1,oldTint)
        mesh.instanceColor.needsUpdate=true
        pool[i]=pool[--mesh.count];pool[mesh.count]=leaf
        i--;continue
      }
      const settle=leaf.rest?T.MathUtils.smoothstep(time-leaf.rest,0,.28):0
      const fade=leaf.rest?1-T.MathUtils.smoothstep(time-leaf.rest,.55,1.7):1-T.MathUtils.smoothstep(age,13,15)
      dummy.position.copy(p)
      const flat=Math.round(roll/Math.PI)*Math.PI
      dummy.rotation.set((.42+Math.sin(roll)*.84)*(1-settle),phase+spin*((leaf.rest||time)-start)*.51,roll+(flat-roll)*settle,'YXZ')
      dummy.scale.setScalar(detail*leaf.size*fade*T.MathUtils.smoothstep(age,0,.13))
      dummy.updateMatrix()
      mesh.setMatrixAt(i,dummy.matrix)
    }
    if(mesh.count)mesh.instanceMatrix.needsUpdate=true
  }
}
