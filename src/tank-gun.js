import * as T from 'three'
import {bake} from '../vendor/muster/core/bake.ts'
import {metre} from './scale.js'
import {gunPower,recoilDistance} from './recoil.js'

// Preserve the authored elevation and the centre of the bore through the
// carriage transform. The shield, cradle, wheels and trails stay fixed.
export function extractFieldGun(root){
  const slide=root.getObjectByName('recoiling-mass')
  if(!slide)return
  const frame=new T.Group()
  root.add(frame)
  frame.attach(slide)
  root.remove(frame)
  const tip=new T.Vector3().fromArray(slide.userData.tip).applyMatrix4(slide.matrix)
  const axis=new T.Vector3(0,0,1).transformDirection(slide.matrix)
  const {group}=bake(frame)
  for(const mesh of group.children)mesh.name='gun-slide'
  return {tip:tip.toArray(),axis:axis.toArray(),parts:[...group.children]}
}

export function fieldGun(piece,kind){
  const parts=piece.children[0].children.filter(o=>o.name==='gun-slide')
  const tip=new T.Vector3().fromArray(piece.userData.muzzle)
  const axis=new T.Vector3().fromArray(piece.userData.bore)
  function recoil(age){
    const d=recoilDistance(kind,age)
    for(const part of parts)part.position.copy(axis).multiplyScalar(-d)
  }
  function fire(){
    const origin=piece.localToWorld(tip.clone())
    const direction=axis.clone().transformDirection(piece.matrixWorld)
    const vent=[]
    for(let i=1;i<=9;i++){
      const age=i*.075
      vent.push({age,axis:direction,tip:origin.clone().addScaledVector(direction,-metre*recoilDistance(kind,age))})
    }
    return {kind,tip:origin,axis:direction,power:gunPower(kind),vent}
  }
  return {recoil,fire}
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
  const power=gunPower(kind)
  const tip=new T.Vector3().fromArray(model.userData.muzzle)
  function muzzle(pose,aim,age=0){
    const hull=new T.Euler(pose.pitch,Math.PI/2-pose.yaw,pose.bank,'YXZ')
    const head=new T.Euler(0,kind==='stug'?0:pose.yaw-aim,0)
    const origin=tip.clone()
    origin.z-=recoilDistance(kind,age)
    origin.applyEuler(head).add(mount.position).multiplyScalar(metre).applyEuler(hull)
    origin.add(new T.Vector3(pose.x,pose.y,pose.z))
    const axis=new T.Vector3(0,0,1).applyEuler(head).applyEuler(hull)
    return {kind,tip:origin,axis,power,age}
  }
  function recoil(age){
    const offset=recoilDistance(kind,age)
    for(const part of parts)part.position.z=-offset
    return offset
  }
  // Sample the interpolated pose (including pitch and traverse) only while
  // the short flash is attached to the gun. Smoke keeps the launch frame.
  function mouth(){
    const start=mount.localToWorld(tip.clone().add(parts[0].position))
    return {start,direction:new T.Vector3(0,0,1).transformDirection(mount.matrixWorld)}
  }
  return {muzzle,recoil,power,mouth}
}
