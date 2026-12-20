import * as T from 'three'
import {bake} from '../vendor/muster/core/bake.ts'
import {trackLayout as sherman} from '../vendor/muster/assets/usa/m4a3-sherman/track.ts'
import {trackLayout as panzer} from '../vendor/muster/assets/germany/panzer-iv-h/track.ts'
import {trackLayout as stug} from '../vendor/muster/assets/germany/stug-iii-g/track.ts'
import {trackLayout as panther} from '../vendor/muster/assets/germany/panther-g/track.ts'
import {trackLayout as tiger} from '../vendor/muster/assets/germany/tiger-i/track.ts'
import {solveTrack as churchill} from '../vendor/muster/assets/uk/churchill-vii/track.ts'
import {solveTrack as cromwell} from '../vendor/muster/assets/uk/cromwell/track.ts'
import {solveTrack as t34} from '../vendor/muster/assets/soviet/t-34-85/track.ts'
import {solveTrack as is2} from '../vendor/muster/assets/soviet/is-2/track.ts'
import * as m4 from '../vendor/muster/assets/usa/m4a3-sherman/dims.ts'
import * as pz from '../vendor/muster/assets/germany/panzer-iv-h/dims.ts'
import * as sg from '../vendor/muster/assets/germany/stug-iii-g/dims.ts'
import * as pg from '../vendor/muster/assets/germany/panther-g/dims.ts'
import * as ti from '../vendor/muster/assets/germany/tiger-i/dims.ts'
import {R as ch} from '../vendor/muster/assets/uk/churchill-vii/dims.ts'
import {R as cr} from '../vendor/muster/assets/uk/cromwell/dims.ts'
import {R as t} from '../vendor/muster/assets/soviet/t-34-85/dims.ts'
import {R as is} from '../vendor/muster/assets/soviet/is-2/dims.ts'

const layouts={sherman,panzer,stug,panther,tiger,churchill,cromwell,t34,is2}
const dimensions={sherman:m4,panzer:pz,stug:sg,panther:pg,tiger:ti,churchill:ch,cromwell:cr,t34:t,is2:is}
const rigs=new Map()

