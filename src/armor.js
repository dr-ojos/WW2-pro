import {metre} from './scale.js'
import * as T from 'three'
import sherman from '../vendor/muster/assets/usa/m4a3-sherman.asset.ts'
import panzer from '../vendor/muster/assets/germany/panzer-iv-h.asset.ts'
import {bake} from '../vendor/muster/core/bake.ts'

const templates=[]
export function vehicle(team){
  if(!templates[team]){
    const def=team?panzer:sherman
    const body=def.build({})
    const turret=body.children[2]
    body.remove(turret)
    const base=bake(body),head=bake(turret)
    const model=new T.Group()
    model.name=def.name
    head.group.position.copy(turret.position)
    model.add(base.group,head.group)
    model.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true})
    model.scale.setScalar(metre)
    templates[team]=model
    console.info(def.name,base.stats.triangles+head.stats.triangles,'triangles')
  }
  return templates[team].clone()
}

export function finish(team,art){
  if(!templates[team])vehicle(team)
  const spec=art[team?'panzer':'sherman']
  templates[team].traverse(o=>{
    const m=o.material,s=m?.userData.surface
    if(!s)return
    const {params:p,uniforms:u}=s
    if(p.wear)u.uSrfWear.value=Math.min(1,p.wear*spec.wear)
    if(p.dust)u.uSrfDust.value=Math.min(1,p.dust*spec.dust)
    u.uSrfDustColor.value.set(art.dustColor)
    if(/^m4a3-(paint|cast|sheet)$/.test(m.name)||p.camo){
      m.color.set(spec.paint)
      m.roughness=spec.rough
      m.defines.SRF_CAMO=''
      u.uSrfCamo1.value.set(spec.camo)
      u.uSrfCamo2.value.set(spec.accent)
      u.uSrfCamoCover.value.set(spec.coverage,spec.coverage*.86)
      u.uSrfCamoScale.value=spec.pattern
      u.uSrfCamoSoft.value=.035
      u.uSrfColorVar.value=.21
      u.uSrfWearColor.value.set(0x847963)
    }
  })
}
