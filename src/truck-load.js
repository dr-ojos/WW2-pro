import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {wear} from './patina.js'
import {random} from './world.js'

// Three removable stacks behind the cab. The straps and lid battens are
// part of the load so they disappear along with their crates at delivery.
const stores=new Map()
const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.85,bumpMap:wear,bumpScale:.08})
mat.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 dust=texture2D(bumpMap,vBumpMapUv).rgb;
    diffuseColor.rgb*=clamp(.91+(dust.g-.5)*1.8+(dust.b-.5)*1.2,.42,1.45);
  `)
}
function loadRow(row,layout){
  const parts=[],rand=random(173*row+layout*19+23)
  function part(g,color,x,y,z){
    const c=new T.Color(color),{position:p,uv}=g.attributes,colors=[]
    const start=rand()
    for(let i=0;i<p.count;i++){
      const light=(.91+rand()*.12)*(.67+.33*Math.min(1,(p.getY(i)+y)*1.6))
      colors.push(c.r*light,c.g*light,c.b*light)
      uv.setXY(i,start+uv.getX(i)*.74,uv.getY(i)*.31)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.translate(x,y,z)
    parts.push(g.index?g.toNonIndexed():g)
  }
  function crate(x,y,z){
    const tint=[0x846645,0x9d8057,0x656040][Math.floor(rand()*3)]
    const block=(w,h,d,...params)=>part(new RoundedBoxGeometry(w,h,d,1,.005),...params)
    block(.86,.337,.72,tint,x,y+.17,z)
    for(let i=-2;i<=2;i++)block(.86,.028,.139,tint,x,y+.35,z+i*.144)
    for(const side of [-1,1]){
      block(.114,.036,.73,0x967955,x+.32*side,y+.381,z)
      block(.028,.41,.742,0x403e31,x+.32*side,y+.205,z)
      block(.287,.048,.054,0x503c25,x,y+.25,z+.37*side)
    }
  }
  function drum(x,z){
    const ring=(r,h,y,c,dx=0)=>part(new T.CylinderGeometry(r,r,h,36),c,x+dx,y,z)
    const tint=rand()<.5?0x666544:0x525449
    ring(.276,.853,.428,tint)
    for(const y of [.02,.283,.57,.849])ring(.287,.024,y,0x39362c)
    ring(.048,.024,.865,0x473d32,.17)
    ring(.031,.029,.869,0x82785b,.17)
  }
  const x=(row-1)*.653
  if(row===3){
    for(const side of [-1,1]){
      for(let j=-1;j<=1;j++)part(new RoundedBoxGeometry(.139,.044,2.05,2,.006),j?0x705539:0x825e3e,side*.766+j*.15,.308,-1.785)
      for(const z of [-.94,-1.81,-2.63]){
        part(new T.BoxGeometry(.46,.045,.064),0x494636,side*.768,.262,z)
        for(const shift of [-.155,.155]){
          part(new T.BoxGeometry(.045,.263,.045),0x454737,side*.768+shift,.13,z)
          part(new T.CylinderGeometry(.014,.014,.006,8),0x3b3428,side*.768+shift,.331,z)
        }
      }
    }
  }else if(row===layout)drum(x,0)
  else{
    crate(0,0,0)
    if(row!==2)crate(0,.407,0)
    for(const g of parts)g.scale(.692,1,.88).translate(x,0,0)
  }
  const mesh=new T.Mesh(mergeGeometries(parts),mat)
  mesh.position.set(0,1.1,row===3?0:-.366)
  mesh.name=row===3?'Bancos':'cargo-'+row
  mesh.castShadow=mesh.receiveShadow=true
  return mesh
}
export function packTruck(hull,variant){
  const layout=variant%3
  if(!stores.has(layout))stores.set(layout,[0,1,2].map(row=>loadRow(row,layout)))
  if(!stores.has('benches'))stores.set('benches',loadRow(3,0))
  hull.add(stores.get('benches').clone())
  for(const row of stores.get(layout))hull.add(row.clone())
}