// Keep the original joints, teeth, mirrored faces and paint. Each vertex
// belongs to one rigid part, even when the baker batches it with the hull.
export function bakeChassis(kind,body){
  const layout=layouts[kind](),dims=dimensions[kind]
  const pins=layout.joints??layout.pins,n=pins.length
  const half=dims.TRACK?.x??dims.trackX,pitch=dims.TRACK?.pitch??dims.pitch
  const tags=new Map(),sides=[]
  let count=1 // zero is fixed armour
  const mark=(node,id)=>node.traverse(o=>{if(o.isMesh)tags.set(o,id)})
  const gear=body.children[0].children
  for(const sign of [1,-1]){
    const parts=(sign===1?gear[0]:gear[1].children[0]).children
    const track=parts.at(-1),wheels=[],start=count
    count+=n
    const pinStart=count
    if(kind==='sherman')count+=n
    if(kind==='churchill'){
      // The Churchill builder joins each equal-size link/pin pair in order.
      tags.set(track.children[0],{blocks:n,start})
    }else if(dims.TRACK){
      for(const [j,m] of track.children.entries())tags.set(m,{start:j===2?pinStart:start})
    }else{
      track.children.forEach((m,i)=>mark(m,start+Math.floor(i/2)))
    }
    function wheel(nodes,y,z,r,road=false){
      const id=count++
      for(const node of nodes)mark(node,id)
      const w={id,y,z,r,road}
      wheels.push(w)
      return w
    }
    if(dims.TRACK){
      const {WHEEL,SPROCKET,IDLER,RETURN_ROLLER}=dims
      if(kind==='sherman'){
        for(const bogie of parts.slice(0,3)){
          for(const [j,obj] of bogie.children.entries())if(obj.isGroup&&obj.position.y===WHEEL.y){
            const w=wheel([obj],WHEEL.y,obj.position.z,WHEEL.r,true)
            // Each VVSS station ends with the two arm plates, toe, web,
            // four spindle fittings and the rotating wheel inside them.
            w.arm=count++
            w.lever=Math.sign(w.z-bogie.children[j-8].position.z)*(dims.BOGIE.half-.105)
            for(const arm of bogie.children.slice(j-8,j))mark(arm,w.arm)
          }
          const roller=bogie.children.at(-2)
          wheel(bogie.children.slice(-2),roller.position.y,roller.position.z,dims.ROLLER.r)
        }
      }else{
        const end=parts.length-3-(RETURN_ROLLER?.z.length??0)
        for(const node of parts.slice(0,end))if(node.position.y===WHEEL.y){
          wheel([node],WHEEL.y,node.position.z,WHEEL.r,true)
        }
        RETURN_ROLLER?.z.forEach((z,i)=>wheel(parts[end+i].children.slice(0,5),RETURN_ROLLER.y,z,RETURN_ROLLER.r))
      }
      // Leave the final drive housing and the tensioner arm fixed.
      wheel(parts.at(-3).children.slice(kind==='sherman'?0:2),SPROCKET.y,SPROCKET.z,SPROCKET.pitchR)
      wheel(parts.at(-2).children.slice(0,kind==='sherman'?8:-4),IDLER.y,layout.idlerZ,IDLER.r)
    }else{
      let j=0
      function next(r,road=false){
        const node=parts[j++]
        wheel(road&&kind==='churchill'?node.children.slice(0,3):[node],node.position.y,node.position.z,r,road)
      }
      for(const z of dims.wheelZ)next(dims.wheelR,true)
      next(dims.idlerR??dims.wheelR)
      for(const z of dims.rrZ??[])next(dims.rrR)
      next(dims.sprocketPitchR??(kind==='t34'?dims.sprocketR+dims.plateT/2:dims.sprocketR))
    }
    const road=wheels.filter(w=>w.road).sort((a,b)=>a.z-b.z)
    sides.push({sign,start,pinStart,wheels,road})
  }
  const {group}=bake(body,{annotate(mesh,i,g){
    const tag=tags.get(mesh)
    const ids=new Uint16Array(g.attributes.position.count)
    if(tag?.blocks){
      const stride=ids.length/n
      for(let j=0;j<n;j++)ids.fill(tag.start+j,j*stride,(j+1)*stride)
    }else if(tag)ids.fill(typeof tag==='number'?tag:tag.start+i)
    g.setAttribute('partId',new T.BufferAttribute(ids,1))
  }})
  for(const mesh of group.children){
    const g=mesh.geometry,ids=g.attributes.partId.array
    g.deleteAttribute('partId')
    if(!ids.some(Boolean))continue
    const indices=new Uint16Array(ids.length*4),weights=new Uint8Array(ids.length*4)
    for(let j=0;j<ids.length;j++){indices[j*4]=ids[j];weights[j*4]=255}
    g.setAttribute('skinIndex',new T.BufferAttribute(indices,4))
    g.setAttribute('skinWeight',new T.BufferAttribute(weights,4,true))
  }
  // Pins are (z,y). The two model families enumerate the loop in opposite directions.
  const area=pins.reduce((sum,[z,y],i)=>sum+z*pins[(i+1)%n][1]-y*pins[(i+1)%n][0],0)
  rigs.set(kind,{pins,half,pitch,sides,count,dir:area>0?-1:1})
  return group
}

