import {tailor} from './tailor.js'
import {bind} from './bind.js'
import us from '../vendor/muster/assets/usa/squad-leader.asset.ts'
import de from '../vendor/muster/assets/germany/squad-leader.asset.ts'
import rifle from '../vendor/muster/assets/usa/rifleman.asset.ts'
import kar from '../vendor/muster/assets/germany/rifleman.asset.ts'
import {bake} from '../vendor/muster/core/bake.ts'
import {MeshoptSimplifier} from 'three/addons/libs/meshopt_simplifier.module.js'
import fs from 'node:fs'
await MeshoptSimplifier.ready
const poses=[],skins=[],crew=[]
const crewOnly=process.argv.includes('--crew')
function crewParts(vertices){
  const ranges=[]
  for(const [i,v] of vertices.entries()){
    const name=v[11]
    const role=name==='net'?'net':name==='hand-r'?'right':
      /^(weapon|sling|gear:|strap:|pouch-|bayonet|m1928|us-m1928|y-strap|pack-link|bread-bag|$)|^slide$/.test(name)&&!/helmet|chinstrap|belt-m1923|gear:belt/.test(name)?'omit':'keep'
    if(role==='keep')continue
    const last=ranges.at(-1)
    if(last&&last[2]===role&&last[1]===i)last[1]++
    else ranges.push([i,i+1,role])
  }
  return {count:vertices.length,ranges}
}
for(const [i,def] of [us,de,rifle,kar].entries()){
  const obj=def.build({pack:true,haversack:true},{detail:'high'})
  const {joints,skin,part}=bind(obj)
  poses.push(joints)
  const result=bake(obj)
  // Bake the procedural models once, keeping a close-up and a battlefield mesh.
  const layers=[]
  for(const ratio of [.45,.068]){
    const vertices=[],indices=[],start=skins.length
    for(const m of result.group.children){
      const g=m.geometry,a=g.attributes,p=a.position.array
      const [ix]=a.color&&ratio>.4?[g.index.array]:MeshoptSimplifier.simplify(g.index.array,p,3,Math.floor(g.index.count*ratio/3)*3,.01,['Permissive'])
      const ids=new Map(),rgb=m.material.color.clone()
      for(const v of ix){
        if(!ids.has(v)){
          ids.set(v,vertices.length)
          skins.push(...skin(m,v,p[3*v],p[3*v+1],p[3*v+2]))
          const occlusion=1-.34*a.aEdge.getY(v)+.13*a.aEdge.getX(v)
          rgb.copy(m.material.color)
          if(a.color)rgb.multiply(m.material.color.clone().fromBufferAttribute(a.color,v))
          rgb.convertLinearToSRGB()
          vertices.push([p[3*v],p[3*v+1],p[3*v+2],a.normal.getX(v),a.normal.getY(v),a.normal.getZ(v),
            ...rgb.toArray().map(c=>Math.min(1,c*occlusion)),1,0,part(m,v),m.material.name,a.aEdge.getX(v)])
        }
        indices.push(ids.get(v))
      }
    }
    tailor(vertices,indices,skins,start,joints,i,ratio>.4)
    if(i>=2)crew.push(crewParts(vertices))
    const block=Buffer.alloc(8+vertices.length*14+indices.length*4)
    block.writeUInt32LE(vertices.length);block.writeUInt32LE(indices.length,4)
    let off=8
    for(const v of vertices){
      for(let j=0;j<3;j++){block.writeInt16LE(Math.round(v[j]*15000),off);off+=2}
      for(let j=3;j<6;j++)block.writeInt8(Math.round(v[j]*127),off++)
      for(let j=6;j<10;j++)block.writeUInt8(Math.round(v[j]*255),off++)
      block.writeUInt8(v[10],off++)
    }
    for(const id of indices){block.writeUInt32LE(id,off);off+=4}
    layers.push(block)
    console.log(i,ratio,vertices.length,indices.length/3)
  }
  const path='assets/figure'+i+'.bin',bytes=Buffer.concat(layers)
  if(crewOnly){
    if(!bytes.equals(fs.readFileSync(path)))throw Error('Regenera las figuras antes de exportar la tripulación')
    continue
  }
  if(!fs.existsSync(path)||!bytes.equals(fs.readFileSync(path)))fs.writeFileSync(path,bytes)
}
fs.writeFileSync('assets/crew.json',JSON.stringify(crew)+'\n')
if(!crewOnly)fs.writeFileSync('assets/bind.json',JSON.stringify(poses,(_,v)=>typeof v==='number'?+v.toFixed(6):v,2)+'\n')
if(!crewOnly)fs.writeFileSync('assets/skin.bin',Buffer.from(skins))
