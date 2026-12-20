import {pivot} from './mounted-fire.js'
import {pal} from '../vendor/muster/assets/usa/m4a3-sherman/palette.ts'
import {m2hb,pintlePost} from '../vendor/muster/assets/usa/m4a3-sherman/mg.ts'
import {bakeChassis} from './running-gear.js'
import {extractGun,extractFieldGun} from './tank-gun.js'
import {manVehicle} from './crew.js'
import {openHatch} from './hatches.js'
import {packTruck} from './truck-load.js'
import {fitTank,numberTank} from './tank-kit.js'
import {metre} from './scale.js'
import * as T from 'three'
import sherman from '../vendor/muster/assets/usa/m4a3-sherman.asset.ts'
import panzer from '../vendor/muster/assets/germany/panzer-iv-h.asset.ts'
import tiger from '../vendor/muster/assets/germany/tiger-i.asset.ts'
import panther from '../vendor/muster/assets/germany/panther-g.asset.ts'
import stug from '../vendor/muster/assets/germany/stug-iii-g.asset.ts'
import churchill from '../vendor/muster/assets/uk/churchill-vii.asset.ts'
import t34 from '../vendor/muster/assets/soviet/t-34-85.asset.ts'
import {bake} from '../vendor/muster/core/bake.ts'
import {weatherTank,applyFinish} from './armor-weather.js'

import truck from '../vendor/muster/assets/germany/opel-blitz.asset.ts'
import zis5 from '../vendor/muster/assets/soviet/zis-5.asset.ts'
import jeep from '../vendor/muster/assets/usa/willys-mb.asset.ts'
import cromwell from '../vendor/muster/assets/uk/cromwell.asset.ts'
import is2 from '../vendor/muster/assets/soviet/is-2.asset.ts'
import pak from '../vendor/muster/assets/germany/pak-40.asset.ts'
import zis3 from '../vendor/muster/assets/soviet/zis-3.asset.ts'
import m2a1 from '../vendor/muster/assets/usa/m2a1-howitzer.asset.ts'
import qf25 from '../vendor/muster/assets/uk/qf-25pdr.asset.ts'
import {D as opel} from '../vendor/muster/assets/germany/opel-blitz/dims.ts'
import {D as zis} from '../vendor/muster/assets/soviet/zis-5/dims.ts'
import {D as willys} from '../vendor/muster/assets/usa/willys-mb/dims.ts'

const inventory={sherman,panzer,tiger,panther,stug,churchill,t34,cromwell,is2,truck,zis5,jeep,pak,zis3,m2a1,qf25}
const wheels={truck:opel,zis5:zis,jeep:willys}
const templates=new Map()
let current
export function finish(art){
  current=art
  for(const [kind,{variants}] of templates)for(const model of variants.values())applyFinish(kind,model,art)
}

// Bake both sides of each axle in hull coordinates for the shared contact
// mask. Only after sampling the volume do we pivot them about their centres.
function assemble(kind,alternate){
  const def=inventory[kind]
  const body=def.build({aa:false,cover:'open',windscreen:alternate?'folded':'up'},{detail:'high'})
  const model=new T.Group(),dims=wheels[kind]
  if(def.category==='Armor')model.userData.hatch=openHatch(kind,body)
  let head=new T.Group(),gun
  if(def.category==='Armor'&&kind!=='stug'){
    const turret=body.children[kind==='churchill'||kind==='cromwell'?3:2]
    body.remove(turret)
    gun=extractGun(kind,turret)
    head=bake(turret).group
    head.position.copy(turret.position)
  }else if(kind==='stug')gun=extractGun(kind,body)
  else if(!dims)gun=extractFieldGun(body)
  if(kind==='jeep'){
    const palette=pal(),post=pintlePost(palette,pivot.y-.623)
    post.position.set(pivot.x,.623,pivot.z)
    body.add(post)
    head=bake(m2hb(palette)).group
    head.name='Browning M2 HB'
    head.position.copy(pivot)
  }
  const axles=[]
  if(dims){
    for(const z of [dims.zF,dims.zR]){
      const parts=new T.Group()
      parts.add(...body.children.filter(o=>o.position.z===z&&o.position.y===dims.axleY))
      const axle=bake(parts).group
      for(const mesh of axle.children)mesh.userData.axle=z
      axles.push(...axle.children)
    }
  }
  const hull=def.category==='Armor'?bakeChassis(kind,body):bake(body).group
  if(gun){
    model.userData.muzzle=gun.tip
    if(gun.axis)model.userData.bore=gun.axis
    const mount=kind==='stug'||gun.axis?hull:head
    mount.add(...gun.parts)
  }
  if(dims)hull.add(...axles)
  model.name=def.name
  model.add(hull,head)
  model.scale.setScalar(metre)
  return model
}
function mountWheels(model,dims){
  for(const z of [dims.zF,dims.zR]){
    const pivot=new T.Group(),hull=model.children[0]
    pivot.name='axle'
    pivot.position.set(0,dims.axleY,z)
    for(const mesh of hull.children.filter(m=>m.userData.axle===z)){
      mesh.position.sub(pivot.position)
      pivot.add(mesh)
    }
    model.add(pivot)
  }
}
export function roll(model,kind,travel){
  const angle=travel/(metre*wheels[kind].tyreR)
  for(const axle of model.children)if(axle.name==='axle')axle.rotation.x=angle
}

export function vehicle(kind,id=0,preview=false){
  if(!templates.has(kind))templates.set(kind,{variants:new Map(),bases:[]})
  const {variants,bases}=templates.get(kind),variant=id%6
  if(!variants.has(variant)){
    const alternate=kind==='jeep'&&variant%2===1
    const key=alternate?1:0
    // Variants share geometry, voxel field and shadow texture. The material
    // uniforms stay independent even when two vehicles touch in formation.
    const base=bases[key]??=assemble(kind,alternate)
    const model=base.clone()
    weatherTank(kind,model,variant)
    if(kind==='zis5'||kind==='truck')packTruck(model.children[0],variant)
    fitTank(model,kind)
    if(wheels[kind])mountWheels(model,wheels[kind])
    if(current)applyFinish(kind,model,current)
    variants.set(variant,model)
  }
  const unit=variants.get(variant).clone()
  numberTank(unit,kind,id)
  manVehicle(unit,kind,id,preview)
  return unit
}
