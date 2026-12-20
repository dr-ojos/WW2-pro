import * as T from 'three'
import {Tree} from '../vendor/ez-tree/lib/tree.js'
import {loadPreset} from '../vendor/ez-tree/lib/presets/index.js'
import oak from '../assets/oak.png'
import pine from '../assets/pine.png'
import ash from '../assets/ash.png'
import bark from '../assets/Bark001_1K-JPG_Color.jpg'
import barkNormal from '../assets/Bark001_1K-JPG_NormalGL.jpg'
import {altitude,dist,clamp} from './world.js'

const loader=new T.TextureLoader()
function map(url,linear=false){
  const texture=loader.load(url)
  if(!linear)texture.colorSpace=T.SRGBColorSpace
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.anisotropy=4
  return texture
}
const timber=new T.MeshStandardMaterial({map:map(bark),normalMap:map(barkNormal,true),roughness:.98})
const foliage=[oak,pine,ash].map(url=>new T.MeshLambertMaterial({map:map(url),side:T.DoubleSide,alphaTest:.24}))
const prototypes=new Map()
function species(index,detail){
  const key=3*index+detail
  if(prototypes.has(key))return prototypes.get(key)
  const tree=new Tree(),p=loadPreset(['Oak Medium','Pine Medium','Ash Medium'][index])
  p.branch.radius[0]*=1.35
  if(detail<2){
    p.branch.sections={0:8,1:4,2:2,3:1}
    p.branch.segments={0:6,1:4,2:3,3:3}
    p.branch.children[0]=index===1?59:7
    p.branch.children[1]=3
    p.branch.children[2]=2
    p.leaves.count=13
    p.leaves.size*=index===1?3.8:2.35
    if(!detail){
      p.branch.sections[1]=2
      p.branch.children[0]=index===1?17:5
      p.branch.children[1]=2
      p.leaves.count=4
      p.leaves.size*=1.75
      p.leaves.billboard='single'
    }
  }else p.leaves.size*=index===1?2.4:1.58
  tree.loadFromJson(p)
  const pair=[tree.branchesMesh.geometry,tree.leavesMesh.geometry]
  const bounds=new T.Box3().setFromObject(tree),scale=1/bounds.max.y
  for(const geo of pair)geo.scale(scale,scale,scale)
  const leaf=pair[1],pos=leaf.attributes.position,norm=leaf.attributes.normal,colors=[]
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const n=new T.Vector3(x,y-.36,z).normalize()
    norm.setXYZ(i,n.x,n.y,n.z)
    const light=Math.min(1,.48+y*.54+Math.hypot(x,z)*.25)
    colors.push(light,light,light*.97)
  }
  leaf.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  foliage[index].vertexColors=true
  prototypes.set(key,pair)
  return pair
}
const names=['Roble','Pino','Fresno']
export function specimen(i){
  const group=new T.Group();group.name=names[i]
  species(i,2).forEach((geo,j)=>{
    const m=new T.Mesh(geo,j?foliage[i]:timber)
    m.castShadow=m.receiveShadow=true;group.add(m)
  })
  group.scale.setScalar(22)
  return group
}
export function woods(scene,trees){
  const dummy=new T.Object3D(),tint=new T.Color()
  const groups=names.map((_,type)=>{
    const set=trees.filter(t=>t.type===type)
    const lod=[0,1,2].map(level=>species(type,level).map((geo,j)=>{
      const batch=new T.InstancedMesh(geo,j?foliage[type]:timber,set.length)
      batch.count=0;batch.frustumCulled=false
      batch.castShadow=batch.receiveShadow=true
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
      scene.add(batch);return batch
    }))
    return {set,lod,type}
  })
  for(const b of trees)b.y=altitude(b.x,b.z)
  let cached=null,lastFall=-10
  return {
    tint:color=>foliage.forEach(m=>m.color.set(color)),
    impact(e){
      for(const t of trees)if(!t.down&&dist(t,e)<e.force*.31){
        t.down=e.when;t.direction=Math.atan2(t.x-e.x,t.z-e.z);lastFall=e.when;cached=null
      }
    },
    update(time,center,w,d,k){
      const key=[center.x,center.z,w,d,k].join()
      if(cached===key&&time-lastFall>2)return
      cached=key
      const level=k>6?2:k>2.15?1:0
      for(const {set,lod,type} of groups){
        for(const pair of lod)for(const m of pair)m.count=0
        const [trunk,leaves]=lod[level]
        for(const t of set){
          if(Math.abs(t.x-center.x)>w*.5+48||Math.abs(t.z-center.z)>d*.5+70)continue
          const p=t.down?clamp((time-t.down)/1.27,0,1):0
          const spin=t.down?t.direction:t.x
          dummy.position.set(t.x,t.y-.27,t.z)
          dummy.rotation.set(p*p*1.55,spin,0,'YXZ')
          dummy.scale.set(t.size*1.56,t.h*1.27,t.size*1.56)
          dummy.updateMatrix()
          trunk.setMatrixAt(trunk.count++,dummy.matrix)
          if(p<.82){
            leaves.setMatrixAt(leaves.count,dummy.matrix)
            tint.set(type===2?0xe6bd74:t.color).multiplyScalar(1.6-p)
            leaves.setColorAt(leaves.count++,tint)
          }
        }
        for(const b of [trunk,leaves]){
          b.instanceMatrix.needsUpdate=true
          if(b.instanceColor)b.instanceColor.needsUpdate=true
        }
      }
    }
  }
}