// A link travels between successive hinge pins. Map its original chord to
// the current one and rotate its normals with it. Matrices are hull-local.
function pose(bone,y,z,Y,Z,angle){
  const c=Math.cos(angle),s=Math.sin(angle)
  bone.matrixWorld.makeRotationX(angle).setPosition(0,Y-c*y+s*z,Z-s*y-c*z)
}
function bend(z,y,road,lift,slack){
  if(y>.48&&!slack)return 0
  const last=road.length-1
  let j=0
  while(j<last&&road[j+1].z<z)j++
  const t=j===last?0:T.MathUtils.clamp((z-road[j].z)/(road[j+1].z-road[j].z),0,1)
  const dz=Math.max(0,road[0].z-z,z-road[last].z)
  const displacement=lift[j]+(lift[Math.min(j+1,last)]-lift[j])*t
  // Without return rollers the upper run rides on the tyres, bridging
  // depressions and tapering back to the fixed idler and drive sprocket.
  if(y>.48)return Math.max(-.025,displacement)*Math.max(0,1-dz/.65)*Math.min(1,(y-.48)/.31)
  return displacement*Math.max(0,1-dz/1.04)*Math.min(1,(.48-y)/.32)
}

export function runningGear(model,kind){
  const rig=rigs.get(kind)
  const {pins,sides,count,dir,pitch}=rig,n=pins.length
  const slack=['tiger','panther','cromwell','t34'].includes(kind)
  const bones=Array.from({length:count},()=>new T.Bone())
  const skeleton=new T.Skeleton(bones),hull=model.children[0]
  for(const old of [...hull.children]){
    const g=old.geometry
    if(!g?.attributes.skinIndex)continue
    const mesh=new T.SkinnedMesh(g,old.material)
    mesh.name=old.name;mesh.castShadow=old.castShadow;mesh.receiveShadow=old.receiveShadow
    mesh.bindMode=T.DetachedBindMode
    mesh.bind(skeleton,new T.Matrix4())
    if(!g.boundingSphere)g.computeBoundingSphere()
    mesh.boundingSphere=g.boundingSphere.clone()
    mesh.boundingSphere.radius+=.35
    hull.remove(old);hull.add(mesh)
  }
  const sy=new Float64Array(n),sz=new Float64Array(n)
  function move(side,travel,lift){
    const {start,pinStart,road,wheels}=side
    for(const w of wheels){
      const dy=w.road?lift[road.indexOf(w)]:0
      let dz=0
      if(w.arm){
        // Roll about the suspension pivot. Limit horizontal excursion so
        // adjacent tyres cannot cross when the paired springs compress.
        const vertical=w.y-.565
        const swing=-T.MathUtils.clamp(dy*.53,-.018,.068)/w.lever
        dz=w.lever*(Math.cos(swing)-1)+vertical*Math.sin(swing)
        pose(bones[w.arm],w.y,w.z,w.y+dy,w.z+dz,swing)
      }
      pose(bones[w.id],w.y,w.z,w.y+dy,w.z+dz,travel/w.r)
    }
    const offset=dir*travel/pitch,whole=Math.floor(offset),f=offset-whole
    const shift=(whole%n+n)%n
    for(let i=0;i<n;i++){
      const j=(i+shift)%n,a=pins[j],b=pins[(j+1)%n]
      const z=a[0]+(b[0]-a[0])*f,y=a[1]+(b[1]-a[1])*f
      sz[i]=z;sy[i]=y+bend(z,y,road,lift,slack)
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n,a=pins[i],b=pins[j]
      const da=Math.atan2(b[1]-a[1],b[0]-a[0])-Math.atan2(sy[j]-sy[i],sz[j]-sz[i])
      pose(bones[start+i],(a[1]+b[1])/2,(a[0]+b[0])/2,(sy[i]+sy[j])/2,(sz[i]+sz[j])/2,da)
      if(kind==='sherman'){
        const k=(i+n-1)%n,c=pins[k]
        const turn=Math.atan2(b[1]-c[1],b[0]-c[0])-Math.atan2(sy[j]-sy[k],sz[j]-sz[k])
        pose(bones[pinStart+i],a[1],a[0],sy[i],sz[i],turn)
      }
    }
  }
  return {rig,move}
}
