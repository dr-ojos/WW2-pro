import * as T from 'three'
import {bake} from '../vendor/muster/core/bake.ts'
import {metre} from './scale.js'

// Stroke in model metres and relative impulse, tuned for the game camera.
const guns={
  sherman:[.35,1],churchill:[.34,.86],cromwell:[.34,1.03],
  panzer:[.39,1.06],panther:[.42,1.08],tiger:[.46,1.13],
  stug:[.36,.96],t34:[.41,1.11],is2:[.56,1.38]
}

// The muzzle, tube and bore are separate authored meshes. Take whole parts
// crossing a plane ahead of the sleeve, before the material batches merge.
// The Panzer's clamp is closer in. The StuG is in hull coordinates.
export function extractGun(kind,root){
  const plane=kind==='stug'?3.3:kind==='panzer'?1.9:2.12
  const parts=[],box=new T.Box3(),local=new T.Matrix4(),tip=new T.Vector3()
  let length=0
  root.updateMatrixWorld(true)
  const inv=root.matrixWorld.clone().invert()
  root.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh)return
    const g=o.geometry
    if(!g.boundingBox)g.computeBoundingBox()
    box.copy(g.boundingBox).applyMatrix4(local.multiplyMatrices(inv,o.matrixWorld))
    if(box.max.z<=plane)return
    parts.push(o)
    // The tube itself gives the bore axis even with asymmetric fittings.
    if(box.max.z-box.min.z>length){
      length=box.max.z-box.min.z
      box.getCenter(tip)
    }
  })
  const slide=new T.Group()
  root.add(slide)
  for(const part of parts)slide.attach(part)
  root.remove(slide)
  const {group,stats}=bake(slide)
  tip.z=stats.bounds.max.z
  for(const mesh of group.children)mesh.name='gun-slide'
  return {tip:tip.toArray(),parts:[...group.children]}
}

export function tankGun(model,kind){
  const mount=model.children[kind==='stug'?0:1]
  const parts=mount.children.filter(o=>o.name==='gun-slide')
  const [stroke,power]=guns[kind]
  const tip=new T.Vector3().fromArray(model.userData.muzzle)
  function muzzle(pose,aim,age=0){
    const hull=new T.Euler(pose.pitch,Math.PI/2-pose.yaw,pose.bank,'YXZ')
    const head=new T.Euler(0,kind==='stug'?0:pose.yaw-aim,0)
    const origin=tip.clone()
    origin.z-=distance(age)
    origin.applyEuler(head).add(mount.position).multiplyScalar(metre).applyEuler(hull)
    origin.add(new T.Vector3(pose.x,pose.y,pose.z))
    const axis=new T.Vector3(0,0,1).applyEuler(head).applyEuler(hull)
    return {tip:origin,axis,power,age}
  }
  function distance(age){
    if(age<=0||age>=.085+.43*power)return 0
    // Sharp initial impulse, then a slower, cushioned return to battery.
    const t=Math.min(1,Math.max(0,(age-.085)/(.43*power)))
    const offset=age<.085?1-(1-age/.085)**3:1-t*t*(3-2*t)
    return stroke*offset
  }
  function recoil(age){
    const offset=distance(age)
    for(const part of parts)part.position.z=-offset
    return offset
  }
  return {muzzle,recoil,power}
}
