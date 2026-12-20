import us from '../vendor/muster/assets/usa/squad-leader.asset.ts'
import de from '../vendor/muster/assets/germany/squad-leader.asset.ts'
import rifle from '../vendor/muster/assets/usa/rifleman.asset.ts'
import kar from '../vendor/muster/assets/germany/rifleman.asset.ts'
import {bake} from '../vendor/muster/core/bake.ts'
import {MeshoptSimplifier} from 'three/addons/libs/meshopt_simplifier.module.js'
import fs from 'node:fs'
await MeshoptSimplifier.ready
for(const [i,def] of [us,de,rifle,kar].entries()){
  const obj=def.build({pack:true,haversack:true},{detail:'high'})
  const result=bake(obj)
  // Bake the procedural models once, keeping a close-up and a battlefield mesh.
  const layers=[]
  for(const ratio of [.45,.068]){
    const vertices=[],indices=[]
    for(const m of result.group.children){
      const g=m.geometry,a=g.attributes,p=a.position.array
      const [ix]=a.color&&ratio>.4?[g.index.array]:MeshoptSimplifier.simplify(g.index.array,p,3,Math.floor(g.index.count*ratio/3)*3,.01,['Permissive'])
      const ids=new Map(),rgb=m.material.color.clone()
      for(const v of ix){
        if(!ids.has(v)){
          ids.set(v,vertices.length)
          const occlusion=1-.34*a.aEdge.getY(v)+.13*a.aEdge.getX(v)
          rgb.copy(m.material.color)
          if(a.color)rgb.multiply(m.material.color.clone().fromBufferAttribute(a.color,v))
          rgb.convertLinearToSRGB()
          vertices.push([p[3*v],p[3*v+1],p[3*v+2],a.normal.getX(v),a.normal.getY(v),a.normal.getZ(v),
            ...rgb.toArray().map(c=>Math.min(1,c*occlusion)),m.material.roughness??.8])
        }
        indices.push(ids.get(v))
      }
    }
    const block=Buffer.alloc(8+vertices.length*14+indices.length*4)
    block.writeUInt32LE(vertices.length);block.writeUInt32LE(indices.length,4)
    let off=8
    for(const v of vertices){
      for(let j=0;j<3;j++){block.writeInt16LE(Math.round(v[j]*15000),off);off+=2}
      for(let j=3;j<6;j++)block.writeInt8(Math.round(v[j]*127),off++)
      for(let j=6;j<10;j++)block.writeUInt8(Math.round(v[j]*255),off++)
      off++
    }
    for(const id of indices){block.writeUInt32LE(id,off);off+=4}
    layers.push(block)
    console.log(i,ratio,vertices.length,indices.length/3)
  }
  fs.writeFileSync('assets/figure'+i+'.bin',Buffer.concat(layers))
}
